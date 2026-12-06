// ROCKET-2 — „Kampania Kanto” (rules.rocketCampaign, a DEV pilot, OFF in every set). Piotr's OWNER GO 18.11.2026 (R1 in two
// steps) and ChatGPT 21.11.2026 „REVIEW APPROVED / NEXT DEV ROUND” §3 + §5 (R-1 R1 · R-2 `r1`, the shop open · R-3 week 2 ·
// R1.2: Mt. Moon first, Lavender / Saffron read their existing lines, at most TWO chapters active, never a second Poké Flute or
// Lapras, nothing blocks the League, healing or the main roads; Giovanni / DEC-29 NOT built — the 7-badge threshold stays).
// A chapter = a place under Team Rocket from its week until somebody wins the named battle of an EXISTING quest:
//   place      the occupied place (a flag on the map)
//   opensWeek  the week it falls (if two chapters are active it waits for a free slot; never while a plot stands there)
//   frees      { quest, challenge } — the existing quest and its battle whose WIN frees the place for everyone
//   own        true: the quest belongs to the campaign (Celadon's `celadon-rocket`: taken only while the city is occupied, no
//              rumour needed, a family quest; the other players' attempts end without a reward when it is freed);
//              false: the chapter only READS an existing line (its offer, steps and rewards unchanged — the Moon Stone
//              thieves, the Tower's Rockets before the Poké Flute, Silph's Rocket Admin before Lapras): no new reward ever
//   shop       true only in 'r1s' (the experimental variant): the Poké Stop's shop is closed while occupied; healing works
// A chapter whose quest is not in this game's book never opens (e.g. Mt. Moon without `kantoa`, Lavender without the
// Snorlax / incidents pilot). PROVISIONAL weeks.
const CELADON = Object.freeze({ id: 'celadon', place: 'celadon-city', opensWeek: 2, frees: Object.freeze({ quest: 'celadon-rocket', challenge: 'Game Corner Rocket' }), own: true, shop: false });
const MT_MOON = Object.freeze({ id: 'mtmoon', place: 'mt-moon', opensWeek: 4, frees: Object.freeze({ quest: 'w-moon-night-v2', challenge: 'Moon Stone Thieves' }), own: false, shop: false });
const LAVENDER = Object.freeze({ id: 'lavender', place: 'lavender-town', opensWeek: 10, frees: Object.freeze({ quest: 'epic-snorlax', challenge: 'Tower Rocket' }), own: false, shop: false });
const SAFFRON = Object.freeze({ id: 'saffron', place: 'saffron-city', opensWeek: 16, frees: Object.freeze({ quest: 'epic-lapras', challenge: 'Rocket Admin' }), own: false, shop: false });
// KANTO 2.0 stage 4 (ChatGPT 26.11 „TEAM ROCKET / ŻYJĄCY ŚWIAT”; 'r4', the DEV pilot `rocket4`, OFF in every set): the R1.2
// architecture LIVE (Lavender's Pokémon Tower and Saffron's Silph Co. read the Poké Flute / Lapras lines — no new quest, no new
// reward there) + the FINALE: Giovanni himself takes Silph Co. once BOTH Lavender and Saffron are free (`opensAfter`; a chapter
// that is off in this game counts as done) — his own campaign quest `rocket-silph` (questBook.js ROCKET_QUESTS: his Executive,
// then Giovanni). Beating him: Saffron free for good AND Team Rocket disbands — no new plot in the rest of the game (the plot
// on the board finishes as it is). His gym in Viridian stays as it is (the 7-badge threshold, DEC-29 not built).
const SILPH = Object.freeze({ id: 'silph', place: 'saffron-city', opensWeek: 0, opensAfter: Object.freeze(['lavender', 'saffron']), frees: Object.freeze({ quest: 'rocket-silph', challenge: 'Giovanni' }), own: true, shop: false, finale: true });
export const CAMPAIGN_CHAPTERS = Object.freeze({ celadon: CELADON, mtmoon: MT_MOON, lavender: LAVENDER, saffron: SAFFRON, silph: SILPH });
export const MAX_ACTIVE_CHAPTERS = 2;
export const ROCKET_CAMPAIGN = {
  r1: Object.freeze({ chapters: Object.freeze([CELADON]) }), // R1.1 — ACCEPTED DEV 21.11 (the pilot `rocketcampaign`)
  r1s: Object.freeze({ chapters: Object.freeze([Object.freeze({ ...CELADON, shop: true })]) }), // experimental only (`rocketcampaigns`)
  r2: Object.freeze({ chapters: Object.freeze([CELADON, MT_MOON]) }), // R1.2 step 1 — + Mt. Moon (the pilot `rocketcampaign2`)
  // R1.2 architecture, NOT a pilot (no DEV_PILOTS entry, no table switch): Lavender and Saffron read the Poké Flute / Lapras
  // lines — their activation needs Piotr's separate approval (ChatGPT 21.11 §5); here so the engine and its tests cover them
  r3: Object.freeze({ chapters: Object.freeze([CELADON, MT_MOON, LAVENDER, SAFFRON]) }),
  // KANTO 2.0 stage 4 — the pilot `rocket4`: r3 + Giovanni's finale; the freed places THANK every player (CAMPAIGN_THANKS)
  r4: Object.freeze({ chapters: Object.freeze([CELADON, MT_MOON, LAVENDER, SAFFRON, SILPH]), thanks: true, disband: true }),
  // KANTO 2.0 fix round (ChatGPT review 26.11 18:07 P1 4; the pilot `rocket4` from now on — a game started with 'r4' keeps it):
  // r4 + THE QUEUE — still at most TWO chapters at once, but the rest of the story is never hidden for good:
  //   announced  a chapter whose week came while two are active waits in the QUEUE (its order: the week it began to wait) and
  //              is ANNOUNCED once („Zapowiedź”: where Team Rocket goes next); the cards of the occupied cities name the queue
  //   moves on   an occupied chapter NOBODY works on (no player holds its quest) for `rotateAfter` weeks, while another waits
  //              (since an earlier week): Team Rocket leaves that place FOR NOW (no reward, nobody loses anything; the place's
  //              own line goes on as it was) and goes to the END of the queue — the waiting chapter takes the slot that week (one
  //              that has never stood yet first). At most ONE move every `rotateAfter` weeks in the whole game: every part of the
  //              story keeps coming back, never all at once (measured: tools/analysis/rocket-campaign.mjs)
  //   finale     Giovanni still comes after Lavender and Saffron are FREED (beaten — not merely left)
  //   disbanded  after Giovanni: no chapter opens any more (the waiting ones are dropped); an occupied one is still freed as
  //              before; no new plot (as r4)
  // Never a second reward (the thanks come once, when a place is freed; a chapter left and back pays nothing more).
  r5: Object.freeze({ chapters: Object.freeze([CELADON, MT_MOON, LAVENDER, SAFFRON, SILPH]), thanks: true, disband: true, queue: Object.freeze({ rotateAfter: 8 }) }),
};
// S56 ROCKET VARIANTS (27.11 — DEV variants for Piotr's choice, NOT a decision; rules.rocketPace, OFF in every set, ?dev=
// rocketone / rocketbadges / rocketshort / rocketbs). They act ONLY on top of 'r5' (the queue, Giovanni, the thanks stay as
// they are); with any other campaign value they change nothing. Measured: tools/analysis/rocket-variants.mjs,
// docs/design/ROCKET_R5_VARIANTS_2711.md.
//   maxActive  'one': at most ONE chapter at a time (r5: two) — the rest waits in r5's queue (announced, moves on after 8 weeks)
//   badges     'badges': a chapter falls only once SOMEBODY at the table (the leader) has that many badges — one more place
//              per badge: Celadon 1 · Mt. Moon 2 · Lavender 3 · Saffron 4 (the Lapras line's own unlock) · Giovanni 5 (and,
//              as in r5, only after Lavender and Saffron are free). Its week still counts as the earliest
//   frees      'short': the battle that frees a chapter, by chapter — Saffron by the FIRST Rocket fight of the Lapras line (the
//              Grunt at Silph Co.); the line goes on as it was (the Admin, then Lapras), so nothing is paid twice
//   softTier   'short': while a chapter STANDS, the Rocket battles of its quest bring the team a trainer with ONE badge fewer
//              meets (questBookEngine.startQuestChallenge: tier = max(1, min(3, badges)) instead of min(3, badges + 1)) —
//              a shorter fight for a family with 0–2 badges, the same from 3 badges on
// 'bs' = 'badges' + 'short' (the measured combination).
const PACE_BADGES = Object.freeze({ celadon: 1, mtmoon: 2, lavender: 3, saffron: 4, silph: 5 });
const PACE_SHORT = Object.freeze({ frees: Object.freeze({ saffron: 'Rocket Grunt' }), softTier: true });
export const ROCKET_PACE = Object.freeze({
  one: Object.freeze({ maxActive: 1 }),
  badges: Object.freeze({ badges: PACE_BADGES }),
  short: PACE_SHORT,
  bs: Object.freeze({ badges: PACE_BADGES, ...PACE_SHORT }),
});
// KANTO 2.0 stage 4 — the consequences of freeing a place ('r4'): at a player's first visit after it is freed, the place
// thanks them ONCE with a thing of its own story (never a quest's reward a second time — no Poké Flute, no Lapras, no fossil):
// Celadon's Game Corner a Great Ball, Mt. Moon's miners a Moon Stone, Mr. Fuji in Lavender a Revive, Silph Co. an Ultra Ball.
// The finale pays through its quest (questBook.js) — no thanks of its own. In r4 this replaces R-4's Poké Ball ('g1').
export const CAMPAIGN_THANKS = Object.freeze({
  celadon: Object.freeze({ item: 'superball', amount: 1 }),
  mtmoon: Object.freeze({ item: 'moonstone', amount: 1 }),
  lavender: Object.freeze({ item: 'revive', amount: 1 }),
  saffron: Object.freeze({ item: 'ultraball', amount: 1 }),
});
// R-4 (ChatGPT 21.11 §3, a proposal to evaluate — rules.campaignGift 'g1', its own DEV pilot `rocketgift`): one Poké Ball for
// EVERY player at their first visit to a freed place (an arrival or the start of an own turn there; the players standing
// there when it is freed at once) — once per player per chapter (`player.campaignGifts`), never again (no farming)
export const CAMPAIGN_GIFT = { g1: Object.freeze({ reward: Object.freeze({ item: 'pokeball', amount: 1 }) }) };
