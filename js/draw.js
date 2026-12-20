export const FINGER_COLORS = { thumb: '#ff6b57', index: '#f5a524', middle: '#17b890', ring: '#3d8bfd', pinky: '#9b6cf0' };
const CHAINS = { thumb: [1, 2, 3, 4], index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20] };
const PALM = [0, 1, 5, 9, 13, 17, 0];

/** Draws a hand. `map` converts a landmark to canvas pixels. */
export function drawHand(ctx, lm, map, { width = 4, palm = '#8fa3bf' } = {}) {
  const line = (ids, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    ids.forEach((i, n) => { const [x, y] = map(lm[i]); n ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
  };
  const dot = (i, color, r) => {
    const [x, y] = map(lm[i]);
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  line(PALM, palm);
  dot(0, palm, width * 1.3);
  for (const [name, ids] of Object.entries(CHAINS)) {
    line(ids, FINGER_COLORS[name]);
    ids.forEach((i, n) => dot(i, FINGER_COLORS[name], n === 3 ? width * 1.4 : width));
  }
}

/** Fits a pose into a canvas, sharp on high-density screens. */
export function thumbnail(canvas, lm, size = 96) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.height = size * dpr;
  canvas.style.width = canvas.style.height = size + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const xs = lm.map(p => p.x), ys = lm.map(p => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = size * 0.8 / Math.max(x1 - x0, y1 - y0);
  drawHand(ctx, lm, p => [size / 2 + (p.x - (x0 + x1) / 2) * s, size / 2 + (p.y - (y0 + y1) / 2) * s],
    { width: size / 34 });
}
