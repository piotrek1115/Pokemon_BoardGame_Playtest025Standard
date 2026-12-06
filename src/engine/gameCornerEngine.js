// F4 — GAME CORNER (rules.gameCorner 'g1', a DEV pilot, OFF in every set; ?dev=gamecorner; data/gameCorner.js has the rules
// and the PROVISIONAL numbers). A family activity in Celadon City: short skill / logic challenges, prize tokens, a counter.
// Actions (only for a HUMAN player — an AI seat is never offered one, AI v2e untouched):
//   gameCornerEnter                  in Celadon while the Game Corner is open — free; inside, the turn waits (like the shop)
//   gameCornerPlay {choice}          'pairs' | 'shadow' | 'types' — 1 action, one challenge per own turn (= per week)
//   gameCornerFlip {target}          „Pary”: turn card `target` (0–5) face up; the second card of a try settles it
//   gameCornerPick {choice}          „Cień” / „Kto wygra?”: the picture chosen (a species id) for this round
//   gameCornerPrize {item}           the counter: a prize for its tokens — free
//   gameCornerLeave                  out of the Game Corner (the turn goes on; with no action left it ends)
// While a challenge runs only its flips / picks are legal (like a trade being agreed); it always ends by itself (the last try
// / the last round) and pays one token per pair found or right answer — nothing is ever staked or lost.
// Determinism: a challenge's cards / questions come from their OWN throwaway stream, `${seed}:gamecorner:${player}:${n}` (n =
// the player's challenge number) — the game's main stream and every other stream are never touched; the layout is kept in
// the state, so a save in the middle of a challenge and a replay go on exactly. With the switch OFF nothing of this exists:
// no state, no action, no draw.
import { GAME_CORNER, GC_PICTURES, GC_TYPE_CHOICES, GC_TYPE_QUESTIONS, PORYGON_QUEST } from '../data/gameCorner.js';
import { TYPE_CHART } from '../data/types.js';
import { getSpecies } from '../data/pokemon.js';
import { ITEMS } from '../data/items.js';
import { getLocation } from '../data/locations.js';
import { log } from './log.js';
import { createRng, randomInt } from './rng.js';
import { addCaughtPokemon, createPokemonInstance, currentPlayer, markSeen } from './gameState.js';
import { addItem } from './itemEngine.js';
import { occupiedAt } from './rocketCampaignEngine.js';
import { activePlot } from './rocketEngine.js';

export const usesGameCorner = (config) => Boolean(GAME_CORNER[config?.rules?.gameCorner]);
export const gameCornerSpec = (config) => GAME_CORNER[config.rules.gameCorner];
const human = (p) => p.controller !== 'ai';
export const emptyGameCorner = () => ({ tokens: 0, earned: 0, spent: 0, games: 0, lastWeek: null, prizes: {}, porygonWeek: null, results: [] });
// A player's Game Corner record (an older or OFF game has none: the empty one, never written)
export const gcOf = (player) => player?.gameCorner ?? emptyGameCorner();

// ---- setup (gameState.createGame, only with the switch ON) ---------------------------------------------------------------
export function setupGameCorner(state) {
  if (!usesGameCorner(state.config)) return;
  state.gameCorner = { inside: null, play: null };
  for (const p of state.players) p.gameCorner = emptyGameCorner();
}

// ---- open / closed ------------------------------------------------------------------------------------------------------
// Why the Game Corner is closed for everyone now (null: open): Team Rocket holds Celadon — the campaign's chapter
// ({ code: 'rocket', quest }) or a plot's balloon standing in the city ({ code: 'plot' }).
export function gameCornerClosed(state) {
  const place = gameCornerSpec(state.config).place;
  const ch = occupiedAt(state, place);
  if (ch) return { code: 'rocket', quest: ch.frees.quest };
  if (activePlot(state)?.location === place) return { code: 'plot' };
  return null;
}

// Why this player cannot go in now (null: they can): off · ai · place · closed {…} · busy (another screen / phase)
export function enterBlock(state, player) {
  if (!usesGameCorner(state.config) || !state.gameCorner) return { code: 'off' };
  if (!human(player)) return { code: 'ai' };
  if (player.location !== gameCornerSpec(state.config).place) return { code: 'place', place: gameCornerSpec(state.config).place };
  const closed = gameCornerClosed(state);
  if (closed) return closed;
  if (state.phase !== 'turn' || state.gameCorner.inside || state.gameCorner.play) return { code: 'busy' };
  return null;
}

// ---- the counter ----------------------------------------------------------------------------------------------------------
const prizeOf = (config, id) => gameCornerSpec(config).prizes.find((p) => p.id === id) ?? null;
const taken = (player, id) => gcOf(player).prizes[id] ?? 0;
// Porygon from the story line: in the book now, or collected (one Porygon per player — by either way)
const questRecs = (player) => player.questRecords ?? { byQuest: {}, occ: {} };
const porygonQuestActive = (player) => Boolean(player.questBook?.active?.some((a) => a.questId === PORYGON_QUEST));
const porygonQuestCollected = (player) => Object.entries(questRecs(player).occ ?? {}).some(([occ, r]) => occ.startsWith(`${PORYGON_QUEST}#`) && r.claimedRound != null);
export const porygonFromGameCorner = (player) => gcOf(player).porygonWeek != null;

// Why `id` cannot be taken by this player at the counter now (null: it can):
//   unknown · stock (all `max` taken) · roster (no Porygon in this game's Pokédex) · haveGc (a Porygon from here already) ·
//   questDone / questActive (the story line's Porygon: collected / in the book) · badges {badges} · tokens {need, have}
export function prizeBlock(state, player, id) {
  const prize = prizeOf(state.config, id);
  if (!prize) return { code: 'unknown' };
  if (prize.pokemon) {
    if (state.config.rules.roster !== 'kanto151') return { code: 'roster' };
    if (porygonFromGameCorner(player)) return { code: 'haveGc' };
    if (porygonQuestCollected(player)) return { code: 'questDone' };
  }
  if (taken(player, id) >= prize.max) return { code: 'stock' };
  if (prize.pokemon && porygonQuestActive(player)) return { code: 'questActive', quest: PORYGON_QUEST };
  if ((prize.badges ?? 0) > player.badges.length) return { code: 'badges', badges: prize.badges };
  if (gcOf(player).tokens < prize.cost) return { code: 'tokens', need: prize.cost, have: gcOf(player).tokens };
  return null;
}
// What the counter can still give this player in the whole game, in tokens (a prize gone for good counts nothing)
export function tokensStillUseful(state, player) {
  let sum = 0;
  for (const prize of gameCornerSpec(state.config).prizes) {
    const b = prizeBlock(state, player, prize.id);
    if (b && ['unknown', 'stock', 'roster', 'haveGc', 'questDone'].includes(b.code)) continue;
    sum += prize.cost * (prize.max - taken(player, prize.id));
  }
  return sum;
}

// Why a challenge cannot start now (null: it can): actions (none left) · week (one a week — played this turn) · enough
// (the tokens already pay for everything still on the counter for this player) · game (no such challenge)
export function playBlock(state, player, game = null) {
  if (game != null && !gameCornerSpec(state.config).games.includes(game)) return { code: 'game' };
  if (gcOf(player).lastWeek === state.turn.round) return { code: 'week' };
  if (gcOf(player).tokens >= tokensStillUseful(state, player)) return { code: 'enough' };
  if (state.turn.actionsRemaining <= 0) return { code: 'actions' };
  return null;
}

// ---- legal actions ------------------------------------------------------------------------------------------------------
// While inside / playing: only these (turnEngine returns them alone). Outside: the way in (free), for a human player in an
// open Game Corner.
export function gameCornerActions(state) {
  if (!usesGameCorner(state.config) || !state.gameCorner) return [];
  const gc = state.gameCorner;
  const player = currentPlayer(state);
  if (gc.play) return playActions(state, gc.play);
  if (gc.inside) {
    const out = [];
    if (!playBlock(state, player)) for (const game of gameCornerSpec(state.config).games) out.push({ type: 'gameCornerPlay', choice: game });
    for (const prize of gameCornerSpec(state.config).prizes) if (!prizeBlock(state, player, prize.id)) out.push({ type: 'gameCornerPrize', item: prize.id });
    out.push({ type: 'gameCornerLeave' });
    return out;
  }
  return enterBlock(state, player) ? [] : [{ type: 'gameCornerEnter' }];
}
function playActions(state, play) {
  if (play.game === 'pairs') return play.cards.map((_, i) => i).filter((i) => !play.found.includes(i) && !play.open.includes(i)).map((i) => ({ type: 'gameCornerFlip', target: i }));
  const round = play.rounds[play.round];
  return round ? round.options.map((choice) => ({ type: 'gameCornerPick', choice })) : [];
}

// ---- in and out ---------------------------------------------------------------------------------------------------------
export function enterGameCorner(state) {
  const player = currentPlayer(state);
  state.gameCorner.inside = player.id;
  delete state.gameCorner.last;
  log(state, 'action', `🎪 ${player.name} goes into the Game Corner in ${getLocation(player.location).name}.`, { gameCorner: { event: 'enter', player: player.id } });
}
export function leaveGameCorner(state) {
  const player = currentPlayer(state);
  state.gameCorner.inside = null;
  delete state.gameCorner.last; // the last challenge's result is shown only inside
  log(state, 'action', `🎪 ${player.name} leaves the Game Corner.`, { gameCorner: { event: 'leave', player: player.id } });
}

// ---- a challenge --------------------------------------------------------------------------------------------------------
const shuffle = (rng, list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pickN = (rng, list, n) => shuffle(rng, list).slice(0, n);
// the best type advantage of `attacker` against `foe` (the game's chart: +1 a strong type, −1 a weak one, per foe type)
export function typeEdge(attacker, foe) {
  const foeTypes = getSpecies(foe).types;
  return Math.max(...getSpecies(attacker).types.map((t) => foeTypes.reduce((n, d) => n + (TYPE_CHART[t].strong.includes(d) ? 1 : TYPE_CHART[t].weak.includes(d) ? -1 : 0), 0)));
}
// The choices of a „Kto wygra?” round: the answer + those of GC_TYPE_CHOICES that do NOT win against the foe
export const typeDistractors = (q) => GC_TYPE_CHOICES.filter((id) => id !== q.answer && id !== q.foe && typeEdge(id, q.foe) <= 0);

// The challenge's layout, from its own stream (never the game's)
export function challengeLayout(state, player, game) {
  const spec = gameCornerSpec(state.config);
  const rng = createRng(`${state.seed}:gamecorner:${player.id}:${gcOf(player).games}`);
  if (game === 'pairs') {
    const kinds = pickN(rng, GC_PICTURES, spec.pairs.pairs);
    return { game, cards: shuffle(rng, [...kinds, ...kinds]), open: [], found: [], tries: 0, maxTries: spec.pairs.tries, last: null };
  }
  const n = spec.quiz.rounds;
  const k = spec.quiz.options;
  let rounds;
  if (game === 'shadow') {
    const answers = pickN(rng, GC_PICTURES, n);
    rounds = answers.map((answer) => ({ answer, options: shuffle(rng, [answer, ...pickN(rng, GC_PICTURES.filter((x) => x !== answer), k - 1)]), picked: null }));
  } else {
    const qs = pickN(rng, GC_TYPE_QUESTIONS, n);
    rounds = qs.map((q) => ({ foe: q.foe, answer: q.answer, why: q.why, options: shuffle(rng, [q.answer, ...pickN(rng, typeDistractors(q), k - 1)]), picked: null }));
  }
  return { game, rounds, round: 0 };
}

export function startChallenge(state, game) {
  const player = currentPlayer(state);
  state.turn.actionsRemaining -= 1;
  const gc = player.gameCorner;
  const layout = challengeLayout(state, player, game);
  gc.games += 1;
  gc.lastWeek = state.turn.round;
  state.gameCorner.play = { player: player.id, n: gc.games, tokens: 0, ...layout };
  log(state, 'action', `🎪 ${player.name} plays ${GAME_NAME[game]} at the Game Corner (challenge ${gc.games}).`, { gameCorner: { event: 'play', player: player.id, game, n: gc.games } });
}
const GAME_NAME = { pairs: '„Pary” (memory)', shadow: '„Cień” (whose shadow?)', types: '„Kto wygra?” (types)' };

export function flipCard(state, i) {
  const play = state.gameCorner.play;
  play.last = null;
  play.open.push(i);
  if (play.open.length < 2) return;
  const [a, b] = play.open;
  play.open = [];
  play.tries += 1;
  const match = play.cards[a] === play.cards[b];
  if (match) {
    play.found.push(a, b);
    play.tokens += 1;
  } else play.last = [a, b];
  log(state, 'action', `🎪 Try ${play.tries}/${play.maxTries}: ${getSpecies(play.cards[a]).name} + ${getSpecies(play.cards[b]).name} — ${match ? 'a pair!' : 'not a pair'}`, { gameCorner: { event: 'try', cards: [a, b], match, tries: play.tries } });
  if (play.found.length === play.cards.length || play.tries >= play.maxTries) finishChallenge(state);
}

export function pickAnswer(state, choice) {
  const play = state.gameCorner.play;
  const round = play.rounds[play.round];
  round.picked = choice;
  const right = choice === round.answer;
  if (right) play.tokens += 1;
  log(state, 'action', `🎪 Round ${play.round + 1}: ${getSpecies(choice).name} — ${right ? 'right!' : `no, it was ${getSpecies(round.answer).name}`}`, { gameCorner: { event: 'pick', round: play.round, choice, right } });
  play.round += 1;
  if (play.round >= play.rounds.length) finishChallenge(state);
}

function finishChallenge(state) {
  const play = state.gameCorner.play;
  const player = state.players.find((p) => p.id === play.player);
  const gc = player.gameCorner;
  gc.tokens += play.tokens;
  gc.earned += play.tokens;
  gc.results.push({ week: state.turn.round, game: play.game, tokens: play.tokens });
  state.gameCorner.play = null;
  state.gameCorner.last = { player: player.id, game: play.game, tokens: play.tokens };
  log(state, 'action', `🎪 ${player.name}: ${play.tokens} prize token${play.tokens === 1 ? '' : 's'} (${gc.tokens} now).`, { gameCorner: { event: 'done', player: player.id, game: play.game, tokens: play.tokens, total: gc.tokens } });
}

// ---- the counter: a prize ----------------------------------------------------------------------------------------------
export function takePrize(state, id) {
  const player = currentPlayer(state);
  const prize = prizeOf(state.config, id);
  const gc = player.gameCorner;
  gc.tokens -= prize.cost;
  gc.spent += prize.cost;
  gc.prizes[id] = (gc.prizes[id] ?? 0) + 1;
  if (prize.pokemon) {
    gc.porygonWeek = state.turn.round;
    const mon = createPokemonInstance(state, prize.pokemon);
    markSeen(player, prize.pokemon);
    const where = addCaughtPokemon(state, player, mon);
    log(state, 'action', `🎪 ${player.name} trades ${prize.cost} prize tokens for ${getSpecies(prize.pokemon).name}${where === 'reserve' ? ' (in the reserve: the team is full)' : ''}!`, { gameCorner: { event: 'prize', player: player.id, item: id, cost: prize.cost, pokemon: prize.pokemon, where } });
  } else {
    addItem(player, id, 1);
    log(state, 'action', `🎪 ${player.name} trades ${prize.cost} prize tokens for a ${ITEMS[id].name}.`, { gameCorner: { event: 'prize', player: player.id, item: id, cost: prize.cost } });
  }
}

// ---- why an action is not legal (turnEngine.explainIllegal; the table says it in Polish from the codes) -----------------
const CODE_EN = {
  off: 'This game has no Game Corner', ai: 'The Game Corner is for the family (never an AI player)', place: 'The Game Corner is in Celadon City',
  rocket: 'Team Rocket holds the Game Corner — free Celadon first', plot: 'Team Rocket is in Celadon — the Game Corner is closed', busy: 'Finish what is going on first',
  week: 'One Game Corner challenge per week', enough: 'Your tokens already pay for every prize still on the counter', actions: 'A challenge needs a free action', game: 'No such challenge',
  stock: 'No more of that prize for you', roster: 'There is no Porygon in this game', haveGc: 'You already have a Porygon from the Game Corner', questDone: 'You already have the Porygon of „Sztuczny Pokémon”',
  questActive: 'Your Porygon waits in the quest „Sztuczny Pokémon” (give it up first to take this one)', badges: 'Porygon waits for more badges', tokens: 'Not enough prize tokens', unknown: 'No such prize',
};
export function gameCornerIllegalText(state, action) {
  const player = currentPlayer(state);
  const gc = state.gameCorner;
  if (!usesGameCorner(state.config) || !gc) return CODE_EN.off;
  if (gc.play && !['gameCornerFlip', 'gameCornerPick'].includes(action.type)) return 'Finish the Game Corner challenge first';
  if (gc.inside && !isGameCornerAction(action.type)) return 'Leave the Game Corner first';
  if (action.type === 'gameCornerEnter') return CODE_EN[enterBlock(state, player)?.code] ?? 'You are in the Game Corner already';
  if (!gc.inside && !gc.play) return 'Go into the Game Corner first';
  if (action.type === 'gameCornerPlay') return CODE_EN[playBlock(state, player, action.choice)?.code] ?? 'A challenge is running';
  if (action.type === 'gameCornerPrize') { const b = prizeBlock(state, player, action.item); return b ? `${CODE_EN[b.code]}${b.code === 'badges' ? ` (${b.badges})` : b.code === 'tokens' ? ` (${b.need} needed, ${b.have} held)` : ''}` : 'Not now'; }
  if (action.type === 'gameCornerFlip') return !gc.play || gc.play.game !== 'pairs' ? 'No „Pary” challenge is running' : 'That card is face up already (or not on the table)';
  if (action.type === 'gameCornerPick') return !gc.play || gc.play.game === 'pairs' ? 'No question is waiting' : 'That picture is not one of this round\'s';
  return 'Not now';
}

export const isGameCornerAction = (type) => typeof type === 'string' && type.startsWith('gameCorner');
