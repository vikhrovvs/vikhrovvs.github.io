// The catalogue covers the 2026/27 season. Japan uses UTC+9 throughout it.
export function japanTime(date = new Date()) {
  const local = new Date(date.getTime() + 9 * 3600000);
  const iso = local.toISOString();
  return {date:iso.slice(0,10), time:iso.slice(11,16), weekday:local.getUTCDay()};
}

export function matchesArea(p,area) {
  switch (area) {
    case 'near': return p.distance<=350;
    case 'other': return p.sector!=='hirafu';
    case 'town': return p.sector==='hirafu' && p.area!=='hill';
    default: return !area || p.area===area;
  }
}

export function matchesBooking(status,filter) {
  if (filter==='bookable') return ['either','advised','required'].includes(status);
  if (filter==='walk') return status==='walk' || status==='either';
  return !filter || status===filter;
}

// Half-open intervals end at last order / last admission if known.
// Adjacent slots can extend service on night-skiing dates.
export function service(p,clock,time,booking) {
  const today=p.schedule.filter(s=>
    (!time || time===s.meal) && matchesBooking(p.booking.byMeal[s.meal],booking) &&
    clock.date>=s.from && clock.date<=s.until &&
    !s.off?.includes(clock.weekday) && !s.skip?.includes(clock.date));
  const active=today.find(s=>s.start<=clock.time && clock.time<s.end);
  if (!active) return null;
  let end=active.end;
  const policy=p.booking.byMeal[active.meal];
  for (const next of today) {
    if (next.start===end && p.booking.byMeal[next.meal]===policy) end=next.end;
  }
  return {meal:active.meal,policy,end};
}

export function matchesMeal(p,time,booking,clock) {
  if (clock) return Boolean(service(p,clock,time,booking));
  return p.meals.some(meal=>(!time || meal===time) && matchesBooking(p.booking.byMeal[meal],booking));
}

// An alternative on the mountain must be on the same station platform.
// A nearby point on a different run may require an entire lift ride.
export function alternatives(place,pool,distance,time,clock) {
  const hill=place.area==='hill';
  const meals=time?[time]:place.meals;
  const results=[];
  for (const p of pool) {
    if (p===place || p.sector!==place.sector || (p.area==='hill')!==hill) continue;
    if (hill && p.station!==place.station) continue;
    const metres=distance(place.point,p.point);
    if (metres>450) continue;
    const slot=clock && service(p,clock,time,'walk');
    if (clock && !slot) continue;
    const meal=slot?.meal || meals.find(m=>matchesBooking(p.booking.byMeal[m],'walk') &&
      p.schedule.some(s=>s.meal===m));
    if (!meal) continue;
    const score=metres + Math.abs(place.full-p.full)*120 +
      (p.kind===place.kind?0:45) + (p.price && place.price && p.price>place.price*1.5?120:0);
    results.push({p,metres,meal,end:slot?.end,score});
  }
  return results.sort((a,b)=>a.score-b.score).slice(0,2);
}
