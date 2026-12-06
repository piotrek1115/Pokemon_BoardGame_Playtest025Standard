// F7 — TRADING 2.0 „Wymiana 2.0” (rules.trading2 't1'; a DEV pilot, OFF in every set; ?dev=trading2). The Stage 8 B
// prototype of 14.10 (trading2/trade2.js in the prototype folder — it stays there, untouched and isolated; design
// docs/design/TRADING_2_0.md) wired into the game; rules as built:
// docs/design/TRADING2.md. A DEAL between two HUMAN players standing at the same place, on the turn of one of them:
// each side puts a BUNDLE on the table — any mix of
//   pokemon   up to 3 Pokémon instances (team or Oak's Box; never one away on Oak's research) — the whole instance moves
//   money     coins
//   items     ordinary items only: balls, medicine, cures, evolution stones (data/items.js ITEMS) — NEVER an HM, a TM, a key
//             item or a badge (they are not in the vocabulary, and a forged bundle with one is refused)
//   rumours   rumours this player heard (rules.rumours) — the receiver gets a COPY of the knowledge, the giver keeps it
// One side may give nothing: a GIFT (the receiver still agrees). Both agree to the SAME offer: ANY change by either side takes
// both agreements back. The second agreement settles the deal ATOMICALLY: everything is checked again, then everything
// moves in one engine step — or nothing moves at all (and turnEngine.dispatch keeps a snapshot for this one step too).
//   state.trade = { v: 2, a, b, place, give: { [a]: Bundle, [b]: Bundle }, agree: { [a], [b] }, rev }
//   Bundle      = { pokemon: [uid…≤3], money: int ≥ 0, items: { [itemId]: int ≥ 1 }, rumours: [rumourId…] }
// Actions (only keys turnEngine.normalizeAction keeps: with, by, target, item, choice):
//   tradeOpen {with}                                    the player whose turn it is, with a human player standing there (free)
//   tradeGive / tradeTakeBack {by, target}              one Pokémon onto / off the table
//   tradeGive / tradeTakeBack {by, item}                one more / one less of an item
//   tradeGive / tradeTakeBack {by, choice: 'money'}     one coin more / less
//   tradeGive / tradeTakeBack {by, choice: 'rumour:<id>'}  a rumour onto / off the table
//   tradeAgree {by}                                     offered only while validateTrade2 finds no problem
//   tradeCancel                                         either side, before the second agreement: nothing changes
// SUPERSEDES the 1:1 Pokémon trade (rules.trading 'v1') and the item / money exchange (rules.barter 'b1') in a game that has
// this switch: ONE panel („🔄 Wymiana”), never two competing ones — turnEngine offers neither tradeEngine's nor
// barterEngine's steps there. A game without the switch: those two exactly as before.
// Legends (rules.legendLimit 'l1' with the legend lines): no deal may leave a player HOLDING more than one legendary Pokémon,
// and a legend received in a deal counts for the catch limit too (legendEngine.legendLimitReached) — a deal never lets
// anybody past „one legend a player”. The world's owner follows the one instance (legendEngine.legendTraded).
// AI players never take part (only offered on a human turn, with a human partner; AI v2e untouched). No randomness.
import { ITEMS, ITEM_IDS, BALL_IDS } from '../data/items.js';
import { QUEST_BOOK_KEY_ITEMS } from '../data/questBook.js';
import { getSpecies } from '../data/pokemon.js';
import { log } from './log.js';
import { currentPlayer, markSeen } from './gameState.js';
import { addItem, itemCount } from './itemEngine.js';
import { openInWorld, rumourDef, usesRumours } from './rumourEngine.js';
import { questIdIn } from './questVersions.js';
import { objectiveProgress, objectiveTarget, questOf } from './questBookEngine.js';
import { LEGEND_LIMIT, legendTraded, legendsHeldBy, usesLegendLimit } from './legendEngine.js';

// PROVISIONAL (Piotr's open questions, docs/design/TRADING2.md §10): the policy of this pilot.
export const TRADE2 = Object.freeze({
  maxPokemonPerSide: 3, // the owner's spec: up to three Pokémon a side
  questPolicy: 'warn', // a Pokémon / item an open quest step needs may go — with a warning on the table ('block': refused)
  rumourWhen: 'known', // any rumour the giver heard ('open': only while it is open in the world)
});

export const TRADE2_ACTIONS = Object.freeze(['tradeOpen', 'tradeGive', 'tradeTakeBack', 'tradeAgree', 'tradeCancel']);
export const usesTrading2 = (config) => config?.rules?.trading2 === 't1';
export const isTrade2 = (state) => state.trade?.v === 2;
export const emptyBundle = () => ({ pokemon: [], money: 0, items: {}, rumours: [] });
export const bundleEmpty = (g) => !g.pokemon.length && !g.money && !Object.values(g.items).some((n) => n > 0) && !g.rumours.length;
const human = (p) => Boolean(p) && p.controller !== 'ai';
const byId = (state, id) => state.players.find((p) => p.id === id);
export const owned = (p) => [...p.team, ...(p.reserve ?? [])];
const otherSide = (t, id) => (id === t.a ? t.b : t.a);
const taken = (player, questId) => Object.keys(player.questRecords?.occ ?? {}).some((occ) => occ.startsWith(`${questId}#`));
const policyOf = (policy) => ({ ...TRADE2, ...policy });

// ---- opening ------------------------------------------------------------------------------------------------------------

// The players the current player may open a deal with now: a quiet moment of a HUMAN player's turn (no battle, event, shop,
// Box choice, Oak's draft, duel, lead pick or other exchange open), one deal per turn of the player who opens it, a HUMAN
// partner at the same place (any place — like the barter it replaces).
export function trade2Partners(state) {
  if (!usesTrading2(state.config) || state.phase !== 'turn' || state.trade || state.barter || state.pvp || state.turn.traded) return [];
  if (state.encounter || state.growthChoice || state.boxChoice || state.oakJobDraft || state.battlePrep) return [];
  const me = currentPlayer(state);
  if (!human(me)) return [];
  return state.players.filter((p) => p.id !== me.id && human(p) && p.location === me.location);
}

export function openTrade2(state, withId) {
  const me = currentPlayer(state);
  state.trade = { v: 2, a: me.id, b: withId, place: me.location, give: { [me.id]: emptyBundle(), [withId]: emptyBundle() }, agree: { [me.id]: false, [withId]: false }, rev: 0 };
  log(state, 'action', `🔄 ${me.name} opens a trade with ${byId(state, withId).name}.`, { trade: { event: 'open', v: 2, a: me.id, b: withId } });
}

export function cancelTrade2(state) {
  const t = state.trade;
  state.trade = null;
  log(state, 'action', `🔄 The trade between ${byId(state, t.a).name} and ${byId(state, t.b).name} is called off — nothing changes.`, { trade: { event: 'cancel', v: 2 } });
}

// ---- the offer ----------------------------------------------------------------------------------------------------------

// Rumours `giver` could share with `receiver` now (a copy of the knowledge — never one the receiver knows or whose quest it
// took: no duplicate reward; never a world-unique opportunity).
export function shareableRumours(state, giver, receiver, policy = {}) {
  const pol = policyOf(policy);
  if (!usesRumours(state.config) || !giver?.rumours || !receiver?.rumours) return [];
  return Object.keys(giver.rumours.heard).filter((id) => {
    const def = rumourDef(id);
    if (!def || def.exclusive) return false;
    if (receiver.rumours.heard[id] || taken(receiver, questIdIn(state.config, def.quest)) || taken(receiver, def.quest)) return false;
    return pol.rumourWhen !== 'open' || openInWorld(state, id);
  });
}

// What a step does to the bundle: { kind, key } — kind 'pokemon' | 'item' | 'money' | 'rumour' (null: not a thing).
export function stepThing(action) {
  if (action.target !== undefined) return { kind: 'pokemon', key: action.target };
  if (action.item !== undefined) return { kind: 'item', key: action.item };
  if (action.choice === 'money') return { kind: 'money', key: 'money' };
  if (typeof action.choice === 'string' && action.choice.startsWith('rumour:')) return { kind: 'rumour', key: action.choice.slice(7) };
  return null;
}

// Every legal trade step now (the table lists them; isLegal compares keys as for every action). Without an open deal: the
// partners to open one with.
export function trade2Actions(state, policy = {}) {
  const pol = policyOf(policy);
  if (!usesTrading2(state.config)) return [];
  const t = state.trade;
  if (!t) return trade2Partners(state).map((p) => ({ type: 'tradeOpen', with: p.id }));
  if (t.v !== 2) return [];
  const out = [{ type: 'tradeCancel' }];
  for (const id of [t.a, t.b]) {
    const p = byId(state, id);
    const q = byId(state, otherSide(t, id));
    const g = t.give[id];
    if (g.pokemon.length < pol.maxPokemonPerSide) for (const m of owned(p)) if (!g.pokemon.includes(m.uid)) out.push({ type: 'tradeGive', by: id, target: m.uid });
    for (const uid of g.pokemon) out.push({ type: 'tradeTakeBack', by: id, target: uid });
    for (const item of ITEM_IDS) {
      if (itemCount(p, item) > (g.items[item] ?? 0)) out.push({ type: 'tradeGive', by: id, item });
      if ((g.items[item] ?? 0) > 0) out.push({ type: 'tradeTakeBack', by: id, item });
    }
    if (p.money > g.money) out.push({ type: 'tradeGive', by: id, choice: 'money' });
    if (g.money > 0) out.push({ type: 'tradeTakeBack', by: id, choice: 'money' });
    for (const r of shareableRumours(state, p, q, pol)) if (!g.rumours.includes(r)) out.push({ type: 'tradeGive', by: id, choice: `rumour:${r}` });
    for (const r of g.rumours) out.push({ type: 'tradeTakeBack', by: id, choice: `rumour:${r}` });
  }
  if (validateTrade2(state, pol).ok) for (const id of [t.a, t.b]) if (!t.agree[id]) out.push({ type: 'tradeAgree', by: id });
  return out;
}

// One step on the table: something added or taken back. EVERY change takes BOTH agreements back.
export function editTrade2(state, action) {
  const t = state.trade;
  const g = t.give[action.by];
  const thing = stepThing(action);
  const give = action.type === 'tradeGive';
  if (thing.kind === 'pokemon') g.pokemon = give ? [...g.pokemon, thing.key] : g.pokemon.filter((u) => u !== thing.key);
  else if (thing.kind === 'rumour') g.rumours = give ? [...g.rumours, thing.key] : g.rumours.filter((r) => r !== thing.key);
  else if (thing.kind === 'money') g.money += give ? 1 : -1;
  else {
    g.items[thing.key] = (g.items[thing.key] ?? 0) + (give ? 1 : -1);
    if (!g.items[thing.key]) delete g.items[thing.key];
  }
  t.agree[t.a] = false;
  t.agree[t.b] = false;
  t.rev += 1;
  const p = byId(state, action.by);
  const m = thing.kind === 'pokemon' ? owned(p).find((x) => x.uid === thing.key) : null;
  const what = m ? getSpecies(m.species).name : thing.kind === 'money' ? '1 💰' : thing.kind === 'rumour' ? 'a rumour' : ITEMS[thing.key]?.name ?? thing.key;
  log(state, 'action', `🔄 ${p.name} ${give ? 'puts' : 'takes back'} ${what}.`, { trade: { event: give ? 'give' : 'takeBack', v: 2, by: action.by, kind: thing.kind, key: thing.key, rev: t.rev } });
}

// ---- checks -------------------------------------------------------------------------------------------------------------

// The Pokémon instances a bundle gives, in the bundle's order (the order they take the receiver's free places).
const outgoing = (P, g) => g.pokemon.map((uid) => owned(P).find((m) => m.uid === uid)).filter(Boolean);

// Where every Pokémon would be after the deal. Incoming Pokémon take the places the outgoing ones leave (team slot → team
// slot, Box → Box — a 1:1 deal is exactly the v1 swap), then free team places (max), then the Box.
export function placeIncoming(team, reserve, leaving, incoming, maxTeam) {
  const queue = [...incoming];
  const nextTeam = [];
  const nextBox = [];
  for (const m of team) if (!leaving.has(m.uid)) nextTeam.push(m); else if (queue.length) nextTeam.push(queue.shift());
  for (const m of reserve) if (!leaving.has(m.uid)) nextBox.push(m); else if (queue.length) nextBox.push(queue.shift());
  for (const m of queue) (nextTeam.length < maxTeam ? nextTeam : nextBox).push(m);
  return { team: nextTeam, reserve: nextBox };
}

// An open quest step that needs what is leaving (a Pokémon type to SHOW, items to GIVE).
export function questNeeds(state, player, outgoingUids, outgoingItems) {
  const out = [];
  for (const a of player.questBook?.active ?? []) {
    const stage = questOf(a)?.stages?.[a.stage]; // a Living Kanto board card carries its own definition
    if (!stage) continue;
    stage.objectives.forEach((o, i) => {
      if (objectiveProgress(player, a, o, i) >= objectiveTarget(o)) return;
      if (o.kind === 'show') {
        const leaving = player.team.filter((m) => outgoingUids.has(m.uid) && getSpecies(m.species).types.some((ty) => o.types.includes(ty)));
        if (leaving.length) out.push({ code: 'questNeedsPokemon', by: player.id, occ: a.occ, uids: leaving.map((m) => m.uid) });
      }
      if (o.kind === 'give' && (outgoingItems[o.item] ?? 0) > 0 && itemCount(player, o.item) - outgoingItems[o.item] < o.count) {
        out.push({ code: 'questNeedsItem', by: player.id, occ: a.occ, item: o.item });
      }
    });
  }
  return out;
}

// Every reason the deal cannot be settled now (`problems`, the agreement is not offered) and what the players should hear
// first (`warnings`). Problem codes: noTrade · notHuman · notTogether · empty · duplicate · tooMany · notYours · badAmount ·
// notEnoughMoney · keyItem · notTradable · notEnoughItems · noRumours · notHeard · notShareable · noHealthyLeft · legendLimit
// (+ questNeedsPokemon / questNeedsItem with questPolicy 'block'). Warnings: questNeeds… · lastBall · gift.
export function validateTrade2(state, policy = {}) {
  const pol = policyOf(policy);
  const problems = [];
  const warnings = [];
  const t = state.trade;
  if (!t || t.v !== 2) return { ok: false, problems: [{ code: 'noTrade' }], warnings };
  const A = byId(state, t.a);
  const B = byId(state, t.b);
  if (!human(A) || !human(B)) return { ok: false, problems: [{ code: 'notHuman' }], warnings };
  if (A.location !== t.place || B.location !== t.place) problems.push({ code: 'notTogether' });
  if (bundleEmpty(t.give[A.id]) && bundleEmpty(t.give[B.id])) problems.push({ code: 'empty' });
  let pokemonOk = true;
  for (const [P, Q] of [[A, B], [B, A]]) {
    const g = t.give[P.id];
    const mine = new Set(owned(P).map((m) => m.uid));
    if (new Set(g.pokemon).size !== g.pokemon.length) { problems.push({ code: 'duplicate', by: P.id }); pokemonOk = false; }
    if (g.pokemon.length > pol.maxPokemonPerSide) problems.push({ code: 'tooMany', by: P.id });
    for (const uid of g.pokemon) if (!mine.has(uid)) { problems.push({ code: 'notYours', by: P.id, uid }); pokemonOk = false; }
    if (!Number.isInteger(g.money) || g.money < 0) problems.push({ code: 'badAmount', by: P.id, what: 'money' });
    else if (g.money > P.money) problems.push({ code: 'notEnoughMoney', by: P.id });
    for (const [id, n] of Object.entries(g.items)) {
      if (QUEST_BOOK_KEY_ITEMS[id]) problems.push({ code: 'keyItem', by: P.id, item: id });
      else if (!Object.hasOwn(ITEMS, id)) problems.push({ code: 'notTradable', by: P.id, item: id }); // an HM, a TM, a badge, anything not an ordinary item
      else if (!Number.isInteger(n) || n < 0) problems.push({ code: 'badAmount', by: P.id, item: id });
      else if (n > itemCount(P, id)) problems.push({ code: 'notEnoughItems', by: P.id, item: id });
    }
    if (new Set(g.rumours).size !== g.rumours.length) problems.push({ code: 'duplicate', by: P.id, what: 'rumour' });
    const shareable = new Set(shareableRumours(state, P, Q, pol));
    for (const id of g.rumours) {
      if (!usesRumours(state.config) || !P.rumours || !Q.rumours) problems.push({ code: 'noRumours', by: P.id });
      else if (!P.rumours.heard[id]) problems.push({ code: 'notHeard', by: P.id, rumour: id });
      else if (!shareable.has(id)) problems.push({ code: 'notShareable', by: P.id, rumour: id });
    }
    const balls = BALL_IDS.reduce((n, id) => n + itemCount(P, id), 0);
    const ballsOut = BALL_IDS.reduce((n, id) => n + (g.items[id] ?? 0), 0);
    if (balls > 0 && ballsOut >= balls) warnings.push({ code: 'lastBall', by: P.id });
  }
  if (pokemonOk) {
    const max = state.config.maxTeamSize ?? 6;
    for (const [P, Q] of [[A, B], [B, A]]) {
      const gP = t.give[P.id];
      const incoming = outgoing(Q, t.give[Q.id]);
      const next = placeIncoming(P.team, P.reserve ?? [], new Set(gP.pokemon), incoming, max);
      // as v1: a deal that takes a TEAM Pokémon away must leave a healthy one in the team (money, items, rumours and Box
      // Pokémon never black a player out)
      const teamLeaves = P.team.some((m) => gP.pokemon.includes(m.uid));
      if (teamLeaves && !next.team.some((m) => m.hp > 0)) problems.push({ code: 'noHealthyLeft', by: P.id });
      // KANTO 2.0 legend1 (when the game has it): nobody HOLDS more than one legend after the deal
      if (usesLegendLimit(state.config)) {
        const held = legendsHeldBy(P).filter((m) => !gP.pokemon.includes(m.uid)).length + incoming.filter((m) => getSpecies(m.species).legendary).length;
        if (held > LEGEND_LIMIT && incoming.some((m) => getSpecies(m.species).legendary)) problems.push({ code: 'legendLimit', by: P.id });
      }
      for (const need of questNeeds(state, P, new Set(gP.pokemon), gP.items)) (pol.questPolicy === 'block' ? problems : warnings).push(need);
    }
  }
  if (!problems.length && (bundleEmpty(t.give[A.id]) || bundleEmpty(t.give[B.id]))) warnings.push({ code: 'gift', by: bundleEmpty(t.give[A.id]) ? B.id : A.id });
  return { ok: problems.length === 0, problems, warnings };
}

// ---- agreement and the ATOMIC settlement --------------------------------------------------------------------------------

export function agreeTrade2(state, by, policy = {}) {
  const t = state.trade;
  t.agree[by] = true;
  log(state, 'action', `🔄 ${byId(state, by).name} agrees.`, { trade: { event: 'agree', v: 2, by, rev: t.rev } });
  if (!(t.agree[t.a] && t.agree[t.b])) return { ok: true, settled: false };
  const r = settleTrade2(state, policy);
  if (!r.ok) {
    // never half a deal: nothing moved, both agreements back, the table says why
    t.agree[t.a] = false;
    t.agree[t.b] = false;
    log(state, 'warn', `🔄 The trade cannot happen: ${r.problems.map((p) => p.code).join(', ')} — nothing changed.`, { trade: { event: 'refused', v: 2, problems: r.problems } });
  }
  return { ...r, settled: r.ok };
}

// Checks everything, then moves everything — or nothing. The only failure path returns before the first change.
export function settleTrade2(state, policy = {}) {
  const v = validateTrade2(state, policy);
  if (!v.ok) return { ok: false, problems: v.problems, warnings: v.warnings };
  const t = state.trade;
  const A = byId(state, t.a);
  const B = byId(state, t.b);
  const max = state.config.maxTeamSize ?? 6;
  const gA = t.give[A.id];
  const gB = t.give[B.id];
  const outA = outgoing(A, gA);
  const outB = outgoing(B, gB);
  const nextA = placeIncoming(A.team, A.reserve, new Set(gA.pokemon), outB, max);
  const nextB = placeIncoming(B.team, B.reserve, new Set(gB.pokemon), outA, max);
  // ---- from here on nothing can fail ----
  A.team.splice(0, A.team.length, ...nextA.team);
  A.reserve.splice(0, A.reserve.length, ...nextA.reserve);
  B.team.splice(0, B.team.length, ...nextB.team);
  B.reserve.splice(0, B.reserve.length, ...nextB.reserve);
  A.money += gB.money - gA.money;
  B.money += gA.money - gB.money;
  for (const id of new Set([...Object.keys(gA.items), ...Object.keys(gB.items)])) {
    const delta = (gB.items[id] ?? 0) - (gA.items[id] ?? 0);
    if (delta) {
      addItem(A, id, delta);
      addItem(B, id, -delta);
    }
  }
  for (const [from, to, g] of [[A, B, gA], [B, A, gB]]) for (const id of g.rumours) to.rumours.heard[id] = { week: state.turn.round, from: `trade:${from.id}` }; // a copy: `from` keeps it
  for (const [p, mons] of [[A, outB], [B, outA]]) for (const m of mons) {
    markSeen(p, m.species);
    if (!p.pokedex.caught.includes(m.species)) p.pokedex.caught.push(m.species); // as v1: a traded Pokémon is in the Pokédex
  }
  const exchange = !bundleEmpty(gA) && !bundleEmpty(gB) && (outA.length + outB.length) > 0;
  for (const p of [A, B]) {
    p.stats.deals = (p.stats.deals ?? 0) + 1;
    if (exchange) p.stats.trades = (p.stats.trades ?? 0) + 1; // GREAT TRADE keeps its meaning: a Pokémon exchange (a gift is a deal)
  }
  const gave = { [A.id]: structuredClone(gA), [B.id]: structuredClone(gB) };
  state.trade = null;
  state.turn.traded = true; // one deal per turn of the player who opened it (as v1)
  const list = (g, mons) => [...mons.map((m) => getSpecies(m.species).name), ...(g.money ? [`${g.money} 💰`] : []), ...Object.entries(g.items).map(([id, n]) => `${n}× ${ITEMS[id].name}`), ...(g.rumours.length ? [`${g.rumours.length} rumour(s)`] : [])].join(', ') || 'nothing';
  log(state, 'action', `🔄 Trade! ${A.name} gives ${list(gA, outA)} · ${B.name} gives ${list(gB, outB)}.`, {
    trade: { event: 'done', v: 2, a: A.id, b: B.id, give: gave, uids: [...outA, ...outB].map((m) => m.uid), exchange },
  });
  for (const [p, mons] of [[A, outB], [B, outA]]) for (const m of mons) legendTraded(state, m.uid, p.id); // DEC-01: a legend's owner follows its one instance
  return { ok: true, warnings: v.warnings };
}

// Why a trade step is refused now (turnEngine.explainIllegal) — in English, as the engine's other reasons.
export function trade2IllegalText(state, action) {
  if (!usesTrading2(state.config)) return 'This game has no Trading 2.0';
  const t = state.trade;
  if (action.type === 'tradeOpen') {
    if (t) return 'A trade is already open';
    if (state.turn.traded) return 'One trade per turn of the player who opens it';
    if (!human(currentPlayer(state))) return 'An AI player never trades';
    const p = byId(state, action.with);
    if (!p || !human(p)) return 'Trades are only between human players';
    if (p.location !== currentPlayer(state).location) return 'Both players must stand at the same place';
    return 'A trade can be opened only in a quiet moment of your turn';
  }
  if (!t || t.v !== 2) return 'No trade is open';
  if (action.type === 'tradeAgree') {
    if (t.agree[action.by]) return 'Already agreed — the other side agrees now';
    const v = validateTrade2(state);
    return v.ok ? 'Only the two players of the trade agree' : `The trade cannot happen: ${v.problems.map((p) => p.code).join(', ')}`;
  }
  if (action.by !== t.a && action.by !== t.b) return 'Only the two players of the trade change the offer';
  const thing = stepThing(action);
  if (!thing) return 'Put a Pokémon, an item, money or a rumour on the table';
  if (thing.kind === 'item' && !Object.hasOwn(ITEMS, thing.key)) return `${QUEST_BOOK_KEY_ITEMS[thing.key] ? 'A key item' : 'Only ordinary items (no HM, TM, key item or badge)'} cannot be traded`;
  if (thing.kind === 'pokemon' && action.type === 'tradeGive' && t.give[action.by].pokemon.length >= TRADE2.maxPokemonPerSide) return `At most ${TRADE2.maxPokemonPerSide} Pokémon a side`;
  if (action.type === 'tradeGive') return 'Only what you have, and only once (a rumour the other player does not know yet)';
  return 'That is not on the table';
}

// Totals a deal must CONSERVE (tests and tools): money, every item, every Pokémon uid / instance, key items, HMs / TMs /
// badges per player, and the rumours each player knows (rumours may only grow — copied, never moved).
export function trade2Totals(state) {
  const items = {};
  for (const p of state.players) for (const id of ITEM_IDS) items[id] = (items[id] ?? 0) + itemCount(p, id);
  return {
    money: state.players.reduce((n, p) => n + p.money, 0),
    items,
    uids: state.players.flatMap((p) => owned(p).map((m) => m.uid)).sort(),
    instances: Object.fromEntries(state.players.flatMap((p) => owned(p).map((m) => [m.uid, JSON.stringify(m)]))),
    keyItems: Object.fromEntries(state.players.map((p) => [p.id, [...(p.questBook?.keyItems ?? [])].sort()])),
    tms: Object.fromEntries(state.players.map((p) => [p.id, JSON.stringify(p.tms ?? null)])),
    badges: Object.fromEntries(state.players.map((p) => [p.id, [...p.badges].sort()])),
    heard: Object.fromEntries(state.players.map((p) => [p.id, Object.keys(p.rumours?.heard ?? {}).sort()])),
  };
}
