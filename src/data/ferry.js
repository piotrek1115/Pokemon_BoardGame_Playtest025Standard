// FERRY-1 / WRLD-12 — „Prom S.S. Anne” (rules.ferry 'f1', a DEV pilot, OFF in every set; ?dev=ferry). MASTER_BACKLOG FERRY-1
// („Prom Vermilion ↔ Cinnabar / Fuchsia z S.S. Ticket”) and WRLD-12 (docs/PHASE_3B_MACRO_02.md §8.4), built on the owner's
// spec of 01.12.2026: a ticket (canon's S.S. Ticket) and voyages between three harbours, a travel cost, a port the family sees
// on the board — and NEVER a way round a badge gate (engine/ferryEngine.js portGate: a voyage reaches only a harbour the
// player could already enter by the ordinary travel graph — Cinnabar asks the Soul Badge's water travel, as the sea does).
//   ticket    the key item that lets the player board (data/questBook.js QUEST_BOOK_KEY_ITEMS — lasting: never handed in,
//             never Meowth's loot, never taken back)
//   ports     the three harbours (the board's ⚓)
//   legs      the voyages, each both ways — „sailing between Vermilion, Fuchsia and Cinnabar” (the owner's spec): every pair
//             of the three. The backlog row (FERRY-1) had only Vermilion's two (the S.S. Anne's home port, canon); the third,
//             Fuchsia ↔ Cinnabar, is the one a family's road takes (Koga's Soul Badge, then Blaine) — an open decision for
//             Piotr: drop it here for the hub version. Every leg touching Cinnabar is gated by the Soul Badge, as the sea
//   actionCost / fare   the cost of ONE voyage (the knobs below)
//   ticketFrom          the quest that gives the ticket (data/questBook.js FERRY_QUESTS) — Bill at his cottage (canon: Bill
//                       hands over the S.S. Ticket after the player helps him)
// The owner's knobs — change them here, nothing else (a game reads its own version, so a changed knob is a new version):
export const FERRY_KNOBS = Object.freeze({
  ACTION_COST: 2, // a voyage spends this many actions of the turn (2 = both: the voyage is the turn's travel; the arrival's events still happen)
  FARE: 1, // money paid when boarding (0 = the ticket alone). PROVISIONAL — a Poké Ball costs 2
});

export const FERRY = {
  f1: Object.freeze({
    ticket: 'ssTicket',
    ports: Object.freeze(['vermilion-city', 'fuchsia-city', 'cinnabar-island']),
    legs: Object.freeze([Object.freeze(['vermilion-city', 'fuchsia-city']), Object.freeze(['vermilion-city', 'cinnabar-island']), Object.freeze(['fuchsia-city', 'cinnabar-island'])]),
    actionCost: FERRY_KNOBS.ACTION_COST,
    fare: FERRY_KNOBS.FARE,
    ticketFrom: 'ferry-ticket',
  }),
};
