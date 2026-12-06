// F1 — HM Strength („Siła”) and the boulders (rules.strength 's1', a DEV pilot, OFF in every set; ?dev=strength). Owner's
// order 01.12.2026 („domykamy brakujące funkcje gry”, package F1): Strength as an ability of a SPECIFIC Pokémon, the shape of
// Cut / Fly / Surf — taught from the Plecak with THE teaching rule (engine/hmTeach.js), the HM from an achievable quest, boulders
// that hide a small reward and one boulder that opens a shortcut. No softlock and NO League block: no boulder ever closes a road,
// a gym, the League, Victory Road or a quest step; the shortcut is an EXTRA edge — every place stays reachable without it, so a
// game without Strength plays and wins exactly as before. Never a battle move (Combat 2.2 frozen), no move slot.
//   hm       the key item (data/questBook.js QUEST_BOOK_KEY_ITEMS — lasting): the Pokémon still has to be TAUGHT
//   badge    …and the Rainbow Badge (the gym `celadon`, Erika) — Red / Blue's and FireRed / LeafGreen's badge for Strength
//            outside a battle (serebii.net rb/gyms; NOT the Soul Badge — that one is Surf's, here too). Checked when pushing and
//            on the shortcut — never the gym `grants` mechanism. A knob: Piotr may pick another gym id here.
//   species  who may LEARN it: the Red / Blue / Yellow HM04 learners, VERIFIED 01.12.2026 against serebii.net
//            attackdex-rby/strength (56) — Mew left out (never obtainable here, as Cut / Fly / Surf leave it out): 55
//   boulders hidden rewards behind a boulder, at Strength's canon places — every player may push each boulder ONCE (Cut's
//            C2 „osobno”): the reward is that player's, the boulder stays for the others. PROVISIONAL rewards
//   path     the shortcut a boulder opens (data/travelConnections.js STRENGTH_EDGES — the ONE place a shortcut edge comes from):
//            Rock Tunnel ↔ Lavender Town, the tunnel's back exit (kanto43's Route 10 met Lavender there). It needs Strength at
//            every crossing (the derived capability `strength`, like Surf's lanes) and costs its 1 Move action
//   hmFrom   the quest that gives the HM (data/questBook.js STRENGTH_QUESTS) — the Safari Zone Warden in Fuchsia (canon):
//            find his Gold Teeth in the Safari Zone, bring them back
// The owner's knobs of the teaching (the same four as Cut / Fly / Surf):
export const STRENGTH_TEACH = Object.freeze({
  ACTION_COST: 0, // teaching spends this many actions of the turn (0 = free, like Cut and a TM)
  CONSUMES_HM: false, // the HM stays in the bag (the games: an HM is never used up)
  MAX_PUPILS: null, // no limit
  FROM_BOX: false, // the active team only
});

export const STRENGTH = {
  s1: Object.freeze({
    hm: 'hmStrength',
    badge: 'celadon',
    species: Object.freeze([
      'charmander', 'charmeleon', 'charizard', 'squirtle', 'wartortle', 'blastoise', 'ekans', 'arbok', 'sandshrew', 'sandslash',
      'nidoqueen', 'nidoking', 'clefairy', 'clefable', 'jigglypuff', 'wigglytuff', 'psyduck', 'golduck', 'mankey', 'primeape',
      'poliwhirl', 'poliwrath', 'machop', 'machoke', 'machamp', 'geodude', 'graveler', 'golem', 'slowpoke', 'slowbro', 'seel',
      'dewgong', 'gengar', 'onix', 'krabby', 'kingler', 'exeggutor', 'cubone', 'marowak', 'hitmonlee', 'hitmonchan', 'lickitung',
      'rhyhorn', 'rhydon', 'chansey', 'kangaskhan', 'electabuzz', 'magmar', 'pinsir', 'tauros', 'gyarados', 'lapras', 'snorlax',
      'dragonite', 'mewtwo',
    ]),
    boulders: Object.freeze([
      Object.freeze({ id: 'victory-boulder', place: 'route-23', reward: Object.freeze([{ type: 'revive', amount: 1 }]) }), // Victory Road's boulder cave (the League's road stays open as always)
      Object.freeze({ id: 'seafoam-boulder', place: 'seafoam-islands', reward: Object.freeze([{ type: 'superball', amount: 2 }]) }), // Seafoam's boulders that still the currents
    ]),
    path: Object.freeze({ id: 'tunnel-exit', a: 'rock-tunnel', b: 'lavender-town' }), // the boulder at Rock Tunnel's back exit
    hmFrom: 'strength-warden',
    teach: STRENGTH_TEACH,
  }),
};
