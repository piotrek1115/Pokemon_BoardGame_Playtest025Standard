// TM-4 — a new move at evolution (rules.evoMoves 'a1', a DEV pilot, OFF in every set; ?dev=evomove — with combatMoves
// 'mvp1'). DECIDED by Piotr 12.11.2026: policy A of docs/ROADMAP_KANTO_SYSTEMS.md (DQ-133 Q4) — EVOLVING offers one move:
// for the slot the Pokémon still lacks (Special first, then Powerful), one of the NEW form's options of that slot
// (src/combat2/knownMoves.js evolutionLearnOffer — the same learnsets as everything else). Nothing is ever replaced: a
// Pokémon with both slots filled gets no offer. Combat 2.2 is not touched — it only reads `mon.moves`.
//
//   the offer   stored ON THE INSTANCE: `mon.evoOffer = { slot, options }` — written when a HUMAN player's Pokémon evolves
//               (evolutionEngine, only in such a game; never for the AI, which never learns this way — AI v2e frozen, so
//               an AI-only game plays the same with the switch ON or OFF). A later evolution writes its own (or removes it
//               when no slot is free); it travels with the instance (team, Box, trade) like `mon.moves`.
//   the action  `{ type: 'evoMove', target, choice }` (`choice` = the move — a field the history keeps) — FREE (no action, no battle, like a TM: a Fly turn stays whole): the
//               move into the empty slot, the offer gone. Only a Pokémon of the active team, on the owner's turn, outside
//               a battle or a choice. Any time later is fine — the offer waits.
//   the end     the offer also goes when its slot is filled another way (a TM — tmEngine.applyUseTm).
//   the log     English, with `{ evoOffer: { player, uid, species, slot } }` when offered and `{ evoMove: { player, uid,
//               species, move } }` when learned — the table says both in Polish (flow.js).
import { getSpecies } from '../data/pokemon.js';
import { anyMove, getAnyMove } from '../combat2/movesC23d.js';
import { canLearn, evolutionLearnOffer, knownMovesOf, learnMove } from '../combat2/knownMoves.js';
import { learnsetD2 } from '../combat2/learnsetsC23d.js';
import { log } from './log.js';
import { tmBusy } from './tmEngine.js';
import { usesDiversity, variantLearnset } from './combatMoves.js';

export const usesEvoMoves = (config) => config?.rules?.evoMoves === 'a1' && config.rules.combatMoves === 'mvp1';

// COMBAT 2.3 DIVERSITY (F9 'd2'): when both slots are filled, the evolution still offers the moves that are NEW in this form
// (its d2 options its previous form did not have — Charizard's Fire Blast, Venusaur's Solar Beam …), Powerful first, as a
// REPLACEMENT: the player picks one (`forget` = the move it lets go) or keeps the old move (`choice: 'keep'`). The offer
// waits like TM-4's; it is `{ slot, options, replace: true }` on the instance. Never in a game without the switch.
function replaceOfferD2(mon, fromId) {
  const now = learnsetD2(mon.species);
  const before = learnsetD2(fromId);
  const k = knownMovesOf(mon);
  for (const slot of ['powerful', 'special']) {
    const fresh = now[slot].filter((id) => !before[slot].includes(id) && k[slot] !== id);
    if (k[slot] && fresh.length) return { slot, options: fresh, replace: true };
  }
  return null;
}

// evolutionEngine, right after the species changed: the new form's offer for its owner (a human player), or none. `fromId`:
// the species it evolved from (F9 'd2' reads it for the replacement offer; nothing else does).
export function noteEvolutionOffer(state, player, mon, fromId = null) {
  if (!usesEvoMoves(state.config) || player.controller === 'ai') return;
  const offer = evolutionLearnOffer(mon, mon.species, variantLearnset(state.config)) // COMBAT 2.3 'l1' / F9 'd2': the variant's options
    ?? (usesDiversity(state.config) && fromId ? replaceOfferD2(mon, fromId) : null);
  if (!offer) {
    delete mon.evoOffer; // both slots filled: nothing to offer (an older offer of a filled slot goes too)
    return;
  }
  mon.evoOffer = { slot: offer.slot, options: offer.options, ...(offer.replace ? { replace: true } : {}) };
  log(state, 'evolution', `${getSpecies(mon.species).name} can learn a new ${offer.slot} move${offer.replace ? ' instead of its own' : ''} (free — any time on ${player.name}'s turn)`, {
    evoOffer: { player: player.id, uid: mon.uid, species: mon.species, slot: offer.slot, ...(offer.replace ? { replace: true } : {}) },
  });
}

// The moves this Pokémon is offered now (its slot still empty, each one it can learn) — none without an offer. `config`: the
// game's (COMBAT 2.3 'l1' reads its variant learnset; otherwise the shared one, as before).
export function evoOfferMoves(mon, config = null) {
  const o = mon?.evoOffer;
  if (!o) return [];
  const learnset = variantLearnset(config);
  if (o.replace) return o.options.filter((id) => canLearn(mon, id, { learnset, replace: true }).ok); // F9 'd2'
  if (knownMovesOf(mon)[o.slot]) return [];
  return o.options.filter((id) => canLearn(mon, id, { learnset }).ok);
}

// turnEngine.getLegalActions (the turn's free steps): one action per offered move × Pokémon of the active team. F9 'd2': a
// replacement names the move let go (`forget`) and there is one more — „keep the old move” (`choice: 'keep'`).
export function evoMoveActions(state, player) {
  if (!usesEvoMoves(state.config) || tmBusy(state)) return [];
  return player.team.flatMap((mon) => {
    const moves = evoOfferMoves(mon, state.config);
    if (!moves.length || !mon.evoOffer.replace) return moves.map((choice) => ({ type: 'evoMove', target: mon.uid, choice }));
    const forget = knownMovesOf(mon)[mon.evoOffer.slot];
    return [...moves.map((choice) => ({ type: 'evoMove', target: mon.uid, choice, ...(forget ? { forget } : {}) })), { type: 'evoMove', target: mon.uid, choice: 'keep' }];
  });
}

// The action (legal — turnEngine checked it): the move into its empty slot, the offer gone, one log line.
export function applyEvoMove(state, player, action) {
  const mon = player.team.find((m) => m.uid === action.target);
  if (action.choice === 'keep') { // F9 'd2': the old move stays, the offer is gone
    const kept = knownMovesOf(mon)[mon.evoOffer.slot];
    delete mon.evoOffer;
    log(state, 'action', `${player.name}'s ${getSpecies(mon.species).name} keeps ${getAnyMove(kept).name} (no new move)`, {
      evoMove: { player: player.id, uid: mon.uid, species: mon.species, move: null, kept },
    });
    return;
  }
  const r = learnMove(mon, action.choice, { via: 'growth', learnset: variantLearnset(state.config), replace: Boolean(mon.evoOffer?.replace) });
  if (!r.ok) throw new Error(`evoMove: ${r.reason}`); // never: the action was legal
  delete mon.evoOffer;
  log(state, 'action', `${player.name}'s ${getSpecies(mon.species).name} learns ${getAnyMove(action.choice).name}${r.forgot ? ` and forgets ${getAnyMove(r.forgot).name}` : ''} (a move at evolution — free, no action)`, {
    evoMove: { player: player.id, uid: mon.uid, species: mon.species, move: action.choice, ...(r.forgot ? { forgot: r.forgot } : {}) },
  });
}

// explainIllegal (English, like the engine's other answers): why this evoMove is not possible now.
export function evoMoveIllegalText(state, player, action) {
  if (!usesEvoMoves(state.config)) return 'This game teaches no move at evolution';
  if (tmBusy(state)) return 'Finish the current step first — a new move is learned on your turn, outside a battle';
  const mon = player.team.find((m) => m.uid === action.target);
  if (!mon) return `Only a Pokémon of your active team (not in the Box) learns it — ${action.target} is not there`;
  const name = getSpecies(mon.species).name;
  if (!mon.evoOffer) return `${name} has no new move waiting — a move is offered when a Pokémon evolves`;
  if (action.choice === 'keep') return `${name} has no new move to turn down — „keep” is for a move offered instead of its own`;
  if (!mon.evoOffer.replace && knownMovesOf(mon)[mon.evoOffer.slot]) return `${name} already has a move in that slot`;
  return `${name} cannot learn ${anyMove(action.choice)?.name ?? action.choice} now — choose one of the offered moves`;
}
