// F4 — GAME CORNER (rules.gameCorner 'g1', the DEV pilot `gamecorner`, OFF in every set; docs/design/GAME_CORNER.md): the
// table's side, kid-simple (a 6-year-old plays it): big pictures, one sentence, tokens as coins — never a number to work out.
//   sceneGameCorner      inside the Game Corner: the three challenges (1 action, once a week), the counter, „Wyjdź”;
//                        a challenge running: its cards („Pary”) or its three pictures („Cień”, „Kto wygra?”)
//   sceneGameCornerInfo  the panel 'gamecorner': what the Game Corner is — and why it is closed now (Team Rocket …)
//   gameCornerChip       the dock's / chips' button in Celadon (dimmed when closed — a tap says why)
//   gameCornerNote       the reveal's line after a challenge / a prize (flow.js)
// Nothing here decides a rule: every button is a legal action of turnEngine.getLegalActions; the reasons come from the
// engine's block codes (engine/gameCornerEngine.js).
import { getSpecies } from '../data/pokemon.js';
import { TYPE_ICONS } from '../data/types.js';
import { PORYGON_QUEST } from '../data/gameCorner.js';
import { getLegalActions } from '../engine/turnEngine.js';
import { currentPlayer } from '../engine/gameState.js';
import { enterBlock, gameCornerClosed, gameCornerSpec, gcOf, playBlock, prizeBlock, usesGameCorner } from '../engine/gameCornerEngine.js';
import { artLoaded, artUrlFor, pokemonArtUrl } from './art.js';
import { actAttr, esc } from '../ui/dom.js';
import { itemIc } from './cards.js';
import { ITEM_PL } from './i18n.js';
import { placeName, QUESTBOOK_PL } from './content-pl.js';

const btn = (action, label, cls = '') => `<button class="${cls}" ${actAttr(action)}>${label}</button>`;
const TOKEN = '🪙';
// tokens as coins — up to 10 in a row, then the coins and the number (a child counts coins, a parent reads the number)
export const tokensPl = (n) => (n <= 0 ? '<span class="gc-none">—</span>' : n <= 10 ? `<span class="gc-coins" aria-label="${n} żetonów">${TOKEN.repeat(n)}</span>` : `<span class="gc-coins" aria-label="${n} żetonów">${TOKEN.repeat(5)} <b>× ${n}</b></span>`);
const GAMES_PL = Object.freeze({
  pairs: { icon: '🃏', name: 'Pary', say: 'Znajdź dwa takie same obrazki!' },
  shadow: { icon: '👤', name: 'Cień', say: 'Czyj to cień? Wskaż Pokémona!' },
  types: { icon: '⚔️', name: 'Kto wygra?', say: 'Kto wygra z tym Pokémonem?' },
});
export const gameNamePl = (game) => GAMES_PL[game]?.name ?? game;
// „Kto wygra?”: the one-line reason (the type icons say it too)
const WHY_PL = Object.freeze({
  'water-fire': 'Woda gasi ogień', 'electric-water': 'Prąd razi w wodzie', 'grass-water': 'Trawa pije wodę', 'fire-grass': 'Ogień pali trawę',
  'electric-flying': 'Prąd strąca latające', 'water-rock': 'Woda kruszy skały', 'grass-rock': 'Korzenie kruszą skały', 'ground-electric': 'Ziemia zatrzymuje prąd',
  'fire-bug': 'Ogień przegania robaki', 'water-ground': 'Woda zalewa ziemię',
});
const whyPl = (why) => { const [a, b] = why.split('-'); return `${TYPE_ICONS[a] ?? ''} ${WHY_PL[why] ?? ''} ${TYPE_ICONS[b] ?? ''}`.trim(); };

// A Pokémon's picture — the official artwork (a transparent picture: a shadow is the Pokémon's own outline; the table keeps
// these on the device, main.js prefetchArt), never Piotr's card illustrations (their landscape would make a black square);
// `shadow`: black (the „Cień” challenge — its fallback is a „?”, never the name)
// `own`: the card's own illustration (the counter's Porygon — one of the own-art-only species), filling its tile
function pic(id, { shadow = false, cls = '', own = false } = {}) {
  const s = getSpecies(id);
  const url = own ? pokemonArtUrl(s) : artUrlFor(s);
  const shown = url && artLoaded(url);
  const img = url ? `<img class="art art-hero" src="${esc(url)}" alt="" loading="eager" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer" draggable="false">` : '';
  return `<span class="gc-pic${shadow ? ' gc-shadow' : ''}${own ? ' gc-own' : ''}${cls ? ` ${cls}` : ''}${shown ? ' has-art' : ''}"><span class="gc-fb">${shadow ? '?' : esc(s.name)}</span>${img}</span>`;
}
const typeTag = (id) => `<span class="gc-types">${getSpecies(id).types.map((t) => TYPE_ICONS[t] ?? '').join('')}</span>`;

// ---- why not (Polish, short) ---------------------------------------------------------------------------------------------
const closedPl = (c) => (c?.code === 'rocket'
  ? `Team Rocket zajął Game Corner — to ich kryjówka! Pokonaj ich (misja „${QUESTBOOK_PL[c.quest]?.title ?? 'Rocket w Game Corner'}”), a Game Corner się otworzy.`
  : 'Team Rocket jest w Celadon — Game Corner jest zamknięty, dopóki nie odlecą.');
export function enterBlockPl(b) {
  switch (b?.code) {
    case 'rocket': case 'plot': return closedPl(b);
    case 'ai': return 'Game Corner jest dla rodziny.';
    case 'place': return `Game Corner jest w: ${placeName(b.place)}.`;
    case 'busy': return 'Najpierw dokończ to, co się dzieje.';
    default: return '';
  }
}
const PLAY_PL = Object.freeze({ week: 'Następne wyzwanie w przyszłym tygodniu', enough: 'Masz już żetony na wszystkie nagrody', actions: 'Brak akcji w tej turze' });
function prizeWhyPl(b) {
  switch (b?.code) {
    case 'stock': return 'Już wszystkie wziąłeś';
    case 'haveGc': return 'Masz już Porygona';
    case 'questDone': return 'Masz już Porygona z misji';
    case 'questActive': return `Twój Porygon czeka w misji „${QUESTBOOK_PL[PORYGON_QUEST]?.title ?? 'Sztuczny Pokémon'}”`;
    case 'badges': return `Od ${b.badges} odznak`;
    case 'tokens': return `Brakuje: ${TOKEN.repeat(Math.max(1, b.need - b.have))}`;
    case 'roster': return 'Nie w tej grze';
    default: return '';
  }
}

// ---- the dock's button ---------------------------------------------------------------------------------------------------
// In Celadon, for a human player of a Game Corner game: the way in (legal) — or dimmed, a tap opens the panel that says why
export function gameCornerChip(state, player, legal, chip) {
  if (!usesGameCorner(state.config) || player.controller === 'ai' || player.location !== gameCornerSpec(state.config).place) return null;
  const n = gcOf(player).tokens;
  const label = `🎪 Game Corner${n ? ` <small>${TOKEN} ${n}</small>` : ''}`;
  return legal.some((a) => a.type === 'gameCornerEnter') ? chip(actAttr({ type: 'gameCornerEnter' }), label) : chip('data-ui="open-gamecorner"', '🎪 Game Corner', 'off');
}

// ---- the panel 'gamecorner' (outside): what it is, why it is closed ----------------------------------------------------
export function sceneGameCornerInfo(view, canAct) {
  const player = currentPlayer(view);
  if (!usesGameCorner(view.config)) return '';
  const b = enterBlock(view, player);
  const closed = gameCornerClosed(view);
  const go = canAct && !b ? `<div class="row center">${btn({ type: 'gameCornerEnter' }, '🎪 Wejdź', 'primary big')}</div>` : '';
  return `<div class="scene gc-scene"><div class="scene-head"><span class="scene-tag">${esc(placeName(gameCornerSpec(view.config).place))}</span><h2>🎪 Game Corner</h2><span class="tag">rodzinne wyzwania</span></div>
    ${b || closed ? `<p class="gc-closed">${esc(enterBlockPl(b ?? closed))}</p>` : ''}
    <p class="center">Trzy wyzwania — ${Object.values(GAMES_PL).map((g) => `${g.icon} ${g.name}`).join(' · ')}. Za dobre odpowiedzi dostajesz żetony ${TOKEN}, a za żetony nagrody — nawet Porygona!</p>
    <p class="small center muted">Bez zakładów: nic nie tracisz. Jedno wyzwanie w tygodniu.</p>${go}</div>`;
}

// ---- inside ---------------------------------------------------------------------------------------------------------------
export function sceneGameCorner(view, ui, canAct) {
  const gc = view.gameCorner;
  if (gc.play) return scenePlay(view, gc.play, canAct);
  const player = currentPlayer(view);
  const legal = canAct ? getLegalActions(view) : [];
  const spec = gameCornerSpec(view.config);
  const pb = playBlock(view, player);
  const games = spec.games.map((game) => {
    const g = GAMES_PL[game];
    const a = legal.find((x) => x.type === 'gameCornerPlay' && x.choice === game);
    const inner = `<span class="gc-game-ic">${g.icon}</span><b>${esc(g.name)}</b><small>${esc(g.say)}</small>`;
    return a ? `<button class="gc-game" ${actAttr(a)}>${inner}</button>` : `<div class="gc-game off" aria-disabled="true">${inner}</div>`;
  }).join('');
  const prizes = spec.prizes.map((prize) => {
    const a = legal.find((x) => x.type === 'gameCornerPrize' && x.item === prize.id);
    const b = prizeBlock(view, player, prize.id);
    const left = prize.max - (gcOf(player).prizes[prize.id] ?? 0);
    const look = prize.pokemon ? pic(prize.pokemon, { cls: 'gc-prize-pic', own: true }) : `<span class="gc-prize-ic">${itemIc(prize.id, 40)}</span>`;
    const name = prize.pokemon ? getSpecies(prize.pokemon).name : ITEM_PL[prize.id] ?? prize.id;
    const why = !a && b && b.code !== 'unknown' ? `<small class="gc-why">${esc(prizeWhyPl(b))}</small>` : left > 1 && !prize.pokemon ? `<small class="gc-why">jeszcze ${left}</small>` : '';
    const inner = `${look}<b>${esc(name)}</b><span class="gc-price">${TOKEN.repeat(Math.min(prize.cost, 5))}${prize.cost > 5 ? ` × ${prize.cost}` : ''}</span>${why}`;
    return a ? `<button class="gc-prize${prize.pokemon ? ' special' : ''}" ${actAttr(a)}>${inner}</button>` : `<div class="gc-prize off${prize.pokemon ? ' special' : ''}" aria-disabled="true">${inner}</div>`;
  }).join('');
  const last = gc.last && gc.last.player === player.id ? `<p class="gc-last">${GAMES_PL[gc.last.game]?.icon ?? ''} ${esc(gameNamePl(gc.last.game))}: ${gc.last.tokens ? `+${tokensPl(gc.last.tokens)} 🎉` : 'tym razem bez żetonu — spróbuj za tydzień!'}</p>` : '';
  const leave = legal.find((x) => x.type === 'gameCornerLeave');
  return `<div class="scene gc-scene"><div class="scene-head"><span class="scene-tag">${esc(placeName(spec.place))}</span><h2>🎪 Game Corner</h2><span class="tag">${esc(player.name)}</span></div>
    <p class="gc-wallet">Twoje żetony: ${tokensPl(gcOf(player).tokens)}</p>${last}
    <h3>Zagraj <small class="muted">1 akcja</small></h3>
    ${pb ? `<p class="small center muted">${esc(PLAY_PL[pb.code] ?? '')}</p>` : ''}
    <div class="gc-games">${games}</div>
    <h3>Nagrody</h3>
    <div class="gc-prizes">${prizes}</div>
    <div class="row center">${leave ? btn(leave, 'Wyjdź', 'ghost big') : ''}</div></div>`;
}

function scenePlay(view, play, canAct) {
  const legal = canAct ? getLegalActions(view) : [];
  const g = GAMES_PL[play.game];
  const head = `<div class="scene-head"><span class="scene-tag">🎪 Game Corner</span><h2>${g.icon} ${esc(g.name)}</h2>${play.tokens ? `<span class="tag">${tokensPl(play.tokens)}</span>` : ''}</div><p class="gc-say">${esc(g.say)}</p>`;
  if (play.game === 'pairs') {
    const balls = Array.from({ length: play.maxTries }, (_, i) => `<span class="gc-try${i < play.tries ? ' used' : ''}">${itemIc('pokeball', 22)}</span>`).join('');
    const cards = play.cards.map((sp, i) => {
      const found = play.found.includes(i);
      const open = play.open.includes(i);
      const miss = play.last?.includes(i);
      const a = legal.find((x) => x.type === 'gameCornerFlip' && x.target === i);
      const face = found || open || miss ? pic(sp) : '<span class="gc-back">◓</span>';
      const cls = `gc-card${found ? ' found' : open ? ' open' : miss ? ' miss' : ''}`;
      return a ? `<button class="${cls}" ${actAttr(a)} aria-label="Karta ${i + 1}">${face}</button>` : `<div class="${cls}">${face}</div>`;
    }).join('');
    return `<div class="scene gc-scene gc-play">${head}<div class="gc-tries" aria-label="Próby">${balls}</div><div class="gc-cards">${cards}</div>
      ${play.last ? '<p class="small center muted">Nie para — zapamiętaj, gdzie były!</p>' : ''}</div>`;
  }
  const round = play.rounds[play.round];
  const marks = play.rounds.map((r, i) => `<span class="gc-mark${r.picked == null ? '' : r.picked === r.answer ? ' ok' : ' no'}">${r.picked == null ? (i === play.round ? '●' : '○') : r.picked === r.answer ? '✓' : '✗'}</span>`).join('');
  const prev = play.round > 0 ? play.rounds[play.round - 1] : null;
  const prevLine = prev ? `<p class="gc-prev ${prev.picked === prev.answer ? 'ok' : 'no'}">${prev.picked === prev.answer ? '✓ Tak!' : `✗ To był ${esc(getSpecies(prev.answer).name)}.`}${prev.why ? ` ${esc(whyPl(prev.why))}` : ''}</p>` : '';
  const big = play.game === 'shadow' ? pic(round.answer, { shadow: true, cls: 'gc-big' }) : `<span class="gc-foe">${pic(round.foe, { cls: 'gc-big' })}${typeTag(round.foe)}<b>${esc(getSpecies(round.foe).name)}</b></span>`;
  const options = round.options.map((sp) => {
    const a = legal.find((x) => x.type === 'gameCornerPick' && x.choice === sp);
    const inner = `${pic(sp)}${play.game === 'types' ? typeTag(sp) : ''}<b>${esc(getSpecies(sp).name)}</b>`;
    return a ? `<button class="gc-option" ${actAttr(a)}>${inner}</button>` : `<div class="gc-option">${inner}</div>`;
  }).join('');
  return `<div class="scene gc-scene gc-play">${head}<div class="gc-marks">${marks}</div>${prevLine}<div class="gc-stage">${big}</div><div class="gc-options">${options}</div></div>`;
}

// ---- the reveal's line (flow.js buildReveal) -----------------------------------------------------------------------------
export function gameCornerNote(state, d) {
  const who = state.players.find((p) => p.id === d.player)?.name ?? '';
  if (d.event === 'done') return `🎪 ${who} — ${GAMES_PL[d.game]?.icon ?? ''} ${gameNamePl(d.game)}: ${d.tokens ? `+${d.tokens} ${d.tokens === 1 ? 'żeton' : d.tokens < 5 ? 'żetony' : 'żetonów'} ${TOKEN}!` : 'tym razem bez żetonu — spróbuj za tydzień!'}`;
  if (d.event === 'prize') return d.pokemon ? `🎉 ${who} wymienia żetony na ${getSpecies(d.pokemon).name}! Porygon dołącza${d.where === 'reserve' ? ' (do Boksu — drużyna jest pełna)' : ' do drużyny'}.` : `🎁 ${who} wymienia żetony: ${ITEM_PL[d.item] ?? d.item}!`;
  return null;
}
