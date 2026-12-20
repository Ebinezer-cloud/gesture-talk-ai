// Synthetic 21-point hands (MediaPipe landmark order, y points down).
// Used for gesture illustrations and for testing the classifier.
const BASE = { index: [-0.33, -0.95], middle: [0, -1.0], ring: [0.3, -0.93], pinky: [0.55, -0.82] };
const DIR = { index: [-0.16, -1], middle: [0, -1], ring: [0.13, -1], pinky: [0.28, -1] };
const LEN = { index: 0.8, middle: 0.9, ring: 0.82, pinky: 0.64 };
const p = (x, y, z = 0) => ({ x, y, z });

function finger(name, open) {
  const [bx, by] = BASE[name];
  const len = LEN[name];
  const n = Math.hypot(...DIR[name]);
  const [dx, dy] = [DIR[name][0] / n, DIR[name][1] / n];
  const along = (t, z = 0) => p(bx + dx * len * t, by + dy * len * t, z);
  if (open) return [p(bx, by), along(0.45), along(0.73), along(1)];
  return [p(bx, by), along(0.32, -0.2), along(0.08, -0.36), along(-0.18, -0.26)];
}

const THUMB = {
  out:    [p(-0.3, -0.22), p(-0.6, -0.42), p(-0.86, -0.6), p(-1.1, -0.76)],
  tucked: [p(-0.3, -0.22), p(-0.5, -0.52), p(-0.3, -0.72, -0.3), p(-0.06, -0.7, -0.35)],
  up:     [p(-0.3, -0.22), p(-0.52, -0.6), p(-0.56, -1.05), p(-0.58, -1.48)],
  pinch:  [p(-0.3, -0.22), p(-0.62, -0.46), p(-0.72, -0.8, -0.15), p(-0.6, -1.06, -0.25)],
};

export function pose({ thumb = 'tucked', open = [], flip = false, pinch = false } = {}) {
  const pts = [p(0, 0), ...THUMB[pinch ? 'pinch' : thumb]];
  for (const name of ['index', 'middle', 'ring', 'pinky']) {
    if (pinch && name === 'index') {
      pts.push(p(-0.33, -0.95), p(-0.55, -1.3), p(-0.66, -1.28, -0.15), p(-0.62, -1.1, -0.25));
    } else pts.push(...finger(name, open.includes(name)));
  }
  return flip ? pts.map(q => p(q.x, -q.y, q.z)) : pts;
}
