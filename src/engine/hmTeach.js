// ONE teaching rule for every HM a Pokémon learns: the CUT2 pattern (rules.cut 'c2', docs/design/CUT2_TEACH.md) made general
// for STAGE 5–6 D (rules.hmTeach 'h1', ChatGPT 27.11 15:07 items 2 + 8: „extend existing Cut teaching, do not reimplement it”).
// The knowledge lives on the Pokémon itself — `mon.hms` ('cut' | 'fly' | 'surf' | 'strength' — F1, engine/strengthEngine.js), plain JSON: saved with it, kept by an
// evolution (the same object), by Oak's Box and by a trade. Never a battle move, never a move slot (Combat 2.2 frozen).
//
// An HM `kind` says what is particular to it:
//   hm         the id kept in `mon.hms`
//   on(cfg)    this game teaches it
//   spec(cfg)  the owner's knobs { ACTION_COST, CONSUMES_HM, MAX_PUPILS, FROM_BOX } (data/cut.js CUT2_TEACH, data/fly.js
//              FLY_TEACH, data/surf.js SURF_TEACH)
//   hasHm(player, cfg), canLearn(cfg, mon), dropHm(player, cfg) — the key item and the species list
// Only a human player is ever offered a teaching (the AI never takes the HMs' quests: aiEngine filters them — AI v2e untouched).

export const knowsHm = (mon, hm) => Boolean(mon?.hms?.includes(hm));
// who may be taught: the active team (+ Oak's Box when FROM_BOX), in that order
export const teachPoolOf = (player, t) => [...(player.team ?? []), ...(t?.FROM_BOX ? player.reserve ?? [] : [])];
// how many of this player's own Pokémon know this HM now (team + Box) — MAX_PUPILS counts these
export const pupilsOf = (player, hm) => [...(player.team ?? []), ...(player.reserve ?? [])].filter((m) => knowsHm(m, hm)).length;

// Why this player cannot teach the HM to the Pokémon `uid` now, in a fixed order (empty: legal):
//   'off'      the game does not teach it   'ai'       an AI player (never offered)     'phase'    another step first
//   'hm'       no HM                        'mon'      not this player's Pokémon         'boxed'    in Oak's Box (FROM_BOX off)
//   'species'  its species cannot learn it                                               'knows'    it knows it already
//   'limit'    MAX_PUPILS reached            'actions'  ACTION_COST > actions left
export function teachBlockers(state, player, uid, kind) {
  const cfg = state.config;
  if (!kind.on(cfg)) return [{ code: 'off' }];
  if (player.controller === 'ai') return [{ code: 'ai' }];
  const t = kind.spec(cfg);
  const out = [];
  const busy = state.phase !== 'turn' || state.growthChoice || state.boxChoice || state.oakJobDraft || state.trade || state.pvp || state.battlePrep || state.barter;
  if (busy) out.push({ code: 'phase' });
  if (!kind.hasHm(player, cfg)) out.push({ code: 'hm' });
  const mon = teachPoolOf(player, t).find((m) => m.uid === uid);
  if (!mon) {
    out.push((player.reserve ?? []).some((m) => m.uid === uid) ? { code: 'boxed' } : { code: 'mon' });
    return out;
  }
  if (!kind.canLearn(cfg, mon)) out.push({ code: 'species', species: mon.species });
  else if (knowsHm(mon, kind.hm)) out.push({ code: 'knows', species: mon.species });
  else if (t.MAX_PUPILS != null && pupilsOf(player, kind.hm) >= t.MAX_PUPILS) out.push({ code: 'limit' });
  if (t.ACTION_COST > 0 && state.turn.actionsRemaining < t.ACTION_COST) out.push({ code: 'actions' });
  return out;
}

// The teachings open now — one `{ type, target }` per Pokémon (team order, then the Box) — or [].
export function teachActionsOf(state, player, kind, type) {
  if (!kind.on(state.config) || player.controller === 'ai') return [];
  return teachPoolOf(player, kind.spec(state.config)).filter((m) => !teachBlockers(state, player, m.uid, kind).length).map((m) => ({ type, target: m.uid }));
}

// The teaching itself (a legal action — turnEngine checked it): the Pokémon knows the HM from now on; ACTION_COST actions; the
// HM stays unless CONSUMES_HM. Returns { mon, t } for the caller's log line.
export function teachNow(state, player, uid, kind) {
  const t = kind.spec(state.config);
  const mon = teachPoolOf(player, t).find((m) => m.uid === uid);
  (mon.hms ??= []).push(kind.hm);
  if (t.ACTION_COST > 0) state.turn.actionsRemaining -= t.ACTION_COST;
  if (t.CONSUMES_HM) kind.dropHm(player, state.config);
  return { mon, t };
}
