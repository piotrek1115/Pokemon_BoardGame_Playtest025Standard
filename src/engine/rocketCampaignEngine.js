// ROCKET-2 — „Kampania Kanto” (rules.rocketCampaign 'r1' | 'r1s' | 'r2' (| 'r3', not a pilot), a DEV pilot; data/
// rocketCampaign.js). R1.1 (Piotr's OWNER GO 18.11.2026): Celadon; R1.2 step 1 (ChatGPT 21.11.2026 §5): + Mt. Moon, the
// architecture for Lavender / Saffron (they READ the Poké Flute / Lapras lines). A chapter is a WORLD state, the same for every
// player (`state.rocketCampaign.chapters[id]`: { opened, freed, off? }), saved with the game; a game without the pilot has none
// and nothing here runs (older saves load OFF).
//   off       its quest is not in this game's book — it never opens
//   opens     at the start of its week (opensWeek) — an IMPORTANT notice — unless two chapters are active (it waits for a free
//             slot), a Team Rocket plot stands on its place (it waits), or its battle was already won (it is free at once)
//   occupied  the flag on the map; an OWN chapter's quest (`celadon-rocket`) can be taken there without its rumour
//   freed     the named battle of its quest won (questBookEngine.advance, a quest challenge) — for good, for everyone; an OWN
//             chapter's other attempts end without a reward (questBookEngine.closeCampaignLines); a READ chapter's line goes
//             on untouched — the campaign pays nothing, so never a second Poké Flute or Lapras
//   shop      'r1s' only (experimental): the Poké Stop's shop is closed while occupied; healing always works
//   gift      rules.campaignGift 'g1' (a separate DEV pilot, R-4): one Poké Ball per player per freed place, at the first visit
// The AI never takes an OWN chapter's quest (questBookEngine.takeBlock 'family' — AI v2e's code untouched). While a chapter is
// active the plot deck skips a plot standing on its place (rocketEngine.rocketWeekStart): a plot and a chapter never share it.
// Nothing here closes a road, a gym, the League or healing.
import { CAMPAIGN_GIFT, CAMPAIGN_THANKS, MAX_ACTIVE_CHAPTERS, ROCKET_CAMPAIGN, ROCKET_PACE } from '../data/rocketCampaign.js';
import { getLocation } from '../data/locations.js';
import { pickVersion } from '../rules.js';
import { log } from './log.js';
import { addItem } from './itemEngine.js';

export const usesRocketCampaign = (config) => Boolean(ROCKET_CAMPAIGN[config?.rules?.rocketCampaign]);
// S56 (rules.rocketPace, DEV variants; data/rocketCampaign.js ROCKET_PACE): only on top of 'r5' — null otherwise (and OFF)
export const rocketPaceOf = (config) => (config?.rules?.rocketCampaign === 'r5' && Object.hasOwn(ROCKET_PACE, config.rules.rocketPace ?? '') ? config.rules.rocketPace : null);
// A paced 'r5': the same spec with its chapters' gates (`badges`) and freeing battles (`frees`) applied, `maxActive` and
// `softTier` — built once per variant (frozen, so every caller sees the same chapters). Without a pace: r5 itself, untouched.
const PACED = new Map();
function pacedSpec(base, pace) {
  const p = ROCKET_PACE[pace];
  const chapters = base.chapters.map((c) => Object.freeze({ ...c, ...(p.badges?.[c.id] != null ? { badges: p.badges[c.id] } : {}), ...(p.frees?.[c.id] ? { frees: Object.freeze({ ...c.frees, challenge: p.frees[c.id] }) } : {}) }));
  return Object.freeze({ ...base, chapters: Object.freeze(chapters), maxActive: p.maxActive ?? MAX_ACTIVE_CHAPTERS, softTier: Boolean(p.softTier), pace });
}
export function campaignSpec(config) {
  const base = pickVersion(ROCKET_CAMPAIGN, config.rules.rocketCampaign, 'Rocket campaign rules');
  const pace = rocketPaceOf(config);
  if (!pace) return base;
  if (!PACED.has(pace)) PACED.set(pace, pacedSpec(base, pace));
  return PACED.get(pace);
}
const maxActive = (config) => campaignSpec(config).maxActive ?? MAX_ACTIVE_CHAPTERS;
// S56 'badges': the most badges any player at the table has (a chapter's gate — Team Rocket answers the strongest trainer)
const leaderBadges = (state) => Math.max(0, ...state.players.map((p) => p.badges?.length ?? 0));
const chapters = (config) => (usesRocketCampaign(config) ? campaignSpec(config).chapters : []);
// the chapter freed by this quest (or null) — `own`: only a quest the campaign owns (Celadon)
export const chapterOfQuest = (config, questId, { own = true } = {}) => chapters(config).find((c) => c.frees.quest === questId && (!own || c.own)) ?? null;
// an OWN chapter's quest: the table's 🚩 chip and hint, the family gate, taken without its rumour
export const isCampaignQuest = (config, questId) => Boolean(chapterOfQuest(config, questId));
const chapterState = (state, id) => state.rocketCampaign?.chapters?.[id] ?? null;
const active = (state) => chapters(state.config).filter((c) => { const st = chapterState(state, c.id); return st && st.opened != null && !st.freed; });

// `inBook(questId)`: is this quest in this game's book (gameState passes questBookEngine.bookQuests) — a chapter without it is off
export function setupRocketCampaign(state, inBook = () => true) {
  if (!usesRocketCampaign(state.config)) return;
  state.rocketCampaign = { chapters: Object.fromEntries(chapters(state.config).map((c) => [c.id, { opened: null, freed: null, ...(inBook(c.frees.quest) ? {} : { off: true }) }])) };
}

// At the start of each week (turnEngine): the chapters whose week has come fall, in their order — never more than two active,
// never onto a plot's place; one already beaten (`passed(quest, challenge)`, questBookEngine.challengePassed) is free at once.
// 'r5' (the queue): `working(questId)` — does any player hold that quest now (questBookEngine passes it; this module never
// imports the quest book)
export function campaignWeekStart(state, { passed = () => null, plotAt = null, working = () => false } = {}) {
  if (!usesRocketCampaign(state.config) || !state.rocketCampaign) return;
  if (campaignSpec(state.config).queue) return queueWeekStart(state, { passed, plotAt, working });
  for (const c of chapters(state.config)) {
    const st = chapterState(state, c.id);
    if (!st || st.off || st.opened != null || st.freed || state.turn.round < c.opensWeek) continue;
    if (c.opensAfter && !c.opensAfter.every((id) => { const o = chapterState(state, id); return !o || o.off || o.freed; })) continue; // KANTO 2.0 r4: Giovanni comes after them
    const by = passed(c.frees.quest, c.frees.challenge);
    if (by) {
      st.freed = { by, week: state.turn.round, before: true }; // won before its week: never occupied
      continue;
    }
    if (active(state).length >= MAX_ACTIVE_CHAPTERS || plotAt === c.place) continue; // it waits
    openChapter(state, c.id);
  }
}

// 'r5': the same week start with THE QUEUE (data/rocketCampaign.js r5) — deterministic, no die
const due = (state, c, st) => st && !st.off && st.opened == null && !st.freed && state.turn.round >= c.opensWeek && (c.badges == null || leaderBadges(state) >= c.badges) && (!c.opensAfter || c.opensAfter.every((id) => { const o = chapterState(state, id); return !o || o.off || o.freed; })); // S56 'badges': + the chapter's gate (r5's chapters have none)
function queueWeekStart(state, { passed, plotAt, working }) {
  const spec = campaignSpec(state.config);
  const round = state.turn.round;
  const list = chapters(state.config);
  // one already beaten before it fell: free at once (as r4)
  for (const c of list) {
    const st = chapterState(state, c.id);
    if (!due(state, c, st)) continue;
    const by = passed(c.frees.quest, c.frees.challenge);
    if (by) st.freed = { by, week: round, before: true };
  }
  if (spec.disband && rocketDisbanded(state)) return; // Giovanni beaten: nothing opens any more
  const waiting = () => list.filter((c) => due(state, c, chapterState(state, c.id))).sort((x, y) => (chapterState(state, x.id).queued ?? round) - (chapterState(state, y.id).queued ?? round) || list.indexOf(x) - list.indexOf(y));
  // moves on: the longest-occupied chapter nobody works on, after rotateAfter weeks, makes room for a waiting one (waiting since
  // an earlier week) — one that has NEVER stood yet first, then the longest waiting; at most ONE move every rotateAfter weeks in
  // the whole game (no chapter hidden for good, no constant coming and going)
  const camp = state.rocketCampaign;
  const ready = round - (camp.lastMove ?? -Infinity) >= spec.queue.rotateAfter;
  const first = ready ? waiting().filter((c) => (chapterState(state, c.id).queued ?? round) < round).sort((x, y) => (chapterState(state, x.id).left == null ? 0 : 1) - (chapterState(state, y.id).left == null ? 0 : 1))[0] : null;
  if (first && active(state).length >= maxActive(state.config)) { // S56 'one': one slot
    const idle = active(state).filter((c) => round - chapterState(state, c.id).opened >= spec.queue.rotateAfter && !working(c.frees.quest) && c.place !== first.place).sort((x, y) => chapterState(state, x.id).opened - chapterState(state, y.id).opened)[0];
    if (idle && plotAt !== first.place) {
      const st = chapterState(state, idle.id);
      Object.assign(st, { opened: null, queued: round, left: (st.left ?? 0) + 1 });
      camp.lastMove = round;
      log(state, 'world', `🚩 Nobody took Team Rocket on at ${getLocation(idle.place).name} — they leave for now (they will be back) and go to ${getLocation(first.place).name}.`, { rocketCampaign: { event: 'moved', chapter: idle.id, place: idle.place, quest: idle.frees.quest, next: first.id, nextPlace: first.place } });
      delete chapterState(state, first.id).queued;
      openChapter(state, first.id); // the slot is the newcomer's, whatever else waits
    }
  }
  for (const c of waiting()) {
    const st = chapterState(state, c.id);
    if (active(state).length < maxActive(state.config) && plotAt !== c.place && !active(state).some((x) => x.place === c.place)) {
      delete st.queued;
      openChapter(state, c.id);
    } else if (st.queued == null) {
      st.queued = round;
      log(state, 'world', `📣 Team Rocket is getting ready for ${getLocation(c.place).name} — it comes when a place under Team Rocket is freed.`, { rocketCampaign: { event: 'queued', chapter: c.id, place: c.place, quest: c.frees.quest, waitFor: active(state).map((x) => x.place) } });
    }
  }
}
// 'r5': the chapters waiting in the queue, in their order (the cards of the occupied cities name them)
export function campaignQueue(state) {
  if (!usesRocketCampaign(state.config) || !state.rocketCampaign || !campaignSpec(state.config).queue || rocketDisbanded(state)) return [];
  return chapters(state.config).filter((c) => chapterState(state, c.id)?.queued != null && due(state, c, chapterState(state, c.id))).sort((x, y) => chapterState(state, x.id).queued - chapterState(state, y.id).queued);
}

// A chapter's place falls now (its week — or a QA scenario): once.
export function openChapter(state, id) {
  const c = chapters(state.config).find((x) => x.id === id);
  const st = chapterState(state, id);
  if (!c || !st || st.off || st.opened != null || st.freed) return;
  st.opened = state.turn.round;
  log(state, 'world', `🚩 Team Rocket takes over ${getLocation(c.place).name}${c.shop ? ' — its Poké Stop shop is closed (healing works)' : ''}.`, { rocketCampaign: { event: 'occupied', chapter: c.id, place: c.place, quest: c.frees.quest, shop: c.shop } });
}

// S56 (rules.rocketPoints, scoreEngine): the chapters THIS player freed (the battle that frees it won by them — also one won
// before its week), in the campaign's order
export const chaptersFreedBy = (state, playerId) => (state.rocketCampaign ? chapters(state.config).filter((c) => chapterState(state, c.id)?.freed?.by === playerId) : []);

// The chapter occupying this place now (opened, not freed), or null.
export const occupiedAt = (state, place) => (state.rocketCampaign ? active(state).find((c) => c.place === place) ?? null : null);
export const occupiedPlaces = (state) => (state.rocketCampaign ? active(state).map((c) => c.place) : []);
// 'r1s': the Poké Stop's shop is closed here now
export const shopClosedByRocket = (state, place) => Boolean(occupiedAt(state, place)?.shop);

// Why this player cannot take an OWN chapter's quest now (null: they can; undefined: not such a quest — the ordinary rules).
//   family       an AI player — the campaign's quests are the family's
//   rocketNotYet the city has not fallen yet ({ week })
//   cityFree     somebody freed it already ({ by })
export function campaignTakeBlock(state, player, q) {
  const c = chapterOfQuest(state.config, q.id);
  if (!c) return undefined;
  if (player.controller === 'ai') return { code: 'family' };
  const st = chapterState(state, c.id);
  if (st?.freed) return { code: 'cityFree', by: st.freed.by, place: c.place };
  if (!st || st.opened == null) return { code: 'rocketNotYet', week: c.opensWeek, ...(c.badges != null ? { badges: c.badges } : {}) }; // S56 'badges': + its gate
  return null;
}

// S56 'short' (softTier): the tier of a quest challenge — while the chapter this quest frees STANDS, its Rocket battles bring
// the team a trainer with one badge fewer meets (max(1, min(3, badges)) instead of min(3, badges + 1)). Anything else: `tier`.
export function campaignChallengeTier(state, player, questId, tier) {
  if (!usesRocketCampaign(state.config) || !state.rocketCampaign || !campaignSpec(state.config).softTier) return tier;
  return active(state).some((c) => c.frees.quest === questId) ? Math.max(1, Math.min(3, player.badges.length)) : tier;
}

// questBookEngine: a quest challenge WON — the chapter it frees (own or read), if it is active: free, for everyone. Returns
// the chapter freed (the caller ends an own chapter's other attempts), or null.
export function challengeWon(state, player, questId, challenge) {
  const c = chapters(state.config).find((x) => x.frees.quest === questId && x.frees.challenge === challenge);
  const st = c && chapterState(state, c.id);
  if (!st || st.freed || st.opened == null) return null;
  st.freed = { by: player.id, week: state.turn.round };
  log(state, 'world', `🎉 ${player.name} beats Team Rocket — ${getLocation(c.place).name} is free for everyone!${c.finale ? ' Giovanni flees — Team Rocket disbands.' : ''}`, { rocketCampaign: { event: 'freed', chapter: c.id, place: c.place, quest: c.frees.quest, by: player.id, shop: c.shop, ...(c.finale ? { finale: true } : {}) } });
  for (const p of state.players) if (p.location === c.place) campaignVisit(state, p); // R-4: those standing there now
  return c;
}

// R-4 (rules.campaignGift 'g1'): a player's first visit to a freed place — one Poké Ball, once per chapter (questBookEngine.
// bookEvent on every arrival and own turn start; challengeWon for those standing there)
export const usesCampaignGift = (config) => usesRocketCampaign(config) && Boolean(CAMPAIGN_GIFT[config.rules.campaignGift]);
export const usesCampaignThanks = (config) => usesRocketCampaign(config) && Boolean(campaignSpec(config).thanks); // KANTO 2.0 'r4'
export function campaignVisit(state, player) {
  const thanks = usesCampaignThanks(state.config);
  if ((!thanks && !usesCampaignGift(state.config)) || !state.rocketCampaign) return;
  for (const c of chapters(state.config)) {
    const st = chapterState(state, c.id);
    if (c.place !== player.location || !st?.freed || st.freed.before || (player.campaignGifts ?? []).includes(c.id)) continue;
    if (thanks && !CAMPAIGN_THANKS[c.id]) continue; // the finale pays through its quest
    const { item, amount } = thanks ? CAMPAIGN_THANKS[c.id] : CAMPAIGN_GIFT[state.config.rules.campaignGift].reward;
    (player.campaignGifts ??= []).push(c.id);
    addItem(player, item, amount);
    log(state, 'quest', `🎁 ${getLocation(c.place).name} thanks ${player.name}: +${amount} ${item} (the place is free).`, { campaignGift: { player: player.id, chapter: c.id, place: c.place, item, amount, ...(thanks ? { thanks: true } : {}) } });
  }
}

// KANTO 2.0 'r4': Giovanni beaten in Silph Co. — Team Rocket disbands: no new plot for the rest of the game (rocketEngine)
export const rocketDisbanded = (state) => Boolean(usesRocketCampaign(state.config) && campaignSpec(state.config).disband && chapters(state.config).some((c) => c.finale && chapterState(state, c.id)?.freed));
