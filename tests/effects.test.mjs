import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Scene, Vector3 } from "../three.js";
import { allCards } from "../catalogue.js";
import { magic } from "../effects.js";

test("Each attack and cast has distinct 3D effects and releases its resources", () => {
  const scene = new Scene(), signatures = new Set();
  const from = new Vector3(1, 0.7, 2), to = new Vector3(-1, 0.7, -2);
  for (const card of allCards) {
    const play = magic(scene, card, from, to, 0.8);
    const signature = createHash("sha256");
    const owned = new Set();
    function track(resource) {
      owned.add(resource);
      resource.addEventListener("dispose", () => owned.delete(resource));
    }
    scene.traverse((o) => {
      if (o.isMesh) {
        track(o.geometry);
        const { position, color } = o.geometry.attributes;
        assert.ok(position.array.every(Number.isFinite), card.name);
        signature.update(position.array);
        if (color) signature.update(color.array);
      }
      if (o.material) track(o.material);
      if (o.material?.map) track(o.material.map);
      if (o.isInstancedMesh) track(o);
    });
    const key = signature.digest("hex");
    assert.ok(!signatures.has(key), card.name);
    signatures.add(key);

    let firstPose;
    const burst = scene.getObjectByProperty("isInstancedMesh", true);
    for (const t of [0.2, 0.5, 0.82]) {
      play(t);
      const pose = burst.instanceMatrix.array;
      assert.ok(pose.every(Number.isFinite), card.name);
      if (t === 0.5) {
        assert.ok(burst.visible, card.name);
        firstPose = pose.slice();
      } else if (t > 0.5) assert.notDeepEqual(pose, firstPose, card.name);
    }
    play(1);
    assert.equal(scene.children.length, 0, card.name);
    assert.equal(owned.size, 0, card.name);
  }
});

test("An effect tolerates a self-target and early cancellation", () => {
  const scene = new Scene(), here = new Vector3(0, 0.7, 0);
  const play = magic(scene, allCards[0], here, here);
  play(0.38);
  scene.traverse((o) => {
    if (o.isMesh)
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
  });
  play(1);
  play(1);
  assert.equal(scene.children.length, 0);
});
