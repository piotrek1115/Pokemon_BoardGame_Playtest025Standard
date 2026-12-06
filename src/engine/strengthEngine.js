// F1 — HM Strength and the boulders (rules.strength 's1', a DEV pilot, OFF in every set; ?dev=strength; data/strength.js). One
// field ability of a SPECIFIC Pokémon, the shape of CUT2 / hm2: the HM Strength (a lasting key item from the Safari Zone Warden),
// the Rainbow Badge and an awake team member that KNOWS Strength (taught with THE teaching rule, engine/hmTeach.js — `mon.hms`
// has 'strength'; kept by evolution, the Box and a trade) let the player
//   · push the boulder at their place — ONE action — and take the small reward behind it (each player each boulder ONCE:
//     `player.strengthBoulders`, the boulder ids this player pushed — saved with the player; an older save has none), and
//   · use the boulder's shortcut (data/travelConnections.js STRENGTH_EDGES): an edge that `requires: ['strength']`, the
//     derived capability `canStrength` (travelEngine.missingRequirements asks it), 1 Move action like every edge.
//
// No softlock, no League block: a boulder never closes anything (graphEngine.worldBlocks is not asked and never changes); the
// shortcut is an extra edge beside the roads that stay. A game without the switch never reads any of this: no edge, no boulder,
// no quest, no action — the same state, the same RNG draws, the same log.
//
// The AI never gets the HM (its quest is `family` — questBookEngine.takeBlock never offers it to an AI player), so it is never
// offered a push, a teaching or the shortcut: an AI-only game plays the same with the switch ON or OFF (AI v2e's code untouched).
import { STRENGTH } from '../data/strength.js';
import { getLocation } from '../data/locations.js';
import { getSpecies } from '../data/pokemon.js';
import { pickVersion } from '../rules.js';
import { log } from './log.js';
import { addItem } from './itemEngine.js';
import { knowsHm, teachActionsOf, teachBlockers, teachNow } from './hmTeach.js';

export const usesStrength = (config) => config?.rules?.strength === 's1';
export const strengthSpec = (config) => pickVersion(STRENGTH, config.rules.strength, 'Strength rules');
// the HM's quest — the AI leaves it to the family (it is `family` too)
export const isStrengthQuest = (id) => Object.values(STRENGTH).some((v) => v.hmFrom === id);

// (each false in a game without the switch — never a throw)
export const hasStrengthHm = (player, config) => usesStrength(config) && Boolean(player?.questBook?.keyItems?.includes(strengthSpec(config).hm));
export const hasStrengthBadge = (player, config) => usesStrength(config) && (player?.badges ?? []).includes(strengthSpec(config).badge);
// who may LEARN it (the species list); only a Pokémon that KNOWS it pushes (whatever its species now — an evolution keeps it)
export const canLearnStrength = (config, mon) => usesStrength(config) && strengthSpec(config).species.includes(mon.species);
export const knowsStrength = (mon) => knowsHm(mon, 'strength');
// the Pokémon that can push now — awake, in the active team, in team order (the first one pushes)
export const pushers = (player) => (player?.team ?? []).filter((m) => m.hp > 0 && knowsStrength(m));
export const pushedBoulders = (player) => player?.strengthBoulders ?? [];
// the boulder at this place (one per place), or null
export const boulderAt = (config, place) => (usesStrength(config) ? strengthSpec(config).boulders.find((b) => b.place === place) ?? null : null);
// the shortcut's ends { id, a, b } (or null)
export const strengthPath = (config) => (usesStrength(config) ? strengthSpec(config).path ?? null : null);

// The ability's own requirements besides the HM (the Plecak tile says the first one), in a fixed order:
//   'badge'    no Rainbow Badge
//   'learn'    nobody of this player knows Strength yet — `pupils`: the team's species that could learn it now
//   'pokemon'  one knows it, but it is fainted / in the Box (`fainted` / `boxed`)
export function strengthAbilityBlockers(player, config) {
  const out = [];
  if (!hasStrengthBadge(player, config)) out.push({ code: 'badge' });
  if (!pushers(player).length) {
    const fainted = (player?.team ?? []).filter(knowsStrength).map((m) => m.species);
    const boxed = (player?.reserve ?? []).filter(knowsStrength).map((m) => m.species);
    if (!fainted.length && !boxed.length) out.push({ code: 'learn', pupils: (player?.team ?? []).filter((m) => canLearnStrength(config, m)).map((m) => m.species) });
    else out.push({ code: 'pokemon', fainted, boxed });
  }
  return out;
}

// Everything the capability needs ('off', 'hm', then the ability's own) — the shortcut and the board's words
export function strengthBlockers(player, config) {
  if (!usesStrength(config)) return [{ code: 'off' }];
  return [...(hasStrengthHm(player, config) ? [] : [{ code: 'hm' }]), ...strengthAbilityBlockers(player, config)];
}
// the derived capability `strength` (travelEngine): never stored, never true in a game without the switch
export const canStrength = (player, config) => usesStrength(config) && strengthBlockers(player, config).length === 0;

// What stands between this player and the boulder here, in a fixed order (the table says it in Polish):
//   'off' this game has no Strength · 'here' no boulder at this place · 'done' this player pushed it already
//   'phase' another step first · 'hm' · 'badge' · 'learn' / 'pokemon' (above) · 'actions' no action left this turn
export function pushBlockers(state, player) {
  if (!usesStrength(state.config)) return [{ code: 'off' }];
  const boulder = boulderAt(state.config, player.location);
  if (!boulder) return [{ code: 'here' }];
  if (pushedBoulders(player).includes(boulder.id)) return [{ code: 'done', boulder: boulder.id }];
  const out = [];
  const busy = state.phase !== 'turn' || state.growthChoice || state.boxChoice || state.oakJobDraft || state.trade || state.pvp || state.battlePrep || state.barter;
  if (busy) out.push({ code: 'phase' });
  out.push(...strengthBlockers(player, state.config));
  if (state.turn.actionsRemaining <= 0) out.push({ code: 'actions' });
  return out;
}

// The push open now — [{ type: 'pushBoulder' }] (a legal action) or []. Never for an AI player (it has no HM anyway).
export function pushActions(state, player) {
  if (!usesStrength(state.config) || player.controller === 'ai' || pushBlockers(state, player).length) return [];
  return [{ type: 'pushBoulder' }];
}

// The push (a legal action — turnEngine checked it): one action, the boulder marked for this player, its reward paid.
export function pushBoulder(state, player) {
  const boulder = boulderAt(state.config, player.location);
  const by = pushers(player)[0];
  state.turn.actionsRemaining -= 1;
  (player.strengthBoulders ??= []).push(boulder.id);
  for (const r of boulder.reward) {
    if (r.type === 'money') player.money += r.amount;
    else addItem(player, r.type === 'pokeballs' ? 'pokeball' : r.type, r.amount);
  }
  log(state, 'action', `🪨 ${player.name}'s ${getSpecies(by.species).name} pushes the boulder at ${getLocation(boulder.place).name} — behind it: ${boulder.reward.map((r) => `${r.amount}× ${r.type}`).join(', ')} (HM Strength: 1 action)`, { strength: { player: player.id, boulder: boulder.id, place: boulder.place, species: by.species, reward: boulder.reward } });
}

// explainIllegal (English, as the engine's other answers)
const PUSH_EN = {
  off: 'This game has no Strength',
  here: 'There is no boulder to push here',
  done: 'You have pushed this boulder already',
  phase: 'Finish the current step first',
  hm: 'Strength needs the HM Strength (the Safari Zone Warden in Fuchsia)',
  badge: 'Strength needs the Rainbow Badge',
  learn: 'Strength needs a Pokémon that knows Strength — teach one first (the HM Strength, in the bag)',
  pokemon: 'Strength needs an awake Pokémon that knows Strength in the active team (not in the Box)',
  actions: 'No action left this turn',
};
export const pushIllegalText = (state, player) => pushBlockers(state, player).map((b) => PUSH_EN[b.code]).join('; ') || 'Pushing a boulder is not possible now';

// ---- teaching: „Naucz siły” (THE rule of engine/hmTeach.js; Strength is its fourth kind) -----------------------------------
export const STRENGTH_KIND = Object.freeze({
  hm: 'strength',
  on: usesStrength, // a Strength game always teaches: only a taught Pokémon pushes
  spec: (config) => strengthSpec(config).teach,
  hasHm: hasStrengthHm,
  canLearn: canLearnStrength,
  dropHm: (player, config) => (player.questBook.keyItems = player.questBook.keyItems.filter((id) => id !== strengthSpec(config).hm)),
});
export const teachStrengthBlockers = (state, player, uid) => teachBlockers(state, player, uid, STRENGTH_KIND);
export const teachStrengthActions = (state, player) => teachActionsOf(state, player, STRENGTH_KIND, 'teachStrength');
export function teachStrength(state, player, action) {
  const { mon, t } = teachNow(state, player, action.target, STRENGTH_KIND);
  const cost = t.ACTION_COST > 0 ? `${t.ACTION_COST} action${t.ACTION_COST > 1 ? 's' : ''}` : 'free — no action';
  log(state, 'action', `🪨 ${player.name} teaches ${getSpecies(mon.species).name} Strength (HM Strength: ${cost}${t.CONSUMES_HM ? ', the HM is used up' : ', the HM stays'})`, { hmTeach: { hm: 'strength', player: player.id, uid: mon.uid, species: mon.species } });
}
const TEACH_EN = {
  off: 'This game has no Strength',
  ai: 'Only a human player teaches Strength',
  phase: 'Finish the current step first',
  hm: 'Teaching Strength needs the HM Strength (the Safari Zone Warden in Fuchsia)',
  mon: 'That is not a Pokémon of your team',
  boxed: 'That Pokémon is in the Box — take it into the team first',
  species: 'That Pokémon cannot learn Strength',
  knows: 'That Pokémon knows Strength already',
  limit: 'No more Pokémon can learn Strength',
  actions: 'Not enough actions left this turn',
};
export const teachStrengthIllegalText = (state, player, uid) => teachStrengthBlockers(state, player, uid).map((b) => TEACH_EN[b.code]).join('; ') || 'Teaching Strength is not possible now';
