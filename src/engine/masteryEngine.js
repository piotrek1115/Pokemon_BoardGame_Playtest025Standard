// F8 — „Mistrzostwo” (final-form mastery, B33-19; rules.mastery 'm1', a DEV pilot, OFF in every set; ?dev=mastery).
// Docs: docs/design/F8_SYSTEMS.md §B1. PLAYTEST_004 #82's idea, the smallest version a 6-year-old can follow:
//   · a FINAL form (this game has no evolution left for it — growthEdges is empty: the Growth it earns is lost today)
//     that FOUGHT in a WON hard battle — a trainer (a quest challenge too), Team Rocket, a gym, the Elite Four / the League —
//     and is still awake at its end gets a 🏅 star (one a battle, whatever the number of opponents);
//   · never from a wild Pokémon (no endless beating of weak wild ones), a tired place (fatigueEngine: such a battle trains
//     nobody), a lost battle or a duel between players (PvP never ends through endEncounter's victories);
//   · at MASTERY_STARS 🏅 it is a MASTER: +1 ❤ for good (its own `maxHp` and `hp` — an instance field every heal, rest and
//     battle already reads; the combat code is untouched), ONCE: a master takes no more stars.
// State: `mon.mastery = { stars, master? }` — only on a Pokémon that earned a star in such a game (plain JSON: saved with it,
// kept in the Box, by a trade, by Oak's swap). Who fought: `encounter.fought` (growthEngine.noteParticipant writes it only in
// such a game — inline there, so the two modules never import each other). No die, no new randomness: a replay is the same
// game. The AI earns it by playing (no action of its own). The results: encounterEngine.endEncounter's own strings (a wild
// battle ends 'wildFainted' / 'caught' / …; a duel between players never ends there).
import { getSpecies } from '../data/pokemon.js';
import { log } from './log.js';
import { growthEdges, usesGrowth } from './growthEngine.js';
import { battleGivesNoGrowth } from './fatigueEngine.js';

export const MASTERY_STARS = 3; // PROVISIONAL (PLAYTEST_004 #82: „tor 3–5 punktów”)
export const MASTERY_HP = 1; // PROVISIONAL: the one upgrade (+1 ❤); „+1 ATK / a better move” would change the combat code
export const MASTERY_WINS = Object.freeze(['trainerWon', 'rocketWon', 'gymWon', 'eliteFourWon', 'leagueWon']);

export const usesMastery = (config) => config.rules.mastery === 'm1';
export const isFinalForm = (mon, rules) => !growthEdges(mon, rules).length;
export const masteryStars = (mon) => mon?.mastery?.stars ?? 0;
export const isMaster = (mon) => Boolean(mon?.mastery?.master);

// May this Pokémon still earn a star?
export function canEarnMastery(state, mon) {
  return usesMastery(state.config) && usesGrowth(state) && Boolean(mon) && isFinalForm(mon, state.config.rules) && !isMaster(mon);
}

// encounterEngine.endEncounter (once per battle, after the battle's Growth): the stars of this battle.
export function afterBattleMastery(state, player, enc, result) {
  if (!usesMastery(state.config) || !usesGrowth(state) || !MASTERY_WINS.includes(result) || battleGivesNoGrowth(enc)) return;
  const fought = enc.fought ?? [];
  for (const mon of player.team) {
    if (!fought.includes(mon.uid) || mon.hp <= 0 || enc.faintedBattle?.includes(mon.uid) || !canEarnMastery(state, mon)) continue;
    const stars = masteryStars(mon) + 1;
    mon.mastery = { ...(mon.mastery ?? {}), stars };
    const name = getSpecies(mon.species).name;
    log(state, 'evolution', `🏅 ${name} trains as a final form: mastery ${stars}/${MASTERY_STARS}.`, { mastery: { event: 'star', player: player.id, uid: mon.uid, species: mon.species, stars, of: MASTERY_STARS } });
    if (stars < MASTERY_STARS) continue;
    mon.mastery.master = true;
    mon.maxHp += MASTERY_HP;
    mon.hp += MASTERY_HP;
    log(state, 'evolution', `🏅 ${name} is a MASTER: +${MASTERY_HP} ❤ for good (❤ ${mon.hp}/${mon.maxHp}).`, { mastery: { event: 'master', player: player.id, uid: mon.uid, species: mon.species, maxHp: mon.maxHp } });
  }
}
