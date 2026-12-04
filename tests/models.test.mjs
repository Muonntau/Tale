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
    group.traverse((o) => {
      if (!o.isMesh) return;
      const { position, color, normal } = o.geometry.attributes;
      assert.equal(position.count, color.count, card.name);
      assert.equal(position.count, normal.count, card.name);
      for (const attr of [position, color, normal]) {
        assert.ok(attr.array.every(Number.isFinite), card.name);
        hash.update(attr.array);
      }
    });
    const design = hash.digest("hex");
    assert.ok(!designs.has(design), card.name);
    designs.add(design);
    const idle = pose(group, 0, 0);
    assert.notDeepEqual(pose(group, 1, 0), idle, card.name);
    assert.notDeepEqual(pose(group, 0, 0.5), idle, card.name);
    assert.deepEqual(pose(group, 0, 1), idle, card.name);
    const box = new Box3().setFromObject(group);
    assert.ok(box.max.y > 0.45 && box.max.y < 1.9, card.name);
    assert.ok(Math.abs(box.min.y) < 0.12, card.name);
  }
});
