// One Kanto bonus 14.10 — FISHING with the OLD ROD (rules.fishing 'v1'; M02-4 / DAY-03; PHASE_3B_MACRO_02 §9 key
// items, §2.2 the fishing pool). PROVISIONAL numbers — a playtest candidate, never a default without Piotr.
//   rod      the lasting key item (data/questBook.js QUEST_BOOK_KEY_ITEMS — the ONE key-item list, no second
//            inventory): never used up, never Meowth's loot, never lost by giving up a quest
//   rodFrom  the quest whose reward it is: the sailor („Marynarz lubi wodne Pokémony”, QUEST_PACK day14)
//   bite     the faces of the player's own d6 (a physical die at the table) on which something bites
//   pools    by the place's water: fresh water ('water' biome) / the sea ('sea'); a place with both: both.
//            Species checked against data/pokemon.js — Magikarp (water, sea), Poliwag / Goldeen (water),
//            Krabby (beach) and Tentacool (sea, beach) only from the sea. No Surf: only places on the land
//            graph a player already stands on.
export const FISHING = {
  v1: {
    rod: 'oldRod',
    rodFrom: 'sailor-water-show',
    bite: [3, 4, 5, 6],
    pools: {
      water: [{ species: 'magikarp', weight: 3 }, { species: 'poliwag', weight: 2 }, { species: 'goldeen', weight: 1 }],
      sea: [{ species: 'magikarp', weight: 3 }, { species: 'krabby', weight: 2 }, { species: 'tentacool', weight: 1 }],
    },
  },
};

// F3 GOOD ROD AND SUPER ROD (rules.rods 'r1' — a DEV pilot, OFF in every set; ?dev=rods; MASTER_BACKLOG WRLD-20;
// docs/design/RODS.md). ONE fishing system: the rod is the TIER of the same „Łów” (fishingEngine.fish) — the same action,
// the same player's die and bite faces, the same fatigue, the same wild battle and catch; only the pool the bite draws from
// is the rod's. A player fishes with the BEST rod held (one button for a child). With the switch OFF nothing here is read.
//   tiers    the rods from the weakest. `oldRod` keeps FISHING.v1 exactly (its pools, its source — the sailor; Misty's
//            traits v2 start with it). The AI only ever holds the Old Rod: the two new quests are `family` ones (never
//            offered to an AI player — questBookEngine.takeBlock), so AI v2e fishes exactly as before.
//   from     the quest that gives the rod (data/questBook.js ROD_QUESTS) — canon Red / Blue: the Fishing Guru's brothers,
//            the Good Rod in Fuchsia City, the Super Rod in the house on Route 12
//   level    when a family normally gets it (the quests' `unlock` badges): early (no badge) · mid (2) · late (4)
//   pools    Good Rod: by water, like the Old Rod — the young Water Pokémon of Red / Blue's Good Rod (Goldeen, Poliwag,
//            a Psyduck; the sea: Krabby, Tentacool, Horsea) — no Magikarp. Super Rod: by PLACE (`places`: every water place
//            of the kanto45 board), the place's own fish of Red / Blue's Super Rod — the stronger and rarer ones (Seaking,
//            Shellder, Staryu, Horsea, Slowpoke, Kingler, Poliwhirl …); Gyarados only in Fuchsia City and on Route 12
//            (weight 1), Dratini only in the Safari Zone (weight 1); `waters` for a place of another board.
//            Every species already has a way in the 151 plan (docs/design/POKEDEX_151_OBTAIN_AUDIT.md: a wild pool) — no
//            fossil, legend or evolution-only species (Seadra, Dragonair stay evolutions) — except Dratini, which the
//            owner's spec asks for in the Safari Zone (open decision: today only the epic line `epic-dratini` gives it;
//            both stay).
// PROVISIONAL numbers (weights, badges) — a DEV pilot for Piotr's decision, measured in docs/design/rods/.
export const RODS = {
  r1: {
    tiers: ['oldRod', 'goodRod', 'superRod'],
    oldRod: { level: 'early', from: FISHING.v1.rodFrom },
    goodRod: {
      level: 'mid',
      from: 'rod-good-fuchsia',
      pools: {
        water: [{ species: 'goldeen', weight: 3 }, { species: 'poliwag', weight: 3 }, { species: 'psyduck', weight: 1 }],
        sea: [{ species: 'krabby', weight: 3 }, { species: 'tentacool', weight: 2 }, { species: 'horsea', weight: 1 }],
      },
    },
    superRod: {
      level: 'late',
      from: 'rod-super-route12',
      places: {
        'cerulean-city': [{ species: 'seaking', weight: 3 }, { species: 'goldeen', weight: 2 }, { species: 'psyduck', weight: 2 }, { species: 'golduck', weight: 1 }],
        'route-24': [{ species: 'goldeen', weight: 3 }, { species: 'psyduck', weight: 2 }, { species: 'seaking', weight: 2 }, { species: 'poliwhirl', weight: 1 }],
        'route-6': [{ species: 'poliwag', weight: 3 }, { species: 'poliwhirl', weight: 2 }, { species: 'psyduck', weight: 2 }, { species: 'slowpoke', weight: 1 }],
        'route-10-north': [{ species: 'poliwhirl', weight: 2 }, { species: 'seaking', weight: 2 }, { species: 'horsea', weight: 2 }, { species: 'krabby', weight: 2 }],
        'vermilion-city': [{ species: 'shellder', weight: 3 }, { species: 'horsea', weight: 2 }, { species: 'krabby', weight: 2 }, { species: 'kingler', weight: 1 }],
        'route-12': [{ species: 'slowpoke', weight: 3 }, { species: 'horsea', weight: 2 }, { species: 'tentacool', weight: 2 }, { species: 'tentacruel', weight: 1 }, { species: 'gyarados', weight: 1 }],
        'fuchsia-city': [{ species: 'seaking', weight: 3 }, { species: 'slowpoke', weight: 2 }, { species: 'goldeen', weight: 2 }, { species: 'gyarados', weight: 1 }],
        'safari-zone': [{ species: 'slowpoke', weight: 2 }, { species: 'seaking', weight: 2 }, { species: 'psyduck', weight: 2 }, { species: 'krabby', weight: 2 }, { species: 'dratini', weight: 1 }],
        'route-19': [{ species: 'staryu', weight: 3 }, { species: 'shellder', weight: 2 }, { species: 'horsea', weight: 2 }, { species: 'tentacruel', weight: 1 }],
        'seafoam-islands': [{ species: 'shellder', weight: 3 }, { species: 'staryu', weight: 2 }, { species: 'slowbro', weight: 1 }, { species: 'kingler', weight: 1 }],
        'route-20': [{ species: 'staryu', weight: 3 }, { species: 'shellder', weight: 2 }, { species: 'horsea', weight: 2 }, { species: 'starmie', weight: 1 }],
        'route-21': [{ species: 'staryu', weight: 2 }, { species: 'shellder', weight: 2 }, { species: 'horsea', weight: 2 }, { species: 'tentacool', weight: 2 }],
        'route-23': [{ species: 'seaking', weight: 3 }, { species: 'poliwhirl', weight: 2 }, { species: 'golduck', weight: 1 }, { species: 'kingler', weight: 1 }],
      },
      waters: {
        water: [{ species: 'seaking', weight: 2 }, { species: 'goldeen', weight: 2 }, { species: 'poliwhirl', weight: 1 }, { species: 'slowpoke', weight: 1 }],
        sea: [{ species: 'staryu', weight: 2 }, { species: 'shellder', weight: 2 }, { species: 'horsea', weight: 2 }, { species: 'tentacruel', weight: 1 }],
      },
    },
  },
};
// every rod a key item can be, the weakest first (the Old Rod included)
export const ROD_ITEMS = Object.freeze([...RODS.r1.tiers]);
