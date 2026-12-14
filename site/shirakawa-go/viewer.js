const $=id=>document.getElementById(id)
async function load(path) {
  const response=await fetch(path)
  if(!response.ok) throw Error(path+' '+response.status)
  return response.json()
}
async function main(){
 const [T,{landscape},osm,terrain]=await Promise.all([
   import('./three.module.min.js'),import('./mesh.js?v=110'),
   load('./osm.json?v=110'),load('./landscape.json?v=110')
 ])
 const D={...terrain,...osm}
 D.compact=matchMedia('(pointer:coarse)').matches||navigator.deviceMemory<=4
 const canvas=$('view'),plane=$('map'),ctx=plane.getContext('2d')
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 renderer.debug.onShaderError=(gl,p,v,f)=>{throw Error(gl.getShaderInfoLog(v)+gl.getShaderInfoLog(f))}
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
 renderer.toneMapping=T.ACESFilmicToneMapping
 const world=new T.Scene(),camera=new T.PerspectiveCamera(51,1,.13,4800),V=T.Vector3
 camera.up.set(0,0,1)
 const hemi=new T.HemisphereLight(0xc1d4ff,0xa7a0a0,1.05),sun=new T.DirectionalLight(0xffdfb8,2.1)
 hemi.position.set(0,0,1);sun.castShadow=true;const shadow=Math.min(D.compact?1536:4096,renderer.capabilities.maxTextureSize);sun.shadow.mapSize.set(shadow,shadow)
 sun.shadow.bias=-.00015;sun.shadow.normalBias=.09
 world.add(hemi,sun,sun.target)
 world.background=new T.Color(0x9db2c5);world.fog=new T.FogExp2(0x9db2c5,.0013)
 const {ground,deck,materials,valid,correction,museumLamp}=landscape(T,world,D)
 const sky=new T.Mesh(new T.SphereGeometry(2900,32,20),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{horizon:{value:world.fog.color},zenith:{value:new T.Color()}},
   vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*dir,1.);}`,
   fragmentShader:`uniform vec3 horizon,zenith;varying vec3 dir;
   void main(){
     vec3 d=normalize(dir);float t=smoothstep(.0,.6,d.z);
     gl_FragColor=vec4(mix(horizon,zenith,t),1.);
     #include <colorspace_fragment>
   }`
 }))
 sky.frustumCulled=false;sky.renderOrder=-2;world.add(sky)
 const lamp=new T.PointLight(0xffa05f,1.3,4)
 lamp.position.fromArray(D.spur.lamp);world.add(lamp)
 const entryLamp=new T.PointLight(0xffbf89,3.8,4.8)
 entryLamp.position.fromArray(museumLamp);world.add(entryLamp)
 function lighting(){
    const t=+$('sun').value/100
    world.background.set(0x142649).lerp(new T.Color(0xc0d4e5),t*t)
    sky.material.uniforms.zenith.value.set(0x020817).lerp(new T.Color(0x4885c6),t*t)
    world.fog.color.copy(world.background)
    hemi.intensity=.115+1.51*t;sun.intensity=.05+2.02*t
    sun.color.set(0x689fff).lerp(new T.Color(0xffe6c6),t*t)
    materials.light.color.setRGB(3.2-2.94*t,1.66-1.42*t,.75-.48*t)
    dirty=true
 }
 let mode='aerial',dirty=true,distance=0,playing=false,rate=1,keys=new Set(),drag=null
 let focus=[0,-301,0],orbit=-.31,elev=.56,zoom=808,yaw=0,pitch=.055,lastShadow=null
 let shortWalk=false
 let route=D.route,lengths=[0],dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
 for(let i=1;i<route.length;i++)lengths.push(lengths.at(-1)+dist(route[i],route[i-1]))
 let total=lengths.at(-1)
 function at(s){
   if(s<=0)return route[0]
   if(s>=total)return route.at(-1)
   let a=0,b=route.length-1
   while(b-a>1){let m=(a+b)>>1;if(lengths[m]<=s)a=m;else b=m}
   const t=(s-lengths[a])/(lengths[b]-lengths[a])
   return route[a].map((x,i)=>x+t*(route[b][i]-x))
 }
 function roadZ(s){
   const p=at(s)
   if(shortWalk)return p[2]
   return s<D.marks[1]?deck(s/D.marks[1]):ground(...p)+.14
 }
 function bearing(s){
   const a=at(s-(shortWalk?.9:3)),b=at(s+(shortWalk?2.45:5))
   return Math.atan2(b[0]-a[0],b[1]-a[1])
 }
 const pathDrape=new T.Line(new T.BufferGeometry().setFromPoints(route.map(([x,y],j)=>new V(x,y,roadZ(lengths[j])+.8))),
    new T.LineBasicMaterial({color:0xffbc53,transparent:true,opacity:.94,depthTest:false,fog:false,toneMapped:false}))
 pathDrape.renderOrder=10;world.add(pathDrape)
 const marker=new T.Mesh(new T.SphereGeometry(1,16,12),new T.MeshBasicMaterial({color:0xff8e3d,depthTest:false,transparent:true,fog:false,toneMapped:false}))
 marker.renderOrder=11;world.add(marker);$('showLine').oninput=()=>dirty=true
 const points=[['Deai-bashi',0,[-209,-607],158],['Myōzen-ji',2,[41,-659],115],['Поля',3,[111,-493],200],
   ['Улица',4,[6,-462],145],['Дом Wada',6,[134,-230],52],['Подъём',8,[208,-269],289],['С высоты',9,[164,106],295]]
 const buttons=[]
 let selected=-1
 function go(i){
    chooseLine(false)
    const [label,k,xy,range]=points[i];distance=i===4?952:i===6?total:Math.min(total,D.marks[k]);selected=i
    focus=[...xy,ground(...xy)];zoom=range;elev=.52;orbit=-.55;pitch=.025;yaw=0
    if(i===4){orbit=-1.05;elev=.34}
    if(i===6){orbit=.16;elev=.32;focus=[0,-346,0];zoom=660}
    if(i===1||i===4){
       const p=at(distance);yaw=Math.atan2(xy[0]-p[0],xy[1]-p[1])-bearing(distance);pitch=.16
    }
    if(i===6){yaw=Math.atan2(-142,-470)-bearing(distance);pitch=-.19}
    if(mode==='plan'){center=xy.slice();scale=Math.min(5,innerHeight/185)}
    stop();update()
 }
 for(let i=0;i<points.length;i++){
    const el=document.createElement('button')
    el.textContent=points[i][0];el.onclick=()=>go(i);$('poi').append(el);buttons.push(el)
 }
const mainLine={route,lengths,total}
const walks={porch:{path:D.spur.path,title:'Крыльцо',key:'8',label:'Крыльцо Wada'},
 museum:{...D.spur.museum,title:'Музей',key:'9',label:'Музей Binen Yumeromu'},
 house:{...D.spur.house,title:'У входа',key:'0',label:'Дом у поворота'}}
let branch=null
const metres=n=>n.toFixed(1).replace('.',',')
for(const [id,line] of Object.entries(walks)){
  line.route=line.path;line.lengths=[0]
  for(let i=1;i<line.path.length;i++)line.lengths.push(line.lengths.at(-1)+dist(line.path[i-1],line.path[i]))
  line.total=line.lengths.at(-1)
  const b=line.button=document.createElement('button')
  b.textContent=line.title;b.title=line.label+' · '+metres(line.total)+' м · клавиша '+line.key
  b.onclick=()=>toLane(id)
  buttons[id==='porch'?4:id==='museum'?3:1].after(b)
}
const backToStreet=document.createElement('button')
backToStreet.textContent='На улицу'
backToStreet.hidden=true
$('position').after(backToStreet)
function chooseLine(id){
  const next=walks[id]||null
  if(branch===next)return
  branch=next;shortWalk=!!branch
  const line=branch||mainLine
  route=line.route;lengths=line.lengths;total=line.total
  $('progress').max=total
  $('progress').step=shortWalk?.01:.1
  $('progress').setAttribute('aria-label',branch?.label||'Положение на маршруте')
  for(const w of Object.values(walks))w.button.classList.toggle('on',w===branch)
  backToStreet.hidden=!branch
  pathDrape.geometry.dispose()
  pathDrape.geometry=new T.BufferGeometry().setFromPoints(route.map(([x,y],j)=>new V(x,y,roadZ(lengths[j])+.8)))
}
function toLane(id){
  chooseLine(id)
  selected=-1;distance=0;pitch=branch===walks.museum?.025:-.09;yaw=0
  const [x,y]=at(total*.55)
  focus=[x,y,ground(x,y)];orbit=-1.24;elev=.52;zoom=35
  center=[x,y];scale=12
  switchMode('walk')
}
function toPorch(){toLane('porch')}
backToStreet.onclick=()=>{
  const station=branch?.station
  if(station==null){go(4);switchMode('walk');return}
  chooseLine(false);selected=-1;distance=station;pitch=.025;yaw=0
  switchMode('walk')
}
function porchHeight(d){
  return (roadZ(d-.28)+2*roadZ(d-.14)+3*roadZ(d)+2*roadZ(d+.14)+roadZ(d+.28))/9
}

 function update(){
    dirty=true;$('progress').value=distance;$('position').textContent=shortWalk?metres(distance)+' / '+metres(total)+' м':Math.round(distance)+' / 1 608 м'
    for(let i=0;i<buttons.length;i++)buttons[i].classList.toggle('on',selected===i)
 }
 function stop(){audioScene.jump();playing=false;$('go').textContent='▶　Идти'}
 function switchMode(m){
    stop();mode=m
    for(const id of ['aerial','walk','plan'])$(id).classList.toggle('on',m===id)
    const map=m==='plan'
    plane.hidden=!map;canvas.hidden=map;$('layers').hidden=!map||innerWidth<850||innerHeight<600
    $('guide').hidden=map||innerWidth<850||innerHeight<600;$('legend').hidden=m!=='aerial'
    $('hint').textContent=m==='aerial'?'Тяните для вращения, Shift + мышь для сдвига. Колесо меняет расстояние. 1–7 выбирают вид. 8 ведёт к крыльцу Wada.':'Идите по маршруту клавишами W и S. Мышь — обзор, G — автопрогулка, H — скрыть панели. R возвращает взгляд вперёд. 8 — крыльцо, 9 — музей, 0 — дом. Esc возвращает на улицу.'
    lastShadow=null;update()
 }
 function togglePlay(){
    if(playing){stop();return}
    if(distance>=total-.01){if(shortWalk)distance=0;else go(0)}
    if(mode!=='walk')switchMode('walk')
    yaw=0;pitch=branch===walks.museum?.065:shortWalk?-.09:.018;playing=true;selected=-1;$('go').textContent='Ⅱ　Стоп';update()
 }
 for(const id of ['aerial','walk','plan'])$(id).onclick=()=>switchMode(id)
 $('info').onclick=()=>{if(mode==='plan')$('layers').hidden=!$('layers').hidden;else $('guide').hidden=!$('guide').hidden}
 $('go').onclick=togglePlay;$('speed').onclick=()=>{rate=rate===1?3:rate===3?8:1;$('speed').textContent=rate+'×'}
 $('sun').oninput=lighting
 $('progress').max=total
 $('progress').oninput=()=>{distance=+$('progress').value;selected=-1;stop();yaw=0;pitch=.025
   const xy=at(distance);focus=[...xy,ground(...xy)];if(mode==='plan')center=xy.slice();update()}
 function render(){
    audioScene.pose()
    if(mode==='plan'){draw();return}
    if(mode==='aerial'){
       const d=zoom*Math.cos(elev)
       camera.position.set(focus[0]+Math.sin(orbit)*d,focus[1]+Math.cos(orbit)*d,focus[2]+zoom*Math.sin(elev))
       camera.position.z=Math.max(camera.position.z,ground(camera.position.x,camera.position.y)+6)
       camera.lookAt(...focus)
    }else{
       const [x,y]=at(distance),a=bearing(distance)+yaw
       const h=shortWalk?porchHeight(distance):(roadZ(distance-.6)+roadZ(distance)*2+roadZ(distance+.6))/4
       camera.position.set(x,y,h+(shortWalk?1.60:1.62))
       const tilt=shortWalk?0:Math.max(-.37,Math.min(.37,Math.atan2(roadZ(distance+7)-h,7)))
       const theta=Math.min(1.48,Math.max(-1.48,pitch+tilt))
       camera.lookAt(x+Math.sin(a),y+Math.cos(a),camera.position.z+Math.tan(theta))
    }
    pathDrape.visible=marker.visible=mode==='aerial'&&$('showLine').checked
    marker.position.set(...at(distance).slice(0,2),roadZ(distance)+2);marker.scale.setScalar(Math.max(1,zoom*.009))
    world.fog.density=mode==='aerial'?.00081:distance>1500?.0015:.0026
    const center=mode==='aerial'?focus:camera.position.toArray()
    const size=mode==='aerial'?Math.max(108,Math.min(700,zoom*.84)):104
    if(!lastShadow||dist(center,lastShadow)>size*.22||Math.abs(size-lastShadow[3])>size*.21){
       lastShadow=[...center,size]
       sun.target.position.set(...center);sun.position.set(center[0]-540,center[1]-255,center[2]+690)
       Object.assign(sun.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:1,far:2400})
       sun.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true
    }
    renderer.render(world,camera)
 }

 let center=[0,-315],scale=1,selectedHouse=null
 function resetMap(){center=[0,-315];scale=Math.min(innerHeight/1230,innerWidth/960);dirty=true}
 const screen=([x,y])=>[innerWidth/2+(x-center[0])*scale,innerHeight/2-(y-center[1])*scale]
 const locate=(x,y)=>[center[0]+(x-innerWidth/2)/scale,center[1]-(y-innerHeight/2)/scale]
 function draw(){
   const dpi=plane.width/innerWidth
   ctx.setTransform(dpi,0,0,dpi,0,0);ctx.fillStyle='#192e3a';ctx.fillRect(0,0,innerWidth,innerHeight)
   function path(p,close=false){
     ctx.beginPath();for(const q of p)ctx.lineTo(...screen(q));if(close)ctx.closePath()
   }
   function line(p,c,w){path(p);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()}
   function poly(p,c){path(p,true);ctx.fillStyle=c;ctx.fill()}
   for(const f of D.river)poly(f.p,'#258fbe80')
   if($('osm').checked){
     for(const f of D.fields){poly(f.p,'#9cc28036');line(f.p,'#c7e9a198',.85)}
     for(const h of D.buildings){
       const hover=h===selectedHouse
       poly(h.p,hover?'#ffcd57b5':h.steep?'#efb56875':'#0d213859')
       ctx.strokeStyle=hover?'#fff':h.steep?'#ffcf89':'#e5f1f8';ctx.lineWidth=hover?2:.9;ctx.stroke()
     }
     for(const f of D.channels){
       if(f.axis==='inferred')ctx.setLineDash([4,3])
       line(f.stations.map(([x,y])=>[x,y]),'#6cdefa',Math.max(1.7,f.width_m*scale))
       ctx.setLineDash([])
     }
     for(const r of D.roads)line(r.p,'#ecf8ff95',Math.max(1,r.width*scale*.49))
   }
   if($('ref').checked){
     for(const f of D.gsi)line(f.p,'#ff838a',1.45)
     for(const r of D.gsiRoad)line(r.p,'#ff838a',2)
   }
   if($('edits').checked)for(const [i,d] of D.grid.corrections){
      const {x0,y0,nx}=D.grid,[x,y]=screen([x0+4*(i%nx),y0+4*Math.floor(i/nx)])
      ctx.fillStyle='rgba(64,232,248,'+Math.min(.88,.16+Math.abs(d)*.24)+')'
      ctx.fillRect(x-2*scale,y-2*scale,4*scale,4*scale)
   }
   if($('trace').checked){
     line(route,'#233243',5);line(route,'#ffcb71',2.4)
     for(const [label,k,xy] of points){
       const [x,y]=screen(xy)
       ctx.fillStyle='#fff3c4';ctx.beginPath();ctx.arc(x,y,3.8,0,Math.PI*2);ctx.fill()
       ctx.font='600 13px Segoe UI';ctx.lineWidth=4;ctx.strokeStyle='#102536';ctx.strokeText(label,x+8,y-5);ctx.fillText(label,x+8,y-5)
     }
     const [x,y]=screen(at(distance))
     ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fillStyle='#ff703c';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke()
   }
   const meters=[1,2,5,10,20,50,100,200,500].find(v=>v*scale>59)||500
   ctx.fillStyle='#ebf5f7';ctx.fillRect(innerWidth-151,innerHeight-146,meters*scale,2);ctx.font='13px Segoe UI'
   ctx.fillText(meters+' м　　↑ N',innerWidth-151,innerHeight-155)
 }
 function pick(x,y){
   for(const h of D.buildings){
      ctx.resetTransform();ctx.beginPath()
      for(const p of h.p)ctx.lineTo(...screen(p))
      if(ctx.isPointInPath(x,y)){
         selectedHouse=h;$('layers').hidden=false
         $('meta').textContent='OSM '+h.id+' · '+Math.round(h.area)+' м² · '+h.width+' × '+h.length+' м по рамке. '+
          (h.evidence==='osm:thatch'?'Солома по тегу OSM.':'Форма крыши условная.')
         dirty=true;return
      }
   }
 }
 for(const id of ['osm','ref','trace','edits'])$(id).onchange=()=>dirty=true
 $('reset').onclick=resetMap
 function zoomBy(f,x=innerWidth/2,y=innerHeight/2){
    if(mode==='plan'){
      const a=locate(x,y);scale=Math.min(14,Math.max(.32,scale*f));const b=locate(x,y)
      center=center.map((v,i)=>v+a[i]-b[i])
    }else if(mode==='aerial')zoom=Math.max(35,Math.min(1430,zoom/f))
    else{camera.fov=Math.max(26,Math.min(85,camera.fov/f));camera.updateProjectionMatrix()}
    dirty=true
 }
 $('plus').onclick=()=>zoomBy(1.45);$('minus').onclick=()=>zoomBy(1/1.45)
 for(const c of [plane,canvas]){
    c.onwheel=e=>{e.preventDefault();zoomBy(Math.exp(-Math.sign(e.deltaY)*.14),e.clientX,e.clientY)}
    c.onpointerdown=e=>{drag=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)}
    c.onpointerup=e=>{if(mode==='plan'&&drag&&dist(drag,[e.clientX,e.clientY])<4)pick(e.clientX,e.clientY);drag=null}
    c.onlostpointercapture=()=>drag=null
    c.onpointermove=e=>{
       if(mode==='plan'){
         const [x,y]=locate(e.clientX,e.clientY)
         const delta=correction(x,y)
         $('coords').textContent='E '+x.toFixed(1)+' м · N '+y.toFixed(1)+' м · '+(Math.abs(x)<1390&&Math.abs(y)<940?'Модель ≈ '+(ground(x,y)+500).toFixed(1)+' м'+(delta?' · Δ сетки '+(-delta).toFixed(2)+' м':'')+(valid(x,y)?'':' · заполнение'):'вне DEM')
       }
       if(!drag)return
       const x=e.movementX,y=e.movementY
       if(mode==='plan'){center[0]-=x/scale;center[1]+=y/scale}
       else if(mode==='aerial'){
         if(e.shiftKey){
           focus[0]+=zoom*(x*Math.cos(orbit)-y*Math.sin(orbit))*.0014
           focus[1]+=zoom*(-x*Math.sin(orbit)-y*Math.cos(orbit))*.0014
         }else{orbit+=x*.006;elev=Math.max(.07,Math.min(1.56,elev+y*.005))}
       }else{yaw+=x*.004;pitch=Math.max(-1.32,Math.min(1.32,pitch-y*.004))}
       dirty=true
    }
 }
 function advance(ds){
    const oldStation=distance
    selected=-1
    distance=Math.max(0,Math.min(total,distance+ds));audioScene.move(distance-oldStation);if(distance>=total&&shortWalk){stop();yaw=0;pitch=-.08}else if(distance>=total){stop();yaw=Math.atan2(-142,-470)-bearing(distance);pitch=-.19}
    update()
 }
 addEventListener('keydown',e=>{
    if(e.target.type==='range'&&e.code.startsWith('Arrow'))return
    if(e.ctrlKey||e.altKey||e.metaKey)return
    keys.add(e.code);if(e.repeat)return
    if(e.code==='KeyG')togglePlay()
    if(e.code==='KeyV')$('sound').click()
    if(e.code==='Digit8')toPorch()
    if(e.code==='Digit9')toLane('museum')
    if(e.code==='Digit0')toLane('house')
    if(e.code==='Escape'&&branch)backToStreet.click()
    if(e.code==='KeyM')switchMode(mode==='plan'?'aerial':'plan')
    if(e.code==='KeyH')for(const el of document.querySelectorAll('header,footer,#guide:not([hidden]),aside:not([hidden]),[data-hide]')){
       if(el.hidden){el.hidden=false;delete el.dataset.hide}else{el.hidden=true;el.dataset.hide='1'}
    }
    if(e.code==='KeyR'){yaw=0;pitch=.025;dirty=true}
    if(/^Digit[1-7]$/.test(e.code))go(+e.code.at(-1)-1)
    if(['KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code)){stop();if(mode!=='walk')switchMode('walk')}
 })
 addEventListener('keyup',e=>keys.delete(e.code));onblur=()=>{keys.clear();stop()}
 function resize(){
    const dpi=Math.min(devicePixelRatio,1.5)
    renderer.setPixelRatio(dpi);renderer.setSize(innerWidth,innerHeight)
    plane.width=Math.round(innerWidth*dpi);plane.height=Math.round(innerHeight*dpi)
    plane.style.width=innerWidth+'px';plane.style.height=innerHeight+'px'
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();dirty=true
 }
const audioScene=(()=>{
// Planimetric exposure in local E/N metres. Returns linear amplitude factors.
// No Web Audio objects, camera orientation or playback state live here.
function makeAcoustics(D){
 const {min,max,sqrt,floor,sin,cos,PI}=Math
 const clamp=t=>max(0,min(1,t))
 const fade=t=>{t=clamp(t);return t*t*(3-2*t)}
 const rings=D.river.map(r=>r.p)
 const walls=[]
 for(const {p} of D.buildings){
   for(let j=0;j<p.length;j++){
     const [x,y]=p[j],[u,v]=p[(j+1)%p.length]
     if(x===u&&y===v)continue
     walls.push({x,y,dx:u-x,dy:v-y,x0:min(x,u),x1:max(x,u),y0:min(y,v),y1:max(y,v)})
   }
 }
 // Distance to filled water polygons, not just their perimeter. A listener
 // crossing Deai-bashi must not lose the river in the middle of the span.
 function shore(x,y){
   let best=Infinity,dx=0,dy=0
   for(const p of rings){
     let inside=false
     for(let i=0,j=p.length-1;i<p.length;j=i++){
       const [a,b]=p[j],[u,v]=p[i],e=u-a,n=v-b,l2=e*e+n*n
       if(!l2)continue
       if((b>y)!==(v>y)&&x<a+e*(y-b)/n)inside=!inside
       const t=clamp(((x-a)*e+(y-b)*n)/l2)
       const X=a+e*t-x,Y=b+n*t-y,d=X*X+Y*Y
       if(d<best){best=d;dx=X;dy=Y}
     }
     if(inside)return {d:0,dx:0,dy:0}
   }
   return {d:sqrt(best),dx,dy}
 }
 // Ray/segment intersection parameter. Count a shared wall vertex only once.
 function hit(w,x,y,u,v){
   const d=u*w.dy-v*w.dx
   if(Math.abs(d)<1e-10)return Infinity
   const a=w.x-x,b=w.y-y
   const s=(a*v-b*u)/d
   if(s<0||s>=1)return Infinity
   const t=(a*w.dy-b*w.dx)/d
   return t>0?t:Infinity
 }
 const rays=Array.from({length:32},(_,i)=>{
   const a=(i+.37)*PI/16
   return [cos(a),sin(a)]
 })
 function exposure(x,y){
   const radius=46
   const near=walls.filter(w=>w.x1>=x-radius&&w.x0<=x+radius&&w.y1>=y-radius&&w.y0<=y+radius)
   let shelter=0
   for(const [u,v] of rays){
     let t=radius
     for(const w of near)t=min(t,hit(w,x,y,u,v))
     shelter+=(1-t/radius)**2
   }
   return 1-.93*shelter/rays.length
 }
 function transmission(x,y,u,v){
   const x0=min(x,x+u),x1=max(x,x+u),y0=min(y,y+v),y1=max(y,y+v)
   let count=0
   for(const w of walls){
     if(w.x1<x0||w.x0>x1||w.y1<y0||w.y0>y1)continue
     if(hit(w,x,y,u,v)<1&&++count>=6)break
   }
   return .16+.84*.57**count
 }
 function riverGain(x,y){
   const {d,dx,dy}=shore(x,y)
   if(d<.01)return 1
   if(d>=410)return 0
   // A broad source remains audible around the corner of a single house.
   const f=min(.28,18/d)
   const direct=transmission(x,y,dx,dy)
   const left=transmission(x,y,dx-f*dy,dy+f*dx)
   const right=transmission(x,y,dx+f*dy,dy-f*dx)
   return (.48*direct+.26*(left+right))*fade((410-d)/110)/(1+(d/52)**2)**.76
 }
 const channels=D.channels.map(({stations:p,width_m:width})=>{
   // Stations in this snapshot are equidistant along each polyline. Signed
   // bank clearances in columns 2 and 3 dip below zero under the decks.
   const weights=p.map(([, ,a=1,b=1])=>.12+.88*fade((a+b)*.5+.32))
   const ref=2.8+1.23*width,limit=39+11*width
   const xx=p.map(r=>r[0]),yy=p.map(r=>r[1])
   const x0=min(...xx)-limit,x1=max(...xx)+limit,y0=min(...yy)-limit,y1=max(...yy)+limit
   const point=s=>{
     s=max(0,min(p.length-1,s))
     const j=min(floor(s),p.length-2),t=s-j,a=p[j],b=p[j+1]
     return {x:a[0]+t*(b[0]-a[0]),y:a[1]+t*(b[1]-a[1])}
   }
   function sample(x,y){
     if(x<x0||x>x1||y<y0||y>y1)return null
     let best=Infinity
     for(const [u,v] of p)best=min(best,(u-x)**2+(v-y)**2)
     if(best>=limit*limit)return null
     // Two moving emitters cover the nearest wetted length. Weighted moments
     // in station space avoid hard switching between successive segments.
     let sum=0,m=0,q=0
     const spread=(2.7+.8*width)**2+.12*best
     for(let i=0;i<p.length;i++){
       const [u,v]=p[i]
       const t=1+((u-x)**2+(v-y)**2-best)/spread
       const w=weights[i]/(t*t*t)
       sum+=w;m+=w*i;q+=w*i*i
     }
     m/=sum
     const sigma=sqrt(max(0,q/sum-m*m))
     const base=Math.SQRT1_2*fade((limit-sqrt(best))/(limit*.34))/(1+best/(ref*ref))**.69
     return [m-sigma,m+sigma].map(s=>{
       const a=point(s)
       return {s,gain:base*transmission(x,y,a.x-x,a.y-y)}
     })
   }
   return {point,sample}
 })
 // Spatial interpolation amortizes line-of-sight queries during a walk and
 // avoids abrupt changes at wall silhouettes. Cache only the latest local visits.
 const cache=new Map(),cell=1.5
 function node(i,j){
   const key=i+','+j
   let n=cache.get(key)
   if(!n){
     const x=i*cell,y=j*cell
     n={wind:exposure(x,y),river:riverGain(x,y),water:channels.map(c=>c.sample(x,y))}
     if(cache.size>=2048)cache.delete(cache.keys().next().value)
     cache.set(key,n)
   }
   return n
 }
 return (x,y)=>{
   const a=x/cell,b=y/cell,i=floor(a),j=floor(b),u=a-i,v=b-j
   const nodes=[node(i,j),node(i+1,j),node(i,j+1),node(i+1,j+1)]
   const w=[(1-u)*(1-v),u*(1-v),(1-u)*v,u*v]
   let wind=0,river=0
   for(let k=0;k<4;k++){
     wind+=w[k]*nodes[k].wind
     river+=w[k]*nodes[k].river
   }
   const water=[]
   for(let r=0;r<channels.length;r++){
     // Keep the two panner slots paired even at an inaudible sample.
     if(!nodes.some((n,k)=>w[k]>0&&n.water[r]))continue
     for(let m=0;m<2;m++){
       let gain=0,s=0,total=0
       for(let k=0;k<4;k++){
         const pair=nodes[k].water[r]
         if(!pair)continue
         gain+=w[k]*pair[m].gain
         s+=w[k]*pair[m].s
         total+=w[k]
       }
       water.push({...channels[r].point(s/total),gain:clamp(gain)})
     }
   }
   return {wind:clamp(wind),river:clamp(river),water:water.slice(0,4)}
 }
}
// One dry mono contact. The scene owns gain, distance, panning and reflections.
function footstep(rate,material,variant){
 const index=['wood','snow','slush','asphalt','bridge','sett'].indexOf(material)
 if(index<0)throw new RangeError('Unknown footstep surface')
 if(!Number.isInteger(variant)||variant<0||variant>7)throw new RangeError('Expected variant 0..7')
 if(!Number.isFinite(rate)||rate<22050||rate>192000)throw new RangeError('Unsupported sample rate')
 const {sin,cos,exp,sqrt,PI,round,min,max,abs}=Math
 const tau=2*PI,dt=1/rate
 const out=new Float32Array(round(rate*.60))
 // Separate event randomness from excitation. Changing sample rate never
 // advances the timeline RNG, so the same events occur at the same times.
 let state=Math.imul(index+3,0x85157af5)^Math.imul(variant+11,0x9e3779b1)
 const draw=()=>state=(Math.imul(state,1664525)+1013904223)>>>0
 const rand=()=>draw()/4294967296
 const vary=r=>1+(rand()*2-1)*r
 const shoe=vary(.062),toe=(.057+.026*rand())*vary(.11)
 const release=.194+.085*rand(),load=.44+.28*rand()
 const peak=[.748,.612,.692,.646,.705,.672][index]*vary(.052)

 // Band-pass noise, normalised for the bandwidth and sample rate. Each
 // transient has a separate excitation and double-exponential envelope.
 function burst(start,attack,decay,hz,q,gain){
   const w=tau*min(rate*.4,hz)*dt,a=sin(w)/(2*q)
   const k=sqrt(3*a/(1+a)),c=2*cos(w)/(1+a),d=(a-1)/(1+a)
   let seed=draw()||1,x1=0,x2=0,y1=0,y2=0,rise=1,tail=gain
   const A=exp(-dt/attack),B=exp(-dt/decay)
   const end=min(out.length,round((start+7*decay)*rate))
   for(let i=round(start*rate);i<end;i++){
     seed^=seed<<13
     seed^=seed>>>17
     seed^=seed<<5
     const x=seed/2147483648
     const y=k*(x-x2)+c*y1+d*y2
     out[i]+=y*(1-rise)*tail
     rise*=A
     tail*=B
     x2=x1
     x1=x
     y2=y1
     y1=y
   }
 }

 // Damped modes excited by the boot and the structure. A small chirp is
 // used only for the short pressure releases in water.
 function mode(start,hz,decay,gain,sweep=0){
   const phase=rand()*tau,inc=tau*hz*dt,delta=inc*sweep*dt/decay
   let angle=phase,step=inc,tail=gain,rise=1
   const A=exp(-dt/min(.002,decay*.16)),B=exp(-dt/decay)
   const end=min(out.length,round((start+7*decay)*rate))
   for(let i=round(start*rate);i<end;i++){
     out[i]+=sin(angle)*tail*(1-rise)
     tail*=B
     rise*=A
     angle+=step
     step+=delta
   }
 }

 // Broken grains arrive in small groups under the advancing contact patch.
 function grains(start,span,n,hz,gain,wet){
   for(let j=0;j<n;j++){
     const t=start+span*rand()**1.53
     const f=hz*vary(.62),strength=gain*(.24+.76*rand()**2)
     const decay=.0016+.0047*rand()
     burst(t,.00034,decay,f,1.3+rand(),strength)
     if(wet&&rand()<.48)mode(t,f*.61,decay*1.43,strength*1.62,.15)
     if(!wet&&rand()<.54)burst(t+.0009+rand()*.003,.0002,decay*.6,f*1.54,1.8,strength*.6)
   }
 }

 const snow=material==='snow',wet=material==='slush'
 const soft=snow||wet
 // Heel, then ball of the foot. The same sole is present on every surface.
 for(const [t,g] of [[.003,1],[toe,load]]){
   const amp=g*vary(.1)
   burst(t,soft?.015:.004,.043,119*shoe,1.06,amp*(soft?.168:.16))
   burst(t+.002,soft?.013:.003,.033,294*shoe,.92,amp*.094)
   burst(t+.001,.002,soft?.029:.017,870*vary(.24),.83,amp*(soft?.043:.071))
   mode(t,79*shoe,.037,.155*amp)
   if(!soft)burst(t,.0013,.008,2300*shoe,.84,.043*amp)
 }
 if(material==='wood'){
   // Short inharmonic board response. Keep each board's tuning for both hits.
   const board=vary(.08)
   for(const [f,d,a] of [[104,.069,.235],[182,.049,.21],[312,.042,.164],
                          [485,.031,.145],[809,.024,.114],[1241,.016,.078]]){
     const hz=f*board*vary(.023)
     mode(.004,hz,d,a*vary(.28))
     mode(toe+.001,hz,d*.91,a*load*vary(.3))
   }
   burst(.004,.00085,.012,1920*shoe,1.35,.105)
   burst(toe+.016,.011,.047,593*shoe,1.8,.039)
   burst(release-.08,.035,.038,1470*shoe,1.45,.017)
 }else if(snow){
   // Damped compression, then several irregular brittle collapses and a
   // lighter, higher scuff when the toe leaves the compressed patch.
   burst(.003,.018,.087,480*shoe,1.24,.115)
   burst(.014,.019,.083,1720*vary(.17),1.46,.068)
   for(const t of [.012,toe*.63,toe+.028,toe+.081,release-.052,release]){
     const gain=t===release?.29:vary(.31)
     const f=1180*vary(.41)
     burst(t,.008,.032,f,2.8,.073*gain)
     grains(t,.067,31,2170,.086*gain,false)
   }
   burst(release-.065,.031,.048,1820*shoe,1.68,.033)
 }else if(wet){
   // Saturated snow: displaced water, muffled compression and tacky lift.
   burst(.009,.013,.067,577*shoe,.79,.091)
   burst(toe,.01,.063,1150*shoe,1.23,.084)
   grains(.012,.087,32,1580,.099,true)
   grains(toe,.149,51,2420,.078,true)
   burst(release-.052,.021,.043,532*shoe,.86,.064)
   burst(release-.019,.015,.037,1360*shoe,1.23,.051)
   grains(release-.021,.095,23,1420,.065,true)
   for(let j=0;j<7;j++){
     const t=.045+.263*rand()
     mode(t,690+rand()*960,.006+rand()*.007,.052+rand()*.047,.14+.26*rand())
   }
 }else if(material==='sett'){
   // Wet setts at the canal crossing: a hard, short response, a small
   // secondary contact across a joint and the shoe slipping off a wet edge.
   const joint=.011+rand()*.021
   burst(.002,.00065,.014,1460*shoe,1.14,.137)
   burst(joint,.0008,.011,2020*vary(.17),1.53,.074)
   mode(.004,387*vary(.08),.018,.153)
   mode(.004,724*vary(.08),.011,.111)
   mode(joint,975*vary(.14),.009,.091)
   burst(toe,.002,.023,647*shoe,1.12,.098)
   grains(toe,.054,12,2010,.061,true)
   burst(release-.088,.023,.042,1960*shoe,1.45,.026)
   grains(release-.045,.064,8,2320,.042,true)
 }else{
   // The Deai-bashi walkway has a resurfaced slab. Use the same gritty
   // contact as the street with less free water and a low structural tail.
   const bridge=material==='bridge'
   grains(.006,.046,17,3230,.061,false)
   burst(toe+.013,.011,.048,1650*shoe,.82,bridge?.029:.051)
   burst(release-.075,.026,.043,2440*shoe,1.19,bridge?.012:.028)
   if(bridge){
     mode(.004,65*vary(.04),.092,.182)
     burst(.01,.012,.094,135,2.3,.093)
     mode(toe,139*shoe,.043,.095)
   }else{
     grains(toe,.047,15,2870,.054,true)
     grains(release-.049,.084,10,2270,.032,true)
   }
 }
 // Low-level fabric and sole movement in the swing after toe-off.
 const swish=release+.01+rand()*.026
 burst(swish,.034,.064,430*vary(.32),.92,soft?.014:.023)
 burst(swish+.018,.025,.052,1510*vary(.36),1.25,soft?.007:.011)
 // Remove subsonic drift, taper the tail, then retain relative surface levels.
 const pole=exp(-tau*29*dt)
 let dc=0,highest=0
 for(let i=0;i<out.length;i++){
   dc+=(1-pole)*(out[i]-dc)
   out[i]=(out[i]-dc)*min(1,(out.length-1-i)*dt/.025)
   highest=max(highest,abs(out[i]))
 }
 const gain=peak/highest
 for(let i=0;i<out.length;i++)out[i]*=gain
 return out
}

const surfaces=['bridge','asphalt','slush','snow','wood','sett']
function samples(rate) {
  return Object.fromEntries(surfaces.map(m=>[m,Array.from({length:8},(_,v)=>footstep(rate,m,v))]))
}

// Surface estimates from the current static R1.10 recipe. No snow state writes.
function surface(D,line,d) {
  if(line==='porch'){
    if(d>=15.10483)return 'wood'
    if(d<1.7167)return 'sett'
    return 'snow'
  }
  if(line==='museum'||line==='house'){
    // Same half-widths as approaches.mjs, wet plough residue across the lip.
    const edge=line==='museum'?2.825:1.85
    return d<edge-.48?'asphalt':d<edge+.31?'slush':'snow'
  }
  if(d<D.marks[1])return 'bridge'
  if(d>=D.marks[5]&&d<D.marks[7])return 'snow'
  if(Math.abs(d-D.marks[5])<2||Math.abs(d-D.marks[7])<2||Math.abs(d-D.marks[1])<2)return 'slush'
  return 'asphalt'
}

function spatial(field,x,y,heading){
  const {wind,river,water}=field(x,y)
  const wet=[0,0],pan=[0,0]
  for(let i=0;i<Math.min(2,water.length);i++){
    const dx=water[i].x-x,dy=water[i].y-y
    const radius=Math.hypot(dx,dy,1.9)
    // Heading clockwise from north. Project the source onto listener's right.
    pan[i]=(dx*Math.cos(heading)-dy*Math.sin(heading))/radius
    const front=(dx*Math.sin(heading)+dy*Math.cos(heading))/radius
    wet[i]=water[i].gain*(.9+.1*front)
  }
  return {wind,river,wet,pan}
}

function listener(D) {
  const field=makeAcoustics(D)
  let phase=.45, serial=0, strideScale=1, last='', seed=161214, prev=-1
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  return ({line,d,x,y,heading,level,delta=0,speed=1,seek=false})=>{
    const state=spatial(field,x,y,heading)
    state.level=level
    if(seek||last!==line){phase=.45;strideScale=1}
    last=line
    if(!seek&&delta!==0){
      const material=surface(D,line,d)
      const stride=line==='porch'&&d>14?.34:line==='main'?.745:.598
      // At time-lapse speeds retain walking cadence and drop skipped contacts.
      phase+=Math.abs(delta)/(stride*strideScale*Math.max(1,speed))
      if(phase>=1){
        phase%=1
        const variant=(prev+1+Math.floor(rand()*7))%8
        prev=variant
        strideScale=.93+.14*rand()
        state.step={material,variant,side:serial++%2?-1:1,weight:(.81+.26*rand())*({bridge:.82,snow:.80,wood:.86}[material]||1)}
      }
    }
    return state
  }
}
// The audio thread owns synthesis, smoothing and voice lifetimes. Main thread
// messages carry only the latest spatial sample and one optional real contact.
const sound = (()=>{
  const button=$('sound'), volume=$('volume'), status=$('soundStatus')
  const locate=listener(D)
  let context, output, on=false, timer, movement=0, seek=true, failed=false
  function pose(){
    if(!on||!output)return
    const [x,y]=at(distance)
    const line=branch===walks.porch?'porch':branch===walks.museum?'museum':branch===walks.house?'house':'main'
    const state=locate({line,x,y,d:distance,heading:bearing(distance)+yaw,
      delta:mode==='walk'?movement:0,speed:rate*(keys.has('ShiftLeft')?2:1),seek,
      level:(mode==='walk'?1:.35)*Number(volume.value)/100})
    movement=0;seek=false
    output.port.postMessage(state)
  }
  function failedAudio(e){
    console.error(e);failed=true;on=false
    button.disabled=true;button.textContent='Без звука'
    button.classList.remove('on');button.setAttribute('aria-pressed','false')
    status.textContent='Звук недоступен. Откройте прогулку по HTTPS в браузере с AudioWorklet.'
    button.title=status.textContent
    if(context)context.close().catch(()=>{})
  }
  function sync(){
    if(failed)return
    const active=on&&context.state==='running'
    button.setAttribute('aria-pressed',String(active));button.classList.toggle('on',active)
    status.textContent=active?'Включён пространственный звук':'Звук выключен'
    button.title=(active?'Выключить':'Включить')+' звук · V'
  }
  function suspend(){
    if(!output)return
    on=false;sync()
    output.port.postMessage({wind:0,river:0,level:0,wet:[0,0],pan:[0,0]})
    timer=setTimeout(()=>{if(!on&&!failed)context.suspend().catch(failedAudio)},300)
  }
  async function enable(){
    clearTimeout(timer)
    if(!context){
      context=new AudioContext({latencyHint:'interactive'})
      context.onstatechange=sync
    }
    await context.resume()
    if(!output){
      const url=URL.createObjectURL(new Blob(["// R1.11 \u2022 stereo synthesis. No wall clock, I/O or Web Audio dependency.\n// The same sample kernel runs in the offline master and the derivative worklet.\nconst mix = Object.freeze({\n  seed:161214, wind:.039, river:.064, stream:.098, boots:.52, room:.12,\n  glideMs:85, master:.92, ceiling:.86\n})\n\n// Unity-RMS band from a difference of correlated low passes driven by U[-1,1].\nfunction band(rate, low, high) {\n  const a=1-Math.exp(-2*Math.PI*low/rate), b=1-Math.exp(-2*Math.PI*high/rate)\n  const scale=Math.sqrt(3/(a/(2-a)+b/(2-b)-2*a*b/(a+b-a*b)))\n  let slow=0, fast=0\n  return v=>{\n    slow+=a*(v-slow)\n    fast+=b*(v-fast)\n    return (fast-slow)*scale\n  }\n}\n\nfunction randomStream(seed) {\n  let n=seed|0\n  return ()=>{\n    n^=n<<13; n^=n>>>17; n^=n<<5\n    return (n>>>0)/2147483648-1\n  }\n}\n\n// C1 interpolation between successive gusts, never a repeated loop.\nfunction swell(rate, seconds, random) {\n  let a=random(), b=random(), f=0, df=1/(rate*seconds)\n  return ()=>{\n    if((f+=df)>=1){ f-=1; a=b; b=random(); df=1/(rate*seconds*(1+.44*random())) }\n    return a+(b-a)*f*f*(3-2*f)\n  }\n}\n\nfunction ripple(rate, random) {\n  let remaining=0,t=0,hz=0,duration=0,phase=0,amplitude=0\n  return agitation=>{\n    if(--remaining<=0){\n      const size=(random()+1)*.5\n      hz=(370+2450*size*size)/rate\n      duration=rate*(.054-.036*size)\n      amplitude=(.15+.85*random()**4)*(.82-.3*size)\n      remaining=rate*(.011+.14*random()**2)/(1+.39*agitation)\n      t=phase=0\n    }\n    if(t>=1)return 0\n    t+=1/duration\n    phase+=hz*(1+.19*t)\n    return amplitude*Math.sin(2*Math.PI*phase)*(1-t)**3*Math.min(1,t*20)\n  }\n}\n\n// Broad, partly coherent air and river. The stream is a narrower, separate source.\nfunction ambience(rate, seed) {\n  const random=randomStream(seed)\n  const trunk=band(rate,45,230), needles=band(rate,520,2400)\n  const roll=band(rate,76,390), rush=band(rate,510,3100)\n  const flicker=swell(rate,.57,random)\n  return (gale, wind, river, flow)=>{\n    const flutter=flicker()\n    const air=trunk(random())*(.62+.23*gale+.07*flutter)\n      +needles(random())*(.115+.084*gale+.032*flutter)*(.25+.75*wind)\n    const current=roll(random())*(.52+.08*flow)\n      +rush(random())*(.33+.046*flutter+.037*flow)\n    return mix.wind*wind*air+mix.river*river*current\n  }\n}\n\nfunction brook(rate,seed) {\n  const random=randomStream(seed), gurgle=band(rate,190,840), splash=band(rate,930,5000)\n  const surface=swell(rate,.16,random), glint=swell(rate,.049,random)\n  const bubbles=Array.from({length:5},()=>ripple(rate,random))\n  return flow=>{\n    const eddy=surface(), flash=glint()\n    let v=gurgle(random())*(.315+.095*eddy+.04*flow)+splash(random())*(.185+.073*flash+.062*flow)\n    for(let i=0;i<bubbles.length;i++)v+=2.08*bubbles[i](eddy)\n    return v\n  }\n}\n\n// A fractional interaural delay and a gentle far-ear high cut. Stereo approximation.\nfunction ear(rate, sign) {\n  const history=new Float32Array(Math.ceil(.001*rate)+3)\n  const cutoff=1-Math.exp(-2*Math.PI*1750/rate)\n  let cursor=0, lp=0\n  return (sample,pan)=>{\n    const side=sign*pan, far=Math.max(0,-side)\n    const lag=.00057*rate*far, delay=Math.floor(lag)\n    history[cursor]=sample\n    const j=(cursor+history.length-delay)%history.length\n    const delayed=history[j]+(lag-delay)*(history[(j+history.length-1)%history.length]-history[j])\n    cursor=(cursor+1)%history.length\n    lp+=cutoff*(delayed-lp)\n    return (delayed+.76*far*(lp-delayed))*Math.sqrt(1+.80*side)\n  }\n}\n\nfunction createMixer(rate, bank, seed=mix.seed) {\n  const left=ambience(rate,seed+164), right=ambience(rate,seed+321), common=ambience(rate,seed)\n  const rnd=randomStream(seed+599), slow=swell(rate,4.2,rnd), fast=swell(rate,1.19,rnd)\n  const surge=swell(rate,.81,rnd), current=swell(rate,.36,rnd)\n  const streams=[brook(rate,seed+1225),brook(rate,seed+4254)]\n  const ears=Array.from({length:4},(_,i)=>ear(rate,i%2?1:-1))\n  const stepVoices=Array.from({length:5},()=>({clip:null}))\n  const taps=new Float32Array(Math.round(rate*.047))\n  const early=Math.round(rate*.018)\n  const slew=1-Math.exp(-1000/(mix.glideMs*rate))\n  let target={wind:0,river:0,level:0,wet:[0,0],pan:[0,0]}\n  let wind=0,river=0,gain=0,l=0,r=0,px=0,py=0,cursor=0,voice=0\n  function control(state) {\n    target=state\n    if(state.step){\n      const {material,variant,side,weight}=state.step\n      const slot=stepVoices[voice++%stepVoices.length]\n      slot.clip=bank[material][variant]\n      slot.index=0;slot.side=side;slot.weight=weight\n    }\n  }\n  function render(L,R) {\n    for(let i=0;i<L.length;i++){\n      wind+=slew*(target.wind-wind)\n      river+=slew*(target.river-river)\n      l+=slew*(target.wet[0]-l); r+=slew*(target.wet[1]-r)\n      px+=slew*(target.pan[0]-px); py+=slew*(target.pan[1]-py)\n      gain+=slew*3*(target.level-gain)\n      const gale=.75*slow()+.49*fast(), flow=surge(), eddy=current()\n      const bed=common(gale,wind,river,flow)*.69\n      const a=streams[0](eddy)*l*mix.stream,b=streams[1](eddy)*r*mix.stream\n      let sum=0,diff=0\n      for(let j=0;j<stepVoices.length;j++){\n        const s=stepVoices[j]\n        if(!s.clip)continue\n        const v=s.clip[s.index++]*s.weight*mix.boots\n        if(s.index>=s.clip.length)s.clip=null\n        sum+=v;diff+=v*s.side*.115\n      }\n      const echo=mix.room*(1-.82*wind)\n      const tap1=taps[(cursor+early)%taps.length],tap2=taps[cursor]\n      taps[cursor]=sum;cursor=(cursor+1)%taps.length\n      const mid=bed+sum\n      const x=mid+.72*left(gale,wind,river,flow)+ears[0](a,px)+ears[2](b,py)-diff+echo*(tap1+.48*tap2)\n      const y=mid+.72*right(gale,wind,river,flow)+ears[1](a,px)+ears[3](b,py)+diff+echo*(tap2+.48*tap1)\n      L[i]=mix.ceiling*Math.tanh(gain*mix.master*x/mix.ceiling)\n      R[i]=mix.ceiling*Math.tanh(gain*mix.master*y/mix.ceiling)\n    }\n  }\n  return {control,render}\n}\nclass Ogimachi extends AudioWorkletProcessor {\n  constructor(options){\n    super()\n    this.dsp=createMixer(sampleRate,options.processorOptions.bank)\n    this.port.onmessage=e=>this.dsp.control(e.data)\n    this.reported=false\n  }\n  process(inputs,outputs){\n    const [left,right]=outputs[0]\n    this.dsp.render(left,right)\n    if(!this.reported&&Math.abs(left[0])+Math.abs(right[0])>.001){\n      this.reported=true\n      this.port.postMessage('signal')\n    }\n    return true\n  }\n}\nregisterProcessor('ogimachi',Ogimachi)\n"],{type:'text/javascript'}))
      try{await context.audioWorklet.addModule(url)}finally{URL.revokeObjectURL(url)}
      const bank={}
      for(const m of surfaces){
        bank[m]=Array.from({length:8},(_,v)=>footstep(context.sampleRate,m,v))
        await new Promise(resolve=>setTimeout(resolve,0))
      }
      output=new AudioWorkletNode(context,'ogimachi',{numberOfInputs:0,numberOfOutputs:1,
        outputChannelCount:[2],processorOptions:{bank}})
      output.onprocessorerror=failedAudio
      output.port.onmessage=e=>{
        if(e.data==='signal')$('audioNote').textContent='Стерео · '+(context.sampleRate/1000).toLocaleString('ru')+' кГц · синтез'
      }
      output.connect(context.destination)
    }
    on=true;movement=0;seek=true
    if(document.hidden){suspend();return}
    sync();pose()
  }
  button.onclick=async()=>{
    if(on&&context.state==='running'){suspend();return}
    button.disabled=true;button.setAttribute('aria-busy','true')
    try{await enable()}catch(e){failedAudio(e)}
    finally{button.disabled=failed;button.removeAttribute('aria-busy')}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&on)suspend()})
  addEventListener('pagehide',()=>{if(on)suspend()})
  volume.oninput=pose
  return {pose,move:ds=>{movement=ds},jump:()=>{movement=0;seek=true}}
})()

return sound
})()
 onresize=resize;resize();resetMap();lighting();switchMode('aerial')
 const view=location.hash.slice(1)
 if(Object.hasOwn(walks,view))toLane(view)
 if(view==='plan')switchMode('plan')
 if(view==='bridge'){go(0);switchMode('walk')}
 if(view==='street'){go(3);switchMode('walk')}
 if(view==='wada'){go(4);switchMode('walk')}
 if(view==='lookout'){go(6);switchMode('walk')}
 let last=performance.now()
 function frame(now){
    const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now
    const input=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))
    if(playing||input)advance((playing?1:input)*dt*(shortWalk?(distance>14?.68:1.04):1.55)*rate*(keys.has('ShiftLeft')?2:1))
    if(dirty){render();dirty=false}
    requestAnimationFrame(frame)
 }
 render()
 document.body.classList.remove('pending')
 $('loading').hidden=true
 requestAnimationFrame(frame)
}

main().catch(error=>{
  console.error(error)
  document.body.classList.add('pending')
  $('loading').hidden=false
  $('loading').querySelector('span').textContent='Не удалось открыть 3D. Проверьте соединение и поддержку WebGL 2.'
  const link=document.createElement('a')
  link.href='./gallery.html'
  link.textContent='Открыть галерею'
  $('loading').querySelector('span').append(document.createElement('br'),link)
})
