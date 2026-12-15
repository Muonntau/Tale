import { cards } from "./cards.js";
import { events } from "./events.js";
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
  if (c.skill === "Event")
    return `<span class="card event ${c.realm}">
      <img loading="lazy" src="./art/${c.id}.webp" alt="">
      <i class="cost">${c.cost}</i>
      <span class="event-tag">${icon("star")} Event</span>
      <span class="plate"><strong>${c.name}</strong><small>${c.text}</small></span>
    </span>`;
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
  const isEvent = c.skill === "Event",
    entity = isEvent ? cards[c.source] : c,
    related = isEvent ? [entity] : events.filter((e) => e.source === c.id),
    illustration = `<img src="./art/${c.id}.webp" alt="${c.name}">`,
    preview = isEvent ? "Cast in 3D" : "View 3D model";
  const d = modal(
    `<div class="detail">
      <div class="preview">
        <div class="portrait">${illustration}</div>
        <button class="gold" id="figure">${preview}</button>
        <a href="./art/${c.id}.webp" target="_blank">Full art ↗</a>
        <p class="tip" hidden>Drag to rotate. Tap the model to ${isEvent ? "cast again" : "strike"}.</p>
      </div>
      <div>
        <div class="eyebrow">№ ${String(c.id + 1).padStart(3, "0")} · ${c.realm} · ${c.rarity}</div>
        <h2>${c.name}</h2><em>${c.origin}</em><p>${c.lore}</p>
        ${isEvent
          ? `<h3>${c.cost} Mana · Event</h3><p>${c.text}</p>
            ${c.cost > 1 ? `<p>Costs 1 less mana while ${entity.name} is on your board.</p>` : ""}`
          : `<h3>${c.cost} Mana · ${c.atk} Attack · ${c.hp} Health</h3>
            <p><b>${c.skill}</b> — ${descriptions[c.skill]}</p>`}
        <div class="related">
          ${related.map((card) => `<button data-id="${card.id}"><img src="./art/${card.id}.webp" alt="">
            <span><small>${isEvent ? "Entity" : "Event"}</small>${card.name}</span>${icon("next")}</button>`).join("")}
        </div>
      </div>
    </div>`,
  );
  const b = d.querySelector("#figure"),
    box = d.querySelector(".portrait"),
    tip = d.querySelector(".tip");
  let stop;
  b.onclick = async () => {
    if (stop) {
      stop();
      box.innerHTML = illustration;
      b.textContent = preview;
      tip.hidden = true;
      return;
    }
    b.disabled = true;
    try {
      const [T, { model }, { magic }] = await Promise.all([
        import("./three.js"),
        import("./models.js"),
        import("./effects.js"),
      ]);
      if (!b.isConnected || !d.open) return;
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches,
        s = new T.Scene(),
        m = model(entity),
        camera = new T.PerspectiveCamera(35, 1, 0.01, 50),
        r = new T.WebGLRenderer({ alpha: true, antialias: true });
      s.add(m, new T.HemisphereLight(0xfff4df, 0xc3acba, 1.7));
      for (let [x, y, z, col] of [
        [3, 4, 3, 0xffe2ae],
        [-2, 2, -3, 0x88ccff],
      ]) {
        let l = new T.DirectionalLight(col, 2);
        l.position.set(x, y, z);
        s.add(l);
      }
      let angle = 0,
        dragStart,
        progress = 1,
        lastFrame = 0,
        fx;
      r.setPixelRatio(Math.min(devicePixelRatio, 1.7));
      const ro = new ResizeObserver(() => {
        camera.aspect = box.clientWidth / box.clientHeight;
        camera.updateProjectionMatrix();
        camera.position.set(0, 1.1, Math.max(3.6, 3 / camera.aspect));
        camera.lookAt(0, 0.8, 0);
        r.setSize(box.clientWidth, box.clientHeight, false);
      });
      stop = () => {
        d.removeEventListener("close", stop);
        ro.disconnect();
        r.setAnimationLoop(null);
        fx?.(1);
        r.dispose();
        r.forceContextLoss();
        stop = undefined;
      };
      d.addEventListener("close", stop, { once: true });
      box.replaceChildren(r.domElement);
      ro.observe(box);
      function strike() {
        fx?.(1);
        fx = magic(
          s,
          c,
          new T.Vector3(0, 0.85, 0),
          new T.Vector3(0.15, 0.8, 0.75),
          0.65,
        );
        progress = 0;
      }
      const canvas = r.domElement;
      canvas.title = isEvent ? "Cast event" : "Strike";
      canvas.setAttribute("role", "button");
      canvas.tabIndex = 0;
      canvas.onkeydown = (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (!e.repeat) strike();
        }
      };
      canvas.onpointerdown = (e) => {
        dragStart = e.clientX;
        canvas.setPointerCapture(e.pointerId);
      };
      canvas.onpointermove = (e) => {
        if (canvas.hasPointerCapture(e.pointerId)) angle += e.movementX * 0.016;
      };
      canvas.onpointerup = (e) => {
        if (Math.abs(e.clientX - dragStart) < 5) strike();
      };
      r.setAnimationLoop((t) => {
        // Keep the impact visible even if first-frame shader compilation stalls.
        progress = Math.min(1, progress + Math.min(t - lastFrame, 85) / 1100);
        lastFrame = t;
        const pose = reduced && progress < 1 ? 0.5 : progress;
        m.rotation.y = angle + (reduced ? 0 : Math.sin(t * 0.0008) * 0.22);
        m.userData.animate?.(reduced ? 0 : t / 1000, pose);
        fx?.(pose);
        if (progress === 1) fx = undefined;
        r.render(s, camera);
      });
      b.textContent = "Show illustration";
      tip.hidden = false;
      d.scrollTop = 0;
      if (isEvent) strike();
    } catch {
      stop?.();
      box.innerHTML = illustration;
      b.textContent = "3D unavailable on this device";
    } finally {
      b.disabled = false;
    }
  };
}
