// One Kanto bonus 14.10 — FISHING with the Old Rod (rules.fishing 'v1'; data/fishing.js). „Łów” is one action at
// a place with water, for a player holding the Old Rod (a lasting key item in the quest book's key-item list):
//   1. fatigue READ FIRST (fatigueEngine — the same contract as an Explore: the level stamps the battle; an
//      exhausted place turns a bite on a quiet face into nothing);
//   2. the player's own d6 (kind 'player' — a physical die at the table): a bite on FISHING.bite faces;
//   3. a bite: one species from the place's fishing pool (the game's weighted draw) appears as an ordinary
//      wild encounter (encounterEngine.appearWild) — fight, catch (the Catch Dice), run as always; the
//      encounter is marked `fishing` so a catch counts in stats.fishing.caught (FISHING ROOKIE);
//   4. fatigue +1 here, whatever happened.
// Saves keep everything in the state (the encounter, its stamp, the counters). The AI never holds a rod
// (it never takes the sailor's quest), so it never fishes.
// F3 GOOD ROD AND SUPER ROD (rules.rods 'r1', a DEV pilot, OFF in every set; data/fishing.js RODS): the SAME „Łów” with a
// rod TIER — the best rod the player holds (Old < Good < Super) picks the pool the bite draws from; the action, the die, the
// bite faces, the fatigue, the wild battle and the catch are this one system's. The same draws as the Old Rod's (one d6, one
// weighted pick of the main stream — no new randomness). Only for a Good / Super Rod cast: the encounter remembers its rod
// (`encounter.rod`), the counters keep a line per rod (stats.fishing.rods.goodRod / superRod — the Old Rod's = the total minus
// them), the log names it. The Old Rod — without the switch, and with it — runs every line below exactly as before (its pools,
// texts, logs, counters and draws): a game where nobody holds a better rod is the same game, byte for byte.
import { FISHING, RODS, ROD_ITEMS } from '../data/fishing.js';
import { getSpecies } from '../data/pokemon.js';
import { getLocation, locationBiomes } from '../data/locations.js';
import { d6, weightedPick } from './rng.js';
import { log } from './log.js';
import { hasHealthyPokemon } from './gameState.js';
import { appearWild } from './encounterEngine.js';
import { placeFatigue, quietFace, raiseFatigue, stampBattle } from './fatigueEngine.js';

export const usesFishing = (config) => config.rules.fishing === 'v1';
// F3 (rules.rods 'r1'): the Good and the Super Rod — a tier of the one fishing system, so only in a game that fishes
export const usesRods = (config) => config.rules.rods === 'r1' && usesFishing(config);
const spec = () => FISHING.v1;
const rodSpec = () => RODS.r1;
// the Old Rod (AI v2b–v2e read it for the sailor's quest — its meaning is unchanged)
export const hasRod = (player) => Boolean(player.questBook?.keyItems.includes(spec().rod));
// F3: the rods a player holds, the weakest first — without the switch only the Old Rod counts (as before)
export const rodsHeld = (player, config) => (usesRods(config) ? ROD_ITEMS.filter((r) => player.questBook?.keyItems.includes(r)) : hasRod(player) ? [spec().rod] : []);
// …the one „Łów” fishes with: the best of them (null: no rod)
export const bestRod = (player, config) => rodsHeld(player, config).at(-1) ?? null;
// the quests that give the Good / the Super Rod (data/questBook.js ROD_QUESTS)
export const ROD_QUEST_IDS = Object.freeze([RODS.r1.goodRod.from, RODS.r1.superRod.from]);
export const isRodQuest = (id) => ROD_QUEST_IDS.includes(id);
export const isRodItem = (id) => ROD_ITEMS.includes(id);
// The waters of a place: 'water' (fresh) and / or 'sea' — none = no fishing there.
export const fishingWaters = (place, config) => locationBiomes(place, config).filter((b) => b === 'water' || b === 'sea');
export const fishingStats = (player) => (player.stats.fishing ??= { tries: 0, bites: 0, caught: 0 });
// F3: one line per better rod (a Good / Super Rod cast — only in a game with the switch)
export const rodStats = (player, rod) => ((fishingStats(player).rods ??= {})[rod] ??= { tries: 0, bites: 0, caught: 0 });

// The pool a rod fishes at a place: the Old Rod (and every game without the switch) the place's waters as before; the Good
// Rod by water; the Super Rod the place's own fish (`places`), else by water.
export function rodPool(place, rod, config) {
  const waters = fishingWaters(place, config);
  if (!usesRods(config) || rod === spec().rod) return waters.flatMap((w) => spec().pools[w]);
  if (rod === 'goodRod') return waters.flatMap((w) => rodSpec().goodRod.pools[w]);
  return rodSpec().superRod.places[place] ?? waters.flatMap((w) => rodSpec().superRod.waters[w]);
}
// …and the water (the encounter's biome) the drawn fish came from
function waterOf(place, rod, entry, config) {
  const waters = fishingWaters(place, config);
  if (!usesRods(config) || rod === spec().rod) return waters.find((w) => spec().pools[w].includes(entry)) ?? waters[0];
  if (rod === 'goodRod') return waters.find((w) => rodSpec().goodRod.pools[w].includes(entry)) ?? waters[0];
  return waters.find((w) => getSpecies(entry.species).biomes.includes(w)) ?? waters[0];
}

export function canFish(state, player) {
  return usesFishing(state.config) && state.phase === 'turn' && state.turn.actionsRemaining > 0 && Boolean(bestRod(player, state.config))
    && fishingWaters(player.location, state.config).length > 0 && hasHealthyPokemon(player);
}

const ROD_EN = { oldRod: 'Old Rod', goodRod: 'Good Rod', superRod: 'Super Rod' };
export function fish(state, player) {
  const place = player.location;
  const rods = usesRods(state.config);
  const rod = bestRod(player, state.config) ?? spec().rod;
  const better = rods && rod !== spec().rod; // F3: a Good / Super Rod cast (the Old Rod's stays as before, switch or not)
  const tag = better ? { rod } : {};
  const fatigue = placeFatigue(player, place, state.config);
  const stats = fishingStats(player);
  stats.tries += 1;
  if (better) rodStats(player, rod).tries += 1;
  state.turn.actionsRemaining -= 1;
  log(state, 'action', `🎣 ${player.name} fishes at ${getLocation(place).name}${better ? ` with the ${ROD_EN[rod]}` : ''}.`, { fishing: { event: 'cast', place, ...tag } });
  const roll = d6(state, 'Fishing', (v) => (spec().bite.includes(v) ? 'a bite!' : 'nothing bites'), 'player');
  const bite = spec().bite.includes(roll) && !quietFace(roll, fatigue, state.config);
  if (!bite) {
    log(state, 'encounter', `Nothing bites${fatigue >= 2 && spec().bite.includes(roll) ? ' — the fish here know the hook by now' : ''}.`, { fishing: { event: 'nothing', place, ...tag } });
  } else {
    stats.bites += 1;
    if (better) rodStats(player, rod).bites += 1;
    const pool = rodPool(place, rod, state.config);
    const entry = weightedPick(state, 'Fishing pool', pool, (e) => e.weight, (e) => getSpecies(e.species).name);
    appearWild(state, getSpecies(entry.species), waterOf(place, rod, entry, state.config));
    state.encounter.fishing = true;
    if (better) state.encounter.rod = rod; // F3: a catch counts on its rod's line (encounterEngine.endEncounter)
    stampBattle(state, fatigue);
    log(state, 'encounter', `🎣 Something bites — a wild ${getSpecies(entry.species).name}!`, { fishing: { event: 'bite', place, species: entry.species, ...tag } });
  }
  raiseFatigue(player, place, state.config);
}
