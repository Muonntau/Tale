import { cards } from "./cards.js";
import { events } from "./events.js";

// IDs are stable across saved games, collection links and illustration files.
export const allCards = [...cards, ...events];

// Each starter pairs five events with their companions, plus ten other
// entities spread across the mana curve. The original decks remain playable.
const starters = {
  Ember: [
    0, 1, 2, 4, 5, 7, 8, 10, 11, 12, 13, 14, 15, 18, 19,
    100, 101, 102, 114, 104,
  ],
  Tide: [
    20, 22, 24, 25, 26, 27, 28, 29, 31, 32, 34, 35, 36, 37, 38,
    127, 131, 129, 128, 138,
  ],
  Thorn: [
    40, 41, 42, 43, 44, 45, 47, 50, 51, 52, 54, 55, 56, 57, 59,
    140, 141, 142, 143, 144,
  ],
  Dusk: [
    60, 62, 63, 64, 65, 66, 68, 69, 70, 71, 72, 74, 75, 77, 78,
    160, 172, 162, 163, 164,
  ],
  Dawn: [
    80, 81, 83, 84, 85, 86, 87, 88, 89, 90, 93, 94, 96, 97, 99,
    187, 181, 185, 193, 184,
  ],
};

export function preset(realm) {
  return [...starters[realm]];
}
