import {layoutPins, PIN, CLUSTER} from '../budapest-food/pins.js?v=1';
import {slopes} from './slopes.js?v=1';
import {alternatives,japanTime,matchesArea,matchesBooking,matchesMeal,service} from './dining.js?v=1';

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const mobile = matchMedia('(max-width: 800px)');
const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const yen = n => '¥'+n.toLocaleString('ru-RU');
const price = p => {
  if (p.price===null) return 'Цена не указана';
  const amount=yen(p.price);
  switch (p.estimate) {
    case 'tax': return amount+' + налог';
    case 'service': return amount+' + сервис';
    case 'budget': return 'Бюджет от '+amount+' / чел.';
    case 'range': return 'Блюда от '+amount;
    case 'old': case 'network': return '≈ '+amount;
    default: return amount;
  }
};
const orderPrice = p => ['budget','range'].includes(p.estimate) ? Infinity : p.price ?? Infinity;
const dateLabel = menu => menu.asOf.split('-').reverse().join('.');
const stats = p => `<span class="stats"><span class="price">${price(p)}</span>
  <span class="satiety" title="Оценка сытности по составу блюда">${[1,2,3].map(n=>`<i class="${p.full>=n?'on':''}"></i>`).join('')}
  ${['','Перекус','Умеренно','Сытно'][p.full]}</span></span>`;
const picture = (p,large=false) => `<span class="picture">${icon(p.kind)}
  <img src="${p.photo}" alt="${large?p.alt:''}" loading="${large?'eager':'lazy'}" decoding="async" referrerpolicy="no-referrer">
  ${large?'<small>'+p.alt+' ↗</small>':''}</span>`;
const plurals = new Intl.PluralRules('ru');
const count = n => n+' '+({one:'место',few:'места',many:'мест'}[plurals.select(n)] || 'мест');
const normalize = s => s.normalize('NFD').toLowerCase().replace(/\p{M}/gu,'').replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const fields = ['sector','price','time','booking','full','picks'];
const quick = ['now','ski'];
const mealNames = {breakfast:'Завтрак', lunch:'Обед', dinner:'Ужин'};
const ratingNumber = new Intl.NumberFormat('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1});

function ratingMeal({rating},time=state.get('time')) {
  if (!rating.byMeal) return null;
  return Object.hasOwn(rating.byMeal,time)?time:'dinner';
}
function score(p,meal=ratingMeal(p)) {
  return meal?p.rating.byMeal[meal]:p.rating.value;
}
function ratingLabel(p,meal=ratingMeal(p)) {
  const value=score(p,meal);
  if (value===null) return 'Нет оценки';
  return ratingNumber.format(value)+(meal?' за '+mealNames[meal].toLowerCase():'');
}
function star(p,meal=ratingMeal(p)) {
  const label=ratingLabel(p,meal);
  if (score(p,meal)===null) return `<span class="rating empty">${label}</span>`;
  return `<span class="rating" role="img" aria-label="Оценка ${label} из 5, ${p.rating.source}">★ ${label}</span>`;
}
function ratingRow(p) {
  const r=p.rating;
  const marks=r.byMeal?Object.keys(r.byMeal).map(meal=>star(p,meal)).join(' '):star(p);
  return `<div class="rating-row muted">${marks}
    ${r.url?`<a href="${r.url}" target="_blank" rel="noopener">${r.source} ↗</a>`:''}
    <time datetime="${r.asOf}">${dateLabel(r)}</time>
    ${r.note?`<small>${r.note}</small>`:''}</div>`;
}
const bookingNames = {
  walk:'Без брони', either:'Бронь или очередь', advised:'Лучше заранее',
  required:'Бронь обязательна', check:'Нужно уточнить'
};
const state = new URLSearchParams(location.search);
const presets = {
  all: [[42.843,140.644],[42.894,140.724]],
  hirafu: [[42.8566,140.6588],[42.8755,140.713]],
  town: [[42.8554,140.6975],[42.8648,140.714]]
};
let places, visible, selected, preset, map, draw, group, lastView;
let markerFor = new Map();
let scroll=0;
let clock=japanTime();
const distance=(a,b)=>L.latLng(a).distanceTo(b);
const current=p=>service(p,clock,state.get('time'),state.get('booking'));

function updateURL() {
  for (const [k,v] of [...state]) if (!v) state.delete(k);
  history.replaceState(null,'',location.pathname+(state.size?'?'+state:''));
}
function setView(key) {
  preset=key;
  const small=mobile.matches;
  const hill=small && key==='hirafu';
  // Focus the phone view on both gondolas. The full resort and village have their own views.
  map.fitBounds(hill ? [[42.856,140.669],[42.873,140.703]] : presets[key],{
    paddingTopLeft:[small?21:40,small?62:64],
    paddingBottomRight:[small?(hill?26:64):56,small?53:65],
    animate:false
  });
  setActiveView(key);
}
function setActiveView(key) {
  preset=key;
  for (const b of $$('.views button')) b.setAttribute('aria-pressed',String(b.value===key));
}
function pinsAt(zoom,center) {
  const size=map.getSize();
  const origin=map.project(center,zoom).subtract(size.divideBy(2)).round();
  const points=selected && !visible.includes(selected)?[...visible,selected]:visible;
  return layoutPins(points.map(place => {
    const {x,y}=map.project(place.point,zoom).subtract(origin);
    return {x,y,place};
  }), zoom, size);
}
function reveal(items) {
  if (map.getZoom()>=map.getMaxZoom() || items.every(i=>L.latLng(i.place.point).equals(items[0].place.point))) {
    const dialog=$('#cluster');
    $('#nearby').innerHTML=items.map(({place:p})=>venue(p)).join('');
    for (const btn of $$('#nearby .venue')) btn.onclick=()=>{
      dialog.close();
      openPlace(places.find(p=>p.id===btn.dataset.id),true);
    };
    dialog.showModal();
    dialog.scrollTop=0;
    return;
  }
  const center=L.latLngBounds(items.map(i => i.place.point)).getCenter();
  // Expand to individual places in one tap if they still fit the viewport together.
  let z=map.getZoom();
  const size=map.getSize();
  while (z<map.getMaxZoom()) {
    z=Math.min(map.getMaxZoom(),z+.5);
    const pins=pinsAt(z,center).filter(g=>items.some(i=>g.items.some(p=>p.place===i.place)));
    if (pins.length>1 && pins.some(p=>p.x<25 || p.x>size.x-60 || p.y<65 || p.y>size.y-65)) {
      z=Math.max(map.getZoom()+.5,z-.5);
      break;
    }
    if (pins.every(g=>g.items.length===1)) break;
  }
  setActiveView('');
  map.setView(center,z,{animate:false});
}
function redraw() {
  const pins=pinsAt(map.getZoom(),map.getCenter());
  draw(pins);
  const focused = document.activeElement?.dataset.place;
  const frame=map.getContainer().getBoundingClientRect();
  const controls=$$('.tools,.views,.credits,.legend').map(el=>el.getBoundingClientRect());
  group.clearLayers();
  markerFor.clear();
  for (const {x,y,items} of pins) {
    if (x<0 || y<0 || x>map.getSize().x || y>map.getSize().y) continue;
    // Keep keyboard focus off markers hidden behind a floating control.
    const covered=controls.some(r=>x+frame.left>r.left && x+frame.left<r.right &&
      y+frame.top>r.top && y+frame.top<r.bottom);
    const multi=items.length>1, size=multi ? CLUSTER : PIN;
    const active=items.some(i=>i.place===selected);
    const p=items[0].place;
    const title=items.map(i=>i.place.name).join(' · ');
    const marker=L.marker(map.containerPointToLatLng([x,y]), {
      icon:L.divIcon({className:'venue-marker',iconSize:[size,size],
        html:`<span class="mark ${multi?'multi':p.kind} ${active?'active':''}">${multi?items.length:icon(p.kind)}</span>`}),
      zIndexOffset:active?1000:0, riseOnHover:true, autoPanOnFocus:false,keyboard:!covered
    }).addTo(group);
    const el=marker.getElement();
    el.dataset.place=p.id;
    const description=multi?title:[p.name,ratingLabel(p),price(p)].join(' · ');
    el.setAttribute('aria-label',multi?'Выбрать место · '+count(items.length)+' — '+title:description);
    el.addEventListener('keydown',e=>{
      if (e.key===' ') { e.preventDefault(); marker.fire('click'); }
    });
    if (matchMedia('(hover:hover)').matches) marker.bindTooltip(multi?(items.length<=3?title:count(items.length)):
      p.name+' · '+star(p)+' · '+price(p),{direction:'top',offset:[0,-16]});
    for (const {place} of items) markerFor.set(place.id,el.firstElementChild);
    marker.on('click',()=>multi?reveal(items):openPlace(p,false));
    if (focused && items.some(i=>i.place.id===focused)) el.focus({preventScroll:true});
  }
  $('#plus').disabled=map.getZoom()>=map.getMaxZoom();
  $('#minus').disabled=map.getZoom()<=map.getMinZoom();
}
function focusPlace(p) {
  let z=Math.max(15,map.getZoom());
  while (z<map.getMaxZoom() && pinsAt(z,p.point).some(g=>g.items.length>1 && g.items.some(i=>i.place===p))) z+=.5;
  setActiveView('');
  map.setView(p.point,Math.min(map.getMaxZoom(),z),{animate:false});
}
function showMenu(p) {
  const {menu}=p;
  const q=normalize($('#query').value);
  $('#menu-title').textContent=p.name;
  $('#dishes').innerHTML=`<div class="muted">Выборка из меню · снимок <time datetime="${menu.asOf}">${dateLabel(menu)}</time></div>
    ${menu.note?`<p>${menu.note}</p>`:''}
    <ul>${menu.items.map(([dish,cost])=>`<li class="${q && normalize(dish).includes(q)?'match':''}">
      <span>${dish}</span><b>${cost===null?'':yen(cost)}</b></li>`).join('')}</ul>
    <a target="_blank" rel="noopener" href="${p.sources[menu.source]}">${menu.source} ↗</a>`;
  $('#menu').showModal();
  $('#menu').scrollTop=0;
}
function bookingSummary(booking,compact=false,activeMeal='') {
  const all=Object.entries(booking.byMeal);
  const mixed=new Set(Object.values(booking.byMeal)).size>1;
  const groups=new Map();
  for (const [meal,status] of all) {
    const time=activeMeal || state.get('time');
    if (compact && time && meal!==time) continue;
    if (compact && !matchesBooking(status,state.get('booking'))) continue;
    if (!groups.has(status)) groups.set(status,[]);
    groups.get(status).push(mealNames[meal]);
  }
  return [...groups].map(([status,meals])=>{
    const label=mixed?meals.join(' / ')+' · '+bookingNames[status].toLowerCase():bookingNames[status];
    return `<span class="policy ${status}">${label}</span>`;
  }).join('');
}

function bookingCard(p) {
  const b=p.booking;
  const actions=Object.entries(b.actions || {}).map(([label,href])=>{
    const online=href.startsWith('https:');
    const number=href.startsWith('tel:')?href.slice(4).replace(/(\+81)(136|50|80)(\d+)(\d{4})$/,'$1 $2 $3-$4'):'';
    return `<a href="${href}" ${online?'target="_blank" rel="noopener"':''}>${label}${online?' ↗':''}${number?`<span>${number}</span>`:''}</a>`;
  });
  return `<section class="booking" aria-label="Бронь столика">
    ${bookingSummary(b)}
    <p>${b.note}</p>
    ${b.advice?`<p class="advice"><strong>Совет</strong> · ${b.advice}</p>`:''}
    ${actions.length?`<div class="booking-actions">${actions.join('')}</div>`:''}
    <div class="checked">Проверено <time datetime="${b.asOf}">${dateLabel(b)}</time> · ${sourceLinks(p,b.sources)}</div>
  </section>`;
}

function sourceLinks(p,labels) {
  return labels.map(label=>`<a href="${p.sources[label]}" target="_blank" rel="noopener">${label} ↗</a>`).join(' ');
}

function fitsPreferences(p) {
  const val=k=>state.get(k);
  return (!val('sector') || p.sector===val('sector')) &&
    (!val('ski') || p.ski) &&
    (!val('picks') || p.pick) &&
    (!val('full') || p.full===Number(val('full'))) &&
    (!val('price') || orderPrice(p)<=Number(val('price')));
}

function refreshDetail(p) {
  const active=state.has('now')?clock:null;
  const slot=active && service(p,clock,state.get('time'));
  $('#service').textContent=active
    ? `Нисеко · ${clock.time} · `+(slot?`По расписанию до ${slot.end}`:'Сейчас вне выбранных часов')
    : '';
  const options=alternatives(p,places.filter(fitsPreferences),distance,state.get('time'),active);
  const box=$('#alternatives');
  box.hidden=!options.length;
  const key=options.map(o=>o.p.id+o.meal+o.end).join(',');
  if (box.dataset.options===key) return;
  box.dataset.options=key;
  box.innerHTML=`<h3>Рядом без брони</h3>`+options.map(({p,metres,meal,end})=>
    `<button data-id="${p.id}"><span><strong>${p.name}</strong> ${star(p,ratingMeal(p,meal))}
      <small>${metres<1?'В том же здании':Math.round(metres)+' м по прямой'} · ${mealNames[meal]}${end?' до '+end:''}</small>
      <small>${p.dish} · ${price(p)}</small></span> →</button>`).join('');
  for (const btn of box.querySelectorAll('button')) {
    btn.onclick=()=>openPlace(places.find(place=>place.id===btn.dataset.id),true);
  }
}

function openPlace(p,fromList) {
  if (document.body.classList.contains('expanded')) toggleMap();
  if (!selected) {
    scroll=mobile.matches?window.scrollY:$('#list').scrollTop;
    lastView={center:map.getCenter(),zoom:map.getZoom(),preset};
  }
  selected=p;
  state.set('place',p.id);
  updateURL();
  const url=p.rating.source==='Google Maps'?p.rating.url:'https://www.google.com/maps/search/?api=1&query='+p.point.join(',');
  const detail=$('#detail');
  detail.innerHTML=`<div class="detail-tools"><button class="back">${icon('arrow')} К списку</button>
    <button class="share">Скопировать ссылку</button></div>
    <input class="link-field" aria-label="Ссылка на место" readonly hidden>
    <a target="_blank" rel="noopener" href="${p.photo}">${picture(p,true)}</a>
    <h2>${p.name}</h2>${ratingRow(p)}<div class="muted">${p.access}</div>
    <div class="approach"><strong>${p.ski?'На лыжах':'Пешком'}</strong> · ${p.approach}</div>
    <div id="service"></div>
    <h3>${p.dish}</h3>${stats(p)}
    <button class="show-menu" aria-haspopup="dialog"><strong>Меню</strong><span>Снимок ${dateLabel(p.menu)}</span><span aria-hidden="true">→</span></button>
    ${bookingCard(p)}
    <p>${p.why}</p>
    <div class="hours">${icon('clock')} <span>${p.hours}</span></div>
    <p>${p.tip}</p>
    <a class="primary" href="${url}" target="_blank" rel="noopener">Открыть в Google Maps ↗</a>
    <section id="alternatives"></section>
    <h3>Источники</h3>
    <div class="refs">${sourceLinks(p,Object.keys(p.sources))}</div>`;
  refreshDetail(p);
  $('.back').onclick=closePlace;
  $('.show-menu').onclick=()=>showMenu(p);
  $('.share').onclick=async e=>{
    const button=e.currentTarget;
    try {
      await navigator.clipboard.writeText(location.href);
      button.textContent='Ссылка скопирована';
      setTimeout(()=>button.textContent='Скопировать ссылку',2000);
    } catch {
      const input=$('.link-field');
      input.hidden=false;
      input.value=location.href;
      input.select();
    }
  };
  $('#browse').hidden=true;
  detail.hidden=false;
  detail.scrollTop=0;
  document.body.classList.add('selected');
  map.invalidateSize({pan:false,animate:false});
  if (fromList) focusPlace(p);
  else if (mobile.matches) map.setView(p.point,map.getZoom(),{animate:false});
  redraw();
  $('.back').focus({preventScroll:true});
  if (mobile.matches) window.scrollTo(0,0);
}
function closePlace() {
  const id=selected.id;
  selected=null;
  state.delete('place');
  updateURL();
  $('#detail').hidden=true;
  $('#browse').hidden=false;
  document.body.classList.remove('selected');
  map.invalidateSize({pan:false,animate:false});
  map.setView(lastView.center,lastView.zoom,{animate:false});
  setActiveView(lastView.preset);
  redraw();
  if (mobile.matches) window.scrollTo(0,scroll);
  else $('#list').scrollTop=scroll;
  ($('#list [data-id="'+id+'"]') || $('#query')).focus({preventScroll:true});
}
function venue(p,q='',near=false) {
  const slot=state.has('now') && current(p);
  const hit=q && !normalize(p.dish).includes(q) && p.menu.items.find(([item])=>normalize(item).includes(q));
  const distance=near ? Math.round(p.distance)+' м · ' : '';
  return `<button class="venue" data-id="${p.id}">${picture(p)}
    <span class="copy"><b>${p.name}</b><small>${star(p)} · ${distance}${p.access}</small>
    <span class="dish">${p.dish}</span>
    ${hit?`<small class="match">В меню · ${hit[0]}${hit[1]?' · '+yen(hit[1]):''}</small>`:''}
    ${stats(p)}${slot?`<small class="until">По расписанию до ${slot.end}</small>`:''}
    ${bookingSummary(p.booking,true,slot?.meal)}</span></button>`;
}
function render(fit=false) {
  const q=normalize($('#query').value);
  const val=k=>state.get(k);
  const area=val('area')||'';
  const near=area==='near';
  $('#radius').hidden=!near;
  const now=val('now')?clock:null;
  $('#local-time').textContent=clock.time+' JST';
  $('#now-hint').hidden=!now;
  if (now) {
    $('#now-date').textContent='Нисеко · '+clock.date.split('-').reverse().join('.');
    $('#walk-now').textContent=val('booking')==='walk'?'Все условия брони':'Только без брони';
  }
  for (const key of quick) $('#'+key).setAttribute('aria-pressed',String(Boolean(val(key))));
  visible=places.filter(p=>
    matchesArea(p,area) && fitsPreferences(p) &&
    matchesMeal(p,val('time'),val('booking'),now) &&
    (!q || p.search.includes(q)));
  if (near) visible.sort((a,b)=>a.distance-b.distance);
  if (now && !near) {
    const rank=p=>matchesBooking(current(p).policy,'walk')?0:1;
    visible.sort((a,b)=>rank(a)-rank(b));
  }
  if (val('sort')==='price') visible.sort((a,b)=>orderPrice(a)-orderPrice(b));
  if (val('sort')==='full') visible.sort((a,b)=>b.full-a.full || orderPrice(a)-orderPrice(b));
  if (val('sort')==='rating') visible.sort((a,b)=>(score(b)??-1)-(score(a)??-1));
  $('#sort').options[0].textContent=near?'Сначала ближе':now?'Сначала без брони':'По подборке';
  for (const b of $$('#areas button')) b.setAttribute('aria-pressed',String(b.value===area));
  const filtered=fields.some(val);
  $('#filter').classList.toggle('active',filtered);
  $('#reset').hidden=!(filtered || q || area || quick.some(val));
  $('#count').textContent=count(visible.length);
  $('#list').innerHTML=visible.map(p=>venue(p,q,near)).join('') ||
    (now?'<p>Сейчас подходящих мест с известными часами нет. Отключите «Сейчас», чтобы посмотреть все варианты и уточнить время работы.</p>':
      '<p>По этим условиям мест нет. Попробуйте убрать один из фильтров.</p>');
  $('#list').scrollTop=0;
  for (const btn of $$('.venue')) {
    const id=btn.dataset.id;
    btn.onclick=()=>openPlace(places.find(p=>p.id===id),true);
    btn.onmouseenter=()=>markerFor.get(id)?.classList.add('lit');
    btn.onmouseleave=()=>markerFor.get(id)?.classList.remove('lit');
  }
  if (fit && visible.length) {
    if (area || q || filtered || quick.some(val)) {
      setActiveView('');
      map.fitBounds(visible.map(p=>p.point),{paddingTopLeft:[32,72],paddingBottomRight:[64,66],maxZoom:17,animate:false});
    } else setView('all');
  }
  redraw();
  updateURL();
}

function tick() {
  const next=japanTime();
  if (clock.date===next.date && clock.time===next.time) return;
  const previous=clock;
  clock=next;
  $('#local-time').textContent=clock.time+' JST';
  if (!state.has('now')) return;
  if (selected) refreshDetail(selected);
  // Keep the list, open cluster and keyboard focus intact between changes of service.
  if (previous.date===clock.date && !places.some(p=>p.schedule.some(s=>
    [s.start,s.end].some(t=>(t<=previous.time)!==(t<=clock.time))))) return;
  const list=$('#list');
  const top=list.scrollTop, focus=document.activeElement.closest('#list .venue')?.dataset.id;
  if ($('#cluster').open) $('#cluster').close();
  render();
  list.scrollTop=top;
  if (focus) (list.querySelector('[data-id="'+focus+'"]') || $('#now')).focus({preventScroll:true});
}
function notice(text) {
  const box=$('#notice');
  box.hidden=false;
  box.textContent=text;
  clearTimeout(notice.timer);
  notice.timer=setTimeout(()=>box.hidden=true,5500);
}
function locate() {
  if (!navigator.geolocation) return notice('Геолокация недоступна');
  $('#loc').disabled=true;
  navigator.geolocation.getCurrentPosition(({coords})=>{
    $('#loc').disabled=false;
    const here=L.latLng(coords.latitude,coords.longitude);
    if (!map.options.maxBounds.contains(here)) return notice('Вы за пределами карты Niseko');
    if (!locate.dot) locate.dot=L.circleMarker(here,{radius:8,color:'white',fillColor:'#1474fa',fillOpacity:1}).addTo(map);
    locate.dot.setLatLng(here);
    setActiveView('');
    map.setView(here,16);
  },()=>{
    $('#loc').disabled=false;
    notice('Не удалось получить геопозицию. Проверьте доступ в браузере.');
  },{timeout:10000,maximumAge:30000,enableHighAccuracy:true});
}
function toggleMap() {
  const full=document.body.classList.toggle('expanded');
  const button=$('#expand');
  button.setAttribute('aria-pressed',String(full));
  button.title=full?'Свернуть карту':'Развернуть карту';
  button.setAttribute('aria-label',button.title);
  button.innerHTML=icon(full?'close':'fit');
  $('header').inert=$('.panel').inert=full;
  map.invalidateSize({animate:false});
  redraw();
}
function controls() {
  $('#expand').onclick=toggleMap;
  for (const b of $$('.views button')) b.onclick=()=>setView(b.value);
  $('#plus').onclick=()=>map.zoomIn();
  $('#minus').onclick=()=>map.zoomOut();
  $('#loc').onclick=locate;
  $('#about').onclick=()=>$('#guide').showModal();
  $('#walk-now').onclick=()=>{
    if (state.get('booking')==='walk') state.delete('booking');
    else state.set('booking','walk');
    render(true);
  };
  for (const dialog of $$('#guide,#menu,#cluster')) dialog.querySelector('button').onclick=()=>dialog.close();
  $('#cluster').onclose=()=>$('#nearby').replaceChildren();
  for (const b of $$('#areas button')) b.onclick=()=>{state.set('area',b.value);render(true);};
  for (const key of quick) $('#'+key).onclick=()=>{
    clock=japanTime();
    if (state.has(key)) state.delete(key);
    else state.set(key,'1');
    render(true);
  };
  $('#query').oninput=e=>{state.set('q',e.target.value);render(true);};
  $('#sort').onchange=e=>{state.set('sort',e.target.value);render();};
  $('#reset').onclick=()=>{
    for (const k of [...fields,...quick,'q','area']) state.delete(k);
    $('#query').value='';
    render(true);
  };
  const dialog=$('#filters'), form=$('form');
  $('#filter').onclick=()=>{
    for (const key of fields) {
      const field=form.elements[key];
      if (field.type==='checkbox') field.checked=state.has(key);
      else field.value=state.get(key)||'';
    }
    dialog.showModal();
  };
  form.onsubmit=e=>{
    if (e.submitter.value!=='apply') return;
    const filters=new FormData(form);
    for (const key of fields) state.set(key,filters.get(key)||'');
    render(true);
  };
  document.addEventListener('keydown',e=>{
    if (e.key!=='Escape' || $('dialog[open]')) return;
    if (document.body.classList.contains('expanded')) toggleMap();
    else if (selected) closePlace();
  });
}

async function start() {
  document.addEventListener('error',e=>{
    if (e.target.matches?.('.picture img')) {
      const label=e.target.parentElement.querySelector('small');
      if (label) label.textContent='Фото в источнике ↗';
      e.target.remove();
    }
  },true);
  const json=async path=>{
    const r=await fetch('./'+path+'.json?v='+(path==='places'?5:1));
    if (!r.ok) throw new Error(path+' '+r.status);
    return r.json();
  };
  const [catalog,geometry]=await Promise.all([json('places'),json('map')]);
  const origin=L.latLng(catalog.find(p=>p.id==='tozanken').point);
  places=catalog.map(p=>({...p,distance:origin.distanceTo(p.point),
    search:normalize([p.name,p.access,p.approach,p.dish,p.why,p.tip,...p.menu.items.map(([dish])=>dish)].join(' '))}));
  visible=places;
  map=L.map('map',{
    minZoom:12,maxZoom:18,zoomSnap:.25,zoomDelta:.75,
    zoomControl:false,attributionControl:false,zoomAnimation:false,fadeAnimation:false,
    maxBounds:L.latLngBounds([[42.836,140.634],[42.903,140.733]]),maxBoundsViscosity:1
  });
  group=L.layerGroup().addTo(map);
  setView('hirafu');
  draw=slopes(map,geometry);
  controls();
  map.on('zoomstart dragstart',()=>setActiveView(''));
  map.on('moveend',redraw);
  map.on('resize',()=>{if (preset && !selected) setView(preset);});
  document.fonts.ready.then(redraw);
  window.addEventListener('themechange',redraw);
  for (const key of quick) if (state.get(key)!=='1') state.delete(key);
  for (const key of [...fields,'sort','area']) {
    const options=key==='area'?$$('#areas button'):key==='picks'?[$('input[name=picks]')]:
      Array.from((key==='sort'?$('#sort'):$('select[name="'+key+'"]')).options);
    if (!options.some(o=>o.value===state.get(key))) state.delete(key);
  }
  $('#query').value=state.get('q')||'';
  $('#sort').value=state.get('sort')||'';
  const id=state.get('place');
  state.delete('place');
  render(Boolean(state.get('area') || state.get('q') || [...fields,...quick].some(k=>state.get(k))));
  const initial=places.find(p=>p.id===id);
  if (initial) openPlace(initial,true);
  setInterval(tick,15000);
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) tick();});
}
start().catch(error=>{
  console.error(error);
  $('#count').textContent='Ошибка загрузки';
  $('#list').innerHTML='<p>Не удалось загрузить карту. Проверьте соединение и обновите страницу.</p>';
});
