// Tale's rules have no DOM dependencies. Deck and hand entries are immutable
// catalogue cards. Summoning creates a separate, mutable unit with its own uid.
import { allCards } from "./catalogue.js";

export const descriptions = {
  Guard: "Enemies must attack a Guard before any other target.",
  Rush: "Can attack on the turn it enters play.",
  Ward: "Prevents the first hit this entity would take, including Venom.",
  Insight: "Draw one card when summoned.",
  Blaze: "Deal 2 damage to the opposing hero when summoned.",
  Mend: "Restore 4 health to your hero when summoned.",
  Rally: "When summoned, give every other allied entity +1 attack permanently.",
  Venom:
    "Any combat damage this deals to an entity destroys it, even when defending.",
  Rebirth:
    "On first defeat, return exhausted in the same slot with 1 attack and 1 health.",
  Drain:
    "Restore health to your hero equal to combat damage dealt, up to the target’s remaining health.",
};

export const rules = [
  "Bring 20 different cards from any realms. Both heroes begin with 25 health. Reduce the opposing hero to zero to win.",
  "Both players open with four cards. Your mana refills every turn. You have one crystal per round, up to ten. The second player gets one bonus crystal during rounds one and two. Draw a card each turn except the first turn of the match.",
  "Spend mana to summon entities into any of five open slots. Position does not limit attacks. You may summon, cast and attack in any order.",
  "Events go straight to the discard pile when cast. They cost mana but need no open slot. Choose a highlighted target or confirm an untargeted event. Events ignore Guard and cause no retaliation. Healing alone requires a wounded ally or hero.",
  "Each event belongs to an entity’s tale. If you have that entity on your board, its event costs one less mana, to a minimum of one.",
  "Event stat changes last until defeat. Extra health also raises maximum health. Ward blocks one hit, including event damage, and cannot stack. A frozen entity cannot attack on its next turn, but can defend. Ward does not stop freezing.",
  "Each entity can attack once per turn, starting the turn after it arrives. Rush allows an immediate attack. If the enemy has Guards, you must attack one of them first. Otherwise you can attack any enemy or the opposing hero.",
  "Entities deal their attack values to each other simultaneously. Damage persists. An entity with no health left leaves play. Heroes do not retaliate. Healing cannot exceed maximum health.",
  "End your turn to pass play. Unspent mana does not carry over. A tenth card in hand is discarded. Each attempted draw from an empty deck costs health, starting at one and increasing by one each time.",
].join("\n\n");

const catalogue = new Map(allCards.map((c) => [c.id, c]));
function player(ids, count, random) {
  if (
    ids.length !== 20 ||
    new Set(ids).size !== 20 ||
    !ids.every((id) => catalogue.has(id))
  )
    throw new Error("Choose 20 distinct Tale cards.");
  const deck = ids.map((id) => catalogue.get(id));
  for (let i = deck.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return {
    hp: 25,
    maxHp: 25,
    mana: 0,
    maxMana: 0,
    hand: deck.splice(-count),
    deck,
    board: [],
    grave: [],
    fatigue: 0,
  };
}
export function createGame(deckIds, enemyIds, random = Math.random) {
  const players = [player(deckIds, 4, random), player(enemyIds, 4, random)];
  players[0].mana = players[0].maxMana = 1;
  return { players, turn: 0, round: 1, winner: null, nextUid: 1 };
}

export function manaCost(card, player) {
  if (card.skill === "Event" && player.board.some((u) => u.id === card.source))
    return Math.max(1, card.cost - 1);
  return card.cost;
}

// An omitted target means a single confirmation, null is the opposing hero,
// and a numeric uid always identifies an entity, independent of its slot.
function addCasts(actions, card, me, them) {
  const move = { type: "cast", id: card.id };
  switch (card.effect) {
    case "bless":
    case "ward":
      for (const u of me.board) actions.push({ ...move, target: u.uid });
      break;
    case "bolt":
    case "strike":
    case "drain":
    case "frost":
    case "weaken":
      for (const u of them.board)
        if (card.effect !== "weaken" || u.atk > 0)
          actions.push({ ...move, target: u.uid });
      if (card.effect === "bolt") actions.push({ ...move, target: null });
      break;
    case "storm":
      if (them.board.length) actions.push(move);
      break;
    case "rally":
      if (me.board.length) actions.push(move);
      break;
    case "mend":
    case "feast":
      if (
        me.hp < me.maxHp ||
        (card.effect === "feast" && me.board.some((u) => u.hp < u.maxHp))
      )
        actions.push(move);
      break;
    case "draw":
    case "study":
      actions.push(move);
      break;
  }
}

export function legalActions(s) {
  if (s.winner !== null) return [];
  const me = s.players[s.turn],
    them = s.players[1 - s.turn],
    actions = [];
  for (const c of me.hand) {
    if (manaCost(c, me) > me.mana) continue;
    if (c.skill === "Event") addCasts(actions, c, me, them);
    else
      for (let slot = 0; slot < 5; ++slot)
        if (!me.board.some((u) => u.slot === slot))
          actions.push({ type: "play", id: c.id, slot });
  }
  const guards = them.board.filter((u) => u.skill === "Guard");
  const targets = guards.length
    ? guards.map((u) => u.uid)
    : [...them.board.map((u) => u.uid), null];
  for (const u of me.board)
    if (u.ready)
      for (const target of targets)
        actions.push({ type: "attack", uid: u.uid, target });
  actions.push({ type: "end" });
  return actions;
}

export function act(s, action) {
  const a = legalActions(s).find(
    (move) =>
      move.target === action?.target &&
      Object.keys(move).every((k) => move[k] === action?.[k]),
  );
  if (!a) throw new Error("Illegal Tale action");
  return resolve(s, a);
}

function resolve(s, a) {
  const side = s.turn,
    foe = 1 - side,
    me = s.players[side],
    them = s.players[foe],
    events = [];
  const emit = (type, side, text, extra) =>
    events.push({ type, side, text, ...extra });
  const hero = (i) => (i === 0 ? "Your hero" : "Enemy hero");
  function heal(i, amount, u) {
    const p = u || s.players[i];
    amount = Math.min(amount, p.maxHp - p.hp);
    if (amount <= 0) return;
    p.hp += amount;
    emit("heal", i, (u?.name || hero(i)) + " recovers " + amount + " health.", {
      uid: u?.uid ?? null,
      amount,
    });
  }
  function damage(i, u, n, venom = false) {
    if (n <= 0) return 0;
    if (u?.ward) {
      u.ward = false;
      emit("ward", i, u.name + " blocks the hit with Ward.", { uid: u.uid });
      return 0;
    }
    const target = u || s.players[i],
      amount = Math.min(n, target.hp);
    target.hp = u && venom ? 0 : target.hp - amount;
    emit(
      "damage",
      i,
      (u?.name || hero(i)) +
        " takes " +
        amount +
        " damage." +
        (u && venom ? " Venom strikes." : ""),
      { uid: u?.uid ?? null, amount },
    );
    return amount;
  }
  function draw(i) {
    const p = s.players[i],
      card = p.deck.pop();
    if (!card) {
      ++p.fatigue;
      emit("fatigue", i, hero(i) + " faces fatigue.");
      damage(i, null, p.fatigue);
    } else if (p.hand.length >= 9) {
      p.grave.push(card);
      emit("burn", i, card.name + " is discarded from a full hand.", { card });
    } else {
      p.hand.push(card);
      emit(
        "draw",
        i,
        i === 0 ? "You draw " + card.name + "." : "Your rival draws a card.",
        { card },
      );
    }
  }
  function reap(i, u) {
    if (!u || u.hp > 0) return;
    const p = s.players[i],
      index = p.board.indexOf(u);
    emit("death", i, u.name + " falls.", { unit: { ...u } });
    if (u.skill === "Rebirth" && !u.reborn) {
      const next = {
        ...u,
        uid: s.nextUid++,
        hp: 1,
        maxHp: 1,
        atk: 1,
        ready: false,
        frozen: false,
        reborn: true,
      };
      p.board[index] = next;
      emit("rebirth", i, u.name + " returns as a 1/1.", { unit: { ...next } });
    } else {
      p.board.splice(index, 1);
      p.grave.push(catalogue.get(u.id));
    }
  }
  function spendCard() {
    const [card] = me.hand.splice(
      me.hand.findIndex((c) => c.id === a.id),
      1,
    );
    const cost = manaCost(card, me);
    me.mana -= cost;
    return { card, cost };
  }
  function cast({ card, cost }) {
    const { effect, amount } = card,
      ally = me.board.find((u) => u.uid === a.target),
      enemy = them.board.find((u) => u.uid === a.target);
    me.grave.push(card);
    emit(
      "cast",
      side,
      (side === 0 ? "You cast " : "Your rival casts ") + card.name + ".",
      { card, target: a.target, cost },
    );
    function buff(i, u, label, text) {
      emit("buff", i, u.name + " " + text + ".", { uid: u.uid, label });
    }
    switch (effect) {
      case "bolt":
      case "strike":
      case "drain":
      case "frost": {
        const dealt = damage(foe, enemy, amount);
        if (effect === "drain") heal(side, dealt);
        if (effect === "frost" && enemy.hp > 0) {
          enemy.frozen = true;
          enemy.ready = false;
          buff(foe, enemy, "Frozen", "cannot attack next turn");
        }
        reap(foe, enemy);
        break;
      }
      case "storm":
        // Defeat and Rebirth can change the board while the storm resolves.
        for (const u of [...them.board]) {
          damage(foe, u, amount);
          reap(foe, u);
        }
        break;
      case "mend":
      case "feast":
      case "study":
        heal(side, amount);
        if (effect === "feast")
          for (const u of me.board) heal(side, amount, u);
        if (effect === "study") draw(side);
        break;
      case "draw":
        for (let i = 0; i < amount && me.hp > 0; i++) draw(side);
        break;
      case "bless":
      case "ward": {
        ally.hp += amount;
        ally.maxHp += amount;
        if (effect === "ward") {
          ally.ward = true;
          buff(side, ally, "Ward/+" + amount, "gains Ward and +" + amount + " health");
        } else {
          ally.atk += amount;
          const bonus = "+" + amount + "/+" + amount;
          buff(side, ally, bonus, "gains " + bonus);
        }
        break;
      }
      case "rally":
        for (const u of me.board) {
          u.atk += amount;
          buff(side, u, "+" + amount, "gains " + amount + " attack");
        }
        break;
      case "weaken": {
        const lost = Math.min(enemy.atk, amount);
        enemy.atk -= lost;
        buff(foe, enemy, "−" + lost, "loses " + lost + " attack");
        break;
      }
    }
  }
  if (a.type === "end") {
    s.turn = foe;
    if (foe === 0) ++s.round;
    them.maxMana = Math.min(10, s.round) + (foe === 1 && s.round <= 2 ? 1 : 0);
    them.mana = them.maxMana;
    for (const u of me.board) if (u.frozen) u.frozen = false;
    for (const u of them.board) u.ready = !u.frozen;
    emit("turn", foe, foe === 0 ? "Your turn." : "Rival’s turn.");
    draw(foe);
  } else if (a.type === "cast") {
    cast(spendCard());
  } else if (a.type === "play") {
    const { card } = spendCard();
    const unit = {
      ...card,
      slot: a.slot,
      uid: s.nextUid++,
      maxHp: card.hp,
      ready: card.skill === "Rush",
      ward: card.skill === "Ward",
    };
    me.board.push(unit);
    emit(
      "play",
      side,
      (side === 0 ? "You summon " : "Your rival summons ") + card.name + ".",
      { unit: { ...unit } },
    );
    switch (card.skill) {
      case "Mend":
        heal(side, 4);
        break;
      case "Blaze":
        damage(foe, null, 2);
        break;
      case "Insight":
        draw(side);
        break;
      case "Rally":
        for (const u of me.board)
          if (u !== unit) {
            ++u.atk;
            emit("buff", side, u.name + " gains 1 attack.", { uid: u.uid });
          }
        break;
    }
  } else {
    const u = me.board.find((x) => x.uid === a.uid),
      v = them.board.find((x) => x.uid === a.target);
    u.ready = false;
    emit(
      "attack",
      side,
      u.name + " attacks " + (v?.name || hero(foe).toLowerCase()) + ".",
      { uid: u.uid, target: a.target },
    );
    const dealt = damage(foe, v, u.atk, u.skill === "Venom");
    const returned = v ? damage(side, u, v.atk, v.skill === "Venom") : 0;
    if (u.skill === "Drain") heal(side, dealt);
    if (v?.skill === "Drain") heal(foe, returned);
    reap(side, u);
    reap(foe, v);
  }
  const loser = s.players.findIndex((p) => p.hp <= 0);
  if (loser !== -1) {
    s.winner = 1 - loser;
    emit(
      "win",
      s.winner,
      s.winner === 0 ? "You win the duel." : "Your rival wins the duel.",
    );
  }
  return events;
}

// Search equivalent slots only once. Hand and deck cards are never mutated.
function choices(s) {
  const seen = new Set();
  return legalActions(s).filter((a) => {
    if (a.type !== "play") return true;
    if (seen.has(a.id)) return false;
    seen.add(a.id);
    return true;
  });
}
function simulate(s, a) {
  const copy = {
    ...s,
    players: s.players.map((p) => ({
      ...p,
      hand: p.hand.slice(),
      deck: p.deck.slice(),
      grave: p.grave.slice(),
      board: p.board.map((u) => ({ ...u })),
    })),
  };
  resolve(copy, a);
  return copy;
}
function evaluate(s, side) {
  if (s.winner !== null) return s.winner === side ? 100000 : -100000;
  const value = (p) =>
    p.hp * 0.82 +
    Math.min(10, p.hp) * 0.65 +
    p.hand.length * 1.1 +
    p.board.reduce(
      (total, u) =>
        total +
        u.atk * (u.frozen ? 0.95 : 1.55) +
        u.hp * 0.93 +
        (u.ward ? 2.7 : 0) +
        (u.skill === "Rebirth" && !u.reborn ? 2 : 0) +
        ({ Guard: 1.1, Venom: 2.2, Drain: 1.8 }[u.skill] || 0),
      0,
    );
  const me = s.players[side],
    enemy = s.players[1 - side];
  const threatened =
    !me.board.some((u) => u.skill === "Guard") &&
    enemy.board.reduce((n, u) => n + (u.frozen ? 0 : u.atk), 0) >= me.hp;
  return value(me) - value(enemy) - (threatened ? 45 : 0);
}
export function chooseAI(s, difficulty = "normal", random = Math.random) {
  if (s.winner !== null) return null;
  const actions = choices(s),
    end = actions.pop();
  if (!actions.length) return end;
  if (difficulty === "easy" && random() < 0.7)
    return actions[Math.floor(random() * actions.length)];
  const side = s.turn,
    hard = difficulty === "hard";
  // Search this turn only. Never inspect the opponent's hand or either draw pile
  // to evaluate a line. Insight contributes hand size, not the identity drawn.
  let frontier = [{ state: s }],
    best = end,
    high = evaluate(s, side) - 0.01;
  const knownIds = new Set(s.players[side].hand.map((c) => c.id));
  for (let depth = 0; depth < (hard ? 6 : 1); depth++) {
    const next = [];
    for (const node of frontier) {
      for (const a of choices(node.state)) {
        if (a.type === "end" || (a.id !== undefined && !knownIds.has(a.id)))
          continue;
        const state = simulate(node.state, a),
          first = node.first || a;
        const score = evaluate(state, side) + random() * (hard ? 0.01 : 0.55);
        if (state.winner === side) return first;
        if (score > high) {
          high = score;
          best = first;
        }
        if (state.winner === null) next.push({ state, first, score });
      }
    }
    frontier = next.sort((a, b) => b.score - a.score).slice(0, 10);
    if (!frontier.length) break;
  }
  return best;
}
