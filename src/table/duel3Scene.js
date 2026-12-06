// F6 — PvP 3 vs 3 at the table („Pojedynek 3 na 3”, rules.pvp3v3 'p1'; engine/pvp3Engine.js). One tablet, two players, a
// 6-year-old among them: big buttons, pictures, the two teams side by side, whose move it is said by the glowing card and the
// name on the one big button. Nothing here changes a rule — every button is a legal action of the engine.
//   choice   „Jak walczycie?” — 1 na 1 · 3 na 3 (two big tiles; the challenge chip opens it when both formats are on offer)
//   ask      „Misty: przyjmuję!” · „Nie teraz” — both agree
//   lineup   ONE picker at a time (the challenger first): three numbered slots („1 · zaczyna”), the healthy team below with
//            „Wybieram”, a tap on a picked one takes it back, „✓ Gotowe”; a ready side shows three Poké Balls face down —
//            the other side never sees its Pokémon before both are ready (pass the tablet)
//   fight    the arena of every battle (the two fighting cards, the dice in the middle) + a row of three tokens under each
//            card (fainted grey, the fighting one ringed); „⚔️ Ash: atakuj!”
//   sendIn   „Kto wchodzi? — Ash”: the remaining line-up as big cards (the type hint against the foe's fighter), „Naprzód!”
import { getSpecies } from '../data/pokemon.js';
import { getLegalActions } from '../engine/turnEngine.js';
import { growthRules } from '../engine/growthEngine.js';
import { usesSignature } from '../engine/combatEngine.js';
import { duelView3, remaining, SIZE3 } from '../engine/pvp3Engine.js';
import { actAttr, esc } from '../ui/dom.js';
import { pokemonCard, teamDot } from './cards.js';
import { avatarToken, playerToken } from './tokens.js';
import { typeHint } from './typeHint.js';
import { lastExchange, moveButton, renderStep } from './tableLayer.js';
import { pokeballSvg } from './icons.js';

const btn = (action, label, cls = '') => `<button class="${cls}" ${actAttr(action)}>${label}</button>`;
const uiBtn = (cmd, label, cls = '', extra = '') => `<button class="${cls}" data-ui="${cmd}" ${extra}>${label}</button>`;
const RULE = '<p class="small center muted">Pojedynek na niby: bez łapania i bez nagród. Po walce Pokémony wracają do zdrowia.</p>';
const balls = (n, cls = '') => `<span class="d3-balls ${cls}" aria-hidden="true">${Array.from({ length: n }, () => `<span class="d3-ball">${pokeballSvg(22)}</span>`).join('')}</span>`;
const head = (title, tag = '3 na 3') => `<div class="scene-head"><span class="scene-tag">Pojedynek</span><h2>${title}</h2><span class="tag">${tag}</span></div>`;

// The chip's chooser: „⚔️ Pojedynek z Misty — jak walczycie?” (both formats are legal actions of this turn).
export function sceneDuelChoice(view, ui, canAct) {
  const legal = canAct ? getLegalActions(view) : [];
  const one = legal.find((a) => a.type === 'pvpChallenge' && a.with === ui.duelWith && !a.choice);
  const three = legal.find((a) => a.type === 'pvpChallenge' && a.with === ui.duelWith && a.choice === '3v3');
  const p = view.players.find((x) => x.id === ui.duelWith);
  if (!p || (!one && !three)) return '';
  const tile = (a, n, title, sub) => (a
    ? `<button class="d3-tile" ${actAttr(a)}>${balls(n)}<b>${title}</b><small>${sub}</small></button>`
    : `<button class="d3-tile" disabled>${balls(n)}<b>${title}</b><small>Obaj potrzebujecie 3 zdrowych Pokémonów w drużynie</small></button>`);
  return `<div class="scene trade-scene duel3 d3-choice">${head(`⚔️ Pojedynek z ${esc(p.name)}`, 'bez akcji')}
    <p class="trade-summary">Jak walczycie?</p>
    <div class="d3-tiles">${tile(one, 1, '1 na 1', 'jeden Pokémon na jednego')}${tile(three, SIZE3, '3 na 3', 'drużyna na drużynę')}</div>
    ${RULE}<div class="row center">${uiBtn('close-panel', 'Wróć', 'ghost')}</div></div>`;
}

// The open 3v3 duel (tableLayer.sceneDuel hands it over by the duel's shape).
export function sceneDuel3(view, ui, canAct, reveal = null) {
  const d = view.pvp;
  const v = duelView3(view);
  const legal = canAct ? getLegalActions(view) : [];
  const player = (id) => view.players.find((x) => x.id === id);
  const name = (id) => esc(player(id).name);
  const mon = (id, uid) => player(id).team.find((m) => m.uid === uid);
  const find = (type, by, target) => legal.find((a) => a.type === type && (by == null || a.by === by) && (target == null || a.target === target));
  const cancel = legal.some((a) => a.type === 'pvpCancel') ? btn({ type: 'pvpCancel' }, d.stage === 'ask' ? 'Nie teraz' : 'Anuluj', 'ghost') : '';

  if (d.stage === 'ask') {
    const accept = find('pvpAccept');
    return `<div class="scene trade-scene duel3">${head(`⚔️ ${name(d.a)} wyzywa ${name(d.b)}!`)}
      <p class="trade-summary">${balls(SIZE3)} Drużyna na drużynę: każdy wybiera 3 Pokémony. ${balls(SIZE3)}</p>${RULE}
      <div class="row center">${accept ? btn(accept, `✓ ${name(d.b)}: przyjmuję!`, 'primary') : ''}${cancel}</div></div>`;
  }

  if (d.stage === 'lineup') {
    const picker = [d.a, d.b].find((id) => !d.ready[id]);
    const other = picker === d.a ? d.b : d.a;
    const p = player(picker);
    const line = d.lineup[picker];
    const badge = (id) => {
      const q = player(id);
      const state = d.ready[id] ? `<b class="ok">✓ gotowe</b>${balls(SIZE3, 'down')}` : id === picker ? '<b>wybiera…</b>' : '<span class="muted">czeka</span>';
      return `<span class="d3-who${id === picker ? ' now' : ''}" style="--pc:${q.color}">${avatarToken(q, 'small')} ${esc(q.name)} ${state}</span>`;
    };
    // three numbered places: a picked one as its round picture (a tap on „✕ Oddaj” takes it back), an empty one „?”
    const slots = Array.from({ length: SIZE3 }, (_, i) => {
      const uid = line[i];
      const label = i === 0 ? '1 · zaczyna' : String(i + 1);
      if (!uid) return `<div class="d3-slot empty"><span class="d3-n">${label}</span><span class="d3-q">?</span></div>`;
      const m = mon(picker, uid);
      const back = find('pvpUnpick', picker, uid);
      return `<div class="d3-slot"><span class="d3-n">${label}</span>${teamDot(m)}<b class="d3-name">${esc(getSpecies(m.species).name)}</b>${back ? btn(back, '✕ Oddaj', 'mini ghost d3-back') : ''}</div>`;
    }).join('');
    const pool = p.team.filter((m) => m.hp > 0).map((m) => {
      const a = find('pvpPick', picker, m.uid);
      const at = line.indexOf(m.uid);
      return `<div class="pick${at >= 0 ? ' chosen' : ''}">${pokemonCard(m, { size: 's', growth: growthRules(view) })}${at >= 0 ? `<b class="ok">✓ nr ${at + 1}</b>` : a ? btn(a, 'Wybieram', 'mini') : ''}</div>`;
    }).join('');
    const ready = find('pvpReady', picker);
    const next = !d.ready[other] ? `<p class="small center muted">Potem podaj tablet: ${name(other)} — nie podglądaj!</p>` : '';
    return `<div class="scene trade-scene duel3 d3-lineup">${head('⚔️ Wybierzcie po 3 Pokémony')}
      <div class="d3-whos">${badge(d.a)}${badge(d.b)}</div>
      <h3 class="d3-picker">${esc(p.name)}: wybierz 3 — nr 1 zaczyna walkę</h3>
      <div class="d3-slots">${slots}</div>
      <div class="pick-row">${pool}</div>
      <div class="row center">${ready ? btn(ready, `✓ ${esc(p.name)}: gotowe!`, 'primary') : `<button class="primary" disabled>✓ Gotowe (${line.length}/${SIZE3})</button>`}${cancel}</div>${next}</div>`;
  }

  const tokens = (side) => `<div class="d3-line" aria-label="Drużyna w pojedynku">${side.tokens.map((t) => {
    const m = mon(side.id, t.uid);
    return m ? teamDot(t.out ? { ...m, hp: 0 } : m, { lead: t.active && !t.out }) : '';
  }).join('')}</div>`;

  if (d.stage === 'sendIn') {
    const id = d.next;
    const foe = id === d.a ? d.b : d.a;
    const foeMon = mon(foe, d.active[foe]);
    const cards = remaining(view, d, id).map((uid) => {
      const m = mon(id, uid);
      const a = find('pvpSendIn', id, uid);
      const fight = ui.duelHints === false ? null : { type: typeHint(m, foeMon, view.config).mod };
      return `<div class="pick">${pokemonCard(m, { size: 'm', growth: growthRules(view), fight })}${a ? btn(a, 'Naprzód!', 'primary') : ''}</div>`;
    }).join('');
    const give = find('pvpYield', id);
    return `<div class="scene trade-scene duel3 d3-sendin">${head(`⚔️ Kto wchodzi? — ${name(id)}`)}
      <div class="d3-whos">${[d.a, d.b].map((x) => `<span class="d3-who${x === id ? ' now' : ''}" style="--pc:${player(x).color}">${avatarToken(player(x), 'small')} ${name(x)} ${tokens(v[x === d.a ? 'a' : 'b'])}</span>`).join('')}</div>
      <p class="trade-summary">Przeciwnik: <b>${esc(getSpecies(foeMon.species).name)}</b> (${name(foe)})</p>
      <div class="pick-row">${cards}</div>
      <div class="row center">${give ? btn(give, 'Poddaję się', 'ghost small') : ''}</div></div>`;
  }

  // fight — the arena of every battle
  const [pa, pb] = [d.a, d.b].map(player);
  const [ma, mb] = [pa, pb].map((p) => mon(p.id, d.active[p.id]));
  const step = reveal?.steps[reveal.i] ?? null;
  const mover = step?.type === 'attack' ? (step.attackerUid === ma.uid ? pa.id : pb.id) : step ? null : d.next;
  const fight = (x, y) => (ui.duelHints === false ? null : { type: typeHint(x, y, view.config).mod });
  const card = (p, m, foe) => pokemonCard(m, { size: 'l', label: p.name, ownerToken: playerToken(p, { size: 's' }), growth: growthRules(view), fight: fight(m, foe), actor: mover === p.id });
  const table = step ? `${renderStep(step, { rolling: reveal.rolling, view })}${uiBtn('skip', 'Pomiń ⏩', 'ghost small skip')}` : lastExchange(ui, view);
  const attack = find('pvpAttack');
  const give = find('pvpYield');
  const nextMon = d.next === pa.id ? ma : mb;
  // „⏩ Szybka walka” (main.js scheduleDuelRun): the table taps „atakuj” for both until the end — only where „atakuj” is the one
  // way to fight (no signature move to choose); a KO still waits for the owner's pick; „⏸ Stop” any time
  const run = usesSignature(view.config) ? '' : ui.duelRun ? uiBtn('duel-run', '⏸ Stop', 'ghost d3-run') : attack ? uiBtn('duel-run', '⏩ Szybka walka', 'd3-run') : '';
  const choices = `<div class="battle-actions">${attack ? btn(attack, `⚔️ ${name(attack.by)}: atakuj!`, 'act-attack primary') : `<button class="act-attack" disabled>⚔️ ${name(d.next)}: atakuj!</button>`}
      ${moveButton(view, nextMon, find('pvpMove') ?? null, d.used)}${run}
      ${give ? btn(give, 'Poddaję się', 'ghost small') : ''}</div>`;
  return `<div class="scene encounter compact k-duel duel3"><div class="scene-head"><span class="scene-tag">Pojedynek 3 na 3</span><h2>⚔️ ${esc(pa.name)} kontra ${esc(pb.name)}</h2></div>
    <div class="arena">
      <div class="side mine">${card(pa, ma, mb)}${tokens(v.a)}</div>
      <div class="middle"><div class="exchange-area">${table}</div>${choices}</div>
      <div class="side theirs">${card(pb, mb, ma)}${tokens(v.b)}</div>
    </div></div>`;
}
