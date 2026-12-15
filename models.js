// Tale miniatures. Curved surfaces are tessellated once when the figure enters
// play. Bake the paint and normals in joint space to keep draw calls low.
import * as T from './three.js';
const V = (x, y, z) => new T.Vector3(x, y, z),
  sides = [-1, 1],
  PI = Math.PI,
  TAU = 2 * PI;
const gold = 0xffbd52,
  light = 0xffe6a0,
  dark = 0x19142a,
  ivory = 0xfff2d2;
const palettes = {
  Ember: [0xa32722, 0xf06129, 0xffbc3e],
  Tide: [0x144784, 0x35a9cb, 0x93fff6],
  Thorn: [0x24543e, 0x68a844, 0xc9ff68],
  Dusk: [0x472866, 0x9d62c0, 0xff8de0],
  Dawn: [0xb87529, 0xffddb3, 0xfff184],
};
// A parametric surface with an optional welded seam. The latter keeps normal
// interpolation continuous around fabric folds, horns, locks of hair, etc.
function surface(columns, rows, point, wrap = true) {
  const positions = [], indices = [], width = wrap ? columns : columns + 1;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < width; i++) {
      positions.push(...point(i / columns, j / rows, i, j));
      if (j && i < columns) {
        const a = width * j + i, b = width * j + (i + 1) % width;
        indices.push(a - width, b - width, a, a, b - width, b);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
const primitives = {
  orbs: [10, 16, 24, 36].map(n => new T.SphereGeometry(1, n, Math.round(n * 0.7))),
  gem: new T.OctahedronGeometry(1),
  rock: new T.IcosahedronGeometry(1, 2),
  box: new T.BoxGeometry(),
  // The raised spine, rolled edges and curling tip make overlapping feathers
  // legible even when the wing is viewed edge-on.
  plume: surface(16, 16, (u, v) => {
    const a = TAU * u, w = Math.sin(PI * (0.005 + v * 0.99)) ** 0.64 * (1.18 - v * 0.45);
    return [Math.sin(a) * w, 2 * v - 1, Math.cos(a) * w * (1 - 0.5 * Math.abs(Math.sin(a))) - v * v];
  }),
};
export function model(card) {
  const { id, name, shape: s } = card,
    root = new T.Group(),
    anims = [],
    parts = new Map();
  const paint = { vertexColors: true, side: T.DoubleSide };
  const materials = [
    new T.MeshStandardMaterial({ ...paint, roughness: 0.63, metalness: 0.05 }),
    new T.MeshBasicMaterial(paint),
    new T.MeshStandardMaterial({ ...paint, roughness: 0.31, metalness: 0.42 }),
  ];
  let [base, accent, glow] = palettes[card.realm] || palettes.Dawn;
  let skin = [0xc98259, 0xffc58b, 0x9b5941, 0xedab77][id % 4],
    hair = [0x39202a, 0xdd792c, 0xffcd61, 0x542c1d, 0x211930][id % 5];
  function joint(parent, x = 0, y = 0, z = 0, motion) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    if (motion) anims.push((t, h) => motion(g, t, h));
    return g;
  }
  // Fixed details share their animated parent's batch, including the eyes,
  // fringe and wing markings. No extra meshes are needed for their pivots.
  function fixed(parent, x, y, z, yaw, roll = 0, scale = 1) {
    return {
      parent,
      origin: V(x, y, z),
      rotation: new T.Quaternion().setFromEuler(new T.Euler(0, yaw, roll)),
      scale,
    };
  }
  function bake(g, geo, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    const rotation = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz));
    if (!g.isGroup) {
      const offset = V(x, y, z).multiplyScalar(g.scale).applyQuaternion(g.rotation).add(g.origin);
      x = offset.x;
      y = offset.y;
      z = offset.z;
      sx *= g.scale;
      sy *= g.scale;
      sz *= g.scale;
      rotation.premultiply(g.rotation);
      g = g.parent;
    }
    if (!parts.has(g))
      parts.set(g, materials.map(() => ({ v: [], c: [], n: [], idx: [] })));
    const finish = c === glow ? 1 : c === gold || c === light || c === 0x8a9baa ? 2 : 0,
      out = parts.get(g)[finish],
      col = new T.Color(c),
      { position, normal } = geo.attributes,
      offset = out.v.length / 3,
      pt = V(), dir = V();
    for (let i = 0; i < position.count; i++) {
      pt.fromBufferAttribute(position, i);
      pt.set(pt.x * sx, pt.y * sy, pt.z * sz).applyQuaternion(rotation);
      out.v.push(pt.x + x, pt.y + y, pt.z + z);
      dir.fromBufferAttribute(normal, i);
      // Inverse transpose for non-uniformly scaled curved surfaces.
      dir.set(dir.x / sx, dir.y / sy, dir.z / sz).normalize().applyQuaternion(rotation);
      out.n.push(dir.x, dir.y, dir.z);
      const shade = 0.89 + 0.17 * dir.y + 0.055 * dir.z;
      out.c.push(col.r * shade, col.g * shade, col.b * (shade + 0.07 * (1 - dir.y)));
    }
    if (geo.index) {
      for (const index of geo.index.array) out.idx.push(offset + index);
    } else {
      for (let i = 0; i < position.count; i++) out.idx.push(offset + i);
    }
  }
  function ball(g, c, x, y, z, sx, sy, sz, ...angles) {
    const r = Math.max(sx, sy, sz);
    bake(g, primitives.orbs[r < 0.045 ? 0 : r < 0.095 ? 1 : r < 0.21 ? 2 : 3],
      c, x, y, z, sx, sy, sz, ...angles);
  }
  const gem = (g, ...a) => bake(g, primitives.gem, ...a),
    plume = (g, ...a) => bake(g, primitives.plume, ...a),
    rock = (g, ...a) => bake(g, primitives.rock, ...a),
    box = (g, ...a) => bake(g, primitives.box, ...a);
  function cone(g, c, x, y, z, b, t, h, n = 10, rx = 0, ry = 0, rz = 0) {
    bake(g, new T.CylinderGeometry(t, b, h, n * 3), c, x, y, z, 1, 1, 1, rx, ry, rz);
  }
  function ring(g, c, x, y, z, r, t, rx = 0, ry = 0, rz = 0) {
    bake(g, new T.TorusGeometry(r, t, 10, r > 0.18 ? 48 : 28), c, x, y, z, 1, 1, 1, rx, ry, rz);
  }
  // Transport a local frame along a spline. Vary the radius at each knot to
  // carve tapered silhouettes without the pipe kinking at a bend.
  function sweep(g, c, pts, n = 14) {
    const last = pts.length - 1,
      steps = last * (last === 1 ? 1 : last > 8 ? 3 : 6),
      knots = pts.map(p => V(...p)),
      spine = last === 1 ? knots : new T.CatmullRomCurve3(knots).getPoints(steps);
    let u, v, radius;
    const geo = surface(n, steps, (a, t, i, j) => {
      if (!i) {
        const d = spine[Math.min(steps, j + 1)].clone().sub(spine[Math.max(0, j - 1)]).normalize();
        if (!u || Math.abs(d.dot(u)) > 0.999) u = Math.abs(d.z) > 0.9 ? V(1, 0, 0) : V(0, 0, 1);
        v = d.clone().cross(u).normalize();
        u = v.clone().cross(d).normalize();
        const k = Math.min(last - 1, Math.floor(t * last));
        radius = T.MathUtils.lerp(pts[k][3], pts[k + 1][3], t * last - k);
      }
      return spine[j].clone()
        .addScaledVector(u, radius * Math.cos(TAU * a))
        .addScaledVector(v, radius * Math.sin(TAU * a)).toArray();
    });
    bake(g, geo, c);
  }
  function fang(g, c, x, y, z, dx, dy, dz, r) {
    sweep(g, c, [
      [x, y, z, r],
      [x + dx, y + dy, z + dz, 0.002],
    ]);
  }
  function eyes(g, x, y, z, k = 1, monster = false) {
    const gentle = is(1, 4, 6, 21, 22, 30, 31, 40, 45, 46, 48, 50, 51, 53, 56, 57, 81, 86, 87, 88, 91, 98);
    for (const d of sides) {
      const eye = fixed(g, d * x, y, z, d * 0.32, 0, k);
      const tilt = d * (gentle ? 0.03 : 0.24);
      ball(eye, dark, 0, 0, 0, 0.073, gentle ? 0.064 : 0.055, 0.045, 0, 0, tilt);
      ball(eye, monster ? glow : ivory, 0, -0.002, 0.014, 0.064, gentle ? 0.054 : 0.042, 0.039, 0, 0, tilt);
      if (!monster) ball(eye, accent, -d * 0.009, 0, 0.038, 0.041, 0.05, 0.022);
      ball(eye, dark, -d * 0.01, 0.004, 0.052, monster ? 0.013 : 0.028, 0.037, 0.012);
      ball(eye, ivory, -d * 0.01 - 0.012, 0.019, 0.064, 0.01, 0.011, 0.006);
      const brow = monster ? base : hair;
      sweep(eye, brow, [
        [-d * 0.065, gentle ? 0.073 : 0.04, 0.026, 0.009],
        [0, gentle ? 0.089 : 0.065, 0.029, 0.018],
        [d * 0.054, gentle ? 0.084 : 0.078, 0.012, 0.012],
        [d * 0.083, gentle ? 0.065 : 0.09, -0.003, 0.002],
      ], 9);
    }
  }
  function crown(g, y, r) {
    cone(g, gold, 0, y, 0, r, r * 1.06, 0.077, 12);
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r,
        h = i % 2 ? 0.09 : 0.17;
      gem(g, light, x, y + 0.045, z, 0.08, h, 0.06, 0, a);
      if (!(i % 2)) gem(g, glow, x, y + 0.05, z * 1.12, 0.033, 0.054, 0.033);
    }
  }
  function horns(g, x, y, z, c = ivory, k = 1) {
    for (let d of sides)
      sweep(g, c, [
        [d * x, y, z, 0.104 * k],
        [d * (x + 0.17 * k), y + 0.09 * k, z, 0.08 * k],
        [d * (x + 0.22 * k), y + 0.32 * k, z - 0.09 * k, 0.045 * k],
        [d * (x + 0.16 * k), y + 0.46 * k, z - 0.12 * k, 0.002],
      ]);
  }
  function wings(g, y, z, type, k = 1) {
    for (let d of sides) {
      const w = joint(g, d * 0.15, y, z, (a, t, h) => {
        a.rotation.z = d * (0.14 * Math.sin(2 * t) + 0.57 * prepare - 0.58 * h + 0.31 * recover);
        a.rotation.y = d * (0.19 + 0.17 * Math.cos(t * 2) + h * 0.55);
      });
      w.scale.set(d * k, k, k);
      if (type === 'fairy') {
        for (const j of sides) {
          const panel = fixed(w, 0.42, j * 0.24, -0.12, 0, j * 0.68);
          ball(panel, accent, 0, 0, 0, 0.50, 0.174, 0.054);
          for (const d of sides) {
            sweep(panel, gold, [
              [-0.49, 0, 0, 0.01], [-0.29, 0.14 * d, 0, 0.012],
              [0.084, 0.17 * d, 0, 0.01], [0.41, 0.101 * d, 0, 0.009],
              [0.5, 0, 0, 0.004],
            ], 8);
            plume(panel, glow, 0.054, 0.065 * d, 0.051, 0.038, 0.261, 0.014, 0, 0, -PI / 2 + d * 0.191);
          }
          for (let i = -2; i <= 2; i++)
            ball(panel, light, 0.38 - 0.028 * i ** 2, 0.057 * i, 0.035, 0.022, 0.021, 0.012);
        }
      } else if (type === 'bat') {
        sweep(w, base, [
          [0, 0, 0, 0.095],
          [0.43, 0.49, 0, 0.085],
          [0.76, 0.69, 0, 0.054],
          [1, 0.37, 0, 0.007],
        ]);
        const web = (u, v) => {
          const scallop = Math.sin(PI * u * 4) ** 2;
          return [
            0.751 * u + (0.105 + u * 0.165) * v,
            (0.694 * u + Math.sin(u * PI) * 0.08) * (1 - v)
              + v * (-0.26 + u * 0.19 + 0.159 * scallop),
            0.029 * v - 0.108 * Math.sin(v * PI) * scallop,
          ];
        };
        bake(w, surface(48, 16, web, false), accent);
        for (let i = 0; i <= 4; i++) {
          sweep(w, base, [[...web(i / 4, 0), 0.049], [...web(i / 4, 1), 0.008]]);
          const [x, h, z] = web(i / 4, 1);
          fang(w, ivory, x, h + 0.044, z, 0.026, -0.106, 0, 0.023);
        }
        fang(w, ivory, 0.756, 0.678, 0, 0.17, 0.14, -0.03, 0.047);
      } else {
        ball(w, base, 0.35, 0.2, 0, 0.39, 0.21, 0.13, 0, 0, 0.48);
        for (let j = 0; j < 9; j++) {
          const angle = -0.66 + j * 0.182, x = 0.31 + 0.059 * j, h = -0.136 + 0.097 * j;
          plume(w, j % 2 ? accent : type === 'angel' ? ivory : base,
            x, h, -0.061, 0.102, 0.511, 0.065, 0, 0, angle - PI / 2);
          plume(w, type === 'angel' ? light : accent,
            x, h, -0.01, 0.008, 0.441, 0.008, 0, 0, angle - PI / 2);
        }
        for (let j = 0; j < 7; j++) {
          plume(w, j % 2 ? light : accent, 0.224 + 0.062 * j, 0.013 + j * 0.067, 0.074,
            0.077, 0.27, 0.061, 0, 0, j * 0.206 - 0.495 - PI / 2);
        }
        for (let j = 0; j < 5; j++)
          plume(w, type === 'angel' ? ivory : base, 0.18 + j * 0.063, 0.16 + j * 0.064, 0.121,
            0.073, 0.155, 0.045, 0, 0, j * 0.204 - PI / 2);
      }
    }
  }
  const is = (...ids) => ids.includes(id);
  // Each movement has an anticipation, a short impact pose and a separate
  // recovery. Keep the action centered on the VFX impact at half progress.
  const dive = is(2, 9, 19, 39, 65, 67, 83, 87, 93, 94),
    pounce = is(4, 7, 10, 13, 14, 26, 44, 48, 53, 60, 63, 69, 73, 76, 89, 91),
    surge = is(21, 23, 28, 30, 32, 34, 36, 58),
    overhead = is(5, 12, 15, 16, 59, 75),
    sweepStrike = is(0, 1, 8, 18, 29, 37, 52, 54, 63, 71, 82, 90, 92, 97, 99),
    whirl = is(0, 14, 46, 47, 78),
    arc = 0.14 + 0.013 * (id % 7);
  let prepare = 0, recover = 0, spin = 0;
  const body = joint(root, 0, 0, 0, (g, t, h) => {
    const lift = dive ? 0.29 : pounce ? 0.18 : surge ? 0.11 : 0.062;
    g.position.y = 0.021 * Math.sin(t * 2.8) + h * lift + prepare * (dive ? 0.16 : -0.033);
    g.position.z = h * (pounce || surge ? 0.173 : 0.071) - prepare * 0.082;
    g.rotation.x = 0.028 * Math.sin(2 * t) + h * (dive ? 0.43 : overhead ? 0.35 : arc)
      - prepare * (overhead || pounce ? 0.27 : 0.13);
    g.rotation.y = 0.032 * Math.cos(t * 1.3) + spin
      + (sweepStrike ? 0.63 * prepare - 0.77 * h : arc * (prepare - h));
    g.rotation.z = (dive || surge ? 0.36 : -0.076) * (prepare - recover);
  });
  const colors = {
    3: [0x653166, 0xee5722, 0x281b3e],
    8: [0x87532d, 0xb69951, 0x25181b],
    12: [0xcb2327, 0xffd666, 0x211c25],
    16: [0x41161c, 0xed3f21, 0x241320],
    19: [0xf46b17, 0xffd34d],
    23: [0x163366, 0x77dff7],
    32: [0x105857, 0xa6e147],
    33: [0x22756f, 0x6fe7c3, 0x379272],
    45: [0x756039, 0x80ae52],
    51: [0x943351, ivory],
    54: [0x233666, 0xd82833, 0x1d1626],
    63: [0x21152a, 0x854127],
    68: [0x35174c, 0xd371af, 0x23132e],
    73: [0x822a2b, 0x4b1c24],
    97: [0x647586, 0xbf2934],
    99: [0x445c4a, 0xfab830],
    0: [0xb73319, gold, 0xb96531],
    1: [0xd27529, ivory],
    2: [0xc43014, gold],
    4: [0x96674f, ivory],
    5: [0x394460, 0xc53627],
    6: [0xa21f23, ivory],
    7: [0x542326, 0xfa8426],
    9: [0xa61123, 0xe15238],
    10: [0x251735, 0xf08631],
    13: [0xb66834, ivory],
    14: [ivory, 0xf79044],
    15: [0x724533, 0xc2804f],
    18: [0xbf792b, gold],
    20: [0x4d9cd2, 0xc9f7ff, ivory],
    21: [0x199b92, 0x69ded0, 0xbe3524],
    22: [0x536477, 0xc9dad9],
    24: [0x457a37, 0x98bd51],
    25: [0x19687c, gold, ivory],
    26: [0x122b38, 0x1fb69a],
    27: [ivory, 0x89c1ef, 0x17132c],
    30: [0x213357, 0x96e2df, 0x201526],
    34: [0x42b6b2, ivory],
    38: [ivory, 0x8ee8ea],
    40: [0xab1222, 0xef3330, 0x64321b],
    41: [0x266536, 0xa38039, 0xc97026],
    43: [0x34263e, 0x885533, 0xccccbb],
    44: [0x454052, 0xb4a498],
    48: [ivory, gold],
    49: [0x6a4023, 0x60ae49, 0x573721],
    53: [0x817884, ivory],
    56: [0xc34572, 0xffb5bd, 0xffcf73],
    57: [0x9341ac, 0xf1a3e4, 0xffcf50],
    60: [0x232036, 0x776d95],
    61: [0x261729, 0x902463],
    62: [0x9ca9cb, ivory, ivory],
    64: [0x235345, 0x42a363, 0x358051],
    65: [0x211a32, 0x534a78],
    69: [0x301728, 0xb63d29],
    70: [0x16162d, gold],
    74: [ivory, 0xa4bad1, 0x21172c],
    75: [0xa12d34, gold],
    77: [0xd39447, 0x224f7d],
    78: [0x114735, gold, 0x171525],
    80: [0x263791, 0x6090eb, ivory],
    81: [0x548bdd, 0xc4eaff, 0xffcb60],
    82: [0x3a5176, 0xa12227, 0xb57937],
    83: [ivory, 0xffdd9e],
    84: [0x40607c, gold],
    85: [0x662781, ivory, 0x221625],
    87: [gold, light],
    88: [0xe8a324, light, 0x613514],
    89: [0x234c91, gold],
    90: [0x9b202b, 0x36364b, 0x171220],
    91: [ivory, 0xd5a9ef],
    92: [0xb1c4d3, 0xbc2531],
    94: [0xb57335, ivory],
    95: [ivory, 0xde3923, 0x1c1630],
    96: [0x254c74, gold],
    98: [0xbd6d65, gold],
  };
  if (colors[id]) [base, accent, hair = hair] = colors[id];
  if (is(3, 16, 75)) skin = 0xc93520;
  if (is(42, 55, 49, 64, 72, 73)) skin = 0x75a364;
  if (is(62, 66, 74, 79)) skin = 0xc2cddd;
  if (is(8, 18, 30, 85, 86, 96)) skin = 0xb57146;
  function flame(g, x, y, z, k = 1) {
    for (let i = -1; i <= 1; i++)
      sweep(g, i === 0 ? glow : 0xff6223, [
        [x, y, z, 0.07 * k],
        [x + i * 0.08 * k, y + 0.12 * k, z, 0.07 * k],
        [x + (i * 0.09 + 0.04) * k, y + (0.41 - Math.abs(i) * 0.12) * k, z, 0.002],
      ]);
  }
  function antlers(g) {
    for (let d of sides) {
      sweep(g, gold, [
        [d * 0.14, 0.19, 0, 0.055],
        [d * 0.32, 0.42, 0, 0.043],
        [d * 0.46, 0.57, 0, 0.032],
        [d * 0.51, 0.82, 0, 0.002],
      ]);
      for (let i = 0; i < 3; i++)
        fang(
          g,
          gold,
          d * (0.27 + 0.09 * i),
          0.37 + 0.12 * i,
          0,
          d * (i === 1 ? 0.18 : -0.05),
          0.25,
          0.04,
          0.035,
        );
    }
  }
  function animalHead(g, type) {
    const cat = ['cat', 'lion'].includes(type),
      equine = ['horse', 'unicorn', 'deer', 'donkey'].includes(type),
      reptile = ['dragon', 'serpent', 'hydra'].includes(type);
    if (type === 'lion')
      for (let i = 0; i < 12; i++) {
        let a = (i * PI) / 6;
        rock(g, 0x753411, 0.29 * Math.cos(a), 0.29 * Math.sin(a), -0.09, 0.17, 0.19, 0.15);
      }
    ball(g, base, 0, 0, 0, 0.32, 0.29, 0.3);
    if (reptile) {
      horns(g, 0.18, 0.12, 0, accent, 0.82);
      for (const d of sides) {
        ball(g, dark, d * 0.075, -0.033, 0.541, 0.023, 0.011, 0.024, 0.59, 0, d * 0.18);
        for (let i = 0; i < 3; i++)
          plume(g, accent, d * (0.117 + 0.057 * i), 0.153 - 0.023 * i, 0.218 - 0.028 * i,
            0.032, 0.082, 0.031, -0.428, 0, -1.17 * d);
      }
      for (let j = 0; j < 5; j++) {
        const a = j * 0.43;
        plume(g, accent, 0, Math.cos(a) * 0.291, -0.295 * Math.sin(a), 0.064, 0.131, 0.052, -a - 0.413);
      }

      for (let d of sides)
        for (let i = 0; i < 3; i++) fang(g, accent, d * 0.21, 0.07 * i, 0, d * 0.23, 0.11, -0.19, 0.077);
      for (let d of sides)
        for (let j = 0; j < 3; j++) fang(g, ivory, d * 0.156, -0.08, 0.29 + j * 0.09, 0, -0.115, 0, 0.032);
      ball(g, dark, 0, -0.16, 0.34, 0.185, 0.052, 0.207);
      ball(g, base, 0, -0.22, 0.33, 0.195, 0.055, 0.2);
    } else {
      for (let d of sides) {
        const len = type === 'rabbit' ? 0.54 : type === 'donkey' ? 0.36 : 0.2;
        if (type === 'bear' || type === 'monkey') {
          ball(g, base, d * 0.265, 0.16, 0, 0.11, 0.115, 0.064);
          ball(g, accent, d * 0.265, 0.16, 0.05, 0.064, 0.072, 0.018);
        } else if (type !== 'seal') {
          cone(g, base, d * 0.21, 0.17 + len * 0.36, 0, 0.13, 0.004, len + 0.1, 6, 0, 0, -d * 0.27);
          plume(g, accent, d * 0.214, 0.19 + len * 0.295, 0.076, 0.051, len * 0.46, 0.023, -0.27, 0, -d * 0.27);
        }
        if (!equine && type !== 'seal') {
          for (let i = 0; i < 3; i++)
            plume(g, i === 1 ? accent : base, d * (0.215 + i * 0.032),
              -0.139 + i * 0.051, 0.094, 0.067, 0.142, 0.064, 0, 0, -d * (2.71 - i * 0.41));
        }
      }
    }
    if (equine) {
      ball(g, base, 0, -0.075, 0.245, 0.174, 0.188, 0.219, 0.4);
      for (let d of sides) ball(g, dark, d * 0.084, -0.172, 0.585, 0.023, 0.028, 0.014);
    }
    if (equine) {
      for (let i = 0; i < 6; i++)
        sweep(g, accent, [
          [0, 0.226 - 0.067 * i, -0.081 - 0.056 * i, 0.081],
          [-0.023, 0.356 - 0.088 * i, -0.182 - 0.051 * i, 0.099],
          [0.019, 0.339 - 0.083 * i, -0.324 - 0.051 * i, 0.071],
          [0.006, 0.238 - 0.094 * i, -0.491 - 0.046 * i, 0.005],
        ]);
      for (const d of sides) {
        sweep(g, accent, [
          [0, 0.207, -0.096, 0.084], [0.051 * d, 0.299, 0.031, 0.099],
          [0.069 * d, 0.233, 0.163, 0.068], [0.166 * d, 0.172, 0.225, 0.004],
        ]);
      }
    }
    if (type === 'unicorn') {
      cone(g, gold, 0, 0.42, 0.13, 0.085, 0, 0.52, 9, 0.32);
      const helix = Array.from({ length: 55 }, (_, i) => {
        const a = 0.476 * i, t = i / 54, r = 0.067 * (1 - t);
        return [r * Math.sin(a), 0.261 + t * 0.393, 0.076 + t * 0.133 + r * Math.cos(a),
          0.011 * (1 - t) + 0.003];
      });
      sweep(g, light, helix, 8);
    }
    if (type === 'deer') antlers(g);
    if (['bull', 'lion'].includes(type) && !is(18, 77)) horns(g, 0.16, 0.12, 0);
    const l = cat || type === 'monkey' ? 0.12 : equine || reptile ? 0.26 : 0.174;
    ball(
      g,
      reptile ? base : accent,
      0,
      equine ? -0.156 : -0.077,
      0.236 + l * 0.35,
      0.164,
      0.121,
      l,
      equine ? 0.34 : 0,
    );
    if (!reptile && !equine) {
      ball(g, dark, 0, -0.033, 0.24 + l * 1.27, 0.081, 0.049, 0.039);
      for (const d of sides)
        sweep(g, dark, [
          [0, -0.057, 0.24 + l * 1.31, 0.007], [d * 0.035, -0.111, 0.231 + l * 1.32, 0.008],
          [d * 0.093, -0.104, 0.221 + l * 1.21, 0.003],
        ], 7);
    }
    eyes(g, 0.132, 0.057, 0.258, 0.92, !is(1, 4, 48, 53, 83, 91));
    if (is(60, 69, 89, 15)) for (let d of sides) fang(g, ivory, d * 0.091, -0.146, 0.4, 0, 0.125, 0, 0.041);
  }
  function beast(g, type) {
    const long = is(9, 39, 58, 7),
      h = long ? 0.47 : 0.56;
    ball(g, base, 0, h, 0, 0.31, 0.343, 0.62);
    ball(g, accent, 0, h, 0.35, 0.28, 0.31, 0.24);
    for (let j = 0; j < 2; j++)
      for (let i = -2; i <= 2; i++) {
        const x = 0.078 * i, y = h + 0.054 - 0.119 * j - 0.021 * Math.abs(i);
        plume(g, long && j ? base : accent, x, y, 0.571 - x * x * 1.7,
          0.065, 0.158, 0.05, PI + 0.228, 0, i * 0.18);
      }

    for (let d of sides)
      for (let f of sides) {
        if (id === 34 && f < 0) continue;
        let x = d * 0.19,
          z = f * 0.38 + d * 0.055;
        const leg = joint(g, x, h, z, (p, t, strike) => {
          p.rotation.x = -f * (0.09 * prepare + (0.77 - 0.16 * d) * strike) + d * 0.19 * recover;
          p.rotation.z = d * 0.21 * strike;
        });
        sweep(leg, base, [
          [0, 0, 0, 0.12],
          [0, 0.32 - h, -0.084, 0.105],
          [0, 0.083 - h, 0, 0.073],
        ]);
        ball(leg, base, 0, -0.075, -0.03, 0.153, 0.192, 0.164);
        ball(leg, accent, 0, 0.081 - h, 0.037, 0.106, 0.088, 0.15);
        if (is(26, 34, 48, 53, 63, 73, 83, 91)) {
          ring(leg, gold, 0, 0.125 - h, 0.016, 0.097, 0.013, PI / 2);
          cone(leg, dark, 0, 0.042 - h, 0.051, 0.119, 0.103, 0.081);
        } else {
          for (let j = -1; j <= 1; j++) {
            ball(leg, accent, j * 0.063, 0.062 - h, 0.139, 0.049, 0.056, 0.072);
            fang(leg, ivory, j * 0.063, 0.067 - h, 0.182, 0, -0.032, 0.081, 0.02);
          }
        }
      }
    const count = is(14) ? 9 : 1;
    for (let i = 0; i < count; i++) {
      let a = (i - (count - 1) / 2) * 0.4;
      const tail = joint(g, 0, h, -0.43, (p, t) => (p.rotation.y = 0.18 * Math.sin(t * 2 + i)));
      tail.rotation.z = a;
      if (is(26, 48, 53, 63, 73, 83, 91)) {
        sweep(tail, accent, [
          [0, 0.04, 0, 0.085],
          [0, 0.11, -0.18, 0.117],
          [0.05, -0.16, -0.28, 0.096],
          [0.09, -0.47, -0.32, 0.006],
        ]);
        if (!is(48, 53))
          for (let f of sides)
            sweep(tail, accent, [
              [0, 0.04, 0, 0.085],
              [f * 0.052, -0.03, -0.23, 0.084],
              [f * 0.12, -0.38, -0.35, 0.004],
            ]);
      } else if (id === 34) {
        sweep(tail, base, [
          [0, 0, 0, 0.28],
          [0, -0.18, -0.39, 0.19],
          [0, 0.07, -0.82, 0.085],
        ]);
        for (let d of sides) gem(tail, accent, d * 0.14, 0.19, -0.87, 0.1, 0.27, 0.05, 0, 0, -d * 0.68);
      } else if (long)
        sweep(tail, base, [
          [0, 0, 0, 0.2],
          [0, -0.17, -0.45, 0.13],
          [0.32, -0.18, -0.77, 0.062],
          [0.55, 0.03, -0.92, 0.005],
        ]);
      else {
        const r = id === 14 ? 0.14 : 0.091;
        sweep(tail, base, [
          [0, 0, 0, r],
          [0, 0.25, -0.31, r * 1.23],
          [0, 0.57, -0.43, r],
        ]);
        fang(tail, accent, 0, 0.57, -0.43, 0.05, 0.28, -0.05, r);
      }
    }
    if (is(9, 39, 83, 94, 77)) wings(g, h + 0.16, -0.04, is(9, 39) ? 'bat' : 'angel', 0.93);
    const heads = id === 69 ? 3 : id === 39 ? 5 : 1;
    for (let i = 0; i < heads; i++) {
      const d = i - (heads - 1) / 2,
        x = d * 0.46,
        y = h + (long ? 0.57 : 0.39) - Math.abs(d) * 0.15,
        z = 0.57 - Math.abs(d) * 0.12;
      sweep(g, base, [
        [0, h, 0.23, 0.259],
        [x * 0.6, h + 0.19, 0.42, 0.19],
        [x, y, z, 0.15],
      ]);
      let head = joint(g, x, y, z, (p, t, h) => {
        p.rotation.x = 0.08 * Math.sin(t * 2 + i) - 0.31 * prepare + (long ? -0.19 : 0.22) * h;
        p.position.z = z + (0.141 - 0.031 * Math.abs(d)) * h;
        p.rotation.y = d * 0.39 + 0.085 * Math.cos(t + i);
      });
      if (id === 94) birdHead(head);
      else if (id === 77) humanHead(head);
      else animalHead(head, type);
      if (id === 58) crown(head, 0.25, 0.19);
      if (id === 60) ring(g, gold, 0, h + 0.21, 0.465, 0.264, 0.042, 1.93);
    }
  }
  function birdHead(g) {
    ball(g, is(94, 96) ? ivory : base, 0, 0, 0, 0.27, 0.265, 0.26);
    sweep(g, gold, [
      [0, -0.04, 0.209, 0.112], [0, -0.034, 0.341, 0.079],
      [0, -0.068, 0.428, 0.042], [0, -0.136, 0.448, 0.003],
    ], 20);
    for (const d of sides)
      for (let i = 0; i < 3; i++)
        plume(g, is(94, 96) ? ivory : accent, d * (0.16 + 0.038 * i), -0.14 + 0.048 * i, 0.09,
          0.072, 0.124, 0.042, 0, 0, d * (PI - 0.38 - 0.17 * i));
    eyes(g, 0.113, 0.044, 0.22, 0.88, true);
    if (is(2, 19))
      for (let j = -1; j <= 1; j++) fang(g, accent, j * 0.073, 0.16, 0, j * 0.15, 0.28, -0.23, 0.089);
  }
  function bird(g) {
    ball(g, base, 0, 0.61, 0, 0.28, 0.34, 0.39);
    wings(g, 0.66, 0, 'bird', 1.03);
    const y = id === 87 ? 1.17 : 0.92;
    sweep(g, base, [
      [0, 0.66, 0.21, 0.165],
      [0, y, 0.37, 0.13],
    ]);
    birdHead(joint(g, 0, y, 0.37, (p, t, h) => (p.rotation.x = 0.12 * Math.sin(t * 2) + 0.34 * h - 0.37 * prepare)));
    for (let i = -3; i <= 3; i++) {
      plume(g, i % 2 ? accent : base, i * 0.085, 0.45, -0.49,
        0.105, is(2, 19) ? 0.62 : 0.36, 0.092, -2.061, -i * 0.17);
    }
    for (let j = 0; j < 3; j++)
      for (let i = -2; i <= 2; i++)
        plume(g, j === 1 ? accent : base, i * 0.073, 0.649 - 0.09 * j,
          0.383 - i * i * 0.016 - 0.014 * j, 0.071, 0.129, 0.05, PI + 0.14 * j, 0, i * 0.14);
    for (let d of sides) {
      cone(g, gold, d * 0.1, 0.22, 0, 0.035, 0.055, 0.38);
      for (let i = -1; i <= 1; i++) fang(g, gold, d * 0.1, 0.05, 0, i * 0.08, -0.028, 0.18, 0.036);
    }
    if (is(2, 19)) flame(g, 0, 0.44, -0.62, 1.1);
    if (id === 19) {
      ring(g, gold, 0, 0.88, -0.34, 0.39, 0.023);
      for (let j = -2; j <= 2; j++) flame(g, j * 0.15, 0.28, -0.45, 0.9 + 0.13 * Math.cos(j));
    }
    if (id === 2)
      for (let j = -2; j <= 2; j++) gem(g, glow, j * 0.14, 0.34, -0.88, 0.039, 0.106, 0.042, 1.12, j * 0.12);
    if (id === 87) ring(g, light, 0, 0.93, 0.318, 0.154, 0.024, 1.75);
  }
  function humanHead(g) {
    const long = ['queen', 'witch', 'mermaid', 'fairy', 'maiden', 'ghost'].includes(s) || is(49, 90, 77),
      helm = s === 'knight' || is(84, 5);
    // A narrow chin and full cheeks below a round brow.
    bake(g, surface(48, 32, (u, v) => {
      const a = TAU * u, lat = PI * (v - 0.5) * 0.997, y = Math.sin(lat),
        radius = Math.cos(lat), jaw = 1 - 0.23 * Math.min(0, y) ** 2;
      return [0.297 * Math.sin(a) * radius * jaw, 0.302 * y,
        0.272 * Math.cos(a) * radius + 0.073 * Math.min(0, y) ** 2];
    }), skin);
    const spectral = is(3, 16, 62, 66, 74, 79, 75);
    eyes(g, 0.112, -0.002, 0.244, 1, spectral);
    ball(g, skin, 0, -0.062, 0.266, 0.032, 0.031, 0.03);
    if (is(62, 74)) ball(g, dark, 0, -0.139, 0.251, 0.045, 0.052, 0.015);
    else {
      const corner = is(6, 40, 45, 46, 47, 50, 51, 56, 57, 81, 85, 88) ? -0.112 : -0.14;
      sweep(g, 0x53232a, [
        [-0.061, corner, 0.245, 0.003], [-0.029, -0.132, 0.256, 0.008],
        [0.024, -0.132, 0.256, 0.009], [0.061, corner + 0.005, 0.245, 0.002],
      ], 9);
    }
    for (const d of sides) {
      ball(g, skin, 0.283 * d, -0.034, -0.003, 0.048, 0.072, 0.052);
      if (long || is(85, 86)) {
        ring(g, gold, 0.303 * d, -0.123, 0.017, 0.039, 0.009);
        gem(g, glow, 0.303 * d, -0.178, 0.017, 0.019, 0.031, 0.019);
      }
    }
    if (is(66, 79)) {
      for (let d of sides) if (id === 66 || d === 1) ball(g, dark, d * 0.113, 0, 0.241, 0.079, 0.085, 0.038);
      for (let i = -2; i <= 2; i++) box(g, ivory, i * 0.031, -0.136, 0.254, 0.023, 0.047, 0.019);
    }
    if (id !== 66) {
      ball(g, hair, 0, 0.138, -0.056, 0.322, 0.243, 0.293);
      if (!helm || id === 90) {
        for (let i = -5; i <= 5; i++) {
          const a = i * 0.3, dir = i < (id % 5) - 2 ? -1 : 1,
            tip = 0.117 + 0.028 * Math.cos(i * 1.73 + id) - 0.0045 * i ** 2;
          const lock = fixed(g, 0, 0, 0, a);
          sweep(lock, hair, [
            [-dir * 0.067, 0.343, 0.049, 0.009],
            [-dir * 0.054, 0.274, 0.177, 0.075],
            [0, 0.184, 0.229, 0.069],
            [dir * 0.071, tip, 0.267, 0.003],
          ], 11);
        }
      }
      for (let d of sides) {
        if (long)
          for (let j = 0; j < 4; j++)
            sweep(g, hair, [
              [d * (0.257 - j * 0.054), 0.13, -0.12 * j + 0.063, 0.098],
              [d * (0.27 - j * 0.045), -0.23, -0.12 * j, 0.074],
              [d * (0.36 - j * 0.045), -0.57 - j * 0.078, -0.13 * j - 0.08, 0.007],
            ]);
        if (s === 'elf' || s === 'fairy') fang(g, skin, d * 0.25, 0.01, 0.03, d * 0.24, 0.17, -0.09, 0.073);
      }
    }
    if (is(5, 11, 16, 25, 35, 42, 43, 55, 61, 80, 82)) {
      for (let i = -4; i <= 4; i++) {
        const x = i * 0.047;
        sweep(g, hair, [
          [x * 1.23, -0.06, 0.169 - 0.005 * i * i, 0.062],
          [x, -0.207, 0.202 - 0.005 * i * i, 0.087],
          [x * 0.9, -0.313, 0.258 - 0.005 * i * i, 0.054],
          [x * 0.57 + 0.022, (id === 80 ? -0.65 : -0.492) + Math.abs(i) * 0.031, 0.321, 0.003],
        ]);
      }
      for (const d of sides)
        sweep(g, hair, [
          [0, -0.101, 0.265, 0.028],
          [d * 0.076, -0.112, 0.281, 0.046],
          [d * 0.164, -0.152, 0.24, 0.025],
          [d * 0.214, -0.131, 0.224, 0.002],
        ]);
    }
    if (helm && id !== 90) {
      ball(g, base, 0, 0.252, 0, 0.263, 0.152, 0.263);
      cone(g, base, 0, 0.202, 0, 0.333, 0.233, 0.24);
      cone(g, gold, 0, 0.099, 0, 0.338, 0.338, 0.037);
      for (let d of sides) {
        box(g, base, d * 0.248, -0.027, 0.153, 0.098, 0.292, 0.125, 0, d * 0.34);
        if (is(5, 84, 97, 99)) gem(g, light, d * 0.335, 0.224, 0.031, 0.062, 0.21, 0.071, 0, 0, -d * 0.53);
      }
      if (id !== 5)
        for (let i = 0; i < 5; i++)
          plume(g, accent, 0, 0.364, -0.049 - i * 0.029,
            0.036, 0.198, 0.078, -i * 0.365 - 0.174);
    }
    if (is(68, 79)) ring(g, gold, 0, 0.23, -0.31, 0.372, 0.019);
    if (id === 68) {
      ball(g, glow, 0, 0.564, -0.299, 0.07, 0.07, 0.032);
      for (let d of sides) gem(g, light, d * 0.235, 0.48, -0.311, 0.047, 0.111, 0.027, 0, 0, -d * 0.45);
    }
    if (id === 3) {
      for (let d of sides) ring(g, gold, d * 0.294, -0.065, 0, 0.084, 0.016);
      gem(g, glow, 0, 0.113, 0.274, 0.045, 0.071, 0.017);
    }
    if (id === 16)
      for (let d of sides)
        for (let j = 0; j < 3; j++)
          fang(g, dark, d * 0.213, 0.14 - j * 0.076, -0.036, d * 0.27, 0.34 - j * 0.13, -0.23, 0.078);
    if (is(3, 16, 75, 78)) horns(g, 0.14, 0.24, 0, gold, id === 78 ? 1.25 : 0.8);
    if (is(42, 55, 49, 59, 72)) antlers(g);
    if (is(42, 49, 55, 72, 46, 56, 47)) {
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6;
        gem(
          g,
          i % 2 ? 0x699237 : 0x326942,
          0.27 * Math.cos(a),
          0.12 + 0.23 * Math.sin(a),
          -0.05,
          0.089,
          0.208,
          0.08,
          0,
          0,
          a - PI / 2,
        );
        if (is(46, 56) && i < 6)
          rock(g, 0xff5980, 0.28 * Math.cos(a), 0.19 + 0.19 * Math.sin(a), 0.189, 0.073, 0.073, 0.073);
      }
    }
    if ((s === 'queen' || s === 'king' || is(46, 66, 77, 86)) && !is(64, 84, 95)) crown(g, 0.315, 0.253);
    if (is(43, 80)) {
      cone(g, base, 0, 0.217, 0, 0.47, 0.451, 0.049, 14, 0, 0, 0.082);
      sweep(
        g,
        base,
        [
          [0, 0.218, 0, 0.287],
          [0, 0.48, 0, 0.187],
          [0.096, 0.75, 0, 0.094],
          [0.29, 0.815, 0, 0.003],
        ],
        11,
      );
      cone(g, gold, 0, 0.345, 0, 0.25, 0.232, 0.047);
      gem(g, glow, 0, 0.369, 0.247, 0.06, 0.089, 0.044);
      ring(g, gold, 0, 0.218, 0, 0.457, 0.017, PI / 2, 0.082);
      if (id === 80) {
        for (let i = 0; i < 12; i++) {
          const a = i * TAU / 12, r = i % 2 ? 0.145 : 0.21;
          gem(g, light, (i % 2 ? 0.044 : 0) + r * Math.sin(a),
            i % 2 ? 0.607 : 0.461, r * Math.cos(a), 0.019, 0.037, 0.019, 0, a);
        }
      }
    }
    if (is(40, 74, 6, 62, 22)) {
      ball(g, base, 0, 0.066, -0.083, 0.383, 0.409, 0.339);
      ring(g, accent, 0, 0.012, 0.083, 0.309, 0.064);
      ring(g, base, 0, 0.012, 0.107, 0.268, 0.018);
      for (let i = 0; i < 32; i++) {
        const a = i * PI / 16;
        ball(g, light, 0.324 * Math.cos(a), 0.012 + 0.324 * Math.sin(a),
          0.145, 0.015, 0.006, 0.005, 0, 0, a + PI / 2);
      }
      fang(g, base, 0, 0.245, -0.14, 0, 0.033, -0.45, 0.214);
    }
    if (is(41, 50, 47)) {
      cone(g, base, 0, 0.284, 0, 0.322, 0.028, 0.27, 10, 0, 0, -0.36);
      gem(g, accent, 0.227, 0.43, 0, 0.049, 0.199, 0.049, 0, 0, -0.47);
    }
    if (is(29, 85, 86)) {
      ball(g, accent, 0, 0.251, 0, 0.337, 0.175, 0.306);
      gem(g, gold, 0, 0.267, 0.312, 0.069, 0.095, 0.027);
      gem(g, glow, 0, 0.267, 0.339, 0.031, 0.056, 0.019);
    }
    if (is(54, 90, 81, 38)) {
      ball(g, hair, 0, 0.357, -0.112, 0.151, 0.137, 0.147);
      ring(g, accent, 0, 0.318, -0.102, 0.139, 0.019, PI / 2);
      cone(g, accent, 0, 0.138, 0, 0.316, 0.307, 0.047);
    }
    if (id === 57)
      for (let i = 0; i < 17; i++)
        ball(
          g,
          hair,
          0.293 + 0.032 * Math.cos(i * 3) + 0.145 * Math.sin(i * 0.34),
          0.026 - i * 0.078,
          0.114 + 0.15 * Math.sin(i * 0.13),
          0.089 - i * 0.002,
          0.089,
          0.067,
        );
    if (id === 64)
      for (let i = -4; i <= 4; i++) {
        const x = i * 0.111,
          y = 0.57 - Math.abs(i) * 0.064;
        sweep(g, hair, [
          [i * 0.055, 0.19, 0, 0.07],
          [x, y - 0.14, 0, 0.051],
          [x + 0.048, y, 0.117, 0.043],
        ]);
        ball(g, accent, x + 0.048, y, 0.14, 0.056, 0.05, 0.07);
        ball(g, glow, x + 0.057, y, 0.207, 0.015, 0.015, 0.014);
      }
    if (is(3, 16, 17)) flame(g, 0, 0.29, 0, 1.55);
    if (id === 95) {
      ring(g, gold, 0, 0.11, -0.37, 0.54, 0.032);
      for (let i = 0; i < 16; i++) {
        const a = (i * PI) / 8;
        gem(
          g,
          glow,
          0.56 * Math.cos(a),
          0.11 + 0.56 * Math.sin(a),
          -0.37,
          0.034,
          0.126,
          0.032,
          0,
          0,
          a - PI / 2,
        );
      }
    }
  }
  function specialHead(g) {
    if (is(0, 1, 4, 15, 18, 70, 89))
      animalHead(
        g,
        { 0: 'monkey', 1: 'cat', 4: 'rabbit', 15: 'bull', 18: 'lion', 70: 'jackal', 89: 'lion' }[id],
      );
    else if (id === 96) birdHead(g);
    else if (id === 98) {
      ball(g, base, 0, 0, 0, 0.283, 0.292, 0.261);
      eyes(g, 0.131, 0.036, 0.233);
      for (let d of sides) {
        ball(g, base, d * 0.33, 0, 0, 0.194, 0.237, 0.066);
        ball(g, 0xf4a994, d * 0.32, 0, 0.043, 0.145, 0.171, 0.036);
        fang(g, ivory, d * 0.105, -0.094, 0.17, d * 0.037, 0.018, 0.234, 0.048);
      }
      sweep(g, base, [
        [0, 0, 0.203, 0.103],
        [0, -0.23, 0.335, 0.082],
        [0.09, -0.34, 0.422, 0.064],
        [0.224, -0.23, 0.42, 0.04],
      ]);
    } else if (id === 24) {
      ball(g, accent, 0, 0, 0, 0.31, 0.28, 0.265);
      eyes(g, 0.115, 0.045, 0.238);
      ball(g, gold, 0, -0.081, 0.247, 0.125, 0.052, 0.15);
      cone(g, base, 0, 0.211, 0, 0.312, 0.261, 0.106);
      cone(g, 0x58dbee, 0, 0.266, 0, 0.213, 0.213, 0.009);
    } else humanHead(g);
    if (is(18, 96, 98)) crown(g, 0.269, 0.203);
    if (is(18, 96)) ball(g, gold, 0, 0.49, -0.15, 0.22, 0.22, 0.048);
    if (id === 0) {
      ring(g, gold, 0, 0.168, 0, 0.279, 0.028, PI / 2);
      for (const d of sides) {
        ring(g, gold, 0.057 * d, 0.194, 0.259, 0.053, 0.014);
        plume(g, base, 0.148 * d, 0.293, -0.129, 0.036, 0.282, 0.029, -0.854, 0, -d * 0.306);
      }
    }
    if (id === 1) {
      cone(g, dark, 0, 0.254, 0, 0.442, 0.435, 0.033, 16, 0, 0, -0.16);
      cone(g, dark, 0, 0.359, 0, 0.244, 0.181, 0.203);
      gem(g, 0xf23e31, -0.257, 0.462, 0, 0.066, 0.286, 0.049, 0, 0, 0.62);
    }
  }
  function prop(g) {
    if (is(0, 5, 12, 15, 20, 25, 35, 37, 43, 59, 61, 66, 68, 70, 75, 80, 82, 84, 92, 97, 99, 90)) {
      const blade = is(37, 82, 92, 97, 99, 90),
        hammer = is(5, 12, 15, 59, 75);
      cone(
        g,
        blade ? gold : 0x79482d,
        0,
        blade ? 0.033 : 0.095,
        0,
        0.032,
        0.032,
        blade ? 0.36 : hammer ? 0.59 : 1.44,
      );
      if (blade) {
        box(g, gold, 0, 0.165, 0, 0.36, 0.059, 0.079);
        gem(g, 0xc7eafa, 0, 0.523, 0, 0.071, 0.45, 0.032);
        gem(g, glow, 0, 0.184, 0.043, 0.039, 0.056, 0.022);
      } else if (hammer) {
        box(g, 0x627388, 0, 0.37, 0, 0.365, 0.222, 0.199);
        box(g, gold, 0, 0.37, 0, 0.073, 0.24, 0.211);
        if (id !== 5) gem(g, ivory, 0.198, 0.37, 0, 0.122, 0.267, 0.079);
      } else if (is(25, 61, 84)) {
        for (let j = -1; j <= 1; j++) {
          if (id === 84 && j) continue;
          gem(g, gold, j * 0.14, 0.79, 0, 0.054, 0.205, 0.041);
          if (j) box(g, gold, j * 0.07, 0.61, 0, 0.18, 0.039, 0.041);
        }
      } else if (id === 0) {
        for (let d of sides) cone(g, gold, 0, 0.095 + d * 0.64, 0, 0.046, 0.046, 0.168);
      } else {
        ring(g, gold, 0, 0.77, 0, 0.144, 0.024);
        gem(g, glow, 0, 0.792, 0, 0.064, 0.134, 0.064);
      }
    } else if (is(40, 50, 51)) {
      cone(g, 0xb16a2a, 0, -0.179, 0.034, 0.137, 0.18, 0.163);
      ring(g, 0xe2ad5b, 0, -0.065, 0.034, 0.128, 0.019);
      for (let i = 0; i < 4; i++)
        ring(g, 0xe2ad5b, 0, -0.239 + i * 0.044, 0.034, 0.144 + 0.012 * i, 0.009, PI / 2);
      for (let j = -1; j <= 1; j++)
        ball(g, j ? 0xd42828 : ivory, j * 0.086, -0.093, 0.034, 0.052, 0.062, 0.052);
    } else if (id === 41) {
      sweep(g, 0xb17239, [
        [0, -0.47, 0, 0.01],
        [0.17, -0.25, 0, 0.028],
        [0.21, 0, 0, 0.037],
        [0.17, 0.25, 0, 0.028],
        [0, 0.47, 0, 0.01],
      ]);
      box(g, ivory, 0, 0, 0, 0.009, 0.94, 0.009);
    } else if (id === 8) {
      sweep(g, ivory, [
        [0, -0.24, 0, 0.033],
        [0, 0.37, 0, 0.054],
        [0.13, 0.51, 0, 0.087],
        [0.279, 0.39, 0, 0.062],
        [0.2, 0.261, 0, 0.006],
      ]);
    } else if (id === 85) {
      ball(g, gold, 0, 0.13, 0, 0.186, 0.075, 0.091);
      fang(g, gold, 0, 0.117, 0, 0.32, 0.095, 0, 0.077);
      ring(g, gold, -0.166, 0.156, 0, 0.066, 0.017);
      sweep(g, glow, [
        [0.32, 0.213, 0, 0.009],
        [0.36, 0.31, 0, 0.024],
        [0.284, 0.48, 0, 0.003],
      ]);
    } else if (is(56, 88)) {
      cone(g, 0x257538, 0, 0.115, 0, 0.014, 0.014, 0.34);
      rock(g, 0xcd244d, 0, 0.29, 0, 0.083, 0.079, 0.083);
    } else if (is(11, 17, 3, 16, 68, 75)) flame(g, 0, 0.077, 0);
    else if (id === 63) {
      ball(g, 0xe77019, 0, 0.17, 0, 0.207, 0.185, 0.192);
      for (let d of sides) gem(g, glow, d * 0.081, 0.19, 0.18, 0.054, 0.039, 0.016, 0, 0, d * 0.31);
      cone(g, 0x68602b, 0, 0.382, 0, 0.035, 0.021, 0.081);
    } else if (id === 71) humanHead(joint(g, 0, 0.221, 0.06));
    else if (is(6, 10, 21, 27, 31, 33, 38, 45, 46, 62, 64, 74, 79, 95, 98))
      gem(g, glow, 0, 0.197, 0, 0.086, 0.142, 0.086);
    else if (is(86, 88)) {
      box(g, 0x6b3020, 0, 0.127, 0, 0.225, 0.289, 0.082);
      box(g, gold, 0, 0.127, 0.047, 0.16, 0.223, 0.011);
    }
  }
  function person(g, rider = false) {
    const skirt =
        ['queen', 'maiden', 'witch', 'wizard', 'king', 'ghost', 'fairy'].includes(s) && !is(82, 84, 40, 51, 22),
      armor = s === 'knight' || is(5, 82, 84, 97);
    if (!rider) {
      if (s === 'mermaid') {
        sweep(g, base, [
          [0, 0.62, 0, 0.207],
          [0.06, 0.29, 0, 0.162],
          [-0.19, 0.118, 0.08, 0.105],
          [-0.43, 0.155, 0.17, 0.052],
        ]);
        const fins = joint(g, -0.428, 0.154, 0.169, (p, t, h) => {
          p.rotation.x = 0.19 * Math.sin(t * 2) + 0.63 * h;
          p.rotation.z = 0.152 * Math.cos(t * 2) - 0.41 * prepare + 0.36 * recover;
        });
        for (const d of sides)
          for (let i = 0; i < 4; i++)
            plume(fins, i % 2 ? accent : base, -0.157, 0.051 + d * (0.051 + i * 0.019), 0.018,
              0.044, 0.213 - i * 0.01, 0.035, 0, 0, PI / 2 - d * (0.168 + i * 0.19));
        for (let i = 0; i < 4; i++) {
          for (let j = -2; j <= 2; j++) {
            const a = j * 0.463, r = 0.186 - 0.012 * i;
            plume(g, i % 2 ? accent : base, 0.025 + r * Math.sin(a), 0.499 - i * 0.071,
              r * Math.cos(a), 0.051, 0.061, 0.023, PI, a, 0);
          }
        }
      } else if (skirt) {
        const gown = joint(g, 0, 0, 0, (p, t, h) => {
          p.rotation.y = 0.023 * Math.sin(t * 1.7) - 0.251 * prepare + 0.277 * recover;
          p.scale.x = p.scale.z = 1 + 0.094 * h + 0.067 * recover;
        });
        const r = is(56, 81, 88) ? 0.462 : 0.331, folds = 8 + (id % 5);
        // Fluting becomes deeper and wider as the hem falls away from the waist.
        function dress(u, v, inset) {
          const a = TAU * u, wave = Math.cos(a * folds - v * 0.85),
            radius = 0.169 + (r - 0.169) * (1 - v) ** 1.48 + 0.026 * wave * (1 - v) + inset;
          return [Math.sin(a) * radius, 0.632 * v + 0.018 + 0.013 * wave * (1 - v), Math.cos(a) * radius];
        }
        bake(gown, surface(8 * folds, 18, (u, v) => dress(u, v, 0)), base);
        for (const offset of [0.042, 0.123])
          bake(gown, surface(8 * folds, 2, (u, v) => dress(u, offset + 0.022 * v, 0.006)), gold);
        for (let i = 0; i < folds; i++) {
          const [x, y, z] = dress((i + 0.033) / folds, 0.258, 0.004);
          gem(gown, accent, x, y, z, 0.046, 0.067, 0.013, 0, Math.atan2(x, z));
          const line = Array.from({ length: 13 }, (_, j) => {
            const v = 0.38 + j * 0.046;
            return [...dress((i + 0.85 * v / TAU) / folds, v, 0.001), (1 - v) * 0.017];
          });
          sweep(gown, accent, line, 6);
        }
      } else
        for (const d of sides) {
          const thigh = joint(g, d * 0.104, 0.527, d * 0.047, (p, t, h) => {
            p.rotation.x = -d * (0.152 + 0.412 * h - 0.213 * prepare) - 0.203 * h;
            p.rotation.z = d * (0.142 + 0.185 * h);
          });
          ball(thigh, dark, 0, -0.083, 0, 0.103, 0.161, 0.109);
          const boot = joint(thigh, 0, -0.19, 0, (p, t, h) => {
            p.rotation.x = 0.086 + 0.426 * prepare + 0.27 * h + (d > 0 ? 0.37 : 0.23) * recover;
            p.rotation.z = -d * (0.091 + 0.069 * h);
          });
          const hide = id === 1 ? 0x6c3820 : base;
          sweep(boot, hide, [
            [0, -0.021, 0, 0.108], [0, -0.107, -0.011, 0.104],
            [0, -0.217, 0, 0.084], [0, -0.256, 0.078, 0.081],
          ]);
          ball(boot, armor ? 0x8a9baa : hide, 0, -0.019, 0.018, 0.108, 0.107, 0.113);
          ring(boot, gold, 0, -0.036, 0, 0.109, 0.015, PI / 2);
          ball(boot, dark, 0, -0.295, 0.055, 0.113, 0.047, 0.148);
          ball(boot, hide, 0, -0.249, 0.073, 0.111, 0.067, 0.148);
          ring(boot, gold, 0, -0.196, 0, 0.09, 0.011, PI / 2);
          box(boot, gold, 0, -0.184, 0.09, 0.061, 0.043, 0.015);
        }
    }
    const bare = is(8, 11, 15, 93);
    bake(g, surface(40, 20, (u, v) => {
      const a = TAU * u, radius = 0.193 + 0.055 * v + 0.031 * Math.sin((v - 0.49) * TAU);
      return [Math.sin(a) * radius, 0.518 + 0.461 * v, Math.cos(a) * radius * 0.91];
    }), bare ? skin : base);
    cone(g, dark, 0, 0.58, 0, 0.202, 0.209, 0.089);
    for (const d of sides) {
      ring(g, gold, 0, 0.58 + d * 0.039, 0, 0.208, 0.008, PI / 2);
      if (!bare) {
        sweep(g, accent, [
          [d * 0.076, 0.601, 0.17, 0.009], [d * 0.061, 0.715, 0.189, 0.016],
          [d * 0.105, 0.818, 0.224, 0.024], [d * 0.201, 0.946, 0.183, 0.034],
        ]);
        for (let j = 0; j < 3; j++)
          ball(g, gold, d * 0.026, 0.674 + 0.064 * j, 0.177 + j * 0.032, 0.014, 0.014, 0.014);
      }
    }
    box(g, gold, 0, 0.58, 0.2, 0.118, 0.078, 0.026);
    gem(g, accent, 0, 0.58, 0.218, 0.044, 0.029, 0.013);
    cone(g, accent, 0, 0.974, 0, 0.28, 0.146, 0.101);
    ring(g, gold, 0, 0.924, 0, 0.278, 0.012, PI / 2);
    gem(g, gold, 0, 0.918, 0.268, 0.084, 0.113, 0.026);
    gem(g, glow, 0, 0.924, 0.298, 0.046, 0.062, 0.018);
    if (id === 45) {
      const vine = joint(g, -0.35, 0.11, -0.16, (p, t) => (p.rotation.z = 0.051 * Math.sin(t)));
      const pts = [];
      for (let i = 0; i < 18; i++) {
        let x = 0.103 * Math.cos(i * 0.54),
          y = i * 0.091,
          z = 0.106 * Math.sin(i * 0.54);
        pts.push([x, y, z, 0.043 - i * 0.0019]);
        if (i % 3 === 0) gem(vine, 0x8bcc3a, x - 0.096, y, z, 0.056, 0.162, 0.037, 0, 0, 0.97);
      }
      sweep(vine, 0x477538, pts);
    }
    if (is(8, 12, 54)) ring(g, id === 12 ? gold : ivory, 0, 0.94, 0, 0.258, 0.031, PI / 2);
    if (id === 20)
      for (let d of sides)
        for (let j = 0; j < 3; j++)
          gem(
            g,
            j % 2 ? glow : accent,
            d * (0.23 + j * 0.09),
            1.01,
            -0.19,
            0.052,
            0.277,
            0.066,
            0,
            0,
            -d * (0.12 + j * 0.24),
          );
    if (id === 38)
      sweep(g, ivory, [
        [0, 0.05, 0, 0.067],
        [-0.43, 0.21, 0.05, 0.052],
        [-0.41, 0.58, 0.1, 0.045],
        [-0.51, 0.93, 0.18, 0.039],
        [-0.45, 1.04, 0.26, 0.053],
      ]);
    if (id === 24) ball(g, 0x435932, 0, 0.73, -0.19, 0.348, 0.392, 0.181);
    if (!is(21, 30, 24, 93, 46, 76, 8, 11, 15, 47)) {
      const cape = joint(
        g,
        0,
        0.96,
        -0.19,
        (p, t, h) => (p.rotation.x = 0.34 + 0.061 * Math.sin(t * 2) + 0.43 * h + 0.37 * recover),
      );
      const cloth = (u, v, offset) => {
        const a = 2 * u - 1, edge = Math.abs(a),
          ripple = Math.cos(a * 3 * PI + v * 1.23);
        return [
          a * (0.271 + v * 0.264),
          -v * (0.953 - 0.121 * edge ** 3 + 0.021 * ripple),
          0.132 * a * a - 0.117 * v * v + (0.022 + v * 0.047) * ripple + offset,
        ];
      };
      bake(cape, surface(60, 24, (u, v) => cloth(u, v, 0), false), id === 40 ? base : accent);
      for (const d of sides) {
        const edge = Array.from({ length: 18 }, (_, i) => [...cloth((1 + d) / 2, i / 17, 0), 0.011]);
        sweep(cape, gold, edge, 8);
      }
      for (const v of [0.93, 0.98]) {
        const trim = Array.from({ length: 49 }, (_, i) => [...cloth(i / 48, v, -0.003), 0.008]);
        sweep(cape, gold, trim, 7);
      }
    }
    if (is(46, 47, 93, 67, 96)) wings(g, 0.88, -0.19, is(46, 47) ? 'fairy' : 'angel', 0.77);
    if (!is(63, 71))
      specialHead(
        joint(g, 0, 1.271, 0, (p, t, h) => {
          p.rotation.y = 0.13 * Math.sin(t * 1.4) + (sweepStrike ? 0.49 : 0.17) * (h - prepare);
          p.rotation.x = 0.06 * Math.cos(t * 2) - 0.093 * h + 0.12 * prepare;
        }),
      );
    for (let d of sides)
      for (let j = 0; j < (id === 98 ? 2 : 1); j++) {
        const arm = joint(g, d * 0.273, 0.894 - j * 0.152, 0, (p, t, h) => {
          const reach = d > 0 ? 1 : overhead || sweepStrike ? 0.24 : 0.92,
            swing = overhead && d > 0 ? 1.92 * prepare : 0.34 * prepare;
          p.rotation.x = -0.182 - 0.1 * Math.sin(t * 2 + d) - swing - reach * h * (0.87 + arc);
          p.rotation.y = d * ((sweepStrike ? 0.49 : 0.11) * prepare - (sweepStrike ? 0.95 : 0.23) * h);
          p.rotation.z = d * (0.28 + j * 0.64 + 0.073 * Math.sin(t * 2)
            + (sweepStrike || overhead ? 0.16 : 0.64) * h + 0.19 * recover);
        });
        ball(arm, armor ? 0x8a9baa : base, 0, -0.034, 0, 0.132, 0.132, 0.14);
        cone(arm, armor ? gold : accent, 0, -0.098, 0, 0.132, 0.126, 0.036);
        sweep(arm, base, [
          [0, -0.063, 0, 0.091],
          [0, -0.283, 0, 0.081],
          [0, -0.342, 0.179, 0.062],
        ]);
        ball(arm, gold, 0, -0.329, 0.142, 0.081, 0.081, 0.052);
        const hand = armor ? 0x8a9baa : skin;
        ball(arm, hand, 0, -0.34, 0.216, 0.082, 0.078, 0.086);
        ball(arm, hand, -d * 0.055, -0.304, 0.256, 0.036, 0.048, 0.038, -0.53);
        for (let finger = 0; finger < 4; finger++)
          ball(arm, hand, d * 0.018, -0.302 - finger * 0.029,
            0.278 - 0.005 * (finger - 1) ** 2, 0.057, 0.022, 0.031);
        ring(arm, gold, 0, -0.327, 0.164, 0.077, 0.009, 0.23);
        ring(arm, accent, 0, -0.31, 0.088, 0.084, 0.012, 0.23);
        if (d === 1 && !j) {
          const held = joint(arm, 0.022, -0.34, 0.262, (p, t, h) => {
            p.rotation.z = -0.62 + (sweepStrike ? 0.71 : 0.31) * h;
            p.rotation.x = h * (overhead ? 2.41 : sweepStrike ? 2.14 : 1.36) + 0.46 * prepare;
          });
          prop(held);
        }
        if (d === -1 && armor) {
          cone(arm, base, 0, -0.328, 0.315, 0.219, 0.219, 0.063, 10, PI / 2);
          ring(arm, gold, 0, -0.328, 0.347, 0.21, 0.017);
          gem(arm, accent, 0, -0.328, 0.37, 0.098, 0.169, 0.031);
        }
      }
  }
  function spider(g) {
    ball(g, base, 0, 0.45, -0.24, 0.36, 0.36, 0.424);
    ball(g, base, 0, 0.421, 0.23, 0.275, 0.25, 0.263);
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4;
      sweep(g, accent, [
        [0, 0.813, -0.24, 0.024],
        [0.212 * Math.sin(a), 0.747, -0.24 + 0.243 * Math.cos(a), 0.018],
        [0.362 * Math.sin(a), 0.45, -0.24 + 0.42 * Math.cos(a), 0.005],
      ]);
      ball(g, glow, 0.269 * Math.sin(a), 0.683, -0.24 + 0.324 * Math.cos(a), 0.044, 0.046, 0.044);
    }
    if (id === 76) person(joint(g, 0, -0.054, 0.191), true);
    else {
      eyes(g, 0.108, 0.465, 0.459, 1.12, true);
      for (let d of sides) {
        fang(g, ivory, d * 0.109, 0.366, 0.449, 0, -0.151, 0.059, 0.042);
        for (let i = 0; i < 2; i++) ball(g, glow, d * (0.067 + 0.071 * i), 0.56, 0.412, 0.028, 0.028, 0.029);
      }
    }
    for (let d of sides)
      for (let i = 0; i < 4; i++) {
        const leg = joint(
          g,
          0,
          0.431,
          0,
          (p, t, h) => (p.rotation.z = d * (0.056 * Math.sin(t * 4 + i * 2) + h * 0.23)),
        );
        let z = (i - 1.5) * 0.36;
        sweep(leg, base, [
          [0, 0, 0, 0.086],
          [d * 0.52, 0.22, z * 0.63, 0.059],
          [d * 0.811, -0.42, z, 0.009],
        ]);
        rock(leg, accent, d * 0.52, 0.22, z * 0.63, 0.067, 0.067, 0.067);
      }
  }
  function sea(g) {
    if (id === 28) {
      ball(g, base, 0, 0.71, 0, 0.43, 0.575, 0.42);
      eyes(g, 0.153, 0.578, 0.365, 1.5, true);
      for (let i = 0; i < 8; i++) {
        let a = (i * PI) / 4;
        const arm = joint(g, 0, 0.283, 0, (p, t, h) => {
          p.rotation.y = a + 0.09 * Math.sin(t * 2 + i);
          p.rotation.z = 0.08 * Math.cos(t * 2 + i) + (0.43 + (i % 3) * 0.22) * h - 0.19 * prepare;
        });
        sweep(arm, base, [
          [0, 0, 0, 0.183],
          [0.43, -0.16, 0, 0.122],
          [0.73, -0.08, 0, 0.084],
          [0.886, 0.19 + (i % 3) * 0.12, 0, 0.046],
          [0.76, 0.32 + (i % 3) * 0.12, 0, 0.005],
        ]);
        for (let j = 0; j < 3; j++)
          ball(arm, accent, 0.45 + j * 0.11, -0.075 + 0.023 * j, 0, 0.048, 0.041, 0.049);
      }
    } else if (id === 36) {
      ball(g, base, 0, 0.444, 0, 0.46, 0.411, 0.89);
      ball(g, accent, 0, 0.288, 0.127, 0.411, 0.23, 0.755);
      eyes(g, 0.23, 0.458, 0.722, 1.18, true);
      for (const d of sides) {
        plume(g, base, d * 0.468, 0.303, 0.17, 0.193, 0.39, 0.096, 0, 0, -d * 1.87);
        plume(g, base, d * 0.21, 0.575, -0.84, 0.181, 0.351, 0.102, 0, 0, -d * 1.15);
      }
      // A miniature wooded island, with a fringe of foam where it meets the sea.
      ball(g, 0x52784b, 0, 0.796, 0, 0.293, 0.124, 0.364);
      for (let i = 0; i < 11; i++) {
        const a = i * TAU / 11;
        rock(g, 0x77887b, 0.265 * Math.cos(a), 0.784, 0.326 * Math.sin(a), 0.053, 0.067, 0.088);
      }
      for (let i = -1; i <= 1; i++) {
        const k = i === 0 ? 1 : 0.7;
        cone(g, 0x714234, i * 0.14, 0.914, -0.076 * i, 0.032, 0.026, 0.19);
        for (let j = 0; j < 3; j++) {
          const r = (0.157 - j * 0.028) * k;
          cone(g, [0x154535, 0x297551, 0x56ad51][j], i * 0.14, 0.923 + j * 0.119 * k,
            -0.076 * i, r, 0.003, 0.272 * k);
        }
      }
      for (let j = -3; j <= 3; j++) {
        const x = j * 0.081;
        sweep(g, 0x277d9a, [
          [x * 0.5, 0.064, 0.069, 0.012], [x, 0.089 + x * x, 0.621 - x * x, 0.015],
          [x, 0.261, 0.886 - 2 * x * x, 0.006],
        ]);
      }
    } else {
      let pts = [];
      for (let i = 0; i < 32; i++) {
        let a = i * 0.28,
          r = 0.68 - i * 0.016;
        pts.push([r * Math.cos(a), 0.145 + i * 0.011, r * Math.sin(a), 0.036 + i * 0.0055]);
      }
      pts.push([0, 0.76, -0.19, 0.177], [0.118, 1.067, 0.031, 0.149], [0, 1.192, 0.209, 0.141]);
      sweep(g, base, pts, 24);
      // Staggered dorsal scales follow the shrinking outer diameter of the coil.
      for (let i = 3; i < 32; i++) {
        const [x, y, z, r] = pts[i], a = i * 0.28;
        plume(g, i % 3 ? accent : base, x + r * 0.63 * Math.cos(a), y + 0.62 * r,
          z + r * 0.63 * Math.sin(a), r * 0.403, r * 0.779, r * 0.291, 0, PI / 2 - a, -0.783);
      }

      const head = joint(g, 0, 1.19, 0.21, (p, t, h) => {
        p.rotation.y = 0.19 * Math.sin(t * 2) + 0.42 * (prepare - recover);
        p.rotation.x = 0.09 * Math.cos(t * 2) + 0.37 * h;
      });
      animalHead(head, 'serpent');
      if (id === 58) crown(head, 0.263, 0.175);
      if (id === 23)
        for (let d of sides)
          for (let j = 0; j < 3; j++)
            gem(
              head,
              accent,
              d * (0.33 + 0.037 * j),
              0.08 + j * 0.077,
              -0.1,
              0.064,
              0.325,
              0.061,
              -0.54,
              0,
              -d * (1.26 - 0.23 * j),
            );
      if (id === 32) {
        ring(head, gold, 0, -0.292, 0, 0.232, 0.03, PI / 2);
        for (let j = 0; j < 5; j++)
          gem(g, gold, 0, 0.67 + j * 0.077, -0.33 + j * 0.037, 0.062, 0.164, 0.047, -0.59);
      }
      for (let j = 0; j < 5; j++)
        gem(g, accent, 0.042, 0.628 + j * 0.097, 0.018 + j * 0.058, 0.095, 0.049, 0.026);
    }
  }
  if (is(2, 19, 65, 87)) bird(body);
  else if (is(7, 9, 13, 14, 26, 34, 39, 44, 48, 53, 60, 69, 77, 83, 91, 94)) beast(body, s);
  else if (is(10, 76)) spider(body);
  else if (is(23, 28, 32, 36, 58)) sea(body);
  else if (is(63, 73)) {
    beast(body, 'horse');
    person(joint(body, 0, 0.19, -0.2), true);
  } else person(body);
  for (const [g, batches] of parts)
    batches.forEach(({ v, c, n, idx }, i) => {
      if (!v.length) return;
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
      geo.setIndex(idx);
      const mesh = new T.Mesh(geo, materials[i]);
      mesh.castShadow = true;
      g.add(mesh);
    });
  parts.clear();
  // Normalize around the stance so strike animation always pivots at the feet.
  for (const f of anims) f(0, 0);
  const bounds = new T.Box3().setFromObject(body),
    size = bounds.getSize(V()),
    k = Math.min(1.6 / size.y, 2.08 / size.x, 2.08 / size.z);
  const mount = joint(root, 0, -bounds.min.y * k, 0);
  mount.scale.setScalar(k);
  mount.add(body);
  root.name = name;
  root.userData.animate = (time, progress = 0) => {
    const t = time + id * 0.59,
      step = (a, b) => T.MathUtils.smoothstep(progress, a, b),
      h = step(0.2, 0.48) * (1 - step(0.52, 0.94));
    prepare = step(0, 0.19) * (1 - step(0.19, 0.45));
    recover = step(0.51, 0.71) * (1 - step(0.71, 1));
    spin = whirl && progress < 0.59 ? TAU * step(0.08, 0.59) : 0;
    for (const f of anims) f(t, h);
  };
  root.userData.animate(0);
  return root;
}
