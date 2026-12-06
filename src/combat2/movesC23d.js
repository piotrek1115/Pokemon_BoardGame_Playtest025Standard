// COMBAT 2.3 DIVERSITY (F9, rules.c23Diversity 'd2' — a DEV pilot, OFF in every set; ?dev=c23div; owner order 01.12.2026
// „F9 — C23 MOVE DIVERSITY + BROADER CANON MOVE CATALOGUE”; docs/design/C23_DIVERSITY.md). The NEW moves of the d2 catalogue.
//
// Combat 2.2's catalogue (moves.js, MOVE_DEFINITIONS) stays FROZEN byte for byte: no id is changed, nothing is added there. A
// d2 game reads its moves through anyMove / getAnyMove — the 2.2 move first (the very same object), else one of the moves
// below. A game without the switch never has one of these ids on a Pokémon (they are only in the d2 learnsets), so every
// older game, save and replay resolves exactly the moves it always did.
//
// Every new move is a Gen 1 (Red / Blue) move of the species that get it in the d2 learnsets (learnsetsC23d.js, with the
// canon note there). `effect: { kind: 'c23d' }` marks it as a d2-only move: its rule is its d2 effect (effectsC23d.js), never a
// 2.2 effect. `alsoFamilies`: the canonical type crossovers (Dragon Rage on Gyarados …) — the learnset type rule of 2.2.
import { TYPE_IDS } from '../data/types.js';
import { MOVE_DEFINITIONS } from './moves.js';

const def = (id, name, pl, slot, type, extra = {}) => Object.freeze({ id, name, pl, slot, type, effect: Object.freeze({ kind: 'c23d' }), ...extra });
const LIST = [
  // ---- SPECIAL ----
  def('leechSeed', 'Leech Seed', 'Wysysające nasiona', 'special', 'grass'),
  def('bind', 'Bind', 'Ucisk', 'special', 'normal'),
  def('kinesis', 'Kinesis', 'Kineza', 'special', 'psychic'),
  def('confuseRay', 'Confuse Ray', 'Mylący promień', 'special', 'ghost', { alsoFamilies: Object.freeze(['vulpix', 'lapras']) }),
  def('recover', 'Recover', 'Regeneracja', 'special', 'normal'),
  def('softboiled', 'Softboiled', 'Miękkie jajko', 'special', 'normal'),
  def('rest', 'Rest', 'Odpoczynek', 'special', 'psychic', { alsoFamilies: Object.freeze(['snorlax', 'jigglypuff']) }),
  def('barrier', 'Barrier', 'Bariera', 'special', 'psychic', { alsoFamilies: Object.freeze(['tentacool']) }),
  def('acidArmor', 'Acid Armor', 'Kwasowy pancerz', 'special', 'poison', { alsoFamilies: Object.freeze(['eevee']) }),
  def('transform', 'Transform', 'Przemiana', 'special', 'normal'),
  // ---- POWERFUL ----
  def('superFang', 'Super Fang', 'Super kieł', 'powerful', 'normal'),
  def('dragonRage', 'Dragon Rage', 'Smoczy gniew', 'powerful', 'dragon', { alsoFamilies: Object.freeze(['magikarp']) }),
  def('blizzard', 'Blizzard', 'Śnieżyca', 'powerful', 'ice'),
  def('dreamEater', 'Dream Eater', 'Zjadacz snów', 'powerful', 'psychic', { alsoFamilies: Object.freeze(['gastly']) }),
  def('lowKick', 'Low Kick', 'Niskie kopnięcie', 'powerful', 'fighting'),
  def('hiJumpKick', 'Hi Jump Kick', 'Kopnięcie z wyskoku', 'powerful', 'fighting'),
  def('doubleKick', 'Double Kick', 'Podwójne kopnięcie', 'powerful', 'fighting'),
  def('icePunch', 'Ice Punch', 'Lodowy cios', 'powerful', 'ice', { alsoFamilies: Object.freeze(['hitmonchan']) }),
  def('spikeCannon', 'Spike Cannon', 'Działo kolców', 'powerful', 'normal'),
];

export const D2_MOVES = Object.freeze(Object.fromEntries(LIST.map((m) => [m.id, m])));
export const D2_MOVE_IDS = Object.freeze(LIST.map((m) => m.id));

// A move of either catalogue (2.2's first — the very same object), or null.
export const anyMove = (id) => MOVE_DEFINITIONS[id] ?? D2_MOVES[id] ?? null;
export function getAnyMove(id) {
  const m = anyMove(id);
  if (!m) throw new Error(`Unknown move: ${id}`);
  return m;
}

// The canonical type crossovers of 2.2 moves that only the d2 learnsets use (moves.js is frozen, so its `alsoFamilies` cannot
// grow): move id → the evolution families that know it in Red / Blue although its type is none of theirs.
export const D2_CROSSOVERS = Object.freeze({
  firePunch: Object.freeze(['hitmonchan']), // Hitmonchan: Fire Punch at level 38 (Red / Blue)
  thunderPunch: Object.freeze(['hitmonchan']), // Hitmonchan: Thunder Punch at level 43
  psybeam: Object.freeze(['caterpie', 'porygon']), // Butterfree: Psybeam at level 26 · Porygon: Psybeam at level 23
  pinMissile: Object.freeze(['eevee']), // Jolteon: Pin Missile at level 42
  absorb: Object.freeze(['kabuto']), // Kabuto: Absorb at level 34
  thunderWave: Object.freeze(['dratini']), // Dratini: Thunder Wave at level 10
  psychic: Object.freeze(['venonat']), // Venomoth: Psychic at level 50
  seismicToss: Object.freeze(['pinsir']), // Pinsir: Seismic Toss at level 25
});

// Why one new move is invalid (null when valid) — the checks of moves.js moveProblem that fit a d2 move. The tests run it.
export function d2MoveProblem(m) {
  if (!m || typeof m !== 'object') return 'not an object';
  if (!/^[a-z][A-Za-z]*$/.test(m.id)) return `bad id ${m.id}`;
  if (MOVE_DEFINITIONS[m.id]) return `${m.id}: already a 2.2 move — a new move never reuses an id`;
  if (typeof m.name !== 'string' || !m.name || typeof m.pl !== 'string' || !m.pl) return `${m.id}: names`;
  if (!['special', 'powerful'].includes(m.slot)) return `${m.id}: slot ${m.slot} (a new move is never a basic attack)`;
  if (!TYPE_IDS.includes(m.type)) return `${m.id}: bad type ${m.type}`;
  if (m.effect?.kind !== 'c23d') return `${m.id}: a d2 move has no 2.2 effect`;
  return null;
}
