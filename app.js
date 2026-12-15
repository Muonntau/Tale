import { cards as entities } from "./cards.js";
import { events } from "./events.js";
import { allCards as cards, preset } from "./catalogue.js";
import { rules, descriptions } from "./engine.js";
import { sound, icon, modal, inspect, cardHTML } from "./ui.js";
import { toggleAudio, audioEnabled } from "./audio.js";
const $ = (s) => document.querySelector(s),
  main = $("#main"),
  realms = ["Ember", "Tide", "Thorn", "Dusk", "Dawn"];
const validDeck = (ids) =>
  Array.isArray(ids) &&
  ids.length === 20 &&
  new Set(ids).size === 20 &&
  ids.every((i) => Number.isInteger(i) && cards[i]?.id === i);
function eventCount(deck) {
  const count = deck.filter((id) => cards[id].skill === "Event").length;
  return count + (count === 1 ? " event" : " events");
}
const initial = {
  deck: preset("Thorn"),
  wins: 0,
  losses: 0,
  chapter: 0,
  level: "normal",
  enemy: "Random",
  mode: "Duel",
};
let save = { ...initial };
try {
  Object.assign(save, JSON.parse(localStorage.tale1 || "{}"));
} catch {}
if (!validDeck(save.deck)) save.deck = initial.deck;
const persist = () => {
  try {
    localStorage.tale1 = JSON.stringify(save);
  } catch {}
};
const featured = [
  ...new Set([40, 160, 20, 102, 80, 140, 60, 120, 2, 180, ...cards.map((c) => c.id)]),
];
const types = ["All cards", "Entities", "Events"];
const effects = [...new Set(events.map((c) => c.effect))].sort();
let page = "Play",
  offset = 0,
  type = "All cards",
  filter = "",
  query = "",
  skill = "",
  sort = "Edition",
  draft = [...save.deck];
const btn = (act, label, ico) =>
  `<button data-act="${act}" title="${label}" aria-label="${label}">${icon(ico)}</button>`;
function tools() {
  $("#tools").innerHTML =
    btn(
      "sound",
      audioEnabled() ? "Mute sound" : "Enable sound",
      audioEnabled() ? "on" : "off",
    ) +
    btn("help", "How to play", "help") +
    (document.fullscreenEnabled
      ? btn("full", "Toggle fullscreen", "full")
      : "");
}
const tile = (i) =>
  `<button class="tile" data-id="${i}" aria-label="Inspect ${cards[i].name}">${cardHTML(cards[i])}</button>`;
function row() {
  $("#rail").innerHTML = Array.from({ length: 5 }, (_, i) =>
    tile(featured[(offset + i) % featured.length]),
  ).join("");
}
function render() {
  $("nav").innerHTML = ["Play", "Collection", "Decks"]
    .map(
      (p) =>
        `<button data-page="${p}" class="${p === page ? "active" : ""}">${icon(p)}${p}</button>`,
    )
    .join("");
  if (page === "Play") {
    main.innerHTML = `<section class="hero"><div class="embers" aria-hidden="true">${Array.from({ length: 42 }, () => `<i style="left:${Math.random() * 100}%;animation-delay:-${Math.random() * 14}s;animation-duration:${6 + Math.random() * 8}s"></i>`).join("")}</div><div class="intro"><div class="orn">✦</div><h1>Tale</h1><div class="subtitle">Nanogramic Trading Card Game</div><button class="gold fight" data-act="battle">${icon("Play")} Battle</button><div class="learn"><button data-act="help">${icon("Collection")} How to play</button><button data-page="Collection" data-type="Events">${icon("star")} Explore events</button></div></div></section><section class="showcase"><div class="sectionTitle"><h2>Featured Cards</h2><span></span><button data-page="Collection">View collection ${icon("next")}</button></div><div class="carousel">${btn("prev", "Previous cards", "prev")}<div id="rail"></div>${btn("next", "Next cards", "next")}</div></section>`;
    row();
    return;
  }
  const editing = page === "Decks";
  main.innerHTML = `<section class="catalog">
    <div class="eyebrow">${entities.length} entities · ${events.length} events</div>
    <h2>${editing ? "Deck Builder" : "Card Collection"}</h2>
    <p>${editing ? "Choose 20 different cards. Load a preset to start with a realm deck." : "Select a card to read its story, preview it in 3D and discover related cards."}</p>
    <div class="types" role="group" aria-label="Card type">
      ${types.map((t) => `<button data-kind="${t}" aria-pressed="${type === t}">${t}</button>`).join("")}
      <span id="count" aria-live="polite"></span>
    </div>
    <div class="filters">
      <input type="search" aria-label="Search cards" placeholder="Search name, origin or effect">
      <select aria-label="Realm" id="realm">${options(["All realms", ...realms], filter)}</select>
      <select aria-label="Ability" id="skill"></select>
      <select aria-label="Sort" id="sort">${options(["Edition", "Name", "Mana", "Attack", "Health", "Rarity"], sort)}</select>
    </div>
    ${editing ? '<div id="deckbar"></div>' : ""}
    <div id="grid"></div>
  </section>`;
  function abilities() {
    $("#skill").innerHTML =
      '<option value="">All abilities</option>' +
      (type === "Events" ? "" : `<optgroup label="Entities">${options(Object.keys(descriptions), skill)}</optgroup>`) +
      (type === "Entities" ? "" : `<optgroup label="Events">${options(effects, skill)}</optgroup>`);
  }
  abilities();
  const tabs = main.querySelectorAll("[data-kind]");
  for (const b of tabs)
    b.onclick = () => {
      type = b.dataset.kind;
      for (const tab of tabs)
        tab.setAttribute("aria-pressed", tab === b);
      skill = "";
      abilities();
      grid();
    };
  $("input").value = query;
  $("input").oninput = (e) => {
    query = e.target.value;
    grid();
  };
  $("#realm").onchange = (e) => {
    filter = e.target.selectedIndex ? e.target.value : "";
    grid();
  };
  $("#skill").onchange = (e) => {
    skill = e.target.value;
    grid();
  };
  $("#sort").onchange = (e) => {
    sort = e.target.value;
    grid();
  };
  grid();
}
function options(list, v) {
  return list
    .map((x) => `<option value="${x}" ${x === v ? "selected" : ""}>${x[0].toUpperCase() + x.slice(1)}</option>`)
    .join("");
}
let only = false;
function grid() {
  const edit = page === "Decks";
  if (edit) {
    $("#deckbar").innerHTML = `
      <span class="composition" aria-live="polite"><b>${draft.length} / 20</b><small>${eventCount(draft)}</small></span>
      <button data-act="only" aria-pressed="${only}">${only ? "Show all" : "In deck only"}</button>
      <select aria-label="Load preset" id="preset">
        <option value="">Load preset</option>
        <optgroup label="With events">${options(realms)}</optgroup>
        <optgroup label="Entities only">${options(realms.map((r) => r + " Classic"))}</optgroup>
      </select>
      <button data-act="clear">Clear</button><button data-act="reset">Undo edits</button>
      <button data-act="share" ${draft.length !== 20 ? "disabled" : ""}>Share deck</button>
      <button class="gold" data-act="save" ${draft.length !== 20 ? "disabled" : ""}>Save deck</button>`;
    $("#preset").onchange = (e) => {
      if (!e.target.value) return;
      const [realm, classic] = e.target.value.split(" ");
      draft = classic
        ? entities.filter((c) => c.realm === realm).map((c) => c.id)
        : preset(realm);
      grid();
    };
  }
  const term = query.trim().toLowerCase();
  const list = cards.filter(
    (c) =>
      (!edit || !only || draft.includes(c.id)) &&
      (!filter || c.realm === filter) &&
      (type === "All cards" || type === (c.skill === "Event" ? "Events" : "Entities")) &&
      (!skill || (c.effect || c.skill) === skill) &&
      [
        c.name,
        c.origin,
        c.skill,
        c.text || descriptions[c.skill],
        c.effect,
        entities[c.source]?.name,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
  );
  const rank = ["Legendary", "Epic", "Rare", "Common"],
    key = { Mana: "cost", Attack: "atk", Health: "hp" }[sort];
  list.sort((a, b) =>
    key
      ? (a[key] ?? Number.MAX_SAFE_INTEGER) - (b[key] ?? Number.MAX_SAFE_INTEGER)
      : sort === "Name"
        ? a.name.localeCompare(b.name)
        : sort === "Rarity"
          ? rank.indexOf(a.rarity) - rank.indexOf(b.rarity)
          : a.id - b.id,
  );
  $("#count").textContent = list.length + (list.length === 1 ? " card" : " cards");
  $("#grid").innerHTML =
    list
      .map(
        (c) =>
          `<div>${tile(c.id)}${edit ? `<button class="add ${draft.includes(c.id) ? "chosen" : ""}" data-toggle="${c.id}" ${!draft.includes(c.id) && draft.length >= 20 ? "disabled" : ""}>${draft.includes(c.id) ? "✓ In deck · Remove" : "+ Add to deck"}</button>` : ""}</div>`,
      )
      .join("") || "<p>No matching cards.</p>";
}
const chapters = [
  [
    "Thorn",
    "The Briar Gate",
    "Red has left the path. Follow the lanterns into a forest where every shadow has teeth.",
  ],
  [
    "Tide",
    "The Frozen Court",
    "The last lantern goes out on a lake of glass. Beneath the ice, a queen opens her eyes.",
  ],
  [
    "Ember",
    "The Burning Mountain",
    "Beyond the thaw, a laughing king stands between you and the summit.",
  ],
  [
    "Dusk",
    "The Wolf at Midnight",
    "The sky goes dark. A single broken chain lies across the road.",
  ],
  [
    "Dawn",
    "The Last Page",
    "Merlin holds the final page open. Defeat the guardians of Dawn to write the ending.",
  ],
];
let stage = 0;
function setup() {
  const story = save.mode === "Chronicle",
    ch = chapters[stage],
    activeRealm = realms.find((r) => save.deck.every((i) => cards[i].realm === r));
  const d = modal(
    `<div class="setup"><div class="eyebrow">Single player · ${save.wins} wins · ${save.losses} losses</div><h2>Choose your battle</h2><div class="modes">${["Duel", "Chronicle"].map((m) => `<button data-mode="${m}" class="${save.mode === m ? "chosen" : ""}">${m}</button>`).join("")}</div>${story ? `<label>${save.chapter === 5 ? "Chronicle complete · Replay a chapter" : "Chapter"}<select id="stage">${chapters.map((x, i) => `<option value="${i}" ${i === stage ? "selected" : ""} ${i > save.chapter ? "disabled" : ""}>${i + 1}. ${x[1]} ${i < save.chapter ? "✓" : ""}</option>`).join("")}</select></label><p>${ch[2]}</p>` : `<label>Opponent realm<select id="enemy">${options(["Random", ...realms], save.enemy)}</select></label><label>Difficulty<select id="level">${options(["easy", "normal", "hard"], save.level)}</select></label>`}<p>Active deck · ${activeRealm || "Mixed realms"} · ${eventCount(save.deck)}</p><button class="gold fight" data-act="start">${icon("Play")} Start battle</button></div>`,
  );
  if (story)
    $("#stage").onchange = (e) => {
      stage = +e.target.value;
      setup();
    };
  else
    for (let k of ["enemy", "level"])
      d.querySelector("#" + k).onchange = (e) => {
        save[k] = e.target.value;
        persist();
      };
}
async function play() {
  const story = save.mode === "Chronicle",
    realm = story
      ? chapters[stage][0]
      : save.enemy === "Random"
        ? realms[Math.floor(Math.random() * 5)]
        : save.enemy;
  $("#panel").close();
  $("#shell").hidden = true;
  try {
    const { startBattle } = await import("./battle.js");
    await startBattle(
      $("#match"),
      [...save.deck],
      preset(realm),
      story ? ["easy", "normal", "normal", "hard", "hard"][stage] : save.level,
      (result) => {
        $("#shell").hidden = false;
        tools();
        if (result === "win") {
          save.wins++;
          if (story) save.chapter = Math.max(save.chapter, stage + 1);
        } else if (result === "loss") save.losses++;
        persist();
        if (story && result === "win") {
          const end = stage === 4;
          stage = Math.min(4, stage + 1);
          modal(
            `<h2>${end ? "The tale is yours" : "Chapter complete"}</h2><p>${end ? "The five realms fall silent. On the last page, a new constellation appears in your handwriting." : chapters[stage][1] + " awaits."}</p><button class="gold" data-act="battle">Return to Chronicle</button>`,
          );
        }
      },
    );
  } catch (e) {
    console.error(e);
    $("#match").replaceChildren();
    $("#shell").hidden = false;
    modal(
      "<h2>Battle unavailable</h2><p>Reload the game in a browser with hardware acceleration enabled.</p>",
    );
  }
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b || b.closest("#match")) return;
  const { act, page: p, id, toggle, mode } = b.dataset;
  if (act !== "sound") sound("click");
  if (p) {
    page = p;
    type = b.dataset.type || "All cards";
    filter = skill = query = "";
    only = false;
    render();
    scrollTo(0, 0);
  }
  if (id !== undefined) inspect(cards[+id]);
  if (toggle !== undefined) {
    let i = +toggle;
    draft = draft.includes(i) ? draft.filter((x) => x !== i) : [...draft, i];
    grid();
    $(`[data-toggle="${i}"]`)?.focus({ preventScroll: true });
  }
  if (mode) {
    save.mode = mode;
    persist();
    setup();
  }
  switch (act) {
    case "help":
      modal(
        '<div class="guide"><div class="eyebrow">Tale · Rulebook</div><h2>How to play</h2><p>Choose Battle for a quick duel or a five-chapter Chronicle. All cards are available immediately. Try Thorn or build your own deck.</p><p>The blue gem shows mana cost. Entities show attack and health in the lower corners. Select an entity and an open slot to summon it. Events have a star and describe their one-time effect. Select one, then choose a highlighted target or confirm the cast. Select a ready entity and then an enemy to attack.</p><h3>Battle rules</h3><p>' +
          rules.replaceAll("\n\n", "</p><p>") +
          "</p><h3>Abilities</h3>" +
          Object.entries(descriptions)
            .map(([k, v]) => "<p><b>" + k + "</b> · " + v + "</p>")
            .join("") +
          "</div>",
      );
      break;
    case "sound":
      toggleAudio();
      tools();
      break;
    case "full":
      document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      break;
    case "prev":
    case "next":
      offset = (offset + (act === "next" ? 1 : featured.length - 1)) % featured.length;
      row();
      break;
    case "only":
      only = !only;
      grid();
      break;
    case "clear":
      draft = [];
      only = false;
      grid();
      break;
    case "reset":
      draft = [...save.deck];
      grid();
      break;
    case "share": {
      const d = modal(
        '<h2>Share deck</h2><p>Anyone with this link can preview your lineup and equip it in their own game.</p><input readonly aria-label="Deck link" style="width:100%"><button class="gold" style="margin-top:12px">Copy link</button>',
      );
      const field = d.querySelector("input"),
        copy = d.querySelector(".gold");
      field.value = location.href.split("#")[0] + "#deck=" + draft.join("-");
      copy.onclick = async () => {
        field.select();
        try {
          await navigator.clipboard.writeText(field.value);
          copy.textContent = "Copied";
        } catch {
          copy.textContent = "Copy selected text manually";
        }
      };
      break;
    }
    case "save":
      save.deck = [...draft];
      persist();
      grid();
      modal(
        '<h2>Deck equipped</h2><p>Your 20 cards are ready for battle.</p><button class="gold" data-act="battle">Battle</button>',
      );
      break;
    case "battle":
      stage = Math.min(4, save.chapter);
      setup();
      break;
    case "start":
      play();
      break;
  }
});
tools();
render();

if (/^#deck=\d{1,3}(-\d{1,3}){19}$/.test(location.hash)) {
  const incoming = location.hash.slice(6).split("-").map(Number);
  if (validDeck(incoming)) {
    draft = incoming;
    page = "Decks";
    only = true;
    render();
    modal(
      "<h2>Shared deck</h2><p>Review the 20 cards in this lineup. Choose Save deck to equip it or Undo edits to keep your current deck.</p>",
    );
  }
}
