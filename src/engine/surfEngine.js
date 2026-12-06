// SURF-1 — „Surf” (rules.surf 's1', a DEV pilot; data/surf.js). One field ability, the shape of Fly (engine/flyEngine.js):
// the HM Surf (a key item), the Soul Badge and an awake capable Pokémon in the active team let the player use an edge that
// `requires: ['surf']` (data/travelConnections.js). It is a requirement of the ONE travel graph (engine/travelEngine.js
// missingRequirements), so every move, distance, illegal-move reason, mission destination and the board see it the same
// way — no new action, no new cost (an edge costs its 1 Move action), nothing else changes.
//
// DEC-04 A: today's sea loop keeps `canTravelWater` (the Soul Badge) alone — Surf is never asked there. No edge of any
// set needs Surf: the SURF-0 lanes (DEC-05, Piotr 12.11.2026: S1 + S2) are in the network `travelNetwork 'v3'`, which
// the Surf pilot turns on together with the ability (?dev=surf; ?dev=surfmap = the lanes alone, a viewing aid).
//
// The AI never gets the HM (aiEngine.chooseAction filters the HM's quest, as Fly's — AI v2e frozen), so it never meets a
// Surf edge it can use: an AI-only game plays the same with the switch ON or OFF.
import { SURF, SURF_TEACH } from '../data/surf.js';
import { getSpecies } from '../data/pokemon.js';
import { log } from './log.js';
import { knowsHm, teachActionsOf, teachBlockers, teachNow } from './hmTeach.js';
import { pickVersion } from '../rules.js';

export const usesSurf = (config) => config?.rules?.surf === 's1';
export const surfSpec = (config) => pickVersion(SURF, config.rules.surf, 'Surf rules');
// the HM's quest — the AI leaves it to the family
export const isSurfQuest = (id) => Object.values(SURF).some((v) => v.hmFrom === id);

export const hasSurfHm = (player, config) => Boolean(player.questBook?.keyItems.includes(surfSpec(config).hm));
export const hasSurfBadge = (player, config) => (player.badges ?? []).includes(surfSpec(config).badge);
const canLearn = (config, mon) => surfSpec(config).species.includes(mon.species);
// STAGE 5–6 D (rules.hmTeach 'h1'): only a Pokémon TAUGHT Surf carries (its knowledge, whatever its species now — CUT2's rule)
export const surfTeaches = (config) => usesSurf(config) && config.rules.hmTeach === 'h1';
export const knowsSurf = (mon) => knowsHm(mon, 'surf');
const canCarry = (config, mon) => (surfTeaches(config) ? knowsSurf(mon) : canLearn(config, mon));
export const SURF_KIND = Object.freeze({
  hm: 'surf',
  on: surfTeaches,
  spec: () => SURF_TEACH,
  hasHm: (player, config) => hasSurfHm(player, config),
  canLearn,
  dropHm: (player, config) => (player.questBook.keyItems = player.questBook.keyItems.filter((id) => id !== surfSpec(config).hm)),
});
export const teachSurfBlockers = (state, player, uid) => teachBlockers(state, player, uid, SURF_KIND);
export const teachSurfActions = (state, player) => teachActionsOf(state, player, SURF_KIND, 'teachSurf');
export function teachSurf(state, player, action) {
  const { mon } = teachNow(state, player, action.target, SURF_KIND);
  log(state, 'action', `🌊 ${player.name} teaches ${getSpecies(mon.species).name} Surf (HM Surf: free — no action, the HM stays)`, { hmTeach: { hm: 'surf', player: player.id, uid: mon.uid, species: mon.species } });
}
// the capable Pokémon that can swim now — awake, in the active team, in team order (the first one carries)
export const swimmers = (player, config) => (player.team ?? []).filter((m) => m.hp > 0 && canCarry(config, m));

// What stands between this player and a Surf edge, in a fixed order (the table says it in Polish):
//   'off'      this game has no Surf
//   'hm'       no HM Surf
//   'badge'    no Soul Badge
//   'pokemon'  no capable Pokémon awake in the team — `fainted` / `boxed`: one is, but fainted / in the Box
export function surfBlockers(player, config) {
  if (!usesSurf(config)) return [{ code: 'off' }];
  const out = [];
  if (!hasSurfHm(player, config)) out.push({ code: 'hm' });
  if (!hasSurfBadge(player, config)) out.push({ code: 'badge' });
  if (!swimmers(player, config).length) {
    const fainted = (player.team ?? []).filter((m) => canCarry(config, m)).map((m) => m.species);
    const boxed = (player.reserve ?? []).filter((m) => canCarry(config, m)).map((m) => m.species);
    if (surfTeaches(config) && !fainted.length && !boxed.length) out.push({ code: 'learn', pupils: (player.team ?? []).filter((m) => canLearn(config, m)).map((m) => m.species) }); // STAGE 5–6 D
    else out.push({ code: 'pokemon', fainted, boxed });
  }
  return out;
}

export const canSurf = (player, config) => usesSurf(config) && surfBlockers(player, config).length === 0;
