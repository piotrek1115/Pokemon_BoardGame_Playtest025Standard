// CUT2 (rules.cut 'c2', the DEV pilot `cut2`, OFF in every set — ChatGPT 23.11 phase B · B1; docs/design/CUT2_TEACH.md): the
// table's side of „Naucz ścinania”, kid-simple. Plecak → HM Cut → „Naucz ścinania”: pick a Pokémon of the team (who knows it
// already is marked, who cannot learn it is dimmed with a short reason) → its card and one big „Naucz” (the engine's legal
// `teachCut`) — or „Wróć”. Nothing here decides a rule: every button is a legal action of turnEngine.getLegalActions.
//   sceneCutTeach    the panel 'cutteach'
//   cutTeachButton   the Plecak's button (only while a teaching is legal now)
//   cutTeachStatus   the HM Cut tile's line under c2 (null in every other game — the c1 line stays)
//   cutWhoLine       ONE line of the Cut panel: who will cut — or, when nobody knows Cut, the button to teach first
// A c1 / OFF game never reaches any of it (cutTeaches false: null / '').
import { getSpecies } from '../data/pokemon.js';
import { getLegalActions } from '../engine/turnEngine.js';
import { currentPlayer } from '../engine/gameState.js';
import { canLearnCut, cutAbilityBlockers, cutTeachSpec, cutTeaches, cutters, teachCutBlockers } from '../engine/cutEngine.js';
import { knowsHm, teachPoolOf } from '../engine/hmTeach.js';
import { flySpec, flyTeaches, teachFlyBlockers } from '../engine/flyEngine.js';
import { surfSpec, surfTeaches, teachSurfBlockers } from '../engine/surfEngine.js';
import { FLY_TEACH } from '../data/fly.js';
import { SURF_TEACH } from '../data/surf.js';
import { canLearnStrength, strengthSpec, teachStrengthBlockers, usesStrength } from '../engine/strengthEngine.js';
import { growthRules } from '../engine/growthEngine.js';
import { actAttr, esc } from '../ui/dom.js';
import { pokemonCard } from './cards.js';
import { gi } from './icons.js';
import { cutBlockerPl } from './content-pl.js';

const btn = (action, label, cls = '') => `<button class="${cls}" ${actAttr(action)}>${label}</button>`;
const uiBtn = (cmd, label, cls = '', extra = '') => `<button class="${cls}" data-ui="${cmd}" ${extra}>${label}</button>`;
const nameOf = (mon) => getSpecies(mon.species).name;
const names = (mons) => mons.map(nameOf).join(', ');

// why this Pokémon is not offered now — its own reason first (knows it / cannot learn it), then the player's
// STAGE 5–6 D: the same panel teaches Fly and Surf (rules.hmTeach 'h1') — each HM its words (K below); Cut's words unchanged
const whyPl = (K) => Object.freeze({
  knows: () => `${gi('done')} ${K.knows}`,
  species: () => K.cannot,
  limit: () => 'Więcej Pokémonów się nie nauczy',
  boxed: () => 'Jest w Boksie',
  hm: () => K.needHm,
  phase: () => 'Najpierw dokończ to, co się dzieje',
  actions: () => 'Brak akcji w tej turze',
});
const OWN = ['knows', 'species', 'limit', 'boxed'];
export function teachWhyPl(view, player, mon, K = CUT_UI) {
  const b = K.blockers(view, player, mon.uid);
  const pick = b.find((x) => OWN.includes(x.code)) ?? b[0];
  const why = whyPl(K);
  return pick && why[pick.code] ? why[pick.code]() : '';
}

// the Plecak's button: only while this player may teach someone now (`mine`: the legal actions, [] when not their turn)
export const cutTeachButton = (mine) => (mine.some((a) => a.type === 'teachCut') ? uiBtn('open-cutteach', `${gi('cut')} Naucz ścinania`, 'big') : '');

// the HM Cut tile under c2: teaching first (it needs nothing else), then the badge / a fainted or boxed one, then ✓ who cuts
export function cutTeachStatus(view, player) {
  if (!cutTeaches(view.config)) return null;
  const b = cutAbilityBlockers(player, view.config);
  if (b.some((x) => x.code === 'learn')) return { ok: false, text: 'Nikt jeszcze nie umie ciąć. Naucz Pokémona ścinania — za darmo.' };
  if (b.length) return { ok: false, text: cutBlockerPl(b[0]) };
  return { ok: true, text: `✓ Działa: ścina ${names(cutters(player, view.config))}` };
}

// the Cut panel's one line (c2 only): who will cut (the engine's first cutter) — or „Naucz ścinania” when nobody knows Cut and
// a teaching is legal now
export function cutWhoLine(view, player, canAct) {
  if (!cutTeaches(view.config)) return '';
  const who = cutters(player, view.config);
  if (who.length) return `<p class="center cut2-who">${gi('cut')} Zetnie: <b>${esc(nameOf(who[0]))}</b></p>`;
  const can = canAct && getLegalActions(view).some((a) => a.type === 'teachCut');
  return can ? `<div class="row center cut2-who">${uiBtn('open-cutteach', `${gi('cut')} Naucz ścinania`, 'primary big')}</div>` : '';
}

// The panel: „Kto ma ścinać krzaczki?” — the team (FROM_BOX: + the Box), then the chosen one's card and „Naucz”
export const sceneCutTeach = (view, ui, canAct) => sceneTeach(view, ui, canAct, CUT_UI);
// STAGE 5–6 D (rules.hmTeach 'h1'): „Naucz latania” / „Naucz pływania” — the same panel (ui.teachHm: 'fly' | 'surf')
// F1 (rules.strength 's1'): „Naucz siły” — the same panel too (ui.teachHm: 'strength')
export const sceneHmTeach = (view, ui, canAct) => sceneTeach(view, ui, canAct, ui.teachHm === 'strength' ? STRENGTH_UI : ui.teachHm === 'surf' ? SURF_UI : FLY_UI);
// the Plecak's buttons for Fly / Surf / Strength: only while a teaching is legal now
export const hmTeachButtons = (mine) => [FLY_UI, SURF_UI, STRENGTH_UI].map((K) => (mine.some((a) => a.type === K.type) ? uiBtn('open-hmteach', `${K.icon} ${K.title}`, 'big', `data-hm="${K.hm}"`) : '')).join('');

function sceneTeach(view, ui, canAct, K) {
  const player = currentPlayer(view);
  const legal = canAct ? getLegalActions(view).filter((a) => a.type === K.type) : [];
  const actionOf = (m) => legal.find((a) => a.target === m.uid);
  const head = `<div class="scene-head"><span class="scene-tag">${K.icon} ${K.tag}</span><h2>${K.title}</h2><span class="tag">za darmo</span></div>`;
  const foot = (back) => `<div class="row center">${back ? uiBtn(`${K.cmd}-back`, 'Wróć', 'ghost') : ''}${uiBtn('close-panel', 'Zamknij', 'ghost')}</div>`;
  const card = (m) => pokemonCard(m, { size: 'm', growth: growthRules(view) });
  if (!K.on(view.config)) return `<div class="scene cut2-teach">${head}<p class="center muted">${K.off}</p>${foot(false)}</div>`;
  const spec = K.spec(view.config);
  const pool = teachPoolOf(player, spec);
  const mon = pool.find((m) => m.uid === ui[K.monKey]);
  if (mon && actionOf(mon)) {
    const keep = spec.CONSUMES_HM ? 'Płyta HM zniknie po nauce.' : 'Płyta HM zostaje w Plecaku.';
    const cost = spec.ACTION_COST > 0 ? ` To ${spec.ACTION_COST === 1 ? '1 akcja' : `${spec.ACTION_COST} akcje`}.` : '';
    return `<div class="scene cut2-teach">${head}<div class="cut2-confirm">${card(mon)}<p class="center cut2-ask"><b>${esc(nameOf(mon))}</b> ${K.learns} — na zawsze.</p><p class="center muted">${keep}${cost}</p></div><div class="row center">${btn(actionOf(mon), `${K.icon} Naucz: ${esc(nameOf(mon))}`, 'primary big')}</div>${foot(true)}</div>`;
  }
  const picks = pool.map((m) => {
    if (actionOf(m)) return `<div class="pick">${card(m)}${uiBtn(`${K.cmd}-mon`, esc(nameOf(m)), 'primary', `data-id="${esc(m.uid)}"`)}</div>`;
    const why = teachWhyPl(view, player, m, K);
    return `<div class="pick off${knowsHm(m, K.hm) ? ' knows' : ''}">${card(m)}${why ? `<p class="cut2-why">${why}</p>` : ''}</div>`;
  }).join('');
  const ask = legal.length ? K.ask : !canAct ? 'Uczysz w swojej turze.' : 'Nikt z drużyny teraz się nie nauczy.';
  // the Box (FROM_BOX off): a Pokémon there that could learn it — one short line where to find it
  const boxed = spec.FROM_BOX ? [] : (player.reserve ?? []).filter((m) => K.canLearn(view.config, m) && !knowsHm(m, K.hm));
  const box = boxed.length ? `<p class="center muted cut2-box">W Boksie: ${esc(names(boxed))} — weź do drużyny, żeby nauczyć.</p>` : '';
  return `<div class="scene cut2-teach">${head}<p class="center cut2-ask">${ask}</p><div class="pick-row">${picks}</div>${box}${foot(false)}</div>`;
}

// Each HM's words and rule (the engine's kinds: cutEngine / flyEngine / surfEngine, engine/hmTeach.js)
const CUT_UI = Object.freeze({
  hm: 'cut', type: 'teachCut', cmd: 'cutteach', monKey: 'cutTeachMon', icon: gi('cut'), tag: 'HM Cut', title: 'Naucz ścinania',
  on: cutTeaches, spec: cutTeachSpec, canLearn: canLearnCut, blockers: teachCutBlockers,
  off: 'W tej grze nie uczysz ścinania.', learns: 'nauczy się ścinać krzaczki', ask: 'Kto ma ścinać krzaczki?',
  knows: 'Umie ciąć', cannot: 'Nie nauczy się ścinania', needHm: 'Potrzebny HM Cut',
});
const FLY_UI = Object.freeze({
  hm: 'fly', type: 'teachFly', cmd: 'hmteach', monKey: 'hmTeachMon', icon: '🪽', tag: 'HM Lot', title: 'Naucz latania',
  on: flyTeaches, spec: () => FLY_TEACH, canLearn: (config, m) => flySpec(config).species.includes(m.species), blockers: teachFlyBlockers,
  off: 'W tej grze nie uczysz latania.', learns: 'nauczy się latać z tobą', ask: 'Kto ma cię nosić w powietrzu?',
  knows: 'Umie latać', cannot: 'Nie nauczy się latania', needHm: 'Potrzebny HM Lot',
});
const SURF_UI = Object.freeze({
  hm: 'surf', type: 'teachSurf', cmd: 'hmteach', monKey: 'hmTeachMon', icon: '🌊', tag: 'HM Surf', title: 'Naucz pływania',
  on: surfTeaches, spec: () => SURF_TEACH, canLearn: (config, m) => surfSpec(config).species.includes(m.species), blockers: teachSurfBlockers,
  off: 'W tej grze nie uczysz pływania.', learns: 'nauczy się pływać z tobą', ask: 'Kto ma cię nosić po wodzie?',
  knows: 'Umie pływać', cannot: 'Nie nauczy się pływania', needHm: 'Potrzebny HM Surf',
});
// F1 (rules.strength 's1', a DEV pilot): HM Strength — always taught (only a Pokémon that knows it pushes)
const STRENGTH_UI = Object.freeze({
  hm: 'strength', type: 'teachStrength', cmd: 'hmteach', monKey: 'hmTeachMon', icon: '💪', tag: 'HM Siła', title: 'Naucz siły',
  on: usesStrength, spec: (config) => strengthSpec(config).teach, canLearn: canLearnStrength, blockers: teachStrengthBlockers,
  off: 'W tej grze nie ma Siły.', learns: 'nauczy się przesuwać głazy', ask: 'Kto ma przesuwać głazy?',
  knows: 'Umie Siłę', cannot: 'Nie nauczy się Siły', needHm: 'Potrzebny HM Siła',
});
