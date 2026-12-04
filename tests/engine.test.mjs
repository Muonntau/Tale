// Run from the project directory with node --test tests/engine.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { cards } from "../cards.js";
import {
  act,
  createGame,
  legalActions,
  chooseAI,
  descriptions,
} from "../engine.js";

let seed = 92345;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const realms = [...new Set(cards.map((c) => c.realm))];
const deck = (i) => cards.filter((c) => c.realm === realms[i]).map((c) => c.id);
const fresh = () => createGame(deck(0), deck(1), random);
function summon(s, skill, slot = 0) {
  const c = cards.find((c) => c.skill === skill);
  const p = s.players[s.turn];
  p.hand = [c];
  p.mana = 10;
  act(s, { type: "play", id: c.id, slot });
  return p.board.find((u) => u.slot === slot);
}
function strike(s, u, v) {
  return act(s, { type: "attack", uid: u.uid, target: v?.uid ?? null });
}
const end = (s) => act(s, { type: "end" });

test("catalogue and starter decks", () => {
  assert.equal(cards.length, 100);
  assert.equal(new Set(cards.map((c) => c.name)).size, 100);
  assert.equal(realms.length, 5);
  for (const c of cards) {
    assert.ok(descriptions[c.skill]);
    assert.ok(c.cost >= 1 && c.cost <= 10 && c.atk > 0 && c.hp > 0);
  }
  for (let i = 0; i < 5; i++)
    assert.doesNotThrow(() => createGame(deck(i), deck(i)));
  assert.throws(() => createGame(Array(20).fill(0), deck(1)));
});

test("opening, mana, no early attack, slot occupancy and illegal actions", () => {
  const s = fresh(),
    [a, b] = s.players;
  assert.deepEqual(
    [a.hand.length, b.hand.length, a.mana, b.mana],
    [4, 4, 1, 0],
  );
  const guard = summon(s, "Guard");
  assert.throws(() => strike(s, guard));
  a.hand = [cards[0]];
  assert.throws(() => act(s, { type: "play", id: a.hand[0].id, slot: 0 }));
  end(s);
  assert.equal(b.hand.length, 5);
  assert.equal(b.mana, 2);
  end(s);
  assert.equal(a.mana, 2);
  strike(s, guard);
  assert.throws(() => strike(s, guard));
});

test("Guard forces targeting, Rush attacks, retaliation is simultaneous", () => {
  const s = fresh();
  const guard = summon(s, "Guard");
  end(s);
  const rush = summon(s, "Rush");
  assert.throws(() => strike(s, rush));
  guard.hp = rush.hp = 1;
  const events = strike(s, rush, guard);
  assert.equal(events.filter((e) => e.type === "death").length, 2);
  assert.ok(s.players.every((p) => !p.board.length && p.grave.length === 1));
});

test("Ward prevents Venom once, including while attacking", () => {
  const s = fresh(),
    venom = summon(s, "Venom");
  venom.hp = 100;
  end(s);
  const ward = summon(s, "Ward");
  ward.hp = 100;
  ward.ready = true;
  strike(s, ward, venom);
  assert.equal(ward.hp, 100);
  assert.equal(ward.ward, false);
  end(s);
  strike(s, venom, ward);
  assert.equal(s.players[1].board.length, 0);
});

test("Rebirth creates a new exhausted unit only once", () => {
  const s = fresh(),
    first = summon(s, "Rebirth", 3);
  first.hp = 1;
  end(s);
  strike(s, summon(s, "Rush"), first);
  const next = s.players[0].board[0];
  assert.notEqual(next.uid, first.uid);
  assert.deepEqual(
    [next.slot, next.hp, next.atk, next.ready],
    [3, 1, 1, false],
  );
  strike(s, summon(s, "Rush", 1), next);
  assert.equal(s.players[0].board.length, 0);
});

test("Drain caps overkill, Mend caps health, Rally buffs only allies, Blaze ends play", () => {
  const s = fresh(),
    [a, b] = s.players;
  const drain = summon(s, "Drain");
  drain.hp = 100;
  drain.atk = 20;
  a.hp = 20;
  end(s);
  const rush = summon(s, "Rush");
  rush.hp = 1;
  strike(s, rush, drain);
  assert.equal(a.hp, 21);
  end(s);
  summon(s, "Mend", 1);
  assert.equal(a.hp, 25);
  const rally = summon(s, "Rally", 2);
  assert.equal(drain.atk, 21);
  assert.equal(rally.atk, cards.find((c) => c.id === rally.id).atk);
  b.hp = 2;
  summon(s, "Blaze", 3);
  assert.equal(s.winner, 0);
  assert.deepEqual(legalActions(s), []);
  assert.throws(() => end(s));
});

test("Insight, overflow, escalating fatigue", () => {
  const s = fresh(),
    [a, b] = s.players;
  summon(s, "Insight");
  assert.equal(a.hand.length, 1);
  b.hand = cards.slice(0, 9);
  assert.ok(end(s).some((e) => e.type === "burn"));
  a.deck = [];
  a.hp = 3;
  end(s);
  assert.equal(a.hp, 2);
  end(s);
  end(s);
  assert.equal(s.winner, 1);
});

test("all realm matchups and AI levels finish with legal actions and conserved cards", () => {
  const record = { first: 0, second: 0, rounds: 0 };
  const before = JSON.stringify(cards);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const s = createGame(deck(i), deck(j), random);
      const level = ["easy", "normal", "hard"][(i + j) % 3];
      let moves = 0;
      while (s.winner === null) {
        assert.ok(++moves < 500);
        const snapshot = JSON.stringify(s);
        const action = chooseAI(s, level, random);
        assert.equal(JSON.stringify(s), snapshot);
        act(s, action);
        for (const p of s.players) {
          assert.equal(
            p.board.length + p.deck.length + p.hand.length + p.grave.length,
            20,
          );
          assert.equal(
            new Set(p.board.map((u) => u.slot)).size,
            p.board.length,
          );
          assert.ok(
            p.mana >= 0 &&
              p.mana <= 10 &&
              p.hand.length <= 9 &&
              p.board.length <= 5,
          );
        }
      }
      record[s.winner ? "second" : "first"]++;
      record.rounds += s.round;
    }
  assert.equal(JSON.stringify(cards), before);
  console.log(record);
});

test("hard AI finds forced lethal through a Guard", () => {
  const s = fresh(),
    [a, b] = s.players;
  const weak = summon(s, "Rush"),
    strong = summon(s, "Guard", 1);
  weak.atk = 1;
  strong.atk = 8;
  end(s);
  const guard = summon(s, "Guard");
  guard.hp = 1;
  b.hp = 8;
  end(s);
  a.hand = [];
  const first = chooseAI(s, "hard", random);
  assert.deepEqual(first, { type: "attack", uid: weak.uid, target: guard.uid });
  act(s, first);
  act(s, chooseAI(s, "hard", random));
  assert.equal(s.winner, 0);
});

test("the temporary second-player crystal expires and capacity stops at ten", () => {
  const s = fresh();
  for (let round = 1; round <= 12; round++) {
    assert.equal(s.players[0].mana, Math.min(round, 10));
    end(s);
    assert.equal(s.players[1].mana, Math.min(round, 10) + (round <= 2 ? 1 : 0));
    end(s);
  }
});
