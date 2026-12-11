/* global L */
'use strict';

function createEnglishLabels(map) {
  const nativeMax = 16;
  const labels = L.gridLayer({noWrap: true, maxNativeZoom: nativeMax, maxZoom: 18, zIndex: 2});
  const requests = new WeakMap();
  labels.createTile = function (coords, done) {
    const tile = document.createElement('div');
    const controller = new AbortController();
    requests.set(tile, controller);
    const url = `https://maps.gsi.go.jp/xyz/experimental_multil/${coords.z}/${coords.x}/${coords.y}.geojson`;
    const origin = coords.scaleBy(this.getTileSize());
    async function load() {
      const response = await fetch(url, {signal: controller.signal});
      if (response.status === 404) return; // GSI omits tiles without annotations.
      if (!response.ok) throw new Error('GSI HTTP ' + response.status);
      const {features} = await response.json();
      for (const {properties, geometry} of features) {
        if (!properties.name || geometry.type !== 'Point') continue;
        const [lng, lat] = geometry.coordinates;
        const point = map.project([lat, lng], coords.z).subtract(origin);
        const label = document.createElement('span');
        label.className = 'gsi-label';
        label.textContent = properties.name;
        label.style.left = point.x + 'px';
        label.style.top = point.y + 'px';
        tile.append(label);
      }
    }
    load().then(() => {
      if (!controller.signal.aborted) done(null, tile);
    }, error => {
      if (!controller.signal.aborted) done(error, tile);
    });
    return tile;
  };
  labels.on('tileunload', ({tile}) => requests.get(tile)?.abort());

  // Place names may cross tile boundaries. Resolve collisions across the visible map.
  let frame;
  function layout() {
    const container = labels.getContainer();
    if (!container) return;
    const zoom = map.getZoom();
    const nativeZoom = Math.min(nativeMax, Math.round(zoom));
    container.style.setProperty('--label-scale', 1 / map.getZoomScale(zoom, nativeZoom));
    const bounds = map.getContainer().getBoundingClientRect();
    const placed = [];
    for (const label of container.querySelectorAll('.gsi-label')) {
      const rect = label.getBoundingClientRect();
      const visible = rect.right > bounds.left && rect.left < bounds.right && rect.bottom > bounds.top && rect.top < bounds.bottom;
      const overlaps = visible && placed.some(r => rect.left < r.right + 3 && rect.right > r.left - 3 && rect.top < r.bottom + 2 && rect.bottom > r.top - 2);
      label.style.visibility = visible && !overlaps ? 'visible' : 'hidden';
      if (visible && !overlaps) placed.push(rect);
    }
  }
  function scheduleLayout() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(layout);
  }
  labels.on('tileload tileunload', scheduleLayout);
  labels.on('add', () => map.on('zoomend moveend resize', scheduleLayout));
  labels.on('remove', () => {
    map.off('zoomend moveend resize', scheduleLayout);
    cancelAnimationFrame(frame);
  });
  return labels;
}
