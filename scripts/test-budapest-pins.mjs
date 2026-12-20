import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CLUSTER, PIN, layoutPins} from '../site/budapest-food/pins.js';

const size = {x: 340, y: 440};
const pair = [{x: 85, y: 110}, {x: 89, y: 110}];
const layout = (points, zoom = 16) => layoutPins(points, zoom, size);
assert.equal(layout(pair, 14).length, 1);
assert.equal(layout(pair, 15).length, 2);
assert.equal(layout([{x: 100, y: 100}, {x: 100, y: 100}]).length, 2);
assert.equal(layout([{x: 1, y: 100}, {x: 3, y: 100}]).length, 1);
assert.equal(layout([...pair, {x: 132, y: 110}]).length, 2, 'leave room for the neighboring pin');
assert.equal(layout([...pair, {x: 95, y: 110}]).length, 1, 'keep dense groups');

const catalog = JSON.parse(readFileSync(new URL('../site/budapest-food/data/places.json', import.meta.url)));
const radius = group => (group.items.length === 1 ? PIN : CLUSTER) / 2;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
for (let zoom = 10; zoom <= 19; zoom++) {
  const world = 256 * 2 ** zoom;
  const points = catalog.map(({id, lat, lon}) => Object.freeze({
    id,
    x: Math.round(world * (.5 + lon / 360)),
    y: Math.round(world * (.5 - Math.asinh(Math.tan(lat * Math.PI / 180)) / (2 * Math.PI)))
  }));
  const groups = layoutPins(points, zoom, {x: world, y: world});
  assert.deepEqual(groups.flatMap(g => g.items.map(p => p.id)).sort(), points.map(p => p.id).sort());
  for (const [i, g] of groups.entries()) {
    if (g.items.length === 1) assert.ok(distance(g, g.items[0]) <= PIN / 2 + 1e-6);
    for (const other of groups.slice(i + 1)) assert.ok(distance(g, other) >= radius(g) + radius(other) - 1e-6);
  }
  if (zoom === 16) {
    for (const id of ['611', '1106']) assert.ok(groups.some(g => g.items.length === 1 && g.items[0].id === id),
      'Blueberry Brunch and Málna should be individually selectable');
  }
}
console.log('OK: Budapest marker grouping, separation, edges and catalog coverage at zoom 10–19');
