import {CLUSTER, PIN, layoutPins} from './pins.js?v=1';

const categories = {
  restaurant: ['Рестораны', '#ffa17f'],
  cafe: ['Кафе и кофе', '#f9c48a'],
  brunch: ['Завтраки', '#ffe17e'],
  bakery: ['Выпечка и десерты', '#f6aed0'],
  street: ['Стритфуд', '#abdc90'],
  bar: ['Бары', '#c5b4ff'],
  market: ['Рынки', '#80d7cf'],
  shop: ['Магазины', '#98caff']
};
const districts = [
  '', 'Várkerület', 'II. kerület', 'Óbuda-Békásmegyer', 'Újpest',
  'Belváros-Lipótváros', 'Terézváros', 'Erzsébetváros', 'Józsefváros', 'Ferencváros',
  'Kőbánya', 'Újbuda', 'Hegyvidék', 'XIII. kerület', 'Zugló', 'Rákospalota',
  'XVI. kerület', 'Rákosmente', 'Pestszentlőrinc-Pestszentimre', 'Kispest',
  'Pesterzsébet', 'Csepel', 'Budafok-Tétény', 'Soroksár'
];
const roman = '– I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII XXIII'.split(' ');
const kinds = {
  review: 'Отзыв', mention: 'Упоминание', poll: 'Выбор читателей', critical: 'Критика',
  news: 'Новость', chain: 'О сети', invited: 'По приглашению'
};
const $ = id => document.getElementById(id);
const small = matchMedia('(max-width: 760px)');
const filters = ['district', 'cuisine', 'price', 'year'];
const params = new URLSearchParams(location.search);
const active = new Set((params.get('type') || '').split(',').filter(id => Object.hasOwn(categories, id)));
const formatDay = new Intl.DateTimeFormat('ru', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});
const day = value => formatDay.format(new Date(value));
const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
const coords = p => [p.lat, p.lon];
const distance = m => m < 1000 ? Math.round(m / 10) * 10 + ' м' : (m / 1000).toLocaleString('ru', {maximumFractionDigits: 1}) + ' км';
const plural = (n, one, few, many) => n + ' ' + (n % 100 >= 11 && n % 100 <= 14 ? many :
  n % 10 === 1 ? one : n % 10 >= 2 && n % 10 <= 4 ? few : many);
const count = n => plural(n, 'место', 'места', 'мест');
const posts = n => plural(n, 'пост', 'поста', 'постов');
let places, filtered, visible, selected, map, pins, position, positionMarker;
let inBounds = params.get('bounds') === '1';
let returnY = 0;
let lastSort = 'recent';
let locationRequest = 0;
let privateView = false;

function node(tag, className, value) {
  const part = document.createElement(tag);
  if (className) part.className = className;
  if (value !== undefined) part.textContent = value;
  return part;
}

function link(label, url) {
  const a = node('a', '', label + ' ↗');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

function inform(value) {
  $('message').textContent = value;
  $('message').hidden = !value;
}

function updateURL() {
  const url = new URL(location.href);
  url.search = '';
  for (const id of ['q', ...filters]) if ($(id).value) url.searchParams.set(id, $(id).value);
  if (active.size) url.searchParams.set('type', [...active].join(','));
  const sort = $('sort').value;
  if (!['recent', 'distance'].includes(sort)) url.searchParams.set('sort', sort);
  if (inBounds) {
    url.searchParams.set('bounds', '1');
    // The map may still be centered on the user after distance sorting is turned off.
    if (!privateView && map && $('map').clientWidth) {
      const center = map.getCenter();
      url.searchParams.set('view', [center.lat.toFixed(5), center.lng.toFixed(5), map.getZoom()].join(','));
    }
  }
  if (selected) url.searchParams.set('place', selected.id);
  history.replaceState(null, '', url);
}

function meta(p) {
  const bar = node('span', 'row-meta');
  const [label, tint] = categories[p.category];
  bar.style.setProperty('--tint', tint);
  bar.innerHTML = icon(p.category);
  bar.append(label + ' · ' + roman[p.district]);
  if (position) bar.append(node('small', '', distance(p.meters)));
  else bar.append(node('small', '', day(p.history[0].date)));
  return bar;
}

function facts(p) {
  const row = node('span', 'facts');
  if (p.seasonal) row.append(node('span', 'warning', 'Сезонное место'));
  if (p.price) row.append(node('span', '', 'Бюджетно по отзыву'));
  if (p.cuisines) row.append(node('span', '', p.cuisines.map(s => /ая$/.test(s) ? s + ' кухня' : s).join(' · ')));
  if (p.history.length > 1) row.append(node('span', '', posts(p.history.length)));
  if (p.publications[0].kind === 'poll') row.append(node('span', '', 'Выбор читателей'));
  if (p.publications[0].kind === 'chain') row.append(node('span', '', 'Совет о сети'));
  return row;
}

function showList() {
  const sort = $('sort').value;
  const recent = (a, b) => b.history[0].date.localeCompare(a.history[0].date) || b.history[0].id - a.history[0].id;
  const order = {
    name: (a, b) => a.name.localeCompare(b.name, 'hu'),
    distance: (a, b) => a.meters - b.meters,
    mentions: (a, b) => b.history.length - a.history.length,
    reviews: (a, b) => b.reviewCount - a.reviewCount,
    reprints: (a, b) => b.repeatCount - a.repeatCount,
    recent
  };
  visible = inBounds ? filtered.filter(p => map.getBounds().contains(coords(p))) : [...filtered];
  visible.sort((a, b) => order[sort](a, b) || recent(a, b));
  $('count').textContent = count(visible.length);
  $('status').textContent = (inBounds ? 'В границах карты ' : 'Найдено ') + visible.length + ' из ' + places.length
    + (position ? ' · Расстояние по прямой' : '');
  document.querySelector('[data-view="list"]').textContent = 'Список · ' + visible.length;
  const fragment = document.createDocumentFragment();
  for (const p of visible) {
    const row = node('button', 'result');
    row.id = 'place-' + p.id;
    row.append(meta(p), node('strong', '', p.name), node('span', 'excerpt', p.note));
    const extra = facts(p);
    if (extra.childElementCount) row.append(extra);
    row.onclick = () => openPlace(p, false);
    fragment.append(row);
  }
  if (!visible.length) {
    const empty = node('div', 'empty', filtered.length ? 'В этой части карты мест нет.' : 'По этим условиям мест нет.');
    const reset = node('button', '', filtered.length ? 'Показать на карте' : 'Сбросить фильтры');
    reset.onclick = filtered.length ? fitAll : resetFilters;
    empty.append(reset);
    fragment.append(empty);
  }
  $('results').replaceChildren(fragment);
}

function details(p) {
  const back = node('button', '', '← К списку');
  back.onclick = () => closePlace(true);
  const close = node('button', '', 'Закрыть ×');
  close.onclick = () => closePlace(false);
  const top = node('div', 'detail-top');
  top.append(back, close);
  const box = node('div', 'detail-body');
  box.append(meta(p), node('h2', '', p.name), node('p', 'address', p.address), facts(p));
  const actions = node('div', 'actions');
  const target = encodeURIComponent(coords(p).join(','));
  const placeId = p.googlePlaceId ? '&query_place_id=' + encodeURIComponent(p.googlePlaceId) : '';
  actions.append(link('Пешком', 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=' + target),
    link('Google Maps', p.cid ? 'https://www.google.com/maps?cid=' + p.cid :
      'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.name + ', ' + p.address) + placeId));
  if (small.matches && $('workspace').dataset.view === 'list' && map) {
    const locatePlace = node('button', '', 'На карте');
    locatePlace.onclick = () => { switchView('map'); openPlace(p, false); };
    actions.append(locatePlace);
  }
  box.append(actions);
  const title = p.publications.every(post => post.kind === 'poll') ? 'Выбор читателей канала' :
    p.publications.some(post => post.kind === 'chain') ? 'Рекомендация сети' : 'По материалам канала';
  box.append(node('h3', '', title), node('p', 'copy', p.note));
  const verification = node('div', 'check');
  verification.append(node('h3', '', 'Проверка · ' + day(p.checkedAt)), node('p', '', p.check));
  const sources = node('div', 'sources');
  if (p.website) sources.append(link('Страница места', p.website));
  if (p.source !== p.website) sources.append(link('Источник проверки', p.source));
  sources.append(link(p.precision === 'building' ? 'Координаты здания' : 'Координаты', p.geo));
  verification.append(sources);
  box.append(verification, node('h3', '', 'В канале · ' + posts(p.publications.length)));
  if (p.publications.length > 1) {
    box.append(node('p', 'totals', plural(p.reviews, 'отзыв', 'отзыва', 'отзывов') + ' · ' +
      plural(p.reprints, 'переиздание', 'переиздания', 'переизданий')));
  }
  const historyList = node('div', 'history');
  for (const post of p.publications) {
    const ref = link(day(post.date), 'https://t.me/foodbudapest/' + post.id);
    ref.prepend(node('span', '', post.reprintOf ? 'Переиздание' : kinds[post.kind]));
    historyList.append(ref);
  }
  box.append(historyList);
  $('details').replaceChildren(top, box);
  $('details').hidden = false;
  $('panel').inert = true;
  $('details').scrollTop = 0;
}

function openPlace(p, fromMap) {
  if (!selected) returnY = window.scrollY;
  selected = p;
  details(p);
  rescale();
  if (map && $('map').clientWidth) {
    map.closePopup();
    map.setView(coords(p), fromMap ? map.getZoom() : detailZoom(p), {animate: false});
    renderPins();
  }
  if (small.matches) $('workspace').scrollIntoView({block: 'start'});
  $('details').querySelector('button').focus({preventScroll: true});
  updateURL();
}

function clearPlace() {
  selected = null;
  $('details').hidden = true;
  $('panel').inert = false;
}

function closePlace(list) {
  const id = selected?.id;
  clearPlace();
  if (list) switchView('list');
  rescale();
  renderPins();
  updateURL();
  const result = $('place-' + id);
  if (small.matches && $('workspace').dataset.view === 'map') $('map').focus({preventScroll: true});
  else if (result) {
    if (small.matches) window.scrollTo(0, returnY);
    result.focus({preventScroll: true});
    result.scrollIntoView({block: 'nearest'});
  }
}

function apply(fit = true) {
  clearPlace();
  rescale();
  const query = normalize($('q').value).split(' ');
  const year = $('year').value;
  for (const p of places) {
    p.history = p.publications.filter(post => post.date.startsWith(year));
    p.reviewCount = p.history.filter(post => !post.reprintOf && ['review', 'invited'].includes(post.kind)).length;
    p.repeatCount = p.history.filter(post => post.reprintOf).length;
  }
  filtered = places.filter(p => p.history.length && (!active.size || active.has(p.category))
    && (!$('district').value || p.district === Number($('district').value))
    && (!$('cuisine').value || p.cuisines?.includes($('cuisine').value))
    && (!$('price').value || $('price').value === p.price)
    && query.every(token => p.search.includes(token)));
  for (const button of $('categories').children) {
    button.setAttribute('aria-pressed', button.value ? active.has(button.value) : !active.size);
  }
  for (const id of filters) $(id).classList.toggle('active', !!$(id).value);
  $('filters').querySelector('span').textContent = filters.filter(id => $(id).value).length || '';
  $('bounds').setAttribute('aria-pressed', inBounds);
  if (map) map.closePopup();
  if (fit && !inBounds && filtered.length && map) fitPlaces(filtered);
  showList();
  $('results').scrollTop = 0;
  renderPins();
  updateURL();
}

function resetFilters() {
  for (const id of ['q', ...filters]) $(id).value = '';
  $('sort').value = lastSort = 'recent';
  active.clear();
  inBounds = false;
  inform('');
  clearLocation();
  apply();
}

function clearLocation() {
  locationRequest++;
  $('near').disabled = !map;
  positionMarker?.remove();
  position = positionMarker = null;
  $('near').setAttribute('aria-pressed', false);
}

function locate() {
  const near = $('near');
  if (near.disabled) return;
  if (position) {
    clearLocation();
    $('sort').value = lastSort = 'recent';
    apply(false);
    return;
  }
  $('sort').value = lastSort;
  if (!navigator.geolocation) return inform('Геолокация недоступна. Можно выбрать район или границы карты.');
  near.disabled = true;
  const request = ++locationRequest;
  inform('Определяем местоположение…');
  navigator.geolocation.getCurrentPosition(({coords: here}) => {
    if (request !== locationRequest) return;
    near.disabled = false;
    inform('');
    privateView = true;
    position = L.latLng(here.latitude, here.longitude);
    for (const p of places) p.meters = position.distanceTo(coords(p));
    if (map && position.distanceTo([47.498, 19.052]) < 30000) {
      positionMarker = L.circleMarker(position, {radius: 8, color: 'white', weight: 3, fillColor: '#236aff', fillOpacity: 1})
        .addTo(map).bindTooltip('Вы здесь');
      map.setView(position, 15, {animate: false});
    } else inform('Вы за пределами Будапешта. Показаны расстояния по прямой.');
    inBounds = false;
    $('sort').value = lastSort = 'distance';
    near.setAttribute('aria-pressed', true);
    apply(false);
  }, error => {
    if (request !== locationRequest) return;
    near.disabled = false;
    inform(error.code === 1 ? 'Нет разрешения на геолокацию. Можно выбрать район или границы карты.' :
      'Не удалось определить местоположение. Попробуйте ещё раз или выберите район.');
  }, {timeout: 12000, maximumAge: 60000});
}

function pinGroups(center, zoom = map.getZoom()) {
  const size = map.getSize();
  const origin = center && map.project(center, zoom).subtract(size.divideBy(2)).round();
  const bounds = center ? null : map.getBounds();
  const points = filtered.filter(p => !bounds || bounds.contains(coords(p))).map(place => {
    const {x, y} = origin ? map.project(coords(place), zoom).round().subtract(origin) :
      map.latLngToContainerPoint(coords(place));
    return {place, x, y};
  });
  return layoutPins(origin ? points.filter(p => p.x >= 0 && p.y >= 0 && p.x <= size.x && p.y <= size.y) : points, zoom, size);
}

function detailZoom(place) {
  // Find the first clear view before asking Leaflet to fetch tiles.
  let zoom = Math.max(16, map.getZoom());
  while (zoom < map.getMaxZoom() && !pinGroups(coords(place), zoom)
    .some(g => g.items.length === 1 && g.items[0].place === place)) zoom++;
  return zoom;
}

function renderPins() {
  if (!pins || !filtered || !$('map').clientWidth) return;
  pins.clearLayers();
  for (const {items: members, x, y} of pinGroups()) {
    const items = members.map(m => m.place);
    const p = items[0];
    const group = items.length > 1;
    const active = items.includes(selected);
    const label = group ? (active ? selected.name + ' · ' : '') + count(items.length) +
      (map.getZoom() < map.getMaxZoom() ? ' · приблизить' : ' · открыть список') : p.name;
    const size = group ? CLUSTER : PIN;
    const offset = group ? L.point(0, 0) : L.point(x, y).subtract(members[0]).round();
    const html = group ? '<span class="cluster' + (active ? ' active' : '') + '">' + items.length + '</span>' :
      '<span class="pin' + (active ? ' active' : '') + '" style="--tint:' + categories[p.category][1] + '">' + icon(p.category) + '</span>';
    const marker = L.marker(group ? map.containerPointToLatLng([x, y]) : coords(p), {
      icon: L.divIcon({className: 'food-marker', iconSize: [size, size], html,
        iconAnchor: L.point(size / 2, size / 2).subtract(offset), tooltipAnchor: offset}),
      keyboard: true, zIndexOffset: active ? 1000 : 0
    }).addTo(pins);
    marker.getElement().setAttribute('aria-label', label);
    if (!group) marker.bindTooltip(node('span', '', p.name), {className: 'food-tip', direction: 'top', offset: [0, -16]});
    marker.on('click', () => {
      if (!group) return openPlace(p, true);
      if (map.getZoom() < map.getMaxZoom()) {
        const bounds = L.latLngBounds(items.map(coords));
        map.setView(bounds.getCenter(), Math.max(map.getZoom() + 1, map.getBoundsZoom(bounds, false, [70, 70])));
      } else {
        const choices = node('div', 'choices');
        for (const item of items) {
          const b = node('button', '', item.name);
          b.onclick = () => openPlace(item, true);
          choices.append(b);
        }
        L.popup().setLatLng(marker.getLatLng()).setContent(choices).openOn(map);
      }
    });
  }
}

function fitPlaces(rows) {
  if (!$('map').clientWidth) return;
  map.fitBounds(rows.map(coords), {paddingTopLeft: [36, 65], paddingBottomRight: [36, 34], maxZoom: 16, animate: false});
}

function fitAll() {
  inBounds = false;
  switchView('map');
  apply();
}

function rescale() {
  if (map && $('map').clientWidth) map.invalidateSize({pan: false, animate: false});
}

function switchView(view) {
  $('workspace').dataset.view = view;
  for (const b of document.querySelectorAll('.switch button')) {
    b.setAttribute('aria-pressed', b.dataset.view === view);
  }
  rescale();
  if (view === 'map' && map && filtered?.length && !inBounds && !position && !selected && filtered.length < places.length) fitPlaces(filtered);
  renderPins();
}

function scrollPageWithShift(event) {
  if (!event.shiftKey || event.ctrlKey || event.metaKey) return;
  // Intercept before Leaflet. Browsers may remap Shift + wheel to the horizontal axis.
  event.stopPropagation();
  event.preventDefault();
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? window.innerHeight :
    event.deltaMode === WheelEvent.DOM_DELTA_LINE ? parseFloat(getComputedStyle(document.documentElement).lineHeight) : 1;
  window.scrollBy(0, (event.deltaY || event.deltaX) * unit);
}

function initMap() {
  if (!window.L) {
    inBounds = false;
    inform('Карта не загрузилась. Список и поиск доступны.');
    $('near').disabled = $('bounds').disabled = $('fit').disabled = true;
    $('sort').querySelector('[value=distance]').disabled = true;
    switchView('list');
    return;
  }
  map = L.map('map', {minZoom: 10, maxZoom: 19, zoomControl: false, scrollWheelZoom: true,
    maxBounds: [[47.20, 18.68], [47.78, 19.56]], maxBoundsViscosity: .8});
  const view = (params.get('view') || '').split(',').map(Number);
  if (inBounds && view.length === 3 && view.every(Number.isFinite) && view[0] > 47.2 && view[0] < 47.78 &&
      view[1] > 18.68 && view[1] < 19.56) map.setView(view.slice(0, 2), view[2]);
  else map.setView([47.498, 19.059], 13);
  L.control.zoom({position: 'topleft', zoomInTitle: 'Приблизить', zoomOutTitle: 'Отдалить'}).addTo(map);
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, noWrap: true, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  });
  tiles.on('tileerror', () => { $('tile-error').hidden = false; });
  tiles.on('tileload', () => { $('tile-error').hidden = true; });
  tiles.addTo(map);
  pins = L.layerGroup().addTo(map);
  map.on('moveend', () => {
    if (!filtered || !$('map').clientWidth) return;
    if (inBounds) {
      showList();
      updateURL();
    }
    renderPins();
  });
  map.on('click', () => { if (selected) closePlace(false); });
  $('canvas').addEventListener('wheel', scrollPageWithShift, {capture: true, passive: false});
  $('map').addEventListener('wheel', () => {
    $('wheel-help').hidden = false;
    setTimeout(() => { $('wheel-help').hidden = true; }, 4000);
  }, {capture: true, passive: true, once: true});
  $('bounds').onclick = () => { inBounds = !inBounds; apply(false); };
  $('fit').onclick = fitAll;
}

function controls() {
  const values = {
    district: [...new Set(places.map(p => p.district))].sort((a, b) => a - b)
      .map(n => [n, districts[n].endsWith('kerület') ? roman[n] + ' район' : roman[n] + ' · ' + districts[n]]),
    cuisine: [...new Set(places.flatMap(p => p.cuisines || []))].sort((a, b) => a.localeCompare(b, 'ru'))
      .map(s => [s, s[0].toUpperCase() + s.slice(1)]),
    price: [['budget', 'Бюджетно']],
    year: [...new Set(places.flatMap(p => p.publications.map(post => post.date.slice(0, 4))))]
      .sort().reverse().map(year => [year, year])
  };
  for (const [id, options] of Object.entries(values)) {
    for (const [key, label] of options) $(id).add(new Option(label, key));
    if (options.some(([key]) => String(key) === params.get(id))) $(id).value = params.get(id);
    $(id).onchange = () => apply();
  }
  $('filters').onclick = () => $('filters').setAttribute('aria-expanded', $('filters').getAttribute('aria-expanded') !== 'true');
  $('q').value = params.get('q') || '';
  $('q').oninput = () => apply();
  if (!places.some(p => p.reprints)) {
    const opt = $('sort').querySelector('[value=reprints]');
    opt.disabled = true;
    opt.textContent = 'Переизданий нет';
  }
  if ([...$('sort').options].some(o => !o.disabled && o.value !== 'distance' && o.value === params.get('sort'))) {
    $('sort').value = lastSort = params.get('sort');
  }
  $('sort').onchange = () => {
    if ($('sort').value === 'distance' && !position) return locate();
    lastSort = $('sort').value;
    showList();
    $('results').scrollTop = 0;
    updateURL();
  };
  for (const [id, [label, tint]] of Object.entries({all: ['Все', 'var(--lime)'], ...categories})) {
    const b = node('button');
    b.value = id === 'all' ? '' : id;
    b.innerHTML = icon(id);
    b.append(label);
    b.style.setProperty('--tint', tint);
    b.onclick = () => {
      if (!b.value) active.clear();
      else if (active.has(id)) active.delete(id);
      else active.add(id);
      apply();
    };
    $('categories').append(b);
  }
  $('near').onclick = locate;
  $('near').setAttribute('aria-label', 'Рядом со мной');
  $('reset').onclick = resetFilters;
  for (const b of document.querySelectorAll('.switch button')) b.onclick = () => {
    const current = selected;
    if (current && b.dataset.view === 'list') return closePlace(true);
    switchView(b.dataset.view);
    if (current && map) openPlace(current, false);
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && selected) closePlace(false); });
  function resizeControls() {
    $('q').placeholder = small.matches ? 'Найти место' : 'Место, блюдо или улица';
  }
  resizeControls();
  small.addEventListener('change', () => {
    resizeControls();
    rescale();
    if (selected && map) map.setView(coords(selected), map.getZoom(), {animate: false});
    renderPins();
  });
}

async function start() {
  const response = await fetch('./data/places.json?v=1');
  if (!response.ok) throw new Error('HTTP ' + response.status);
  places = await response.json();
  for (const p of places) {
    p.search = normalize([p.name, ...(p.aliases || []), p.address, districts[p.district], p.note,
      ...(p.cuisines || []), ...(p.tags || []), categories[p.category][0]].join(' '));
  }
  controls();
  initMap();
  apply(!!(active.size || filters.some(id => $(id).value) || $('q').value));
  const requested = filtered.find(p => p.id === params.get('place'));
  if (requested) openPlace(requested, false);
}

start().catch(error => {
  $('count').textContent = 'Ошибка загрузки';
  inform('Не удалось открыть каталог. Обновите страницу или попробуйте позже.');
  console.error(error);
});
