const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");
const { Hand } = require("pokersolver");

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

const app = express();
app.use(cors());

const server = http.createServer(app);

console.log("CORS origin:", process.env.CLIENT_URL);

const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      console.log("Connection attempt from origin:", origin);
      if (!origin || origin === CLIENT_URL) {
        callback(null, true);
      } else {
        console.log("Rejected origin:", origin);
        callback(new Error("Not allowed by CORS"));
      }
    },
  },
});

const rooms = {};

function generateRoomCode() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let code;
  do {
    code = "";
    for (let i = 0; i < 6; i++) {
      code += letters[Math.floor(Math.random() * letters.length)];
    }
  } while (rooms[code]);
  return code;
}

const DEFAULT_CHIP_VALUE = 0.1;
const DEFAULT_ANTE = 1;
const SHOWDOWN_DISPLAY_MS = 6000;
const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const POKERSOLVER_SUIT = { "♠": "s", "♥": "h", "♦": "d", "♣": "c" };

function buildShuffledDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function toPokersolverCard(card) {
  const rank = card.rank === "10" ? "T" : card.rank;
  return rank + POKERSOLVER_SUIT[card.suit];
}

function broadcastPlayers(code) {
  const room = rooms[code];
  if (!room) return;
  io.to(code).emit("playersUpdated", {
    code,
    chipValue: room.chipValue,
    ante: room.ante,
    creatorId: room.creatorId,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      buyIn: p.buyIn,
      stack: p.stack,
    })),
  });
}

function legalActionsFor(hand, player, playerId) {
  if (hand.actingPlayerId !== playerId) return [];
  const toCall = hand.highestBet - (hand.currentBets[playerId] || 0);
  const actions = ["fold"];
  actions.push(toCall === 0 ? "check" : "call");
  if (hand.highestBet === 0) {
    if (player.stack > 0) actions.push("bet");
  } else if (player.stack > toCall) {
    actions.push("raise");
  }
  return actions;
}

function broadcastGameState(code) {
  const room = rooms[code];
  if (!room) return;
  const hand = room.hand;

  if (!hand) {
    io.to(code).emit("gameState", { code, hand: null });
    return;
  }

  const revealHoleCards = Boolean(hand.showdown);
  const pots = buildPots(hand).map((pot) => ({
    amount: pot.amount,
    eligiblePlayers: pot.eligiblePlayerIds.map((id) => hand.players[id].name),
  }));

  io.to(code).emit("gameState", {
    code,
    hand: {
      ante: room.ante,
      dealerId: hand.dealerId,
      round: hand.round,
      pot: hand.pot,
      pots,
      highestBet: hand.highestBet,
      communityCards: hand.communityCards.slice(0, hand.revealedCount),
      actingPlayerId: hand.actingPlayerId,
      winner: hand.winner || null,
      showdown: hand.showdown || null,
      players: hand.order.map((id) => {
        const player = room.players.find((p) => p.id === id);
        const pState = hand.players[id];
        const currentBet = hand.currentBets[id] || 0;
        const entry = {
          id,
          name: pState.name,
          stack: player.stack,
          currentBet,
          folded: pState.folded,
          allIn: pState.allIn,
          isDealer: id === hand.dealerId,
        };
        if (revealHoleCards && !pState.folded) {
          entry.holeCards = pState.holeCards;
          const handInfo = hand.showdown.allHands.find((h) => h.id === id);
          if (handInfo) entry.handName = handInfo.handName;
        }
        if (id === hand.actingPlayerId) {
          entry.legalActions = legalActionsFor(hand, player, id);
          entry.toCall = Math.max(hand.highestBet - currentBet, 0);
          entry.maxBet = player.stack;
          entry.maxRaiseTo = currentBet + player.stack;
        }
        return entry;
      }),
    },
  });
}

// Rebuilds the pending-action queue to everyone still able to act, in seat
// order starting right after `actorId` — used whenever a bet or raise
// re-opens the round for players who had already acted.
function requeueOthers(hand, actorId) {
  const order = hand.order;
  const n = order.length;
  const idx = order.indexOf(actorId);
  const queue = [];
  for (let i = 1; i < n; i++) {
    const candidateId = order[(idx + i) % n];
    const cState = hand.players[candidateId];
    if (!cState.folded && !cState.allIn) queue.push(candidateId);
  }
  hand.toAct = queue;
}

function finishHandByFold(room) {
  const hand = room.hand;
  const nonFolded = hand.order.filter((id) => !hand.players[id].folded);
  const winnerId = nonFolded[0];
  const winnerPlayer = room.players.find((p) => p.id === winnerId);
  if (winnerPlayer) {
    winnerPlayer.stack += hand.pot;
  }
  hand.winner = winnerPlayer
    ? { id: winnerPlayer.id, name: winnerPlayer.name, amount: hand.pot }
    : null;
  hand.pot = 0;
  hand.round = "complete";
  hand.actingPlayerId = null;
  hand.toAct = [];
}

// Resets bets for a new betting round and figures out who needs to act.
// If nobody can act (everyone remaining is all-in), skips straight to the
// next street; if only one player remains, ends the hand outright.
function beginBettingRound(room) {
  const hand = room.hand;
  hand.currentBets = {};
  for (const id of hand.order) hand.currentBets[id] = 0;
  hand.highestBet = 0;

  const nonFolded = hand.order.filter((id) => !hand.players[id].folded);
  if (nonFolded.length <= 1) {
    finishHandByFold(room);
    return;
  }

  const actors = hand.order.filter(
    (id) => !hand.players[id].folded && !hand.players[id].allIn
  );
  if (actors.length === 0) {
    advanceRound(room);
    return;
  }

  hand.toAct = actors;
  hand.actingPlayerId = hand.toAct[0];
}

// Partitions total contributions into a main pot plus one side pot per
// distinct all-in level. Folded players' money stays in whichever layers
// they contributed to (dead money) but they're excluded from eligibility.
function buildPots(hand) {
  const contributions = hand.order
    .map((id) => ({
      id,
      amount: hand.totalContributed[id] || 0,
      folded: hand.players[id].folded,
    }))
    .filter((c) => c.amount > 0);

  const levels = Array.from(new Set(contributions.map((c) => c.amount))).sort(
    (a, b) => a - b
  );

  const pots = [];
  let previousLevel = 0;
  for (const level of levels) {
    const layerAmount = level - previousLevel;
    const contributors = contributions.filter((c) => c.amount >= level);
    const amount = layerAmount * contributors.length;
    if (amount > 0) {
      pots.push({
        amount,
        eligiblePlayerIds: contributors.filter((c) => !c.folded).map((c) => c.id),
      });
    }
    previousLevel = level;
  }
  return pots;
}

// Privately tells each still-active player what their best hand is right
// now, from their hole cards plus whatever community cards are revealed so
// far. Never broadcast to the room — that would leak hand strength.
function broadcastHandStrengths(room) {
  const hand = room.hand;
  const revealed = hand.communityCards.slice(0, hand.revealedCount);
  for (const id of hand.order) {
    const pState = hand.players[id];
    if (pState.folded) continue;
    const cards = [...pState.holeCards, ...revealed].map(toPokersolverCard);
    const solved = Hand.solve(cards);
    io.to(id).emit("handStrength", { descr: solved.descr });
  }
}

function advanceRound(room) {
  const hand = room.hand;
  if (hand.round === "preflop") {
    hand.round = "flop";
    hand.revealedCount = 3;
  } else if (hand.round === "flop") {
    hand.round = "turn";
    hand.revealedCount = 4;
  } else if (hand.round === "turn") {
    hand.round = "river";
    hand.revealedCount = 5;
  } else if (hand.round === "river") {
    resolveShowdown(room);
    return;
  } else {
    return;
  }
  broadcastHandStrengths(room);
  beginBettingRound(room);
}

// Evaluates every remaining player's best 5-card hand from their hole cards
// plus the board, awards each pot (main + any side pots) only among the
// players eligible for it, splits ties evenly, and queues up the next hand
// (dealer rotates) so players can read the result first.
function resolveShowdown(room) {
  const hand = room.hand;
  hand.revealedCount = 5;

  const nonFoldedIds = hand.order.filter((id) => !hand.players[id].folded);
  const solvedById = new Map(
    nonFoldedIds.map((id) => {
      const pState = hand.players[id];
      const cards = [...pState.holeCards, ...hand.communityCards].map(toPokersolverCard);
      return [id, Hand.solve(cards)];
    })
  );

  const pots = buildPots(hand);
  const potResults = pots.map((pot) => {
    const eligibleIds = pot.eligiblePlayerIds.filter((id) => solvedById.has(id));
    if (eligibleIds.length === 0) return { amount: pot.amount, winners: [] };

    const eligibleHands = eligibleIds.map((id) => solvedById.get(id));
    const winningHands = Hand.winners(eligibleHands);
    const winnerIds = eligibleIds.filter((id) =>
      winningHands.includes(solvedById.get(id))
    );

    const share = pot.amount / winnerIds.length;
    const winners = winnerIds.map((id) => {
      const player = room.players.find((p) => p.id === id);
      player.stack += share;
      return { id, name: hand.players[id].name, amount: share };
    });

    return { amount: pot.amount, eligiblePlayerIds: eligibleIds, winners };
  });

  const allHands = nonFoldedIds.map((id) => ({
    id,
    name: hand.players[id].name,
    handName: solvedById.get(id).descr,
  }));

  // Aggregate per-player winnings across pots for a simple top-level summary.
  const totalsById = new Map();
  for (const pot of potResults) {
    for (const w of pot.winners) {
      totalsById.set(w.id, (totalsById.get(w.id) || 0) + w.amount);
    }
  }
  const winners = Array.from(totalsById.entries()).map(([id, amount]) => ({
    id,
    name: hand.players[id].name,
    amount,
    handName: allHands.find((h) => h.id === id).handName,
  }));

  hand.showdown = {
    winners,
    allHands,
    pots: potResults.map((pot) => ({
      amount: pot.amount,
      eligiblePlayers: (pot.eligiblePlayerIds || []).map((id) => hand.players[id].name),
      winners: pot.winners,
    })),
  };
  hand.pot = 0;
  hand.round = "complete";
  hand.actingPlayerId = null;
  hand.toAct = [];

  scheduleNextHand(room);
}

function scheduleNextHand(room) {
  setTimeout(() => {
    if (rooms[room.code] !== room) return;
    if (room.players.length < 2) return;
    if (!room.hand || room.hand.round !== "complete") return;
    startNewHand(room);
    broadcastGameState(room.code);
  }, SHOWDOWN_DISPLAY_MS);
}

function resolveAfterAction(room) {
  const hand = room.hand;
  const nonFolded = hand.order.filter((id) => !hand.players[id].folded);
  if (nonFolded.length <= 1) {
    finishHandByFold(room);
  } else if (hand.toAct.length === 0) {
    advanceRound(room);
  } else {
    hand.actingPlayerId = hand.toAct[0];
  }
}

function handleFold(room, playerId) {
  const hand = room.hand;
  const pState = hand.players[playerId];
  if (!pState || pState.folded) return;
  pState.folded = true;
  hand.toAct = hand.toAct.filter((id) => id !== playerId);
  resolveAfterAction(room);
}

// Rotates the dealer button, shuffles a fresh deck, charges antes, deals
// hole cards privately to each seated player, and opens the preflop round.
function startNewHand(room) {
  room.dealerIndex = (room.dealerIndex + 1) % room.players.length;
  const dealerId = room.players[room.dealerIndex].id;
  const n = room.players.length;
  const order = [];
  for (let i = 0; i < n; i++) {
    order.push(room.players[(room.dealerIndex + 1 + i) % n].id);
  }

  const deck = buildShuffledDeck();
  const handPlayers = {};
  const totalContributed = {};
  let pot = 0;

  for (const player of room.players) {
    const anteAmt = Math.min(room.ante, player.stack);
    player.stack -= anteAmt;
    pot += anteAmt;
    totalContributed[player.id] = anteAmt;
    handPlayers[player.id] = {
      name: player.name,
      holeCards: [],
      folded: false,
      allIn: player.stack === 0,
    };
  }

  for (const id of order) {
    const cards = [deck.pop(), deck.pop()];
    handPlayers[id].holeCards = cards;
    io.to(id).emit("holeCards", { cards });
  }

  room.hand = {
    round: "preflop",
    dealerId,
    order,
    players: handPlayers,
    communityCards: [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()],
    revealedCount: 0,
    pot,
    totalContributed,
    currentBets: {},
    highestBet: 0,
    toAct: [],
    actingPlayerId: null,
    winner: null,
    showdown: null,
  };

  broadcastHandStrengths(room);
  beginBettingRound(room);
}

function addBuyIn(room, player, amount) {
  const dollars = Number(amount);
  if (!Number.isFinite(dollars) || dollars <= 0) return;
  player.buyIn += dollars;
  player.stack += dollars / room.chipValue;
}

// Greedy largest-debtor-to-largest-creditor matching minimizes the number
// of payments needed to settle a balanced set of net amounts.
function simplifyDebts(nets) {
  const balances = nets
    .map((n) => ({ name: n.name, cents: Math.round(n.net * 100) }))
    .filter((b) => b.cents !== 0);

  const creditors = balances.filter((b) => b.cents > 0).sort((a, b) => b.cents - a.cents);
  const debtors = balances.filter((b) => b.cents < 0).sort((a, b) => a.cents - b.cents);

  const payments = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amount = Math.min(-debtor.cents, creditor.cents);

    if (amount > 0) {
      payments.push({ from: debtor.name, to: creditor.name, amount: amount / 100 });
    }

    debtor.cents += amount;
    creditor.cents -= amount;
    if (debtor.cents === 0) i++;
    if (creditor.cents === 0) j++;
  }

  return payments;
}

io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);
  socket.emit("hello", "You're going to get rinsed.");

  socket.on("createGame", ({ chipValue, ante } = {}) => {
    const code = generateRoomCode();
    const parsedChipValue = Number(chipValue);
    const parsedAnte = Number(ante);
    rooms[code] = {
      code,
      chipValue: Number.isFinite(parsedChipValue) && parsedChipValue > 0
        ? parsedChipValue
        : DEFAULT_CHIP_VALUE,
      ante: Number.isFinite(parsedAnte) && parsedAnte > 0 ? parsedAnte : DEFAULT_ANTE,
      players: [],
      creatorId: socket.id,
      dealerIndex: -1,
      hand: null,
    };
    console.log("Room created:", code);
    socket.emit("gameCreated", code);
  });

  socket.on("joinGame", ({ code, name, buyIn }) => {
    const normalizedCode = (code || "").trim().toUpperCase();
    const room = rooms[normalizedCode];
    if (!room) {
      socket.emit("joinError", "Room not found. Check the code and try again.");
      return;
    }

    socket.join(normalizedCode);
    socket.data.roomCode = normalizedCode;
    const player = { id: socket.id, name: (name || "").trim() || "Anonymous", buyIn: 0, stack: 0 };
    addBuyIn(room, player, buyIn);
    room.players.push(player);
    broadcastPlayers(normalizedCode);
  });

  socket.on("buyIn", ({ amount }) => {
    const code = socket.data.roomCode;
    const room = rooms[code];
    if (!room) return;
    const player = room.players.find((p) => p.id === socket.id);
    if (!player) return;
    addBuyIn(room, player, amount);
    broadcastPlayers(code);
  });

  socket.on("startHand", () => {
    const code = socket.data.roomCode;
    const room = rooms[code];
    if (!room || room.creatorId !== socket.id) return;
    if (room.players.length < 2) return;
    if (room.hand && room.hand.round !== "complete") return;

    startNewHand(room);
    broadcastGameState(code);
  });

  socket.on("action", ({ type, amount }) => {
    const code = socket.data.roomCode;
    const room = rooms[code];
    if (!room || !room.hand) return;
    const hand = room.hand;
    if (hand.round === "complete") return;
    if (hand.actingPlayerId !== socket.id) return;

    const player = room.players.find((p) => p.id === socket.id);
    const pState = hand.players[socket.id];
    if (!player || !pState || pState.folded || pState.allIn) return;

    const currentBet = hand.currentBets[socket.id] || 0;
    const toCall = hand.highestBet - currentBet;

    if (type === "fold") {
      handleFold(room, socket.id);
    } else if (type === "check") {
      if (toCall !== 0) return;
      hand.toAct = hand.toAct.filter((id) => id !== socket.id);
      resolveAfterAction(room);
    } else if (type === "call") {
      if (toCall <= 0) return;
      const callAmt = Math.min(toCall, player.stack);
      player.stack -= callAmt;
      hand.currentBets[socket.id] = currentBet + callAmt;
      hand.pot += callAmt;
      hand.totalContributed[socket.id] = (hand.totalContributed[socket.id] || 0) + callAmt;
      if (player.stack === 0) pState.allIn = true;
      hand.toAct = hand.toAct.filter((id) => id !== socket.id);
      resolveAfterAction(room);
    } else if (type === "bet") {
      if (hand.highestBet !== 0) return;
      const betAmt = Math.min(Math.max(Number(amount) || 0, 0), player.stack);
      if (betAmt <= 0) return;
      player.stack -= betAmt;
      hand.currentBets[socket.id] = betAmt;
      hand.pot += betAmt;
      hand.totalContributed[socket.id] = (hand.totalContributed[socket.id] || 0) + betAmt;
      hand.highestBet = betAmt;
      if (player.stack === 0) pState.allIn = true;
      requeueOthers(hand, socket.id);
      resolveAfterAction(room);
    } else if (type === "raise") {
      if (hand.highestBet === 0) return;
      const desiredTotal = Number(amount) || 0;
      if (desiredTotal <= hand.highestBet) return;
      const maxTotal = currentBet + player.stack;
      const actualTotal = Math.min(desiredTotal, maxTotal);
      if (actualTotal <= currentBet) return;
      const delta = actualTotal - currentBet;
      player.stack -= delta;
      hand.currentBets[socket.id] = actualTotal;
      hand.pot += delta;
      hand.totalContributed[socket.id] = (hand.totalContributed[socket.id] || 0) + delta;
      hand.highestBet = Math.max(hand.highestBet, actualTotal);
      if (player.stack === 0) pState.allIn = true;
      requeueOthers(hand, socket.id);
      resolveAfterAction(room);
    } else {
      return;
    }

    broadcastGameState(code);
  });

  socket.on("endSession", ({ finalStacks }) => {
    const code = socket.data.roomCode;
    const room = rooms[code];
    if (!room) return;

    const finalStackById = new Map(
      (finalStacks || []).map((f) => [f.id, Number(f.stack)])
    );

    const nets = room.players.map((p) => {
      const submitted = finalStackById.get(p.id);
      const finalStack = Number.isFinite(submitted) ? submitted : p.stack;
      const chipsBoughtIn = p.buyIn / room.chipValue;
      const net = (finalStack - chipsBoughtIn) * room.chipValue;
      return { name: p.name, net };
    });

    const totalNet = nets.reduce((sum, n) => sum + n.net, 0);
    const balanced = Math.abs(totalNet) < 0.01;
    const payments = simplifyDebts(nets);

    io.to(code).emit("sessionSettled", {
      code,
      nets,
      payments,
      balanced,
      totalNet,
    });
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
    const code = socket.data.roomCode;
    const room = rooms[code];
    if (!room) return;

    if (room.hand && room.hand.players[socket.id]) {
      handleFold(room, socket.id);
      broadcastGameState(code);
      return;
    }

    room.players = room.players.filter((p) => p.id !== socket.id);
    broadcastPlayers(code);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
