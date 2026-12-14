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
 function stop(){playing=false;$('go').textContent='▶　Идти'}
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
    selected=-1
    distance=Math.max(0,Math.min(total,distance+ds));if(distance>=total&&shortWalk){stop();yaw=0;pitch=-.08}else if(distance>=total){stop();yaw=Math.atan2(-142,-470)-bearing(distance);pitch=-.19}
    update()
 }
 addEventListener('keydown',e=>{
    if(e.target.type==='range'&&e.code.startsWith('Arrow'))return
    if(e.ctrlKey||e.altKey||e.metaKey)return
    keys.add(e.code);if(e.repeat)return
    if(e.code==='KeyG')togglePlay()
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
