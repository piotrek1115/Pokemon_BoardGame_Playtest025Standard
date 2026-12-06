// STAGE 5–6 D (rules.barter 'b1', a DEV pilot; ChatGPT 27.11 15:07 item 5) — GIFTS AND BARTER of ordinary items and money
// between two HUMAN players standing at the same place (any place: the order asks for the same place and a legal turn),
// beside the Pokémon trade (tradeEngine.js, unchanged — that one keeps its Poké Stop).
//   barterOpen {with}                the player whose turn it is opens an exchange with another human player there (free)
//   barterGive {by, item}            `by` puts one more of `item` on its side ('money' = 1 💰, or an ordinary item id)
//   barterTakeBack {by, item}        `by` takes one of it back
//                                    (every change undoes both agreements: nobody agrees to an offer that changed)
//   barterAgree {by}                 each side agrees to the summary; the second agreement moves everything at once
//   barterCancel                     either side, any time before: nothing changes
// A gift is an exchange where one side gives nothing. Only what `player.items` / `pokeballs` / `money` hold can be given —
// never an HM or another key item (questBook.keyItems), a TM, a badge or a Pokémon (that is the trade). The transfer is
// ATOMIC and BALANCED: everything is checked again at the second agreement (enough of each thing, nothing negative) and
// moves in one step — nothing copied, nothing lost. No action is spent; one exchange per turn of the player who opens it.
// AI players never take part (the AI v2e never sees these actions: they are only offered to a human player's turn).
import { ITEMS } from '../data/items.js';
import { log } from './log.js';
import { currentPlayer } from './gameState.js';
import { addItem, itemCount } from './itemEngine.js';

export const usesBarter = (config) => config.rules.barter === 'b1';
const human = (p) => p.controller !== 'ai';
const byId = (state, id) => state.players.find((p) => p.id === id);
const MONEY = 'money';

// What a player can put on the table: money and every ordinary item it holds (balls, medicine, cures, stones).
export const giveable = (id) => id === MONEY || Boolean(ITEMS[id]);
const held = (p, id) => (id === MONEY ? p.money : itemCount(p, id));
const kinds = (p) => [MONEY, ...Object.keys(ITEMS).filter((id) => itemCount(p, id) > 0)];
const offerOf = (b, by) => b.give[by];
const offered = (b, by, id) => offerOf(b, by)[id] ?? 0;
const empty = (b) => Object.values(b.give).every((o) => Object.values(o).every((n) => n === 0));

// The players the current player may open an exchange with now.
export function barterPartners(state) {
  if (!usesBarter(state.config) || state.barter || state.trade || state.pvp || state.phase !== 'turn' || state.turn.bartered) return [];
  const me = currentPlayer(state);
  if (!human(me)) return [];
  return state.players.filter((p) => p.id !== me.id && human(p) && p.location === me.location);
}

export function barterActions(state) {
  if (!usesBarter(state.config)) return [];
  const b = state.barter;
  if (!b) return barterPartners(state).map((p) => ({ type: 'barterOpen', with: p.id }));
  const out = [{ type: 'barterCancel' }];
  for (const id of [b.a, b.b]) {
    const p = byId(state, id);
    for (const item of kinds(p)) if (held(p, item) > offered(b, id, item)) out.push({ type: 'barterGive', by: id, item });
    for (const [item, n] of Object.entries(offerOf(b, id))) if (n > 0) out.push({ type: 'barterTakeBack', by: id, item });
    if (!b.agree[id] && !barterProblem(state)) out.push({ type: 'barterAgree', by: id });
  }
  return out;
}

export function openBarter(state, withId) {
  const me = currentPlayer(state);
  state.barter = { a: me.id, b: withId, place: me.location, give: { [me.id]: {}, [withId]: {} }, agree: { [me.id]: false, [withId]: false } };
  log(state, 'action', `🎁 ${me.name} opens an exchange of items with ${byId(state, withId).name}.`, { barter: { event: 'open', a: me.id, b: withId } });
}

function change(state, by, item, delta) {
  const b = state.barter;
  const n = offered(b, by, item) + delta;
  if (n > 0) b.give[by][item] = n;
  else delete b.give[by][item];
  b.agree[b.a] = false;
  b.agree[b.b] = false;
}
export function barterGive(state, by, item) {
  change(state, by, item, +1);
  log(state, 'action', `🎁 ${byId(state, by).name} adds ${thingName(item)} (${offered(state.barter, by, item)}).`, { barter: { event: 'give', by, item, n: offered(state.barter, by, item) } });
}
export function barterTakeBack(state, by, item) {
  change(state, by, item, -1);
  log(state, 'action', `🎁 ${byId(state, by).name} takes back ${thingName(item)} (${offered(state.barter, by, item)}).`, { barter: { event: 'takeBack', by, item, n: offered(state.barter, by, item) } });
}

// Why the exchange cannot happen now (null when it can).
export function barterProblem(state) {
  const b = state.barter;
  if (!b) return 'no exchange';
  const a = byId(state, b.a);
  const c = byId(state, b.b);
  if (a.location !== b.place || c.location !== b.place) return 'both players must stand at the same place';
  if (empty(b)) return 'nothing is offered yet';
  for (const p of [a, c]) {
    for (const [item, n] of Object.entries(offerOf(b, p.id))) {
      if (!giveable(item) || !Number.isInteger(n) || n < 0) return `${p.name} cannot give that`;
      if (held(p, item) < n) return `${p.name} does not have that much any more`;
    }
  }
  return null;
}

export function barterAgree(state, by) {
  const b = state.barter;
  b.agree[by] = true;
  log(state, 'action', `🎁 ${byId(state, by).name} agrees.`, { barter: { event: 'agree', by } });
  if (b.agree[b.a] && b.agree[b.b]) transfer(state);
}

export function barterCancel(state) {
  const b = state.barter;
  state.barter = null;
  log(state, 'action', `🎁 The exchange between ${byId(state, b.a).name} and ${byId(state, b.b).name} is called off — nothing changes.`, { barter: { event: 'cancel' } });
}

function move(from, to, item, n) {
  if (item === MONEY) {
    from.money -= n;
    to.money += n;
  } else {
    addItem(from, item, -n);
    addItem(to, item, n);
  }
}

function transfer(state) {
  const b = state.barter;
  const problem = barterProblem(state); // checked again at the very moment of the exchange
  if (problem) throw new Error(`Exchange refused: ${problem}`);
  const a = byId(state, b.a);
  const c = byId(state, b.b);
  const gave = { [a.id]: { ...offerOf(b, a.id) }, [c.id]: { ...offerOf(b, c.id) } };
  for (const [item, n] of Object.entries(gave[a.id])) move(a, c, item, n);
  for (const [item, n] of Object.entries(gave[c.id])) move(c, a, item, n);
  for (const p of [a, c]) p.stats.barters = (p.stats.barters ?? 0) + 1;
  state.barter = null;
  state.turn.bartered = true; // one exchange per turn of the player who opens it
  const list = (o) => Object.entries(o).map(([item, n]) => `${n} × ${thingName(item)}`).join(', ') || 'nothing';
  log(state, 'action', `🎁 Exchange! ${a.name} gives ${list(gave[a.id])}; ${c.name} gives ${list(gave[c.id])}.`, { barter: { event: 'done', a: a.id, b: c.id, gave } });
}

const thingName = (item) => (item === MONEY ? 'money' : ITEMS[item]?.name ?? item);
