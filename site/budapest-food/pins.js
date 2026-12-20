// Coordinates here are CSS pixels in the current viewport, never geographic positions.
export const PIN = 32;
export const CLUSTER = 40;
const gap = 4;

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function group(items) {
  const x = items.reduce((sum, p) => sum + p.x, 0) / items.length;
  const y = items.reduce((sum, p) => sum + p.y, 0) / items.length;
  return {x, y, items};
}

function separate(a, b) {
  const length = distance(a, b);
  // Keep the place under its own icon, even when two entrances are almost coincident.
  const shift = Math.min(PIN / 2, (PIN + 6 - length) / 2);
  if (shift <= 0) return;
  const dx = length ? shift * (a.x - b.x) / length : shift;
  const dy = length ? shift * (a.y - b.y) / length : 0;
  a.x += dx;
  a.y += dy;
  b.x -= dx;
  b.y -= dy;
}

export function layoutPins(points, zoom, size) {
  const groups = [];
  for (const point of points) {
    let current = group([point]);
    // Recheck the new center after each merge so two clusters cannot cover one another.
    while (groups.length) {
      let closest = -1;
      let radius = CLUSTER + gap;
      for (let i = 0; i < groups.length; i++) {
        const d = distance(current, groups[i]);
        if (d < radius) {
          radius = d;
          closest = i;
        }
      }
      if (closest < 0) break;
      const [near] = groups.splice(closest, 1);
      current = group(near.items.concat(current.items));
    }
    groups.push(current);
  }

  if (zoom < 15) return groups;
  for (const [index, g] of groups.entries()) {
    if (g.items.length !== 2) continue;
    const [a, b] = g.items.map(point => group([point]));
    separate(a, b);
    // Keep a pair together when spreading it would hide a neighbor or push it off the map.
    if ([a, b].some(pin =>
      pin.x < 0 || pin.y < 0 || pin.x > size.x || pin.y > size.y ||
      groups.some(other => other !== g &&
        distance(pin, other) < (PIN + (other.items.length > 1 ? CLUSTER : PIN)) / 2 + gap)
    )) continue;
    groups[index] = a;
    groups.push(b);
  }
  return groups;
}
