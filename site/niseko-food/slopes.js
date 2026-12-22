// The terrain image and vectors use Web Mercator. Coordinates in map.json are [lat, lon].
const zones = [
  [42.874996, 140.658845, '▲ Annupuri  1 308 м'],
  [42.8619, 140.6883, 'GRAND HIRAFU'],
  [42.8557, 140.7068, 'Хирафу'],
  [42.8959, 140.6957, 'HANAZONO'],
  [42.8458, 140.646, 'ANNUPURI'],
  [42.8425, 140.682, 'NISEKO VILLAGE']
];

export function slopes(map, data) {
  const bounds = [[42.8115217451,140.5810546875],[42.9242517539,140.778808594]];
  L.imageOverlay('./relief.webp', bounds, {pane:'tilePane'}).addTo(map);
  const canvas = L.DomUtil.create('canvas', 'leaflet-zoom-hide', map.getPane('overlayPane'));
  const ctx = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const [easy, mid, hard, lift] = ['easy','mid','hard','lift'].map(k => css.getPropertyValue('--'+k).trim());
  const colors = [easy, mid, hard];
  const padding = 140;

  // Project once at a fixed zoom. Bounding boxes keep village buildings cheap when panning.
  function path(coords, name, type) {
    const points = coords.map(ll => map.project(ll, 14));
    return {points, name, type, box: L.bounds(points)};
  }
  const lines = rows => rows.map(([name,type,coords]) => path(coords,name,type));
  const pistes = lines(data.pistes);
  const lifts = lines(data.lifts).sort((a,b) => Number(b.type)-Number(a.type));
  const streets = lines(data.streets).sort((a,b) => a.type-b.type);
  const streams = data.streams.map(coords => path(coords));
  const buildings = data.buildings.map(coords => path(coords));

  return function draw(pins) {
    const size = map.getSize(), z = map.getZoom();
    const dpr = Math.min(2,window.devicePixelRatio || 1);
    const start = L.point(-padding,-padding);
    const w = size.x+2*padding, h = size.y+2*padding;
    L.DomUtil.setPosition(canvas,map.containerPointToLayerPoint(start));
    canvas.style.width = w+'px';
    canvas.style.height = h+'px';
    canvas.width = w*dpr;
    canvas.height = h*dpr;
    ctx.setTransform(dpr,0,0,dpr,padding*dpr,padding*dpr);
    ctx.lineJoin = ctx.lineCap = 'round';
    const scale = map.getZoomScale(z,14);
    const origin = map.getPixelBounds().min;
    const visible = L.bounds(origin.add(start).divideBy(scale),origin.add(size).subtract(start).divideBy(scale));
    function inView(lines) {
      return lines.filter(l => visible.intersects(l.box)).map(({points,name,type}) => ({
        name,type,points:points.map(p => p.multiplyBy(scale).subtract(origin))
      }));
    }
    function stroke({points}, color, width) {
      ctx.beginPath();
      for (const p of points) ctx.lineTo(p.x,p.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    for (const l of inView(streams)) stroke(l,'#83b7d08c',z>=16 ? 2 : 1);
    if (z>=15) {
      ctx.fillStyle = '#b2c4cd';
      for (const {points} of inView(buildings)) {
        ctx.beginPath();
        for (const p of points) ctx.lineTo(p.x,p.y);
        ctx.fill();
      }
    }
    const roads = inView(streets).filter(l => l.type || z>=16);
    const roadWidth = Math.max(.55,Math.min(7,scale*.44));
    for (const l of roads) stroke(l,'#9bafb9',(1+l.type)*roadWidth+1.5);
    for (const l of roads) stroke(l,l.type===2 ? '#fff5cb':'white',(1+l.type)*roadWidth);

    const tracks = inView(pistes), cables = inView(lifts);
    const width = Math.max(1.8,Math.min(5.5,2.6+(z-14)*1.1));
    for (const l of tracks) stroke(l,'#ffffffdb',width+3);
    for (const l of tracks) stroke(l,colors[l.type],width);
    for (const l of cables) {
      stroke(l,'white',width+2.6);
      stroke(l,lift,l.type ? width+.5 : width*.8);
      // Crossbars distinguish lifts from ski runs even without colour.
      const a = l.points[0], b = l.points.at(-1), length = a.distanceTo(b);
      ctx.save();
      ctx.translate(a.x,a.y);
      ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
      ctx.fillStyle = lift;
      for (let x=15; x<length-9; x+=26) ctx.fillRect(x,-4,1.8,8);
      for (const x of [0,length]) {
        ctx.beginPath();
        ctx.arc(x,0,3.8,0,2*Math.PI);
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
      ctx.restore();
    }

    // Reserve room for markers and controls before fitting labels to their lines.
    const taken = pins.map(({x,y}) => [x-22,y-22,x+22,y+22]);
    const frame = map.getContainer().getBoundingClientRect();
    for (const ui of document.querySelectorAll('.views,.legend,.tools,.credits')) {
      const r = ui.getBoundingClientRect();
      taken.push([r.left-frame.left,r.top-frame.top,r.right-frame.left,r.bottom-frame.top]);
    }
    function label(name,x,y,color,font,angle=0,badge=false) {
      ctx.font = font;
      const len = ctx.measureText(name).width/2+5;
      const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
      const dx = c*len+s*10, dy = c*10+s*len;
      if (x-dx<1 || x+dx>size.x || y-dy<2 || y+dy>size.y ||
          taken.some(([a,b,r,d]) => x+dx>a && y+dy>b && x-dx<r && y-dy<d)) return false;
      taken.push([x-dx,y-dy,x+dx,y+dy]);
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      if (badge) {
        ctx.fillStyle=color;
        ctx.beginPath();
        ctx.roundRect(-len,-9,len*2,18,5);
        ctx.fill();
      } else {
        ctx.lineWidth=3.5;
        ctx.strokeStyle='#ffffffed';
        ctx.strokeText(name,0,1);
      }
      ctx.fillStyle=badge ? 'white':color;
      ctx.fillText(name,0,1);
      ctx.restore();
      return true;
    }
    for (const [lat,lon,name] of zones) {
      const p=map.latLngToContainerPoint([lat,lon]);
      const compact=z<13.75;
      const title=compact && name.startsWith('▲') ? '▲ 1 308 м' : name;
      const font='800 '+(compact?11:z<14.5?13:15)+'px Onest, sans-serif';
      ctx.font=font;
      const half=ctx.measureText(title).width/2+7;
      if (p.x<0 || p.x>size.x || p.y<0 || p.y>size.y) continue;
      const x=Math.max(half,Math.min(p.x,size.x-half));
      const positions=[[0,0],[0,-19],[0,19],[0,-37],[0,37]];
      if (compact && name==='HANAZONO') positions.push([-half-23,20],[-half-23,33]);
      if (compact && name==='ANNUPURI') positions.push([0,-56],[half+19,-17]);
      for (const [dx,dy] of positions) {
        if (label(title,x+dx,p.y+dy,'#233c55',font)) break;
      }
    }
    function nameLines(lines,kind) {
      const used = new Set();
      for (const {name,points,type} of lines) {
        if (!name || used.has(name)) continue;
        const isLift = kind==='lift';
        const color = isLift ? lift : kind==='run' ? colors[type] : '#456075';
        const size = z>=15 ? 12 : 11;
        const font = '600 '+size+'px Onest, sans-serif';
        ctx.font=font;
        const len = ctx.measureText(name).width;
        let length=0;
        const distances=points.map((p,i) => {
          if (i) length+=p.distanceTo(points[i-1]);
          return length;
        });
        if (length<len+(isLift?14:28)) continue;
        function at(d) {
          const i = distances.findIndex(v => v>=d);
          if (i<=0) return points[0];
          const a=points[i-1], b=points[i];
          return a.add(b.subtract(a).multiplyBy((d-distances[i-1])/(distances[i]-distances[i-1])));
        }
        for (const t of [.5,.32,.68,.18,.82,.08,.92]) {
          const d = length*t;
          if (d<len/2 || length-d<len/2) continue;
          const p=at(d), a=at(d-len/2), b=at(d+len/2);
          let angle=Math.atan2(b.y-a.y,b.x-a.x);
          if (Math.abs(angle)>Math.PI/2) angle-=Math.sign(angle)*Math.PI;
          const offset = isLift ? 0 : 10;
          if (label(name,p.x+Math.sin(angle)*offset,p.y-Math.cos(angle)*offset,color,font,angle,isLift)) {
            used.add(name);
            break;
          }
        }
      }
    }
    nameLines(cables,'lift');
    for (const pin of pins) {
      if (pin.items.length>1 || z<14) continue;
      const {x,y}=pin;
      const name = pin.items[0].place.name;
      const font='700 13px Onest, sans-serif';
      ctx.font=font;
      const off=ctx.measureText(name).width/2+27;
      for (const [dx,dy] of [[off,0],[-off,0],[0,-34],[0,34]]) {
        if (label(name,x+dx,y+dy,'#162a27',font)) break;
      }
    }
    if (z>=13.25) nameLines(tracks,'run');
    if (z>=15.5) nameLines(roads.toReversed(),'road');
  };
}
