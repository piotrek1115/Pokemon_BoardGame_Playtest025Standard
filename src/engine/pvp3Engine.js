// F6 — PvP 3 vs 3, „Pojedynek 3 na 3” (owner GO 01.12.2026; rules.pvp3v3 'p1', a DEV pilot OFF in every set;
// design docs/design/PVP_3V3.md — the night-shift prototype duel3.js (pvp3v3 folder) wired into the game).
// The friendly duel's SECOND format beside today's 1v1 (engine/pvpEngine.js, rules.pvp 'v1' — called unchanged): a
// duel in progress decides by its shape — `format: '3v3'` here, anything else the 1v1's.
//
// Stages of state.pvp (format '3v3'):
//   ask      pvpChallenge {with, choice: '3v3'} (the player whose turn it is; free; one challenge a turn — the 1v1's
//            `turn.dueled`) → the challenged player: pvpAccept {by} — or either side pvpCancel. BOTH agree.
//   lineup   each side builds its line-up of exactly 3 healthy TEAM Pokémon in order (pvpPick {by, target} appends,
//            pvpUnpick {by, target} takes back); pvpReady {by} locks it (final). The log never names a species before
//            both are locked (the table shows a locked side face down). pvpCancel is open until both are locked.
//   fight    the side whose move it is: pvpAttack {by} (combatEngine.performAttack — the battle resolver every battle
//            uses, Combat 2.2 frozen: the attacker's own d6 + attack + type → damage) · pvpMove {by} (its signature move,
//            once per duel per Pokémon — rules.signatureMoves, as the 1v1) · pvpYield {by}. Sides alternate.
//   sendIn   the side whose Pokémon fainted PICKS its next one from its own locked line-up (pvpSendIn {by, target}) —
//            never chosen automatically — or yields. Then that side moves (the newcomer moves first).
// The end: a side with no healthy line-up member left loses (or it yields). FRIENDLY: no EXP / Growth, no money, no items,
// no capture, no trait; every line-up Pokémon gets back exactly the HP it had before the duel. Nothing outside
// stats.pvp changes (+ stats.pvp.byFormat['3v3']); the anti-farm (one qualified win per opponent per week) is the 1v1's.
// Initiative as 1v1: a ⚡ First Strike lead against a lead without it moves first, otherwise the CHALLENGED side.
// Dice: the duel's own seeded stream (state.pvp.rng, made from the game's seed when the duel starts) — a duel never
// shifts the world's dice; the physical die of the attacking player and the debug forced rolls work as in every battle.
// Everything lives in state.pvp (plain JSON): a save in any stage resumes it exactly; a replay rebuilds it.
import { getSpecies } from '../data/pokemon.js';
import { log } from './log.js';
import { createRng } from './rng.js';
import { moveReady, performAttack } from './combatEngine.js';
import { hasFirstStrike } from './initiativeEngine.js';
import { duelPartners } from './pvpEngine.js';

export const FORMAT3 = '3v3';
export const SIZE3 = 3;
// The pilot acts only with the duel itself on (the ?dev=pvp3v3 token turns pvp 'v1' on with it).
export const usesPvp3 = (config) => config?.rules?.pvp3v3 === 'p1' && config.rules.pvp === 'v1';
export const is3v3 = (d) => d?.format === FORMAT3;
const DUEL_ACTIONS3 = new Set(['pvpUnpick', 'pvpReady', 'pvpSendIn']);

const byId = (state, id) => state.players.find((p) => p.id === id);
const healthy = (p) => p.team.filter((m) => m.hp > 0);
const other = (d, id) => (id === d.a ? d.b : d.a);
const mon = (state, id, uid) => byId(state, id)?.team.find((m) => m.uid === uid) ?? null;
const name = (m) => getSpecies(m.species).name;
const pvpStats = (p) => (p.stats.pvp ??= { duels: 0, wins: 0, losses: 0, qualifiedWins: 0, lastQualified: {} });

// Line-up members of `id` that can still fight (not fainted in this duel).
export function remaining(state, d, id) {
  return d.lineup[id].filter((uid) => (mon(state, id, uid)?.hp ?? 0) > 0);
}

// The players the current player may challenge to a 3v3 now: exactly the 1v1's partners (two HUMAN players at the same
// place, a quiet turn, one challenge a turn) where BOTH have 3 healthy TEAM Pokémon (Oak's Box never counts).
export function partners3(state) {
  if (!usesPvp3(state.config)) return [];
  const list = duelPartners(state);
  if (!list.length) return [];
  const me = state.players[state.turn.playerIndex];
  if (healthy(me).length < SIZE3) return [];
  return list.filter((p) => healthy(p).length >= SIZE3);
}

// The 3v3 challenges beside the 1v1's (getLegalActions, a quiet turn) — [] in a game without the pilot.
export function challenges3(state) {
  return partners3(state).map((p) => ({ type: 'pvpChallenge', with: p.id, choice: FORMAT3 }));
}

// The legal actions of an open 3v3 duel.
export function actions3(state) {
  const d = state.pvp;
  if (!is3v3(d)) return [];
  if (d.stage === 'ask') return [{ type: 'pvpAccept', by: d.b }, { type: 'pvpCancel' }];
  if (d.stage === 'lineup') {
    const out = [{ type: 'pvpCancel' }];
    for (const id of [d.a, d.b]) {
      if (d.ready[id]) continue;
      const line = d.lineup[id];
      if (line.length < SIZE3) for (const m of healthy(byId(state, id))) if (!line.includes(m.uid)) out.push({ type: 'pvpPick', by: id, target: m.uid });
      for (const uid of line) out.push({ type: 'pvpUnpick', by: id, target: uid });
      if (line.length === SIZE3) out.push({ type: 'pvpReady', by: id });
    }
    return out;
  }
  if (d.stage === 'sendIn') {
    const id = d.next;
    return [...remaining(state, d, id).map((uid) => ({ type: 'pvpSendIn', by: id, target: uid })), { type: 'pvpYield', by: id }];
  }
  const mover = mon(state, d.next, d.active[d.next]);
  return [{ type: 'pvpAttack', by: d.next }, ...(moveReady(state.config, mover, d.used) ? [{ type: 'pvpMove', by: d.next }] : []), { type: 'pvpYield', by: d.next }];
}

// Is this action the 3v3's (not the 1v1's)? A challenge by its choice, the rest by the open duel's shape.
export function routes3(state, action) {
  if (action.type === 'pvpChallenge') return action.choice === FORMAT3;
  return is3v3(state.pvp) || DUEL_ACTIONS3.has(action.type);
}

export function challenge3(state, withId) {
  const me = state.players[state.turn.playerIndex];
  state.turn.dueled = true; // one challenge per turn of the challenger, answered or not (shared with the 1v1)
  state.pvp = {
    format: FORMAT3, a: me.id, b: withId, place: me.location, stage: 'ask',
    lineup: { [me.id]: [], [withId]: [] }, ready: { [me.id]: false, [withId]: false },
    hp: {}, active: { [me.id]: null, [withId]: null }, next: null, used: [], guard: null, attacks: 0,
  };
  log(state, 'action', `⚔️ ${me.name} challenges ${byId(state, withId).name} to a TEAM duel (3 vs 3).`, { pvp: { event: 'challenge', a: me.id, b: withId, format: FORMAT3 } });
}

export function accept3(state) {
  const d = state.pvp;
  d.stage = 'lineup';
  log(state, 'action', `⚔️ ${byId(state, d.b).name} accepts — each picks 3 Pokémon, the first one starts.`, { pvp: { event: 'accept', format: FORMAT3 } });
}

export function cancel3(state) {
  const d = state.pvp;
  state.pvp = null;
  log(state, 'action', `⚔️ No team duel between ${byId(state, d.a).name} and ${byId(state, d.b).name} — nothing changes.`, { pvp: { event: 'cancel', format: FORMAT3 } });
}

// Line-up building: the log never names the species before both sides are locked (the other side may look).
export function pick3(state, by, uid) {
  const d = state.pvp;
  d.lineup[by].push(uid);
  log(state, 'action', `⚔️ ${byId(state, by).name} picks a Pokémon (${d.lineup[by].length}/${SIZE3}).`, { pvp: { event: 'pick', by, count: d.lineup[by].length, format: FORMAT3 } });
}

export function unpick3(state, by, uid) {
  const d = state.pvp;
  d.lineup[by] = d.lineup[by].filter((x) => x !== uid);
  log(state, 'action', `⚔️ ${byId(state, by).name} takes a Pokémon back (${d.lineup[by].length}/${SIZE3}).`, { pvp: { event: 'unpick', by, count: d.lineup[by].length, format: FORMAT3 } });
}

export function ready3(state, by) {
  const d = state.pvp;
  d.ready[by] = true;
  log(state, 'action', `⚔️ ${byId(state, by).name} is ready.`, { pvp: { event: 'ready', by, format: FORMAT3 } });
  if (d.ready[d.a] && d.ready[d.b]) start3(state);
}

function start3(state) {
  const d = state.pvp;
  for (const id of [d.a, d.b]) for (const uid of d.lineup[id]) d.hp[uid] = mon(state, id, uid).hp; // given back after the duel
  for (const id of [d.a, d.b]) d.active[id] = d.lineup[id][0];
  // the duel's own dice: made from the game's seed at this step of the history (a replay makes the same)
  d.rng = createRng(`${state.seed}:pvp3:${state.history.length}`);
  const la = mon(state, d.a, d.active[d.a]);
  const lb = mon(state, d.b, d.active[d.b]);
  const qa = hasFirstStrike(la, state.config);
  const qb = hasFirstStrike(lb, state.config);
  d.next = qa && !qb ? d.a : d.b; // as 1v1: ⚡ against no ⚡, else the challenged side
  d.stage = 'fight';
  for (const id of [d.a, d.b]) {
    const s = pvpStats(byId(state, id));
    s.duels += 1;
    (s.byFormat ??= {})[FORMAT3] = (s.byFormat[FORMAT3] ?? 0) + 1;
  }
  const team = (id) => d.lineup[id].map((uid) => name(mon(state, id, uid))).join(' → ');
  log(state, 'action', `⚔️ Team duel! ${byId(state, d.a).name}: ${team(d.a)} · ${byId(state, d.b).name}: ${team(d.b)} — ${byId(state, d.next).name} moves first${qa !== qb ? ' (⚡)' : ''}.`, {
    pvp: { event: 'start', format: FORMAT3, first: d.next, quick: qa !== qb, lineup: { [d.a]: [...d.lineup[d.a]], [d.b]: [...d.lineup[d.b]] } },
  });
}

// The battle resolver on the duel's own stream: the world's dice (state.rng) are never drawn by a 3v3.
function onDuelDice(state, fn) {
  const world = state.rng;
  state.rng = state.pvp.rng;
  try {
    return fn();
  } finally {
    state.rng = world;
  }
}

// One attack of the side whose move it is (`withMove`: its signature move — +N, drain, or a guard against the foe's
// next attack — exactly as the 1v1 duel uses them).
export function attack3(state, by, withMove = false) {
  const d = state.pvp;
  const foe = other(d, by);
  const mine = mon(state, by, d.active[by]);
  const theirs = mon(state, foe, d.active[foe]);
  const move = withMove ? moveReady(state.config, mine, d.used) : null;
  if (move) {
    d.used.push(mine.uid);
    log(state, 'combat', `✨ ${name(mine)} uses ${move.name}!`, { sigMove: { uid: mine.uid, move: move.id, species: mine.species, pvp: true } });
  }
  const guard = d.guard?.uid === theirs.uid ? d.guard : null; // the foe's guard from its last move
  if (guard) d.guard = null;
  const mods = { ...(move?.effect.kind === 'attack' ? { bonus: move.effect.bonus, label: move.pl } : {}), ...(guard ? { reduce: guard.reduce, guardLabel: guard.label } : {}) };
  const hit = onDuelDice(state, () => performAttack(state, mine, theirs, 'player', { pvp: true, format: FORMAT3 }, Object.keys(mods).length ? mods : null));
  if (move?.effect.kind === 'drain' && hit.damage) mine.hp = Math.min(mine.maxHp, mine.hp + hit.damage);
  if (move?.effect.kind === 'guard') d.guard = { uid: mine.uid, reduce: move.effect.reduce, label: move.pl };
  d.attacks += 1;
  d.next = foe; // alternation never breaks
  if (theirs.hp > 0) return;
  if (d.guard?.uid === theirs.uid) d.guard = null;
  const left = remaining(state, d, foe);
  log(state, 'combat', `⚔️ ${name(theirs)} is out of the duel — ${byId(state, foe).name} has ${left.length} left.`, { pvp: { event: 'faint', by: foe, uid: theirs.uid, species: theirs.species, left: left.length, format: FORMAT3 } });
  if (!left.length) endDuel3(state, by, false);
  else d.stage = 'sendIn';
}

// After a KO: the player picks who comes next (from the locked line-up); that side moves next.
export function sendIn3(state, by, uid) {
  const d = state.pvp;
  d.active[by] = uid;
  d.stage = 'fight';
  d.next = by;
  const m = mon(state, by, uid);
  log(state, 'action', `⚔️ ${byId(state, by).name} sends in ${name(m)}!`, { pvp: { event: 'sendIn', by, uid, species: m.species, format: FORMAT3 } });
}

export function yield3(state, by) {
  log(state, 'action', `⚔️ ${byId(state, by).name} gives up the team duel.`, { pvp: { event: 'yield', by, format: FORMAT3 } });
  endDuel3(state, other(state.pvp, by), true);
}

function endDuel3(state, winnerId, yielded) {
  const d = state.pvp;
  const loserId = other(d, winnerId);
  const ws = pvpStats(byId(state, winnerId));
  const ls = pvpStats(byId(state, loserId));
  ws.wins += 1;
  ls.losses += 1;
  const qualified = !yielded && ws.lastQualified[loserId] !== state.turn.round;
  if (qualified) {
    ws.qualifiedWins += 1;
    ws.lastQualified[loserId] = state.turn.round;
  }
  for (const id of [d.a, d.b]) for (const uid of d.lineup[id]) {
    const m = mon(state, id, uid);
    if (m && Object.hasOwn(d.hp, uid)) m.hp = d.hp[uid]; // friendly: every line-up Pokémon as before the duel
  }
  state.pvp = null;
  log(state, 'action', `⚔️ ${byId(state, winnerId).name} wins the team duel${qualified ? '' : yielded ? ' (given up — not counted)' : ' (not counted again this week)'}! Every Pokémon is back to how it was.`, {
    pvp: { event: 'end', format: FORMAT3, winner: winnerId, loser: loserId, qualified, yielded, attacks: d.attacks },
  });
}

export const HANDLERS3 = {
  pvpChallenge: (state, a) => challenge3(state, a.with),
  pvpAccept: (state) => accept3(state),
  pvpCancel: (state) => cancel3(state),
  pvpPick: (state, a) => pick3(state, a.by, a.target),
  pvpUnpick: (state, a) => unpick3(state, a.by, a.target),
  pvpReady: (state, a) => ready3(state, a.by),
  pvpAttack: (state, a) => attack3(state, a.by),
  pvpMove: (state, a) => attack3(state, a.by, true),
  pvpSendIn: (state, a) => sendIn3(state, a.by, a.target),
  pvpYield: (state, a) => yield3(state, a.by),
};

// Why a 3v3 action is refused now (turnEngine.explainIllegal; English, as the engine's other answers). null = not ours.
export function explain3(state, action) {
  if (!usesPvp3(state.config)) return action.choice === FORMAT3 || DUEL_ACTIONS3.has(action.type) ? 'This game has no 3 vs 3 duel' : null;
  const d = state.pvp;
  if (action.type === 'pvpChallenge' && action.choice === FORMAT3) {
    if (d) return 'A duel is already open';
    if (state.turn.dueled) return 'One duel challenge per turn';
    const p = byId(state, action.with);
    const me = state.players[state.turn.playerIndex];
    if (!p || p.id === me.id || p.controller === 'ai' || me.controller === 'ai') return 'A 3 vs 3 duel is for two human players';
    if (p.location !== me.location) return `${p.name} is not here — a duel needs both players at the same place`;
    if (healthy(me).length < SIZE3 || healthy(p).length < SIZE3) return 'A 3 vs 3 duel needs 3 healthy Pokémon in BOTH teams (Oak’s Box does not count) — a 1 vs 1 duel is still possible';
    return 'A duel needs a quiet moment of your turn (no battle, trade or choice waiting)';
  }
  if (!is3v3(d)) return DUEL_ACTIONS3.has(action.type) ? 'No 3 vs 3 duel is open' : null;
  if (action.type === 'pvpChallenge') return 'A duel is already open';
  if (action.type === 'pvpAccept') return d.stage === 'ask' ? `Only ${byId(state, d.b).name} (the challenged player) answers` : 'The duel was already accepted';
  if (action.type === 'pvpCancel') return 'Too late to call it off: both line-ups are locked — giving up is still possible';
  if (['pvpPick', 'pvpUnpick', 'pvpReady'].includes(action.type)) {
    if (d.stage !== 'lineup') return d.stage === 'ask' ? 'The challenged player answers first' : 'The line-ups are locked';
    if (![d.a, d.b].includes(action.by)) return 'Only the two duelling players pick';
    if (d.ready[action.by]) return `${byId(state, action.by).name} is ready — a locked line-up does not change`;
    if (action.type === 'pvpReady') return `Pick exactly ${SIZE3} Pokémon first`;
    if (action.type === 'pvpUnpick') return 'That Pokémon is not in the line-up';
    return d.lineup[action.by].length >= SIZE3 ? `A line-up has exactly ${SIZE3} Pokémon — take one back first` : 'Only a healthy Pokémon of your own TEAM, once (Oak’s Box does not count)';
  }
  if (action.type === 'pvpSendIn') {
    if (d.stage !== 'sendIn') return 'Nobody needs to send in a Pokémon now';
    if (action.by !== d.next) return `${byId(state, d.next).name} chooses who comes in`;
    return 'Only a healthy Pokémon of the locked line-up comes in';
  }
  if (['pvpAttack', 'pvpMove', 'pvpYield'].includes(action.type)) {
    if (d.stage === 'sendIn') return action.type === 'pvpYield' && action.by !== d.next ? `${byId(state, d.next).name} chooses first` : `${byId(state, d.next).name} picks who comes in first`;
    if (d.stage !== 'fight') return 'The duel has not started yet';
    if (action.by !== d.next) return `It is ${byId(state, d.next).name}'s move`;
    return action.type === 'pvpMove' ? 'The signature move is not ready (once per duel per Pokémon)' : 'Not possible now';
  }
  return 'Only the duel’s own steps until it ends';
}

// For the table: what each side shows — kid-simple: three tokens per side (a fainted one greyed, the fighting one marked);
// a side's picks stay face down for the other until both are locked (`hidden`).
export function duelView3(state) {
  const d = state.pvp;
  if (!is3v3(d)) return null;
  const started = d.stage === 'fight' || d.stage === 'sendIn';
  const side = (id) => ({
    id,
    ready: d.ready[id],
    picked: d.lineup[id].length,
    active: d.active[id],
    left: started ? remaining(state, d, id).length : d.lineup[id].length,
    tokens: d.lineup[id].map((uid) => ({ uid, species: mon(state, id, uid)?.species ?? null, out: started && (mon(state, id, uid)?.hp ?? 0) <= 0, active: d.active[id] === uid })),
  });
  return { stage: d.stage, next: d.next, started, a: side(d.a), b: side(d.b) };
}

// The default suggestion after a KO (the table may mark it) — never applied by itself.
export function suggestedSendIn(state) {
  const d = state.pvp;
  return is3v3(d) && d.stage === 'sendIn' ? remaining(state, d, d.next)[0] ?? null : null;
}
