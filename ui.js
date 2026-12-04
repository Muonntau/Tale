import { descriptions } from "./engine.js";
export { sound } from "./audio.js";
const paths = {
  Play: "M4 3l4 1 12 14-2 2L4 7z M14 20l6-6 M20 3l-4 1-4 5m-3 4-5 5 2 2 5-5 M4 14l6 6",
  Collection: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  Decks: "M9 3h12v16H9z M6 6L2 7l3 14 10-1 M15 8l2 3-2 3-2-3z",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3v.1",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  on: "M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8m3-11q7 7 0 14",
  off: "M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6",
  next: "M9 5l7 7-7 7",
  prev: "M15 5l-7 7 7 7",
  close: "M5 5l14 14M19 5L5 19",
  attack: "M4 20L19 5l1-2-4 1L5 16m-2-4 9 9",
  health: "M12 21C-8 8 6-1 12 7c6-8 20 1 0 14Z",
  star: "M12 1l2.6 7.9L22 12l-7.4 2.8L12 23l-2.7-8.2L2 12l7.3-3.1z",
};
export const icon = (n) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[n]}"/></svg>`;
export function cardHTML(c) {
  return `<span class="card ${c.realm}"><img loading="lazy" src="./art/${c.id}.webp" alt=""><i class="cost">${c.cost}</i><span class="plate"><strong style="font-size:${c.name.length > 17 ? 12 : 15}px">${c.name}</strong><small>${c.skill}</small></span><b class="atk">${icon("attack")}${c.atk}</b><b class="life">${c.hp}${icon("health")}</b></span>`;
}
export function modal(html) {
  const d = document.querySelector("#panel");
  if (d.open) d.close();
  d.innerHTML =
    '<button class="dismiss" aria-label="Close">' +
    icon("close") +
    "</button>" +
    html;
  d.querySelector(".dismiss").onclick = () => d.close();
  d.onclick = (e) => {
    if (e.target === d && !d.firstElementChild.contains(e.target)) {
      let r = d.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        d.close();
    }
  };
  d.showModal();
  d.scrollTop = 0;
  return d;
}
export function inspect(c) {
  const d = modal(
    `<div class="detail"><div class="portrait"><img src="./art/${c.id}.webp" alt="${c.name}"></div><div><div class="eyebrow">№ ${String(c.id + 1).padStart(3, "0")} · ${c.realm} · ${c.rarity}</div><h2>${c.name}</h2><em>${c.origin}</em><p>${c.lore}</p><h3>${c.cost} Cost · ${c.atk} Attack · ${c.hp} Health</h3><p><b>${c.skill}</b> — ${descriptions[c.skill]}</p><p>In 3D, drag to rotate or tap to strike.</p><button class="gold" id="figure">View 3D model</button> <a href="./art/${c.id}.webp" target="_blank">Full art ↗</a></div></div>`,
  );
  let b = d.querySelector("#figure"),
    box = d.querySelector(".portrait"),
    stop;
  d.addEventListener("close", () => stop?.(), { once: true });
  b.onclick = async () => {
    if (stop) {
      stop();
      stop = null;
      box.innerHTML = `<img src="./art/${c.id}.webp" alt="">`;
      b.textContent = "View 3D model";
      return;
    }
    b.disabled = true;
    try {
      const [T, { model }] = await Promise.all([
        import("./three.js"),
        import("./models.js"),
      ]);
      if (!b.isConnected || !d.open) return;
      let r = new T.WebGLRenderer({ alpha: true, antialias: true }),
        s = new T.Scene(),
        m = model(c),
        camera = new T.PerspectiveCamera(35, 1, 0.01, 50);
      s.add(m, new T.HemisphereLight(0xfff4df, 0xc3acba, 1.7));
      for (let [x, y, z, col] of [
        [3, 4, 3, 0xffe2ae],
        [-2, 2, -3, 0x88ccff],
      ]) {
        let l = new T.DirectionalLight(col, 2);
        l.position.set(x, y, z);
        s.add(l);
      }
      box.replaceChildren(r.domElement);
      let angle = 0,
        drag = false,
        hit = -1000;
      let ro = new ResizeObserver(() => {
        camera.aspect = box.clientWidth / box.clientHeight;
        camera.updateProjectionMatrix();
        camera.position.set(0, 1.1, Math.max(3.6, 3 / camera.aspect));
        camera.lookAt(0, 0.8, 0);
        r.setSize(box.clientWidth * 1.6, box.clientHeight * 1.6, false);
      });
      ro.observe(box);
      r.domElement.onpointerdown = (e) => {
        drag = true;
        r.domElement.setPointerCapture(e.pointerId);
        hit = performance.now();
      };
      r.domElement.onpointermove = (e) => {
        if (drag) angle += e.movementX * 0.016;
      };
      r.domElement.onlostpointercapture = () => (drag = false);
      r.setAnimationLoop((t) => {
        m.rotation.y = angle + Math.sin(t * 0.0008) * 0.22;
        m.userData.animate?.(
          t / 1000,
          Math.min(1, Math.max(0, (t - hit) / 720)),
        );
        r.render(s, camera);
      });
      stop = () => {
        ro.disconnect();
        r.setAnimationLoop(null);
        r.dispose();
        r.forceContextLoss();
      };
      b.textContent = "Show illustration";
      r.domElement.title = "Drag to rotate · Tap to strike";
    } catch {
      b.textContent = "3D unavailable on this device";
    } finally {
      b.disabled = false;
    }
  };
}
