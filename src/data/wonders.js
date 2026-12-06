// KANTO 2.0 stages 1 B + 3 (ChatGPT 26.11 „LEGENDY I WYJĄTKOWE SPOTKANIA”; rules.wonders 'w1' / 'w2' — DEV pilots, OFF in every
// set; ?dev=wonders / wonders2; engine/wonderEngine.js) — the rare surprises of an Explore, in three kinds:
//   SIGHTING  OBSERWACJA — a Pokémon is seen in the world (the Pokédex: WIDZIANY), never caught: a legend over its home, an
//             evolved rare one before its badges, Mew (a mystery — never caught: Piotr's HOLD)
//   TRAIL     TROP — a legend's line OPENS for this player (its quest can be taken at its giver; the map shows where): found
//             in the legend's region once the player has the line's badges — by a wonder, or for sure on the region's
//             TRAIL_AFTER-th Explore (never a line blocked by bad luck)
//   MARVEL    SPOTKANIE — an evolved rare Pokémon in the wild (Dragonite, Victreebel, Vaporeon …): a battle and a catch as
//             any wild one (its Super Rare die), from MARVEL_BADGES badges, ONCE per player and species (later: a sighting)
// The legends' encounters stay the lines' own steps (DEC-01: Ultra Ball, one per world, the legend never gone) — a wonder
// never brings a legend's battle.

// one evolved rare Pokémon a place, where it would live (Red / Blue's places of its line, the anime where it fits)
export const MARVELS = Object.freeze({
  'route-1': 'pidgeot', // the first route's bird, grown
  'route-12': 'exeggutor', // the palm by the sea
  'route-13': 'victreebel', // the maze of grass
  'route-15': 'nidoqueen',
  'route-22': 'nidoking', // the Nidos' route
  'route-19': 'blastoise', // the sea
  'route-21': 'vaporeon', // the sea south of Pallet
  'route-20': 'dragonite', // the open sea (the anime's lighthouse Dragonite)
  'cinnabar-island': 'flareon',
  'power-plant': 'jolteon',
  'route-23': 'charizard', // Victory Road's heat
});

// the three birds also cross the sky anywhere: a place with nothing of its own may see one, high up (a sighting only)
export const SKY_LEGENDS = Object.freeze(['articuno', 'zapdos', 'moltres']);
// where a legend's trail and sightings are (its line's places and around), and the line it opens
export const LEGEND_REGIONS = Object.freeze({
  zapdos: Object.freeze(['route-10-north', 'power-plant', 'route-9']),
  articuno: Object.freeze(['seafoam-islands', 'route-20', 'fuchsia-city']),
  moltres: Object.freeze(['route-23', 'cinnabar-island', 'route-22']),
  mewtwo: Object.freeze(['cinnabar-island', 'cerulean-city', 'unknown-dungeon']),
});

// the variants (the NUMBERS are not decided — compared by tools/analysis/wonders-sim.mjs, docs/design/KANTO_2_0.md):
//   hit          the wonder die (its own stream) on a QUIET Explore (nothing found): these faces bring a wonder
//   trailAfter   the region's Explores (with the line's badges) after which the trail is found for sure — 1 for a legend this
//                player has already SEEN (a sighting before its badges pays off later)
//   marvelBadges a marvel is a battle from this many badges (before: a sighting)
//   mew          1 in `mew` wonders that would be a sighting is Mew instead
//   gate         the legends whose line needs its TRAIL (w1: only the two NEW lines, Articuno / Moltres — Zapdos and Mewtwo open
//                by their badges as in their pilots; w2: every legend line — measured: legends ~10 weeks later, see the doc)
//   lines        the legend lines the pilot plays (questBook.js): Mewtwo from 6 badges (DEC-13), the later Zapdos (take 5 /
//                meet 6 — LEG-ZAPDOS 'za'), Articuno (5 / 6) and Moltres (7 / 8)
export const WONDERS = Object.freeze({
  w1: Object.freeze({ hit: Object.freeze([6]), trailAfter: 2, marvelBadges: 4, mew: 60, gate: Object.freeze(['articuno', 'moltres']) }),
  w2: Object.freeze({ hit: Object.freeze([5, 6]), trailAfter: 1, marvelBadges: 4, mew: 40, gate: Object.freeze(['articuno', 'moltres', 'zapdos', 'mewtwo']) }),
});
export const WONDER_LINES = Object.freeze({ mewtwoLine: 'm6', zapdosLine: 'za', articunoLine: 'a1', moltresLine: 'o1' });
