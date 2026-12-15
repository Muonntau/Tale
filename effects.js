// Flight path, impact fragments, trail and highlight colors, in entity ID order.
// Events inherit the signature of the character whose story they tell.
import * as T from "./three.js";

const signatures = [
  ["coil", "star", 0xff6924, 0xffea77], // Sun Wukong
  ["slash", "star", 0xffaf42, 0xff5640], // Puss in Boots
  ["flame", "feather", 0xff461b, 0xffdd5a], // Firebird
  ["coil", "ember", 0xff3224, 0xffa527], // Ifrit
  ["vine", "leaf", 0x94e745, 0xffb254], // Br’er Rabbit
  ["bolt", "spark", 0x5399ff, 0xe7ffff], // Thor
  ["flame", "star", 0x47efed, 0xffcc5e], // Vasilisa
  ["wave", "ember", 0xf54a23, 0xffbf44], // Salamander
  ["coil", "sun", 0x3fdec3, 0xffe764], // Māui
  ["flame", "fang", 0xff131f, 0xffaa25], // Welsh Dragon
  ["web", "drop", 0xffbc4d, 0xfff1b0], // Anansi
  ["ray", "ember", 0xff822d, 0xffef87], // Prometheus
  ["claw", "leaf", 0xfa3f21, 0xffbc5c], // Kintarō
  ["claw", "ember", 0xff6939, 0xfeeb8a], // Coyote
  ["coil", "petal", 0xff4885, 0xba8bff], // Huli Jing
  ["slash", "fang", 0xb65728, 0xffbf80], // Minotaur
  ["slash", "ember", 0xff2500, 0xff9718], // Surtr
  ["flame", "sun", 0xff8836, 0xffd962], // Agni
  ["claw", "sun", 0xff4614, 0xffd35b], // Sekhmet
  ["wing", "feather", 0xff310c, 0xffc94a], // Phoenix

  ["ray", "crystal", 0x3aa5ff, 0xe1ffff], // Snow Queen
  ["wave", "note", 0x39e1dc, 0xffa8c1], // Little Mermaid
  ["coil", "drop", 0x327dff, 0xa6f2ff], // Selkie
  ["wave", "fang", 0x4667ff, 0x45f2e6], // Leviathan
  ["wave", "leaf", 0x32cc88, 0xc3fd5b], // Kappa
  ["bolt", "drop", 0x1180ff, 0x90fff8], // Poseidon
  ["wave", "ember", 0x008a91, 0x55eff8], // Kelpie
  ["coil", "crystal", 0x96d6ff, 0xf2fdff], // Yuki-onna
  ["vine", "drop", 0x7646c0, 0x53e7ff], // Kraken
  ["slash", "drop", 0x48c0ff, 0xfdda6f], // Sinbad
  ["vine", "crystal", 0x2d69df, 0x9affea], // Sedna
  ["wing", "drop", 0x55f6ec, 0x84caff], // Naiad
  ["coil", "fang", 0x11b399, 0xb3ff56], // Jörmungandr
  ["vine", "note", 0x6c9dff, 0x65ffc5], // Rusalka
  ["wave", "drop", 0x369aff, 0xf4ffff], // Hippocampus
  ["coil", "sun", 0x328eff, 0xffcc44], // Ægir
  ["wave", "crystal", 0x325ae8, 0x9ae7ff], // Jasconius
  ["slash", "crystal", 0x92f5ff, 0xfff1a6], // Lady of the Lake
  ["coil", "petal", 0x79f4df, 0xffc0e5], // White Snake
  ["flame", "drop", 0x356cff, 0xb799ff], // Tiamat

  ["wind", "leaf", 0xe72138, 0xffb04d], // Red Riding Hood
  ["ray", "feather", 0x5bdd51, 0xffdd7d], // Robin Hood
  ["vine", "leaf", 0x38b83a, 0xd2ff59], // Green Man
  ["coil", "ember", 0xb348fa, 0xb6ff41], // Baba Yaga
  ["claw", "fang", 0xb3381e, 0xffd688], // Big Bad Wolf
  ["vine", "leaf", 0x8be828, 0xffcf52], // Jack
  ["wing", "petal", 0xe062ff, 0xffed8b], // Titania
  ["wind", "petal", 0x87f94b, 0xd690fe], // Puck
  ["bolt", "star", 0xafffee, 0xffeba8], // White Stag
  ["vine", "petal", 0x68d869, 0xffbac6], // Dryad
  ["ray", "crystal", 0xa3bbed, 0xffe9b4], // Hansel
  ["flame", "ember", 0xff6242, 0xffbd42], // Gretel
  ["coil", "leaf", 0xff6a46, 0x84f781], // Tam Lin
  ["wind", "note", 0xffad46, 0xfb6294], // Bremen Donkey
  ["slash", "petal", 0xff6a8f, 0xffd1a4], // Momotarō
  ["wind", "leaf", 0x55b465, 0xbaf149], // Leshy
  ["vine", "petal", 0xff345d, 0xffa2cf], // Briar Rose
  ["vine", "note", 0xffb535, 0xffee91], // Rapunzel
  ["ray", "fang", 0x9dea14, 0xe2ff9e], // Basilisk
  ["slash", "leaf", 0x2cdc83, 0xffec72], // Green Knight

  ["claw", "spark", 0x6051ff, 0xbce1ff], // Fenrir
  ["flame", "crystal", 0x7540ff, 0x60d6ff], // Hades
  ["wind", "note", 0x418dff, 0xbcffff], // Banshee
  ["slash", "ember", 0xa641df, 0xff743a], // Headless Horseman
  ["ray", "crystal", 0x89df41, 0xa4ffdb], // Medusa
  ["wing", "feather", 0x654cff, 0xffd95e], // Raven
  ["ray", "fang", 0xdd68ff, 0xffece5], // Koschei
  ["wing", "feather", 0x8c37b3, 0xff416a], // Morrígan
  ["coil", "star", 0x9e42ed, 0xf7bdfa], // Hecate
  ["claw", "ember", 0xf82648, 0xff8134], // Cerberus
  ["ray", "feather", 0x445aff, 0xffbc44], // Anubis
  ["slash", "fang", 0x19e0c3, 0xc789ff], // Dullahan
  ["wind", "leaf", 0x731cee, 0xacff91], // Erlking
  ["flame", "fang", 0xb22578, 0x99de34], // Nuckelavee
  ["wind", "drop", 0x8968ff, 0xb2edff], // La Llorona
  ["bolt", "fang", 0xff183e, 0xff873a], // Oni
  ["web", "drop", 0xe43874, 0xffdba3], // Jorōgumo
  ["web", "sun", 0xfa8933, 0xfce98a], // Sphinx
  ["coil", "spark", 0x22c68d, 0xf3ed72], // Loki
  ["wave", "crystal", 0x6e43c0, 0x8deafc], // Hel

  ["bolt", "star", 0x6d73ff, 0xffec7c], // Merlin
  ["coil", "crystal", 0x5eaaff, 0xffe898], // Cinderella
  ["slash", "star", 0xffc235, 0xfffbc2], // King Arthur
  ["wing", "feather", 0x75c6ff, 0xffecb3], // Pegasus
  ["ray", "feather", 0xffb53f, 0xfff2bf], // Athena
  ["coil", "star", 0x366aff, 0xffcb61], // Aladdin
  ["web", "star", 0xff6572, 0xffce56], // Scheherazade
  ["wing", "feather", 0xffa41a, 0xfff581], // Golden Goose
  ["vine", "petal", 0xff3849, 0xffd68b], // Beauty
  ["claw", "petal", 0xffb334, 0xeb2944], // Beast
  ["slash", "petal", 0xe62833, 0xffb7be], // Mulan
  ["ray", "star", 0xff8ddd, 0x91faff], // Unicorn
  ["slash", "sun", 0xfff0aa, 0xff825a], // Galahad
  ["wing", "ember", 0xffcf59, 0xff681e], // Icarus
  ["claw", "feather", 0xff883d, 0xffe684], // Gryphon
  ["flame", "sun", 0xff492e, 0xfff085], // Amaterasu
  ["wing", "sun", 0x3883ff, 0xffd854], // Horus
  ["slash", "leaf", 0xd7292e, 0xffb857], // Siegfried
  ["wind", "petal", 0xff8d26, 0xff6e9b], // Ganesha
  ["ray", "sun", 0xff8128, 0xfff582], // Gawain
];

const { sin, cos, PI } = Math;
const tau = 2 * PI;
const clamp = (x) => Math.max(0, Math.min(1, x));
const vec = (...args) => new T.Vector3(...args);

// Event spells trace one of six different seals. Their motion suggests
// whether the effect gives, takes, guards, teaches or deals damage.
const seals = {
  mend: "rise", feast: "rise", bless: "rise", rally: "rise",
  draw: "turn", study: "turn",
  weaken: "bind", drain: "bind",
  frost: "ice", ward: "shield",
  bolt: "burst", strike: "burst", storm: "burst",
};

// The silhouettes are folded down the middle like tiny pieces of cut glass.
// Keeping these in local XY lets the same batch tumble freely in 3D.
const outlines = {
  feather: [[0, -1], [-.6, 0], [-.25, -.1], [-.62, .25], [-.45, .7], [.24, 1.5], [.46, .52], [.42, .25], [.21, .15], [.42, .1], [.4, -.35]],
  leaf: [[0, -1], [-.55, -.38], [-.65, .25], [-.39, .74], [.2, 1.3], [.54, .26], [.48, -.44]],
  petal: [[0,-1], [-.68,-.16], [-.75,.52], [-.47,.99], [0,.71], [.51,1], [.8,.47], [.65,-.1]],
  drop: [[0,-1], [-.46,-.84], [-.7,-.39], [-.63,.12], [0,1.35], [.63,.12], [.7,-.39], [.46,-.84]],
  ember: [[0,-1], [-.55,-.48], [-.34,.54], [-.19,.22], [.46,1.52], [.33,.61], [.6,-.27], [.5,-.64]],
  crystal: [[0,-1.6], [-.43,-.39], [-.45,.9], [0,1.6], [.42,.92], [.4,-.36]],
  fang: [[.58,-1.55], [-.48,.28], [-.58,.96], [.54,.96], [.29,.43], [.25,-.33]],
  note: [[-.46,-1], [-.91,-.82], [-.87,-.36], [-.35,-.18], [.02,-.22], [.02,1.24], [.88,.74], [.75,.36], [.28,.72], [.28,-.65]],
};

function fragmentGeometry(kind) {
  const tips = kind === "sun" ? 12 : kind === "star" ? 5 : 4;
  const path = outlines[kind] || Array.from({ length: tips * 2 }, (_, i) => {
    const a = i * PI / tips;
    const r = i % 2 ? .34 : 1.22;
    return [sin(a) * r, cos(a) * r];
  });
  const positions = [], colors = [];
  for (let i = 0; i < path.length; ++i) {
    const [x, y] = path[i], [u, v] = path[(i + 1) % path.length];
    for (const side of [-1, 1]) {
      positions.push(x, y, 0, u, v, 0, 0, 0, side * .42);
      const shade = .7 + .29 * sin(4 * i + 1);
      colors.push(shade, shade, shade, shade, shade, shade, 1.6, 1.6, 1.6);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return g;
}

// Draw only the moving section of each ribbon. Each cross-section includes a
// hot core and two transparent edges. A second crossed strip keeps it visible
// when looking down the direction of travel.
const segments = 72;
const offsets = [-1, -.23, 0, .23, 1];
const verticesPerSlice = offsets.length * 2;
const indicesPerSegment = 2 * (offsets.length - 1) * 6;
function ribbon(path, radius, color) {
  const count = (segments + 1) * verticesPerSlice;
  const positions = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const colors = new T.BufferAttribute(new Float32Array(count * 4), 4);
  const indices = new Uint16Array(segments * indicesPerSegment);
  let vertex = 0, index = 0;
  const p = vec(), side = vec(), tan = vec();
  const previous = vec(), next = vec(), x = vec(1, 0, 0), y = vec(0, 1, 0);
  for (let i = 0; i <= segments; ++i) {
    const t = i / segments;
    path(t, p);
    path(clamp(t + .002), next);
    path(clamp(t - .002), previous);
    tan.subVectors(next, previous).normalize();
    side.crossVectors(tan, Math.abs(tan.y) > .97 ? x : y).normalize();
    const width = radius * (.14 + .86 * sin(PI * t));
    for (let j = 0; j < 2; ++j) {
      for (const offset of offsets) {
        const d = offset * width;
        positions.setXYZ(vertex, p.x + side.x * d, p.y + side.y * d, p.z + side.z * d);
        const core = offset === 0, edge = Math.abs(offset) === 1;
        colors.setXYZW(
          vertex,
          color.r + (core ? .6 : 0),
          color.g + (core ? .6 : 0),
          color.b + (core ? .6 : 0),
          edge ? 0 : core ? 1 : .46,
        );
        if (i && offset !== -1) {
          const prev = vertex - verticesPerSlice;
          indices[index++] = prev - 1;
          indices[index++] = vertex - 1;
          indices[index++] = vertex;
          indices[index++] = prev - 1;
          indices[index++] = vertex;
          indices[index++] = prev;
        }
        vertex++;
      }
      side.cross(tan);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", positions);
  g.setAttribute("color", colors);
  g.setIndex(new T.BufferAttribute(indices, 1));
  return g;
}

function flight(style, destination, phase, lane) {
  const sideways = vec(destination.z, 0, -destination.x).normalize();
  if (!sideways.lengthSq()) sideways.set(1, 0, 0);
  const lift = vec().crossVectors(destination, sideways).normalize();
  // The camera looks down at the board, so separate overlapping paths
  // slightly in depth for the portrait viewer and in height in battle.
  return (t, p) => {
    const arch = sin(t * PI), angle = t * tau, spread = lane * arch;
    p.copy(destination).multiplyScalar(t);
    p.y += .36 * arch;
    switch (style) {
      case "bolt": {
        const knots = t * 14;
        const n = Math.floor(knots);
        const zig = (i) => sin(i * 45.31 + phase + lane);
        const dx = T.MathUtils.lerp(zig(n), zig(n + 1), knots - n);
        p.addScaledVector(sideways, .28 * (dx * arch + spread));
        p.y += .19 * arch * cos(knots * 2 + phase);
        break;
      }
      case "coil":
      case "vine": {
        const twist = angle * (style === "coil" ? 2 : 1) + lane * tau / 3 + phase;
        p.addScaledVector(sideways, .41 * arch * cos(twist));
        p.addScaledVector(lift, .41 * arch * sin(twist));
        break;
      }
      case "wing":
        p.addScaledVector(sideways, spread * (.75 + .2 * sin(angle * 3)));
        p.y += .46 * Math.abs(spread) * sin(angle + .4);
        break;
      case "flame":
        p.addScaledVector(sideways, .3 * arch * (lane + sin(angle * 2 + phase + lane * 2)));
        p.y += arch * (.45 + .3 * cos(angle + lane * 2));
        break;
      case "wave":
        p.addScaledVector(sideways, .37 * arch * (lane + cos(angle + phase)));
        p.y += arch * .39 * sin(angle * 2 + lane);
        break;
      case "wind":
        p.addScaledVector(sideways, .65 * arch * sin(angle * 1.5 + lane));
        p.y += .28 * spread;
        break;
      case "web":
        p.addScaledVector(sideways, .57 * spread);
        p.y -= .34 * Math.abs(spread);
        break;
      case "slash":
      case "claw":
        p.addScaledVector(sideways, (lane * .24 + (style === "slash" ? .5 : -.25)) * arch);
        p.y += spread * .14;
        break;
      case "ray":
        p.addScaledVector(sideways, .13 * spread);
        p.y -= .36 * arch;
        break;
    }
    return p;
  };
}

// A burst of facets, a single draw call even during an event.
function fragments(root, motif, ink, shine, phase, spell) {
  const floating = ["petal", "note", "leaf", "feather"].includes(motif);
  const count = spell ? 40 : 24;
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  material.forceSinglePass = true;
  const cloud = new T.InstancedMesh(fragmentGeometry(motif), material, count);
  cloud.instanceMatrix.setUsage(T.DynamicDrawUsage);
  cloud.frustumCulled = false;
  root.add(cloud);
  const piece = new T.Object3D();
  const burst = Array.from({ length: count }, (_, i) => {
    const a = i * 2.39996 + phase;
    cloud.setColorAt(i, i % 3 === 1 ? shine : ink);
    return {
      a,
      radius: (spell ? 1.65 : 1.24) * (.77 + .26 * cos(a * 3.3)),
      speed: .8 + .2 * sin(i * 1.8),
      size: (i % 4 === 0 ? .138 : .076) * (.89 + .16 * sin(a)),
    };
  });
  return (t) => {
    const age = clamp(2 * t - .91);
    cloud.visible = age > 0;
    material.opacity = clamp((1 - age) * 4);
    for (let i = 0; i < count; ++i) {
      const { a, radius, speed, size } = burst[i];
      const progress = speed * age;
      let r = radius * (1 - (1 - progress) ** 3);
      let theta = a + (floating ? progress : 0);
      let height = (1.2 + 1.74 * sin(a * 1.41)) * progress
        - (floating ? 1 : 2) * progress * progress;
      if (spell === "rise") {
        r = radius * .65;
        theta = a + progress * PI;
        height = -.66 + 2.45 * progress;
      } else if (spell === "bind") {
        r = radius * (1 - age);
        theta = a + age * tau;
      } else if (spell === "turn") {
        theta = a - age * PI;
        height = .39 * sin(theta * 2) + .55 * progress;
      } else if (spell === "shield" || spell === "ice") {
        theta = spell === "ice" ? Math.round(a * 6 / tau) * tau / 6 : a;
        height = .93 * sin(a * 3.4);
        r = Math.sqrt(1 - height ** 2) * clamp(progress * 6);
      }
      piece.position.set(r * cos(theta), height, r * sin(theta));
      piece.rotation.set(-.53 + .66 * sin(a + progress * 6), a * .1 + 2 * progress, theta + progress * 6);
      piece.scale.setScalar(size * clamp(age * 10) * (1 - age ** 3));
      piece.updateMatrix();
      cloud.setMatrixAt(i, piece.matrix);
    }
    cloud.instanceMatrix.needsUpdate = true;
  };
}

// Hand-cut radial ornaments. The two layers rotate independently in 3D.
function seal(spell, inner) {
  const points = { rise: 5, turn: 4, bind: 3, shield: 8, ice: 6, burst: 12 };
  const teeth = points[spell] * (inner ? 1 : 2);
  const tip = spell === "burst" || spell === "ice" ? 1.18 : 1;
  const vertices = [];
  const point = (a, r) => vertices.push(r * cos(a), r * sin(a), 0);
  for (let i = 0; i < teeth; i++) {
    const a = i * tau / teeth;
    const d = PI / teeth;
    const base = inner ? .81 : .92;
    for (const s of [-1, 1]) {
      point(a, tip);
      point(a + .29 * s * d, base);
      point(a, base - .08);
      for (let j = 0; j < 8; j++) {
        const u = a + s * d * j / 8;
        const v = u + s * d / 8;
        point(u, base);
        point(v, base);
        point(v, base - .019);
        point(u, base);
        point(u, base - .019);
        point(v, base - .019);
      }
      point(a, spell === "ice" ? .22 : .57);
      point(a + .18 * s * d, base - .12);
      point(a + .24 * s * d, base - .12);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  return g;
}

// A feathered sprite provides local bloom without a full-screen render pass.
function haloImage() {
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    const x = (i / 4) % 64 - 31.5, y = Math.floor(i / 256) - 31.5;
    const r = Math.hypot(x, y) / 32;
    pixels.set([255, 255, 255, 255 * clamp(1 - r) ** 3], i);
  }
  return pixels;
}
const glowPixels = haloImage();
function haloTexture() {
  const texture = new T.DataTexture(glowPixels, 64, 64);
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// The same normalized clock drives strikes in the arena and portrait viewer.
// Call with 1 on completion or cancellation to release all per-cast resources.
export function magic(scene, card, from, to, scale = 1) {
  const cast = card.skill === "Event";
  const spell = cast && seals[card.effect];
  const [style, motif, primary, accent] = signatures[cast ? card.source : card.id];
  const ink = new T.Color(primary), shine = new T.Color(accent);
  const phase = (card.id * 2.39996) % tau;
  const root = new T.Group(), impact = new T.Group();
  scene.add(root);
  root.position.copy(from);
  root.scale.setScalar(scale);
  root.add(impact);
  const dest = impact.position.subVectors(to, from).divideScalar(scale);
  const animate = [fragments(impact, motif, ink, shine, phase, spell)];

  function glow(parent, color) {
    const o = new T.Sprite(new T.SpriteMaterial({
      color, map: haloTexture(), transparent: true, depthWrite: false,
      depthTest: false, blending: T.AdditiveBlending,
    }));
    parent.add(o);
    return o;
  }
  function mesh(parent, geo, color, vertexColors = false) {
    const m = new T.MeshBasicMaterial({
      color, vertexColors, depthWrite: false, transparent: true, side: T.DoubleSide,
      blending: T.AdditiveBlending,
    });
    m.forceSinglePass = true;
    const o = new T.Mesh(geo, m);
    parent.add(o);
    return o;
  }

  function stream(parent, path, radius, color, start, hit, fade) {
    const g = ribbon(path, radius, color);
    const trail = mesh(parent, g, 0xffffff, true);
    animate.push((t) => {
      const head = clamp((t - start) / (hit - start));
      const tail = clamp((t - hit + .07) / (fade - hit + .07));
      const first = Math.floor(segments * tail), last = Math.ceil(segments * head);
      g.setDrawRange(first * indicesPerSegment, (last - first) * indicesPerSegment);
      trail.visible = first < last;
      trail.material.opacity = 1 - tail;
    });
  }

  const comet = glow(root, ink);
  for (const lane of [-1, 0, 1]) {
    const path = flight(style, dest, phase, lane);
    const width = style === "flame" ? .25 : style === "web" ? .069 : .14;
    stream(root, path, lane ? width * .55 : width, lane ? shine : ink, lane ? .09 : 0, .5, .76);
    if (!lane) animate.push((t) => {
      path(clamp(t * 2), comet.position);
      comet.scale.setScalar(1.36 + t);
      comet.material.opacity = .78 * clamp(t * 9) * clamp((.69 - t) * 4);
    });
  }

  if (style === "slash" || style === "claw") {
    // Curved cuts arc in front of the target, then fall behind its shoulders.
    for (const lane of [-1, 0, 1]) {
      const arc = (t, p) => {
        const x = 2 * t - 1;
        const slope = style === "slash" && lane > 0 ? 1 : -1;
        return p.set(x, .22 * lane + slope * x * .83, .87 - x * x);
      };
      const delay = .042 * lane;
      stream(impact, arc, lane ? .12 : .21, lane ? ink : shine, .36 + delay, .56 + delay, .89);
    }
  } else if (style === "bolt") {
    for (let j = 0; j < 4; j++) {
      const a = j * PI / 2 + phase;
      const fork = (t, p) => {
        const r = t * 1.22;
        return p.set(r * cos(a), .1 * sin(t * 26) + sin(a) * r, .6 * sin(t * 3));
      };
      stream(impact, fork, .11, shine, .46, .58, .81);
    }
  } else {
    // Build a breaking crest, a snaring web or a wreath of flowers.
    for (let j = 0; j < 2; j++) {
      const swirl = (t, p) => {
        const a = t * tau + PI * j + phase;
        const r = style === "vine" ? .76 + .22 * cos(5 * a)
          : style === "web" ? .9 - .28 * Math.abs(cos(4 * a))
          : .32 + .74 * t;
        const rise = style === "flame" ? 1.85 * t - .5 : .31 * sin(a * 2) * (j ? 1 : -1);
        return p.set(r * cos(a), rise, r * sin(a));
      };
      stream(impact, swirl, style === "wave" ? .22 : .107, j ? ink : shine, .37, .62, .95);
    }
  }

  const flash = glow(impact, shine);
  animate.push((t) => {
    const power = clamp(1 - Math.abs(t - .51) * 4);
    flash.material.opacity = power * .72;
    flash.scale.setScalar(3.8 - power * 1.65);
  });
  if (spell) {
    for (const inner of [true, false]) {
      const disc = mesh(impact, seal(spell, inner), inner ? shine : ink);
      animate.push((t) => {
        const release = clamp(2 * t - 1);
        const size = .5 + .5 * sin(PI * Math.min(.5, t)) + release * (spell === "bind" ? -.75 : .32);
        disc.scale.setScalar((inner ? 1 : 1.28) * size);
        if (spell === "rise") disc.position.y = (t - .5) * 1.7;
        disc.rotation.set(-1 + (inner ? .3 : -.3) * sin(t * PI), 0, phase + t * (inner ? 2.5 : -2));
        disc.material.opacity = clamp(t * 4) * (1 - release);
      });
    }
  }

  let finished = false;
  function update(t) {
    if (finished) return;
    if (t >= 1) {
      finished = true;
      root.removeFromParent();
      root.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.isMesh) o.geometry.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      return;
    }
    for (const step of animate) step(t);
  }
  update(0);
  return update;
}
