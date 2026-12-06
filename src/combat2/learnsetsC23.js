// COMBAT 2.3 — the C23-ONLY learnset variant (rules.c23Learnsets 'l1', a DEV pilot, OFF in every set; ?dev=c23moves). It
// counts ONLY in a 2.3 game (moveEffects 'c23' / 'c23t' — engine/combatMoves.js usesC23Learnsets); alone it changes nothing.
// ChatGPT review 27.11 20:13: 44 species still have two Powerful moves of the SAME c23 family, so choosing between them is
// cosmetic — „don't edit 2.2 shared learnsets: present a C23-only variant for a representative subset”. The shared table
// (combat2/learnsets.js FAMILY_MOVES — Combat 2.2, every TM list, every 2.2 game) is NOT touched: this file derives its own.
//
// One swap per evolution line: the entry that MAKES the twin (the later stage's, or a one-stage species' second move) is
// replaced IN PLACE — the same position, the same opening stage — by an existing move (no new move: moves.js is frozen) of
// ANOTHER c23 family that the species knows in Red / Blue (a TM) or in later canon. In place means the same number of
// options in the same order: a Pokémon created by its uid (combatMoves.rollKnownMoves — hashIndex over the list) knows
// either the same move as in c23 or the swapped-in one, nothing else changes. The first stages keep their lists (a twin
// only exists in the later forms), a line still only ADDS options (evolution carry-over) and every move keeps the learnset
// rule (learnsets.js typeConsistent) — c23LearnsetsProblem checks all of it.
//
// The subset (14 lines; docs/design/COMBAT_2_3_PILOT.md §7): the four characters' starter options whose line has a twin
// (8 of 10 — Pikachu's and Zubat's lines have none) + the 6 twin lines a family catches most often by week 20 / 40 of the
// family game (tools/analysis/combat23-learnsets.mjs --only caught: Meowth, Spearow, Pidgey, Abra, Tentacool, Doduo).
import { EEVEE_FORMS, KANTO151_EXTRA, POKEMON } from '../data/pokemon.js';
import { MOVE_DEFINITIONS } from './moves.js';
import { familyOf23 } from './moveFamilies23.js';
import { FAMILY_MOVES, learnsetFor, typeConsistent } from './learnsets.js';

const swap = (from, to, canon) => Object.freeze({ slot: 'powerful', from, to, canon });
// version → evolution family → the one swap ({ slot, from, to, canon: where the species knows `to` })
export const C23_LEARNSET_SWAPS = Object.freeze({
  l1: Object.freeze({
    bulbasaur: swap('solarBeam', 'petalDance', 'Venusaur: Petal Dance od 4. generacji'),
    charmander: swap('fireBlast', 'hyperBeam', 'TM15 (Red / Blue)'),
    squirtle: swap('hydroPump', 'bodySlam', 'TM08 (Red / Blue)'),
    staryu: swap('hydroPump', 'hyperBeam', 'TM15 (Red / Blue)'),
    psyduck: swap('hydroPump', 'doubleEdge', 'TM10 (Red / Blue)'),
    goldeen: swap('furyAttack', 'takeDown', 'TM09 (Red / Blue)'),
    geodude: swap('earthquake', 'bodySlam', 'TM08 (Red / Blue)'),
    onix: swap('dig', 'doubleEdge', 'TM10 (Red / Blue), później z poziomu'),
    meowth: swap('slash', 'hyperBeam', 'TM15 (Red / Blue)'),
    spearow: swap('drillPeck', 'hyperBeam', 'TM15 (Red / Blue)'),
    pidgey: swap('skyAttack', 'doubleEdge', 'TM10 (Red / Blue)'),
    abra: swap('psychic', 'hyperBeam', 'TM15 (Red / Blue)'),
    tentacool: swap('hydroPump', 'acid', 'Red / Blue: z poziomu (pierwszy ruch Tentacoola)'),
    doduo: swap('triAttack', 'bodySlam', 'TM08 (Red / Blue)'),
  }),
});
export const C23_LEARNSET_VERSIONS = Object.freeze(Object.keys(C23_LEARNSET_SWAPS));

// The same derivation as learnsets.js (an entry [move, minStage] opens at that stage; Eevee's forms add their own) — copied
// here so that file stays byte for byte as Combat 2.2 left it.
const moveOf = (e) => (Array.isArray(e) ? e[0] : e);
const entry = (e) => (Array.isArray(e) ? { move: e[0], minStage: e[1] } : { move: e, minStage: 1 });
const open = (list, stage) => list.map(entry).filter((e) => e.minStage <= stage).map((e) => e.move);
const swapped = (list, s) => list.map((e) => (moveOf(e) !== s.from ? e : Array.isArray(e) ? Object.freeze([s.to, e[1]]) : s.to));
function familyMovesOf(version) {
  return Object.fromEntries(Object.entries(C23_LEARNSET_SWAPS[version]).map(([family, s]) => {
    const fam = FAMILY_MOVES[family];
    return [family, Object.freeze({ ...fam, [s.slot]: Object.freeze(swapped(fam[s.slot], s)) })];
  }));
}
function learnsetOf(species, fam) {
  const form = fam.forms?.[species.id] ?? { special: [], powerful: [] };
  return Object.freeze({
    basic: fam.basic,
    special: Object.freeze([...open(fam.special, species.stage), ...form.special]),
    powerful: Object.freeze([...open(fam.powerful, species.stage), ...form.powerful]),
  });
}
const ALL_SPECIES = [...POKEMON, ...EEVEE_FORMS, ...KANTO151_EXTRA];
// version → species id → its learnset — ONLY the species of a swapped line (every other species: learnsets.js, unchanged)
export const C23_LEARNSETS = Object.freeze(Object.fromEntries(C23_LEARNSET_VERSIONS.map((v) => {
  const fams = familyMovesOf(v);
  return [v, Object.freeze(Object.fromEntries(ALL_SPECIES.filter((s) => fams[s.family]).map((s) => [s.id, learnsetOf(s, fams[s.family])])))];
})));

// One species' learnset in a game of this variant version (null / unknown: the shared 2.2 learnset, the very same object).
export const learnsetC23 = (version, speciesId) => C23_LEARNSETS[version]?.[speciesId] ?? learnsetFor(speciesId);

// The groups of moves of one list that share a c23 family (a status move: the family AND its status) — [[id, id], …].
export function sameFamilyTwins23(list) {
  const by = {};
  for (const id of list) {
    const fx = familyOf23(id);
    if (!fx) continue;
    const key = fx.family === 'status' ? `status:${fx.status}` : fx.family;
    (by[key] ??= []).push(id);
  }
  return Object.values(by).filter((ids) => ids.length >= 2);
}

// Why a version is invalid (null when valid). The tests run it.
export function c23LearnsetsProblem(version) {
  const swaps = C23_LEARNSET_SWAPS[version];
  if (!swaps) return `unknown version ${version}`;
  for (const [family, s] of Object.entries(swaps)) {
    const fam = FAMILY_MOVES[family];
    if (!fam) return `${family}: not an evolution family of the shared learnsets`;
    const from = MOVE_DEFINITIONS[s.from];
    const to = MOVE_DEFINITIONS[s.to];
    if (!from || !to) return `${family}: ${!from ? s.from : s.to} is not a move of the catalogue`;
    if (from.slot !== s.slot || to.slot !== s.slot) return `${family}: ${s.from} → ${s.to} is not ${s.slot} → ${s.slot}`;
    if (!fam[s.slot].some((e) => moveOf(e) === s.from)) return `${family}: ${s.from} is not in its ${s.slot} list`;
    if (fam[s.slot].some((e) => moveOf(e) === s.to)) return `${family}: ${s.to} is in its ${s.slot} list already`;
    if (familyOf23(s.from).family === familyOf23(s.to).family) return `${family}: ${s.from} → ${s.to} stays in the family ${familyOf23(s.to).family}`;
    if (!s.canon) return `${family}: no canon note for ${s.to}`;
    const line = ALL_SPECIES.filter((sp) => sp.family === family);
    for (const sp of line) {
      const l = C23_LEARNSETS[version][sp.id];
      const base = learnsetFor(sp.id);
      for (const slot of ['special', 'powerful']) {
        if (l[slot].length !== base[slot].length) return `${sp.id}: ${slot} has ${l[slot].length} options, 2.2 ${base[slot].length} — a swap is in place`;
        for (const id of l[slot]) if (!typeConsistent(sp, MOVE_DEFINITIONS[id])) return `${sp.id}: ${id} breaks the learnset type rule`;
      }
      for (const later of line.filter((x) => x.stage > sp.stage && !(EEVEE_FORMS.includes(x) && EEVEE_FORMS.includes(sp)))) {
        for (const slot of ['special', 'powerful']) {
          const lost = l[slot].filter((id) => !C23_LEARNSETS[version][later.id][slot].includes(id));
          if (lost.length) return `${sp.id} → ${later.id}: ${lost.join(', ')} not carried over`;
        }
      }
    }
  }
  return null;
}
