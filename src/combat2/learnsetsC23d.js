// COMBAT 2.3 DIVERSITY (F9, rules.c23Diversity 'd2' — a DEV pilot, OFF in every set; ?dev=c23div; docs/design/C23_DIVERSITY.md).
// The d2 learnsets of ALL 151 species (+ Eevee's three forms): the shared Combat 2.2 learnsets (learnsets.js — byte for byte,
// every 2.2 / 2.3 game and every TM list of those games reads them) PLUS the additions below. Nothing is ever removed or
// swapped: every species keeps every move it had (Alakazam's Psychic, Golem's Earthquake, Blastoise's Hydro Pump, Venusaur's
// Solar Beam, Charizard's Fire Blast …) — the owner's rule (01.12.2026: „preserve and differentiate iconic moves”); the
// difference between two moves is their d2 effect (effectsC23d.js).
//
// Every addition is a move the species learns in Red / Blue (level or TM — `canon`), opened at a stage of the evolution line
// ([move, minStage], like learnsets.js), appended AFTER the 2.2 options. So:
//   * a species' 2.2 options are the first ones of its d2 list, in the same order — a starter still knows its family's first
//     Special (Squirtle Skorupa, Pikachu Fala elektryczna …): the same Pokémon;
//   * a line only ADDS options (evolution carry-over: what a Pokémon knows stays legal in every later form);
//   * the learnset type rule holds (the species' types, Normal, the move's canonical crossovers — movesC23d.js);
//   * no species has two Special or two Powerful options with the SAME d2 effect (twinsD2) — d2LearnsetsProblem checks it.
// Which moves an instance knows is still decided once, from its uid (combatMoves.rollKnownMoves), and stored on it.
import { EEVEE_FORMS, KANTO151_EXTRA, POKEMON } from '../data/pokemon.js';
import { FAMILY_MOVES, ROSTER151_FAMILY_MOVES } from './learnsets.js';
import { D2_CROSSOVERS, anyMove } from './movesC23d.js';
import { effectOfD2, twinsD2 } from './effectsC23d.js';

const F = Object.freeze;
const add = (special = [], powerful = [], canon = {}, forms = null) => F({ special: F(special), powerful: F(powerful), canon: F(canon), ...(forms ? { forms: F(forms) } : {}) });
// evolution family → the d2 additions ({ special, powerful: [move | [move, minStage]], canon: { move: where in Red / Blue } })
export const D2_ADDITIONS = F({
  bulbasaur: add(['leechSeed'], [], { leechSeed: 'Bulbasaur: Leech Seed, poziom 7' }),
  charmander: add([['fireSpin', 2]], [['slash', 2]], { fireSpin: 'Charmeleon: Fire Spin, poziom 56 (Charizard 55)', slash: 'Charmeleon: Slash, poziom 39 (Charmander 36)' }),
  caterpie: add([], [['psybeam', 3]], { psybeam: 'Butterfree: Psybeam, poziom 26' }),
  rattata: add([], [['superFang', 2]], { superFang: 'Raticate: Super Fang, poziom 41' }),
  oddish: add([], ['acid'], { acid: 'Oddish: Acid, poziom 15' }),
  diglett: add([], [['slash', 2]], { slash: 'Dugtrio: Slash, poziom 35 (Diglett 31)' }),
  growlithe: add([], [['takeDown', 2]], { takeDown: 'Growlithe: Take Down, poziom 39; Arcanine: TM09' }),
  abra: add([['kinesis', 2], ['recover', 2]], [], { kinesis: 'Kadabra: Kinesis (pierwszy ruch Kadabry)', recover: 'Kadabra / Alakazam: Recover, poziom 33' }),
  tentacool: add([['barrier', 2]], ['acid'], { acid: 'Tentacool: Acid (pierwszy ruch)', barrier: 'Tentacruel: Barrier, poziom 35 (Tentacool 33)' }),
  seel: add([], [['blizzard', 2]], { blizzard: 'Dewgong: TM14 Blizzard' }),
  gastly: add(['confuseRay'], [['dreamEater', 2]], { confuseRay: 'Gastly: Confuse Ray (pierwszy ruch)', dreamEater: 'Haunter / Gengar: Dream Eater, poziom 38 (Gastly 35)' }),
  onix: add(['bind'], [], { bind: 'Onix: Bind, poziom 15' }),
  krabby: add([], ['stomp'], { stomp: 'Krabby: Stomp, poziom 25' }),
  staryu: add([['recover', 2]], [], { recover: 'Starmie: Recover (Staryu poziom 37)' }),
  magikarp: add([], [['dragonRage', 2]], { dragonRage: 'Gyarados: Dragon Rage, poziom 32' }),
  lapras: add(['confuseRay'], [], { confuseRay: 'Lapras: Confuse Ray, poziom 31' }),
  eevee: add([], [], {
    acidArmor: 'Vaporeon: Acid Armor, poziom 42', pinMissile: 'Jolteon: Pin Missile, poziom 42', fireSpin: 'Flareon: Fire Spin, poziom 44',
  }, { vaporeon: F({ special: F(['acidArmor']), powerful: F([]) }), jolteon: F({ special: F([]), powerful: F(['pinMissile']) }), flareon: F({ special: F(['fireSpin']), powerful: F([]) }) }),
  aerodactyl: add([], ['hyperBeam'], { hyperBeam: 'Aerodactyl: Hyper Beam, poziom 54' }),
  nidoranm: add([], [['thrash', 3]], { thrash: 'Nidoking: Thrash, poziom 23' }),
  vulpix: add(['confuseRay'], [], { confuseRay: 'Vulpix: Confuse Ray, poziom 21' }),
  jigglypuff: add(['rest'], ['bodySlam'], { rest: 'Jigglypuff: Rest, poziom 34', bodySlam: 'Jigglypuff: Body Slam, poziom 24' }),
  venonat: add(['leechLife'], [['psychic', 2]], { leechLife: 'Venonat: Leech Life, poziom 24', psychic: 'Venomoth: Psychic, poziom 50' }),
  mankey: add([], ['lowKick'], { lowKick: 'Mankey: Low Kick, poziom 9' }),
  machop: add([], ['lowKick'], { lowKick: 'Machop: Low Kick, poziom 20' }),
  bellsprout: add([], [['slam', 3]], { slam: 'Victreebel: Slam (Bellsprout poziom 42)' }),
  ponyta: add([], [['takeDown', 2]], { takeDown: 'Rapidash: Take Down (Ponyta poziom 39)' }),
  farfetchd: add([], ['furyAttack'], { furyAttack: 'Farfetch\'d: Fury Attack, poziom 15' }),
  doduo: add([], ['furyAttack'], { furyAttack: 'Doduo: Fury Attack, poziom 24' }),
  grimer: add([['acidArmor', 2]], [], { acidArmor: 'Muk: Acid Armor, poziom 60 (Grimer 55)' }),
  shellder: add([], [['blizzard', 2], ['spikeCannon', 2]], { blizzard: 'Cloyster: TM14 Blizzard', spikeCannon: 'Cloyster: Spike Cannon, poziom 50' }),
  drowzee: add([], ['dreamEater'], { dreamEater: 'Drowzee / Hypno: TM42 Dream Eater' }),
  voltorb: add(['swift'], [], { swift: 'Voltorb: Swift, poziom 36' }),
  exeggcute: add(['leechSeed'], [], { leechSeed: 'Exeggcute: Leech Seed, poziom 28' }),
  rhyhorn: add([], [['furyAttack', 2]], { furyAttack: 'Rhydon: Fury Attack (Rhyhorn poziom 35)' }),
  chansey: add(['softboiled'], [], { softboiled: 'Chansey: TM41 Softboiled' }),
  tangela: add(['bind'], [], { bind: 'Tangela: Bind, poziom 29' }),
  kangaskhan: add(['tailWhip'], [], { tailWhip: 'Kangaskhan: Tail Whip, poziom 26' }),
  pinsir: add(['seismicToss'], [], { seismicToss: 'Pinsir: Seismic Toss, poziom 25' }),
  hitmonlee: add([], ['hiJumpKick', 'doubleKick'], { hiJumpKick: 'Hitmonlee: Hi Jump Kick, poziom 48', doubleKick: 'Hitmonlee: Double Kick (pierwszy ruch)' }),
  hitmonchan: add([], ['firePunch', 'icePunch', 'thunderPunch'], { firePunch: 'Hitmonchan: Fire Punch, poziom 38', icePunch: 'Hitmonchan: Ice Punch, poziom 33', thunderPunch: 'Hitmonchan: Thunder Punch, poziom 43' }),
  mrmime: add(['barrier'], [], { barrier: 'Mr. Mime: Barrier (pierwszy ruch)' }),
  jynx: add([], ['blizzard'], { blizzard: 'Jynx: Blizzard, poziom 58' }),
  ditto: add(['transform'], [], { transform: 'Ditto: Transform (jego jedyny ruch)' }),
  porygon: add(['recover'], ['psybeam'], { recover: 'Porygon: Recover, poziom 28', psybeam: 'Porygon: Psybeam, poziom 23' }),
  omanyte: add([], [['spikeCannon', 2]], { spikeCannon: 'Omastar: Spike Cannon, poziom 44' }),
  kabuto: add(['absorb'], [], { absorb: 'Kabuto: Absorb, poziom 34' }),
  snorlax: add(['rest'], [], { rest: 'Snorlax: Rest, poziom 35' }),
  articuno: add([], ['blizzard'], { blizzard: 'Articuno: Blizzard, poziom 51' }),
  zapdos: add([], ['thunderbolt'], { thunderbolt: 'Zapdos: TM24 Thunderbolt' }),
  moltres: add([], ['fireBlast'], { fireBlast: 'Moltres: TM38 Fire Blast' }),
  dratini: add(['thunderWave'], [['dragonRage', 2]], { thunderWave: 'Dratini: Thunder Wave, poziom 10', dragonRage: 'Dragonair: Dragon Rage, poziom 45 (Dratini 40)' }),
  mewtwo: add(['recover', 'barrier'], [], { recover: 'Mewtwo: Recover, poziom 70', barrier: 'Mewtwo: Barrier, poziom 63' }),
  mew: add(['transform'], [], { transform: 'Mew: Transform, poziom 10' }),
});

// The species of the d2 learnsets: the 129 of the roster, Eevee's 3 forms and the 19 of the full Pokédex — all 151.
export const D2_SPECIES = F([...POKEMON, ...EEVEE_FORMS, ...KANTO151_EXTRA]);
const entry = (e) => (Array.isArray(e) ? { move: e[0], minStage: e[1] } : { move: e, minStage: 1 });
const open = (list, stage) => (list ?? []).map(entry).filter((x) => x.minStage <= stage).map((x) => x.move);
const baseFamily = (family) => FAMILY_MOVES[family] ?? ROSTER151_FAMILY_MOVES[family];
// The 2.2 options first (exactly learnsets.js's derivation, a form's own after them), then the d2 additions.
function learnsetOf(species) {
  const fam = baseFamily(species.family);
  if (!fam) throw new Error(`No family moves for ${species.id}`);
  const plus = D2_ADDITIONS[species.family] ?? {};
  const form = fam.forms?.[species.id] ?? { special: [], powerful: [] };
  const plusForm = plus.forms?.[species.id] ?? { special: [], powerful: [] };
  const list = (slot) => F([...open(fam[slot], species.stage), ...form[slot], ...open(plus[slot], species.stage), ...plusForm[slot]]);
  return F({ basic: fam.basic, special: list('special'), powerful: list('powerful') });
}
export const D2_LEARNSETS = F(Object.fromEntries(D2_SPECIES.map((s) => [s.id, learnsetOf(s)])));

// One species' d2 learnset. The reader carries the move lookup of both catalogues (knownMoves.canLearn reads `moveOf`).
export function learnsetD2(speciesId) {
  const l = D2_LEARNSETS[speciesId];
  if (!l) throw new Error(`No d2 learnset for ${speciesId}`);
  return l;
}
learnsetD2.moveOf = anyMove;

// Where a species learns a move in the d2 learnsets: its stage ('2.2' — a shared option; 'd2' — an addition, with the canon note).
export function originD2(speciesId, moveId) {
  const s = D2_SPECIES.find((x) => x.id === speciesId);
  const fam = baseFamily(s.family);
  const plus = D2_ADDITIONS[s.family];
  const find = (list) => (list ?? []).map(entry).find((x) => x.move === moveId);
  for (const slot of ['special', 'powerful']) {
    const base = find(fam[slot]) ?? (fam.forms?.[s.id]?.[slot]?.includes(moveId) ? { move: moveId, minStage: s.stage } : null);
    if (base) return { source: '2.2', minStage: base.minStage, slot };
    const more = find(plus?.[slot]) ?? (plus?.forms?.[s.id]?.[slot]?.includes(moveId) ? { move: moveId, minStage: s.stage } : null);
    if (more) return { source: 'd2', minStage: more.minStage, slot, canon: plus.canon[moveId] };
  }
  return null;
}

// The learnset type rule of 2.2 (learnsets.js typeConsistent) with the d2 crossovers (movesC23d.js D2_CROSSOVERS).
export function typeConsistentD2(species, move) {
  if (move.slot === 'basic') return true;
  return species.types.includes(move.type) || move.type === 'normal'
    || (move.alsoTypes ?? []).some((t) => species.types.includes(t)) || (move.alsoFamilies ?? []).includes(species.family)
    || (D2_CROSSOVERS[move.id] ?? []).includes(species.family);
}

// The species allowed to keep two options of the SAME d2 effect, with the reason — empty: no exact twin anywhere.
export const D2_JUSTIFIED_TWINS = F({});

// Why the d2 learnsets are invalid (null when valid). The tests run it.
export function d2LearnsetsProblem() {
  for (const [family, plus] of Object.entries(D2_ADDITIONS)) {
    const fam = baseFamily(family);
    if (!fam) return `${family}: not an evolution family`;
    for (const slot of ['special', 'powerful']) {
      for (const e of [...plus[slot], ...Object.values(plus.forms ?? {}).flatMap((f) => f[slot])]) {
        const { move } = entry(e);
        const m = anyMove(move);
        if (!m) return `${family}: ${move} is not a move`;
        if (m.slot !== slot) return `${family}: ${move} is ${m.slot}, listed as ${slot}`;
        if (!plus.canon[move]) return `${family}: no canon note for ${move}`;
        if ((fam[slot] ?? []).some((x) => entry(x).move === move)) return `${family}: ${move} is a 2.2 option already`;
      }
    }
  }
  for (const s of D2_SPECIES) {
    const l = D2_LEARNSETS[s.id];
    const fam = baseFamily(s.family);
    const form = fam.forms?.[s.id] ?? { special: [], powerful: [] };
    for (const slot of ['special', 'powerful']) {
      const shared = [...open(fam[slot], s.stage), ...form[slot]];
      if (JSON.stringify(l[slot].slice(0, shared.length)) !== JSON.stringify(shared)) return `${s.id}: the 2.2 ${slot} options are not first`;
      if (new Set(l[slot]).size !== l[slot].length) return `${s.id}: ${slot} lists a move twice`;
      for (const id of l[slot]) {
        const m = anyMove(id);
        if (!m || m.slot !== slot) return `${s.id}: ${id} is not a ${slot} move`;
        if (!effectOfD2(id)) return `${s.id}: ${id} has no d2 effect`;
        if (!typeConsistentD2(s, m)) return `${s.id}: ${id} breaks the learnset type rule`;
      }
      const twins = twinsD2(l[slot]);
      if (twins.length && !D2_JUSTIFIED_TWINS[s.id]) return `${s.id}: ${slot} twins ${twins.map((t) => t.join(' = ')).join(', ')}`;
    }
    for (const later of D2_SPECIES.filter((x) => x.family === s.family && x.stage > s.stage && !(EEVEE_FORMS.includes(x) && EEVEE_FORMS.includes(s)))) {
      for (const slot of ['special', 'powerful']) {
        const lost = l[slot].filter((id) => !D2_LEARNSETS[later.id][slot].includes(id));
        if (lost.length) return `${s.id} → ${later.id}: ${lost.join(', ')} not carried over`;
      }
    }
  }
  return null;
}
