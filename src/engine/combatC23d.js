// COMBAT 2.3 DIVERSITY (F9, rules.c23Diversity 'd2' — a DEV pilot, OFF in every set; ?dev=c23div; docs/design/C23_DIVERSITY.md):
// one attack with a move of the d2 effects (combat2/effectsC23d.js) — the battle of COMBAT 2.3 (combatEngine: the same exchange,
// the same dice, the same log shapes) with each move's own rule. Only a d2 game reaches this file: combatEngine.strikeWithMove23
// hands the strike over, endOfExchange ticks 🌀, the NPC picks by opponentSlotD2. Combat 2.2 and COMBAT 2.3 without the switch
// never call anything here.
//
// The tokens of the arena (state.encounter, plain JSON — a save in the middle of a battle keeps them; never on the Pokémon):
//   feint[uid] = 1        COMBAT 2.3: its next attack roll — 2 dice, the lower counts 🌫️ (also Psybeam / Aurora Beam / Thrash)
//   setup[uid] = N        COMBAT 2.3: its next attack roll +N 💪 (also Solar Beam / Sky Attack / Skull Bash ☀️, Dig 🕳️)
//   guard[uid] = 1        Combat 2.2: the next attack on it −1 ❤ 🛡️ (also Skull Bash)
//   mark[uid] = 2         d2: the next attack roll ON it +2 👁️ (Leer, Screech, Acid)
//   skip[uid] = why       d2: its next attack is lost — 'flinch' 💫 (Rock Slide, Hyper Fang, Low Kick) | 'recharge' ⚡ (Hyper Beam)
//   block[uid] = why      d2: the next attack on it takes nothing 🧱 — 'block' (Barrier, Acid Armor) | 'dig' (Dig)
//   trap[uid] = { left, heal }  d2: after each exchange −1 ❤ (never its last), `left` exchanges 🌀; heal 1 (Leech Seed 🌱): the
//                         Pokémon facing it +1 ❤
// Each token is used up by ONE event (or 🌀 after its exchanges); a switch, a faint and the battle's end take them all
// (combatMoves.dropMoveTokens). A token never stacks: a second one replaces the first.
import { attackTypeOf, getSpecies } from '../data/pokemon.js';
import { STATUS_DEFINITIONS } from '../combat2/statuses.js';
import { FIXED_ROLL_D2, effectOfD2, facesOf, missFacesD2 } from '../combat2/effectsC23d.js';
import { d6 } from './rng.js';
import { log } from './log.js';
import { currentPlayer } from './gameState.js';
import { basicMoveOf, clearStatus, feintOn, hitPenaltyOf, markUsed, moveAvailable, moveRollType, statusLetsAttack, statusOf, tryStatus } from './combatMoves.js';

// The d2 tokens (combatMoves.dropMoveTokens takes them with 2.3's own at a switch / a faint).
export const D2_TOKENS = Object.freeze(['mark', 'skip', 'block', 'trap']);
export const markOn = (enc, uid) => enc?.mark?.[uid] ?? 0;
export const skipOn = (enc, uid) => enc?.skip?.[uid] ?? null;
export const blockOn = (enc, uid) => enc?.block?.[uid] ?? null;
export const trapOn = (enc, uid) => enc?.trap?.[uid] ?? null;
const put = (enc, key, uid, value) => { (enc[key] ??= {})[uid] = value; };
const take = (enc, key, uid) => {
  const v = enc[key]?.[uid];
  if (v !== undefined) delete enc[key][uid];
  return v;
};

// One strike. `deps.performAttack`: combatEngine's (the roll, the damage table, the log entry the table reads). Returns the
// attack result ({ damage, roll }) or null when the Pokémon did not attack (a lost attack, a sleep / paralysis block).
export function strikeWithMoveD2(state, attacker, defender, kind, slot, more, { performAttack }) {
  const enc = state.encounter;
  const name = getSpecies(attacker.species).name;
  const foe = getSpecies(defender.species);
  const ev = (event, data = {}, who = attacker) => log(state, 'combat', `${getSpecies(who.species).name}: ${event}`, { move23: { event, uid: who.uid, species: who.species, kind, ...data } });
  // 💫 / ⚡ a lost attack (knocked over, or resting after Hyper Beam): no status check, no roll — the token goes
  const lost = take(enc, 'skip', attacker.uid);
  if (lost) {
    ev('skipped', { why: lost });
    return null;
  }
  if (!statusLetsAttack(state, attacker)) return null;
  const m = slot === 'basic' ? null : moveAvailable(state, attacker, slot);
  const move = m ?? basicMoveOf(attacker.species);
  const fx = m ? effectOfD2(m.id) : null;
  if (m) {
    markUsed(enc, attacker.uid, slot);
    log(state, 'combat', `✨ ${name} uses ${m.name}!`, { moveUse: { uid: attacker.uid, species: attacker.species, slot, move: m.id, pl: m.pl, kind, family: fx.kind, d2: true } });
  }
  // ---- no attack at all: the turn is spent another way ----
  switch (fx?.kind) {
    case 'setup':
    case 'charge':
      put(enc, 'setup', attacker.uid, fx.next);
      if (fx.guard) put(enc, 'guard', attacker.uid, fx.guard);
      ev(fx.kind === 'setup' ? 'setup' : 'charge', { next: fx.next, ...(fx.guard ? { guard: fx.guard } : {}), move: m.id });
      return { damage: 0, setup: true };
    case 'dig':
      put(enc, 'block', attacker.uid, 'dig');
      put(enc, 'setup', attacker.uid, fx.next);
      ev('dig', { next: fx.next });
      return { damage: 0, setup: true };
    case 'block':
      put(enc, 'block', attacker.uid, 'block');
      ev('block', { move: m.id });
      return { damage: 0 };
    case 'heal': {
      const back = Math.min(fx.amount, attacker.maxHp - attacker.hp);
      attacker.hp += back;
      ev('heal', { healed: back, hpAfter: attacker.hp, maxHp: attacker.maxHp });
      return { damage: 0 };
    }
    case 'rest': {
      if (statusOf(enc, attacker.uid, attacker)) clearStatus(state, attacker, 'rest');
      const back = attacker.maxHp - attacker.hp;
      attacker.hp = attacker.maxHp;
      ev('rest', { healed: back, hpAfter: attacker.hp, maxHp: attacker.maxHp });
      tryStatus(state, attacker, 'sleep', { proc: false });
      return { damage: 0 };
    }
    case 'hypno': {
      let roll = null;
      d6(state, `${name} hypnotises ${foe.name}`, (v) => {
        roll = v;
        return v >= fx.from ? `${v}: falls asleep` : `${v}: stays awake`;
      }, kind);
      if (roll >= fx.from) tryStatus(state, defender, fx.status, { proc: false });
      else ev('hypnoMiss', { roll, target: defender.uid });
      return { damage: 0, roll };
    }
    default:
  }
  const extra = { move: { slot: m ? slot : 'basic', id: move.id, pl: move.pl, ...(fx ? { family: fx.kind, d2: true } : {}) }, ...(more ?? {}) };
  // ---- no roll: hearts without a die (or a move that does nothing to this target) ----
  const immune = fx?.kind === 'quake' && foe.types.includes(fx.immune) ? fx.immune : null;
  const awake = fx?.kind === 'dream' && statusOf(enc, defender.uid, defender)?.id !== 'sleep';
  let hit;
  if (fx && FIXED_ROLL_D2.includes(fx.kind)) {
    // 🐉 / 🦷 one die decides hit or miss (1–2 misses; 🌫️ feinted: 2 dice, the lower counts); the hearts are the move's own
    // number — the damage table, the attack value and the types do not count (so 💪 / 👁️ wait for a rolled attack)
    const guard = take(enc, 'guard', defender.uid) ?? 0;
    const blocked = take(enc, 'block', defender.uid);
    const feint = Boolean(take(enc, 'feint', attacker.uid));
    const label = `${name} attacks ${foe.name}`;
    let dice = null;
    let roll;
    if (feint) {
      const a = d6(state, `${label} (feint 1/2)`, null, kind);
      const b2 = d6(state, `${label} (feint 2/2)`, (v) => `the lower ${Math.min(a, v)} counts`, kind);
      dice = [a, b2];
      roll = Math.min(a, b2);
    } else roll = d6(state, label, (v) => (v <= 2 ? `${v}: miss` : `${v}: hits`), kind);
    const missed = missFacesD2(fx).includes(roll);
    const raw = missed ? 0 : fx.kind === 'halve' ? Math.max(1, Math.min(fx.max, Math.floor(defender.hp / 2))) : fx.amount;
    let damage = blocked ? 0 : Math.max(0, raw - guard);
    damage = Math.min(defender.hp, damage);
    defender.hp -= damage;
    const attack = {
      die: 'attack', kind, attacker: attacker.species, defender: defender.species, attackerUid: attacker.uid, defenderUid: defender.uid, raw: roll, fixed: true, fixedRoll: fx.kind, modifiers: [], total: null, damage, natural1: missed, natural6Boost: false, hpAfter: defender.hp, maxHp: defender.maxHp,
      ...(missed && roll !== 1 ? { missFace: roll } : {}), ...(feint ? { feint: { dice } } : {}), ...(blocked ? { blocked, rawDamage: raw } : guard && raw ? { guarded: guard, guardLabel: 'Osłona', rawDamage: raw } : {}), ...extra,
    };
    log(state, 'combat', `${foe.name} ❤ ${defender.hp}/${defender.maxHp}${defender.hp === 0 ? ' — fainted!' : ''}`, { attack });
    hit = { damage, roll };
  } else if (fx && (fx.kind === 'sure' || immune || awake)) {
    let damage = immune || awake ? 0 : fx.amount;
    const blocked = damage > 0 ? take(enc, 'block', defender.uid) : undefined;
    if (blocked) damage = 0;
    damage = Math.min(defender.hp, damage);
    defender.hp -= damage;
    const attack = {
      die: 'attack', kind, attacker: attacker.species, defender: defender.species, attackerUid: attacker.uid, defenderUid: defender.uid, raw: null, fixed: true, modifiers: [], total: null, damage, natural1: false, natural6Boost: false, hpAfter: defender.hp, maxHp: defender.maxHp,
      ...(blocked ? { blocked } : {}), ...(immune ? { noEffect: immune } : {}), ...(awake ? { noEffect: 'awake' } : {}), ...extra,
    };
    log(state, 'combat', `${foe.name} ❤ ${defender.hp}/${defender.maxHp}${defender.hp === 0 ? ' — fainted!' : ''}`, { attack });
    hit = { damage, roll: null };
  } else {
    // ---- a rolled attack: the tokens of both sides are taken by it ----
    const guard = take(enc, 'guard', defender.uid) ?? 0;
    const blocked = take(enc, 'block', defender.uid);
    const feint = Boolean(take(enc, 'feint', attacker.uid));
    const setup = take(enc, 'setup', attacker.uid) ?? 0;
    const mark = take(enc, 'mark', defender.uid) ?? 0;
    const penalty = hitPenaltyOf(state, attacker);
    const transform = fx?.kind === 'transform';
    const bonus = (fx?.bonus ?? 0) + (transform ? foe.attack - getSpecies(attacker.species).attack : 0);
    const attackType = transform ? attackTypeOf(foe) : moveRollType(state.config, m);
    const tokens = {
      ...(blocked ? { reduce: 99, guardLabel: 'Osłona', blocked } : guard ? { reduce: guard, guardLabel: 'Osłona' } : {}),
      ...(feint ? { feint: true } : {}),
      ...(setup || mark ? { extraModifiers: [...(setup ? [{ label: 'Rozgrzewka', value: setup, token: 'setup' }] : []), ...(mark ? [{ label: 'Odsłonięty', value: mark, token: 'mark' }] : [])] } : {}),
    };
    const base = {
      ...(m && fx ? { label: m.pl, missFaces: missFacesD2(fx), ...(bonus ? { bonus } : {}) } : {}),
      ...(fx?.kind === 'accurate' ? { minDamage: fx.min } : {}),
      ...(fx?.kind === 'heavy' ? { missTo: 3 } : {}), // the table says „pudłuje na 1–3”
      ...(fx?.kind === 'crit' ? { critFaces: facesOf(fx.faces) } : {}),
      ...(penalty ? { hitPenalty: penalty } : {}),
      ...(attackType ? { attackType } : {}),
    };
    if (fx?.kind === 'multi') {
      // 👊 each die its own attack (+bonus), each hit at most 1 ❤; the tokens go with the first die
      hit = { damage: 0, roll: null, rolls: [] };
      for (let i = 0; i < fx.dice && defender.hp > 0; i++) {
        const mods = { ...base, cap: 1, dieTag: `hit ${i + 1}/${fx.dice}`, ...(i === 0 ? tokens : {}) };
        const r = performAttack(state, attacker, defender, kind, { ...extra, multiHit: `${i + 1}/${fx.dice}` }, mods);
        hit.damage += r.damage;
        hit.rolls.push(r.roll);
        if (fx.status && r.damage > 0 && r.roll === 6 && defender.hp > 0) {
          ev('elemental', { target: defender.uid, status: fx.status, faces: [6] });
          tryStatus(state, defender, fx.status, { proc: false });
        }
      }
    } else {
      const mods = { ...base, ...tokens };
      hit = performAttack(state, attacker, defender, kind, extra, Object.keys(mods).length ? mods : null);
    }
  }
  if (!fx) return hit;
  // ---- the move's own rule, after the attack ----
  const standing = defender.hp > 0;
  const landed = hit.damage > 0;
  switch (fx.kind) {
    case 'status':
      if (landed && standing) tryStatus(state, defender, fx.status);
      break;
    case 'drain':
    case 'dream':
      if (landed) {
        const back = Math.min(hit.damage, attacker.maxHp - attacker.hp);
        attacker.hp += back;
        log(state, 'combat', `✨ ${name} drains ${back} HP.`, { moveUse: { uid: attacker.uid, species: attacker.species, slot, move: m.id, pl: m.pl, kind, drained: back, hpAfter: attacker.hp } });
      }
      break;
    case 'elemental':
      if (landed && standing && facesOf(fx.faces).includes(hit.roll)) {
        ev('elemental', { target: defender.uid, status: fx.status, faces: facesOf(fx.faces) });
        tryStatus(state, defender, fx.status, { proc: false });
      }
      break;
    case 'recoil':
    case 'crash':
      if (fx.kind === 'recoil' ? landed : !landed && !immune && !awake) {
        const n = Math.max(0, Math.min(fx.kind === 'recoil' ? fx.recoil : fx.crash, attacker.hp - 1)); // never its last heart
        attacker.hp -= n;
        ev(fx.kind, { lost: n, hpAfter: attacker.hp, maxHp: attacker.maxHp });
      }
      break;
    case 'flinch':
      if (landed && standing && facesOf(fx.faces).includes(hit.roll)) {
        put(enc, 'skip', defender.uid, 'flinch');
        ev('flinch', { target: defender.uid }, defender);
      }
      break;
    case 'recharge':
      if (standing) {
        put(enc, 'skip', attacker.uid, 'recharge');
        ev('recharge');
      }
      break;
    case 'rider':
      if (landed && standing) {
        if (fx.token === 'feint') put(enc, 'feint', defender.uid, 1);
        else put(enc, 'mark', defender.uid, 2);
        ev(fx.token === 'feint' ? 'feint' : 'mark', { by: attacker.uid, ...(fx.token === 'mark' ? { mark: 2 } : {}) }, defender);
      }
      break;
    case 'rampage':
      if (attacker.hp > 0) {
        put(enc, 'feint', attacker.uid, 1);
        ev('rampage');
      }
      break;
    case 'payday':
      if (landed && kind === 'player') {
        const p = currentPlayer(state);
        p.money += fx.coins;
        ev('payday', { coins: fx.coins, player: p.id, money: p.money });
      }
      break;
    case 'trap':
      if (landed && standing) {
        put(enc, 'trap', defender.uid, { left: fx.ticks, heal: fx.heal });
        ev(fx.heal ? 'seed' : 'trap', { left: fx.ticks, by: attacker.uid }, defender);
      }
      break;
    case 'guard':
      put(enc, 'guard', attacker.uid, fx.reduce);
      break;
    case 'feint':
      if (standing) {
        put(enc, 'feint', defender.uid, 1);
        ev('feint', { by: attacker.uid }, defender);
      }
      break;
    case 'expose':
      if (standing) {
        put(enc, 'mark', defender.uid, fx.mark);
        ev('mark', { by: attacker.uid, mark: fx.mark }, defender);
      }
      break;
    default:
  }
  return hit;
}

// The end of an exchange (combatEngine.endOfExchange, before the statuses tick): 🌀 / 🌱 on whoever is still in the arena —
// −1 ❤, never its last (so never a knock-out: the battle's own faint paths are not touched); Leech Seed heals the one facing it.
export function endOfExchangeD2(state, mons) {
  const enc = state.encounter;
  if (!enc?.trap) return;
  for (const mon of mons) {
    const t = mon && enc.trap[mon.uid];
    if (!t || mon.hp <= 0) continue;
    const lost = mon.hp > 1 ? 1 : 0;
    mon.hp -= lost;
    t.left -= 1;
    if (t.left <= 0) delete enc.trap[mon.uid];
    log(state, 'combat', `🌀 ${getSpecies(mon.species).name}: −${lost} HP (${t.heal ? 'Leech Seed' : 'trapped'}, ${Math.max(0, t.left)} left)`, { move23: { event: 'trapTick', uid: mon.uid, species: mon.species, lost, hpAfter: mon.hp, maxHp: mon.maxHp, left: Math.max(0, t.left), seed: Boolean(t.heal) } });
    const other = t.heal ? mons.find((x) => x && x !== mon && x.hp > 0) : null;
    if (other && lost) {
      const back = Math.min(1, other.maxHp - other.hp);
      other.hp += back;
      if (back) log(state, 'combat', `🌱 ${getSpecies(other.species).name}: +${back} HP (Leech Seed)`, { move23: { event: 'seedHeal', uid: other.uid, species: other.species, healed: back, hpAfter: other.hp, maxHp: other.maxHp } });
    }
  }
}

// The NPC's choice (a wild / trainer Pokémon) in a d2 game — COMBAT 2.3's order (design §8): the Special when it is worth it
// now, then the Powerful, else the basic attack; no die, no look ahead (the same game always plays the same). AI v2e's players
// are untouched (aiEngine.js): they pick a fight slot as today.
export function opponentSlotD2(state, opp, target) {
  const enc = state.encounter;
  const tSp = getSpecies(target.species);
  const sp = moveAvailable(state, opp, 'special');
  if (sp) {
    const fx = effectOfD2(sp.id);
    const st = statusOf(enc, target.uid, target);
    const worth = {
      status: () => !st && !tSp.types.some((t) => STATUS_DEFINITIONS[fx.status].immuneTypes.includes(t)),
      drain: () => opp.hp < opp.maxHp,
      guard: () => opp.hp * 2 <= opp.maxHp,
      feint: () => !feintOn(enc, target.uid),
      setup: () => target.hp >= 3 && opp.hp >= 2,
      sure: () => target.hp === 1 || getSpecies(opp.species).attack <= 0,
      expose: () => !markOn(enc, target.uid) && target.hp >= 3,
      hypno: () => !st,
      heal: () => opp.maxHp - opp.hp >= 2,
      rest: () => opp.hp * 2 <= opp.maxHp,
      block: () => opp.hp * 2 <= opp.maxHp && !blockOn(enc, opp.uid),
      transform: () => tSp.attack > getSpecies(opp.species).attack,
      trap: () => !trapOn(enc, target.uid) && target.hp >= 3,
      accurate: () => true,
    }[fx?.kind];
    if (worth?.()) return 'special';
  }
  const pw = moveAvailable(state, opp, 'powerful');
  if (pw && target.hp >= 2) {
    const fx = effectOfD2(pw.id);
    const ok = {
      recoil: () => opp.hp >= 2,
      crash: () => opp.hp >= 2,
      charge: () => target.hp >= 3 && opp.hp >= 2,
      dig: () => target.hp >= 3 && opp.hp >= 2,
      quake: () => !tSp.types.includes(fx.immune),
      dream: () => statusOf(enc, target.uid, target)?.id === 'sleep',
      trap: () => !trapOn(enc, target.uid),
    }[fx?.kind];
    if (!ok || ok()) return 'powerful';
  }
  return 'basic';
}
