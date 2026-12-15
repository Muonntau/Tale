// Original score and effects, synthesized locally. No network or audio files.
let enabled = true;
try {
  enabled = localStorage.getItem("tale.audio") !== "off";
} catch {}
let ctx,
  master,
  echo,
  noise,
  timer,
  bar = 0;
export const audioEnabled = () => enabled;

function init() {
  if (!enabled || !window.AudioContext) return false;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.6;
    const limiter = ctx.createDynamicsCompressor();
    master.connect(limiter).connect(ctx.destination);
    echo = ctx.createDelay(1);
    echo.delayTime.value = 0.34;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.29;
    const damping = ctx.createBiquadFilter();
    damping.frequency.value = 1800;
    echo.connect(damping).connect(feedback);
    feedback.connect(echo);
    feedback.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) ctx.suspend().catch(() => {});
      else if (enabled) ctx.resume().catch(() => {});
    });
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  if (!timer) {
    score();
    timer = setInterval(score, 8000);
  }
  return true;
}
export function toggleAudio() {
  enabled = !enabled;
  try {
    localStorage.setItem("tale.audio", enabled ? "on" : "off");
  } catch {}
  if (enabled) init();
  if (master)
    master.gain.setTargetAtTime(enabled ? 0.6 : 0, ctx.currentTime, 0.018);
  if (!enabled) {
    clearInterval(timer);
    timer = null;
    setTimeout(() => {
      if (!enabled && ctx) ctx.suspend().catch(() => {});
    }, 150);
  }
  return enabled;
}
for (const event of ["pointerdown", "keydown"])
  window.addEventListener(event, init, { once: true });

function envelope(time, duration, volume, attack, wet) {
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, time);
  amp.gain.linearRampToValueAtTime(volume, time + attack);
  amp.gain.exponentialRampToValueAtTime(0.00001, time + duration);
  amp.connect(master);
  if (wet) amp.connect(echo);
  return amp;
}
function tone(
  hz,
  offset,
  duration,
  volume,
  type = "sine",
  end = hz,
  attack = 0.008,
  wet = true,
) {
  const t = ctx.currentTime + offset;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + duration);
  osc.connect(envelope(t, duration, volume, attack, wet));
  osc.start(t);
  osc.stop(t + duration);
}
function rush(offset, duration, volume, from, to, attack = 0.004) {
  const t = ctx.currentTime + offset;
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + duration);
  source.connect(filter).connect(envelope(t, duration, volume, attack, false));
  source.start(t);
  source.stop(t + duration);
}
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
function harp(note, delay, volume) {
  const f = hz(note);
  tone(f, delay, 2.4, volume, "triangle");
  tone(f * 2.005, delay, 1.2, volume * 0.25);
  tone(f * 3.01, delay, 0.23, volume * 0.15);
}
const chords = [
  [38, 45, 53, 64],
  [34, 41, 53, 62],
  [41, 48, 57, 60],
  [36, 43, 52, 62],
  [38, 45, 53, 60],
  [34, 41, 50, 57],
  [36, 43, 55, 64],
  [33, 40, 55, 62],
];
function score() {
  if (!enabled || document.hidden) return;
  const chord = chords[bar % chords.length];
  chord.forEach((n, i) => {
    const f = hz(n);
    tone(f, 0, 14, 0.043, "sine", f, 2.6);
    tone(f * 1.004, 0, 12, 0.014, "triangle", f * 0.999, 3);
    if (i > 0 && (bar + i) % 3) harp(n + 12, 1.5 * i, 0.021);
  });
  bar++;
}
export function sound(name, realm) {
  if (!init()) return;
  switch (name) {
    case "cast": {
      // Each realm resolves a different arpeggio on the spell's impact.
      const melody = {
        Ember: [50, 57, 62, 65, 69],
        Tide: [81, 76, 74, 69, 64],
        Thorn: [62, 69, 65, 74, 77],
        Dusk: [57, 60, 64, 63, 50],
        Dawn: [62, 66, 69, 76, 81],
      }[realm];
      rush(0, 0.55, 0.25, 480, 4400, 0.16);
      melody.forEach((note, i) => harp(note, i * 0.11, 0.12));
      rush(0.8, 0.64, 0.38, 3200, 180, 0.32);
      tone(hz(melody[0] - 12), 1.16, 0.8, 0.2, "sine", 55, 0.065);
      break;
    }
    case "hit":
      rush(0, 0.14, 0.52, 950, 3900, 0.045);
      rush(0.065, 0.49, 0.9, 3200, 120);
      tone(172, 0.065, 0.44, 0.52, "sine", 36, 0.004, false);
      tone(638 + Math.random() * 80, 0.069, 0.26, 0.08, "triangle", 340);
      break;
    case "play":
      rush(0, 0.65, 0.38, 320, 4600, 0.19);
      tone(62, 0, 0.8, 0.28, "sine", 125, 0.08);
      [62, 69, 76, 81].forEach((n, i) => harp(n, i * 0.055, 0.115));
      break;
    case "turn":
      harp(69, 0, 0.12);
      harp(74, 0.16, 0.11);
      break;
    case "win":
    case "loss": {
      const won = name === "win";
      const notes = won ? [50, 57, 62, 66, 69, 74] : [62, 60, 57, 53, 52, 50];
      notes.forEach((n, i) => harp(n, i * 0.19, 0.19));
      for (const n of [38, 45, won ? 54 : 53, 62])
        tone(hz(n), 0.95, 5, 0.12, "triangle", hz(n), 0.22);
      break;
    }
    case "click":
      rush(0, 0.065, 0.17, 3300, 800);
      tone(660, 0, 0.12, 0.068, "sine", 510, 0.002, false);
      break;
  }
}
