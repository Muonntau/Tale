# Tale

**[Play Tale online](https://tale.muontau.chatgpt.site/)**

A single-player 3D trading card game from Nanogram Foundation Studio. Summon 100 Nanogramic entities and cast 110 illustrated events drawn from fairy tales, folklore, myths and legends.

[![Red Riding Hood and the wolf](art/hero.webp)](https://tale.muontau.chatgpt.site/)

## Your first duel

1. Choose **Battle → Duel → Start battle** to use the Thorn deck against the computer.
2. Spend mana to summon entities into five slots. Select a ready ally, then an opposing entity or the rival hero. Defeat Guards first when attacking.
3. End your turn to refill mana on your next turn. Bring the rival hero from 25 health to zero to win.

**Chronicle** follows five opponents across Thorn, Tide, Ember, Dusk and Dawn. **Duel** offers three difficulty levels. The in-game rulebook covers all ten abilities.

## Play an event

Look for a star on the card. Select the event, then choose a highlighted target or press **Cast event**. Events resolve once and go to the discard pile. They work even with a full board, bypass Guards and never trigger retaliation.

Each event costs one less mana while its character is on your board, down to one mana. The cost gem turns green when the discount applies. For example, summon Br’er Rabbit and **Into the Briars** costs just one mana to give an ally Ward and an extra point of health.

Choose **Explore events** to search by character, realm or effect. Open a card to read the episode, see the related character or preview its 3D effect. Tap a miniature to replay the animation or drag to rotate.

## Build and share

All cards are available from the start. In **Decks**, choose 20 distinct cards and save your lineup. Each realm preset includes 15 entities and five matching events. **Classic** presets contain the original 20 entities. Existing decks and shared links still work. **Share deck** creates a link another player can open and equip.

Decks, results, sound preferences and campaign progress stay in the current browser. Battles are against AI. There is no account, online matchmaking or ownership exchange.

## Run locally

Serve the repository root with `python3 -m http.server 3000` and open port 3000 in your browser. No build or package installation is required. Use a current WebGL-enabled browser for the 3D arena. Illustrated pieces provide a fallback.

Run `node --test tests/*.mjs` with Node 22.7 or newer. Tests cover rules, AI duels, card data, illustrations, all 100 animated meshes and all 210 attack and event effects.

## Assets and implementation

- Original generated illustrations are in `art/`. IDs 0–99 are entities in `cards.js` and 100–209 are events in `events.js`. These are creative interpretations of traditional stories. Keep the order stable for saved decks. `catalogue.js` combines the sets and defines the starters.
- `models.js` builds articulated miniatures. `effects.js` creates the character trails, fragments and event seals shared by the arena and collection. `battle.js` handles the arena and player input. `engine.js` implements combat and AI.
- `audio.js` synthesizes music and effects in the browser.
- [Three.js r160](https://threejs.org/) is included under the [MIT license](THREE-LICENSE.txt). [Cinzel](https://fonts.google.com/specimen/Cinzel) is included under the [SIL Open Font License](FONT-LICENSE.txt).
