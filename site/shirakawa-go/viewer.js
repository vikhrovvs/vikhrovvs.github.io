// R1.18 full web derivative, seven indexed surfaces in ENU metres.
function unpackEave(T,buffer){
 if(buffer.byteLength!==9975424||new DataView(buffer).getUint32(0)!==0x57313138)
   throw Error('Unexpected west eave')
 const layers=['mantle','reed','reed','reed','ice','reed','wood']
 let offset=4,count=0
 const pieces=layers.map((layer,i)=>{
   const [n,k]=new Uint32Array(buffer,offset,2)
   offset+=8
   const positions=new Float32Array(buffer,offset,3*n)
   offset+=12*n
   const ids=new Uint32Array(buffer,offset,k)
   offset+=4*k
   for(let j=1;j<k;j++)ids[j]+=ids[j-1]
   const rgb=new Uint8Array(buffer,offset,3*n)
   const colors=Float32Array.from(rgb,v=>(v/255)**2)
   offset=(offset+3*n+3)&~3
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(positions,3))
   g.setAttribute('color',new T.BufferAttribute(colors,3))
   g.setIndex(new T.BufferAttribute(ids,1))
   g.computeVertexNormals()
   const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:i===2||i===6})
   const mesh=new T.Mesh(g,mat)
   mesh.name=layer
   mesh.userData.eave118=i
   mesh.castShadow=mesh.receiveShadow=true
   count+=k/3
   return mesh
 })
 if(count!==444216||offset!==buffer.byteLength)throw Error('Incomplete west eave')
 return pieces
}

async function fetchEave(T,compact){
 if(compact||!globalThis.DecompressionStream)return null
 try{
   const r=await fetch('./eave-118.bin')
   if(!r.ok)throw Error('West eave HTTP '+r.status)
   const decoded=r.body.pipeThrough(new DecompressionStream('gzip'))
   return unpackEave(T,await new Response(decoded).arrayBuffer())
 }catch(e){
   console.warn('Using compact west eave',e)
   return null
 }
}

// R1.16 • ENU metres. Only the derived Three.js viewer uses this pass.
// The original shoreline, walking surfaces and snow geometry are unchanged.
const types=['pond','river','channel','stream']
const sat=x=>Math.max(0,Math.min(1,x))
function nearest(points,x,y,closed=false){
  let best=Infinity,dx=0,dy=1,across=0
  for(let i=closed?0:1;i<points.length;i++){
    const [a,b]=points[i?i-1:points.length-1],u=points[i][0]-a,v=points[i][1]-b
    const l=u*u+v*v
    if(l<1e-10)continue
    const t=sat(((x-a)*u+(y-b)*v)/l)
    const d=(x-a-u*t)**2+(y-b-v*t)**2
    if(d>=best)continue
    best=d;dx=u/Math.sqrt(l);dy=v/Math.sqrt(l);across=dx*(y-b)-dy*(x-a)
  }
  return {distance:Math.sqrt(best),dx,dy,across}
}

// Approximate bed depth for the Shō, sampled in plan so large triangles
// spanning opposite banks do not interpolate a constant depth of zero.
function riverAtlas(T,D){
  const paths=D.river.map(o=>o.p),all=paths.flat()
  const x0=Math.floor(Math.min(...all.map(p=>p[0])))-4,y0=Math.floor(Math.min(...all.map(p=>p[1])))-4
  const w=Math.ceil((Math.max(...all.map(p=>p[0]))+4-x0)/2),h=Math.ceil((Math.max(...all.map(p=>p[1]))+4-y0)/2)
  const data=new Uint8Array(w*h).fill(255)
  for(const path of paths)for(let k=1;k<path.length;k++){
    const [x,y]=path[k-1],[a,b]=path[k],dx=a-x,dy=b-y,l=dx*dx+dy*dy
    if(l<1e-9)continue
    const i0=Math.max(0,Math.floor((Math.min(x,a)-x0-32)/2)),i1=Math.min(w,Math.ceil((Math.max(x,a)-x0+32)/2))
    const j0=Math.max(0,Math.floor((Math.min(y,b)-y0-32)/2)),j1=Math.min(h,Math.ceil((Math.max(y,b)-y0+32)/2))
    for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
      const u=x0+2*i+1-x,v=y0+2*j+1-y,t=sat((u*dx+v*dy)/l)
      const d=Math.sqrt((u-dx*t)**2+(v-dy*t)**2)
      data[j*w+i]=Math.min(data[j*w+i],Math.round(d*8))
    }
  }
  const tex=new T.DataTexture(data,w,h,T.RedFormat)
  tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true
  return {tex,bounds:new T.Vector4(x0,y0,2*w,2*h)}
}

function prepareWater(T,world,D){
  const meshes=world.children.filter(o=>o.isMesh&&types.includes(o.name))
  const banks=[],places=[],table=new Map(),edges=[]
  for(const f of D.ponds){
    const z=D.detail.ponds[f.id]
    if(z===undefined)continue
    for(let i=0;i<f.p.length;i++){
      const a=f.p[i],b=f.p[(i+1)%f.p.length]
      edges.push(new T.Vector4(...a,...b))
    }
    banks.push({z,p:f.p})
  }
  const reaches=D.channels.map(c=>({p:c.stations,r:c.width_m/2}))
  for(const mesh of meshes){
    const geometry=mesh.geometry,position=geometry.attributes.position
    const kind=types.indexOf(mesh.name)
    const packed=new Float32Array(position.count*4)
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      let dx=.28,dy=.96,side=1
      if(kind===0){
        side=banks.some(p=>Math.abs(p.z-z)<.002)?1:-1
      }else if(kind===2||kind===3){
        let best=Infinity
        for(const c of kind===2?reaches:D.streams){
          const n=nearest(c.p,x,y)
          if(n.distance>=best)continue
          best=n.distance;dx=n.dx;dy=n.dy;side=n.across/(c.r||1.9)
        }
      }
      packed.set([kind,dx,dy,side],i*4)
      // A low-cost visibility proxy independent of the scene's batching.
      if(i%3===2){
        const a=new T.Vector3().fromBufferAttribute(position,i-2),b=new T.Vector3().fromBufferAttribute(position,i-1)
        const c=new T.Vector3(x,y,z),mid=a.clone().add(b).add(c).multiplyScalar(1/3)
        const r=Math.max(a.distanceTo(mid),b.distanceTo(mid),c.distanceTo(mid))
        const key=kind+'|'+Math.floor(mid.x/5)+'|'+Math.floor(mid.y/5)
        let sample=table.get(key)
        if(!sample){
          sample={kind,bound:new T.Sphere(mid,r)}
          places.push(sample);table.set(key,sample)
        }else sample.bound.union(new T.Sphere(mid,r))
      }
    }
    geometry.setAttribute('flow',new T.BufferAttribute(packed,4))
    mesh.receiveShadow=false
  }
  return {meshes,places,edges}
}

// Reflect the eye and the forward vector in a horizontal water plane.
// The oblique near plane discards terrain and objects below that surface.
function mirrorView(T,camera,mirror,z){
  const dir=camera.getWorldDirection(new T.Vector3())
  mirror.position.copy(camera.position)
  mirror.position.z=2*z-camera.position.z
  dir.z=-dir.z
  mirror.up.set(0,0,-1)
  mirror.lookAt(dir.add(mirror.position))
  mirror.updateMatrixWorld()
  const plane=new T.Plane(new T.Vector3(0,0,1),-z+.012).applyMatrix4(mirror.matrixWorldInverse)
  const clip=new T.Vector4(...plane.normal,plane.constant)
  const corner=new T.Vector4(Math.sign(clip.x)||1,Math.sign(clip.y)||1,1,1).applyMatrix4(camera.projectionMatrixInverse)
  const denom=clip.dot(corner)
  if(denom<=1e-5)return false
  clip.multiplyScalar(2/denom)
  mirror.projectionMatrix.copy(camera.projectionMatrix)
  const e=mirror.projectionMatrix.elements
  e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w
  mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
  return true
}

function installWater(T,world,D,renderer,sky,overlays){
  const {meshes,places,edges}=prepareWater(T,world,D)
  const shore=world.children.filter(o=>o.isMesh&&o.name==='bankRock')
  const old=meshes.concat(shore).map(o=>o.material)
  const stone=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:47,specular:0x5b6b74})
  stone.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 rock; varying float level; attribute float waterline;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n rock=position; level=waterline;')
    s.fragmentShader='varying vec3 rock; varying float level;\n'+s.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float grain=.5+.24*sin(dot(rock,vec3(84.,-42.,21.)))+.26*cos(dot(rock,vec3(70.,35.,29.)));
      float wetness=1.-smoothstep(.0,.125,rock.z-level+.036*grain);
      diffuseColor.rgb*=mix(.85+.26*grain,.32+.14*grain,wetness);`)
      .replace('#include <specularmap_fragment>','#include <specularmap_fragment>\n specularStrength*=.022+.86*wetness;')
  }
  for(const rock of shore)rock.material=stone
  const mirror=new T.PerspectiveCamera(),vp=new T.Matrix4(),frustum=new T.Frustum()
  const atlas=riverAtlas(T,D),size=new T.Vector2()
  const target=new T.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true
  })
  const uniforms={
    seconds:{value:0},day:{value:0},bankMap:{value:atlas.tex},mapBox:{value:atlas.bounds},
    bankEdges:{value:edges},mirrorMap:{value:target.texture},mirrorVP:{value:new T.Matrix4()},
    planeHeight:{value:0},quality:{value:0},fogColor:{value:world.fog.color},fogDensity:{value:0},
    lampPos:{value:new T.Vector3(...D.spur.lamp)},zenith:sky.material.uniforms.zenith
  }
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader,fragmentShader,
    defines:{BANK_EDGES:edges.length}})
  for(const mesh of meshes)mesh.material=mat
  let enabled=true,animated=false
  const saved=[]
  for(const o of world.children)if(o.name==='glint')o.visible=false
  function refresh(cam){
    cam.updateMatrixWorld()
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    frustum.setFromProjectionMatrix(vp)
    let score=Infinity,best=null,near=Infinity
    const ahead=cam.getWorldDirection(new T.Vector3()),delta=new T.Vector3()
    for(const {bound,kind} of places){
      if(!frustum.intersectsSphere(bound))continue
      const d=delta.subVectors(bound.center,cam.position).length()
      near=Math.min(near,d-bound.radius)
      if(cam.position.z<bound.center.z+.04)continue
      const rank=(d+3)*(1+3*(1-delta.dot(ahead)/Math.max(d,.001)))*(kind===0?.8:1)
      if(rank<score){score=rank;best=bound.center}
    }
    animated=near<135
    uniforms.quality.value=0
    if(!best||near>=220)return
    const z=best.z
    if(!mirrorView(T,cam,mirror,z))return
    renderer.getDrawingBufferSize(size)
    const scale=Math.min(1,(D.compact?800:1600)/Math.max(size.x,size.y))
    target.setSize(Math.max(1,Math.round(size.x*scale)),Math.max(1,Math.round(size.y*scale)))
    uniforms.planeHeight.value=z
    uniforms.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const prior=renderer.getRenderTarget()
    const hidden=[...meshes,...overlays,...world.children.filter(o=>o.isPoints||o.name==='glint')]
    saved.length=0
    try{
      for(const o of hidden){saved.push(o.visible);o.visible=false}
      renderer.setRenderTarget(target)
      renderer.render(world,mirror)
      uniforms.quality.value=sat((220-near)/85)
    }finally{
      renderer.setRenderTarget(prior)
      // The directional shadow pass is independent of the reflected eye.
      hidden.forEach((o,i)=>o.visible=saved[i])
    }
  }
  return {
    set(enabledNext){
      enabled=enabledNext
      meshes.concat(shore).forEach((o,i)=>{o.material=enabled?(i<meshes.length?mat:stone):old[i]})
      for(const o of world.children)if(o.name==='glint')o.visible=!enabled
    },
    draw(cam,time,day,moved){
      if(!enabled)return
      uniforms.seconds.value=time;uniforms.day.value=day
      uniforms.fogDensity.value=world.fog.density
      if(moved)refresh(cam)
    },
    active:()=>enabled&&animated
  }
}

const vertexShader=`
attribute vec4 flow;
varying vec3 P;
varying vec4 reach;
void main(){
  P=position; reach=flow;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const fragmentShader=`
varying vec3 P;
varying vec4 reach;
uniform sampler2D mirrorMap,bankMap;
uniform mat4 mirrorVP;
uniform float planeHeight,quality,seconds,day,fogDensity;
uniform vec3 fogColor,zenith,lampPos;
uniform vec4 bankEdges[BANK_EDGES],mapBox;

float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
// Value and analytic gradient of a smooth noise field.
vec3 field(vec2 p){
  vec2 i=floor(p),f=fract(p),w=f*f*(3.-2.*f);
  float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+1.);
  float k=a-b-c+d;
  return vec3(a+(b-a)*w.x+(c-a)*w.y+k*w.x*w.y,
              (vec2(b-a,c-a)+k*w.yx)*6.*f*(1.-f));
}
float pondEdge(vec2 p){
  float d=100.;
  for(int i=0;i<BANK_EDGES;i++){
    vec2 a=bankEdges[i].xy,v=bankEdges[i].zw-a,x=p-a;
    vec2 r=x-v*clamp(dot(x,v)/max(dot(v,v),.000001),0.,1.);
    d=min(d,dot(r,r));
  }
  return sqrt(d);
}
float band(vec2 p){
  return 1.-smoothstep(.20,1.05,max(length(dFdx(p)),length(dFdy(p))));
}
void main(){
  vec3 eye=cameraPosition-P;
  float dist=length(eye);
  vec3 view=eye/max(dist,.0001);
  bool pond=reach.x<.5,river=abs(reach.x-1.)<.5;
  vec2 flow=normalize(reach.yz),across=vec2(-flow.y,flow.x);
  float edge=pond?(reach.w>0.?pondEdge(P.xy):3.):river?
    texture2D(bankMap,(P.xy-mapBox.xy)/mapBox.zw).r*31.875:
    max(0.,1.-abs(reach.w))*(reach.x>2.5?1.9:.48);
  float shoal=1.-smoothstep(.04,pond?1.65:river?10.:.34,edge);
  float speed=(pond?.037:river?.84:.40)*(1.-.55*shoal);
  // Do not shear the surface over long runs at changes of stream direction.
  float cycle=seconds*(pond?.047:.18),u=fract(cycle),v=fract(cycle+.5);
  vec2 drift=flow*speed/(pond?.047:.18);
  float blend=abs(2.*u-1.);
  vec2 base=P.xy;
  vec2 warp=field(base*.39).yz*.12;
  vec2 axis1=pond?vec2(.864,1.728):river?vec2(1.35,1.1):vec2(2.6,2.1);
  vec2 axis2=pond?vec2(2.16,9.12):river?vec2(4.,6.7):vec2(6.6,9.1);
  vec2 a=base+warp-drift*(u-.5),b=base+warp-drift*(v-.5);
  vec3 longWave=mix(field(a*axis1),field(b*axis1),blend);
  vec3 smallWave=mix(field(a*axis2),field(b*axis2),blend);
  vec2 wind=base*vec2(12.,17.)-vec2(.46,.22)*seconds;
  vec2 grain=field(wind).yz;
  vec2 grad=longWave.yz*vec2(.65,1.)*band(base*axis1)
           +smallWave.yz*vec2(.66,1.42)*band(base*axis2)
           +grain*.68*band(wind);
  float capillary=sin(dot(base,vec2(18.,34.))+4.*longWave.x-seconds*2.15);
  grad+=vec2(.27,.56)*capillary*band(wind*.67);
  float broken=smoothstep(.22,.67,longWave.x);
  grad*=mix(.53,1.24,broken)*(pond?.016:river?.045:.028);
  float crack=field(base*4.8).x*.065+field(base*1.35).x*.16;
  float ice=pond?1.-smoothstep(.44,.55,edge-crack*1.76):
    river?1.-smoothstep(.1,.45,edge-2.*crack):1.-smoothstep(.0,.034,edge-.16*crack);
  grad*=1.-ice*.91;
  vec3 N=normalize(vec3(-grad,1.));
  vec3 R=reflect(-view,N);
  float F=.02037+.97963*pow(1.-clamp(dot(view,N),0.,1.),5.);
  // Synthetic shallow bed. Beer-Lambert attenuation over a refracted path.
  float depth=(pond?.94:river?2.45:.44)*(1.-.94*shoal)+.04;
  vec3 ray=refract(-view,N,1./1.333);
  float path=depth/max(.35,-ray.z);
  vec2 bedXY=base+ray.xy*path;
  float grit=field(bedXY*14.).x;
  float gravel=smoothstep(.26,.64,field(bedXY*5.+grit*.3).x);
  vec3 bed=mix(vec3(.051,.055,.048),vec3(.20,.19,.15),gravel)*(.5+grit*.67);
  vec3 deep=pond?vec3(.014,.029,.036):river?vec3(.009,.031,.044):vec3(.009,.024,.024);
  vec3 baseColor=mix(deep,bed,exp(-vec3(6.,4.7,4.2)*path))*mix(.32,.90,day);
  vec3 sky=mix(fogColor,zenith,smoothstep(.0,.85,R.z));
  vec3 env=sky*(.42+.42*day);
  float lod=clamp(mix(1.38,2.65,smoothstep(.33,.68,longWave.x))+ice*2.+(river?1.15:0.)+smoothstep(20.,95.,dist),0.,5.);
  if(quality>0.){
    vec4 reflected=mirrorVP*vec4(P.xy,planeHeight,1.);
    vec2 uv=reflected.xy/max(.001,reflected.w)*.5+.5;
    vec2 n=mat2(viewMatrix[0].xy,viewMatrix[1].xy)*grad;
    // At low grazing angles the surface normal mainly shifts the vertical image.
    uv+=vec2(n.x*.39,-dot(grad,normalize(eye.xy+vec2(.0001)))*.68);
    vec2 inset=min(uv,1.-uv);
    float valid=smoothstep(0.,.042,min(inset.x,inset.y))*step(.001,reflected.w);
    float err=abs(planeHeight-P.z);
    valid*=1.-smoothstep(.18+.006*dist,1.55+.04*dist,err);
    vec3 scenery=textureLod(mirrorMap,clamp(uv,.001,.999),lod).rgb;
    env=mix(env,scenery,valid*quality);
  }
  float contact=smoothstep(pond?.48:.01,pond?1.7:river?3.:.17,edge);
  vec3 color=mix(baseColor,env,clamp(F*(1.12-.13*day)+.025,.0,1.));
  color=mix(color,deep*(.52+.55*day),.18+.12*shoal);
  color*=mix(.29,.9,contact);
  // Overcast fill on the shaded side of the pond. Keep the warm specular separate.
  color+=vec3(.010,.017,.024)*(.44+.56*day)*(pond?1.:.45)*contact;
  // Wada lantern. An elongated highlight broken by the surface slope.
  if(pond&&length(lampPos.xy-P.xy)<24.){
    vec3 L=normalize(lampPos-P);
    vec3 halfV=normalize(L+view);
    vec2 sep=halfV.xy-N.xy;
    float glint=exp(-dot(sep,sep)*680.);
    color+=vec3(1.,.38,.074)*glint*(.82-.51*day)*contact;
  }
  float sparkle=pow(max(0.,dot(R,normalize(vec3(-.54,-.255,.69)))),190.);
  color+=vec3(.71,.76,.82)*sparkle*day*.18;
  if(!pond){
    float churn=smoothstep(.71,.96,smallWave.x*.48+longWave.x*.52);
    color+=vec3(.16,.21,.23)*churn*(.05+.72*shoal)*band(base*axis2);
  }
  color=mix(color,mix(vec3(.032,.050,.079),vec3(.114,.162,.197),day)*(.64+.46*grit),ice*.84);
  float haze=1.-exp(-fogDensity*fogDensity*dist*dist);
  gl_FragColor=vec4(mix(color,fogColor,haze),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// Metric ENU. Heading is clockwise from north. Roll stays zero.
function freeCamera(grid, ground) {
  const {x0,y0,nx,ny,step}=grid
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
  const pose={x:0,y:0,z:0,heading:0,tilt:0,height:0}
  function place(x,y,z) {
    // Keep interpolation inside the DEM, including along its last row.
    pose.x=clamp(x,x0+step,x0+(nx-2)*step)
    pose.y=clamp(y,y0+step,y0+(ny-2)*step)
    const floor=ground(pose.x,pose.y)
    pose.z=Math.max(floor+1.65,Math.min(1500,z))
    pose.height=pose.z-floor
  }
  function reset([x,y,z],orbit,elevation,range) {
    const d=range*Math.cos(elevation)
    const east=x+Math.sin(orbit)*d,north=y+Math.cos(orbit)*d
    place(east,north,Math.max(z+range*Math.sin(elevation),ground(east,north)+6))
    pose.heading=Math.atan2(x-pose.x,y-pose.y)
    pose.tilt=Math.atan2(z-pose.z,Math.hypot(x-pose.x,y-pose.y))
  }
  function shot([x,y,z],[a,b,c]) {
    place(x,y,z)
    pose.heading=Math.atan2(a-x,b-y)
    pose.tilt=Math.atan2(c-pose.z,Math.hypot(a-x,b-y))
  }
  function look(dx,dy) {
    pose.heading+=dx*.0035
    pose.tilt=clamp(pose.tilt-dy*.0035,-1.55,1.55)
  }
  function move(forward,right,up) {
    const {x,y,z,heading,tilt}=pose
    const s=Math.sin(heading),c=Math.cos(heading),d=forward*Math.cos(tilt)
    place(x+d*s+right*c,y+d*c-right*s,z+forward*Math.sin(tilt)+up)
  }
  function tick(keys,dt) {
    const down=(a,b)=>Number(keys.has(a)||(b&&keys.has(b))||false)
    const f=down('KeyW','ArrowUp')-down('KeyS','ArrowDown')
    const r=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')
    const u=down('KeyE')-down('KeyQ')
    const n=Math.hypot(f,r,u)
    if(!n||dt<=0)return false
    // Fine control between houses, faster travel above the valley.
    const speed=clamp(5+pose.height*.36,6,63)*(down('ShiftLeft','ShiftRight')?3:1)
    const d=speed*dt/n
    move(f*d,r*d,u*d)
    return true
  }
  function target(distance=1) {
    const {x,y,z,heading,tilt}=pose,d=distance*Math.cos(tilt)
    return [x+d*Math.sin(heading),y+d*Math.cos(heading),z+distance*Math.sin(tilt)]
  }
  return {pose,reset,shot,look,move,tick,target}
}

const $=id=>document.getElementById(id)
async function load(path) {
  const response=await fetch(path)
  if(!response.ok) throw Error(path+' '+response.status)
  return response.json()
}
async function main(){
 const [T,{landscape},osm,terrain]=await Promise.all([
   import('./three.module.min.js'),import('./mesh.js?v=118'),
   load('./osm.json?v=118'),load('./landscape.json?v=110')
 ])
 const D={...terrain,...osm}
 D.compact=matchMedia('(pointer:coarse)').matches||navigator.deviceMemory<=4
 const fullEave=await fetchEave(T,D.compact)
 D.fullEave=Boolean(fullEave)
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
{
// R1.17. Per boulder: station fraction, radius, retained snow, phase,
// inset, exposed height, tilt, gravel count and ice. Rounded from the
// R1.17 Cycles layout (wada_shore.py, seed 171205), in ENU metres.
const shorelineGroups = [
  [
    [0.09,0.4,0.63,2.9662,0.4516,0.2279,0.1106,7,1],
    [0.24,0.56,0.52,2.1383,0.4007,0.3646,0.0313,3,0],
    [0.36,0.26,0,1.373,0.4668,0.1542,0.0598,8,1],
    [0.56,0.49,0.93,3.1463,0.4194,0.3162,-0.0529,4,1],
    [0.68,0.27,0.25,5.8509,0.4533,0.1596,0.1284,3,1],
    [0.76,0.43,0.72,4.4877,0.3475,0.2505,-0.0526,9,0],
    [0.855,0.52,0.56,1.1856,0.3935,0.3374,-0.1108,5,0],
    [0.91,0.31,0.14,1.2133,0.4538,0.1622,-0.1263,4,1]
  ],
  [
    [0.12,0.42,0.65,1.7792,0.4294,0.2418,0.133,7,1],
    [0.21,0.57,0.97,3.7311,0.4668,0.3148,-0.053,9,1],
    [0.29,0.28,0,5.1983,0.42,0.2097,0.1247,7,1],
    [0.48,0.44,0.53,5.6262,0.4435,0.2479,0.0627,9,0],
    [0.59,0.27,0.26,4.5466,0.401,0.1563,0.0065,9,1],
    [0.81,0.57,0.74,4.3658,0.4017,0.329,-0.0685,8,1],
    [0.89,0.36,0,5.0059,0.4272,0.212,0.0416,9,0]
  ],
  [
    [0.066,0.43,0.53,6.0247,0.3925,0.2729,-0.1567,9,1],
    [0.132,0.53,0.74,2.0997,0.3994,0.3708,0.1445,5,1],
    [0.193,0.24,0,2.2396,0.4629,0.125,0.1396,8,1],
    [0.337,0.46,0.74,4.8096,0.4005,0.2604,0.0534,5,0],
    [0.411,0.58,0.91,5.3897,0.4285,0.4098,-0.0367,8,1],
    [0.47,0.32,0.28,6.0242,0.4428,0.2169,-0.0548,9,0],
    [0.535,0.26,0,2.1502,0.3891,0.1571,0.0987,7,1],
    [0.643,0.56,0.76,2.2773,0.3714,0.3451,0.0202,4,1],
    [0.712,0.35,0.15,3.0239,0.3598,0.1748,0.0143,5,0],
    [0.891,0.45,0.82,0.7756,0.3921,0.2926,0.1532,3,0]
  ],
  [
    [0.121,0.47,0.54,0.3714,0.4545,0.265,-0.0886,8,1],
    [0.27,0.35,0.41,5.9571,0.3915,0.2591,-0.1059,6,1],
    [0.56,0.47,0.83,0.752,0.3645,0.339,0.1189,3,0],
    [0.674,0.32,0,5.2193,0.3849,0.2302,-0.0217,6,0],
    [0.78,0.58,0.51,5.5642,0.4364,0.3506,-0.1086,6,0],
    [0.88,0.29,0,6.1673,0.3869,0.1955,-0.1514,4,0]
  ]
]

// Retain the outer return, draw back only the water-facing edge of the
// underlying blanket. Reuse shared normals across the unindexed triangle soup.
function undercutPond(world){
 const obj=world.children.find(o=>o.name==='powder'&&o.geometry.attributes.position.count===73752)
 if(!obj||obj.userData.shore117)return
 const g=obj.geometry,pos=g.attributes.position,v=pos.array,normal=g.attributes.normal
 const n=260*84
 if(v[0]<113||v[0]>115||v[1]<-230||v[1]>-227)return
 const weights=[.64,.94,1,.97,.85,.58,.31,0,0,0,0,0,0,0,0]
 const lift=[0,0,.026,.057,.085,.097,.079,.053,.031,.011,0,0,0,0,0]
 const {sin,min,max,hypot}=Math
 for(let i=0;i<n;i+=84){
   for(let j=0;j<2;j++){
     const off=3*(i+42+j),x=v[off],y=v[off+1]
     const q=.52*sin(2.54*x+.39*y)+.31*sin(2.93*y+.7*x)+.17*sin(7.43*x-5.73*y)
     const amount=max(.02,min(.445,.235+.24*q))
     for(let k=0;k<10;k++)for(const p of (j?[1,2,3]:[0,4,5])){
       const idx=3*(i+k*6+p),r=k+(p>=2&&p<=4?1:0)
       v[idx]+=amount*weights[r]*(x-v[idx])
       v[idx+1]+=amount*weights[r]*(y-v[idx+1])
       v[idx+2]+=q*lift[r]
     }
   }
 }
 const sums=new Map(),refs=[]
 for(let i=0;i<n*3;i+=9){
   const a=v[i+3]-v[i],b=v[i+4]-v[i+1],c=v[i+5]-v[i+2]
   const d=v[i+6]-v[i],e=v[i+7]-v[i+1],f=v[i+8]-v[i+2]
   const x=b*f-c*e,y=c*d-a*f,z=a*e-b*d
   for(let j=i;j<i+9;j+=3){
     const key=v[j]+','+v[j+1]+','+v[j+2]
     let w=sums.get(key)
     if(!w){w=[0,0,0];sums.set(key,w)}
     w[0]+=x;w[1]+=y;w[2]+=z;refs.push(w)
   }
 }
 for(let i=0;i<n;i++){
   const [x,y,z]=refs[i],r=hypot(x,y,z)||1
   normal.setXYZ(i,x/r,y/r,z/r)
 }
 pos.needsUpdate=normal.needsUpdate=true
 g.computeBoundingBox();g.computeBoundingSphere()
 obj.userData.shore117=true
}

function addShore(T,world,D,ground){
 const pond=D.ponds.find(o=>o.id===586014673),level=D.detail.ponds[586014673]
 if(!pond||!Number.isFinite(level))return []
 const existing=world.children.filter(o=>o.userData.wadaShore117)
 if(existing.length)return existing
 undercutPond(world)
 const {sin,cos,hypot,PI,max}=Math
 let state=171205
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const types=['stone','ice','snow'],bins=types.map(()=>({p:[],c:[],indices:[]}))
 const palette=[0x302e29,0x423e36,0x484946,0x3e3930,0x53504a]
 const color=new T.Color()
 for(let k=0;k<4;k++){
   const [x,y]=pond.p[k],[u,v]=pond.p[(k+1)%4]
   const L=hypot(u-x,v-y),dx=(u-x)/L,dy=(v-y)/L
   function point(bin,s,r,z,c,f){
     bin.p.push(x+dx*s+dy*r,y+dy*s-dx*r,level+z)
     color.setHex(c).multiplyScalar(f)
     bin.c.push(color.r,color.g,color.b)
   }
   function lump(type,s,r,z,w,d,b,h,tilt,phase,n){
     const bin=bins[type],base=bin.p.length/3,idx=bin.indices
     const c=type===2?0xe6eef7:palette[Math.floor(rand()*palette.length)]
     const profile=type===2?[[-.84,.45],[-.53,.81],[-.18,.98],[.09,1],[.42,.94],[.71,.81],[.91,.54]]:
                              [[-.95,.28],[-.67,.76],[-.28,.97],[.12,1],[.62,.85],[.91,.53]]
     point(bin,s,r,z-b,c,.5)
     let off
     for(const [f,t] of profile){
       off=bin.p.length/3
       for(let i=0;i<n;i++){
         const a=-2*PI*i/n
         const rr=t*(1+.082*sin(3*a+phase)+.061*sin(5*a+f+phase)+.032*sin(8*a+2*f-phase))
         const x=w*rr*cos(a),y=d*rr*sin(a)
         const p=z+f*(f<0?b:h)+x*tilt+h*.087*rr*sin(2*a+phase+f)
         point(bin,s+x,r+y+.08*x,p,c,type===2?.86+.14*f:.77+.23*f+.11*sin(5*a+phase))
         const l=off+i,m=off+(i+1)%n
         if(off===base+1)idx.push(base,m,l)
         else idx.push(l-n,m-n,m,m,l,l-n)
       }
     }
     const tip=bin.p.length/3
     point(bin,s,r,z+h,c,1)
     for(let i=0;i<n;i++)idx.push(off+i,off+(i+1)%n,tip)
   }
   for(const [f,w,cap,phase,inset,h,tilt,num,ice] of shorelineGroups[k]){
     const s=L*f
     lump(0,s,inset,.016,w,.81*w,.29,h,tilt,phase,14)
     if(cap)lump(2,s-.037,inset-.091,.016+h*.83,w*(.81+.35*cap),w*(.54+.35*cap),.116,
                 w*(.19+.44*cap),tilt*.61,phase+.34,20)
     for(let j=0;j<num;j++){
       const x=s+(rand()-.5)*w*2.9,r=.045+.184*rand()**1.8
       lump(0,x,inset+.41*w+.174*rand(),-.024,r,r*.86,.11,r*.82+.023,.31*(rand()-.5),phase+j,8)
     }
     if(!ice)continue
     const bin=bins[1]
     for(let i=0;i<=24;i++){
       const t=i/24,x=s+(t-.5)*2.42*w,j=bin.p.length/3
       const a=.282+.055*sin(18*x)
       const b=max(a+.034,(.532+.38*w+.053*sin(14*x+phase)+.021*sin(48*x)+.045*rand())*sin(PI*t)**.33+.085)
       for(const [r,z,c] of [[a,-.028,0x435961],[a+.012,.006,0x638089],[.4*a+.6*b,.018,0xa0b7bc],
                             [b,.005+.009*rand(),0x859eab],[b-.009,-.026,0x334950]])
         point(bin,x,r,z,c,.87+.13*rand())
       if(i)for(let k=0;k<5;k++){
         const l=j+k,m=j+(k+1)%5
         bin.indices.push(l-5,m-5,m,m,l,l-5)
       }
       if(!i)bin.indices.push(j,j+2,j+1,j,j+3,j+2,j,j+4,j+3)
       if(i===24)bin.indices.push(j,j+1,j+2,j,j+2,j+3,j,j+3,j+4)
     }
   }
 }
 return bins.map(({p,c,indices},i)=>{
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3))
   g.setAttribute('color',new T.Float32BufferAttribute(c,3))
   g.setIndex(indices);g.computeVertexNormals()
   const m=new T.MeshStandardMaterial({vertexColors:true,roughness:[.36,.24,.87][i],side:T.DoubleSide})
   const o=new T.Mesh(g,m)
   o.name='Wada shore · '+types[i]
   o.castShadow=i!==1;o.receiveShadow=true;o.userData.wadaShore117=true
   world.add(o)
   return o
 })
}

addShore(T,world,D,ground)
}
{
// R1.17 derived view. Same local coordinates as joinery.mjs.
// Snow accumulation and fastenings are interpretation, independent of R2.
function addPorch(T,world,D,ground){
 const W=D.detail.wada,h=D.buildings.find(o=>o.id===W.id)
 const [cx,cy]=h.center,z=ground(cx,cy),a=h.ridge_deg*Math.PI/180
 const s=Math.sin(a),c=Math.cos(a)
 const P=(u,d,t)=>[cx-(W.width/2+d)*s+(u-2.78)*c,cy+(W.width/2+d)*c+(u-2.78)*s,z+t]
 const pitch=1.1/2.08
 const near=(a,b)=>Math.abs(a-b)<.001

 // Remove just the two sheet faces and two squared snow beams. Refuse a
 // different base model rather than drawing a second coincident canopy.
 function oldCorner(x,y,v){
   if(x<124||x>129||y< -235||y> -229)return false
   const u=Math.abs((x-cx)*c+(y-cy)*s+2.78),d=(cx-x)*s+(y-cy)*c-W.width/2,t=v-z
   if(near(d,0)||near(d,2.86))return (near(u,0)||near(u,2.08))&&near(t,4.18-pitch*u)
   if(!near(Math.abs(d-2.86),.096))return false
   return near(u,.045)&&near(Math.abs(t-4.18),.085)||
     near(Math.abs(u-2.08),.045)&&near(Math.abs(t-3.08),.085)
 }
 const edits=[]
 for(const mesh of world.children){
   if(mesh.name!=='snow'||mesh.geometry.index)continue
   const attrs=mesh.geometry.attributes,pos=attrs.position.array,cut=[]
   for(let i=0;i<pos.length;i+=9){
     if(oldCorner(pos[i],pos[i+1],pos[i+2])&&oldCorner(pos[i+3],pos[i+4],pos[i+5])&&
        oldCorner(pos[i+6],pos[i+7],pos[i+8]))cut.push(i/3)
   }
   if(cut.length)edits.push({mesh,attrs,cut})
 }
 const removed=edits.reduce((n,e)=>n+e.cut.length,0)
 if(removed!==28)throw Error('Wada snow topology changed: '+removed)
 for(const {mesh,attrs,cut} of edits){
   const g=new T.BufferGeometry()
   for(const [key,attr] of Object.entries(attrs)){
     const n=attr.itemSize,src=attr.array,dst=new src.constructor(src.length-cut.length*3*n)
     let start=0,out=0
     for(const i of cut){
       dst.set(src.subarray(start,i*n),out)
       out+=i*n-start
       start=(i+3)*n
     }
     dst.set(src.subarray(start),out)
     g.setAttribute(key,new T.BufferAttribute(dst,n,attr.normalized))
   }
   mesh.geometry.dispose()
   mesh.geometry=g
 }

 const groups={},palette=new Map()
 function face(k,tint,...corners){
   const b=groups[k]??={positions:[],colors:[]}
   if(!palette.has(tint))palette.set(tint,new T.Color(tint).toArray())
   for(const i of (corners.length===3?[0,1,2]:[0,1,2,0,2,3])){
     b.positions.push(...P(...corners[i]))
     b.colors.push(...palette.get(tint))
   }
 }
 function strip(k,tint,r1,r2){
   for(let i=1;i<r1.length;i++)face(k,tint,r1[i-1],r1[i],r2[i],r2[i-1])
 }
 function plank(l,r,b,f,v,t,col,slope=0,end=col){
   const ring=d=>[[l,d,v],[l,d,t],[r,d,t+slope],[r,d,v+slope],[l,d,v]]
   const A=ring(b),B=ring(f)
   strip('wood',col,A,B)
   face('wood',end,...B.slice(0,4))
   face('wood',col,...A.slice(0,4).reverse())
 }
 function bolt(u,d,t){
   const ring=(y,r)=>Array.from({length:7},(_,i)=>[u+r*Math.cos(i*Math.PI/3),y,t+r*Math.sin(i*Math.PI/3)])
   const A=ring(d,.018),B=ring(d+.015,.014)
   strip('iron',0x584b3e,A,B)
   for(let i=0;i<6;i++)face('iron',0x756453,[u,d+.015,t],B[i+1],B[i])
 }

 // A soft ridge and rolled rim. Shared coordinates at both outer corners.
 function cap(u,d,k=0){
   const edge=Math.abs(u)>2.079,front=d>2.859
   const over=.077+.015*Math.sin(u*11+d*4)+.011*Math.cos(u*6-d*8)
   const t=3.98-pitch*Math.hypot(u,.052)
   const cover=.239+.019*Math.cos(3*u+d)+.013*Math.sin(7*u-4*d)
   const lip=[0,.73,1,.85,0][k]*over
   const drop=[0,.034,.095,.16,cover+(front?-.084:.025)][k]
   return [u+(edge?Math.sign(u)*lip:0),d+(front?lip:0),t+cover-drop]
 }
 const across=Array.from({length:25},(_,i)=>(i-12)*2.08/12)
 const out=Array.from({length:9},(_,i)=>2.86*i/8)
 let prev
 for(const d of out){
   const row=across.map(u=>cap(u,d))
   if(prev)strip('snow',0xe8eff4,prev,row)
   prev=row
 }
 for(let k=1;k<=4;k++){
   const col=[0,0xe2ebf3,0xdbe7f0,0xcad9e6,0xb7c9d9][k]
   const row=across.map(u=>cap(u,2.86,k))
   strip('snow',col,prev,row)
   prev=row
   for(const sign of [-1,1]){
     const side=m=>out.map(d=>cap(sign*2.08,d,m))
     strip('snow',col,side(sign>0?k-1:k),side(sign>0?k:k-1))
   }
 }
 for(const sign of [-1,1]){
   const x=sign*1.48
   for(const t of [.755,2.47]){
     plank(x-.048,x+.048,2.195,2.209,t,t+.225,0x382e29)
     for(const delta of [.039,.186])bolt(x,2.208,t+delta)
   }
   // Lower eave boards, sawn ends, and paired rake strips.
   const edge=sign*2.037
   plank(edge-.068,edge+.068,.025,2.891,2.723,2.89,0x503425,0,0x896348)
   for(const u of [1.71,1.94]){
     const t=3.98-u*pitch-.137
     plank(sign*u-.054,sign*u+.054,.11,3.012,t-.103,t+.026,0x513427,0,0x91694c)
     bolt(sign*u,3.011,t-.039)
   }
   for(const [a,b,col] of [[-.101,-.061,0x654431],[.027,.085,0x805939]]){
     const l=sign>0?.004:-2.119,r=sign>0?2.119:-.004,t=3.98-pitch*Math.abs(l)
     plank(l,r,2.954,2.983,t+a,t+b,col,-pitch*sign*(r-l))
   }
   for(const u of [.22,.87,1.41,1.94])bolt(sign*u,2.982,4.036-u*pitch)
   for(const d of [.45,.961,1.045,1.83,2.301,2.365,2.56]){
     const [u,y,t]=cap(sign*2.08,d,3)
     const r=.009+.01*Math.abs(Math.cos(d*19))
     const tip=[u+.006*Math.sin(y),y+.005,t-.13-.169*Math.abs(Math.sin(d*21))]
     const ring=i=>[u+r*Math.cos(i*Math.PI/3),y+r*Math.sin(i*Math.PI/3),t+.019]
     for(let i=0;i<6;i++)face('ice',0xb7cdda,tip,ring(i+1),ring(i))
   }

   // Snow rests on the board ends and blends out below the ground surface.
   // The open centre remains untouched, including the raised tread lips.
   prev=null
   for(const [d,t] of [[.58,.546],[.96,.546],[1.35,.546],[1.7,.546],[1.93,.546],
       [2.26,.546],[2.385,.546],[2.44,.39],[2.6,.39],[2.718,.39],[2.78,.26],
       [2.94,.26],[3.049,.26],[3.115,.13],[3.245,.13],[3.38,.13],[3.48,.01],[3.69,-.03]]){
     const inner=d>=1.93&&d<=2.26?1.61:1.298+.088*Math.sin(d*5+sign)
     const height=.108+.039*Math.cos(d*7+sign)
     const outside=2.09+.081*Math.sin(d*8+sign)
     const foot=ground(...P(sign*outside,d,0).slice(0,2))-z-.043
     const row=[[inner,t-.012],[(inner+1.66)/2,t+height*.56],[1.662,t+height],[1.784,t+height*.62],
        [(1.784+outside)/2,(t+foot)*.5+.09],[outside,foot]].map(([u,v])=>[sign*u,d,v])
     if(sign<0)row.reverse()
     if(!prev){
       const tail=row.map(([u,d,t])=>[u,d-.19,Math.abs(u)<1.66?.518:
          ground(...P(u,d-.19,0).slice(0,2))-z-.035])
       // Close the rear of the small bank down beside the deck.
       strip('snow',0xd6e0e9,tail,row)
     }else strip('snow',0xe1eaf2,prev,row)
     if(prev&&d>3.38){
       const i=sign<0?row.length-1:0
       const foot=([u,d])=>[u-sign*.022,d,ground(...P(u-sign*.022,d,0).slice(0,2))-z-.049]
       face('snow',0xd7e2ec,prev[i],row[i],foot(row[i]),foot(prev[i]))
     }
     prev=row
   }
   const start=prev.map(([u,d])=>[u,d+.09,ground(...P(u,d+.09,0).slice(0,2))-z-.045])
   strip('snow',0xdae4ed,prev,start)
 }
 const meshes=[]
 for(const [k,b] of Object.entries(groups)){
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(b.positions,3))
   geometry.setAttribute('color',new T.Float32BufferAttribute(b.colors,3))
   geometry.computeVertexNormals()
   if(k==='snow'){
     const sums=new Map(),normal=geometry.attributes.normal
     const keys=Array.from({length:normal.count},(_,i)=>b.positions.slice(i*3,i*3+3).map(v=>v.toFixed(5)).join('/'))
     keys.forEach((key,i)=>{
       if(!sums.has(key))sums.set(key,new T.Vector3())
       sums.get(key).add(new T.Vector3().fromBufferAttribute(normal,i))
     })
     keys.forEach((key,i)=>normal.setXYZ(i,...sums.get(key).normalize().toArray()))
   }
   const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
   mesh.name=k
   mesh.userData.porch117=true
   mesh.castShadow=mesh.receiveShadow=true
   world.add(mesh)
   meshes.push(mesh)
 }
 return meshes
}

addPorch(T,world,D,ground)
}
if(fullEave)world.add(...fullEave)
else{
// Wada, west eave. Derived from the R1.17 mesh in local metres (u north,
// d out from the wall, t up). The exposed bundles, melt and ice are interpretation.
function addThatch(T,world,D,ground){
 const W=D.detail.wada,h=D.buildings.find(o=>o.id===W.id)
 const [cx,cy]=h.center,z=ground(cx,cy),a=h.ridge_deg*Math.PI/180
 const s=Math.sin(a),c=Math.cos(a)
 const P=(u,d,t)=>[cx-(W.width/2+d)*s+(u-2.78)*c,cy+(W.width/2+d)*c+(u-2.78)*s,z+t]
 const local=(x,y,v)=>[(x-cx)*c+(y-cy)*s+2.78,(cx-x)*s+(y-cy)*c-W.width/2,v-z]
 const {sin,cos,abs,min,max,floor}=Math
 const mix=(a,b,k)=>a+(b-a)*k
 const lerp=(p,q,k)=>p.map((x,j)=>mix(x,q[j],k))
 const clamp=t=>max(0,min(1,t))
 let seed=181218
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=arr=>arr[floor(rand()*arr.length)]
 const jig=r=>r*(rand()*2-1)

 // Extract the actual boundary of the last three cells of the mantle.
 // Keep the side faces and lock the replacement to their old coordinates.
 const roof=Array.from({length:106},()=>[]),seam=new Map(),edits=[]
 const key=p=>p.map(Math.fround).join('/')
 function cell([u,d,t]){
   const row=(u+9.48)*105/24.52,i=Math.round(row),j=floor((1.2801-d)/.24)
   if(i<0||i>105||abs(row-i)>.0002)return
   if(abs(t-4.39)<.0001&&abs(d-1.28)<.0001)return [i,4]
   const level=t+1.32*(d-1.28)
   if(j>=0&&j<=3&&level>4.33&&level<5.02)return [i,j]
 }
 const removed={snow:0,mantle:0,ice:0}
 for(const mesh of world.children){
   if(!Object.hasOwn(removed,mesh.name)||mesh.geometry.index)continue
   const attrs=mesh.geometry.attributes,pos=attrs.position.array,cut=[]
   for(let i=0;i<pos.length;i+=9){
     if(pos[i]<125||pos[i]>128||pos[i+1]< -243||pos[i+1]>-216)continue
     const corners=[0,3,6].map(k=>local(pos[i+k],pos[i+k+1],pos[i+k+2]))
     if(mesh.name==='ice'){
       if(!corners.every(([,d,t])=>abs(d-1.28)<.052&&t<=3.66&&t>2.91))continue
     }else{
       const ids=corners.map(cell)
       if(!ids.every(Boolean))continue
       if(mesh.name==='snow'&&!ids.every(([,j])=>j===4||j===0))continue
       ids.forEach(([r,j],k)=>{
         roof[r][j]=corners[k]
         if(j===3&&mesh.name==='mantle'){
           const n=i+k*3
           seam.set(key(P(...corners[k])),attrs.normal.array.slice(n,n+3))
         }
       })
     }
     cut.push(i/3)
   }
   if(cut.length)edits.push({mesh,attrs,cut})
   removed[mesh.name]+=cut.length
 }
 if(removed.snow!==210||removed.mantle!==630||seam.size!==106||
    roof.some(r=>r.filter(Boolean).length!==5))throw Error('Wada roof topology changed')
 for(const {mesh,attrs,cut} of edits){
   const g=new T.BufferGeometry()
   for(const [name,attr] of Object.entries(attrs)){
     const n=attr.itemSize,src=attr.array,dst=new src.constructor(src.length-cut.length*3*n)
     let start=0,out=0
     for(const i of cut){
       dst.set(src.subarray(start,i*n),out)
       out+=i*n-start
       start=(i+3)*n
     }
     dst.set(src.subarray(start),out)
     g.setAttribute(name,new T.BufferAttribute(dst,n,attr.normalized))
   }
   mesh.geometry.dispose()
   mesh.geometry=g
 }

 const groups={},palette=new Map()
 function face(k,col,...corners){
   const b=groups[k]??={positions:[],colors:[]}
   if(!palette.has(col))palette.set(col,new T.Color(col).toArray())
   for(const i of corners.length===3?[0,1,2]:[0,1,2,0,2,3]){
     b.positions.push(...P(...corners[i]))
     b.colors.push(...palette.get(col))
   }
 }
 const warm=[0x724a2b,0x95653b,0x865636,0x70472e,0x603e24,0x80522f]
 const cut=[0x533d33,0x47372e,0x5c4232,0x59402e,0x463229,0x342820]
 const tips=[0xb58a5d,0x996c49,0x9b7752,0x6a4830,0x885735,0xb38a5a]
 const ice=[0xc0d1dc,0xaec6d7,0xd7e3ed,0xc2d6e6]
 const melt=[[-6.22,.42,.34],[-3.45,.37,.27],[3.8,.46,.39],[5.3,.24,.25],[9.12,.51,.42],[12.05,.34,.30]]
 const snow=[0xe6eef7,0xe6eef7,0xe7eff6,0xe2ebf5,0xdbe6ee,0xc2d3e2]
 const N=420
 function profile(i){
   const j=min(104,floor(i/4))
   const old=k=>lerp(roof[j][k],roof[j+1][k],i/4-j)
   const [u]=old(0),edge=clamp(min(i,N-i)/6)
   const retreat=min(.46,melt.reduce((v,[x,r,b])=>v+b*Math.exp(-(((u-x)/r)**2)),0)
       +.018*(1+sin(7*u))+.009*(1+cos(23*u))+rand()*.035)
   const a=1.28-retreat
   const top=4.75+retreat*1.32+.061*cos(3*u)+.051*sin(5.3*u)+jig(.014)
   const roll=.108+.039*sin(8.7*u)+.022*cos(27*u)+jig(.015)
   const apron=.119+.072*sin(4*u)+.063*cos(13.6*u)+jig(.043)
   const b=4.38+retreat*1.32-apron
   const from=(v,d,t)=>lerp(v,[u,d,t],edge)
   const rim=(k,d,t)=>from(lerp(old(0),old(4),k),d,t)
   const anchor=old(3),crest=[u,a,top]
   const mid=k=>{
     const [,d,t]=lerp(anchor,crest,k)
     return from(old(k<.6?2:1),d,t+.042*sin(Math.PI*k))
   }
   const w=.013*sin(u*13)+jig(.012),gold=.031*sin(u*4.3)+jig(.025)
   return [anchor,mid(.43),mid(.79),from(old(0),a,top),
     rim(.24,a+roll*.68,top-.084),rim(.61,a+roll,top-.205),
     rim(1,a+roll*.66,b),
     [u,1.37+w,4.295-apron*.79],[u,1.39+w,3.98+gold],
     [u,1.399+w,3.83+gold],[u,1.38+w,3.576+gold],[u,1.104,3.84]]
 }
 const rows=Array.from({length:N+1},(_,i)=>profile(i))
 // Each original boundary edge terminates in one triangle. No T junctions.
 for(let i=0;i<N;i+=4){
   const a=rows[i][0],b=rows[i+4][0]
   face('snow',snow[0],a,b,rows[i+2][1])
   for(let j=0;j<4;j++)face('snow',snow[0],j<2?a:b,rows[i+j+1][1],rows[i+j][1])
 }
 // Slightly curved stalks vary within a common bundle. Split tips and lower
 // hanging straw use the same anchored cut as the solid section.
 function fibre(col,p,q,r,emit){
   const m=lerp(p,q,.61)
   m[0]+=jig(.009)
   m[1]+=.004+rand()*.005
   if(!emit)return
   const side=([u,d,t],w)=>[u+w,d,t]
   const a=side(m,r*.69),b=side(m,-r*.69)
   face('reed',col,side(p,-r),side(p,r),a,b)
   face('reed',col,b,a,q)
 }
 function icicle([u,d,t],len){
   const r=.004+len*.033
   const ring=i=>[u+r*cos(i*Math.PI/3),d+r*sin(i*Math.PI/3),t+.011]
   const tip=[u+jig(.007),d+.01,t-len]
   for(let k=0;k<6;k++)face('ice',pick(ice),ring(k+1),ring(k),tip)
 }
 for(let i=0;i<N;i++){
   const p=rows[i],q=rows[i+1]
   for(let k=1;k<11;k++){
     const col=k<6?snow[k]:k<8?pick(cut):k<10?pick(warm):0x493326
     face(k<6?'snow':'reed',col,p[k],q[k],q[k+1],p[k+1])
   }
   const u=p[0][0],bias=.017*sin(u*9)+jig(.009)
   const point=(k,f)=>lerp(p[k],q[k],f)
   // Consume identical randomness in both modes. Keep the same silhouette
   // and omit only some individual fibres from the compact export.
   const n=21
   for(let j=0;j<n;j++){
     const f=(j+rand())/n,band=j%4+6
     const a=point(band,f),b=point(band+1,f)
     const start=lerp(a,b,rand()*.36),end=lerp(a,b,.72+.28*rand())
     start[1]-=.002
     end[0]+=bias+jig(.01)
     end[1]+=.007+rand()*.028
     end[2]-=band===9?.024+rand()**3*.143:rand()*.06
     if(end[2]<4.22-abs(end[0])*.529)continue
     fibre(pick(band<8?cut:rand()<.43?tips:warm),start,end,.0016+rand()*.0039,
       !D.compact||j%3===0||j%3===2&&band===9)
   }
   if(abs(u)>1.65&&rand()<.14){
     const n=1+floor(3*rand()),len=.041+.217*rand()**2
     for(let j=0;j<n;j++){
       const a=point(10,(j+.44)/n)
       icicle(a,len*(.42+.69*rand()))
     }
   }
 }
 for(const i of [0,N]){
   const row=rows[i],u=row[0][0],centre=[u+(i?.009:-.009),1.308,3.857]
   const ring=[...row.slice(6),[u,1.28,3.62],row[6]]
   for(let j=1;j<ring.length;j++)face('reed',pick(cut),centre,ring[j-1],ring[j])
 }
 const added=[]
 for(const [k,b] of Object.entries(groups)){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3))
   g.setAttribute('color',new T.Float32BufferAttribute(b.colors,3))
   g.computeVertexNormals()
   if(k==='reed'){
     const color=g.attributes.color.array
     for(let i=0;i<color.length;i+=3){
       const [u,d,t]=local(b.positions[i],b.positions[i+1],b.positions[i+2])
       const damp=clamp((t-3.85)/.38),recess=clamp((1.39-d)/.11)
       const light=1-.19*damp-.27*recess+.053*sin(14*u+3*t)+.06*cos(78*u-19*t)
       color[i]*=light
       color[i+1]*=light
       color[i+2]*=light+.06*damp
     }
   }
   if(k==='snow'){
     const n=g.attributes.normal,sums=new Map()
     const keys=Array.from({length:n.count},(_,i)=>key(b.positions.slice(i*3,i*3+3)))
     keys.forEach((v,i)=>{
       if(!sums.has(v))sums.set(v,new T.Vector3())
       sums.get(v).add(new T.Vector3().fromBufferAttribute(n,i))
     })
     keys.forEach((v,i)=>n.setXYZ(i,...(seam.get(v)??sums.get(v).normalize().toArray())))
   }
   const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
   m.name=k
   m.userData.thatch118={removed}
   m.castShadow=m.receiveShadow=true
   world.add(m)
   added.push(m)
 }
 return added
}

addThatch(T,world,D,ground)
}
// A compact colour pass for the walk. ENU coordinates remain fixed as the camera moves.
 for(const key of ['paving','drift']){
   const mat=materials[key]
   mat.customProgramCacheKey=()=> 'ogimachi-113-'+key
   mat.onBeforeCompile=shader=>{
     const vary='varying vec3 roadPoint;\n'
     shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\n roadPoint=position;')
     shader.fragmentShader=vary+`
       float roadHash(vec2 q){
         vec3 t=fract(vec3(q.xyx)*vec3(.1031,.103,.0973));
         t+=dot(t,t.yzx+33.33);
         return fract((t.x+t.y)*t.z);
       }
       float roadNoise(vec2 p){
         vec2 f=fract(p),k=floor(p);
         f=f*f*(3.-2.*f);
         return mix(mix(roadHash(k),roadHash(k+vec2(1,0)),f.x),
                    mix(roadHash(k+vec2(0,1)),roadHash(k+vec2(1)),f.x),f.y);
       }
     `+shader.fragmentShader.replace('#include <color_fragment>',
       '#include <color_fragment>\n'+(key==='paving'?`
         vec2 st=mat2(.969,.247,-.247,.969)*roadPoint.xy;
         float drag=roadNoise(st*vec2(9.,.95));
         float puddle=roadNoise(roadPoint.xy*1.1);
         float grain=roadNoise(roadPoint.xy*42.)-.5;
         float asphalt=1.-smoothstep(.15,.26,diffuseColor.g);
         float water=smoothstep(.33,.73,.52*puddle+.48*drag);
         diffuseColor.rgb*=mix(1.,.86-.43*water+.17*grain,asphalt);
       `:`
         vec2 st=vec2(dot(roadPoint.xy,vec2(.31,1.)),roadPoint.z);
         float strata=roadNoise(st*vec2(1.7,22.));
         float clumps=roadNoise(st*12.);
         float stain=1.-smoothstep(.23,.82,diffuseColor.g+.17*(clumps-.5));
         diffuseColor.rgb*=mix(vec3(1.),vec3(.97,.89,.76)*(.53+.45*strata+.32*clumps),stain);
       `))
   }
 }

 const sky=new T.Mesh(new T.SphereGeometry(2900,32,20),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{horizon:{value:world.fog.color},zenith:{value:new T.Color()}},
   vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*dir,1.);gl_Position.z=.999999*gl_Position.w;}`,
   fragmentShader:`uniform vec3 horizon,zenith;varying vec3 dir;
   void main(){
     vec3 d=normalize(dir);float t=smoothstep(.0,.6,d.z);
     vec3 k=normalize(dir);
     vec2 q=k.xy*vec2(4.,6.)+k.z*vec2(9.,14.);
     float bank=.50+.24*sin(q.x+sin(1.7*q.y))+.16*cos(1.9*q.y-.6*q.x)
               +.075*sin(4.4*q.x+sin(q.y*5.2))+.025*cos(10.*q.y+q.x);
     vec3 layer=mix(horizon,zenith,t);
     gl_FragColor=vec4(layer*(.92+.15*bank),1.);
     #include <colorspace_fragment>
   }`
 }))
 sky.frustumCulled=false;sky.renderOrder=-2;world.add(sky)
 const lamp=new T.PointLight(0xffa05f,1.3,4)
 lamp.position.fromArray(D.spur.lamp);world.add(lamp)
 const entryLamp=new T.PointLight(0xffbf89,3.8,4.8)
 entryLamp.position.fromArray(museumLamp);world.add(entryLamp)
 function lighting(){climate.apply()}
 let mode='aerial',dirty=true,distance=0,playing=false,rate=1,keys=new Set(),drag=null
 let focus=[0,-301,0],orbit=-.31,elev=.56,zoom=808,yaw=0,pitch=.055,lastShadow=null
 const flight=freeCamera(D.grid,ground)
 let shotHome=null
 function home(){
    if(shotHome){flight.shot(...shotHome)}
    else flight.reset(focus,orbit,elev,zoom)
    dirty=true
 }
 function leaveShot(){
    if(shotHome){shotHome=null;camera.fov=51;camera.updateProjectionMatrix()}
 }
 home()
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
    leaveShot()
    chooseLine(false)
    const [label,k,xy,range]=points[i];distance=i===4?952:i===6?total:Math.min(total,D.marks[k]);selected=i
    focus=[...xy,ground(...xy)];zoom=range;elev=.52;orbit=-.55;pitch=.025;yaw=0
    if(i===4){orbit=-1.05;elev=.34}
    if(i===6){orbit=.16;elev=.32;focus=[0,-346,0];zoom=660}
    home()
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
  leaveShot()
  chooseLine(id)
  selected=-1;distance=0;pitch=branch===walks.museum?.025:-.09;yaw=0
  const [x,y]=at(total*.55)
  focus=[x,y,ground(x,y)];orbit=-1.24;elev=.52;zoom=35
  home();center=[x,y];scale=12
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
    if(m!==mode){
       keys.clear();drag=null
       if(document.pointerLockElement===canvas)document.exitPointerLock()
    }
    if(m==='walk')leaveShot()
    stop();mode=m
    $('flight').hidden=m!=='aerial'
    $('position').hidden=m==='aerial'
    $('porch').hidden=$('pond').hidden=m!=='aerial'
    $('progress').hidden=m==='aerial'
    $('speed').hidden=m==='aerial'
    backToStreet.hidden=m!=='walk'||!branch
    for(const id of ['aerial','walk','plan'])$(id).classList.toggle('on',m===id)
    const map=m==='plan'
    plane.hidden=!map;canvas.hidden=map;$('layers').hidden=!map||innerWidth<850||innerHeight<600
    $('conditions').hidden=map
    $('guide').hidden=m!=='walk'||innerWidth<850||innerHeight<600;$('legend').hidden=m!=='aerial'
    $('hint').textContent=m==='aerial'?'W/S — по взгляду, A/D — в стороны. Q/E — вниз и вверх. Shift ускоряет. Тяните мышью или кликните для захвата. Esc освобождает курсор. Колесо — вперёд и назад. R — вернуть вид, 1–7 — сменить, H — скрыть панели.':'Идите по маршруту клавишами W и S. Мышь — обзор, G — автопрогулка, H — скрыть панели. R возвращает взгляд вперёд. 8 — крыльцо, 9 — музей, 0 — дом. Esc возвращает на улицу.'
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
 $('home').onclick=home
 $('go').onclick=togglePlay;$('speed').onclick=()=>{rate=rate===1?3:rate===3?8:1;$('speed').textContent=rate+'×'}
 $('sun').oninput=lighting
 $('progress').max=total
 $('progress').oninput=()=>{distance=+$('progress').value;selected=-1;stop();yaw=0;pitch=.025
   const xy=at(distance);focus=[...xy,ground(...xy)];home();if(mode==='plan')center=xy.slice();update()}
 function render(){
    audioScene.pose()
    if(mode==='plan'){draw();return}
    if(mode==='aerial'){
       const {x,y,z,height}=flight.pose
       camera.position.set(x,y,z)
       camera.lookAt(...flight.target())
       const text=Math.round(height)+' м над землёй'
       if($('height').textContent!==text)$('height').textContent=text
    }else{
       const [x,y]=at(distance),a=bearing(distance)+yaw
       const h=shortWalk?porchHeight(distance):(roadZ(distance-.6)+roadZ(distance)*2+roadZ(distance+.6))/4
       camera.position.set(x,y,h+(shortWalk?1.60:1.62))
       const tilt=shortWalk?0:Math.max(-.37,Math.min(.37,Math.atan2(roadZ(distance+7)-h,7)))
       const theta=Math.min(1.48,Math.max(-1.48,pitch+tilt))
       camera.lookAt(x+Math.sin(a),y+Math.cos(a),camera.position.z+Math.tan(theta))
    }
    pathDrape.visible=marker.visible=mode==='aerial'&&$('showLine').checked
    marker.position.set(...at(distance).slice(0,2),roadZ(distance)+2);marker.scale.setScalar(Math.max(.45,flight.pose.height*.016))
    world.fog.density=mode==='aerial'?.00081:distance>1500?.0015:.0026
    const range=Math.min(1050,flight.pose.height/Math.max(.4,-Math.sin(flight.pose.tilt)))
    const center=mode==='aerial'?flight.target(range):camera.position.toArray()
    if(mode==='aerial')center[2]=ground(center[0],center[1])
    const size=mode==='aerial'?Math.max(108,Math.min(700,range*.84)):104
    if(!lastShadow||dist(center,lastShadow)>size*.22||Math.abs(size-lastShadow[3])>size*.21){
       lastShadow=[...center,size]
       sun.target.position.set(...center);sun.position.set(center[0]-540,center[1]-255,center[2]+690)
       Object.assign(sun.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:1,far:2400})
       sun.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true
    }
    climate.draw(true)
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
    }else if(mode==='aerial')flight.move(Math.log(f)*Math.max(5,flight.pose.height*.85),0,0)
    else{camera.fov=Math.max(26,Math.min(85,camera.fov/f));camera.updateProjectionMatrix()}
    dirty=true
 }
 $('plus').onclick=()=>zoomBy(1.45);$('minus').onclick=()=>zoomBy(1/1.45)
 for(const c of [plane,canvas]){
    c.onwheel=e=>{e.preventDefault();zoomBy(Math.exp(-Math.sign(e.deltaY)*.14),e.clientX,e.clientY)}
    c.onpointerdown=e=>{
       if(document.pointerLockElement===canvas)return
       drag=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)
    }
    c.onpointerup=e=>{
       const click=drag&&dist(drag,[e.clientX,e.clientY])<4
       drag=null
       if(mode==='plan'&&click)pick(e.clientX,e.clientY)
       c.dataset.mouseClick=click&&e.button===0&&e.pointerType==='mouse'?'1':'0'
    }
    c.onclick=()=>{
       if(mode!=='aerial'||c.dataset.mouseClick!=='1'||document.pointerLockElement)return
       const fallback=()=>{$('lookHint').textContent='тяните мышью для обзора'}
       if(!c.requestPointerLock){fallback();return}
       try{c.requestPointerLock()?.catch(fallback)}catch{fallback()}
    }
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
           const step=Math.max(5,flight.pose.height)*.0015
           flight.move(0,-x*step,y*step)
         }else flight.look(x,y)
       }else{yaw+=x*.004;pitch=Math.max(-1.32,Math.min(1.32,pitch-y*.004))}
       dirty=true
    }
 }
 document.addEventListener('pointerlockchange',()=>{
   drag=null
   $('lookHint').textContent=document.pointerLockElement===canvas?'Esc — отпустить мышь':'мышь — обзор'
   if(document.pointerLockElement!==canvas)keys.clear()
   else if(mode!=='aerial')document.exitPointerLock()
 })
 document.addEventListener('mousemove',e=>{
   if(mode==='aerial'&&document.pointerLockElement===canvas){
      flight.look(e.movementX,e.movementY);dirty=true
   }
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear()})
 function advance(ds){
    const oldStation=distance
    selected=-1
    distance=Math.max(0,Math.min(total,distance+ds));audioScene.move(distance-oldStation);if(distance>=total&&shortWalk){stop();yaw=0;pitch=-.08}else if(distance>=total){stop();yaw=Math.atan2(-142,-470)-bearing(distance);pitch=-.19}
    update()
 }
 addEventListener('keydown',e=>{
    if(e.target.type==='range'&&e.code.startsWith('Arrow'))return
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(e.repeat)return
    keys.add(e.code)
    if(mode==='aerial'&&e.code.startsWith('Arrow'))e.preventDefault()
    if(e.code==='KeyB')$('waterFX').click()
    if(e.code==='KeyN')$('flurries').click()
    if(e.code==='KeyG')togglePlay()
    if(e.code==='KeyV')$('sound').click()
    if(e.code==='Digit8')toPorch()
    if(e.code==='Digit9')toLane('museum')
    if(e.code==='Digit0')toLane('house')
    if(e.code==='Escape'&&mode==='walk'&&branch)backToStreet.click()
    if(e.code==='KeyM')switchMode(mode==='plan'?'aerial':'plan')
    if(e.code==='KeyH')for(const el of document.querySelectorAll('header,footer,#guide:not([hidden]),aside:not([hidden]),[data-hide]')){
       if(el.hidden){el.hidden=false;delete el.dataset.hide}else{el.hidden=true;el.dataset.hide='1'}
    }
    if(e.code==='KeyR'){if(mode==='aerial')home();else{yaw=0;pitch=.025;dirty=true}}
    if(/^Digit[1-7]$/.test(e.code))go(+e.code.at(-1)-1)
    if(mode!=='aerial'&&['KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code)){
       if(mode!=='walk'){switchMode('walk');keys.add(e.code)}
       else stop()
    }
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
  const field=windField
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
const windField=makeAcoustics(D)
const sound = (()=>{
  const button=$('sound'), volume=$('volume'), status=$('soundStatus')
  const locate=listener(D)
  let context, output, on=false, timer, movement=0, seek=true, failed=false
  function pose(){
    if(!on||!output)return
    const [x,y]=mode==='aerial'?[flight.pose.x,flight.pose.y]:at(distance)
    const line=branch===walks.porch?'porch':branch===walks.museum?'museum':branch===walks.house?'house':'main'
    const state=locate({line,x,y,d:distance,heading:mode==='aerial'?flight.pose.heading:bearing(distance)+yaw,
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

return {...sound,windAt:(x,y)=>windField(x,y).wind}
})()
// A procedural Three.js derivative of the master, in its original ENU frame.
const climate=(()=>{
  // R1.12. Static scene in local ENU metres. The texture stores the highest
// weather-facing surface, not camera depth, so it remains valid on rotation.
function shelter(T,world,D,ground,deck){
 const {floor,ceil,min,max,abs}=Math
 const size=320,step=.2,half=size/2,tile=16
 const data=new Float32Array(size*size)
 const map=new T.DataTexture(data,size,size,T.RedFormat,T.FloatType)
 map.minFilter=map.magFilter=T.NearestFilter
 map.generateMipmaps=false
 const origin=new T.Vector2()
 const surfaces=new Set(['homes','iron','slab','snow','mantle','wood','reed','river','stream','pond','channel'])
 // Index large horizontal projections once. Scene batches are unindexed and
 // already expressed in world coordinates. Keep references, not vertex copies.
 const bins=new Map(),key=(i,j)=>i*65536+j
 for(const mesh of world.children){
   if(!surfaces.has(mesh.name)||!mesh.isMesh||mesh.geometry.index)continue
   const v=mesh.geometry.attributes.position.array
   for(let i=0;i<v.length;i+=9){
     const x=v[i],y=v[i+1],a=v[i+3],b=v[i+4],c=v[i+6],d=v[i+7]
     if(abs((a-x)*(d-y)-(c-x)*(b-y))<.055)continue
     // One bin per triangle, including those spanning multiple tiles.
     const i0=floor(min(x,a,c)/tile),j0=floor(min(y,b,d)/tile)
     const outside=max(x,a,c)>(i0+2)*tile||max(y,b,d)>(j0+2)*tile
     const id=outside?Infinity:key(i0,j0)
     let batch=bins.get(id)
     if(!batch){batch=[];bins.set(id,batch)}
     batch.push(v,i)
   }
 }
 function paint(batch){
   if(!batch)return
   for(let j=0;j<batch.length;j+=2){
     const v=batch[j],i=batch[j+1]
     const x=(v[i]-origin.x)/step-.5,y=(v[i+1]-origin.y)/step-.5,z=v[i+2]
     const a=(v[i+3]-v[i])/step,b=(v[i+4]-v[i+1])/step
     const c=(v[i+6]-v[i])/step,d=(v[i+7]-v[i+1])/step
     const left=max(0,ceil(x+min(0,a,c))),right=min(size-1,floor(x+max(0,a,c)))
     const bottom=max(0,ceil(y+min(0,b,d))),top=min(size-1,floor(y+max(0,b,d)))
     if(left>right||bottom>top)continue
     const det=1/(a*d-b*c),dz=v[i+5]-z,ez=v[i+8]-z
     for(let k=bottom;k<=top;k++)for(let l=left;l<=right;l++){
       const s=((l-x)*d-(k-y)*c)*det,t=((k-y)*a-(l-x)*b)*det
       if(s<0||t<0||s+t>1)continue
       const index=k*size+l
       data[index]=max(data[index],z+s*dz+t*ez)
     }
   }
 }
 const bridge=D.roads.find(r=>r.id===D.detail.bridge.id)
 const [x0,y0]=bridge.p[0],[x1,y1]=bridge.p.at(-1)
 const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy)
 function surface(x,y){
   const h=ground(x,y)
   const t=((x-x0)*dx+(y-y0)*dy)/(len*len)
   return t>=0&&t<=1&&abs((x-x0)*dy-(y-y0)*dx)<1.07*len?max(h,deck(t)):h
 }
 let cx=NaN,cy=NaN
 function refresh(x,y){
   if(abs(x-cx)<8&&abs(y-cy)<8)return
   cx=Math.round(x);cy=Math.round(y)
   origin.set(cx-half*step,cy-half*step)
   for(let j=0;j<size;j++)for(let i=0;i<size;i++){
     data[j*size+i]=surface(origin.x+(i+.5)*step,origin.y+(j+.5)*step)+.132
   }
   const a=floor(origin.x/tile),b=floor(origin.y/tile)
   for(let j=b-1;j<=b+4;j++)for(let i=a-1;i<=a+4;i++)paint(bins.get(key(i,j)))
   paint(bins.get(Infinity))
   map.needsUpdate=true
 }
 return {map,origin,span:size*step,refresh,surface}
}

function flurry(T,world,D,{ground,deck,lamp,entryLamp}){
 const mask=shelter(T,world,D,ground,deck)
 const count=D.compact?22000:48000,radius=D.compact?14:18
 const geometry=new T.BufferGeometry()
 const starts=new Float32Array(3*count),traits=new Float32Array(4*count)
 let seed=121214
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(let i=0;i<count;i++){
   starts[3*i]=rand()*radius*2
   starts[3*i+1]=rand()*radius*2
   starts[3*i+2]=rand()*radius*1.6
   traits[4*i]=rand()
   traits[4*i+1]=rand()
   traits[4*i+2]=rand()
   traits[4*i+3]=rand()
 }
 geometry.setAttribute('position',new T.BufferAttribute(starts,3))
 geometry.setAttribute('flake',new T.BufferAttribute(traits,4))
 const uniforms={
   seconds:{value:0},travel:{value:0},density:{value:0},daylight:{value:1},
   fieldRadius:{value:radius},pixelHeight:{value:1080},heightMap:{value:mask.map},
   origin:{value:mask.origin},span:{value:mask.span},
   porch:{value:new T.Vector4()},door:{value:new T.Vector4()},
   porchColor:{value:new T.Color()},doorColor:{value:new T.Color()}
 }
 const material=new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,depthTest:true,
   vertexShader:`
     uniform float seconds, travel, density, daylight, fieldRadius, pixelHeight, span;
     uniform vec2 origin;
     uniform sampler2D heightMap;
     uniform vec4 porch, door;
     uniform vec3 porchColor, doorColor;
     attribute vec4 flake;
     varying vec3 tint;
     varying float opacity;
     float roof(vec2 p){
       return texture2D(heightMap,(p-origin)/span).r;
     }
     vec3 bounce(vec3 p,vec4 lightPos,vec3 energy){
       vec3 d=lightPos.xyz-p;
       float r2=dot(d,d);
       float fall=max(0.,1.-r2/(lightPos.w*lightPos.w));
       return energy*fall*fall/(.45+r2);
     }
     void main(){
       float t=seconds,phase=flake.x*6.2831853;
       float size=flake.y*flake.y;
       float speed=.48+.55*size+.38*flake.z;
       float sway=phase+t*(.79+.56*flake.z);
       vec3 p=position+vec3(travel,.32*travel,-speed*t);
       p+=vec3(.113*sin(sway)+.051*sin(1.81*sway),.138*cos(sway+.38)+.042*sin(2.2*sway),.035*cos(1.37*sway));
       // Only the periodic copy changes with the camera. All copies wrap
       // beyond the fade envelope even if the viewer turns around in place.
       vec3 box=fieldRadius*vec3(2.,2.,1.6);
       vec3 local=mod(p-cameraPosition+.5*box,box)-.5*box;
       p=cameraPosition+local;
       vec4 mv=viewMatrix*vec4(p,1.);
       float r=length(local);
       float vis=(1.-smoothstep(.59,.98,r/fieldRadius))
                *(1.-smoothstep(.58,.79,abs(local.z)/fieldRadius))
                *smoothstep(.36,1.08,-mv.z)
                *smoothstep(flake.w*.92,flake.w*.92+.08,density);
       if(vis<.001){
         gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;opacity=0.;tint=vec3(0.);return;
       }
       float z=roof(p.xy);
       z=max(z,roof(p.xy+vec2(.17,0.)));
       z=max(z,roof(p.xy-vec2(.17,0.)));
       z=max(z,roof(p.xy+vec2(0.,.17)));
       z=max(z,roof(p.xy-vec2(0.,.17)));
       vis*=smoothstep(.025,.29,p.z-z);
       vec3 warm=bounce(p,porch,porchColor)+bounce(p,door,doorColor);
       tint=mix(vec3(.38,.51,.73),vec3(.93,1.04,1.20),daylight)+warm;
       float px=(.0055+.013*size)*.5*pixelHeight*projectionMatrix[1][1]/max(.3,-mv.z);
       float blur=1.-smoothstep(.5,2.,-mv.z);
       gl_PointSize=clamp(px+blur*3.,1.65,22.);
       gl_Position=projectionMatrix*mv;
       float fill=min(1.,px/gl_PointSize);
       opacity=vis*fill*fill*(.65+.2*size+.117*sin(2.4*sway));
     }`,
   fragmentShader:`
     varying vec3 tint;
     varying float opacity;
     void main(){
       vec2 q=gl_PointCoord*2.-1.;
       float a=opacity*(1.-smoothstep(.055,1.,dot(q,q)));
       if(a<.003)discard;
       gl_FragColor=vec4(tint,a);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 })
 const points=new T.Points(geometry,material),pixels=new T.Vector2()
 points.name='flurry'
 points.frustumCulled=false
 points.visible=false
 points.onBeforeRender=renderer=>{
   uniforms.pixelHeight.value=renderer.getDrawingBufferSize(pixels).y
 }
 world.add(points)
 function light(source,pos,color){
   pos.value.set(source.position.x,source.position.y,source.position.z,source.distance||6)
   color.value.copy(source.color).multiplyScalar(source.visible?source.intensity:0)
 }
 const phase=t=>.62*t-.23/.71*Math.cos(.71*t)-.12/1.37*Math.cos(1.37*t)
 let last=0,previous=NaN,drift=0
 return function update(camera,time,amount,day,wind){
   const shelter=.16+.84*wind
   if(time<last||!Number.isFinite(previous)){
     drift=(phase(time)-phase(0))*shelter
   }else{
     drift+=(phase(time)-phase(last))*.5*(shelter+previous)
   }
   previous=shelter;last=time
   const {x,y,z}=camera.position
   const fade=Math.max(0,Math.min(1,(20-(z-mask.surface(x,y)))/12))
   points.visible=amount>0&&fade>0
   if(!points.visible)return
   mask.refresh(x,y)
   uniforms.seconds.value=time
   uniforms.travel.value=drift
   uniforms.density.value=amount*fade
   uniforms.daylight.value=day
   light(lamp,uniforms.porch,uniforms.porchColor)
   light(entryLamp,uniforms.door,uniforms.doorColor)
 }
}

  const snow=flurry(T,world,D,{ground,deck,lamp,entryLamp})
  const water=installWater(T,world,D,renderer,sky,[pathDrape,marker])
  $('waterFX').onchange=()=>{water.set($('waterFX').checked);dirty=true}
  const control=$('snowfall'),light=$('sun')
  let day=.04,amount=.56,seconds=0,remember=.56,wind=.8
  const overcast=$('overcast'),twilight=$('twilight'),toggle=$('flurries')
  // Adjacent triangles share the room brightness through their common corners.
  for(const mesh of world.children){
    if(mesh.name!=='light'||!mesh.isMesh)continue
    const {position,color}=mesh.geometry.attributes
    const weights=new Map()
    for(let i=0;i<position.count;i+=3){
      const ids=[i,i+1,i+2].map(j=>[position.getX(j),position.getY(j),position.getZ(j)].join('/'))
      const x=position.getX(i),y=position.getY(i)
      const home=(Math.floor((x+.7)/5.5)*73856093)^(Math.floor((y+.3)/5.5)*19349663)
      const anchor=Math.hypot(x-127,y+232)<13||Math.hypot(x+7,y+458)<13
      const gain=Math.hypot(x-48,y+313)<9&&x<49?.39:ids.map(key=>weights.get(key)).find(v=>v!=null)??
        (anchor||(home&255)<158?.76+.24*((home>>8)&255)/255:.056)
      ids.forEach((key,j)=>{
        weights.set(key,gain)
        color.setXYZ(i+j,color.getX(i+j)*gain,color.getY(i+j)*gain,color.getZ(i+j)*gain)
      })
    }
    color.needsUpdate=true
  }
  // Three local bounce approximations at the Street windows. Remain in
  // world space, just outside the shutters, irrespective of visitor position.
  const pools=[[48.12,-306.45,-5.22],[56.24,-303.4,-5.12],[56.62,-299.32,-5.12]].map(pos=>{
    const point=new T.PointLight(0xffae6c,1.1,4.7)
    point.position.fromArray(pos);world.add(point)
    return point
  })
  const tone=(target,a,b)=>target.set(a).lerp(new T.Color(b),day)
  function apply(){
    day=+light.value/100;amount=+control.value/100
    if(amount>0)remember=amount
    tone(world.background,0x8292ae,0xe1e5e8)
    tone(sky.material.uniforms.zenith.value,0x253a65,0x889daf)
    world.fog.color.copy(world.background)
    tone(hemi.color,0xaccaff,0xe2edff);tone(hemi.groundColor,0x9ca9c4,0xe2dfd8)
    hemi.intensity=.89+1.62*day
    sun.intensity=.23+.75*day
    tone(sun.color,0x96b4ff,0xfff0de)
    materials.light.color.setRGB(2.53-2.03*day,1.26-.84*day,.61-.28*day)
    for(const pool of pools)pool.intensity=1.52-1.38*day
    lamp.intensity=3.2-2.6*day;entryLamp.intensity=5.8-4.25*day
    for(const [b,active] of [[overcast,day===1],[twilight,day===0],[toggle,amount>0]]){
      b.setAttribute('aria-pressed',String(active));b.classList.toggle('on',active)
    }
    dirty=true
  }
  overcast.onclick=()=>{light.value=100;apply()}
  twilight.onclick=()=>{light.value=0;apply()}
  toggle.onclick=()=>{control.value=amount?0:Math.round(100*remember);apply()}
  control.oninput=apply
  function draw(moved){
    const walk=mode==='walk'
    if(moved){
      const {x,y}=camera.position
      wind=walk?audioScene.windAt(x,y):1
      world.fog.density=(walk?(distance>1500?.0013:.0023):.00069)*(1+amount*.65)
    }
    snow(camera,seconds,walk?amount:0,day,wind)
    water.draw(camera,seconds,day,moved)
    renderer.render(world,camera)
  }
  function tick(dt){
    if(!document.hidden)seconds+=dt
    return !document.hidden&&mode!=='plan'&&((mode==='walk'&&amount>0)||water.active())
  }
  return {apply,draw,tick}
})()

 onresize=resize;resize();resetMap();lighting();switchMode('aerial')
 const waterViews={
    thatch:[[123.39446,-229.84798,-4.39675],[126.48492,-228.67649,-3.80675],31.5],
    canopy:[[121.4,-232.44,-6.262],[125.55,-232.12,-5.72],21.5],
    water:[[112.6,-217.2,-6.54],[124,-224,-7.45],25],
    pond:[[112.6,-217.2,-6.54],[133,-230,-1.15],22],
    cover:[[105,-193,-2.15],[133,-228,-1.34],35],
    channel:[[118.85,-245.4,-6.03],[120.1,-236.8,-7.58],24],
    river:[[-282,-558,5],[-185,-605,-6],32]
 }
 function waterView(name){
    const [eye,target,lens]=waterViews[name]
    go(name==='river'?0:4)
    focus=target.slice()
    const [x,y,z]=eye.map((v,i)=>v-focus[i])
    orbit=Math.atan2(x,y);elev=Math.atan2(z,Math.hypot(x,y));zoom=Math.hypot(x,y,z)
    shotHome=[eye,target];flight.shot(eye,target)
    camera.fov=name==='canopy'?70:360/Math.PI*Math.atan(18/(lens*Math.max(1,camera.aspect)))
    camera.updateProjectionMatrix()
    if(mode!=='aerial')switchMode('aerial')
    $('guide').hidden=true
    dirty=true
 }
 $('porch').onclick=()=>waterView('canopy')
 $('pond').onclick=()=>waterView('water')
 const view=location.hash.slice(1)
 if(Object.hasOwn(waterViews,view)){
    $('sun').value=100;$('snowfall').value=0;lighting();waterView(view)
 }
 if(Object.hasOwn(walks,view))toLane(view)
 if(view==='snow'||view==='day'||view==='blue'){
    go(3);distance=811.46;selected=-1;pitch=.025;yaw=0
    $('sun').value=view==='day'?100:0
    $('snowfall').value=view==='snow'?56:0
    lighting();switchMode('walk');$('guide').hidden=true
 }
 if(view==='plan')switchMode('plan')
 if(view==='bridge'){go(0);switchMode('walk')}
 if(view==='street'){go(3);switchMode('walk')}
 if(view==='wada'){go(4);switchMode('walk')}
 if(view==='lookout'){go(6);switchMode('walk')}
 let last=performance.now()
 function frame(now){
    const elapsed=Math.max(0,(now-last)/1000),dt=Math.min(.1,elapsed);last=now
    const animate=climate.tick(elapsed)
    const input=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))
    if(mode==='aerial'){
       if(flight.tick(keys,dt))dirty=true
    }else if(mode==='walk'&&(playing||input))advance((playing?1:input)*dt*(shortWalk?(distance>14?.68:1.04):1.55)*rate*(keys.has('ShiftLeft')?2:1))
    if(dirty){render();dirty=false}else if(animate)climate.draw(false)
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
