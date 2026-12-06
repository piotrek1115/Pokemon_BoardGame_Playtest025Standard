// Phase 3B Macro 02 — M02-1: local pools (rules.localPools 'v2', new games).
// docs/PHASE_3B_MACRO_02.md §2.2. PROVISIONAL CONTENT — an explicit table per
// place of the board of new games (kanto45), not a biome background: a place
// spawns only the species listed here.
//
//   signature   the place's own species: weight 2 in its rarity's pool, and the
//               guaranteed encounter (the third eligible Explore, encounterEngine)
//   background  the other species living here: weight 1
//
// The rarity die picks the pool (a species' rarity is its own — DQ-24 / DQ-103);
// a rarity with nothing here falls back like every pool (CONFIG.rarityFallback).
// A species may be a signature of several neighbouring places; a place with no
// table here (an older board's place) explores the biome pools.
export const POOL_WEIGHTS = { signature: 2, background: 1 };

// PLAYTEST_016 PT016-06 (rules.fossilOnly 'v1'): species that come only from their fossil, never from a wild pool —
// Aerodactyl from the Old Amber (the Mt. Moon fossil quest). Older games keep it in Pewter City's background.
export const FOSSIL_ONLY = Object.freeze(['aerodactyl']);

export const LOCAL_POOLS = {
  'pallet-town': { signature: ['squirtle', 'krabby'], background: ['pidgey', 'rattata', 'tentacool', 'wartortle'] },
  'route-1': { signature: ['pidgey', 'rattata'], background: ['spearow', 'ekans', 'raticate', 'pidgeotto'] },
  'viridian-city': { signature: ['meowth', 'growlithe'], background: ['rattata', 'pidgey', 'persian', 'raticate'] },
  'route-2': { signature: ['caterpie', 'weedle', 'pikachu'], background: ['pidgey', 'oddish', 'metapod', 'kakuna', 'butterfree', 'beedrill'] },
  'pewter-city': { signature: ['geodude', 'onix'], background: ['diglett', 'rattata', 'meowth', 'aerodactyl'] },
  'route-3': { signature: ['spearow', 'jigglypuff', 'nidoranf', 'nidoranm'], background: ['pidgey', 'rattata', 'fearow', 'wigglytuff'] },
  'mt-moon': { signature: ['zubat', 'clefairy', 'paras'], background: ['geodude', 'golbat', 'clefable', 'parasect', 'graveler'] },
  'route-4': { signature: ['sandshrew', 'mankey'], background: ['spearow', 'rattata', 'ekans', 'sandslash', 'primeape'] },
  'cerulean-city': { signature: ['psyduck', 'goldeen'], background: ['poliwag', 'meowth', 'bulbasaur', 'golduck', 'seaking'] },
  'route-24': { signature: ['bellsprout', 'oddish'], background: ['abra', 'pidgey', 'poliwag', 'charmander', 'weepinbell', 'gloom'] },
  'route-25': { signature: ['venonat', 'abra'], background: ['pidgey', 'oddish', 'krabby', 'venomoth', 'kadabra'] },
  'bills-cottage': { signature: ['slowpoke', 'staryu'], background: ['krabby', 'tentacool', 'pidgey', 'slowbro', 'starmie'] },
  'route-5': { signature: ['meowth', 'oddish'], background: ['pidgey', 'abra', 'bellsprout', 'persian', 'gloom'] },
  'saffron-city': { signature: ['abra', 'kadabra'], background: ['drowzee', 'meowth', 'rattata', 'hypno', 'alakazam'] },
  'route-6': { signature: ['poliwag', 'mankey'], background: ['pidgey', 'oddish', 'psyduck', 'poliwhirl', 'primeape'] },
  'vermilion-city': { signature: ['krabby', 'tentacool'], background: ['shellder', 'magikarp', 'pikachu', 'kingler', 'tentacruel'] },
  'route-11': { signature: ['drowzee', 'ekans'], background: ['spearow', 'rattata', 'sandshrew', 'hypno', 'arbok'] },
  'digletts-cave': { signature: ['diglett', 'dugtrio'], background: ['zubat', 'geodude', 'golbat'] },
  'route-9': { signature: ['machop', 'spearow'], background: ['rattata', 'ekans', 'sandshrew', 'machoke', 'fearow'] },
  'route-10-north': { signature: ['voltorb', 'pikachu'], background: ['poliwag', 'spearow', 'magnemite', 'electrode', 'raichu'] },
  'rock-tunnel': { signature: ['cubone', 'machop'], background: ['zubat', 'geodude', 'onix', 'golbat', 'marowak'] },
  'route-10-south': { signature: ['ekans', 'sandshrew'], background: ['rattata', 'spearow', 'voltorb', 'arbok', 'sandslash'] },
  'power-plant': { signature: ['magnemite', 'electabuzz'], background: ['voltorb', 'pikachu', 'grimer', 'magneton', 'electrode', 'muk'] },
  'lavender-town': { signature: ['gastly', 'cubone'], background: ['rattata', 'meowth', 'haunter', 'marowak', 'gengar'] },
  'route-8': { signature: ['growlithe', 'jigglypuff'], background: ['pidgey', 'rattata', 'abra', 'arcanine', 'persian'] },
  'route-7': { signature: ['vulpix', 'oddish'], background: ['pidgey', 'meowth', 'growlithe', 'ninetales', 'gloom'] },
  'celadon-city': { signature: ['grimer', 'eevee'], background: ['oddish', 'meowth', 'koffing', 'muk', 'weezing', 'gloom'] },
  'route-16': { signature: ['doduo', 'spearow'], background: ['rattata', 'pidgey', 'dodrio', 'fearow', 'raticate'] },
  'route-17': { signature: ['ponyta', 'doduo'], background: ['rattata', 'krabby', 'spearow', 'rapidash', 'dodrio'] },
  'route-18': { signature: ['ponyta', 'lickitung'], background: ['spearow', 'krabby', 'rattata', 'fearow', 'rapidash'] },
  'route-12': { signature: ['venonat', 'farfetchd'], background: ['oddish', 'tentacool', 'magikarp', 'venomoth', 'gloom'] },
  'route-13': { signature: ['venonat', 'pidgey'], background: ['oddish', 'bellsprout', 'farfetchd', 'pidgeotto', 'venomoth'] },
  'route-14': { signature: ['spearow', 'nidorino'], background: ['pidgey', 'venonat', 'oddish', 'fearow', 'pidgeotto'] },
  'route-15': { signature: ['nidoranf', 'nidorina'], background: ['pidgey', 'oddish', 'venonat', 'gloom', 'pidgeotto'] },
  'fuchsia-city': { signature: ['slowpoke', 'koffing'], background: ['goldeen', 'magikarp', 'meowth', 'slowbro', 'weezing'] },
  'safari-zone': { signature: ['exeggcute', 'rhyhorn', 'kangaskhan', 'tauros', 'scyther', 'chansey', 'pinsir'], background: ['doduo', 'nidoranf', 'nidoranm', 'paras', 'venonat', 'tangela', 'exeggutor'] },
  'route-19': { signature: ['tentacool', 'staryu'], background: ['shellder', 'horsea', 'krabby', 'tentacruel', 'starmie'] },
  'seafoam-islands': { signature: ['seel', 'shellder', 'horsea'], background: ['zubat', 'golbat', 'dewgong', 'cloyster', 'lapras'] },
  'route-20': { signature: ['staryu', 'magikarp'], background: ['tentacool', 'shellder', 'seel', 'starmie', 'gyarados'] },
  'cinnabar-island': { signature: ['ponyta', 'vulpix', 'magmar'], background: ['growlithe', 'krabby', 'koffing', 'rapidash', 'ninetales', 'arcanine'] },
  'route-21': { signature: ['tentacool', 'magikarp'], background: ['staryu', 'seel', 'horsea', 'tentacruel', 'lapras'] },
  'route-22': { signature: ['nidoranf', 'nidoranm', 'mankey'], background: ['rattata', 'spearow', 'pidgey', 'nidorina', 'nidorino', 'primeape'] },
  'route-23': { signature: ['machoke', 'graveler', 'marowak'], background: ['zubat', 'geodude', 'spearow', 'ekans', 'golbat', 'onix', 'machamp', 'golem'] },
  'unknown-dungeon': { signature: ['kadabra', 'golbat', 'graveler'], background: ['zubat', 'geodude', 'onix', 'golem', 'alakazam'] },
};

// KANTO 2.0 / ENCOUNTERS 2.0 (ChatGPT 26.11 stage 1 B; rules.wildPools 'p2' — a DEV pilot, OFF in every set; ?dev=enc2): the
// SAME pools with a few more BACKGROUND species (weight 1 — never a new signature: no place loses its identity, no species
// gets easy), measured before / after with tools/analysis/encounters2.mjs (docs/design/KANTO_2_0.md). Red / Blue first, then
// Yellow and the anime where they fit our board; every place keeps every species it had, so a quest or a board that names a
// local species stays true. Without the switch the table above is untouched (old saves continue exactly).
//   bugs        Caterpie / Weedle (+ Metapod / Kakuna): Viridian City (the forest's edge), Route 25 (Red / Blue) — not on Route 24,
//               whose Oddish / Bellsprout are the family's first Grass Pokémon (tools/analysis/venusaur-line.mjs)
//   starters    Bulbasaur: Routes 24–25 (the Hidden Village near Cerulean, anime) · Charmander: Routes 7–8 and Cinnabar (fire
//               places; the anime's Route 24 Charmander stays) · Squirtle: Vermilion (the Squirtle Squad, anime)
//   grass       Celadon (Erika's garden): Bellsprout, Exeggcute, Tangela · Exeggcute on Route 12 · Tangela on Route 21 (Red /
//               Blue) · Bellsprout on Routes 6–8 (Blue's) — two different Grass Pokémon before Celadon for Erika's line
//   rarer ones  Pinsir in the Viridian Forest (Route 2; the anime's Samurai) · Lickitung on Route 16 (next to its Route 18) ·
//               Electabuzz on Route 10 North (next to the Power Plant) · Gastly on Route 8 (the way to Lavender's tower)
export const WILD_POOLS_P2_ADD = Object.freeze({
  'viridian-city': ['caterpie', 'weedle'],
  'route-2': ['pinsir'],
  'route-24': ['bulbasaur'],
  'route-25': ['caterpie', 'weedle', 'metapod', 'kakuna', 'bulbasaur'],
  'route-6': ['bellsprout'],
  'route-7': ['charmander', 'bellsprout'],
  'route-8': ['charmander', 'gastly', 'bellsprout'],
  'cinnabar-island': ['charmander'],
  'vermilion-city': ['squirtle'],
  'celadon-city': ['bellsprout', 'exeggcute', 'tangela'],
  'route-12': ['exeggcute'],
  'route-21': ['tangela'],
  'route-16': ['lickitung'],
  'route-10-north': ['electabuzz'],
});
export const LOCAL_POOLS_P2 = Object.freeze(Object.fromEntries(Object.entries(LOCAL_POOLS).map(([id, pool]) => [id, { signature: pool.signature, background: [...pool.background, ...(WILD_POOLS_P2_ADD[id] ?? []).filter((x) => !pool.signature.includes(x) && !pool.background.includes(x))] }])));

// KANTO 2.0 fix round (ChatGPT review 26.11 18:07 P0 1; rules.wildPools 'p3' — ?dev=enc2 from now on; a game started with 'p2'
// keeps 'p2'): WHY the different wild species a journey meets stayed 29.2 → 29.2 with p2 (tools/analysis/diversity.mjs) — a
// family-like journey meets ~38 wild Pokémon by week 40, ~30 of them different: the pools only choose WHICH species come, never
// HOW MANY (that is the encounter die, untouched: no species gets more likely as a whole). What a pool CAN change is the
// repeats — the same Pokémon met again (~8 a journey; in whole legal games, the Pokémon a player already HAS). So p3 is the
// p2 table (+ P3_ADD) with two weights of the draw inside the place's pool (the rarity die and every other die unchanged):
//   FILLERS   the four everywhere-commons (Pidgey 17 places, Rattata 16, Spearow 13, Meowth 9) weigh ½ where they are only a
//             place's BACKGROUND — a place's own species (its signature, and every other background one) come forward;
//             where a filler is the place's signature (Route 1's Pidgey and Rattata …) it keeps its weight
//   CAUGHT    a species THIS player has already caught weighs ½ at every place — a Pokémon met but not caught yet keeps its
//             full chance (a second try), one already in the team or the Box comes less often
// Every species keeps every place it had (a quest or a board naming a local species stays true); no place loses one.
export const P3_FILLERS = Object.freeze(['pidgey', 'rattata', 'spearow', 'meowth']);
export const P3_WEIGHTS = Object.freeze({ filler: 0.5, caught: 0.5 });
export const WILD_POOLS_P3_ADD = Object.freeze({});
export const LOCAL_POOLS_P3 = Object.freeze(Object.fromEntries(Object.entries(LOCAL_POOLS_P2).map(([id, pool]) => [id, { signature: pool.signature, background: [...pool.background, ...(WILD_POOLS_P3_ADD[id] ?? []).filter((x) => !pool.signature.includes(x) && !pool.background.includes(x))] }])));
// MEASUREMENT variants of p3 (tools/analysis/diversity.mjs; never a pilot): 'p3f' only the fillers' weight, 'p3c' only the
// caught weight, 'p3m' the caught weight for every species the player has MET in the wild (not only caught)
// and 'p3g' (?dev=enc2g — a VARIANT for Piotr's decision, measured): p3 + the place's guaranteed own Pokémon („Świeże ślady”)
// on the SECOND eligible Explore of a place, not the third — the encounter die untouched everywhere else
export const P3_VARIANTS = Object.freeze({ p3: { filler: true, caught: 'caught' }, p3f: { filler: true, caught: null }, p3c: { filler: false, caught: 'caught' }, p3m: { filler: true, caught: 'met' }, p3g: { filler: true, caught: 'caught', guaranteeAfter: 1 } });

// BUG ECOLOGY 27.11 (owner order item 1; rules.ecology 'e1' — a DEV pilot, OFF in every set; ?dev=bugs): with Kanto 2.0's pools
// Caterpie and Weedle lived in three places each (Route 2 / Viridian Forest, Viridian City, Route 25) while Pidgey lives in 17,
// Rattata in 16, Spearow in 13. e1 is a LAYER on top of the p3 / p3g table (only with those two — p2, the measurement variants
// and every older game keep their pools): a few more BACKGROUND species (weight 1, never a new signature: every place keeps its
// own Pokémon, its guaranteed „Świeże ślady” look and every species it had), measured before / after with
// tools/analysis/bugs2711.mjs (docs/design/BUG_ECOLOGY_2711.md). Only the young insects spread; the cocoons (Metapod, Kakuna)
// and the finals (Butterfree, Beedrill, Pinsir, Scyther, Parasect) stay where they were — Viridian Forest (Route 2) stays the
// hotspot: the best place for every Bug of both lines (~79 % of its wild Pokémon are Bugs, untouched):
//   Route 24     Caterpie + Weedle — Red / Blue have the early insects in Route 24's grass (one line per version). Not the cocoons:
//                Route 24's Rare pool (Gloom, Weepinbell) stays all Grass — the family's first Grass for Erika's line
//   Routes 5–6   Caterpie — the young caterpillars spread south from Cerulean's meadows (Routes 24–25) along the flower routes
//   Routes 7–8   Weedle — the routes of the Beedrill swarm (data/worldIncidents.js 'beedrill-swarm': Weedle / Kakuna / Beedrill)
//   Route 4      Paras — Mt. Moon's grassy exit (Paras lives in Mt. Moon); Bug AND Grass: one more early Grass for Erika's line
// Unchanged on purpose: Venonat (already 6 places: Routes 12–15 as in Red / Blue, Route 25, the Safari Zone), the fillers.
export const ECOLOGY_E1_ADD = Object.freeze({
  'route-24': ['caterpie', 'weedle'],
  'route-5': ['caterpie'],
  'route-6': ['caterpie'],
  'route-7': ['weedle'],
  'route-8': ['weedle'],
  'route-4': ['paras'],
});
export const ECOLOGY_WILD_POOLS = Object.freeze(['p3', 'p3g']); // the pools e1 layers on (no other value of rules.wildPools)
export const LOCAL_POOLS_E1 = Object.freeze(Object.fromEntries(Object.entries(LOCAL_POOLS_P3).map(([id, pool]) => [id, { signature: pool.signature, background: [...pool.background, ...(ECOLOGY_E1_ADD[id] ?? []).filter((x) => !pool.signature.includes(x) && !pool.background.includes(x))] }])));
export const usesEcology = (config) => config?.rules?.ecology === 'e1' && ECOLOGY_WILD_POOLS.includes(config?.rules?.wildPools);
// the pools of a game: + the bug ecology (e1 on p3 / p3g), the p3 / p2 table with the switch, the original without
export const poolsOf = (config) => (usesEcology(config) ? LOCAL_POOLS_E1 : P3_VARIANTS[config?.rules?.wildPools] ? LOCAL_POOLS_P3 : config?.rules?.wildPools === 'p2' ? LOCAL_POOLS_P2 : LOCAL_POOLS);
