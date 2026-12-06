// FERRY-1 / WRLD-12 — „Prom S.S. Anne” (rules.ferry 'f1', a DEV pilot, OFF in every set; ?dev=ferry; data/ferry.js). With the
// S.S. Ticket (a lasting key item from Bill — the quest `ferry-ticket`) a player standing in a harbour sails to another one:
// the action { type: 'sail', to } costs ACTION_COST actions and the FARE in money, then the player ARRIVES exactly as a step
// on the map arrives (engine/arrivalEngine.js — visited, Vigilance, the quest book's / missions' / rumours' `arrive`, Team
// Rocket on arrival; turnEngine.dispatch then does what follows every action: the battle's first strike, the turn's end,
// achievements).
//
// THE BADGE GATE (owner, 01.12.2026: the standard variant must never bypass a Soul Badge requirement). The ferry is not an
// edge of the travel graph (it changes no distance, no AI path, no mission route); instead every voyage asks the graph: a
// harbour is OPEN to a player only while some ordinary road into it is (travelEngine.missingRequirements — the requirements of
// the ONE graph: today Cinnabar Island's two sea roads need the Soul Badge's water travel, `canTravelWater`). A leg sails only
// when BOTH its harbours are open. So the S.S. Anne reaches Cinnabar exactly when the sea does — never a badge earlier — and
// whatever gates a harbour later (a Surf variant, a new gate) gates its voyage the same way, with no change here. A harbour
// Team Rocket or a world incident closes takes no voyage (as Fly's landing, F5).
//
// The AI never sails and never takes the ticket's quest (it is `family` — questBookEngine.takeBlock; no voyage is offered to
// an AI seat), so an AI-only game plays the same with the switch ON or OFF (AI v2e untouched).
import { FERRY } from '../data/ferry.js';
import { getLocation } from '../data/locations.js';
import { pickVersion } from '../rules.js';
import { log } from './log.js';
import { arrive } from './arrivalEngine.js';
import { worldBlocks } from './graphEngine.js';
import { missingRequirements, networkNeighbors } from './travelEngine.js';

export const usesFerry = (config) => config?.rules?.ferry === 'f1';
export const ferrySpec = (config) => pickVersion(FERRY, config.rules.ferry, 'Ferry rules');
// the ticket's quest — a family quest (the AI is never offered it)
export const isFerryQuest = (id) => Object.values(FERRY).some((v) => v.ticketFrom === id);
export const hasTicket = (player, config) => usesFerry(config) && Boolean(player.questBook?.keyItems.includes(ferrySpec(config).ticket));
export const isPort = (config, id) => usesFerry(config) && ferrySpec(config).ports.includes(id);
// the harbours a voyage from `from` reaches (each leg both ways), in the data's order
export const portsFrom = (config, from) => ferrySpec(config).legs.filter((l) => l.includes(from)).map(([a, b]) => (a === from ? b : a));

// What a harbour asks of this player — exactly what entering it by the ordinary graph asks: [] when some road into it is open
// to them, else the capabilities still missing on the road that misses the fewest (e.g. ['canTravelWater'] for Cinnabar
// before the Soul Badge). Team Rocket's / an incident's closures are NOT a gate (see voyagesFrom: `closed`).
export function portGate(player, port, config) {
  let best = null;
  for (const n of networkNeighbors(port, config)) {
    const missing = missingRequirements(player, n, port, config);
    if (!missing.length) return [];
    if (!best || missing.length < best.length) best = missing;
  }
  return best ?? ['unreachable'];
}

// Every voyage from where the player stands: { to, gate: [missing capabilities of either harbour], closed: the harbour is
// closed now (Team Rocket / an incident), open: it sails now (as far as the harbours go — the turn's own blockers apart) }
export function voyagesFrom(state, player, from = player.location) {
  if (!isPort(state.config, from)) return [];
  const closedNow = worldBlocks(state)?.locations ?? [];
  return portsFrom(state.config, from).map((to) => {
    const gate = [...new Set([...portGate(player, from, state.config), ...portGate(player, to, state.config)])];
    const closed = closedNow.includes(to);
    return { to, gate, closed, open: !gate.length && !closed };
  });
}

// What stands in the way of a voyage now, in a fixed order (the table says it in Polish, explainIllegal in English):
//   'off'      this game has no ferry
//   'ai'       an AI seat never sails
//   'phase'    another step first (a battle, a choice, the shop, a trade)
//   'ticket'   no S.S. Ticket
//   'port'     not in a harbour (`ports`: where the harbours are)
//   'actions'  fewer actions left than a voyage costs (`need`, `left`)
//   'money'    less money than the fare (`fare`)
//   'legs'     in a harbour, but no voyage from here is open (`legs`: voyagesFrom — the Soul Badge, a closed harbour)
export function ferryBlockers(state, player) {
  if (!usesFerry(state.config)) return [{ code: 'off' }];
  if (player.controller === 'ai') return [{ code: 'ai' }];
  const spec = ferrySpec(state.config);
  const out = [];
  const busy = state.phase !== 'turn' || state.growthChoice || state.boxChoice || state.oakJobDraft || state.trade || state.barter || state.pvp || state.battlePrep;
  if (busy) out.push({ code: 'phase' });
  if (!hasTicket(player, state.config)) out.push({ code: 'ticket' });
  if (!spec.ports.includes(player.location)) out.push({ code: 'port', ports: [...spec.ports] });
  if (state.turn.actionsRemaining < spec.actionCost) out.push({ code: 'actions', need: spec.actionCost, left: state.turn.actionsRemaining });
  if ((player.money ?? 0) < spec.fare) out.push({ code: 'money', fare: spec.fare });
  const legs = voyagesFrom(state, player);
  if (legs.length && !legs.some((v) => v.open)) out.push({ code: 'legs', legs });
  return out;
}

export function ferryActions(state, player) {
  if (!usesFerry(state.config) || player.controller === 'ai' || ferryBlockers(state, player).length) return [];
  return voyagesFrom(state, player).filter((v) => v.open).map((v) => ({ type: 'sail', to: v.to }));
}

// The voyage (a legal action — turnEngine checked it): its cost, its log line, then the ordinary arrival.
export function sail(state, player, to) {
  const spec = ferrySpec(state.config);
  const from = player.location;
  state.turn.actionsRemaining -= spec.actionCost;
  player.money -= spec.fare;
  log(state, 'action', `⛴️ ${player.name} sails ${getLocation(from).name} → ${getLocation(to).name} on the S.S. Anne (S.S. Ticket: ${spec.actionCost} action${spec.actionCost === 1 ? '' : 's'}${spec.fare ? `, fare ${spec.fare} (money ${player.money})` : ''})`, { sail: { player: player.id, from, to, actions: spec.actionCost, fare: spec.fare } });
  arrive(state, player, to); // the ONE ordinary arrival — exactly what a step on the map does there
}

// explainIllegal (English, as the engine's other answers)
const CAP_EN = { canTravelWater: 'the Soul Badge (water travel)', surf: 'Surf', leagueBadges: 'the League badges', unreachable: 'a road in' };
const BLOCKER_EN = {
  off: () => 'This game has no ferry',
  ai: () => 'The AI never sails',
  phase: () => 'Finish the current step first',
  ticket: () => 'The ferry needs the S.S. Ticket (Bill, at his cottage)',
  port: () => 'The ferry sails only from a harbour: Vermilion City, Fuchsia City or Cinnabar Island',
  actions: (b) => `A voyage costs ${b.need} actions (${b.left} left)`,
  money: (b) => `A voyage costs ${b.fare} money`,
  legs: (b) => `No voyage from here is open: ${b.legs.map((v) => `${getLocation(v.to).name} ${v.closed ? 'is closed now' : `needs ${v.gate.map((c) => CAP_EN[c] ?? c).join(' + ')}`}`).join('; ')}`,
};
export function sailIllegalText(state, player, to) {
  const why = ferryBlockers(state, player).filter((b) => b.code !== 'legs').map((b) => BLOCKER_EN[b.code](b));
  if (why.length) return why.join('; ');
  let name = to;
  try {
    name = getLocation(to).name;
  } catch {
    return `Unknown location "${to}"`;
  }
  const v = voyagesFrom(state, player).find((x) => x.to === to);
  if (!v) return `The S.S. Anne does not sail from ${getLocation(player.location).name} to ${name}`;
  if (v.closed) return `${name} is closed now — the ferry cannot land there`;
  return `${name} needs ${v.gate.map((c) => CAP_EN[c] ?? c).join(' + ')} — the ferry never goes where the road does not`;
}
