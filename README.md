# Tale

**[Play Tale online](https://tale.muontau.chatgpt.site/)**

A single-player 3D trading card game from Nanogram Foundation Studio. Summon 100 Nanogramic entities drawn from fairy tales, folklore, myths and legends. Each has an original full-art portrait, a short story and an animated miniature.

[![Red Riding Hood and the wolf](art/hero.webp)](https://tale.muontau.chatgpt.site/)

## Your first duel

1. Choose **Battle → Duel → Start battle** to use the Thorn deck against the computer.
2. Spend mana to summon cards into five slots. Select a ready ally, then an opposing entity or the rival hero. Defeat Guards first.
3. End your turn to refill mana on your next turn. Bring the rival hero from 25 health to zero to win.

**Chronicle** follows five opponents across Thorn, Tide, Ember, Dusk and Dawn. **Duel** offers three difficulty levels. The in-game rulebook covers all ten abilities.

## Build and share

All cards are available from the start. Open **Collection** to search by name or tradition, read lore, view the illustration or rotate a 3D model. In **Decks**, choose 20 distinct cards and save your lineup. **Share deck** creates a link another player can open and equip.

Decks, results, sound preferences and campaign progress stay in the current browser. Battles are against AI. There is no account, online matchmaking or ownership exchange.

## Run locally

Serve the repository root with `python -m http.server 8000` and open [localhost](http://localhost:8000/). No build or package installation is required. Use a current WebGL-enabled browser for the 3D arena. Illustrated pieces provide a fallback.

Run `node --test tests/*.mjs` with Node 22.7 or newer. Tests cover rules, AI duels, card data and all 100 animated meshes.

## Assets and implementation

- Original generated illustrations are in `art/`. The portraits correspond to numeric IDs in `cards.js`. These are creative interpretations of traditional stories.
- `models.js` builds stylized articulated miniatures from shared geometry and character-specific details. `battle.js` handles the arena, animation, effects and player input. `engine.js` implements combat and AI.
- `audio.js` synthesizes music and effects in the browser.
- [Three.js r160](https://threejs.org/) is included under the [MIT license](THREE-LICENSE.txt). [Cinzel](https://fonts.google.com/specimen/Cinzel) is included under the [SIL Open Font License](FONT-LICENSE.txt).
