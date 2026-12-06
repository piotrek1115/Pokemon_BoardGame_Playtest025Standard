// F4 — GAME CORNER (rules.gameCorner 'g1', a DEV pilot, OFF in every set; ?dev=gamecorner). Celadon City's Game Corner as a
// FAMILY activity: short skill / logic mini-challenges a 6-year-old understands — never a slot machine, a bet or a random
// money multiplier. Each challenge pays prize tokens (żetony, 0–3: one per right answer / pair found); the tokens buy prizes
// at the counter, Porygon among them (canon: the Game Corner's prize Porygon; backlog LEG-11). PROVISIONAL numbers — for
// Piotr's review (docs/design/GAME_CORNER.md). Read only by engine/gameCornerEngine.js and the table.
//
// The rules of 'g1':
//   place      Celadon City only (the Game Corner is part of the city: no new map node)
//   closed     while Team Rocket holds Celadon — the campaign's chapter (rocketCampaignEngine.occupiedAt) or a Rocket plot's
//              balloon standing in the city: the Game Corner is their lair (questBook `celadon-rocket` frees it)
//   who        human players only — an AI seat is never offered it (AI v2e untouched, like the family quests)
//   play       one challenge per own turn (= per week), 1 action; no stake, nothing is ever lost — a wrong answer only
//              pays no token
//   enough     no new challenge once the player's tokens already pay for everything still on the counter for them (the
//              counter is finite per player: nothing to farm)
//   prizes     each prize at most `max` times per player; Porygon ONCE per player and only from `badges` badges — and never
//              a second Porygon from the story line „Sztuczny Pokémon” (`epic-porygon`): one Porygon per player, by either way
export const GAME_CORNER_PLACE = 'celadon-city';
export const GC_GAMES = Object.freeze(['pairs', 'shadow', 'types']);

// The pictures of the „Pary” (memory) and „Cień” (whose shadow?) challenges: well-known wild Pokémon with an official picture
// (never one of the 19 own-art-only species — a missing picture would spoil a shadow).
export const GC_PICTURES = Object.freeze(['pikachu', 'charmander', 'squirtle', 'bulbasaur', 'jigglypuff', 'meowth', 'psyduck', 'eevee', 'magikarp', 'onix', 'pidgey', 'caterpie', 'oddish', 'vulpix', 'diglett', 'slowpoke', 'machop', 'poliwag', 'clefairy', 'gastly']);

// „Kto wygra?” (types): the Pokémon to beat and the one whose type wins against it (the game's own TYPE_CHART — a test checks
// every row: the answer is strong against it, every other choice offered is not). `why`: the table's one-line reason.
export const GC_TYPE_QUESTIONS = Object.freeze([
  Object.freeze({ foe: 'charmander', answer: 'squirtle', why: 'water-fire' }),
  Object.freeze({ foe: 'vulpix', answer: 'psyduck', why: 'water-fire' }),
  Object.freeze({ foe: 'squirtle', answer: 'pikachu', why: 'electric-water' }),
  Object.freeze({ foe: 'magikarp', answer: 'pikachu', why: 'electric-water' }),
  Object.freeze({ foe: 'psyduck', answer: 'bulbasaur', why: 'grass-water' }),
  Object.freeze({ foe: 'bulbasaur', answer: 'charmander', why: 'fire-grass' }),
  Object.freeze({ foe: 'oddish', answer: 'vulpix', why: 'fire-grass' }),
  Object.freeze({ foe: 'pidgey', answer: 'pikachu', why: 'electric-flying' }),
  Object.freeze({ foe: 'geodude', answer: 'squirtle', why: 'water-rock' }),
  Object.freeze({ foe: 'onix', answer: 'bulbasaur', why: 'grass-rock' }),
  Object.freeze({ foe: 'pikachu', answer: 'diglett', why: 'ground-electric' }),
  Object.freeze({ foe: 'caterpie', answer: 'charmander', why: 'fire-bug' }),
  Object.freeze({ foe: 'diglett', answer: 'squirtle', why: 'water-ground' }),
]);
// the other choices of a „Kto wygra?” round come from these (only those NOT strong against the foe are offered)
export const GC_TYPE_CHOICES = Object.freeze(['squirtle', 'psyduck', 'pikachu', 'bulbasaur', 'charmander', 'vulpix', 'diglett', 'geodude', 'pidgey', 'caterpie', 'meowth', 'clefairy', 'magikarp', 'machop']);

export const GAME_CORNER = Object.freeze({
  g1: Object.freeze({
    place: GAME_CORNER_PLACE,
    games: GC_GAMES,
    pairs: Object.freeze({ pairs: 3, tries: 5 }), // 6 cards = 3 pairs; 5 tries (two cards turned = one try); 1 token a pair
    quiz: Object.freeze({ rounds: 3, options: 3 }), // „Cień” and „Kto wygra?”: 3 rounds of 3 pictures; 1 token a right answer
    // the counter — PROVISIONAL prices and limits (per player)
    prizes: Object.freeze([
      Object.freeze({ id: 'pokeball', cost: 2, max: 3 }),
      Object.freeze({ id: 'potion', cost: 2, max: 3 }),
      Object.freeze({ id: 'superball', cost: 4, max: 2 }),
      Object.freeze({ id: 'porygon', cost: 9, max: 1, pokemon: 'porygon', badges: 2 }),
    ]),
  }),
});
export const PORYGON_QUEST = 'epic-porygon';
