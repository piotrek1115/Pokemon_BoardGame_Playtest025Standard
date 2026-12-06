// FERRY-1 (rules.ferry 'f1', a DEV pilot) — the S.S. Anne on the board: each voyage (data/ferry.js legs) drawn as a dashed
// sea lane over the water of Piotr's board (the harbour where the S.S. Anne lies in Vermilion, the bay, under the Cycling Road
// bridge, the open sea), a ⚓ at every harbour (a tap: where the ferry sails from there, what it needs) and a ship at each
// lane's middle (a tap: the same). A lane this player can sail now is bright; one the Soul Badge still shuts (Cinnabar) is
// dimmed — the same look as a locked sea road. Presentation only: the engine never reads it (the voyage is the engine's
// `sail`, its legality ferryEngine's).
//
// The waypoints are artwork coordinates (0..1, as data/mapLayout.js) between the two harbours' own markers — PROVISIONAL, set
// on kanto-board.jpg (2400 × 1657) for the DEV pilot; Piotr's board decides (an open decision in docs/design/FERRY.md).
import { esc } from '../ui/dom.js';
import { mapIcon } from './mapMarks.js';

export const FERRY_LANES = Object.freeze({
  // the S.S. Anne's berth in Vermilion's harbour → across the bay → the bay's south shore, Fuchsia's side
  'vermilion-city|fuchsia-city': Object.freeze([[0.508, 0.637], [0.487, 0.69], [0.5, 0.75]]),
  // the berth → the bay → under the Cycling Road bridge → the open sea → Cinnabar's north shore
  'vermilion-city|cinnabar-island': Object.freeze([[0.508, 0.637], [0.4375, 0.682], [0.3875, 0.736], [0.346, 0.797], [0.33, 0.84]]),
  // Fuchsia's beach → the open sea south of the Seafoam Islands (clear of the sea road's own line) → Cinnabar's east shore
  'fuchsia-city|cinnabar-island': Object.freeze([[0.552, 0.9], [0.5, 0.962], [0.42, 0.965], [0.355, 0.94]]),
});
const laneKey = (a, b) => (FERRY_LANES[`${a}|${b}`] ? `${a}|${b}` : `${b}|${a}`);

// A smooth path through the points (Catmull-Rom as cubic Béziers).
export function smoothPath(pts) {
  const r = (v) => Math.round(v * 10) / 10;
  if (pts.length < 2) return '';
  let d = `M${r(pts[0].x)},${r(pts[0].y)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${r(c1.x)},${r(c1.y)} ${r(c2.x)},${r(c2.y)} ${r(p2.x)},${r(p2.y)}`;
  }
  return d;
}

// The lanes and marks of this game. `pos(id)` → the place's board point; `art(x, y)` → a board point from artwork coordinates;
// `legs` the data's legs; `state(a, b)` → 'open' | 'locked' | '' for this player; `hit` a finger's tap radius ×2 in board
// units (UX); returns { svg, marks: [{ x, y }] } — the marks' centres (for the UX columns to keep clear of them).
export function ferryLayer({ pos, art, legs, laneState, hit = 36 }) {
  const out = [];
  const marks = [];
  const anchors = new Map();
  for (const [a, b] of legs) {
    const key = laneKey(a, b);
    const mid = (FERRY_LANES[key] ?? []).map(([x, y]) => art(x, y));
    const [from, to] = key.split('|');
    const pts = [pos(from), ...mid, pos(to)];
    const st = laneState(a, b);
    out.push(`<path class="ferry-lane-casing" d="${smoothPath(pts)}"/><path class="ferry-lane${st ? ` ${st}` : ''}" d="${smoothPath(pts)}"/>`);
    // the ship halfway; an anchor just off each harbour, on its lane (one per harbour)
    const m = pts[Math.floor(pts.length / 2)];
    marks.push(m);
    out.push(`<g class="ferry-mark${st ? ` ${st}` : ''}" data-ferry="${esc(`${a}|${b}`)}" role="button" aria-label="Prom S.S. Anne" transform="translate(${Math.round(m.x)} ${Math.round(m.y)})"><circle class="mark-hit" r="${Math.round(hit / 2)}"/><circle class="ferry-disc" r="12"/>${mapIcon('ferry', 0, 0, 15)}</g>`);
    for (const [port, next] of [[from, pts[1]], [to, pts[pts.length - 2]]]) {
      if (anchors.has(port)) continue;
      const p = pos(port);
      const dx = next.x - p.x;
      const dy = next.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const at = { x: p.x + (dx / len) * 34, y: p.y + (dy / len) * 34 };
      anchors.set(port, at);
    }
  }
  for (const [port, at] of anchors) {
    marks.push(at);
    out.push(`<g class="port-mark" data-port="${esc(port)}" role="button" aria-label="Port promu" transform="translate(${Math.round(at.x)} ${Math.round(at.y)})"><circle class="mark-hit" r="${Math.round(hit / 2)}"/><circle class="port-disc" r="10"/>${mapIcon('port', 0, 0, 13)}</g>`);
  }
  return { svg: out.join(''), marks };
}
