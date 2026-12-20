// Turns 21 hand landmarks into a gesture: geometric rules for the built-ins,
// k-nearest-neighbours for gestures the user trains.
import { pose } from './poses.js';

export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const ALL4 = ['index', 'middle', 'ring', 'pinky'];

export const BUILTINS = [
  { id: 'open_palm', name: 'Open palm', phrase: 'Hello', shape: { thumb: 'out', open: ALL4 } },
  { id: 'fist', name: 'Closed fist', phrase: 'Stop', shape: {} },
  { id: 'thumbs_up', name: 'Thumbs up', phrase: 'Yes', shape: { thumb: 'up' } },
  { id: 'thumbs_down', name: 'Thumbs down', phrase: 'No', shape: { thumb: 'up', flip: true } },
  { id: 'point', name: 'Index point', phrase: 'I need help', shape: { open: ['index'] } },
  { id: 'victory', name: 'Two fingers', phrase: 'Peace', shape: { open: ['index', 'middle'] } },
  { id: 'three', name: 'Three fingers', phrase: 'Please', shape: { open: ['index', 'middle', 'ring'] } },
  { id: 'four', name: 'Four fingers', phrase: 'Thank you', shape: { open: ALL4 } },
  { id: 'ok', name: 'OK ring', phrase: 'I am okay', shape: { pinch: true, open: ['middle', 'ring', 'pinky'] } },
  { id: 'love', name: 'I love you sign', phrase: 'I love you', shape: { thumb: 'out', open: ['index', 'pinky'] } },
  { id: 'call', name: 'Call me', phrase: 'Call me', shape: { thumb: 'out', open: ['pinky'] } },
  { id: 'pinky', name: 'Little finger', phrase: 'Water', shape: { open: ['pinky'] } },
].map(g => ({ ...g, points: pose(g.shape) }));

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) });
const len = v => Math.hypot(v.x, v.y, v.z);
const dist = (a, b) => len(sub(a, b));

function angle(a, b, c) {
  const u = sub(a, b), v = sub(c, b);
  const cos = (u.x * v.x + u.y * v.y + u.z * v.z) / (len(u) * len(v) || 1);
  return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
}

export function fingerStates(lm) {
  const palm = dist(lm[0], lm[9]) || 1e-6;
  const straight = (mcp, pip, tip) =>
    angle(lm[mcp], lm[pip], lm[tip]) > 145 && dist(lm[tip], lm[0]) > dist(lm[pip], lm[0]) * 1.08;
  return {
    thumb: angle(lm[2], lm[3], lm[4]) > 145 &&
      dist(lm[4], lm[17]) > dist(lm[2], lm[17]) * 1.12 &&
      dist(lm[4], lm[5]) > palm * 0.5,
    index: straight(5, 6, 8),
    middle: straight(9, 10, 12),
    ring: straight(13, 14, 16),
    pinky: straight(17, 18, 20),
  };
}

export function classifyBuiltin(lm) {
  const f = fingerStates(lm);
  const palm = dist(lm[0], lm[9]) || 1e-6;
  const [t, i, m, r, p] = FINGERS.map(k => f[k]);

  if (dist(lm[4], lm[8]) < palm * 0.35 && m && r && p) return 'ok';
  if (!i && !m && !r && !p) {
    if (!t) return 'fist';
    const v = sub(lm[4], lm[2]);
    if (Math.abs(v.y) > Math.abs(v.x) * 1.2) return v.y < 0 ? 'thumbs_up' : 'thumbs_down';
    return null;
  }
  const key = [t, i, m, r, p].map(Number).join('');
  return {
    '11111': 'open_palm', '01000': 'point', '01100': 'victory', '01110': 'three',
    '01111': 'four', '11001': 'love', '10001': 'call', '00001': 'pinky',
  }[key] ?? null;
}

/** Position, size and handedness invariant vector. Rotation is kept on purpose. */
export function normalize(lm, handedness = 'Right') {
  const palm = dist(lm[0], lm[9]) || 1e-6;
  const mirror = handedness === 'Left' ? -1 : 1;
  return lm.flatMap(q => {
    const v = sub(q, lm[0]);
    return [mirror * v.x / palm, v.y / palm, v.z / palm].map(n => +n.toFixed(4));
  });
}

function distance(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s / (a.length / 3)); // RMS error per joint, in palm lengths
}

export function classifyCustom(vec, gestures, threshold = 0.28, k = 5) {
  const near = gestures
    .flatMap(g => g.samples.map(s => ({ id: g.id, d: distance(vec, s) })))
    .sort((a, b) => a.d - b.d)
    .slice(0, k)
    .filter(n => n.d <= threshold);
  if (!near.length) return null;
  const votes = {};
  for (const n of near) votes[n.id] = (votes[n.id] || 0) + 1 / (n.d + 0.02);
  const [id] = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
  const best = Math.min(...near.filter(n => n.id === id).map(n => n.d));
  return { id, confidence: 1 - 0.5 * best / threshold };
}

/** Custom gestures win over built-ins so users can redefine a shape. */
export function classify(lm, handedness, gestures, threshold) {
  const custom = classifyCustom(normalize(lm, handedness), gestures, threshold);
  if (custom) return custom;
  const id = classifyBuiltin(lm);
  return id ? { id, confidence: null } : null;
}

/** Emits a gesture once after it is held steady; re-arms when the hand changes. */
export class HoldDetector {
  constructor(holdMs = 900) { this.holdMs = holdMs; this.reset(); }
  reset() { this.id = null; this.since = 0; this.fired = false; this.lostAt = null; }
  update(id, now) {
    if (id !== this.id) {
      // ignore tracking flicker shorter than 200 ms
      this.lostAt ??= now;
      if (this.id !== null && now - this.lostAt < 200) return { progress: this.progress(now), fire: null };
      this.id = id; this.since = now; this.fired = false;
    }
    this.lostAt = null;
    if (!this.id) return { progress: 0, fire: null };
    const progress = this.progress(now);
    if (progress >= 1 && !this.fired) { this.fired = true; return { progress, fire: this.id }; }
    return { progress, fire: null };
  }
  progress(now) { return this.fired ? 1 : Math.min(1, (now - this.since) / this.holdMs); }
}
