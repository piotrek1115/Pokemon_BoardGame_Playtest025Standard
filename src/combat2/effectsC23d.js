// COMBAT 2.3 DIVERSITY (F9, rules.c23Diversity 'd2' — a DEV pilot, OFF in every set; ?dev=c23div; docs/design/C23_DIVERSITY.md).
// Every Special / Powerful move — the 87 of Combat 2.2 and the 19 new ones (movesC23d.js) — has its OWN d2 effect: a kind of a
// CLOSED list (a new kind is a design decision, not data) with its parameters. Only a d2 game reads this file
// (engine/combatC23d.js); Combat 2.2 (moves.js) and COMBAT 2.3's 9 families (moveFamilies23.js) stay byte for byte.
//
// Why: in COMBAT 2.3, 44 species have two Powerful moves of ONE family (Psychic = Psybeam, Earthquake = Rock Slide, Hydro Pump =
// Bubble Beam …) — a choice of names, not of play. The `l1` variant removed iconic moves to fix it; the owner rejected that.
// d2 KEEPS every move and gives the iconic ones their own short rule instead (canon-flavoured, one die rule each):
//   Psychic 💥 Moc +2 · Psybeam 🌫️ +1, a hit confuses · Earthquake 🌋 +3, a Flying Pokémon takes nothing · Rock Slide 💫 +1,
//   5–6 knocks it over (its next attack is lost) · Hydro Pump 💣 +4, misses on 1–3 · Bubble Beam / Surf 🎯 +1, always ≥ 1 ❤ ·
//   Solar Beam ☀️ charges (no attack), next attack +4 · Razor Leaf 🗡️ +1, a 6 takes 1 ❤ more · Fire Blast 💣 · Flamethrower ♨️
//   (2.3's Żywioł) · Drill Peck 💥 · Fury Attack 👊 two dice · Hyper Beam ⚡ +4, then rests · Dragon Rage 🐉 always 2 ❤ …
//
// The rules of the kinds (all on today's attack roll: d6 + attack + type; a total of 5 / 7 / 9 takes 1 / 2 / 3 ❤):
//   special  status · guard · feint · setup · drain · sure — exactly as COMBAT 2.3; and
//            expose     an attack + 👁️ on the target: the next attack roll AGAINST it +1 (Leer) / +2 (Screech)
//            hypno      no attack; a status die — 3–6: it falls asleep (no hit needed)
//            heal       no attack; +1 ❤ (never above full)            rest   no attack; full ❤, its status gone — then asleep
//            block      no attack; 🧱 the next attack on it takes nothing
//            transform  an attack with the OPPONENT's attack value and attack type
//   both     trap       an attack; on a hit 🌀 on the target: after each of the next 2 exchanges −1 ❤ (never its last);
//                       `heal` 1 (Leech Seed 🌱): the Pokémon facing it gets +1 ❤ each time
//            accurate   an attack (+bonus) that always takes at least 1 ❤ — even a 1 on the die
//   powerful power (+2, misses on 1–2) · elemental (+bonus, misses on 1–2; a die in `faces` that hits → the status; ice → 💤
//            „frozen”) · recoil (+3, misses on 1, −1 ❤ itself on a hit) — as COMBAT 2.3; and
//            heavy      +4, misses on 1–3                    multi    `dice` attack dice (+bonus each), each hit takes 1 ❤
//            charge     no attack now; its next attack +next (Skull Bash: and 🛡️ on itself)
//            dig        no attack now; 🧱 the next attack on it misses; its next attack +2
//            recharge   +4, misses on 1–2; then it rests — its next attack is lost (not when the target fainted)
//            flinch     +1, misses on 1–2; a 5–6 that hits — the target loses its next attack
//            rider      +1, misses on 1–2; a hit puts 🌫️ (feint) or 👁️ (mark) on the target
//            rampage    +3, misses on 1; then it is confused itself (🌫️ on itself)
//            crit       +1, misses on 1–2; a 6 that hits takes 1 ❤ more
//            quake      +3, misses on 1–2; a Flying Pokémon takes nothing (no roll)
//            payday     +1, misses on 1–2; a hit of a player's Pokémon: +1 💰 for that player
//            fixed      one die: 1–2 miss, 3–6 always 2 ❤ (attack, types ignored)  halve  one die: 1–2 miss, 3–6 half its ❤ (1…3)
//            crash      +3, misses on 1–2; a miss costs itself 1 ❤ (never its last)
//            dream      only on a SLEEPING target: +3, misses on 1–2, the hearts taken come back; an awake one: no effect
// Ongoing states are bounded: every token is used up by ONE event (an attack, a roll) or after 2 exchanges (🌀), and a switch,
// a faint or the battle's end takes them all.
import { STATUS_DEFINITIONS, STATUS_IDS } from './statuses.js';
import { MOVE_DEFINITIONS } from './moves.js';
import { D2_MOVES, anyMove } from './movesC23d.js';

const F = Object.freeze;
const kind = (slots, icon, pl, params, kidPl) => F({ slots: F(slots), icon, pl, params: F(params), kidPl });
export const KINDS_D2 = F({
  // ---- special (COMBAT 2.3's six, then the new ones) ----
  status: kind(['special'], '✨', 'Stan', { status: STATUS_IDS }, 'Gdy trafi, przeciwnik dostaje stan — np. zasypia.'),
  guard: kind(['special'], '🛡️', 'Tarcza', { reduce: [1] }, 'Atakuje i stawia tarczę: następny cios w niego słabszy.'),
  feint: kind(['special'], '🌫️', 'Zmyłka', { dice: [2] }, 'Atakuje i myli przeciwnika: rzuci dwiema kostkami, liczy się gorsza.'),
  setup: kind(['special'], '💪', 'Rozgrzewka', { next: [3] }, 'Teraz się rozgrzewa i nie atakuje — następny atak +3.'),
  drain: kind(['special'], '❤️', 'Wysysanie', {}, 'Atakuje i odzyskuje tyle serc, ile zabrał.'),
  sure: kind(['special'], '🎯', 'Pewny cios', { amount: [1] }, 'Bez rzutu: zawsze trafia i zabiera 1 serce.'),
  expose: kind(['special'], '👁️', 'Odsłonięcie', { mark: [1, 2] }, 'Atakuje i odsłania przeciwnika: następny cios w niego mocniejszy.'),
  hypno: kind(['special'], '💤', 'Hipnoza', { status: ['sleep'], from: [3] }, 'Nie atakuje; rzut kostką 3–6 — przeciwnik zasypia.'),
  heal: kind(['special'], '💚', 'Leczenie', { amount: [1] }, 'Nie atakuje; odzyskuje 1 serce.'),
  rest: kind(['special'], '😴', 'Odpoczynek', {}, 'Nie atakuje; wszystkie serca wracają, potem śpi.'),
  block: kind(['special'], '🧱', 'Osłona', {}, 'Nie atakuje; następny cios w niego nic nie zabiera.'),
  transform: kind(['special'], '🪞', 'Przemiana', {}, 'Atakuje siłą i typem przeciwnika.'),
  // ---- both slots ----
  trap: kind(['special', 'powerful'], '🌀', 'Pułapka', { bonus: [0], ticks: [2], heal: [0, 1] }, 'Gdy trafi, owija: przez 2 wymiany przeciwnik traci po sercu.'),
  accurate: kind(['special', 'powerful'], '🎯', 'Celny', { bonus: [0, 1], min: [1] }, 'Zwykły rzut, ale zawsze zabiera co najmniej 1 serce.'),
  // ---- powerful (COMBAT 2.3's three, then the new ones) ----
  power: kind(['powerful'], '💥', 'Moc', { bonus: [2] }, 'Mocny cios +2, ale na kostce 1 i 2 pudłuje.'),
  elemental: kind(['powerful'], '💥', 'Żywioł', { bonus: [0, 1], faces: ['6', '5-6'], status: ['burn', 'paralysis', 'poison', 'sleep'] }, 'Cios; szóstka na kostce — dodatkowo stan!'),
  recoil: kind(['powerful'], '🐏', 'Taran', { bonus: [3], recoil: [1] }, 'Bardzo mocny cios +3, ale sam traci 1 serce.'),
  heavy: kind(['powerful'], '💣', 'Ogromny cios', { bonus: [4] }, 'Ogromny cios +4, ale pudłuje na 1, 2 i 3.'),
  multi: kind(['powerful'], '👊', 'Seria', { dice: [2, 3], bonus: [0, 1], status: [null, 'poison'] }, 'Kilka ciosów: każda kostka to osobny cios za 1 serce.'),
  charge: kind(['powerful'], '☀️', 'Ładowanie', { next: [3, 4], guard: [0, 1] }, 'Teraz ładuje i nie atakuje — następny atak dużo mocniejszy.'),
  dig: kind(['powerful'], '🕳️', 'Podkop', { next: [2] }, 'Chowa się: cios w niego chybia, potem atak +2.'),
  recharge: kind(['powerful'], '⚡', 'Odpoczynek po ciosie', { bonus: [4] }, 'Ogromny cios +4, potem odpoczywa i traci jeden atak.'),
  flinch: kind(['powerful'], '💫', 'Przewrócenie', { bonus: [1], faces: ['5-6'] }, 'Cios +1; na 5 lub 6 przeciwnik traci swój atak.'),
  rider: kind(['powerful'], '✨', 'Cios z dodatkiem', { bonus: [1], token: ['feint', 'mark'] }, 'Cios +1; gdy trafi, przeciwnik dostaje żeton.'),
  rampage: kind(['powerful'], '🌪️', 'Szał', { bonus: [3] }, 'Szalony cios +3, potem sam jest zmylony.'),
  crit: kind(['powerful'], '🗡️', 'Ostry cios', { bonus: [1], faces: ['6'] }, 'Cios +1; szóstka zabiera jedno serce więcej.'),
  quake: kind(['powerful'], '🌋', 'Wstrząs', { bonus: [3], immune: ['flying'] }, 'Cios +3, ale latającemu Pokémonowi nic nie robi.'),
  payday: kind(['powerful'], '🪙', 'Monety', { bonus: [1], coins: [1] }, 'Cios +1; gdy trafi, dostajesz monetę.'),
  fixed: kind(['powerful'], '🐉', 'Stały cios', { amount: [2] }, 'Na 3–6 zawsze zabiera 2 serca, typy się nie liczą.'),
  halve: kind(['powerful'], '🦷', 'Połowa', { max: [3] }, 'Na 3–6 zabiera połowę jego serc, najwyżej 3.'),
  crash: kind(['powerful'], '🦵', 'Skok', { bonus: [3], crash: [1] }, 'Cios +3; gdy chybi, sam traci 1 serce.'),
  dream: kind(['powerful'], '💤', 'Zjadacz snów', { bonus: [3] }, 'Tylko na śpiącego: cios +3 i odzyskuje serca.'),
});
export const KIND_IDS_D2 = F(Object.keys(KINDS_D2));
// Kinds with NO attack roll at all (the turn is spent another way) — and kinds that take hearts WITHOUT a roll.
export const NO_ATTACK_D2 = F(['setup', 'hypno', 'heal', 'rest', 'block', 'charge', 'dig']);
export const NO_ROLL_D2 = F(['sure']);
// Kinds whose hearts do not come from the damage table: one die decides hit / miss (1–2 misses), then the move's own number.
export const FIXED_ROLL_D2 = F(['fixed', 'halve']);
// The faces on which a rolled attack of the kind misses (a natural 1 always misses — config.combat.naturalOneMisses);
// [] = none (accurate: at least 1 ❤ on any face). The plain attack of a Special: only the natural 1.
export function missFacesD2(fx) {
  switch (fx?.kind) {
    case 'power': case 'elemental': case 'recharge': case 'flinch': case 'rider': case 'crit': case 'quake': case 'payday': case 'crash': case 'dream': case 'fixed': case 'halve':
      return [1, 2];
    case 'heavy': return [1, 2, 3];
    case 'recoil': case 'rampage': return [1];
    case 'trap': return [1];
    case 'accurate': return [];
    default: return [1];
  }
}
export const facesOf = (f) => (f === '5-6' ? [5, 6] : [6]);

const e = (k, params = {}) => F({ kind: k, ...params });
const status = (s) => e('status', { status: s });
const map = (ids, fx) => ids.map((id) => [id, fx]);
const LIST = [
  // ---- special: the 37 of 2.2 ----
  ...map(['poisonSting', 'poisonPowder', 'poisonGas', 'smog'], status('poison')),
  ...map(['ember'], status('burn')),
  ...map(['thunderWave', 'stunSpore', 'glare', 'lick'], status('paralysis')),
  ...map(['sleepPowder', 'spore', 'sing'], status('sleep')),
  ['fireSpin', e('trap', { bonus: 0, ticks: 2, heal: 0 })], // canon: Fire Spin traps (2.3: a burn status)
  ['hypnosis', e('hypno', { status: 'sleep', from: 3 })], // psychic sleep needs no hit (Jynx: Sing ≠ Hypnosis now)
  ...map(['absorb', 'leechLife'], e('drain')),
  ...map(['withdraw', 'harden', 'defenseCurl', 'reflect'], e('guard', { reduce: 1 })),
  ...map(['growl', 'sandAttack', 'smokescreen', 'stringShot', 'supersonic', 'doubleTeam', 'splash'], e('feint', { dice: 2 })),
  ...map(['focusEnergy', 'swordsDance', 'tailWhip'], e('setup', { next: 3 })),
  ['leer', e('expose', { mark: 1 })], // lowers the target's defence (2.3: Setup — Tauros / Dragonair twins)
  ['screech', e('expose', { mark: 2 })], // „sharply”
  ...map(['nightShade', 'seismicToss', 'sonicBoom', 'quickAttack'], e('sure', { amount: 1 })),
  ['swift', e('accurate', { bonus: 0, min: 1 })], // canon: Swift never misses (2.3: Pewny cios — Porygon's twin)
  // ---- special: new ----
  ['leechSeed', e('trap', { bonus: 0, ticks: 2, heal: 1 })], // an attack whose hit sows the seed (measured: a sure, no-attack seed was +33 pts)
  ['bind', e('trap', { bonus: 0, ticks: 2, heal: 0 })],
  ['kinesis', e('feint', { dice: 2 })],
  ['confuseRay', e('feint', { dice: 2 })],
  ['recover', e('heal', { amount: 1 })],
  ['softboiled', e('heal', { amount: 1 })],
  ['rest', e('rest')],
  ['barrier', e('block')],
  ['acidArmor', e('block')],
  ['transform', e('transform')],
  // ---- powerful: the 50 of 2.2 ----
  ...map(['takeDown', 'doubleEdge', 'submission'], e('recoil', { bonus: 3, recoil: 1 })),
  ...map(['hyperFang', 'rockSlide'], e('flinch', { bonus: 1, faces: '5-6' })),
  ['hyperBeam', e('recharge', { bonus: 4 })],
  ['skullBash', e('charge', { next: 3, guard: 1 })],
  ...map(['solarBeam', 'skyAttack'], e('charge', { next: 4, guard: 0 })),
  ...map(['stomp', 'eggBomb', 'waterfall', 'wingAttack', 'drillPeck', 'psychic', 'shadowBall'], e('power', { bonus: 2 })),
  ...map(['furySwipes', 'furyAttack', 'doubleSlap', 'bonemerang'], e('multi', { dice: 2, bonus: 1, status: null })),
  ['twineedle', e('multi', { dice: 2, bonus: 0, status: 'poison' })], // two stings, a 6 poisons (measured: +1 each was too strong)
  ['pinMissile', e('multi', { dice: 3, bonus: 0, status: null })],
  ['payDay', e('payday', { bonus: 1, coins: 1 })],
  ...map(['slam', 'fireBlast', 'hydroPump', 'thunder'], e('heavy', { bonus: 4 })),
  ...map(['slash', 'megaPunch', 'crabhammer', 'razorLeaf', 'crossChop'], e('crit', { bonus: 1, faces: '6' })),
  ['bodySlam', e('elemental', { bonus: 1, faces: '6', status: 'paralysis' })],
  ['flamethrower', e('elemental', { bonus: 1, faces: '6', status: 'burn' })],
  ['thunderbolt', e('elemental', { bonus: 1, faces: '6', status: 'paralysis' })],
  ['sludge', e('elemental', { bonus: 1, faces: '6', status: 'poison' })],
  ['iceBeam', e('elemental', { bonus: 1, faces: '6', status: 'sleep' })], // ice: „frozen” — the sleep status
  ['firePunch', e('elemental', { bonus: 0, faces: '5-6', status: 'burn' })], // a punch: less damage, the status more often
  ['thunderPunch', e('elemental', { bonus: 0, faces: '5-6', status: 'paralysis' })],
  ['triAttack', e('accurate', { bonus: 1, min: 1 })],
  ...map(['bubbleBeam', 'surf'], e('accurate', { bonus: 1, min: 1 })),
  ['clamp', e('trap', { bonus: 0, ticks: 2, heal: 0 })],
  ...map(['thrash', 'petalDance'], e('rampage', { bonus: 3 })),
  ...map(['psybeam', 'auroraBeam'], e('rider', { bonus: 1, token: 'feint' })),
  ['acid', e('rider', { bonus: 1, token: 'mark' })], // canon: Acid lowers the target's defence (2.3: Żywioł — Arbok's twin)
  ['dig', e('dig', { next: 2 })],
  ['earthquake', e('quake', { bonus: 3, immune: 'flying' })],
  // ---- powerful: new ----
  ['superFang', e('halve', { max: 3 })],
  ['dragonRage', e('fixed', { amount: 2 })],
  ['blizzard', e('heavy', { bonus: 4 })],
  ['dreamEater', e('dream', { bonus: 3 })],
  ['lowKick', e('flinch', { bonus: 1, faces: '5-6' })],
  ['hiJumpKick', e('crash', { bonus: 3, crash: 1 })],
  ...map(['doubleKick', 'spikeCannon'], e('multi', { dice: 2, bonus: 1, status: null })),
  ['icePunch', e('elemental', { bonus: 0, faces: '5-6', status: 'sleep' })],
];
export const MOVE_EFFECT_D2 = F(Object.fromEntries(LIST));

// The d2 effect of a move ({ kind, ...params }) — null for a basic attack.
export const effectOfD2 = (id) => MOVE_EFFECT_D2[id] ?? null;
// The effect's SIGNATURE: two moves with the same signature play exactly alike (a „twin”). `kindOnly`: the kind alone (and a
// status kind's status) — the coarser COMBAT 2.3-style grouping, reported as the „soft” twins.
export function signatureD2(fx, { kindOnly = false } = {}) {
  if (!fx) return null;
  if (kindOnly) return fx.kind === 'status' || fx.kind === 'elemental' ? `${fx.kind}:${fx.status}` : fx.kind;
  return `${fx.kind}${Object.keys(fx).filter((k) => k !== 'kind').sort().map((k) => `|${k}=${fx[k]}`).join('')}`;
}
// The groups of moves of one list that play exactly alike ([[id, id], …]); `kindOnly` — of one kind (see signatureD2).
export function twinsD2(list, opts = {}) {
  const by = {};
  for (const id of list) {
    const key = signatureD2(effectOfD2(id), opts);
    if (key) (by[key] ??= []).push(id);
  }
  return Object.values(by).filter((ids) => ids.length >= 2);
}

// Why the table is invalid (null when valid): every Special / Powerful move of both catalogues in it, of a kind of its slot,
// with legal parameters; nothing else; every kind used. The tests run it.
export function effectsProblemD2() {
  const ids = LIST.map(([id]) => id);
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup) return `${dup}: listed twice`;
  for (const m of [...Object.values(MOVE_DEFINITIONS), ...Object.values(D2_MOVES)]) {
    const fx = MOVE_EFFECT_D2[m.id];
    if (m.slot === 'basic') {
      if (fx) return `${m.id}: a basic attack has no effect`;
      continue;
    }
    if (!fx) return `${m.id}: no d2 effect`;
    const k = KINDS_D2[fx.kind];
    if (!k) return `${m.id}: unknown kind ${fx.kind}`;
    if (!k.slots.includes(m.slot)) return `${m.id}: kind ${fx.kind} is ${k.slots.join('/')}, the move is ${m.slot}`;
    for (const key of Object.keys(fx)) if (key !== 'kind' && !Object.hasOwn(k.params, key)) return `${m.id}: unknown parameter ${key}`;
    for (const [key, legal] of Object.entries(k.params)) if (!legal.includes(fx[key])) return `${m.id}: ${key} = ${fx[key]} not in ${legal}`;
    if (fx.kind === 'status' && m.effect?.kind === 'status' && fx.status !== m.effect.status) return `${m.id}: keeps 2.2's status`;
  }
  for (const id of ids) if (!anyMove(id)) return `${id}: not a move of either catalogue`;
  const used = new Set(Object.values(MOVE_EFFECT_D2).map((fx) => fx.kind));
  const unused = KIND_IDS_D2.filter((k) => !used.has(k));
  return unused.length ? `kinds without a move: ${unused.join(', ')}` : null;
}

// ---- the words (Polish, a child's) — generated from the effect, never hand-typed per move ----------------------------------
const ST_ICON = F({ poison: '☠️', burn: '♨️', paralysis: '⚡', sleep: '💤' });
const ST_WORD = F({ poison: 'trucizna', burn: 'oparzenie', paralysis: 'paraliż', sleep: 'sen' });
const ST_ON = F({ poison: 'zatruty', burn: 'poparzony', paralysis: 'sparaliżowany', sleep: 'zasypia' });
// an Ice move's sleep is „frozen” (the sleep status — it thaws like a sleep)
const statusWord = (m, s) => (m?.type === 'ice' && s === 'sleep' ? '❄️ zamarza (💤)' : `${ST_ICON[s]} ${ST_WORD[s]}`);
const facesWord = (f) => (f === '5-6' ? '5–6' : 'Szóstka');
// The two short lines of the move's button (WHAT · WHEN — each ≤ 34 characters) — every kind of both slots.
export function moveLinesD2(m) {
  const fx = effectOfD2(m?.id);
  if (!fx) return null;
  switch (fx.kind) {
    case 'status': return [`${ST_ICON[fx.status]} ${ST_WORD[fx.status][0].toUpperCase()}${ST_WORD[fx.status].slice(1)} przeciwnika`, 'Zwykły atak · gdy trafi'];
    case 'guard': return [`🛡️ Tarcza: następny cios −${fx.reduce} ❤`, 'Zwykły atak + tarcza'];
    case 'feint': return ['🌫️ Przeciwnik rzuci 2 kostkami', 'Liczy się gorsza · zwykły atak'];
    case 'setup': return ['💪 Teraz bez ataku', `Następny atak +${fx.next}`];
    case 'drain': return ['❤️ Odzyskuje tyle ❤, ile zada', 'Zwykły atak · gdy trafi'];
    case 'sure': return [`🎯 Zawsze zabiera ${fx.amount} ❤`, 'Bez rzutu — trafia zawsze'];
    case 'expose': return ['👁️ Atak + odsłania przeciwnika', `Następny cios w niego +${fx.mark}`];
    case 'hypno': return ['💤 Bez ataku: usypia', `🎲 Kostka ${fx.from}–6: zasypia`];
    case 'heal': return ['💚 Bez ataku: leczy się', `+${fx.amount} ❤ (najwyżej do pełna)`];
    case 'rest': return ['😴 Bez ataku: wszystkie ❤', 'Potem śpi 💤'];
    case 'block': return ['🧱 Bez ataku: osłona', 'Następny cios w niego: 0 ❤'];
    case 'transform': return ['🪞 Atakuje jak przeciwnik', 'Jego siła i jego typ'];
    case 'trap': return fx.heal
      ? ['🌱 Atak; gdy trafi — nasiona', '2 wymiany: on −1 ❤, Ty +1 ❤']
      : ['🌀 Atak; gdy trafi — owija', '2 wymiany: −1 ❤ (nie ostatnie)'];
    case 'accurate': return [fx.bonus ? `🎯 Atak +${fx.bonus} · zawsze trafia` : '🎯 Zwykły atak · zawsze trafia', `Zawsze co najmniej ${fx.min} ❤`];
    case 'power': return [`💥 Mocniejszy atak: +${fx.bonus} do sumy`, '🎲 Pudło, gdy na kostce 1–2'];
    case 'elemental': return [fx.bonus ? `💥 Atak +${fx.bonus} · pudło na 1–2` : '💥 Atak · pudło na 1–2', `🎲 ${facesWord(fx.faces)}: ${statusWord(m, fx.status)}`];
    case 'recoil': return [`🐏 Bardzo mocny atak: +${fx.bonus}`, `Pudło tylko na 1 · sam −${fx.recoil} ❤`];
    case 'heavy': return [`💣 Ogromny atak: +${fx.bonus}`, '🎲 Pudło na 1, 2 i 3'];
    case 'multi': return [`👊 ${fx.dice} ciosy: ${fx.dice} kostki${fx.bonus ? `, każda +${fx.bonus}` : ''}`, fx.status ? `Każdy trafiony −1 ❤ · 6: ${ST_ICON[fx.status]}` : 'Każdy trafiony: −1 ❤'];
    case 'charge': return [fx.guard ? '🛡️ Teraz bez ataku + tarcza' : '☀️ Teraz ładuje — bez ataku', `Następny atak +${fx.next}`];
    case 'dig': return ['🕳️ Chowa się — bez ataku', `Cios w niego chybia · potem +${fx.next}`];
    case 'recharge': return [`⚡ Ogromny atak: +${fx.bonus} · 1–2 pudło`, 'Potem odpoczywa: traci 1 atak'];
    case 'flinch': return [`💫 Atak +${fx.bonus} · pudło na 1–2`, '🎲 5–6: przeciwnik traci atak'];
    case 'rider': return [`${fx.token === 'feint' ? '🌫️' : '👁️'} Atak +${fx.bonus} · pudło na 1–2`, fx.token === 'feint' ? 'Trafi: przeciwnik zmylony 🌫️' : 'Trafi: następny cios w niego +2'];
    case 'rampage': return [`🌪️ Szał: atak +${fx.bonus} · pudło na 1`, 'Potem sam zmylony 🌫️'];
    case 'crit': return [`🗡️ Atak +${fx.bonus} · pudło na 1–2`, '🎲 Szóstka: +1 ❤ więcej'];
    case 'quake': return [`🌋 Atak +${fx.bonus} · pudło na 1–2`, 'Latającemu nic nie robi'];
    case 'payday': return [`🪙 Atak +${fx.bonus} · pudło na 1–2`, `Trafi: dostajesz ${fx.coins} 💰`];
    case 'fixed': return [`🐉 Kostka 3–6: zawsze ${fx.amount} ❤`, '1–2 pudło · typy się nie liczą'];
    case 'halve': return ['🦷 Kostka 3–6: połowa jego ❤', `1–2 pudło · najwyżej ${fx.max} ❤`];
    case 'crash': return [`🦵 Atak +${fx.bonus} · pudło na 1–2`, `Gdy chybi: sam −${fx.crash} ❤`];
    case 'dream': return ['💤 Tylko na śpiącego', `Atak +${fx.bonus} · odzyskuje ❤`];
    default: return null;
  }
}

// How many dice the move's own roll asks for ('0': none — no attack or no roll): the button's 🎲 badge.
export function diceOfD2(fx) {
  if (!fx) return 1;
  if (NO_ROLL_D2.includes(fx.kind) || ['setup', 'heal', 'rest', 'block', 'charge', 'dig'].includes(fx.kind)) return 0;
  if (fx.kind === 'multi') return fx.dice;
  return 1; // hypno: its one die is the status die
}

// The whole sentence (the legend, the button's title): what it does, when, for how long — „Raz na walkę.” at the end.
export function moveLegendD2(m) {
  const fx = effectOfD2(m?.id);
  if (!fx) return null;
  const slot = m.slot === 'powerful' ? 'Potężny ruch' : 'Ruch specjalny';
  const once = ' Raz na walkę.';
  const miss = (f) => { const x = missFacesD2(f); return x.length > 1 ? `pudło na ${x[0]}–${x.at(-1)}` : x.length ? 'pudło tylko na 1' : 'nigdy nie pudłuje'; };
  switch (fx.kind) {
    case 'status': return `${slot}: zwykły atak; gdy trafi (zabierze choć 1 ❤) — ${ST_ICON[fx.status]} ${ST_WORD[fx.status]} na przeciwniku.${once}`;
    case 'guard': return `${slot}: zwykły atak + 🛡️ tarcza na TWOIM Pokémonie: następny cios przeciwnika w niego zada ${fx.reduce} ❤ mniej. Tarcza znika po tym jednym ciosie.${once}`;
    case 'feint': return `${slot}: zwykły atak + 🌫️ zmyłka na przeciwniku: jego następny atak to 2 kostki — liczy się gorsza.${once}`;
    case 'setup': return `${slot}: teraz NIE atakuje (przeciwnik i tak oddaje). 💪 Następny atak +${fx.next}. Przepada po zmianie Pokémona.${once}`;
    case 'drain': return `${slot}: zwykły atak; ile ❤ zabierze, tyle odzyskuje (do pełna).${once}`;
    case 'sure': return `${slot}: bez rzutu, zawsze zabiera ${fx.amount} ❤ (typy się nie liczą). Nie zużywa tarczy ani żetonów.${once}`;
    case 'expose': return `${slot}: zwykły atak + 👁️ na przeciwniku: następny rzut ataku w niego +${fx.mark} (Twój albo kolegi po zmianie). Znika po tym ciosie.${once}`;
    case 'hypno': return `${slot}: bez ataku. Rzuć kostką: ${fx.from}–6 — przeciwnik zasypia 💤 (nie trzeba trafić). Śpiący nie zasypia drugi raz.${once}`;
    case 'heal': return `${slot}: bez ataku (przeciwnik i tak oddaje). Twój Pokémon odzyskuje ${fx.amount} ❤, najwyżej do pełna.${once}`;
    case 'rest': return `${slot}: bez ataku. Twój Pokémon odzyskuje WSZYSTKIE ❤, jego stan znika — i zasypia 💤 (budzi się jak ze snu).${once}`;
    case 'block': return `${slot}: bez ataku. 🧱 Następny cios w Twojego Pokémona nic nie zabiera. Osłona znika po tym jednym ciosie.${once}`;
    case 'transform': return `${slot}: zwykły atak, ale z SIŁĄ i TYPEM przeciwnika (słaby Pokémon uderza jak silny).${once}`;
    case 'trap': return fx.heal
      ? `${slot}: zwykły atak; gdy trafi — 🌱 nasiona na przeciwniku: po każdej z 2 następnych wymian on traci 1 ❤ (nigdy ostatniego), a Pokémon naprzeciw niego odzyskuje 1 ❤.${once}`
      : `${slot}: zwykły atak; gdy trafi — 🌀 owija przeciwnika: po każdej z 2 następnych wymian traci 1 ❤ (nigdy ostatniego).${once}`;
    case 'accurate': return `${slot}: atak${fx.bonus ? ` +${fx.bonus}` : ''}, który ZAWSZE zabiera co najmniej ${fx.min} ❤ — nawet przy 1 na kostce.${once}`;
    case 'power': return `${slot}: atak +${fx.bonus} do sumy, ale na kostce 1 lub 2 — pudło.${once}`;
    case 'elemental': return `${slot}: atak${fx.bonus ? ` +${fx.bonus}` : ''}, ${miss(fx)}. ${facesWord(fx.faces)} na kostce (gdy trafi): ${statusWord(m, fx.status)} — bez dodatkowej kostki.${once}`;
    case 'recoil': return `${slot}: atak +${fx.bonus} do sumy, pudło tylko na 1. Gdy trafi — Twój Pokémon traci ${fx.recoil} ❤, nigdy ostatniego.${once}`;
    case 'heavy': return `${slot}: ogromny atak +${fx.bonus} do sumy, ale na kostce 1, 2 lub 3 — pudło.${once}`;
    case 'multi': return `${slot}: ${fx.dice} ciosy — rzuć ${fx.dice} kostkami, każda to osobny atak${fx.bonus ? ` +${fx.bonus}` : ''}; każdy trafiony zabiera 1 ❤${fx.status ? `; szóstka, która trafi — ${ST_ICON[fx.status]} ${ST_WORD[fx.status]}` : ''}.${once}`;
    case 'charge': return `${slot}: teraz NIE atakuje — ${fx.guard ? 'kuli się (🛡️ tarcza: następny cios w niego −1 ❤)' : 'ładuje się'}. Następny atak +${fx.next}. Przepada po zmianie Pokémona.${once}`;
    case 'dig': return `${slot}: teraz NIE atakuje — chowa się: 🧱 następny cios w niego chybia. Jego następny atak +${fx.next}.${once}`;
    case 'recharge': return `${slot}: ogromny atak +${fx.bonus}, ${miss(fx)}. Potem odpoczywa: traci swój następny atak (nie, gdy przeciwnik zemdlał).${once}`;
    case 'flinch': return `${slot}: atak +${fx.bonus}, ${miss(fx)}. 5 lub 6 na kostce (gdy trafi) — 💫 przeciwnik się przewraca i traci swój następny atak.${once}`;
    case 'rider': return `${slot}: atak +${fx.bonus}, ${miss(fx)}. Gdy trafi — ${fx.token === 'feint' ? '🌫️ zmyłka na przeciwniku: jego następny atak to 2 kostki, liczy się gorsza' : '👁️ przeciwnik odsłonięty: następny cios w niego +2'}.${once}`;
    case 'rampage': return `${slot}: szalony atak +${fx.bonus}, ${miss(fx)}. Potem Twój Pokémon jest zmylony 🌫️: jego następny atak to 2 kostki, liczy się gorsza.${once}`;
    case 'crit': return `${slot}: atak +${fx.bonus}, ${miss(fx)}. Szóstka na kostce (gdy trafi) zabiera 1 ❤ więcej.${once}`;
    case 'quake': return `${slot}: atak +${fx.bonus}, ${miss(fx)}. Latający Pokémon (🪶) nie czuje wstrząsu — nic mu nie robi, bez rzutu.${once}`;
    case 'payday': return `${slot}: atak +${fx.bonus}, ${miss(fx)}. Gdy Twój Pokémon trafi — dostajesz ${fx.coins} 💰.${once}`;
    case 'fixed': return `${slot}: rzuć kostką — 1 lub 2 to pudło, 3–6 zawsze zabiera ${fx.amount} ❤ (siła i typy się nie liczą).${once}`;
    case 'halve': return `${slot}: rzuć kostką — 1 lub 2 to pudło, 3–6 zabiera połowę serc przeciwnika (co najmniej 1, najwyżej ${fx.max} ❤).${once}`;
    case 'crash': return `${slot}: atak +${fx.bonus}, ${miss(fx)}. Gdy chybi — Twój Pokémon traci ${fx.crash} ❤ (nigdy ostatniego).${once}`;
    case 'dream': return `${slot}: działa tylko na ŚPIĄCEGO 💤: atak +${fx.bonus}, ${miss(fx)}, a ile ❤ zabierze, tyle odzyskuje. Na nieśpiącego — nic.${once}`;
    default: return null;
  }
}

// The one card sentence of a move (the kind's own, the status / token / numbers filled in).
export function moveTextD2(m) {
  const fx = effectOfD2(m?.id);
  if (!fx) return 'Zwykły atak.';
  return `${KINDS_D2[fx.kind].kidPl} Raz na walkę.`;
}
export const statusOnPl = (s) => ST_ON[s];
