/* global L, createEnglishLabels */
'use strict';

const categories = {
  food: { label: 'Еда и кафе', color: '#f1a08a' },
  walk: { label: 'Прогулки', color: '#9acccd' },
  shop: { label: 'Магазины', color: '#dec09b' },
  stay: { label: 'Ночлег', color: '#c4b1df' },
  culture: { label: 'Культура', color: '#eccf84' },
  nature: { label: 'Природа', color: '#a4ce93' }
};

const el = id => document.getElementById(id);
const mobile = matchMedia('(max-width: 760px)');
const formatter = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const plurals = new Intl.PluralRules('ru');
const words = (n, one, few, many) => ({one, few}[plurals.select(n)] || many);
const normalize = str => str.toLocaleLowerCase('ru').normalize('NFC').replaceAll('ё', 'е').trim();
const coordinates = place => [place.lat, place.lon];
const located = place => Number.isFinite(place.lat) && Number.isFinite(place.lon);
const publications = place => place.publications || [[place.post, place.date]];
const visibleHistory = new Map();
const newest = place => visibleHistory.get(place)[0][0];
const newestDate = place => visibleHistory.get(place)[0][1];
const telegram = place => 'https://t.me/wrenjapan/' + place.post;
const displayDate = value => formatter.format(new Date(value + 'T12:00:00Z')).replace(/\s*г\.$/, '');
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';

let places = [];
let matches = [];
const categoryIds = Object.keys(categories);
const activeCategories = new Set(categoryIds);
let selected = null;
let map, pins, tiles;
const failedLayers = new Set();
const rows = new Map();
const areas = new Map();
let pendingFocus = true;

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value) element.textContent = value;
  return element;
}

function link(title, url) {
  const anchor = node('a', '', title + ' ↗');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener';
  return anchor;
}

function glyph(name) {
  const badge = node('span', 'glyph');
  badge.style.setProperty('--category', categories[name].color);
  badge.innerHTML = icon(name);
  return badge;
}

function metadata(place) {
  const parts = [place.city, categories[place.category].label];
  if (!located(place)) parts.push('Без координат');
  return parts.join(' · ');
}

function sourceLink(place) {
  const prefix = place.earlierPost ? 'Wren Japan · повтор ' : 'Wren Japan · ';
  return link(prefix + displayDate(place.date), telegram(place));
}

function detail(place, popup) {
  const box = node('div', 'detail');
  if (popup) {
    box.append(node('span', 'popup-meta', metadata(place)), node('h3', 'popup-title', place.name));
  }
  box.append(node('p', '', place.note));
  const area = areas.get(place);
  if (area) {
    const caption = node('p', 'place-meta');
    if (area.osm) {
      area.osm.forEach((id, i) => {
        if (i) caption.append(' · ');
        caption.append(link(i ? 'Соседний участок' : 'Контур в OpenStreetMap', 'https://www.openstreetmap.org/' + id));
      });
    } else caption.textContent = 'Пунктир показывает примерную зону прогулки.';
    box.append(caption);
  }
  if (popup) box.append(sourceLink(place), node('br'));
  if (place.earlierPost) {
    const history = node('p', 'place-meta');
    const count = place.postCount || 2;
    history.append('Эту заметку канал публиковал ' + count + ' ' + words(count, 'раз', 'раза', 'раз') + '. ',
      link('В архиве с ' + displayDate(place.earlierDate), 'https://t.me/wrenjapan/' + place.earlierPost));
    box.append(history);
  }
  if (place.review) box.append(node('p', 'place-meta', place.review + ' Сверено ' + displayDate(place.checkedAt) + '.'));
  if (place.publications?.length > 1) {
    const history = node('details', 'post-history');
    const count = place.publications.length;
    history.append(node('summary', '', 'Wren Japan · ' + count + ' ' + words(count, 'публикация', 'публикации', 'публикаций') + ' о месте'));
    const dates = node('ul');
    for (const [id, date] of place.publications) {
      const item = node('li');
      item.append(link(displayDate(date) + ' · №' + id, 'https://t.me/wrenjapan/' + id));
      dates.append(item);
    }
    history.append(dates);
    box.append(history);
  }
  const links = node('div', 'reference-links');
  if (place.reviewSource) links.append(link('Проверка работы заведения', place.reviewSource));
  if (place.reference && place.reference !== place.reviewSource) links.append(link('Сведения о месте', place.reference));
  if (place.geoSource && place.geoSource !== place.reviewSource && place.geoSource !== place.reference) {
    links.append(link('Источник координат', place.geoSource));
  }
  if (located(place)) {
    const osm = new URL('https://www.openstreetmap.org/');
    osm.searchParams.set('mlat', place.lat);
    osm.searchParams.set('mlon', place.lon);
    osm.hash = 'map=' + (place.precision === 'point' ? 17 : 13) + '/' + place.lat + '/' + place.lon;
    links.append(link('В OpenStreetMap', osm.href));
    if (place.precision === 'anchor') box.append(node('p', 'place-meta', 'Метка показывает ориентир на территории.'));
  }
  box.append(links);
  if (!popup && located(place) && (area || mobile.matches)) {
    const show = node('button', '', area ? 'Показать территорию целиком' : 'Показать на карте');
    show.type = 'button';
    show.onclick = () => {
      setView('map');
      if (area) fitArea(area);
    };
    box.append(show);
  }
  return box;
}

function renderSelection() {
  const selection = el('area-selection');
  selection.hidden = !(mobile.matches && areas.has(selected));
  if (!selection.hidden) selection.querySelector('strong').textContent = selected.name;
  for (const [place, row] of rows) {
    const active = selected === place;
    row.classList.toggle('active', active);
    row.querySelector('button').setAttribute('aria-expanded', String(active));
    const old = row.querySelector('.detail');
    if (active && !old) row.append(detail(place, false));
    if (!active && old) old.remove();
  }
}

function renderList() {
  const list = el('results');
  rows.clear();
  list.replaceChildren();
  el('count').textContent = String(matches.length);
  if (!matches.length) {
    renderSelection();
    const empty = node('div', 'empty');
    empty.append(node('p', '', 'По этим условиям мест нет.'));
    const clear = node('button', '', 'Сбросить фильтры');
    clear.onclick = resetFilters;
    empty.append(clear);
    list.append(empty);
    return;
  }
  for (const place of matches) {
    const row = node('article', 'place');
    const button = node('button', 'place-select');
    button.type = 'button';
    button.setAttribute('aria-label', place.name + ', ' + metadata(place));
    const text = node('span');
    text.append(node('span', 'place-name', place.name), node('span', 'place-meta', metadata(place)));
    button.append(glyph(place.category), text);
    button.onclick = () => {
      if (selected === place) {
        selected = null;
        map.closePopup();
        renderSelection();
        renderPins();
      } else {
        openPlace(place);
      }
    };
    const source = node('div', 'place-links');
    if (el('year').value) {
      source.append(link('Wren Japan · ' + displayDate(newestDate(place)), 'https://t.me/wrenjapan/' + newest(place)));
    } else source.append(sourceLink(place));
    if (!el('year').value && newest(place) !== place.post) {
      source.append(' · ', link('Упоминание ' + displayDate(newestDate(place)), 'https://t.me/wrenjapan/' + newest(place)));
    }
    if (el('sort').value === 'repeats' && place.postCount) {
      source.append(' · ' + place.postCount + ' ' + words(place.postCount, 'публикация', 'публикации', 'публикаций'));
    }
    if (el('sort').value === 'mentions') {
      const count = visibleHistory.get(place).length;
      source.append(' · ' + count + ' ' + words(count, 'упоминание', 'упоминания', 'упоминаний'));
    }
    row.append(button, source);
    rows.set(place, row);
    list.append(row);
  }
  renderSelection();
}

function fitArea(area) {
  map.fitBounds(area.bounds, { paddingTopLeft: [28, 44], paddingBottomRight: [28, mobile.matches ? 100 : 28], maxZoom: 17, animate: false });
}

function scrollToPlace(place) {
  const row = rows.get(place);
  const list = el('results');
  if (row) list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top;
}

function openPlace(place, fromMap = false) {
  selected = place;
  map.closePopup();
  renderSelection();
  if (fromMap && !mobile.matches) scrollToPlace(place);
  if (!located(place)) {
    renderPins();
    return;
  }
  if (!mapVisible()) {
    pendingFocus = true;
    return;
  }
  const area = areas.get(place);
  if (!fromMap) {
    const targetZoom = area ? Math.min(16, map.getBoundsZoom(area.bounds, false, [80, 80])) : 15;
    const zoom = Math.max(map.getZoom(), targetZoom);
    const center = area && zoom === targetZoom ? area.bounds.getCenter() : coordinates(place);
    if (zoom !== map.getZoom() || !map.getBounds().pad(-.15).contains(center)) {
      map.setView(center, zoom, { animate: false });
    }
  }
  renderPins();
  if (area) return;
  L.popup({ maxWidth: Math.min(290, map.getSize().x - 85), maxHeight: Math.max(150, map.getSize().y - 115), offset: [0, -12], autoPanPadding: [14, 14] })
    .setLatLng(coordinates(place)).setContent(detail(place, true)).openOn(map);
}

function mapVisible() {
  return !mobile.matches || el('workspace').dataset.view === 'map';
}

function fitMatches() {
  if (!mapVisible()) return;
  map.closePopup();
  const mapped = matches.filter(located);
  if (mapped.length) {
    const pad = Math.min(42, map.getSize().x * .08);
    const bounds = L.latLngBounds([]);
    for (const place of mapped) bounds.extend(areas.get(place)?.bounds || coordinates(place));
    map.fitBounds(bounds, { padding: [pad, pad], maxZoom: 15, animate: false });
  }
}

function applyFilters() {
  const query = normalize(el('search').value);
  const city = el('city').value;
  const position = el('position').value;
  const year = el('year').value;
  visibleHistory.clear();
  for (const place of places) {
    const history = publications(place);
    const visible = year ? history.filter(([, date]) => date.startsWith(year)) : history;
    if (visible.length) visibleHistory.set(place, visible);
  }
  matches = places.filter(place => activeCategories.has(place.category)
    && visibleHistory.has(place)
    && (!city || place.city === city)
    && (!position || located(place) === (position === 'mapped'))
    && (!query || normalize([place.name, place.city, place.note, categories[place.category].label].join(' ')).includes(query)));
  selected = null;
  const mappedCount = matches.filter(located).length;
  el('coverage').textContent = mappedCount + ' на карте · ' + (matches.length - mappedCount) + ' без координат';
  map.closePopup();
  sortList();
  el('results').scrollTop = 0;
  fitMatches();
  pendingFocus = !mapVisible();
  renderPins();
  mapStatus();
}

function sortList() {
  const sort = el('sort').value;
  matches.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name, 'ru');
    if (sort === 'note') return (b.earlierDate || b.date).localeCompare(a.earlierDate || a.date);
    const recent = newestDate(b).localeCompare(newestDate(a)) || newest(b) - newest(a);
    if (sort === 'mentions') return visibleHistory.get(b).length - visibleHistory.get(a).length || recent;
    return sort === 'repeats' ? (b.postCount || 1) - (a.postCount || 1) || recent : recent;
  });
  renderList();
}

function resetFilters() {
  for (const id of categoryIds) activeCategories.add(id);
  syncCategories();
  el('search').value = el('city').value = el('position').value = el('year').value = '';
  updateYear();
}

function updateYear() {
  const url = new URL(location.href);
  if (el('year').value) url.searchParams.set('year', el('year').value);
  else url.searchParams.delete('year');
  history.replaceState(null, '', url);
  applyFilters();
}

function syncCategories() {
  for (const input of el('categories').querySelectorAll('input')) {
    const all = input.value === 'all';
    input.checked = all ? activeCategories.size === categoryIds.length : activeCategories.has(input.value);
    input.indeterminate = all && activeCategories.size > 0 && activeCategories.size < categoryIds.length;
  }
}

function controls() {
  for (const id of ['all', ...categoryIds]) {
    const label = node('label', 'chip');
    const input = node('input');
    input.type = 'checkbox';
    input.value = id;
    label.style.setProperty('--category', categories[id]?.color || 'var(--lime)');
    label.innerHTML = icon(id);
    label.prepend(input);
    label.append(id === 'all' ? 'Все места' : categories[id].label);
    input.onchange = () => {
      for (const key of id === 'all' ? categoryIds : [id]) {
        if (input.checked) activeCategories.add(key);
        else activeCategories.delete(key);
      }
      syncCategories();
      applyFilters();
    };
    el('categories').append(label);
  }
  syncCategories();
  const cities = [...new Set(places.map(p => p.city))].sort((a, b) => a.localeCompare(b, 'ru'));
  for (const city of cities) el('city').add(new Option(city, city));
  const years = new Set(places.flatMap(place => publications(place).map(([, date]) => date.slice(0, 4))));
  for (const year of [...years].sort().reverse()) el('year').add(new Option('Посты за ' + year, year));
  const requestedYear = new URL(location.href).searchParams.get('year');
  if (years.has(requestedYear)) el('year').value = requestedYear;
  el('year').addEventListener('change', updateYear);
  el('search').addEventListener('input', applyFilters);
  el('city').addEventListener('change', applyFilters);
  el('position').addEventListener('change', applyFilters);
  el('sort').addEventListener('change', sortList);
  el('area-selection').querySelector('button').onclick = () => { setView('list'); scrollToPlace(selected); };
  el('area-fit').onclick = () => fitArea(areas.get(selected));
  el('fit').onclick = () => { selected = null; renderSelection(); fitMatches(); renderPins(); };
  for (const b of document.querySelectorAll('button[data-view]')) b.onclick = () => setView(b.dataset.view);
  mobile.addEventListener('change', () => { renderList(); resizeMap(); });
}

function resizeMap() {
  if (!mapVisible()) return;
  map.invalidateSize({pan: false});
  if (pendingFocus) {
    if (selected) openPlace(selected);
    else fitMatches();
    pendingFocus = false;
  }
  renderPins();
}

function setView(view) {
  el('workspace').dataset.view = view;
  for (const b of document.querySelectorAll('button[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === view));
  resizeMap();
}

function groupClick(items, position) {
  const bounds = L.latLngBounds(items.map(coordinates));
  if (map.getZoom() < 18 && !bounds.getNorthEast().equals(bounds.getSouthWest())) {
    const zoom = Math.min(18, map.getZoom() + 2, Math.max(map.getZoom() + 1, map.getBoundsZoom(bounds, false, [80,80])));
    map.setView(bounds.getCenter(), zoom);
  } else {
    const box = node('div');
    for (const place of items) {
      const b = node('button', '', place.name);
      b.onclick = () => openPlace(place, true);
      box.append(b);
    }
    L.popup().setLatLng(position).setContent(box).openOn(map);
  }
}

function renderPins() {
  if (!pins || !mapVisible()) return;
  pins.clearLayers();
  const groups = [];
  for (const place of matches) {
    if (!located(place)) continue;
    const area = areas.get(place);
    if (area) {
      const span = map.project(area.bounds.getNorthEast()).subtract(map.project(area.bounds.getSouthWest()));
      if (Math.max(Math.abs(span.x), Math.abs(span.y)) >= 22) {
        const active = selected === place;
        area.layer.setStyle({
          color: active ? '#164d3c' : '#426b5c', weight: active ? 3 : 2,
          fillColor: active ? '#9ed863' : categories[place.category].color,
          fillOpacity: active ? .32 : .2, dashArray: area.osm ? null : '6 4'
        }).addTo(pins);
        continue;
      }
    }
    const point = map.latLngToLayerPoint(coordinates(place));
    const near = groups.find(g => g.anchor.distanceTo(point) < 38);
    if (near) near.items.push(place);
    else groups.push({ anchor: point, items: [place] });
  }
  for (const {items} of groups) {
    const place = items[0];
    const isGroup = items.length > 1;
    const position = isGroup ? L.latLngBounds(items.map(coordinates)).getCenter() : coordinates(place);
    const title = isGroup ? items.length + ' ' + words(items.length, 'место', 'места', 'мест') : place.name;
    const size = isGroup ? 32 + Math.min(items.length, 13) * .55 : 26;
    const disc = node('span', 'marker-disc');
    if (isGroup) disc.textContent = items.length;
    else {
      disc.style.setProperty('--category', categories[place.category].color);
      disc.innerHTML = icon(place.category);
    }
    const marker = L.marker(position, {
      title, alt: title, keyboard: true, autoPanOnFocus: false,
      icon: L.divIcon({ className: 'map-marker' + (isGroup ? ' group' : '') + (items.includes(selected) ? ' selected' : ''),
        html: disc, iconSize: [size, size], iconAnchor: [size/2, size/2] })
    }).addTo(pins);
    marker.getElement().setAttribute('aria-label', title);
    const cities = [...new Set(items.map(p => p.city))];
    const tip = isGroup ? cities.slice(0, 3).join(', ') + (cities.length > 3 ? '…' : '') : place.name;
    marker.bindTooltip(node('span', '', tip), {direction: 'top', offset: [0,-size/2], className: 'map-tooltip'});
    marker.on('click', () => isGroup ? groupClick(items, position) : openPlace(place, true));
  }
}

function initAreas(features) {
  const byCityAndName = new Map(features.map(f => [JSON.stringify([f.properties.city, f.properties.name]), f]));
  for (const place of places.filter(p => p.precision === 'area')) {
    const feature = byCityAndName.get(JSON.stringify([place.city, place.name]));
    const layer = L.geoJSON(feature, {bubblingMouseEvents: false});
    layer.bindTooltip(node('span', '', place.name), {sticky: true, className: 'map-tooltip'});
    layer.on('click', () => openPlace(place, true));
    areas.set(place, {layer, bounds: layer.getBounds(), osm: feature.properties.osm});
  }
}

function mapStatus() {
  const status = el('map-status');
  if (!matches.length) {
    status.replaceChildren(document.createTextNode('Мест не найдено. '));
    const button = node('button', '', 'Сбросить фильтры');
    button.onclick = resetFilters;
    status.append(button);
  } else if (!matches.some(located)) {
    status.textContent = 'Для этих мест координаты ещё уточняются.';
    if (mobile.matches) {
      const list = node('button', '', 'Открыть список');
      list.onclick = () => setView('list');
      status.append(' ', list);
    }
  } else if (failedLayers.size && map.hasLayer(tiles)) {
    status.textContent = 'Детальная карта загрузилась не полностью. Ссылки на места доступны в карточках.';
  } else {
    status.hidden = true;
    return;
  }
  status.hidden = false;
}

function initMap(coast) {
  map = L.map('map', {
    minZoom: 4, maxZoom: 18, zoomSnap: .25, zoomDelta: 1, zoomControl: false,
    maxBounds: [[19, 116], [50, 151]], maxBoundsViscosity: .85
  }).setView([36, 137], 5);
  L.control.zoom({position: 'bottomright', zoomInTitle: 'Приблизить', zoomOutTitle: 'Отдалить'}).addTo(map);
  L.control.scale({position: 'bottomleft', imperial: false}).addTo(map);
  map.attributionControl.setPrefix(false);
  map.createPane('overview').style.zIndex = '180';
  const overview = L.layerGroup().addTo(map);
  const terrain = {pane: 'overview', interactive: false};
  for (let lng = 105; lng <= 165; lng += 5) L.polyline([[13,lng],[57,lng]], {...terrain, color:'#779e9c', weight:1, opacity:.4, dashArray:'2 5'}).addTo(overview);
  for (let lat = 15; lat <= 55; lat += 5) L.polyline([[lat,108],[lat,165]], {...terrain, color:'#779e9c', weight:1, opacity:.4, dashArray:'2 5'}).addTo(overview);
  L.geoJSON(coast, { ...terrain, style: f => f.properties.boundary
    ? { color:'#9aa886', weight:.8, opacity:.84 }
    : { color: f.properties.japan ? '#829479' : '#9da991', weight:1, fillColor: f.properties.japan ? '#dce0be' : '#c6d0b6', fillOpacity:1 }
  }).addTo(overview);
  const geoLabels = L.layerGroup().addTo(map);
  for (const [text, lat, lng, sea] of [
    ['Хоккайдо',43.85,142.25], ['Хонсю',38.9,140.55], ['Сикоку',33.65,133.45], ['Кюсю',32.55,130.75],
    ['Тихий океан',32.85,143.5,true], ['Японское море',38.7,135.2,true], ['Восточно-Китайское море',27.7,124.4,true],
    ['Корея',36.4,127.6], ['Китай',34.8,117.7]
  ]) {
    L.marker([lat,lng], { interactive:false, keyboard:false, pane:'shadowPane', icon:L.divIcon({
      className:'map-label' + (sea ? ' sea' : ''), html:text, iconSize:[152,18], iconAnchor:[76,9]
    }) }).addTo(geoLabels);
  }
  // Four anchors keep the national view readable alongside the numbered groups.
  for (const [name, lat, lon, west] of [
    ['Токио',35.68,139.76,false], ['Осака',34.69,135.50,true],
    ['Саппоро',43.06,141.35,true], ['Наха',26.21,127.68,false]
  ]) {
    L.marker([lat,lon], { interactive:false, keyboard:false, pane:'shadowPane', icon:L.divIcon({
      className:'city-label' + (west ? ' west' : ''), html:name, iconSize:[75,18], iconAnchor:west ? [94,5] : [-19,5]
    }) }).addTo(geoLabels);
  }
  map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com/">Natural Earth</a>');
  map.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>');
  const japanese = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, noWrap: true});
  const gsiBase = L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale2/{z}/{x}/{y}.png', {
    maxNativeZoom: 17, maxZoom: 18, noWrap: true,
    attribution: '<a href="https://www.gsi.go.jp/kokusaikoryu/kokusaikoryu-e31032.html">GSI Japan</a>'
  });
  const gsiLabels = createEnglishLabels(map);
  const english = L.layerGroup([gsiBase, gsiLabels]);
  tiles = japanese;
  for (const layer of [japanese, gsiBase, gsiLabels]) {
    layer.on('loading remove', () => { failedLayers.delete(layer); mapStatus(); });
    layer.on('tileerror', () => { failedLayers.add(layer); mapStatus(); });
  }
  el('street-language').addEventListener('change', event => {
    map.removeLayer(tiles);
    tiles = event.target.value === 'en' ? english : japanese;
    updateLayers();
  });
  function updateLayers() {
    if (map.getZoom() >= 8) { map.removeLayer(geoLabels); tiles.addTo(map); }
    else { map.removeLayer(tiles); geoLabels.addTo(map); }
    mapStatus();
  }
  pins = L.layerGroup().addTo(map);
  map.on('zoomend', () => { updateLayers(); renderPins(); });
  updateLayers();
}

async function loadJSON(file) {
  const versions = {'places.json': 6, 'areas.geojson': 4, 'coast.json': 1};
  const response = await fetch('./data/' + file + '?v=' + versions[file]);
  if (!response.ok) throw new Error('HTTP ' + response.status + ' — ' + file);
  return response.json();
}

async function start() {
  const [data, coast, outlines] = await Promise.all([loadJSON('places.json'), loadJSON('coast.json'), loadJSON('areas.geojson')]);
  places = data.sort((a, b) => b.date.localeCompare(a.date) || b.post - a.post);
  initMap(coast);
  initAreas(outlines.features);
  controls();
  applyFilters();
  el('status').hidden = true;
}

start().catch(error => {
  console.error(error);
  el('status').textContent = 'Не удалось открыть карту. Обновите страницу или перейдите в канал Wren Japan.';
});
