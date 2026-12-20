const KEY = 'gesturetalk.v1';
const DEFAULTS = { custom: [], phrases: {}, disabled: [], holdMs: 900, rate: 1, voice: '', autoSpeak: true, threshold: 0.28 };

export function load() {
  try { return { ...structuredClone(DEFAULTS), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return structuredClone(DEFAULTS); }
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
/** Validates an imported gesture file; returns only well-formed gestures. */
export function parseImport(text) {
  const data = JSON.parse(text);
  return (Array.isArray(data.custom) ? data.custom : []).filter(g =>
    typeof g.id === 'string' && typeof g.name === 'string' && typeof g.phrase === 'string' &&
    Array.isArray(g.samples) && g.samples.length &&
    g.samples.every(s => Array.isArray(s) && s.length === 63 && s.every(Number.isFinite)));
}
