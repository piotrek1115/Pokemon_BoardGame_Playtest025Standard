// KANTO 2.0 stages 1 B + 3 (ChatGPT 26.11; rules.wonders 'w1' / 'w2' — DEV pilots, OFF in every set; data/wonders.js): the rare
// surprises of an Explore — a SIGHTING (seen, never caught), a TRAIL (a legend's line opens for this player) and a MARVEL (an
// evolved rare Pokémon's battle, from enough badges, once per player and species).
//
// Determinism: every wonder die is drawn from its OWN stream (state.wonderRng, made from the game's seed the first time a
// wonder game needs it), and only after an Explore — the main dice stream never moves, so every other roll of a game is the
// same with or without wonders. A trail found for sure (the region's TRAIL_AFTER-th Explore) draws no die at all.
// Who: every player (the AI too — its code is frozen, it never takes a legend line, and a marvel is an ordinary wild battle
// for it). Player state (only in a wonder game): player.wonders = { trails, met, seen, explores, mystery }.
import { MARVELS, LEGEND_REGIONS, SKY_LEGENDS, WONDERS } from '../data/wonders.js';
import { getSpecies } from '../data/pokemon.js';
import { getLocation, locationBiomes } from '../data/locations.js';
import { createRng, d6With, randomInt } from './rng.js';
import { log } from './log.js';
// (no engine imports beyond the RNG, the log and the legends: questBookEngine reads trailMissing — an import of the encounter
// or game-state engines here would close a cycle back to it; turnEngine hands the wild Pokémon's `appear` in)
const markSeen = (player, id) => { if (!player.pokedex.seen.includes(id)) player.pokedex.seen.push(id); }; // gameState.markSeen
import { legendFree } from './legendEngine.js';
import { pickVersion } from '../rules.js';

export const usesWonders = (config) => ['w1', 'w2'].includes(config?.rules?.wonders);
export const wonderSpec = (config) => pickVersion(WONDERS, config.rules.wonders, 'wonders');
export const wondersOf = (player) => (player.wonders ??= { trails: [], met: [], seen: [], explores: {} });
const stream = (state) => (state.wonderRng ??= createRng(`${state.seed}:wonders`));

// the legend lines of this game's book that a trail opens (a legend's line: `legend` + its encounter step) — injected by the
// quest book (questBookEngine passes its own bookQuests, so this module never imports it back)
export const legendLines = (book) => book.filter((q) => q.legend && q.stages?.some((st) => st.objectives.some((o) => o.kind === 'encounter' && o.legend)));

// A legend line still needs its trail? (questBookEngine.takeBlock: { code: 'noTrail' } before anything else of the line)
export function trailMissing(state, player, q) {
  if (!usesWonders(state.config) || !q?.legend || !LEGEND_REGIONS[q.legend] || !wonderSpec(state.config).gate.includes(q.legend)) return false;
  return !wondersOf(player).trails.includes(q.legend);
}

// the legends whose trail this player could find HERE now: a line of this game's book, the line's badges, the legend free
function trailCandidates(state, player, place, book) {
  return legendLines(book).filter((q) => wonderSpec(state.config).gate.includes(q.legend) && LEGEND_REGIONS[q.legend]?.includes(place) && !wondersOf(player).trails.includes(q.legend)
    && (q.unlock?.badges ?? 0) <= player.badges.length && legendFree(state, q.legend));
}

function giveTrail(state, player, q, how) {
  wondersOf(player).trails.push(q.legend);
  markSeen(player, q.legend);
  log(state, 'quest', `🐾 ${player.name} finds the trail of ${getSpecies(q.legend).name} near ${getLocation(player.location).name}${how === 'sure' ? ' (followed to the end)' : ''} — its line can be taken in ${getLocation(q.takeAt).name}.`, { wonder: { kind: 'trail', player: player.id, species: q.legend, place: player.location, quest: q.id, takeAt: q.takeAt, how } });
}
function sighting(state, player, species, why) {
  const w = wondersOf(player);
  if (!w.seen.includes(species)) w.seen.push(species);
  markSeen(player, species);
  log(state, 'encounter', `👀 ${player.name} sees ${getSpecies(species).name} at ${getLocation(player.location).name} — it is gone before anyone can follow.`, { wonder: { kind: 'sighting', player: player.id, species, place: player.location, why } });
}
// Mew stays a MYSTERY (ChatGPT review 26.11 18:07 P1 3; Piotr's HOLD): never named — not in the log, not in the notice, not in
// the Pokédex (no WIDZIANY), not even in the player's own wonder record (`mystery`, not a species in `seen`); never a battle,
// never a catch, never a line
function mystery(state, player) {
  wondersOf(player).mystery = true;
  log(state, 'encounter', `👀 ${player.name} sees something strange at ${getLocation(player.location).name} — a small shadow, gone in a blink. Nobody knows what it was…`, { wonder: { kind: 'sighting', player: player.id, species: null, mystery: true, place: player.location, why: 'mystery' } });
}

// After an Explore at a place with a local pool (turnEngine `explore`, the outcome of encounterEngine.exploreMixed). `book`:
// the game's quest book (bookQuests); `appear`: encounterEngine.appearWild. Returns the wonder's kind, or null.
export function wonderAfterExplore(state, player, place, outcome, book, appear) {
  if (!usesWonders(state.config)) return null;
  const spec = wonderSpec(state.config);
  const w = wondersOf(player);
  // the trail for sure: the region's Explores with the line's badges (whatever this one found)
  const here = trailCandidates(state, player, place, book);
  for (const q of here) w.explores[q.legend] = (w.explores[q.legend] ?? 0) + 1;
  const sure = here.find((q) => w.explores[q.legend] >= (w.seen.includes(q.legend) ? 1 : spec.trailAfter)); // a legend seen before: its trail at once
  if (sure) {
    giveTrail(state, player, sure, 'sure');
    return 'trail';
  }
  if (outcome !== 'nothing' || state.encounter) return null; // a wonder only on a quiet Explore
  stream(state);
  const roll = d6With(state, 'wonderRng', 'Wonder', (v) => (spec.hit.includes(v) ? 'something rare!' : 'quiet'));
  if (!spec.hit.includes(roll)) return null;
  if (here.length) {
    giveTrail(state, player, here[0], 'wonder');
    return 'trail';
  }
  const marvel = MARVELS[place] ?? null;
  if (marvel && player.badges.length >= spec.marvelBadges && !w.met.includes(marvel)) {
    w.met.push(marvel);
    const biomes = locationBiomes(place, state.config);
    log(state, 'encounter', `✨ ${player.name}: something big moves at ${getLocation(place).name} — a wild ${getSpecies(marvel).name}!`, { wonder: { kind: 'marvel', player: player.id, species: marvel, place } });
    appear(state, getSpecies(marvel), getSpecies(marvel).biomes.find((b) => biomes.includes(b)) ?? biomes[0]);
    state.encounter.wonder = true;
    return 'marvel';
  }
  // a sighting — each species once per player (a wonder, not a habit): 1 in `mew` is Mew (never caught — HOLD), else a free
  // legend of this region, else this place's marvel, else a bird high in the sky
  const fresh = (sp) => sp && !w.seen.includes(sp) && !w.met.includes(sp);
  const unseenMystery = !w.mystery && !w.seen.includes('mew'); // (`seen` 'mew': a game played before the mystery — the same draws)
  const mew = unseenMystery && randomInt(state.wonderRng, spec.mew) === 0;
  log(state, 'roll', `Wonder sighting: ${mew ? 'a mystery!' : 'nothing strange'} (1 in ${spec.mew})`, { label: 'Wonder sighting', stream: 'wonderRng', draws: unseenMystery ? 1 : 0 });
  const legend = Object.entries(LEGEND_REGIONS).find(([sp, places]) => places.includes(place) && legendFree(state, sp) && fresh(sp))?.[0] ?? null;
  const own = fresh(marvel) ? marvel : null;
  const sky = !mew && !legend && !own ? SKY_LEGENDS.filter((sp) => legendFree(state, sp) && fresh(sp)) : [];
  const bird = sky.length ? sky[randomInt(state.wonderRng, sky.length)] : null;
  if (sky.length > 1) log(state, 'roll', `Wonder sky: ${getSpecies(bird).name} (1 of ${sky.length})`, { label: 'Wonder sky', stream: 'wonderRng', draws: 1 });
  if (mew) {
    mystery(state, player);
    return 'sighting';
  }
  const species = legend ?? own ?? bird;
  if (!species) return null;
  sighting(state, player, species, legend ? 'legend' : own ? 'marvel' : 'sky');
  return 'sighting';
}
