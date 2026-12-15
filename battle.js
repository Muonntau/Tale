import * as T from "./three.js";
import { model } from "./models.js";
import { allCards } from "./catalogue.js";
import { magic } from "./effects.js";
import {
  createGame,
  legalActions,
  manaCost,
  act,
  chooseAI,
  descriptions,
  rules,
} from "./engine.js";
import { sound, cardHTML, inspect, icon } from "./ui.js";
import { audioEnabled, toggleAudio } from "./audio.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const key = (side, slot) => side * 5 + slot;
const realms = {
  Ember: 0xff8038,
  Tide: 0x67cfff,
  Thorn: 0x83e492,
  Dusk: 0xbd8cff,
  Dawn: 0xffce64,
};
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => x * x * (3 - 2 * x);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const dispose = (obj) => {
  obj.removeFromParent();
  obj.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    o.geometry?.dispose();
    for (const m of [].concat(o.material || [])) {
      m.map?.dispose();
      m.dispose();
    }
  });
};

// The camera and HTML buttons share the same surface coordinates. That keeps
// targeting keyboard-accessible even when the stage is resized mid-animation.
function stage(field) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const units = new Map(),
    seats = [],
    effects = [];
  const angle = 0.76,
    sin = Math.sin(angle),
    cos = Math.cos(angle);
  camera.position.set(0, 50 * sin, 50 * cos);
  camera.lookAt(0, 0, 0);
  let renderer,
    width = 1,
    height = 1,
    spacing = 1,
    row = 1,
    top = 1,
    scale = 1,
    frame = 0,
    stopped = false;
  try {
    renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
    renderer.domElement.setAttribute("aria-hidden", "true");
    field.prepend(renderer.domElement);
  } catch {
    /* The illustrated board remains playable without WebGL. */
  }
  scene.add(new T.HemisphereLight(0xfff0db, 0xc7b3e1, 1.8));
  // A shared light avoids recompiling every material as the number of
  // simultaneous bursts changes during an area spell.
  const flare = new T.PointLight(0xffffff, 0);
  scene.add(flare);
  for (const [color, intensity, x, y, z] of [
    [0xffd799, 2.4, -3, 6, 4],
    [0x77ddff, 3, 2, 3, -4],
  ]) {
    const l = new T.DirectionalLight(color, intensity);
    l.position.set(x, y, z);
    scene.add(l);
  }
  function mesh(g, m, parent = scene) {
    const o = new T.Mesh(g, m);
    parent.add(o);
    return o;
  }
  function flat(g, color, opacity, parent) {
    const m = mesh(
      g,
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      parent,
    );
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  // Gilded constellations are procedural so they stay sharp at any board size.
  const parchment = document.createElement("canvas");
  parchment.width = parchment.height = 384;
  const pen = parchment.getContext("2d");
  pen.translate(192, 192);
  const glow = pen.createRadialGradient(0, 0, 5, 0, 0, 192);
  glow.addColorStop(0, "#fff0");
  glow.addColorStop(0.68, "#ffffff04");
  glow.addColorStop(0.79, "#ffffff44");
  glow.addColorStop(1, "#fff0");
  pen.fillStyle = glow;
  pen.fillRect(-192, -192, 384, 384);
  pen.strokeStyle = "#fff";
  pen.lineWidth = 1.5;
  for (let i = 0; i < 96; i++) {
    pen.rotate(Math.PI / 48);
    pen.beginPath();
    pen.moveTo(0, 145);
    pen.lineTo(0, i % 8 === 0 ? 156 : 149);
    pen.stroke();
    if (i % 8 === 0) {
      pen.beginPath();
      pen.moveTo(0, 165);
      pen.lineTo(5, 156);
      pen.lineTo(0, 140);
      pen.lineTo(-5, 156);
      pen.closePath();
      pen.stroke();
    }
  }
  const sigil = new T.CanvasTexture(parchment);
  const sparks = new T.BufferGeometry(),
    dust = new Float32Array(90 * 3);
  const motes = new T.Points(
    sparks,
    new T.PointsMaterial({
      color: 0xffd184,
      size: 0.028,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  sparks.setAttribute("position", new T.BufferAttribute(dust, 3));
  motes.frustumCulled = false;
  scene.add(motes);
  for (let i = 0; i < 10; i++) {
    const base = new T.Group();
    scene.add(base);
    const floor = flat(new T.CircleGeometry(0.96, 64), 0x07101c, 0.42, base);
    const rim = flat(new T.RingGeometry(0.938, 0.96, 80), 0xe5c283, 0.63, base);
    const inner = flat(
      new T.RingGeometry(0.83, 0.84, 80),
      0xe5c283,
      0.42,
      base,
    );
    const glyph = flat(new T.PlaneGeometry(2.36, 2.36), 0xffd283, 0.6, base);
    glyph.material.map = sigil;
    glyph.position.y = 0.004;
    const marks = new T.Group();
    base.add(marks);
    for (let j = 0; j < 4; j++) {
      const mark = flat(
        new T.RingGeometry(0.855, 0.92, 12, 1, (j * Math.PI) / 2, 0.06),
        0xfada92,
        0.85,
        marks,
      );
      mark.position.y = 0.01;
    }
    seats.push({ base, floor, rim, inner, marks, glyph, active: false });
  }
  function point(i) {
    if (i === -1) return { x: width / 2, y: 27 };
    if (i === -2) return { x: width * 0.14, y: height };
    return {
      x: width / 2 + ((i % 5) - 2) * spacing,
      y: top + (i >= 5 ? 0.72 : 1.72) * row,
    };
  }
  function world(i) {
    const p = point(i);
    return new T.Vector3(
      (p.x - width / 2) / 100,
      0,
      (p.y - height / 2) / (100 * sin),
    );
  }
  function resize() {
    width = field.clientWidth || 1;
    height = field.clientHeight || 1;
    top = Math.min(height * 0.21, width < 760 ? 51 : 67);
    row = Math.max(20, (height - top - 12) / 2);
    spacing = Math.min(width * 0.193, row * 1.65, 210);
    scale = Math.min(spacing * 0.58, row * 0.53) / 100;
    camera.left = -width / 200;
    camera.right = width / 200;
    camera.top = height / 200;
    camera.bottom = -height / 200;
    camera.updateProjectionMatrix();
    renderer?.setSize(width, height, false);
    seats.forEach(({ base }, i) => {
      base.position.copy(world(i));
      base.position.y = -0.03;
      base.scale.set(
        (spacing * 0.445) / 100,
        1,
        Math.min(row * 0.34, spacing * 0.35) / 100,
      );
    });
  }
  function position(el, i) {
    const p = point(i);
    Object.assign(el.style, {
      left: p.x + "px",
      top: p.y + "px",
      width: spacing * 0.98 + "px",
      height: Math.max(35, row * 0.9) + "px",
    });
  }
  function sync(state, available, selected) {
    const alive = new Set();
    seats.forEach((s, i) => {
      const u = state.players[+(i >= 5)].board.find((v) => v.slot === i % 5);
      s.active = available.includes(i) || i === selected;
      s.rim.material.color.setHex(
        s.active
          ? 0xffcf56
          : u?.ready && i < 5
            ? 0x72ffe5
            : u
              ? realms[u.realm]
              : 0xc4aa78,
      );
      s.rim.material.opacity = s.active || u ? 1 : 0.55;
      s.floor.material.opacity = u ? 0.52 : 0.24;
      s.floor.material.color.setHex(s.active ? 0x654315 : 0x0a1421);
      s.inner.material.color.copy(s.rim.material.color);
      s.glyph.material.color.copy(s.rim.material.color);
      s.glyph.material.opacity = s.active ? 1 : u ? 0.82 : 0.42;
      if (!u || !renderer) return;
      alive.add(u.uid);
      if (!units.has(u.uid)) {
        const body = model(u),
          group = new T.Group();
        group.add(body);
        scene.add(group);
        const shield = mesh(
          new T.SphereGeometry(0.81, 24, 16),
          new T.MeshBasicMaterial({
            color: 0x8cdcff,
            wireframe: true,
            transparent: true,
            opacity: 0.11,
            depthWrite: false,
          }),
          group,
        );
        shield.position.y = 0.74;
        units.set(u.uid, { group, body, shield, card: u, born: performance.now() });
      }
      const e = units.get(u.uid);
      e.i = i;
      e.shield.visible = !!u.ward;
    });
    for (const [uid, e] of units)
      if (!alive.has(uid)) {
        dispose(e.group);
        units.delete(uid);
      }
  }
  function burst(i, color, up = false) {
    if (!renderer || reduced) return;
    const group = new T.Group();
    group.position.copy(world(i));
    group.scale.setScalar(scale);
    scene.add(group);
    const ring = flat(new T.RingGeometry(0.87, 1, 56), color, 1, group);
    ring.position.y = 0.08;
    flare.position.copy(group.position);
    flare.position.y = scale;
    flare.color.setHex(color);
    flare.distance = 5 * scale;
    flare.userData.start = performance.now();
    const shards = new T.InstancedMesh(
      new T.OctahedronGeometry(),
      new T.MeshBasicMaterial(),
      24,
    );
    group.add(shards);
    shards.frustumCulled = false;
    const pose = new T.Object3D();
    const particles = Array.from({ length: shards.count }, (_, index) => {
      shards.setColorAt(index, new T.Color(Math.random() < 0.3 ? 0xffefbe : color));
      const a = Math.random() * 6.28,
        d = 0.6 + Math.random() * 1.1;
      return {
        index,
        size: 0.025 + Math.random() * 0.055,
        x: Math.cos(a) * d,
        z: Math.sin(a) * d,
        y: 1 + Math.random() * 2,
      };
    });
    effects.push({
      start: performance.now(),
      group,
      step(t) {
        ring.scale.setScalar(0.2 + t * 1.65);
        ring.material.opacity = 1 - t;
        for (const { index, size, x, z, y } of particles) {
          pose.position.set(x * t, up ? y * t : 0.6 + y * t - 3 * t * t, z * t);
          pose.scale.setScalar(size * (1 - t));
          pose.rotation.z = t * 8;
          pose.updateMatrix();
          shards.setMatrixAt(index, pose.matrix);
        }
        shards.instanceMatrix.needsUpdate = true;
      },
    });
  }
  // Hero anchors sit at the edges of the stage. Keep the impact inside
  // the canvas even when the camera is looking down on a tall miniature.
  function anchor(i) {
    const v = world(i);
    v.y = 0.7 * scale;
    if (i < 0) v.z += (v.y * cos + (i === -1 ? 0.24 : -0.35)) / sin;
    return v;
  }
  function spell(card, from, to, duration) {
    if (!renderer || reduced) return;
    effects.push({
      start: performance.now(),
      duration,
      step: magic(scene, card, from, to, scale),
    });
  }
  function cast(card, side, dest, duration) {
    const from = new T.Vector3(0, 0.8 * scale, 0.8 * scale * cos / sin);
    const to = dest == null ? anchor(side ? 7 : 2) : anchor(dest);
    spell(card, from, to, duration);
  }
  function attack(uid, target, duration) {
    const e = units.get(uid);
    if (!e || reduced) return;
    e.strike = { start: performance.now(), target, duration };
    spell(e.card, anchor(e.i), anchor(target), duration);
  }
  function draw(now) {
    if (stopped || !renderer) return;
    frame = requestAnimationFrame(draw);
    const t = now / 1000;
    if (flare.userData.start !== undefined)
      flare.intensity = 5 * scale * scale * clamp(1 - (now - flare.userData.start) / 570);
    const drift = reduced ? 0 : t;
    for (let j = 0; j < 90; j++) {
      dust[j * 3] =
        ((Math.sin(j * 87.62) * 0.5 + 0.018 * Math.sin(drift * 0.4 + j)) *
          width) /
        100;
      dust[j * 3 + 1] = 0.1;
      dust[j * 3 + 2] =
        ((0.5 - ((j * 0.619 + drift * (0.009 + (j % 5) * 0.002)) % 1)) *
          height) /
        (100 * sin);
    }
    sparks.attributes.position.needsUpdate = true;
    for (const s of seats) if (s.active && !reduced) s.marks.rotation.y = t;
    for (const e of units.values()) {
      const { group, body, i } = e;
      let a = 0;
      group.position.copy(world(i));
      // Show the faces of both rows at rest, then turn into the attack.
      const facing = (i % 5 > 2 ? -1 : 1) * (i >= 5 ? 0.33 : 0.86);
      group.rotation.y = facing;
      if (e.strike) {
        a = clamp((now - e.strike.start) / e.strike.duration);
        const f = ease(a < 0.44 ? a / 0.44 : (1 - a) / 0.56);
        const target = world(e.strike.target);
        const heading = Math.atan2(
          target.x - group.position.x,
          target.z - group.position.z,
        );
        const turn = Math.atan2(Math.sin(heading - facing), Math.cos(heading - facing));
        group.rotation.y += turn * ease(clamp(Math.min(a, 1 - a) * 5));
        group.position.lerp(target, 0.81 * f);
        group.position.y += scale * 0.45 * f;
        if (a === 1) e.strike = null;
      }
      const arrival = reduced ? 1 : clamp((now - e.born) / 340);
      group.scale.setScalar(scale * (0.07 + 0.93 * ease(arrival)));
      body.userData.animate?.(reduced ? 0 : t, a);
    }
    for (let j = effects.length - 1; j >= 0; j--) {
      const fx = effects[j],
        p = clamp((now - fx.start) / (fx.duration ?? 570));
      fx.step(p);
      if (p >= 1) {
        if (fx.group) dispose(fx.group);
        effects.splice(j, 1);
      }
    }
    renderer.render(scene, camera);
  }
  resize();
  draw(performance.now());
  return {
    resize,
    position,
    point,
    sync,
    attack,
    cast,
    burst,
    webgl: !!renderer,
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      for (const fx of effects) if (!fx.group) fx.step(1);
      dispose(scene);
      renderer?.dispose();
      renderer?.forceContextLoss();
    },
  };
}

export function startBattle(root, deckIds, enemyIds, difficulty, onExit) {
  const state = createGame(deckIds, enemyIds),
    [me, foe] = state.players;
  const catalogue = new Map(allCards.map((c) => [c.id, c]));
  const avatars = [deckIds, enemyIds].map((ids) =>
    ids.map((id) => catalogue.get(id).source ?? id).reduce((a, b) =>
      catalogue.get(a).cost >= catalogue.get(b).cost ? a : b,
    ),
  );
  const history = ["The duel begins. You go first."];
  let picked = null,
    busy = false,
    closed = false,
    dialog = "",
    last = "";
  root.innerHTML = `<section class="battle" aria-label="Tale duel">
    <header class="bt-bar"><button class="bt-btn" data-do="quit">‹ Leave</button><span class="bt-brand">TALE</span>
      <span class="bt-round"></span><span class="bt-spacer"></span>
      <button class="bt-btn bt-audio" data-do="audio" aria-label="Toggle sound" aria-pressed="${audioEnabled()}">${icon(audioEnabled() ? "on" : "off")}</button>
      <button class="bt-btn" data-do="log">Battle log</button><button class="bt-btn" data-do="help">Rules</button></header>
    <div class="bt-field"><div class="bt-rival"></div><div class="bt-slots"></div><div class="bt-fx" aria-hidden="true"></div></div>
    <div class="bt-controls"><div class="bt-self"></div><div class="bt-hint" aria-live="polite"></div><button class="bt-end" data-do="end">End turn</button></div>
    <div class="bt-hand" aria-label="Your hand"></div><div class="bt-shade"></div></section>`;
  const el = root.querySelector(".battle"),
    q = (s) => el.querySelector(s);
  const field = q(".bt-field"),
    board = stage(field),
    hand = q(".bt-hand"),
    shade = q(".bt-shade");
  const bySlot = (i) =>
    state.players[+(i >= 5)].board.find((u) => u.slot === i % 5);
  const ready = () => !busy && !state.turn && state.winner === null;
  const allowed = () => (ready() ? legalActions(state) : []);
  const matching = () =>
    allowed().filter(
      (a) =>
        picked &&
        (picked.hand
          ? a.id === picked.id
          : a.type === "attack" && a.uid === picked.uid),
    );
  function spot(a) {
    if (a.type === "play") return a.slot;
    if (a.target === null) return -1;
    if (a.target === undefined) return undefined;
    const ally = me.board.find((u) => u.uid === a.target);
    return ally ? ally.slot : key(1, foe.board.find((u) => u.uid === a.target).slot);
  }
  const btn = (action, text) =>
    `<button class="bt-btn" data-do="${action}">${text}</button>`;
  function hero(i, target, verb) {
    const p = state.players[i];
    return `<button class="bt-hero" data-do="${i && target ? "face" : "hero" + i}" title="${i && target ? verb + " rival hero" : "View hero and discard pile"}">
      <img src="art/${avatars[i]}.webp" alt=""><span><strong>${i ? (target ? verb + " rival" : "Rival · " + difficulty) : "You"}</strong>
      &nbsp; <em>♥ ${p.hp}</em> &nbsp; <span class="bt-mana" title="Mana">◆ ${p.mana}/${p.maxMana}</span>
      <small>${p.deck.length} in deck · ${p.hand.length} in hand</small></span></button>`;
  }
  function layout() {
    board.resize();
    q(".bt-slots")
      .querySelectorAll("button")
      .forEach((b) => board.position(b, +b.dataset.i));
    const s = Math.min(
      1,
      (hand.clientHeight - 24) / 260,
      Math.max(
        0.56,
        (hand.clientWidth - 18 * me.hand.length) / (180 * me.hand.length),
      ),
    );
    hand.querySelectorAll(".bt-card").forEach((b) => {
      b.style.setProperty("--s", s);
      b.style.width = 180 * s + "px";
      b.style.height = 260 * s + "px";
    });
  }
  function render() {
    if (closed) return;
    const focused = el.contains(document.activeElement)
      ? document.activeElement.dataset
      : null;
    const actions = allowed(),
      targets = matching().map(spot);
    const selected =
      picked && !picked.hand
        ? me.board.find((u) => u.uid === picked.uid)
        : null;
    const face = targets.includes(-1);
    const casting = picked?.hand && catalogue.get(picked.id).skill === "Event";
    const verb = casting ? "Target" : "Attack";
    q(".bt-rival").classList.toggle("bt-target", face);
    q(".bt-rival").innerHTML = hero(1, face, verb);
    q(".bt-self").innerHTML = hero(0, false);
    q(".bt-round").textContent = "Round " + state.round;
    q(".bt-end").disabled = !ready();
    q(".bt-end").textContent = state.turn ? "Rival’s turn" : "End turn";
    q(".bt-slots").innerHTML = Array.from({ length: 10 }, (_, i) => {
      const u = bySlot(i),
        target = targets.includes(i),
        active = u && u.uid === selected?.uid;
      const name = u
        ? u.name + ", " + u.atk + " attack, " + u.hp + " health, " + u.skill
        : "space " + ((i % 5) + 1);
      const title = (target ? (u ? verb + " " : "Summon in ") : "") + name;
      return `<button class="bt-slot ${target ? "bt-target" : ""} ${active ? "bt-picked" : ""} ${u?.ready && i < 5 && ready() ? "bt-ready" : ""}"
        data-do="slot" data-i="${i}" aria-label="${title}" title="${title}" ${!u && !target ? "disabled" : ""}>
        ${!board.webgl ? (u ? '<img class="bt-sprite" src="art/' + u.id + '.webp" alt="">' : '<span class="bt-empty"></span>') : ""}
        ${
          u
            ? `<span class="bt-plate"><b>${u.atk}</b><span>${u.name}</span><b>${u.hp}</b></span>
        <span class="bt-skill"><span class="bt-short">${u.name}</span>${u.frozen ? "❄ Frozen · " : u.ready && i < 5 ? "✦ " : ""}${u.ward && u.skill !== "Ward" ? "Ward · " : ""}${(u.skill === "Ward" && !u.ward) || u.reborn ? "Spent" : u.skill}</span>${target ? '<span class="bt-aim">' + verb + '</span>' : ""}`
            : target
              ? '<span class="bt-add">＋</span>'
              : ""
        }</button>`;
    }).join("");
    const scroll = hand.scrollLeft;
    hand.innerHTML = me.hand
      .map((c) => {
        const cost = manaCost(c, me);
        const classes = ["bt-card"];
        if (cost < c.cost) classes.push("bt-discount");
        if (!actions.some((a) => a.id === c.id)) classes.push("bt-dim");
        if (picked?.hand && picked.id === c.id) classes.push("bt-picked");
        return `<button class="${classes.join(" ")}" data-do="hand" data-id="${c.id}" aria-label="${c.name}, ${cost} mana, ${c.text ?? c.skill}" title="${c.name} · ${c.text ?? descriptions[c.skill]}">${cardHTML({ ...c, cost })}</button>`;
      })
      .join("");
    let title = state.turn ? "Rival’s turn" : "Your turn",
      tip = last;
    if (ready()) {
      if (picked) {
        const c = catalogue.get(picked.id);
        title = c.name;
        if (casting) {
          const cost = manaCost(c, me);
          if (cost < c.cost) title += " · −1 mana";
          tip = c.text + " ";
          if (cost > me.mana) tip += "Not enough mana.";
          else if (!targets.length) tip += "No valid target.";
          else if (targets.includes(undefined)) tip += btn("cast", "Cast event");
          else tip += "Choose a target.";
        } else if (picked.hand) {
          tip = targets.length ? "Choose a glowing space." :
            c.cost > me.mana ? "Not enough mana." : "Your board is full.";
        } else {
          tip = !targets.length ? "This entity cannot attack yet." :
            face ? "Choose a rival entity or hero." : "Attack a Guard first.";
        }
        tip += " " + btn("inspect", "Inspect") + btn("cancel", "Cancel");
      } else if (actions.length === 1) tip = "No moves left. End your turn.";
      else
        tip = actions.some((a) => a.type === "attack")
          ? "Select a marked ally to attack."
          : "Select a card below to play.";
    }
    q(".bt-hint").innerHTML = "<strong>" + title + "</strong>" + tip;
    board.sync(state, targets, selected?.slot ?? -3);
    layout();
    hand.scrollLeft = scroll;
    if (focused?.do && !dialog) {
      const suffix =
        focused.id != null
          ? '[data-id="' + focused.id + '"]'
          : focused.i != null
            ? '[data-i="' + focused.i + '"]'
            : "";
      q('[data-do="' + focused.do + '"]' + suffix)?.focus({
        preventScroll: true,
      });
    }
  }
  function effect(i, text, good = false, banner = false) {
    const node = document.createElement("span");
    node.className = banner ? "bt-banner" : "bt-pop" + (good ? " good" : "");
    node.textContent = text;
    if (!banner) {
      const p = board.point(i);
      node.style.left = p.x + "px";
      node.style.top = Math.max(45, p.y - 20) + "px";
    }
    q(".bt-fx").append(node);
    setTimeout(() => node.remove(), 1500);
  }
  function panel(type, title, body, buttons = btn("close", "Return to duel")) {
    dialog = type;
    shade.innerHTML = `<section class="bt-panel" role="dialog" aria-modal="true" aria-label="${title}">${type === "help" || type === "log" ? '<button class="bt-dismiss" data-do="close" aria-label="Close">×</button>' : ""}<h2>${title}</h2>${body}${buttons}</section>`;
    shade.querySelector("button")?.focus();
  }
  function closePanel() {
    dialog = "";
    shade.innerHTML = "";
  }
  function exit(result) {
    if (closed) return;
    closed = true;
    observer.disconnect();
    document.removeEventListener("keydown", keyboard);
    board.stop();
    el.remove();
    onExit(result);
  }
  function finish() {
    const won = state.winner === 0;
    sound(won ? "win" : "loss");
    panel(
      "result",
      won ? "Victory" : "Defeat",
      `<p>${won ? "Your tale prevails." : "Your rival claims this chapter."}</p>
      <p>Round ${state.round} · ${me.hp} to ${foe.hp} health</p><p>Cards discarded · You ${me.grave.length} · Rival ${foe.grave.length}</p>`,
      '<button class="bt-end" data-do="finish">Continue</button>',
    );
  }
  async function reveal({ card, side, target, cost }, locations) {
    const node = document.createElement("div");
    node.className = "bt-reveal" + (side ? " rival" : "");
    node.innerHTML = cardHTML({ ...card, cost });
    node.querySelector("img").loading = "eager";
    q(".bt-fx").append(node);
    sound("cast", card.realm);
    await wait(810);
    if (closed) return;
    if (!reduced) {
      // A targeted event follows its chosen unit even if it fell during
      // resolution. Area spells land in the middle of the affected row.
      let dest;
      if (target === null) dest = side ? -2 : -1;
      else if (target !== undefined) dest = locations.get(target);
      else if (card.effect === "storm") dest = key(1 - side, 2);
      else if (["study", "mend", "draw"].includes(card.effect)) dest = side ? -1 : -2;
      board.cast(card, side, dest, 900);
      await wait(450);
    }
    node.remove();
  }
  async function move(a) {
    const locations = new Map();
    state.players.forEach((p, i) =>
      p.board.forEach((u) => locations.set(u.uid, key(i, u.slot))),
    );
    const events = act(state, a);
    for (const e of events) history.push(e.text);
    last = a.type === "end" ? "" : events[0].text;
    if (a.type === "cast") {
      const { card, side } = events[0];
      q(".bt-hint").innerHTML = `<strong>${side ? "Rival casts" : "You cast"} ${card.name}</strong>${card.text}`;
    } else if (a.type === "attack") {
      q(".bt-hint").textContent = last;
    }
    if (a.type === "attack") {
      const dest =
        a.target === null
          ? events[0].side
            ? -2
            : -1
          : locations.get(a.target);
      board.attack(a.uid, dest, 800);
      await wait(reduced ? 100 : 400);
      if (closed) return;
      sound("hit");
      board.burst(dest, 0xff963c);
      if (!reduced)
        field.animate(
          [
            { transform: "translateX(0)" },
            { transform: "translateX(-3px)" },
            { transform: "translateX(3px)" },
            { transform: "translateX(0)" },
          ],
          { duration: 150 },
        );
    } else if (a.type === "cast") {
      await reveal(events[0], locations);
      if (closed) return;
    } else if (a.type === "play") sound("play");
    else {
      sound("turn");
      effect(0, state.turn ? "Rival’s turn" : "Your turn", false, true);
    }
    const impacts = new Set();
    for (const e of events) {
      const i = e.unit
        ? key(e.side, e.unit.slot)
        : e.uid == null
          ? e.side
            ? -1
            : -2
          : locations.get(e.uid);
      if (e.type === "play" || e.type === "rebirth")
        board.burst(i, realms[e.unit.realm], true);
      if (e.type === "death") board.burst(i, 0xbb83ff, true);
      if (e.type === "damage") effect(i, "−" + e.amount);
      if (e.type === "heal") effect(i, "+" + e.amount, true);
      if (e.type === "buff") effect(i, e.label ?? "+1", e.side === events[0].side);
      if (e.type === "ward") effect(i, "Ward", true);
      if (a.type === "cast" && ["buff", "damage", "heal", "ward"].includes(e.type))
        impacts.add(i);
    }
    for (const i of impacts) board.burst(i, realms[events[0].card.realm], true);
    if (a.type === "attack" && !reduced) await wait(400);
    render();
    await wait(a.type === "end" ? 520 : 220);
  }
  async function submit(a) {
    if (!ready() || !a) return;
    busy = true;
    picked = null;
    render();
    await move(a);
    while (!closed && state.winner === null && state.turn) {
      while (dialog && !closed) await wait(150);
      if (closed) return;
      await wait(320);
      if (!closed && !dialog) await move(chooseAI(state, difficulty));
    }
    if (closed) return;
    busy = false;
    render();
    if (state.winner !== null) finish();
  }
  function keyboard(e) {
    if (document.querySelector("dialog[open]")) return;
    if (e.key === "Tab" && dialog) {
      const choices = [...shade.querySelectorAll("button")];
      const i = choices.indexOf(document.activeElement);
      choices[
        (i + (e.shiftKey ? -1 : 1) + choices.length) % choices.length
      ].focus();
      e.preventDefault();
    }
    if (e.key !== "Escape" || dialog === "result") return;
    if (dialog) closePanel();
    else if (picked) {
      picked = null;
      render();
    }
  }
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    const b = e.target.closest("[data-do]");
    if (!b) {
      if (e.target === shade && dialog !== "result") closePanel();
      return;
    }
    if (dialog && !shade.contains(b)) return;
    const action = b.dataset.do;
    sound("click");
    if (action === "audio") {
      const enabled = toggleAudio();
      b.innerHTML = icon(enabled ? "on" : "off");
      b.setAttribute("aria-pressed", String(enabled));
      return;
    }
    if (action === "finish") return exit(state.winner === 0 ? "win" : "loss");
    if (action === "leave") return exit("quit");
    if (action === "close") return closePanel();
    if (action === "quit")
      return panel(
        "quit",
        "Leave this duel?",
        "<p>This match will end without a reward.</p>",
        btn("close", "Keep playing") + btn("leave", "Leave duel"),
      );
    if (action === "help")
      return panel(
        "help",
        "How to duel",
        '<div class="bt-copy"><p>Select an entity and a glowing space to summon it. For an event, select a highlighted target or press Cast event. Select a marked ally and choose a rival entity or the rival portrait to attack. The left number is attack and the right is health. Tap a hero to see discards.</p>' +
          rules
            .split("\n\n")
            .map((t) => "<p>" + t + "</p>")
            .join("") +
          Object.entries(descriptions)
            .map(([k, v]) => "<p><b>" + k + "</b> · " + v + "</p>")
            .join("") +
          "</div>",
      );
    if (action === "log")
      return panel(
        "log",
        "Battle log",
        '<div class="bt-copy">' +
          history
            .slice()
            .reverse()
            .map((t) => "<p>" + t + "</p>")
            .join("") +
          "</div>",
      );
    if (action.startsWith("hero")) {
      const i = +action.at(-1),
        p = state.players[i];
      return panel(
        "hero",
        i ? "Rival hero" : "Your hero",
        "<p>" +
          p.hp +
          " health · " +
          p.mana +
          "/" +
          p.maxMana +
          " mana</p><p>" +
          p.deck.length +
          " cards left · " +
          p.hand.length +
          " in hand</p><p>Discard pile</p><p>" +
          (p.grave.map((c) => c.name).join(" · ") || "Empty") +
          "</p>",
      );
    }
    if (action === "end")
      return submit(allowed().find((a) => a.type === "end"));
    if (action === "face")
      return submit(matching().find((a) => spot(a) === -1));
    if (action === "cast")
      return submit(matching().find((a) => a.type === "cast" && a.target === undefined));
    if (action === "inspect" && picked)
      return inspect(catalogue.get(picked.id));
    if (action === "hand") {
      const id = +b.dataset.id;
      if (!ready() || (picked?.hand && picked.id === id))
        return inspect(catalogue.get(id));
      picked = { hand: true, id };
    }
    if (action === "slot") {
      const i = +b.dataset.i,
        u = bySlot(i),
        a = matching().find((v) => spot(v) === i);
      if (a) return submit(a);
      if (!u) return;
      if (i >= 5 || !ready() || picked?.uid === u.uid)
        return inspect(catalogue.get(u.id));
      picked = { hand: false, id: u.id, uid: u.uid };
    }
    if (action === "cancel") picked = null;
    render();
  });
  document.addEventListener("keydown", keyboard);
  const observer = new ResizeObserver(layout);
  observer.observe(field);
  observer.observe(hand);
  render();
  effect(0, "Your turn", false, true);
  return () => exit("quit");
}
