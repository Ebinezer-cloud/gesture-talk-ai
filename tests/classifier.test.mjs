import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILTINS, HoldDetector, classify, classifyBuiltin, normalize } from '../js/classifier.js';

const move = (lm, s, dx, dy) => lm.map(p => ({ x: p.x * s + dx, y: p.y * s + dy, z: p.z * s }));

test('each built-in shape is recognised at any position and size', () => {
  for (const g of BUILTINS) {
    assert.equal(classifyBuiltin(g.points), g.id, g.name);
    assert.equal(classifyBuiltin(move(g.points, 0.09, 0.4, -0.2)), g.id, g.name);
  }
});

test('mirrored (other hand) shapes are recognised', () => {
  for (const g of BUILTINS) assert.equal(classifyBuiltin(g.points.map(p => ({ ...p, x: -p.x }))), g.id, g.name);
});

test('custom gesture matches similar hands and overrides a built-in', () => {
  const fist = BUILTINS.find(g => g.id === 'fist').points;
  const custom = [{ id: 'mine', samples: [normalize(fist)] }];
  assert.equal(classify(move(fist, 2, 1, 1), 'Right', custom, 0.28).id, 'mine');
  assert.equal(classify(BUILTINS[0].points, 'Right', custom, 0.28).id, 'open_palm');
});

test('hold fires once, tolerates flicker, re-arms after release', () => {
  const h = new HoldDetector(900);
  assert.equal(h.update('a', 0).fire, null);
  assert.equal(h.update(null, 400).fire, null);   // flicker
  assert.equal(h.update('a', 450).fire, null);
  assert.equal(h.update('a', 950).fire, 'a');
  assert.equal(h.update('a', 3000).fire, null);   // no repeat
  h.update(null, 3100); h.update(null, 3400);
  h.update('a', 3500); h.update('a', 3750);
  assert.equal(h.update('a', 4700).fire, 'a');
});
