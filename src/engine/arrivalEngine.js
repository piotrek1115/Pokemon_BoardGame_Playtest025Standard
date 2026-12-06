// The ONE ordinary arrival at a place (FERRY-1, owner 01.12.2026: „arriving by ferry must trigger exactly what arriving by
// any other travel triggers”). Every way of reaching a place ends here, after its own cost and its own log line:
//   a step on the map      turnEngine `move`
//   a flight               flyEngine.fly
//   each place of a ride   bikeEngine (b1 trails, b2 rides — the middle places too)
//   a voyage               ferryEngine.sail
// What an arrival does, in this order (before FERRY-1 each of the first three kept its own copy of these lines):
//   the last place and the place; visited (missions, Odkrywca, Fly's towns); Vigilance (a new place, unwary Pokémon);
//   the `arrive` event (questEngine.recordQuestEvent → the quest book's visit / bring / show / … steps, E5 trials, the
//   campaign's gift, the rumours of the place, the mission cards); Team Rocket on arrival (an ambush, a pitfall, the
//   entry battle of rocketEntry).
// What follows an action in every dispatch (the battle's first strike, the turn's end, achievements) stays in
// turnEngine.dispatch. A new event tied to arriving belongs HERE — then every way of travelling gets it at once.
import { vigilanceOnMove } from './captureEngine.js';
import { recordQuestEvent } from './questEngine.js';
import { rocketOnArrive } from './rocketEngine.js';

export function arrive(state, player, to) {
  player.previousLocation = player.location;
  player.location = to;
  if (!player.visited.includes(to)) player.visited.push(to);
  vigilanceOnMove(state, player); // Gameplay P1: a new place, unwary Pokémon
  recordQuestEvent(state, player, { kind: 'arrive', location: to }); // the quest book, the missions, the rumours
  rocketOnArrive(state, player); // Team Rocket on arrival
}
