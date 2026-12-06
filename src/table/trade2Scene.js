// F7 TRADING 2.0 (rules.trading2 't1', the DEV pilot `trading2`, OFF in every set; docs/design/TRADING2.md): the table's side
// of „Wymiana 2.0”, kid-simple, one device for both players. Each side's column „<name> daje”: the Pokémon (a card with
// „➕ Daję” / „↩️ Zabieram”, up to 3), 💰 and the ordinary items with − / +, the rumours as 📜 toggles. On top: what goes
// where (both bundles in one line), ONE short line why the deal cannot happen yet — or what to know first (⚠️ a quest needs
// it, the last ball, 🎁 a gift) — and the two big „Zgoda” buttons (only while the deal is valid; any change takes both back).
// Nothing here decides a rule: every button is a legal action of turnEngine.getLegalActions (trade2Engine's steps).
import { getSpecies } from '../data/pokemon.js';
import { ITEMS } from '../data/items.js';
import { rumourDef } from '../engine/rumourEngine.js';
import { questIdIn } from '../engine/questVersions.js';
import { getLegalActions } from '../engine/turnEngine.js';
import { itemCount } from '../engine/itemEngine.js';
import { growthRules } from '../engine/growthEngine.js';
import { bundleEmpty, owned, validateTrade2 } from '../engine/trade2Engine.js';
import { actAttr, esc } from '../ui/dom.js';
import { itemIc, pokemonCard } from './cards.js';
import { avatarToken } from './tokens.js';
import { ITEM_PL } from './i18n.js';
import { QUESTBOOK_PL, placeName } from './content-pl.js';

const btn = (action, label, cls = '') => `<button class="${cls}" ${actAttr(action)}>${label}</button>`;

// One short line per problem (the first one is shown) — the engine's codes (trade2Engine.validateTrade2)
export const TRADE2_PROBLEM_PL = {
  empty: () => 'Połóżcie coś na stole.',
  notTogether: () => 'Oboje muszą stać w tym samym miejscu.',
  notHuman: () => 'Wymiana jest tylko między graczami przy stole.',
  notEnoughMoney: (n) => `${n} nie ma tyle pieniędzy.`,
  badAmount: (n) => `${n} nie ma tyle pieniędzy.`,
  notEnoughItems: (n) => `${n} nie ma tylu przedmiotów.`,
  keyItem: () => 'Przedmiotu z misji nie można oddać.',
  notTradable: () => 'HM, TM, przedmiotów z misji i odznak nie można oddać.',
  notYours: () => 'Każdy daje tylko swoje Pokémony.',
  duplicate: () => 'Każdy daje tylko swoje Pokémony.',
  tooMany: () => 'Najwyżej 3 Pokémony z każdej strony.',
  noHealthyLeft: (n) => `${n} zostałby bez zdrowego Pokémona w drużynie.`,
  noRumours: () => 'W tej grze nie ma plotek.',
  notHeard: (n) => `${n} nie zna tej plotki.`,
  notShareable: () => 'Tę plotkę druga strona już zna.',
  legendLimit: (n) => `${n} ma już legendę — najwyżej jedna na gracza.`,
  questNeedsPokemon: (n) => `${n}: ten Pokémon jest potrzebny do misji.`,
  questNeedsItem: (n) => `${n}: ten przedmiot jest potrzebny do misji.`,
};
export const TRADE2_WARNING_PL = {
  questNeedsPokemon: (n) => `⚠️ ${n}: ten Pokémon jest potrzebny do misji!`,
  questNeedsItem: (n) => `⚠️ ${n}: ten przedmiot jest potrzebny do misji!`,
  lastBall: (n) => `⚠️ ${n} oddaje ostatniego Poké Balla.`,
  gift: (n) => `🎁 To prezent od: ${n}.`,
};

const rumourLabel = (view, id) => {
  const def = rumourDef(id);
  const title = QUESTBOOK_PL[questIdIn(view.config, def?.quest)]?.title ?? QUESTBOOK_PL[def?.quest]?.title ?? 'Plotka';
  return `📜 ${esc(title)}${def ? ` <small>· ${esc(placeName(def.start))}</small>` : ''}`;
};
const itemLabel = (item) => (item === 'money' ? '💰 Pieniądze' : `${itemIc(item)} ${esc(ITEM_PL[item] ?? ITEMS[item]?.name ?? item)}`);

// What a bundle holds, in one short line of tokens (the summary on top)
export function bundleLine(view, id) {
  const t = view.trade;
  const g = t.give[id];
  const p = view.players.find((x) => x.id === id);
  const mons = g.pokemon.map((uid) => owned(p).find((m) => m.uid === uid)).filter(Boolean).map((m) => `<b>${esc(getSpecies(m.species).name)}</b>`);
  const items = Object.entries(g.items).filter(([, n]) => n > 0).map(([item, n]) => `${itemIc(item)} ${n}`);
  const parts = [...mons, ...(g.money ? [`💰 ${g.money}`] : []), ...items, ...g.rumours.map(() => '📜')];
  return parts.length ? parts.join(' · ') : '<span class="muted">nic</span>';
}

function side(view, legal, id) {
  const t = view.trade;
  const p = view.players.find((x) => x.id === id);
  const g = t.give[id];
  const find = (type, pred) => legal.find((a) => a.type === type && a.by === id && pred(a));
  // the Pokémon: the team first, then Oak's Box — the card and one button
  const card = (m) => {
    const on = g.pokemon.includes(m.uid);
    const back = on ? find('tradeTakeBack', (a) => a.target === m.uid) : null;
    const add = on ? null : find('tradeGive', (a) => a.target === m.uid);
    const where = p.team.includes(m) ? '' : '<small class="t2-where">Box</small>';
    return `<div class="pick t2-pick${on ? ' chosen' : ''}">${pokemonCard(m, { size: 's', growth: growthRules(view), family: true })}${where}${back ? btn(back, '↩️ Zabieram', 'mini ghost') : add ? btn(add, '➕ Daję', 'mini') : ''}</div>`;
  };
  const mons = owned(p);
  const pokemon = mons.length ? `<div class="pick-row t2-mons">${mons.map(card).join('')}</div>` : '';
  // money and the ordinary items: − n +
  const kinds = ['money', ...Object.keys(ITEMS).filter((k) => itemCount(p, k) > 0 || g.items[k])];
  const row = (item) => {
    const pick = (a) => (item === 'money' ? a.choice === 'money' : a.item === item);
    const add = find('tradeGive', pick);
    const back = find('tradeTakeBack', pick);
    const n = item === 'money' ? g.money : g.items[item] ?? 0;
    const has = item === 'money' ? p.money : itemCount(p, item);
    return `<div class="barter-row${n ? ' on' : ''}"><span class="barter-thing">${itemLabel(item)} <small class="muted">(masz ${has})</small></span>${back ? btn(back, '−', 'mini ghost') : '<span class="barter-gap"></span>'}<b class="barter-n">${n}</b>${add ? btn(add, '+', 'mini') : '<span class="barter-gap"></span>'}</div>`;
  };
  // the rumours this side may share (a copy — the giver keeps it) and those already on the table
  const rumourIds = [...new Set([...g.rumours, ...legal.filter((a) => a.type === 'tradeGive' && a.by === id && a.choice?.startsWith('rumour:')).map((a) => a.choice.slice(7))])];
  const rumours = rumourIds.map((r) => {
    const on = g.rumours.includes(r);
    const a = find(on ? 'tradeTakeBack' : 'tradeGive', (x) => x.choice === `rumour:${r}`);
    return a ? btn(a, `${on ? '✓ ' : ''}${rumourLabel(view, r)}`, `t2-rumour${on ? ' on' : ' ghost'}`) : '';
  }).join('');
  return `<div class="trade-side t2-side"><h3>${avatarToken(p, 'small')} ${esc(p.name)} daje</h3>${pokemon}<div class="barter-rows">${kinds.map(row).join('')}</div>${rumours ? `<div class="t2-rumours">${rumours}</div>` : ''}</div>`;
}

export function sceneTrade2(view) {
  const t = view.trade;
  const legal = getLegalActions(view);
  const name = (id) => esc(view.players.find((x) => x.id === id)?.name ?? id);
  const v = validateTrade2(view);
  const gift = [t.a, t.b].filter((id) => !bundleEmpty(t.give[id])).length === 1;
  const first = v.problems[0];
  const line = first
    ? `<p class="small center bad t2-problem">${esc((TRADE2_PROBLEM_PL[first.code] ?? (() => 'Tak się nie da.'))(first.by ? view.players.find((x) => x.id === first.by)?.name ?? '' : ''))}</p>`
    : v.warnings.length ? `<p class="small center t2-warn">${v.warnings.map((w) => esc((TRADE2_WARNING_PL[w.code] ?? (() => ''))(view.players.find((x) => x.id === w.by)?.name ?? ''))).join(' ')}</p>` : '';
  const agree = (id) => (t.agree[id] ? `<span class="tag ok">✓ ${name(id)} się zgadza</span>` : (legal.find((a) => a.type === 'tradeAgree' && a.by === id) ? btn({ type: 'tradeAgree', by: id }, `✓ ${name(id)}: zgoda`, 'primary') : ''));
  return `<div class="scene trade-scene t2-scene"><div class="scene-head"><span class="scene-tag">${esc(placeName(t.place))}</span><h2>${gift ? '🎁 Prezent' : '🔄 Wymiana'}</h2><span class="tag">bez akcji</span></div>
    <p class="trade-summary"><b>${name(t.a)}</b> daje ${bundleLine(view, t.a)} ↔ <b>${name(t.b)}</b> daje ${bundleLine(view, t.b)}</p>
    ${line}
    <div class="row center">${agree(t.a)}${agree(t.b)}${btn({ type: 'tradeCancel' }, 'Anuluj', 'ghost')}</div>
    <div class="trade-sides">${side(view, legal, t.a)}${side(view, legal, t.b)}</div>
    <p class="small center muted">Nic nie kosztuje. Każda zmiana — oboje zgadzają się jeszcze raz.</p></div>`;
}

// The banner after the second agreement (flow.js): who got what — from the deal as it stood before it settled
export function trade2ResultPl(before, after) {
  const t = before.trade;
  const p = (id) => before.players.find((x) => x.id === id);
  const got = (from) => {
    const g = t.give[from];
    const mons = g.pokemon.map((uid) => owned(p(from)).find((m) => m.uid === uid)).filter(Boolean).map((m) => getSpecies(m.species).name);
    const items = Object.entries(g.items).filter(([, n]) => n > 0).map(([item, n]) => `${n} × ${ITEM_PL[item] ?? ITEMS[item]?.name ?? item}`);
    const parts = [...mons, ...(g.money ? [`💰 ${g.money}`] : []), ...items, ...(g.rumours.length ? [g.rumours.length === 1 ? 'plotkę' : `${g.rumours.length} plotki`] : [])];
    return parts.length ? parts.join(', ') : null;
  };
  const name = (id) => after.players.find((x) => x.id === id)?.name ?? id;
  const lines = [[t.a, t.b], [t.b, t.a]].map(([to, from]) => (got(from) ? `${name(to)} dostaje: ${got(from)}.` : null)).filter(Boolean);
  const gift = lines.length === 1;
  return { tone: 'win', title: gift ? '🎁 Prezent!' : '🔄 Wymiana!', text: lines.join(' ') };
}
