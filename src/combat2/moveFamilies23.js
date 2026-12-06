// COMBAT 2.3 — the move families (rules.moveEffects 'c23', a DEV pilot; design: docs/design/COMBAT_2_3_MOVES_DESIGN.md
// §3–§5, Piotr's DEV GO 27.11). Combat 2.2 (moves.js) stays FROZEN: the same move ids, the same slots, learnsets and TMs —
// only a 2.3 game reads a move's effect from here (engine/combatMoves.js effectOf23). A game without the switch never
// touches this file.
//
// FAMILIES_23   the CLOSED list of 9 families (a new family is a design decision, not data): its slot, the legal values
//               of its parameters, its icon and Polish name, the one sentence for a child (≤ 12 words)
// MOVE_FAMILY_23  every Special / Powerful move of the catalogue → { family, ...params } — exactly one family each
//
// The rules (§3), all on the ATTACK ROLL — a sure hit rolls nothing, so it never takes a token:
//   status     unchanged: an attack; on a hit (+ the status die of a set that has one) the move's status
//   guard      unchanged: an attack + a shield on ITSELF — the next attack on it −1 ❤ (gone after it, also a miss)
//   feint      an attack + a token on the OPPONENT: its next attack roll is 2 dice, the LOWER counts
//   setup      NO attack now; a token on itself: its next attack roll +3 (with a Powerful's +2 as well)
//   drain      unchanged: an attack; the hearts it takes come back (up to full)
//   sure       unchanged numbers: no roll, always 1 ❤, types ignored (Quick Attack joins it)
//   power      unchanged: +2, misses on 1–2
//   elemental  +1, misses on 1–2; a NATURAL 6 that hits → the status of the move's type (no separate status die)
//   recoil     +3, misses only on 1; on a hit the user loses 1 ❤ — never its last
// Tokens (feint, setup) live in state.encounter (plain JSON), never on the Pokémon; a switch, a faint or the battle's end
// takes them; a sleep / paralysis block keeps them (no roll was made).
import { MOVE_DEFINITIONS } from './moves.js';
import { STATUS_DEFINITIONS, STATUS_IDS } from './statuses.js';

export const FAMILIES_23 = Object.freeze({
  status: Object.freeze({ slot: 'special', icon: '✨', pl: 'Stan', params: { status: STATUS_IDS }, kidPl: 'Gdy trafi, przeciwnik może dostać stan — np. zasnąć.' }),
  guard: Object.freeze({ slot: 'special', icon: '🛡️', pl: 'Tarcza', params: { reduce: [1] }, kidPl: 'Atakuje i stawia tarczę: następny cios w niego słabszy.' }),
  feint: Object.freeze({ slot: 'special', icon: '🌫️', pl: 'Zmyłka', params: { dice: [2] }, kidPl: 'Atakuje i myli przeciwnika: rzuci dwiema kostkami, liczy się gorsza.' }),
  setup: Object.freeze({ slot: 'special', icon: '💪', pl: 'Rozgrzewka', params: { next: [3] }, kidPl: 'Teraz się rozgrzewa i nie atakuje — następny atak +3.' }),
  drain: Object.freeze({ slot: 'special', icon: '❤️', pl: 'Wysysanie', params: {}, kidPl: 'Atakuje i odzyskuje tyle serc, ile zabrał.' }),
  sure: Object.freeze({ slot: 'special', icon: '🎯', pl: 'Pewny cios', params: { amount: [1] }, kidPl: 'Bez rzutu: zawsze trafia i zabiera 1 serce.' }),
  power: Object.freeze({ slot: 'powerful', icon: '💥', pl: 'Moc', params: { bonus: [2] }, kidPl: 'Mocny cios +2, ale na kostce 1 i 2 pudłuje.' }),
  elemental: Object.freeze({ slot: 'powerful', icon: '💥', pl: 'Żywioł', params: { bonus: [1], status: ['burn', 'paralysis', 'poison'] }, kidPl: 'Cios +1, pudło na 1–2; szóstka na kostce — dodatkowo stan!' }),
  recoil: Object.freeze({ slot: 'powerful', icon: '🐏', pl: 'Taran', params: { bonus: [3], recoil: [1] }, kidPl: 'Bardzo mocny cios +3, ale sam traci 1 serce.' }),
});
export const FAMILY_IDS_23 = Object.freeze(Object.keys(FAMILIES_23));

// The faces on which an attack of the family misses (a natural 1 always misses — config.combat.naturalOneMisses).
export const MISS_FACES_23 = Object.freeze({ power: Object.freeze([1, 2]), elemental: Object.freeze([1, 2]), recoil: Object.freeze([1]) });

// Elemental: the status a natural 6 brings, by the move's type (Body Slam paralyses, Twineedle poisons — the canon's).
export const ELEMENT_STATUS_23 = Object.freeze({ fire: 'burn', electric: 'paralysis', poison: 'poison' });
const ELEMENT_EXCEPTIONS = Object.freeze({ bodySlam: 'paralysis', twineedle: 'poison' });

const fam = (family, ids, params = {}) => ids.map((id) => [id, Object.freeze({ family, ...params })]);
const statusOf22 = (id) => MOVE_DEFINITIONS[id].effect.status; // the status moves keep 2.2's status, unchanged
const LIST = [
  // ---- special (37) ----
  ...['poisonSting', 'poisonPowder', 'poisonGas', 'smog', 'ember', 'fireSpin', 'thunderWave', 'stunSpore', 'glare', 'lick', 'sleepPowder', 'spore', 'sing', 'hypnosis'].map((id) => [id, Object.freeze({ family: 'status', status: statusOf22(id) })]),
  ...fam('guard', ['withdraw', 'harden', 'defenseCurl', 'reflect'], { reduce: 1 }),
  ...fam('feint', ['growl', 'sandAttack', 'smokescreen', 'stringShot', 'supersonic', 'doubleTeam', 'splash'], { dice: 2 }),
  ...fam('setup', ['focusEnergy', 'swordsDance', 'leer', 'tailWhip', 'screech'], { next: 3 }),
  ...fam('drain', ['absorb', 'leechLife']),
  ...fam('sure', ['nightShade', 'seismicToss', 'sonicBoom', 'swift', 'quickAttack'], { amount: 1 }),
  // ---- powerful (50) ----
  ...fam('power', ['hyperFang', 'stomp', 'furySwipes', 'furyAttack', 'payDay', 'eggBomb', 'slam', 'slash', 'megaPunch', 'doubleSlap', 'triAttack', 'fireBlast', 'bubbleBeam', 'hydroPump', 'surf', 'crabhammer', 'waterfall', 'clamp', 'thunder', 'razorLeaf', 'solarBeam', 'iceBeam', 'auroraBeam', 'crossChop', 'dig', 'earthquake', 'bonemerang', 'wingAttack', 'drillPeck', 'skyAttack', 'psybeam', 'psychic', 'pinMissile', 'rockSlide', 'shadowBall'], { bonus: 2 }),
  ...['flamethrower', 'firePunch', 'thunderbolt', 'thunderPunch', 'bodySlam', 'sludge', 'acid', 'twineedle'].map((id) => [id, Object.freeze({ family: 'elemental', bonus: 1, status: ELEMENT_EXCEPTIONS[id] ?? ELEMENT_STATUS_23[MOVE_DEFINITIONS[id].type] })]),
  ...fam('recoil', ['takeDown', 'doubleEdge', 'submission', 'thrash', 'petalDance', 'hyperBeam', 'skullBash'], { bonus: 3, recoil: 1 }),
];
export const MOVE_FAMILY_23 = Object.freeze(Object.fromEntries(LIST));

// The 2.3 effect of a move ({ family, ...params }), or null for a basic attack / a move outside the families.
export const familyOf23 = (id) => MOVE_FAMILY_23[id] ?? null;

// Why the family table is invalid (null when valid): every Special / Powerful move of the catalogue in exactly ONE family
// of its slot, with legal parameters; nothing else listed; every family used. The tests run it.
export function familiesProblem23() {
  const ids = LIST.map(([id]) => id);
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup) return `${dup}: in two families`;
  for (const m of Object.values(MOVE_DEFINITIONS)) {
    const fx = MOVE_FAMILY_23[m.id];
    if (m.slot === 'basic') {
      if (fx) return `${m.id}: a basic attack has no family`;
      continue;
    }
    if (!fx) return `${m.id}: no family`;
    const f = FAMILIES_23[fx.family];
    if (!f) return `${m.id}: unknown family ${fx.family}`;
    if (f.slot !== m.slot) return `${m.id}: family ${fx.family} is ${f.slot}, the move is ${m.slot}`;
    for (const key of Object.keys(fx)) if (key !== 'family' && !Object.hasOwn(f.params, key)) return `${m.id}: unknown parameter ${key}`;
    for (const [key, legal] of Object.entries(f.params)) if (!legal.includes(fx[key])) return `${m.id}: ${key} = ${fx[key]} not in ${legal}`;
  }
  for (const id of ids) if (!MOVE_DEFINITIONS[id]) return `${id}: not a move of the catalogue`;
  const used = new Set(Object.values(MOVE_FAMILY_23).map((fx) => fx.family));
  const unused = FAMILY_IDS_23.filter((f) => !used.has(f));
  return unused.length ? `families without a move: ${unused.join(', ')}` : null;
}

// The kid-simple card sentence (Polish) of a move in 2.3 — generated from its family, never hand-typed per move.
export function moveText23(m) {
  const fx = familyOf23(m.id);
  if (!fx) return 'Zwykły atak.';
  const once = ' Raz na walkę.';
  switch (fx.family) {
    case 'status': return `Atak; gdy trafi — ${STATUS_DEFINITIONS[fx.status].onHitPl}.${once}`;
    case 'elemental': return `Cios +${fx.bonus}, pudło na 1–2; szóstka na kostce — ${STATUS_DEFINITIONS[fx.status].pl.toLowerCase()}!${once}`;
    default: return `${FAMILIES_23[fx.family].kidPl}${once}`;
  }
}
