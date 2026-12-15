import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { cards } from "../cards.js";
import { allCards, preset } from "../catalogue.js";
import { events } from "../events.js";
import { act, chooseAI, createGame, legalActions, manaCost } from "../engine.js";

const fresh = () => createGame(preset("Thorn"), preset("Tide"), () => 0.5);
const end = (s) => act(s, { type: "end" });
const event = (effect) => events.find((c) => c.effect === effect);

test("every entity has a story event and each card has its own WebP", () => {
  assert.deepEqual(
    new Set(events.map((c) => c.source)),
    new Set(cards.map((c) => c.id)),
  );
  const prints = new Set();
  for (const card of allCards) {
    const art = readFileSync(new URL(`../art/${card.id}.webp`, import.meta.url));
    assert.equal(art.toString("ascii", 8, 12), "WEBP", card.name);
    const hash = createHash("sha256").update(art).digest("hex");
    assert.ok(!prints.has(hash), card.name);
    prints.add(hash);
  }
});

test("each realm starter includes five events and their companions", () => {
  for (const realm of new Set(cards.map((c) => c.realm))) {
    const deck = preset(realm);
    assert.equal(deck.length, 20);
    assert.equal(new Set(deck).size, 20);
    assert.ok(deck.every((id) => allCards[id].realm === realm));
    const spells = deck.map((id) => allCards[id]).filter((c) => c.skill === "Event");
    assert.equal(spells.length, 5);
    for (const c of spells) assert.ok(deck.includes(c.source), c.name);
  }
});

function hold(s, card) {
  const p = s.players[s.turn];
  p.hand = [card];
  p.mana = 10;
}

function summon(s, skill) {
  const c = cards.find((c) => c.skill === skill);
  hold(s, c);
  const board = s.players[s.turn].board;
  act(s, { type: "play", id: c.id, slot: board.length });
  return board.at(-1);
}

function cast(s, effect, target) {
  const card = event(effect);
  hold(s, card);
  return act(s, { type: "cast", id: card.id, target });
}

test("each event has a tale, a distinct catalogue entry and a playable effect", () => {
  assert.ok(events.length > 100);
  assert.equal(new Set(events.map((c) => c.name)).size, events.length);
  const before = JSON.stringify(allCards);
  for (const c of events) {
    assert.equal(allCards[c.id], c);
    assert.equal(c.skill, "Event");
    assert.equal(cards[c.source].realm, c.realm);
    assert.ok(c.origin && c.lore && c.text && c.amount > 0, c.name);
    assert.ok(Number.isInteger(c.cost) && c.cost >= 1 && c.cost <= 10, c.name);
    const s = fresh();
    summon(s, "Guard");
    end(s);
    const me = s.players[s.turn];
    for (const skill of ["Rush", "Guard", "Rebirth", "Drain", "Ward"])
      summon(s, skill);
    me.hp = 10;
    hold(s, c);
    const a = legalActions(s).find((m) => m.type === "cast");
    assert.ok(a, c.name);
    const [first, result] = act(s, a);
    assert.equal(first.type, "cast");
    assert.equal(first.card, c);
    assert.equal(first.side, s.turn);
    assert.equal(first.target, a.target);
    assert.ok(result, c.name);
    assert.equal(me.mana, 10 - manaCost(c, me));
    assert.equal(me.board.length, 5);
    assert.equal(me.grave[0], c);
  }
  assert.equal(JSON.stringify(allCards), before);
});

test("only your own matching entity grants a discount, down to one mana", () => {
  const s = fresh();
  const card = events.find((c) => c.effect === "bolt" && c.cost > 1);
  const source = cards[card.source];
  const [me, them] = s.players;
  hold(s, source);
  act(s, { type: "play", id: source.id, slot: 2 });
  assert.equal(manaCost(card, them), card.cost);
  assert.equal(manaCost(source, me), source.cost);
  assert.equal(manaCost({ ...card, cost: 1 }, me), 1);
  hold(s, card);
  me.mana = card.cost - 1;
  const [cast] = act(s, { type: "cast", id: card.id, target: null });
  assert.equal(cast.cost, card.cost - 1);
  assert.equal(me.mana, 0);
});

test("casts require mana, the right side and a useful target", () => {
  const s = fresh();
  for (const effect of ["storm", "rally", "mend", "feast", "bless", "strike"]) {
    hold(s, event(effect));
    assert.deepEqual(legalActions(s), [{ type: "end" }]);
  }
  const enemy = summon(s, "Guard");
  end(s);
  const ally = summon(s, "Rush");
  for (const [effect, target] of [
    ["ward", enemy.uid],
    ["strike", null],
    ["bolt", ally.uid],
    ["bolt", undefined],
    ["draw", enemy.uid],
    ["drain", 999],
  ])
    assert.throws(() => cast(s, effect, target), /Illegal Tale action/);
  const c = event("bolt");
  hold(s, c);
  s.players[1].mana = manaCost(c, s.players[1]) - 1;
  assert.throws(() => act(s, { type: "cast", id: c.id, target: null }));
  assert.throws(() => act(s, { type: "play", id: c.id, slot: 1 }));
  assert.equal(s.players[1].hand[0], c);
});

test("AI can cast lethal past a Guard without mutating the game in search", () => {
  const s = fresh();
  summon(s, "Guard");
  end(s);
  const c = event("bolt");
  hold(s, c);
  s.players[0].hp = c.amount;
  const before = JSON.stringify(s);
  const a = chooseAI(s, "hard");
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(a, { type: "cast", id: c.id, target: null });
  act(s, a);
  assert.equal(s.winner, 1);
  assert.deepEqual(legalActions(s), []);
});

test("a storm hits each original entity once, resolving Ward, defeat and Rebirth", () => {
  const s = fresh();
  const first = summon(s, "Guard"),
    second = summon(s, "Rebirth"),
    third = summon(s, "Ward"),
    last = summon(s, "Rush");
  first.hp = second.hp = last.hp = 1;
  end(s);
  const log = cast(s, "storm");
  assert.equal(log.filter((e) => e.type === "death").length, 3);
  const [reborn, survivor] = s.players[0].board;
  assert.equal(reborn.reborn, true);
  assert.equal(reborn.hp, 1);
  assert.equal(survivor, third);
  assert.equal(survivor.ward, false);
  assert.equal(s.players[0].grave.length, 2);
});

test("drain heals only actual damage and ranged strikes cannot provoke retaliation", () => {
  const s = fresh();
  const shield = summon(s, "Ward"),
    guard = summon(s, "Guard");
  end(s);
  const me = s.players[1];
  me.hp = 10;
  cast(s, "drain", shield.uid);
  assert.equal(me.hp, 10);
  shield.hp = 1;
  cast(s, "drain", shield.uid);
  assert.equal(me.hp, 11);
  const hp = guard.hp;
  cast(s, "strike", guard.uid);
  assert.equal(guard.hp, Math.max(0, hp - event("strike").amount));
  assert.equal(me.hp, 11);
});

test("frost bypasses Ward for one turn and weakening cannot make attack negative", () => {
  const s = fresh();
  const u = summon(s, "Ward");
  end(s);
  cast(s, "frost", u.uid);
  assert.equal(u.ward, false);
  u.atk = 1;
  cast(s, "weaken", u.uid);
  assert.equal(u.atk, 0);
  end(s);
  assert.equal(u.frozen, true);
  assert.equal(u.ready, false);
  assert.throws(() => act(s, { type: "attack", uid: u.uid, target: null }));
  end(s);
  end(s);
  assert.equal(u.frozen, false);
  assert.equal(u.ready, true);
  assert.equal(u.atk, 0);
});

test("stat changes persist and feast heals to the raised maximum", () => {
  const s = fresh();
  const me = s.players[0],
    a = summon(s, "Rush"),
    b = summon(s, "Guard");
  const hp = a.hp,
    atk = a.atk,
    other = b.atk;
  const bonus = event("bless").amount,
    extra = event("ward").amount,
    rally = event("rally").amount;
  cast(s, "bless", a.uid);
  cast(s, "ward", a.uid);
  cast(s, "rally");
  assert.equal(a.ward, true);
  assert.equal(a.hp, hp + bonus + extra);
  assert.equal(a.hp, a.maxHp);
  assert.equal(a.atk, atk + bonus + rally);
  assert.equal(b.atk, other + rally);
  me.hp = 1;
  a.hp--;
  cast(s, "feast");
  assert.equal(me.hp, 1 + event("feast").amount);
  assert.equal(a.hp, a.maxHp);
  cast(s, "mend");
  assert.equal(
    me.hp,
    Math.min(25, 1 + event("feast").amount + event("mend").amount),
  );
  end(s);
  end(s);
  assert.equal(a.atk, atk + bonus + rally);
});

test("casting frees a hand space before drawing and overflow is discarded", () => {
  const s = fresh(),
    me = s.players[0],
    card = event("draw");
  hold(s, card);
  me.hand.push(...me.deck.splice(-8));
  const next = me.deck.at(-1);
  const log = act(s, { type: "cast", id: card.id });
  assert.equal(me.hand.length, 9);
  assert.equal(me.hand.at(-1), next);
  assert.equal(log.filter((e) => e.type === "burn").length, card.amount - 1);
  assert.equal(me.grave.length, card.amount);
});

test("study heals before a draw and drawing events respect fatigue", () => {
  const s = fresh(),
    me = s.players[0];
  me.hp = 1;
  me.deck = [];
  cast(s, "study");
  assert.equal(me.hp, event("study").amount);
  assert.equal(me.fatigue, 1);
  me.hp = 2;
  cast(s, "draw");
  assert.equal(me.fatigue, 2);
  assert.equal(s.winner, 1);
});

test("mixed starter decks finish AI matches and conserve every card", () => {
  let seed = 9042;
  const random = () =>
    ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const realms = [...new Set(cards.map((c) => c.realm))];
  const decks = realms.map(preset);
  const casts = new Set();
  for (const [i, deck] of decks.entries()) {
    assert.ok(deck.some((id) => allCards[id].skill === "Event"));
    for (const level of ["easy", "normal", "hard"]) {
      const opponent = decks[(i + 1) % decks.length];
      const s = createGame(deck, opponent, random);
      let moves = 0;
      while (s.winner === null) {
        assert.ok(++moves < 500);
        const a = chooseAI(s, level, random);
        if (a.type === "cast") casts.add(level);
        act(s, a);
      }
      for (const [side, p] of s.players.entries()) {
        const pile = [...p.hand, ...p.board, ...p.grave, ...p.deck];
        assert.equal(pile.length, 20);
        assert.deepEqual(
          new Set(pile.map((c) => c.id)),
          new Set(side ? opponent : deck),
        );
      }
    }
  }
  assert.equal(casts.size, 3);
});
