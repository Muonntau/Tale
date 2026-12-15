import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Box3 } from "../three.js";
import { cards } from "../cards.js";
import { model } from "../models.js";

function pose(group, time, progress) {
  group.userData.animate(time, progress);
  group.updateMatrixWorld(true);
  const matrices = [];
  group.traverse((o) => {
    if (o.isMesh) matrices.push(...o.matrixWorld.elements);
  });
  return matrices;
}

test("Every Tale miniature has distinct painted geometry and animated idle and strike poses", () => {
  const designs = new Set();
  for (const card of cards) {
    const group = model(card);
    const hash = createHash("sha256");
    let triangles = 0, draws = 0;
    group.traverse((o) => {
      if (!o.isMesh) return;
      const { position, color, normal } = o.geometry.attributes;
      const { index } = o.geometry;
      assert.ok(index && index.count % 3 === 0, card.name);
      assert.ok(index.array.every((i) => i < position.count), card.name);
      triangles += index.count / 3;
      draws++;
      for (let i = 0; i < normal.array.length; i += 3) {
        const n = normal.array;
        const length2 = n[i] ** 2 + n[i + 1] ** 2 + n[i + 2] ** 2;
        assert.ok(Math.abs(length2 - 1) < 1e-5, card.name);
      }
      assert.equal(position.count, color.count, card.name);
      assert.equal(position.count, normal.count, card.name);
      for (const attr of [position, color, normal]) {
        assert.ok(attr.array.every(Number.isFinite), card.name);
        hash.update(attr.array);
      }
    });
    // All figures keep sculpted detail, including the smaller animals, while
    // remaining batched by articulated part for a ten-piece board.
    assert.ok(triangles >= 12000 && triangles < 120000, card.name);
    assert.ok(draws <= 30, card.name);
    const design = hash.digest("hex");
    assert.ok(!designs.has(design), card.name);
    designs.add(design);
    const idle = pose(group, 0, 0);
    assert.notDeepEqual(pose(group, 1, 0), idle, card.name);
    const windup = pose(group, 0, 0.19);
    const impact = pose(group, 0, 0.5);
    const recovery = pose(group, 0, 0.71);
    for (const frame of [windup, impact, recovery]) {
      assert.ok(frame.every(Number.isFinite), card.name);
      assert.notDeepEqual(frame, idle, card.name);
    }
    assert.notDeepEqual(windup, impact, card.name);
    assert.notDeepEqual(recovery, impact, card.name);
    assert.deepEqual(pose(group, 0, 1), idle, card.name);
    const box = new Box3().setFromObject(group);
    assert.ok(box.max.y > 0.45 && box.max.y < 1.9, card.name);
    assert.ok(Math.abs(box.min.y) < 0.12, card.name);
  }
});
