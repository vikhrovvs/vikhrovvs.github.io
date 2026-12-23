import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {alternatives,japanTime,matchesArea,matchesBooking,matchesMeal,service} from '../site/niseko-food/dining.js';

const places=JSON.parse(readFileSync(new URL('../site/niseko-food/places.json',import.meta.url)));
const byId=Object.fromEntries(places.map(p=>[p.id,p]));
const at=(time,date='2027-01-04')=>japanTime(new Date(date+'T'+time+':00+09:00'));
const open=(key,...args)=>service(byId[key],at(...args));
const metres=([x,y],[u,v])=>Math.hypot((x-u)*111195,(y-v)*81500);

assert.deepEqual(japanTime(new Date('2026-12-31T15:00:00Z')), {date:'2027-01-01',time:'00:00',weekday:5});
const sectors=area=>new Set(places.filter(p=>matchesArea(p,area)).map(p=>p.sector));
assert.deepEqual(sectors('base'),new Set(['hirafu','village','hanazono','annupuri']));
// Hanazono's dining venues are all at the base.
assert.deepEqual(sectors('hill'),new Set(['hirafu','village','annupuri']));
assert.ok(matchesArea(byId.bears,'other') && matchesArea(byId.bears,'hill'));
assert.ok(matchesArea(byId.edge,'base') && !matchesArea(byId.edge,'town'));
assert.ok(matchesArea(byId.aya,'town') && matchesArea(byId.aya,'base'));
assert.ok(byId.roketto.ski && !byId.eff.ski);
assert.ok(matchesArea({distance:350},'near') && !matchesArea({distance:350.1},'near'));

assert.equal(open('king','14:59').end,'15:00');
assert.equal(open('king','15:00'),null);
assert.equal(open('king','12:00','2027-04-05'),null);
assert.equal(open('edge','18:30','2027-03-22').meal,'dinner');
assert.equal(open('edge','18:30','2027-03-23'),null);
assert.equal(open('nest','12:15').end,'16:00');
assert.equal(open('nest','12:15','2027-04-01').end,'15:00');
assert.equal(open('roketto','12:15','2027-01-03'),null);
assert.equal(open('eff','12:00','2027-01-05'),null);
assert.equal(open('soup','12:00','2027-01-13'),null);
assert.ok(open('soup','12:00','2027-01-20'));
assert.equal(open('lounge','18:00','2027-01-03'),null);
assert.ok(open('lounge','12:30','2027-01-03'));
assert.ok(open('lounge','18:00'));
assert.equal(open('seico','23:59').end,'24:00');
assert.equal(open('seico','00:00'),null);
assert.equal(open('boyoso','12:00'),null);
assert.ok(matchesMeal(byId.boyoso,'lunch','walk'));
assert.ok(matchesMeal(byId.an,'lunch','walk',at('12:30')));
assert.ok(!matchesMeal(byId.an,'','walk',at('18:30')));
assert.ok(!matchesMeal(byId.an,'dinner','advised',at('15:00')));
assert.ok(matchesMeal(byId.an,'dinner','advised',at('18:30')));

function nearby(p,meal,clock) {
  const results=alternatives(p,places,metres,meal,clock);
  assert.ok(results.length<=2);
  for (const result of results) {
    const other=result.p;
    assert.ok(other!==p && other.sector===p.sector && result.metres<=450);
    assert.ok(matchesBooking(other.booking.byMeal[result.meal],'walk'));
    if (clock) assert.equal(service(other,clock,result.meal).end,result.end);
    if (p.area==='hill') assert.equal(p.station,other.station);
  }
  return results.map(r=>r.p.id);
}
for (const p of places) {
  nearby(p,'');
  nearby(p,'lunch',at('12:45'));
  nearby(p,'dinner',at('19:15'));
}
assert.deepEqual(nearby(byId.nest,'lunch',at('12:00')),['ace']);
assert.deepEqual(nearby(byId.nest,'lunch',at('15:10')),[]);
assert.deepEqual(nearby(byId.look,'lunch'),[]);
assert.ok(nearby(byId.tozanken,'dinner',at('18:30')).includes('yoteizan'));
console.log('OK: Niseko sectors, JST service hours, booking and alternatives');
