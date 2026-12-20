// R1.24. Opaque real-time approximations for dedicated facade batches only.
// Call after dress122 and before lighting passes. The old timber preset on
// reed122 is detached along with the other temporary Lambert materials.
function materials124(T,world){
 const day={value:1}, made=new Map()
 function panel(g){
   if(g.index||!g.attributes.position||!g.attributes.color)throw Error('R124 expects colour triangle soup')
   const p=g.attributes.position.array
   if(p.length%9)throw Error('Incomplete R124 triangle')
   const st=new Float32Array(p.length), bounds=new Float32Array(p.length)
   const eq=(a,b)=>p[a]===p[b]&&p[a+1]===p[b+1]&&p[a+2]===p[b+2]
   for(let i=0;i<p.length;){
     const pair=i+18<=p.length&&((eq(i,i+9)&&eq(i+6,i+12))||(eq(i,i+15)&&eq(i+6,i+9)))
     const end=i+(pair?18:9)
     let ax=p[i]-p[i+3],ay=p[i+1]-p[i+4],az=p[i+2]-p[i+5]
     let bx=p[i+6]-p[i+3],by=p[i+7]-p[i+4],bz=p[i+8]-p[i+5]
     const a=Math.max(1.e-10,Math.hypot(ax,ay,az)),b=Math.max(1.e-10,Math.hypot(bx,by,bz))
     const flip=Math.abs(az)/a>Math.abs(bz)/b
     if(flip){[ax,bx]=[bx,ax];[ay,by]=[by,ay];[az,bz]=[bz,az]}
     const h=flip?a:b,v=bz<0?-h:h
     bx/=v;by/=v;bz/=v
     const t=ax*bx+ay*by+az*bz
     ax-=bx*t;ay-=by*t;az-=bz*t
     const w=Math.max(1.e-10,Math.hypot(ax,ay,az)),u=ax+.27*ay<0?-w:w
     ax/=u;ay/=u;az/=u
     const x=.5*(p[i]+p[i+6]),y=.5*(p[i+1]+p[i+7]),z=.5*(p[i+2]+p[i+8])
     const phase=Math.sin(x*13.17+y*3.841+z*7.31)*123.373,seed=phase-Math.floor(phase)
     for(let j=i;j<end;j+=3){
       const dx=p[j]-x,dy=p[j+1]-y,dz=p[j+2]-z
       st[j]=dx*ax+dy*ay+dz*az
       st[j+1]=dx*bx+dy*by+dz*bz
       st[j+2]=seed
       bounds[j]=.5*w;bounds[j+1]=.5*h;bounds[j+2]=pair?1:0
     }
     i=end
   }
   g.setAttribute('panel124',new T.BufferAttribute(st,3))
   g.setAttribute('bounds124',new T.BufferAttribute(bounds,3))
 }
 const vary='varying vec3 en124,st124,box124;\n'
 const util=`
 uniform float day124;
 float hash124(vec3 p){
   vec3 q=fract(p*vec3(.1031,.1030,.0973));
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
 }
 float scale124(float t){return 1.-smoothstep(.21,.89,t);}
 float noise124(vec3 p){
   vec3 i=floor(p),a=fract(p),w=fwidth(p);
   a=a*a*(3.-2.*a);
   vec3 k=vec3(1.,0.,1.);
   float z0=mix(mix(hash124(i),hash124(i+k.xyy),a.x),
                mix(hash124(i+k.yxy),hash124(i+k.xxy),a.x),a.y);
   float z1=mix(mix(hash124(i+k.yyx),hash124(i+k.xyx),a.x),
                mix(hash124(i+k.yxx),hash124(i+k.xxx),a.x),a.y);
   return .5+.69*scale124(max(max(w.x,w.y),w.z))*(mix(z0,z1,a.z)-.5);
 }
 float border124(float d){
   vec2 xy=box124.xy-abs(st124.xy);
   return box124.z*(1.-smoothstep(0.,d,min(xy.x,xy.y)));
 }
 vec3 perturb124(vec3 n,float h){
   vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
   vec3 bu=cross(dv,n),bv=cross(n,du);
   float det=dot(du,bu);
   vec3 grad=sign(det)*(dFdx(h)*bu+dFdy(h)*bv)/max(abs(det),1.e-11);
   return normalize(n-grad*min(1.,.75/max(.001,length(grad))));
 }
 // Local angular approximation to sky and snow, not a reflected scene.
 vec3 winter124(vec3 n){
   vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),n),viewMatrix);
   float edge=.13+.067*sin(12.*r.x+4.*r.y)+.024*sin(26.*r.y-9.*r.x);
   vec3 distant=mix(vec3(.085,.102,.127),vec3(.56,.706,.88),smoothstep(edge-.025,edge+.07,r.z));
   vec3 env=mix(distant,vec3(.42,.485,.54),1.-smoothstep(-.24,-.042,r.z));
   return env*mix(vec3(.09,.132,.231),vec3(1.),day124);
 }
 `
 const body={
   plaster:`
     float wash=noise124(en124*vec3(2.7,2.7,4.6));
     float rain=noise124(en124*vec3(37.,37.,2.8));
     float sand=noise124(en124*121.);
     float pores=noise124(en124*635.);
     float low=1.-smoothstep(0.,.275,box124.y+st124.y);
     float run=smoothstep(.46,.69,rain)*(.12+.23*low);
     float pit=smoothstep(.565,.76,sand);
     diffuseColor.rgb*=max(.25,.95+.72*(wash-.5)-run-.14*pit+.19*(pores-.5));
     roughnessFactor=clamp(.65+.36*sand,.6,.94);
     normal=perturb124(normal,.0027*wash+.00155*(sand+.58*pit)+.00043*pores);
   `,
   reed:`
     float slip=noise124(st124*vec3(18.,4.1,23.));
     float fray=noise124(st124*vec3(660.,12.,31.));
     float band=noise124(st124*vec3(118.,2.5,23.));
     float sag=noise124(en124*vec3(2.5,2.5,1.1));
     float turn=st124.x*162.+1.45*slip+st124.z;
     float aa=scale124(fwidth(st124.x)*162.);
     float arc=cos(turn*6.2831853)*aa;
     float strand=.84+.66*(band-.5)+.38*(fray-.5)+.16*arc;
     float t=en124.z*4.8+.17*sag+.014*arc;
     float span=fwidth(en124.z)*4.8;
     float k=floor(t+.5);
     float gap=abs(abs(t-k)-.016);
     float cord=(1.-smoothstep(.003,.015+.45*span,gap))*.018/(.018+span);
     cord*=.68+.31*cos((turn+k)*3.14159265)*aa;
     diffuseColor.rgb=mix(diffuseColor.rgb*(strand+.12),vec3(.095,.064,.029),cord);
     roughnessFactor=.53+.39*fray;
     normal=perturb124(normal,.0006*arc+.00148*cord+.00034*fray);
   `,
   metal:`
     float coat=noise124(en124*12.);
     float stain=noise124(en124*92.);
     float fine=noise124(en124*432.);
     float rim=border124(.0022);
     float rust=smoothstep(.866,1.053,stain+.45*coat+.07*rim);
     float bare=rim*smoothstep(.29,.57,stain);
     vec3 oxide=mix(vec3(.094,.036,.014),vec3(.254,.103,.033),coat);
     vec3 paint=diffuseColor.rgb*(.62+.69*coat);
     diffuseColor.rgb=mix(mix(paint,vec3(.235,.23,.213),bare),oxide,rust);
     metalnessFactor=(.54+.4*bare)*(1.-.92*rust);
     roughnessFactor=.29+.22*fine-.15*bare+.36*rust;
     normal=perturb124(normal,.00055*rust+.00019*fine);
     totalEmissiveRadiance+=winter124(normal)*diffuseColor.rgb*metalnessFactor*.42;
   `,
   paper:`
     float fleck=noise124(st124*vec3(630.,91.,19.));
     float fibre=noise124(st124*vec3(135.,480.,47.));
     float cloudy=noise124(en124*11.);
     diffuseColor.rgb*=.59+.39*cloudy+.26*fleck+.15*fibre-.17*border124(.028);
     normal=perturb124(normal,.00025*(fleck+.63*fibre));
     float glow=(.032+.136*st124.z)*(1.-.82*day124);
     totalEmissiveRadiance+=diffuseColor.rgb*glow*vec3(1.,.71,.395);
     roughnessFactor=.83;
   `,
   glass:`
     float ripple=noise124(st124*vec3(3.8,1.7,17.));
     float run=noise124(st124*vec3(48.,2.9,11.));
     float grain=noise124(st124*vec3(241.,119.,9.));
     float mist=smoothstep(.65,1.22,.56*border124(.065)+run+.31*grain);
     diffuseColor.rgb=mix(diffuseColor.rgb*.76,vec3(.125,.151,.156),mist);
     roughnessFactor=.072+.286*mist+.052*st124.z;
     normal=perturb124(normal,.003*ripple+.00005*grain*mist);
     float view124=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
     float fresnel124=.043+.957*pow(1.-view124,5.);
     totalEmissiveRadiance+=winter124(normal)*(.038+.64*fresnel124)*(1.-mist*.53);
   `
 }
 function finish(kind,src){
   const m=new T.MeshStandardMaterial({name:'R124 '+kind,color:src.color.clone(),
     vertexColors:true,side:src.side,fog:src.fog,roughness:.72})
   m.customProgramCacheKey=()=> 'materials124-'+kind
   m.onBeforeCompile=shader=>{
     shader.uniforms.day124=day
     shader.vertexShader=vary+'attribute vec3 panel124,bounds124;\n'+
       shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\nen124=position;st124=panel124;box124=bounds124;')
     shader.fragmentShader=vary+shader.fragmentShader
       .replace('void main() {',util+'\nvoid main() {')
       .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{'+body[kind]+'}\n')
   }
   return m
 }
 for(const o of world.children){
   if(!o.isMesh)continue
   const kind=/^(glass|plaster|paper|reed|metal)12[2-7](?:\.\d+)?$/.exec(o.name)?.[1]
   if(!kind)continue
   if(!made.has(kind))made.set(kind,finish(kind,o.material))
   panel(o.geometry)
   o.material=made.get(kind)
 }
 return value=>{day.value=Math.max(0,Math.min(1,value))}
}

// Both the Cycles corner stream and Three geometry pass through this code.
// ENU metres. A and C are the common diagonal in both quad emitters.
function grain122(p,c,key){
 const N=p.length,uv=new Float32Array(2*N/3),coat=new Float32Array(N)
 const shell=key==='homes', straw=key==='thatch123'
 let pairs=0,unpaired=0,area=0
 function same(i,j){return p[i]===p[j]&&p[i+1]===p[j+1]&&p[i+2]===p[j+2]}
 for(let i=0;i<N;){
   const paired=i+18<=N && ((same(i,i+9)&&same(i+6,i+12))||(same(i,i+15)&&same(i+6,i+9)))
   const end=i+(paired?18:9)
   if(paired)pairs++;else unpaired++
   let x=p[i+3]-p[i], y=p[i+4]-p[i+1], z=p[i+5]-p[i+2]
   const dx=p[i+6]-p[i+3],dy=p[i+7]-p[i+4],dz=p[i+8]-p[i+5]
   let nx=y*dz-z*dy,ny=z*dx-x*dz,nz=x*dy-y*dx
   const norm=Math.sqrt(nx*nx+ny*ny+nz*nz)||1
   nx/=norm;ny/=norm;nz/=norm
   const a=x*x+y*y+z*z,b=dx*dx+dy*dy+dz*dz
   if(b>a){x=dx;y=dy;z=dz}
   // Broad uncut shell walls get vertical courses. Preserve all snow and
   // midnight blue window colours in the mixed background batch.
   const wall=shell&&c[i]>.054&&c[i]<.50&&c[i]>c[i+2]*1.18&&Math.abs(nz)<.1
   const active=!shell||wall||c[i]>c[i+2]*1.12
   if(wall){x=0;y=0;z=1}
   const l=Math.sqrt(x*x+y*y+z*z)||1
   const dir=(Math.abs(z)>.55*l?z:x+y*.27)<0?-l:l
   x/=dir;y/=dir;z/=dir
   const u=ny*z-nz*y,v=nz*x-nx*z,w=nx*y-ny*x
   const mx=.5*(p[i]+p[i+6]),my=.5*(p[i+1]+p[i+7]),mz=.5*(p[i+2]+p[i+8])
   const phase=Math.sin(mx*12.77+my*3.431+mz*9.39)*171.713
   const rand=phase-Math.floor(phase)
   // Stable regions of weathering span several bays; adjacent boards have
   // their own cut, finish and offset. Shift exposed silver surfaces cooler.
   const weather=.5+.24*Math.cos(mx*.183+my*.234)+.26*Math.sin(my*.349-mx*.12)
   const dry=straw?.05:Math.min(.86,weather*.75+rand*.13)
   const cut=wall?0:rand,wide=wall?1:1.04+rand*.31
   const tint=(.92+rand*.17)*(1+dry*.39)
   const shade=straw?1.03:tint
   const off=wall?0:(phase*127%1)
   const scale=(straw?.57:.25)*(wall?1:1+.16*rand)
   for(let j=i;j<end;j+=3){
     const f=j/3*2
     uv[f]=((p[j]-mx)*x+(p[j+1]-my)*y+(p[j+2]-mz)*z)*scale+cut
     uv[f+1]=wall?p[j]*u+p[j+1]*v:((p[j]-mx)*u+(p[j+1]-my)*v+(p[j+2]-mz)*w)*wide+off
     // Using a separate mask keeps the original albedos and surface IDs intact.
     coat[j]=active?shade:0
     coat[j+1]=dry
     coat[j+2]=wall?1:0
   }
   if(active)area+=norm*(paired?1:.5)
   i=end
 }
 return {uv,coat,pairs,unpaired,area}
}
// No colour-space conversion: R modulation, G displacement, B roughness.
async function loadCedar122(T){
 try{
   const t=await new T.TextureLoader().loadAsync('./cedar-122.png')
   t.wrapS=t.wrapT=T.RepeatWrapping
   t.anisotropy=4
   return t
 }catch{return null}
}
function dress122(T,world,texture,weather){
 const day={value:1},done=new Set()
 for(const o of world.children){
   if(!o.isMesh)continue
   const wood=texture&&['homes','wood','crossgrain','timber122','timber123','timber125','timber126','timber127','byreWood132','pileWood132','pileBark132','porchWood133','courtsWood133','storeWood133','hallWood134','railWood134','farmWood134','firWood134','shopWood135','grainWood135','gableWood135','courtWood136','firWood136','firWood137','hutWood137','yardWood137','windWood137','thatch123'].includes(o.name)
   const glass=['glass','glass122'].includes(o.name)
   const light=o.name==='light',paper=o.name==='paper122'
   const plaster=o.name==='plaster122'
   if(!wood&&!glass&&!light&&!paper&&!plaster)continue
   if(wood){
     const g=o.geometry,a=g.attributes
     if(!a.position||!a.color||g.index)continue
     const {uv,coat}=grain122(a.position.array,a.color.array,o.name)
     const wear=o.name==='homes'||o.name==='thatch123'?new Float32Array(coat.length):weather.process(a.position.array,o.name)
     g.setAttribute('wear125',new T.BufferAttribute(wear,3))
     g.setAttribute('cut122',new T.BufferAttribute(uv,2))
     g.setAttribute('coat122',new T.BufferAttribute(coat,3))
   }
   const m=o.material
   if(done.has(m))continue
   done.add(m)
   const prior=m.onBeforeCompile,key=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>key+'-houses122-'+o.name
   m.onBeforeCompile=function(s,r){
     prior.call(this,s,r)
     s.uniforms.day122=day
     const vary='varying vec3 enu122;\n'+(wood?'varying vec2 st122;varying vec3 finish122,age125;\n':'')
     s.vertexShader=vary+(wood?'attribute vec2 cut122;attribute vec3 coat122,wear125;\n':'')+
       s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nenu122=position;'+(wood?'st122=cut122;finish122=coat122;age125=wear125;':''))
     s.fragmentShader=vary+'uniform float day122;\n'+s.fragmentShader
     if(wood){
       s.uniforms.cedar122={value:texture}
       s.fragmentShader='uniform sampler2D cedar122;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       float boardPitch=st122.y*5.6;
       float footprint122=fwidth(boardPitch);
       float thin122=1.-smoothstep(.20,.80,footprint122);
       float joint122=1.-smoothstep(.009,.024+.53*footprint122,abs(fract(boardPitch+.5)-.5));
       vec2 uv122=st122+finish122.z*vec2(.269,.39)*floor(boardPitch);
       vec3 aged122=textureGrad(cedar122,uv122,dFdx(st122),dFdy(st122)).rgb;
       float fade122=mix(finish122.y,.05,age125.z);
       vec3 old122=diffuseColor.rgb;
       vec3 silver122=vec3(dot(old122,vec3(.39,.46,.15)))*vec3(.96,1.,1.045);
       float cut122Value=clamp(1.+(aged122.r-.497)*2.65,.24,1.96);
       float seam122=finish122.z*thin122*joint122;
       float mask122=step(.01,finish122.x);
       diffuseColor.rgb=mix(old122,mix(old122,silver122,fade122*.76)*finish122.x*cut122Value*(1.-.56*seam122),mask122);
       float damp125=age125.y*clamp(1.34-aged122.r*.67,.38,1.24);
       vec3 timber125=diffuseColor.rgb;
       vec3 fibre125=vec3(dot(timber125,vec3(.39,.46,.15)))*vec3(1.,1.02,1.065);
       timber125=mix(timber125,fibre125*1.52,age125.x);
       timber125=mix(timber125,timber125*vec3(1.74,1.32,.94)+vec3(.031,.018,.009)*cut122Value,age125.z);
       diffuseColor.rgb=timber125*(1.-damp125*.51);
       // Mikkelsen surface gradient in view space, so grain stays fixed on camera movement.
       vec3 dx122=dFdx(-vViewPosition),dy122=dFdy(-vViewPosition);
       vec3 r122=cross(dy122,normal),s122=cross(normal,dx122);
       float det122=dot(dx122,r122);
       float h122=.0023*aged122.g-.001*seam122;
       vec3 slope122=(r122*dFdx(h122)+s122*dFdy(h122))*sign(det122)/max(abs(det122),1.e-10);
       normal=normalize(normal-slope122*mask122*.68);
       vec3 half122=normalize(normalize(vViewPosition)+mat3(viewMatrix)*vec3(-.44,-.38,.81));
       float sheen122=pow(max(0.,dot(normal,half122)),mix(84.,12.,aged122.b*(1.-.63*damp125)));
       totalEmissiveRadiance+=mask122*day122*vec3(.017,.018,.019)*sheen122*(1.-aged122.b+.87*damp125);
       `)
     }else{
       const fragment=glass?`
         vec3 ray122=normalize(enu122-cameraPosition);
         vec3 n122=normalize(cross(dFdx(enu122),dFdy(enu122)));
         vec3 reflect122=reflect(ray122,n122);
         float sky122=smoothstep(-.05,.17,reflect122.z);
         float edge122=pow(1.-abs(dot(ray122,n122)),4.);
         float lintel122=.65+.35*smoothstep(-.25,.36,reflect122.z);
         vec3 tint122=mix(vec3(.066,.077,.081),vec3(.12,.17,.23),sky122);
         outgoingLight+=tint122*lintel122*(.19+edge122*.65)*(.14+.86*day122);
       `:light?`
         float pane122=sin(enu122.x*.97+enu122.y*1.52-enu122.z*1.3);
         float warm122=.78+.22*pane122;
         outgoingLight*=warm122;
         outgoingLight=mix(outgoingLight,mix(outgoingLight,vec3(.34,.34,.31),.49),day122);
       `:paper?`
         outgoingLight+=vec3(.11,.072,.036)*(1.-day122)*diffuseColor.rgb;
       `:`
         float mottle122=sin(enu122.z*11.+sin(enu122.y*7.))*sin((enu122.x+enu122.y)*17.);
         outgoingLight*=1.+mottle122*.043;
       `
       s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',fragment+'\n#include <opaque_fragment>')
     }
   }
 }
 return value=>{day.value=value}
}
async function pathGeometry121(T){
 if(typeof DecompressionStream==='undefined')return []
 try{
   const r=await fetch('./cut-121.bin')
   if(!r.ok||!r.body)throw Error('Missing cut')
   const raw=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
   return unpackCut(T,raw)
 }catch(e){console.warn('Wada path fallback',e);return []}
}
function unpackCut(T,raw){
 const view=new DataView(raw),layers=[]
 let i=0
 function take(count){const j=i;i+=count;return raw.slice(j,i)}
 for(const name of ['cut','plinth','clumps','grit']){
   const n=view.getUint32(i,true),m=view.getUint32(i+4,true)
   if(n<3||m%3||n>250000||m>1000000)throw Error('Invalid edge layer')
   const origin=[8,12,16].map(k=>view.getFloat32(i+k,true))
   i+=20
   const xyz=Float32Array.from(new Int16Array(take(n*6)),(v,j)=>origin[j%3]+v/4000)
   const colors=new Uint8Array(take(n*3))
   const ix=new Uint32Array(take(m*4))
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(xyz,3))
   geo.setAttribute('color',new T.BufferAttribute(colors,3,true))
   geo.setIndex(new T.BufferAttribute(ix,1));geo.computeVertexNormals()
   const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:name==='grit'?.77:.95})
   const mesh=new T.Mesh(geo,mat)
   mesh.name='Wada path · '+name
   mesh.receiveShadow=true;mesh.castShadow=true;layers.push(mesh)
 }
 if(i!==raw.byteLength)throw Error('Unexpected cut length')
 return layers
}
// Night fill attenuated by distance to snow and two paper apertures.
// Coordinates follow the same ENU light cards as in the Blender master.
function glow121(T,world){
 const dusk={value:1},done=new Set()
 for(const o of world.children){
   if(!o.isMesh||done.has(o.material))continue
   const timber=['wood','reed','endgrain','crossgrain'].includes(o.name)
   const road=['paving','packed','lane129'].includes(o.name)
   const edge=o.name.startsWith('Wada path')
   if(!timber&&!edge&&!road)continue
   const m=o.material,prior=m.onBeforeCompile,key=m.customProgramCacheKey()
   done.add(m)
   m.customProgramCacheKey=()=>key+'-bounced-'+o.name
   m.onBeforeCompile=function(s,renderer){
     prior.call(this,s,renderer)
     s.uniforms.night121=dusk
     s.vertexShader='varying vec3 q121;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nq121=position;')
     s.fragmentShader=`varying vec3 q121;
 uniform float night121;
 float bounce121(vec3 l,vec2 size){
   vec3 r=vec3(l.x,max(abs(l.y)-size.x,0.),max(abs(l.z)-size.y,0.));
   return smoothstep(-.3,.14,l.x)/(1.+dot(r,r)*1.6);
 }
 float hash121(vec2 p){
   vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
   v+=dot(v,v.yzx+33.33);
   return fract((v.x+v.y)*v.z);
 }
 float noise121(vec2 p){
   vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(hash121(i),hash121(i+vec2(1,0)),f.x),
              mix(hash121(i+vec2(0,1)),hash121(i+1.),f.x),f.y);
 }
 `+s.fragmentShader.replace('#include <opaque_fragment>',`
   float near121=1.-smoothstep(15.,43.,distance(cameraPosition,q121));
   if(near121>.001){
     vec3 w=q121;
     float light121=bounce121(vec3(127.41,-232.29,-6.02)-w,vec2(.81,.8))+
       bounce121(vec3(128.17,-219.31,-5.95)-w,vec2(.81,.76));
     ${timber?`
     vec2 st121=vec2(dot(w.xy,vec2(.91,1.)),w.z);
     float ripple=noise121(st121*vec2(5.,2.7));
     float fibre=noise121(st121*vec2(202.,4.7)+ripple*3.);
     float shelter121=.54+.46*smoothstep(-7.8,-5.9,w.z);
     outgoingLight+=night121*(vec3(.0068,.0106,.0177)*shelter121+
       vec3(.109,.041,.013)*light121)*near121;
     outgoingLight*=1.+near121*(.27*(ripple-.5)+.21*(fibre-.5)*(1.-smoothstep(.002,.021,fwidth(st121.x))));
     `:`
     float mottled=noise121(w.xy*4.2)*.7+noise121(w.xy*23.)*.3;
     float grain=noise121(w.xy*172.);
     float fade=1.-smoothstep(.002,.015,length(fwidth(w.xy)));
     ${road?`
       float here=1.-smoothstep(5.2,6.6,length(w.xy-vec2(122.55,-236.3)));
       here*=.14+.62*smoothstep(-236.3,-232.35,w.y);
       float crystal=.46*noise121(w.xy*3.1)+.26*noise121(w.xy*22.)+.28*noise121(w.xy*78.);
       float stroke=mix(noise121(w.xy*vec2(4.,88.)),noise121(w.xy*vec2(71.,3.1)),mottled);
       float ice121=smoothstep(.35,.68,crystal);
       outgoingLight*=mix(1.,(.74+.63*ice121)*(.88+.24*stroke),here);
     `:''}

     outgoingLight*=1.+near121*((mottled-.5)*.24+fade*(grain-.5)*.23);
     outgoingLight+=near121*light121*night121*vec3(.16,.055,.012);
     `}
   }
   #include <opaque_fragment>`)
   }
 }
 return day=>{dusk.value=1.-day}
}
// Frozen 60 Hz simulation. No integration with saves, no cross-tab state.
function roofEvent(T,world,data){
 const {origin:o,right:r,out:w,rate,body,frame}=data
 const decode=s=>new Int16Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
 data.first=Math.min(...body.map(b=>b[3]))
 const path=decode(data.flight),bed=decode(data.base),field=decode(data.height)
 const place=(v,d,h)=>[o[0]+v*r[0]+d*w[0],o[1]+v*r[1]+d*w[1],o[2]+h]
 const material=new T.MeshStandardMaterial({color:0xe1ecf5,roughness:.92})
 const clods=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),material,body.length)
 const tmp=new T.Object3D(),indices=[],pos=[],colors=[]
 clods.frustumCulled=false
 clods.name='Museum · sliding snow'
 const g=new T.BufferGeometry()
 for(let i=0;i<49;i++)for(let j=0;j<61;j++){
   const k=i*61+j
   pos.push(...place(1.3+i*.05,j*.05,bed[k]*.0001))
   colors.push(1,1,1)
   // Exclude surfaces outside the footprint, in particular the pail at the door.
   if(i&&j&&[k-62,k-61,k-1,k].some(q=>field[(frame.length-1)*bed.length+q]>0))
     indices.push(k-62,k-61,k-1,k-61,k,k-1)
 }
 g.setIndex(indices)
 const p=new T.Float32BufferAttribute(pos,3),c=new T.Float32BufferAttribute(colors,3)
 g.setAttribute('position',p);g.setAttribute('color',c)
 const pile=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92}))
 pile.name='Museum · fresh deposit'
 pile.frustumCulled=false
 world.add(clods,pile)
 const heading=Math.atan2(r[1],r[0])
 let previous=-2,elapsed=0,running=false,seen=false
 function pose(t){
   const f=Math.max(0,Math.min(179.99,t*rate)),lo=Math.floor(f),frac=f-lo
   let count=0
   for(let i=0;i<body.length;i++){
     const [v,h,leave,land,spin]=body[i]
     if(t>=land)continue
     const k=2*(lo*body.length+i),l=k+body.length*2
     const d=(path[k]*(1-frac)+path[l]*frac)*.001,z=(path[k+1]*(1-frac)+path[l+1]*frac)*.001
     tmp.position.set(...place(v,d,z))
     const air=Math.max(0,t-leave)
     tmp.rotation.set(.904+air*spin,air*spin*.41,heading+air*spin*.17,'ZYX')
     tmp.scale.set(.043,.064,h*.61)
     tmp.updateMatrix();clods.setMatrixAt(count++,tmp.matrix)
   }
   clods.count=count;clods.instanceMatrix.needsUpdate=true
   clods.visible=count>0
   let sample=-1
   while(sample+1<frame.length&&frame[sample+1]<=f)sample++
   pile.visible=sample>=0
   if(sample!==previous&&sample>=0){
     for(let k=0;k<bed.length;k++){
       const rise=field[sample*bed.length+k]*.0001
       const edge=Math.min(1,rise*24)
       p.setZ(k,pos[k*3+2]+rise-.009*(1-edge))
       const rough=.96+.032*Math.sin(17*k+Math.cos(k*11))
       const shade=rough*(.68+.32*edge)
       c.setXYZ(k,.81*shade,.88*shade,.97*shade)
     }
     p.needsUpdate=true;c.needsUpdate=true
     g.computeVertexNormals()
   }
   previous=sample
 }
 function play(replay=false){
   if(seen&&!replay)return
   seen=true;running=true;elapsed=replay?-.85:0
   pose(0)
 }
 function tick(dt,audio,camera){
   if(!running)return false
   const old=elapsed
   elapsed+=Math.min(.1,dt)
   if(old<.24&&elapsed>=.24)audio.rush(camera,place(2.55,0,4.1),false)
   if(old<data.first&&elapsed>=data.first)audio.rush(camera,place(2.55,1.42,.25),true)
   pose(Math.max(0,elapsed))
   if(elapsed>=2.12)running=false
   return true
 }
 pose(0)
 return {play,tick,pose,clods,pile}
}
// West apron at Wada. Precomputed sky visibility in the original roof frame.
// Apply it to the receiving snow only. Emissive windows retain their radiance.
function skyUnderEave(T,world){
 const bytes=Uint8Array.from(atob('hIOCgX56dXJwbmxqaWZkYl9dXF1dW1lXVlVSTEM6MCAOAwAAAAAAAAABAgICAgEAAAAAAAEBAgMDAwMDAwMDAwMDAwMDAwMDAwIBAQEBAQEAAAAAAAAAAQEAAAAAAAAAAAABAQEBAQEBAQEBAQEAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAAAAAAAAAAAAQEBAQEBAQEBAQEAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAQEBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAQEBAQEBAQEBAQEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAQAAAAEBAQEBAQEBAQEBAQAAAAAAAAAAAQEBAQEBAAAAAAAAAAAAAQEBAQEBAQEAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAAAAEAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEAAAAAAAAAAAAAAAEBAgIDAwMDAwMDAwIBAQEBAQEBAQEBAQEBAQECAwMDAgICAgIBAQECAgICAQEBAQAAAAADDyM1QEZLTlFVW2BjZGRiYF9fYGJkaW9zdXZ4enx9f4KGhIOCgX55dXJwbmxqaGZkYV5dXF1dW1lXVlRRS0I5MCAOAwAAAAEBAQEBAQICAQEBAAAAAAABAgIDAwMDAwMDAwMDAwMDAwMDAwICAgICAgIBAAAAAAEBAgIBAQAAAAAAAQECAgICAgICAgICAgIBAQAAAAABAQICAgICAgICAgICAgICAgICAgICAgEBAAAAAQEBAQAAAAAAAAEBAgICAgICAgICAgIBAAAAAAABAQICAgICAgICAgICAgICAgICAgICAgICAgICAgIBAAAAAAAAAAABAQICAgICAgICAgICAgICAgICAgEBAAAAAAEBAgICAQEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQICAgICAgICAgICAgICAgICAgICAgEBAAAAAAABAQEBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQECAgICAgICAgICAgIBAQEBAQEBAQAAAAAAAAEAAAAAAAABAQICAgICAgICAgICAgIBAgICAgICAgICAgICAgEBAAAAAAEBAgICAgICAQEAAAAAAAEBAQECAgICAgIBAQAAAAABAQICAgICAgICAgICAgICAgICAgICAgICAgIBAQAAAAABAQIBAQAAAAABAQICAgICAgICAgICAgICAgICAgIBAQAAAAABAQICAgICAgICAgICAgICAgICAgICAgEAAAAAAAAAAQECAQICAgICAgICAgICAgICAgICAQAAAAABAQICAgICAgICAgICAgICAgICAgICAgICAgEBAAAAAAABAgICAgICAgICAgICAgICAgICAgICAgICAQEAAAAAAQECAgICAgICAgICAgICAgICAgIBAQAAAAAAAAAAAAABAQIDAwMDAwMDAwICAgICAgICAgICAgICAgICAwMDAgEBAQEBAQICAgICAgICAgEAAAADECU2QEZLTlBUWl9iZGViYF9fYGFkaW9zdXZ4e3x9f4KGg4OCgX55dXJwbWtqaGZjYV5dXV1cWlhXVlRRS0M6MSEPAwAAAAECAgEAAAEBAQEBAQAAAAABAgIDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAgIBAAAAAAECAgICAQAAAAAAAQIDAwMDAwMDAwMDAwICAQAAAAABAgIDAwMDAwMDAwMDAwMDAwMDAwMDAgIBAAAAAAEBAQAAAAAAAAECAgMDAwMDAwMDAwIBAAAAAAABAgMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwIBAAAAAAAAAAABAgIDAwMDAwMDAwMDAwMDAwMDAgIBAAAAAAECAgMCAgEAAAAAAAAAAAAAAAAAAAAAAAAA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AQUKDQ4ODg0ODw8ODg4ODg4ODg8QEA8ODxASExMSEBAREhMUFBQUFBMSEhMTFBQTEhISEhISEhISExISEhMTExMSEhITExQVFhUUExMREREREREREhMTExMTExMTExQUExIRERITFRcYGBgWFRMSERESEhESExQTExISEhISExQUExMSEhMUFRYWFhYWFxcYGRoaGRkYFxcXFxcWFRQTExISExQTEhITExQUFRYXFxcXFhUVFhgZGBgXFhQTExMUFBMREBESExMUFRUUExMTExMUFhcXFxcXFhQTEhISERAQERMVFhYVFRQTEhITFRYWFhYWFRUWFxcWFhYWFhYVFBQUExQVGBobGhkXFRMTFBYWFxgZGRgYFxcXGBobGhgWFRMTExUWFxgYGBcXFxYWFhcYGRobGxoZGBcYGRkaGhkXFxcXFxcYGBgYGRoaGxwdHR4fIB8eHh8fHx8fHyAgISIkJScoKiwuMTIyMzQ2ODo9QENEREVGRkdJS0tMTlFSVFVVVFRWWVtdX19fYmhtb3F0eH2AgoWHioaCfnp3c3FvbmxqZ2RhXlpWU1FRUVBPTUtIR0ZFRUREQkA+Ozk5OTk3NjY2NTU0MS8sKiclJCQkIiEhISAfHx8fHh4fHx4eHBwcHBoaGhsaGRkYGBocHR0dHBsbGxobGxoaGRkYGRkZGBgYGRobGhoZGRobHBwcHR0bGhsbGhoaGxsbGhkZGRkYGRkYFxYVFRYYGBkYFxYWFxgZGRkZGRkaGhkZGRkYGBcXGBkaGhoZGRoaGRkZGRkXFxcYGBgZGRoaGhkYFxYWFRUUFBQVFRUUExMUExEPDg8PDw4PEBEREREQEBAOCgQBAAAAAAAAAAAAAAABAgIDAgIBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQICAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMCAgEAAAAAAAAAAAAAAAAAAQQJDQ8PDw8QEREQDw8RERERERESERAPEBIUFhYUERERExQVFRUVFRYWFhYWFhUUExMTFBQUFBQVFRQUExQUFBUUFBMUFRcZGRgWFhYWFhYWFRUUFBUVFRUUFBQTFBQVFBMTExMUFhgZGRkZGBgXFRUVFhYXFxYWFRQUFBQUFBUVFBMTExQWFxcXFxgZGhoaGxwcHBsbGhoaGhkYFxcWFRQVFRUUExMTFRYXGBkaGhgYGBgYGRobGxsaGBYUFBUWFxUTEhITFBUVFxgYFxYVFhYXGBgYGRkaGRcVFBUUExISExUXGBgXFxYWFhYWFxcXGBgYFxcYGBkZGRgXFhYVFBMTFBUWGBsdHRwbGRcWFxgZGRoaGhkYGBgZGhscGxkYFhQUFRcZGxwdHBoZGBgYGRobGxwdHR0dHRwcHB0dHRsaGRkZGBgYGRkaHB0dHh4eHR0fICEhISIiIiIiIiEhIiQmJygpKistMDM0NDY5PD9BQ0VFRkZHSElLTExNUFJUVldYVlZYWlxdX19eYWdtcXN1en6BhIeJi4iDfnp2cnBubWtpZ2RiX1tXVFJRUVBQT0xKSEdHRkREQ0E/Pjw6Ojk5ODg3NjY0MS8tKykmJSQlJSYlJCMjIiIiISEiIiIhIB4dHBsbHBwbGhoaGhweHyAfHh4fHh0eHh8eHhwcHR4dGxsaGxwcGxsaGxweHh4eHx8dHBwcHBwcHR0dHRwcHBsaGhoaGRkYGBkaGhsbGxoaGhscHBsbGxsbGxoaGxsaGhkZGhsbGxsbHB0dHBwcHBsaGhobHBwcHBsbGhoaGRkZGRgXFxgYGRkYFxYVFBMRERISEBASExMTExMSEhENBwIAAAAAAAAAAAAAAAABAgIDAwICAQEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAgIDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMCAgEAAAAAAAAAAAAAAAAAAAIGDA8QERESExMTEhITFBQUFBQUExEREhQWGBgVEhITFRYWFhcYGRkZGRkZGBcWFRUVFhcWFhYXFxYVFBQVFhYWFRQUFhkbHBsZGRoaGhkZGBgWFhcXFxcXFxYVFRYWFRUVFBUWFxgaGxoaGhoZGBcXGBoaGRgXFxYXGBgWFhcYFxUVFhcYGBkZGRocHBwcHBwcHBwcHBwdHRwaGhkYFxcXFxcXFRUVFxkaGhwdHBoZGRobHB0dHBwbGRcWFRYXFxcWFRUWFxcYGRoaGRgXGBkaGhoaGhsbGxkXFhcWFBQVFhcYGhsbGhoZGRkZGhsbGhkZGhoaGhoaGhoYGBcWFRQUFRcZGhwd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Pj08PDs7Ojo7Ozo6Ojo5Ojs7PD0+Pz8/Pj4+Pj08PT8+PDw8Ozo6Ozs7PDw8Ozo7PDw9Pj8/Pj09PkBAPz8/Pz49PDw8PDs7Ozs6Ojs7Ozw+P0BBQD9AQkNEREVFRENCQkJCQkFAQD8+PT09PT0+Pz8/Pz8/Pz8+Pj4/QEFCQkJCQkFBQkJBQD8+PT09PT0+QEBAQD8/P0BBQUFBQkFAP0BBQD49PTw7Ozw9Pj4/Pz4+P0BBQUJCQkFAQUFCQkJCQD49Pj4+PTw8PT08PT8/Pz4/QUJCQkJCQ0NBQUFBQUFAPz4+Pj89PT09PT09Pj9AQURGRkVFRUZGR0ZFRURDQ0NERENBPz49Pj9AQUJDQ0NEREZISUlISEZFRkZHSEhISEpLSkhISEhHRkZISUlLTE1QU1VWV1dXV1dYWFhZWVlaXV9hYmVnaGlpaWhnaGprbG5wcXJ1d3l5eXyAg4aIi46Sl5ufoqannpuYlpKOi4iFg4B/fn18enh3dXNycHBvbW1ucHBubWxpZmVkY2JiYF5bWFZWV1dWVVRUVldYWFdWVldWVFNUVVJQUE9OTUxLSklIR0hJSkpKS0xNS0tNTUxLSktMTU5OTUxLSUZFRkdHRkVFRENERUVFRUhKS0xMS0tMTEtKSkpJR0VCQEBAQUA/P0BBQkJCQkRGRkZGRkZGRUVGR0ZFRERFRENCQkJCQkJDREVFRkZGR0dISElJSEhISEhHR0dGRUVEQkJDQkJCQ0RGR0dGREJBQUJCQUFBQkNCQUBAPz08Ojk3MSIPAwAAAAAAAAAAAQIDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMEBAUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBAQDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDBAQFBQUEAwIBAAAAAAAAAAILHCw0Nzg6Ozs7Ozs7PD09PTw8Ozw8PDw8Ozw+QEFBQUFBQUJDQkFAQUJDQ0NEQ0FBQUFAPz8/Pz4+Pz8/QEJDRENEREREQkJCQ0NCQ0NCQUJDQ0JBQD8/QEA/Pz9BQkJDRERERENEREVEQ0NDQ0NCQkFAQEBAPz9AQEBAP0BBQ0RERERFR0hISUlIR0dHR0dHRkZFQ0NDQ0NEQ0JDQ0NDQkNERUVEREVFRUZFRUVFRUVGR0dHRURDQUFAQEFDREVFRENCQkNERERERURDQ0RFRURCQEBAQUFCQ0RFRENCQ0RFRUZHRkZFRkZGRkZGRkRDQ0NCQUFCQkJCQUJDREVGR0ZGRkdGRkZEREZGRkZHRkRDQkJCQUFCQ0NERUdHSEpLS0tJSUlJSUlISEhHR0dHR0ZGRURERERERUdISEhISUpMTk5NTEpJSkxMTExMTE5PTkxMTE1NTEpLS01PUFJVWVtdXV5eX15eXV1dXV1eYWNlZ2psbW9vb25tbW1tbXB0dnh6fH19fX+ChYmLjpKVmZ2hpamqoJ2bmpaTj4yIhoSBgH9+fnx6eXl3dXNxb25wc3NycG5raWhoaGdmZGJgXlxbXFxbWVhYW11dXFtaWlpaWVhYWFdWV1ZVVFNRT05MTE1OUFFQUFFSUlNTUlFPT1BRUlJRUFFQTkxMTExLS0pJSUlJSUlJSkxNTU5PT09QUE9PUE9OTUxJR0VERUZFRUVGR0dHR0dISUlJSUlISUlKTExMSkpLSkhHR0hIR0hISEhJSkpKSkpKS0xNTUxMTU1LSkpJSktJR0dHR0dISElKSkpKSEVDREREQ0NFRkdHR0ZFRURCQD87MR8MAgAAAAAAAAABAgIDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMEBAQEAwQEBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQQEAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwQEBQUFBQUEAwICAQAAAAAAAAEGFCYzODo9Pz9APz9AQUJCQkFAQEBAQEBAQEFERUZHR0ZGRkZGRUVERUZISEdISEZGRkZFRURDQ0RFRUVFRUdISUlJSUlIR0ZGRkdHR0dHR0hISEhGRUREQ0REQ0RGR0hKSkpKSUlKSklJSEdISEhJSEdGRUZGRENERUVFRUVFRkdJSUpLS0xMTk1MS0tLS0xNTUxJSEhISEhIR0dHSEhIR0hJS0pJSktLS0pKSUlJSElKS0tKSklIRkVEQ0RGSUpJSUhISElJSUlKSklISElKSklIR0ZFRUVGR0dISUlJSUpKSUlJSUlKSkpKSkpLS0pJSEhHR0dISEdHR0dJSkxNTExLS0pKSkpKSktLSkpLS0lHR0ZGRkZHSEpKS01OTk9PT09OTU1NTExMTU1NTUxMSklJSUlJSUlJSkxNTU5OTlBSU1NRUE5OUFFSUlNTU1RUUlBQUFFRUVFQUFFTVFZZXV9hYmRkZGNhYGBhYWBiZWhpa2xub3BxcXFxcXBwcXV4fH+AgIGCg4SHioyPk5eZm5+jp6qso6GfnZqXlJCMiYaDgYB/f359fX58eXZ0cnJzdHRzcXBvbm1tbW1qaGdmY2JiYmJgXl1dX2FhYF9eXV5eXl5dXV1eXl1cW1pYVlRTU1RVVlZWVVVWWFhXVlZWVldYWVhXVldWVFJSUlJQT05NTU5PT09PUFFRUVFSUlNUUlFSVFVUU1NRT01LSktLS0xMTExNTExMTU5OT05OT1BQUFFRUFBQTk1MTU5OTU5OTU1PUFFRUE9OTlBSU1NTU1JRT05OTk9OTEtMTE1NTU1OTk5OTUpISEhHRkdJSktMTEtLS0tJR0Q+LhcHAQAAAAAAAAABAgMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwQEBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUEBAMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMEBAUFBQUFBQUEAwMCAQAAAAAAAAADECY2PD9BREVGRURGR0dGRkVFRUVFRUVFRkdJSkpKSkpKSkpKSUlISUtNTk5OTkxLS0tKSkpJSElLTExMS0tMTU1NTUxMTExMTExMTE1OTk1MS0tLSkpKSUpKSktLTE1OT05OTk5NTU5OTk5OTk9PT05MTExMS0pKSkpMTUxMTE1PUFBRUFBQUlNSUVBQUVJUVFJQT09PTk1MS0tNTk5OTU1OT05OT1BRUE5OT1BQTk1OT05PUFBPTUtKSkpMTk9OT09QUFBQUE9QUFBPT09PT05OTk1LSkpLS0tMTU5QUFBQT05NTU5PT1BQUVFSUVBOTU1OT05OTk1NTk5PUFFRUVFRUFBQUFBRUVFRUFBQT05NTU1MS0xMT1FSUlNUVFRUVFNSU1NSUVFSVFVVVVRSUE9PTk5NTlBRUVJTVFRUVVZYWVhWVVRUVVZXWFlZWltaWFZWVlZWV1dYWFhZWlxfYWNkZmhpaWdlZWVlZWVnam1ub3BxcnNzc3R0dXV1eHx/goSFhYaHh4iLjpCTl5qcnqGkqKuup6ajoJ6bl5OPjIqIhoSBgICAgIB/fXt5eHl5eHd2dXV1dXR0dHNxcG5saWhoaGdmZWRjZGVmZmZmZWRkZWVkY2RlZGNiYmFfXVtZWlpaWlpaWVlaW1xdXV5eXl5eXl1dXV5dWldVVldVVFJSU1RVVVVVVVZWWFlZWVpaV1ZXWVpZWVhXVlVTUlJSUlNTUlNTVFRUVVVVVlZWVldWVlVVVVVVVFNTVVZWVFRUVFRVVVZXV1ZWVVZXWFhYWFhXV1ZVVVRUUlJRUlJTU1RUVFNSUE9OT09PTk9QUFBQT09QUFBPTElBLxUEAAAAAAAAAAECAgMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDBAQFBQUGBgYGBgYFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBAQDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwQEBQUFBQUFBQUFBAMCAQAAAAAAAAAEEyo8Q0VHSUpLSkpMTU1LSklJSktLS0xMTU5PTk5OT09PUFBPUFBQUFFTU1RUVFNSUlJRUFBPTk5QUlJSUVFRUVFRUVFRUlNUU1NTU1RUVFJRUVFRUFBQUFFRUVBQUFFRUlJUVVVUVFRUVVVVVVVVVVRTU1NTUlFSUlJSVFRTU1NVVVVVVVVWV1dYWFhYWFhZWVhXV1dWVVVTUlFRU1RTUlJUVVVUVVZWVVRVV1hXVVRUU1NUVVVVVFJSUVJTVFRSUlRVVldXV1ZWV1dXVlVVVVVUU1NSUFBQUFFSU1RVVVVWVlVUVVVWVldXV1dWVlVUU1NVVlVVVFRUVVVVVVVVVVZWV1dYV1dXVldYWFdWVVRUVVVUU1NUVldYWFlZWFhZWFdYWlpZWVlZWltbW1lXV1dXVVRTVVdYWVpaWlpaWlpcXV1cW1tbWltcXl5fYGFhX11eXl5eX19gYGFiY2VmaGpra2ttbm5tbGxtbW1vcXN0dnh5eHh3d3d4eXl6fICFh4iJiouLiouNkJOXm52eoaSnqq6xq6mnpKKfnJiUkY+OjIqHhYSEg4OCgH9+fn+Af317ent8e3l4eXl4dnRxbm1sa2trampra2tsbW9ubW1sa2ppaGhpaGZmZ2ZlY2BeXl5eXl5dXl5fYGJkZWVlZGJiYmFhYWJiX1xaWltaWVhYWVpaWlpbW1tcXmBhYWFhX11cXV1dXVxcXFtaWVlYWFlZWVpbXFxdXV1cXFxbW1tbW1taWVpbWllZWlxcW1paW1paWltcXV5eXV1cXFxbW1xdXVxcW1paWVhXV1dXWFhZWVhXVVRUVVZWVldXVVVUVFNTU1NSUE1GMhYEAAAAAAAAAAECAgMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDBAUFBQYGBwcHBwYGBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQQEAwMDAwMDAwMDBAQEBAMDAwQEAwMDAwMDAwMDAwMEBAUFBQUFBQUFBQUFBAMCAgEAAAAAAAAEFS9CSUxNTk9PUFBRUlJRUVBQUVJSUlJTVFVVVFRVVlZVVVZXWFlZWFhXWFhYV1dYWFhXV1dWVVVWV1dWVlZXV1ZWVldXWVtbWllZWVlZWFdXV1hYWFdWVlZWVlVVVVVVVldZW1xbW1paW1tbWllZWVlYWFlZWVhYWFlZWVlZWVpaW1paW1tcXFxdXl5fXl5eXV1cW1paWlpaWVhXV1dXV1dZW1tcXF1cW1pbXV1dXFtaWVlaWlpZWFhXV1dYWFhXV1haXF1dXVxdXV1cW1paW1pZWVlZWFdWVlZYWVhZWltcXFxbXF1dXV5dXFpaWVpaWlpaWltbWllZWlpaWVlaW1tcXV5fXl1dXFxcXF1cWllZW1tbW1tcXFxcXV1dXV1eXV1eYGFhYWFgX19eXVtbXFxcW1pZWltdX19fX19eX19hYmJhYmJiYmNkZWVmZmVkY2NlZmdnZmZmZmdoamttb3BxcG9wc3R0dHR0dHR1d3h5e35+fXx8fHx8fH19f4OHiouMjY6Ojo+Rk5aanp+hpKeqrbCzrq2qp6WjoJyZlZOSkpGPjYuKiomIhoSDgYKDg4KAgICAf318fX18e3l1cnFwcHBwcHBxcG9wcnR0c3NycG5tbGxsa2pqa2tpZ2VjYmJjY2RjZGVmZ2hpaWloZ2ZmZ2VkZGVlZGJgX2BfXV1dXl5fX2BhYmFhY2VlZWVlZWNjY2JiYWFhYWBfXl1dXl5eX2BhYWFiYmJhYV9fXl5eX2BfX2BgX15dXmBgYGBgYWFgX19fYWJiYmJhYWBgX2BhYWBfX19fX15dXVxcXF1dXl5dW1paWltbWltbWlpaWlhXVlZVVFFJNBcFAAAAAAAAAAECAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMEBQUFBgYHCAgICAcGBgUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUEBAMDAwMDAwMEBAUFBQUFBQUEBAMDAwMDAwMDBAQFBQUFBQUFBQUFBQUFBAMDAgEAAAAAAAAEFTBFTlFSU1RUVVVWV1dXV1ZWV1dXV1dYWVpaWltbXFtaWltdXl5eXVxcXF1dXFxdXVxcXFxbW1tcXFxbW1xcXV1dXl5eX2BfXl1dXV5dXVxdXV5eXl1cW1tcXFxbXFxcXF1fYGBgX15dXl9fXl1dXl5dXF1eXVxcXV5fX19gYGBgYGBfYGFhYWBhYWJiYmJiYmFfXl1dXl5fX15dXFtbW1xeX2BhYmJiYWBgYGFhYGBfX19fXl1cXFxbW1xcXV1eX19gYGFhYGFhYWFgX19fX15eXl5eXV1dXFxdXV1eX2BgYGFiYmJiYmFgYF9fX19fX15eX19fX15eX15eXV5fYGFiYmNjY2JiYWFgX2BgYF9eXl9fX2BgYWFhYmJiYmNjY2NlZmZnZmZlZGJhYF9fYF9eXV1dXV5gYmNjZGRkZGVnaGhnZmZnaGpra2tramhmZmdqbG1tbGtra2trbXBzdXZ2dnZ2d3h5eXl5eHh5e3x9f4CAgICAgICAgIGBgoaJjI+QkZGTk5SWmJqdoKKkqKqsr7K0sbCtqqilo6CcmZeWlpaVko+Ojo2MioiGhYSFhoaFhYSDg4OCgYGAf316d3Z2dnZ2dXV1dHN0dnd4d3Z2dXNxcG9vb29vcHBvbWppaGhpaWlpamtra2tsbWxsa2pqamlpaWlpaWhmZWVkYmFiY2RkZWVmZmZmZ2hoZ2doaGhpaWhnZmVlZWRkZGNkZGVlZWVlZWVlZWRkZGNjY2JiY2NjZGRkY2NjZGVlZWVlZmZmZWRkZmZmZmdmZWNjZGRkZWVkY2JjZGRjY2NjY2JjY2JhYWBgYGBfXl5eXl9gX11cW1taWFZQPCAJAQAAAAAAAQICAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwQEBQUGBgcICAgICAgHBgYGBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBAQDAwMDBAQFBQUFBQUFBQUFBAMDAwMDAwQEBQUFBQUFBQUFBQUFBQUFBQQDAgIBAAAAAAAEFjJHUVRVVldZWlpaW1xcW1tbXFxbXFxdXV5fYF9gYGBgYGBhYWBgYGBgYGFiYWFiYmFgYWFhYWFgYGFiYmNjY2RkY2NjYmJiYmFhYWJjYmJiYmJiYmFhYWFiYmJiYmJiY2NjY2RkY2FhYmJiYmJiY2NhYGFhYGBgYWJkZGVlZWVkZGRkZWVmZmVkZGVlZWVlZWRjY2NkY2NjY2RkY2JhYWJkZGRlZWVmZ2ZkY2RkZGRkZGNjY2JhYWJiY2RkY2NkZWVlZGRkY2NjZGVlZmZkY2JiY2NjY2NkZGNjY2NjY2RkZWZnZ2ZlZGNjY2RkZGNjY2NjY2NkZGRlZWRkY2RlZWZmZmZmZWVlZWVkY2RlZWVkY2NjY2RlZWdnZ2doaGhoaGhpamtramhoaGdmZWRkZGRiYWFiY2JjZWdpaWloaGlrbWxqaWlqbG1ub29ubWtqa21wcXJycXBwcHBxc3V4ent7e3t7fHx9fX18fHx+gICBgoODhIWFhYWFhISEhoiMkJKUlJWXmJiZm56goqWoq62usLS2srGvraqnpaKfnZuamJeVkpCOjY2Mi4qJiIiJi4uKiYiIiIiHhoaFhIF/fnx8fHt6enl4eHd4eXt8enp6eXh2dXR0dHR0dXZ1c3Bubm5ubW1tbm5ubm9xcXFxcG9ubm5tbm9vb21ra2tqaWhoaWlqaWhoaWlpamtramtsbG1tbm1sa2ppaWlqamlpaWppaWlpaGhoaGhoaGhpaWlpaGdmZmdnaGhpaWppaWlpaWlqamlqa2tqamtramhnZ2hpaWppaGdnaGhoaGhpaGhnZmZlZWVlZWRjYmJiY2NkY2JgYF9eXVtWSC8TAwAAAAAAAQIDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwQFBQUGBwgICAgICAgIBwcGBgUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQQEAwMEBAUFBQUFBQUFBQUFBQQDAwMDBAQFBQUFBQUFBQUFBQUFBQUFBQQDAwIBAAAAAAAEFjNJU1dZWltdXl5fYGBgYGBgYGBhYWJiYWJjY2NjZGVmZmZmZWRkZWVlZWZmZmZmZmZmZWZlZWVlZmZnZ2hoaGhoZ2dnZmZmZmZlZWZnZ2ZmZmZmZmZmZmZmZ2dnZmZmZmdnZ2dnZmZmZ2dmZmZnZ2dmZmVlZmZmZmdnaGhoaGdnZ2hoaGlpamlpaGhoaGloaGhoaGlqaWhnaGpqaWhnZ2hpaGhpaWlqa2tpaGdoaGlpaWhoZ2dnZ2hqa2tramlpaWlpaWloZ2dnaWprbGxqaGZmZ2hpaWlpaGhoaGdnZ2doampqaWlpaWhnZ2lpaWlpaGdnZ2lqampqamlpaGhoaWppaWlpaWhoaWloaGlpamppaGdnZ2hqa2xsbGtra2trbGxsbW1tbGxsbGxramlpamloZ2doaGhoam1ubm1sbGxtbm5tbG1ub29wcXJxcHBwcnR1dnd3dnV0dXZ4eXx+f39+fn9/f39/gYGBgIGDhISEhYaHiImJioqKiYiIioyPkpSVl5iam5ydn6Kjpairra+wsra4s7Kwr6ypp6WioZ+dm5iWk5GQj46Ojo6OjY2OkJCOjYyMjIyLi4qJiIaEgoGAgIB/f359fHx8fX9/f35/fn18e3t7eXh4eXp6eXZ0c3JycXFycnJxcnR1dnZ2dXRzc3Nyc3N0c3JwcHBwb25tbW5ubWxsbWxsbW5vb29wcXFxcXBvbm5vb29vb25tbW1tbW1tbW1tbW1tbW1ub29ubWxra2tsbG1tbW1tbW1tbW5ubW1ubm9vb29wcG5tbW1ubm5ubWxsbG1tbW1tbWxsbGxraWhoaGhnZ2hpaWhoZ2ZlZGRjYV5ZTzcYBQAAAAABAgIDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDBAUFBQYGBwgICAgICAgICAgHBgYGBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBAUFBQUFBQUFBQUFBQUFBQUEBAQEBQUFBQUFBQUFBQUFBQUFBQUFBQQDAwICAQAAAAAEFzVMVVpeYGJjZGRlZmZlZGRkZWVmZmZmZWVnaGhoaWpqampra2pqamtra2tsbGtsbGxrampqampra2tra2trbGxsbGtra2pqampqamtsbGtra2pqamtra2ppamtra2ppamtsbGxrampra2xsa2tra2tra2tra2xsbGxsbGxra2prbG1tbW1tbW1tbW1tbW1tbW1tbm5ubWxsbW5vbWxsa2xsbGxtbm5ubm5ubW1tbm5tbWxsbGxsbG1ub29ubm5ubW1ubm9ubW1vcG9vcHBubGtrbG1ubm1sbGxtbWxsbG1ub29ubW1ubm5tbW9vb25ubWxsbG1ubm1tbW1tbGtrbW5ubW5ubm1tbW1ubm9ubm5sa2tsbG1vcHFwcHBwb25vcHFxcHBwcXFxcXFwb25ubm5tbGxsbW1tbnBycnJycXFxcHBwcXN0c3NzdHV1dXZ3eXp6enp6enl5ent9f4GCg4OCg4ODg4KCg4SFhoeHiIiJiYqLjI2Oj4+OjY6Oj5CSlJaYmpyen6CipKaoqqyusLGytbi6tLOysa6sqqmnpaOhn5yamJeWlZSTk5WVlJOUlZSSkI+Pj4+Pj4+OjYyJh4WFhYWFhISDgoGAgoOEhISEg4GAgICAf359fn9/f358enh4d3d4eHd3d3l7e3t7e3p5eXh3d3d4eHd2dXV1c3JycnJzc3JycnFwcXN0dHR1dXV1dHNzc3R1dnZ0c3JycXFxcXJyc3Nzc3NycnJycnJycnJycXFycnJxcXJycnJycnNzcnJycnJzc3R0dHR0c3Jyc3NycnFxc3Rzc3NycnJyc3Jwbm1tbW1tbW5vbm1sa2pqamppZmJdUzoaBQAAAAABAgIDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMEBAUGBgcICAkJCQkJCAgICAgIBwcGBgUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQYGBgYGBQUFBQUFBQUFBQUFBQUGBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUEAwMCAQAAAAAFFzZOWF1iZWdoaWpqbGxra2tra2tra2pqamttb29vbm5tbW5vcHBwcHBwcHBxcXFxcnJxcHBwcXFxcXBvb3BwcHFxcXBwcHBvb29wcHBxcHBwcG9vcHBxcXBvb3BxcHBwcHFycnFxcHBwcHFycXBwcHBxcXFxcXJyc3JwcHBwcHBxcnNzcnJxcXFxcXJyc3Nzc3JycnJycnJycnNzcnFxcXFycnJycnJycnNzcnJyc3NycXFycnJyc3Nzc3JycnNzc3NzdHRzc3R1dXV0c3NzcnFxcnJycXJycnJycnJzc3NzdHR0c3Nzc3R0dHR0c3NycnFycnJycnFycnJxcXFxcnJzc3Nzc3Nzc3Jzc3Nzc3JxcXFyc3N1dnZ1dXZ2dXR0dXZ2dnZ2dnZ2dXV0c3NzcnJxcHFxcnNzc3R1dXZ3d3d3dnV1d3l5eHh4eHl6e3x9fn5+fn5+fn5/f4CChIaGh4eHiIiJiIeHh4iIiYqLjIyMjY6PkZKTk5KRkpOUlZaYmZucnp+hoqSmqKqsrrCxsrO1t7q8t7a2tbKwr62rqaelo6Ggnp2bmZiXmJmZmZiZmpmXlJOTkpKSk5OTk5GOjIuKi4uKiYiHhoWFhoeIiImJiIaEhISEg4KCg4SFhYSCgX9+fXx8fX19fX6AgH9/f35+fXx7e3x9fXx7enl5eHh3eHh4eHd2dnZ1dnh5enp6enl5eXl5eXl6e3p5eHd3dnZ2dnZ2d3h4eHh3dnd3dnZ3d3d3d3d3eHh3d3d4d3d2dnd3d3d3dnZ3d3h3d3d4eHd2dnd3d3Z3eHl4eHh4d3d3eHd1c3JycnNzc3NzcnFvb29wcHBtamZhVz0bBQAAAAABAgMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMEBQUGCAkKCgoKCgoKCQkICAgICAgHBgYFBQUFBQUFBQUFBQUFBQUFBQYFBQUGBgYHBwcGBgUFBQUFBQUFBQUGBgYHBwYGBQUFBQUFBQUFBQUFBQUFBQUFBQUEAwMCAQAAAAAFGDhQW2FlaGpsbm9wcXFxcXBwcHFxcHBwcHByc3Rzc3JycnJ0dXV0dHRzc3R2dnV2dnd2dnV2d3d2dnZ2dXV1dXV2dnZ1dnZ2dXV1dXV1dnV1dnZ1dXZ2dnZ2dnZ2dXV1dnd3d3Z2dnZ2dnZ3dnZ2dnZ2dnZ3d3d3d3Z1dHV1dnZ2dnd3d3d2dnZ2dnZ3eHl5eHh3d3Z3eHh3d3h4d3d4eHh4eHd3d3h4d3h4d3d3d3d3dnZ3eHh4eHl5eHh4d3d3d3d4eHh4eHh4eHh3dnd3eHh4eHd2dnZ3d3d3d3d4eHh4eHh4eHd3eHh4eHh3d3Z3d3h4eHd3d3Z3d3d3d3d4eHd3d3d3d3d4eHh3d3d3d3d3d3d4eHl6ent6enp6enp6enp6enp6enp6eXh3dnZ2dnZ2dnZ3eHh4eXl5enp7enp7e3t8fX19fHx8fX5/gICBgICBgoGCgoKDhIWGiIqKi4uLjIyNjIuLjIyMjI2PkJCQkZGTlZaWlpWUlZeYmZudn6ChoqOkpaaoqqyusLGys7S3uby9urm5ube1s7Ctq6qop6empKGfnZybm5ydnZ2dnZ2bmpmZmJeWl5iYmJaTkZCQkJCPjYyLioqKiouMjI2OjoyKiYmJiIeHiImKiYiHhoSCgYCAgYGBgoODg4ODg4KCgYGAgICBgYF/fn19fHx8fHx8e3t6enp6fH5/f39+fn5+fn5/f39/fn59fHx7e3p6ent7e3t7e3t7e3t7e3t7e3p7e3t8fX18fHx8e3p6enp7e3t7e3t7e3t6enp7e3t6ent7e3t7e3t7e3x8e3t7e3p5d3Z2d3d3d3d2dXRzc3N0dHNwbWlkWD4bBQAAAAECAgMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwQFBQYHCQoLCwsLCwsKCgoJCAgICAgIBwYGBgUFBQUFBQUFBgYGBgYGBgYGBgYGBwcICAgHBgYFBQUFBQUFBgYGBwcICAcGBQUFBQUFBQUFBQUFBQUFBQUFBQUEAwMCAgEAAAAFGTlTXmRobG5wcnR1dXV0dHR0dHV1dXV1dXV2d3d3d3d3d3h4eHd3d3d3d3h5enl6enp6eXl5enp7e3t7enl5eXl5ent7enp6enp6enp6e3p6e3t6enp6enp7e3t6eXl6ent7enl5ent7enp6ent7enp6e3t8e3t7enp5enp6enp6eXp6enp6ent7e3t7fHx8fHx7e3t8fHx7ent7e3x8fX19fHt7fHx7e3t7e3x8e3t7e3t7e3t7fHx8fHx8e3p6ent8fHt7e3t7e3t7e3t8fHx8fHt7ent8fHx7e3t7fHx8fHx8fHt7fHx7enp6e3t8fHx8fHx7e3p6e3t7e3x8fHt6enp7e3x9fXx8fHt7e3t8fHx8fH1+fn59fX19fX5/f359fX5+fn5+fn18e3p6enp7e3t7e3x8fX1+f39+fX19foCAgYCAgICAgIKDhISEg4SFhYWFhoaGh4iKjI2Ojo6Ojo+Qj46OkJGQj5CSlJSUlJWWmJmZmJiYmJqam52foaOkpaanqKmqq66wsrKztLa5u72+vLy7u7q5trKvrayrqqmop6WkoqGgn6ChoaChoaGfn5+fnp2cnJydnZuYlpSTk5OSkZCOjY2Oj5CRkZKTlJKQj4+Pjo6Nj4+PjoyLi4mIhoWFhYWFhYaGh4eIh4eHhoWEhISEhYSEg4KBgH9/f39/f39+fn+AgYKDgoGBgYGCgoKDg4ODgoGAgH9/f35+f39/fn59fX5+f39/f39+fn5+f39/gIB/f39/fn19fX5/f39/f39/fn5+fn5+f39/fn9/f35+fn9/f39/f35+fn18enl6enp6enp5eXh3d3d3d3Vyb2tlWj8bBQAAAAECAgMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDBAQFBgcICgoLCwsLCwsLCwoKCQkICAgICAcHBgYFBQUFBQYGBgcHBwcHBwgHBwcHCAgICAgIBwYGBQUFBQYGBgcHCAgICAcGBgUFBQUFBQUFBQUFBQUFBQUFBQUFBAMDAgEAAAAFGDlTYGZrb3FzdHZ4eHh3d3d4eHh5eXl5eXl6e3t7e3t7e3x7e3t6enp7e3x8fH1+fn59fXx9fX5+fn5+fn19fX1+fn5+fn19fX59fX5+f35+fn59fX19fX5+fn5+fn19fn5+fn19fn5+fn19fX19fX1+fn9/f35+fX19fn9/fn19fX19fn5+fn9/f39+fn5/f39+fn5/f35+fX5+f39/f39/fn5+f35+fn5+fn9/f35+fn5+fn5+f35+fn5+fn1+fn9/f35+fn5+fn9/f39/f39/fn5+fn5/f39/f39+fn9/f3+Af39/f39+fn5/f39/f39/f39+fn19fX5+f39/f35+fn9/gICAf39/f39+fn9/gH9/f4CBgYCAgICAgYGCgoGAgIGBgoKBgYGAf35+fX5+f35+fn+AgYGCgoKCgYGBgoOEg4OEhISEhIWGh4eHh4iIiIiJiYqKi4yOj5CRkZCQkJGSkpGSk5OTkpOVl5aWlpeZm5ubm5qam5ucnZ+ho6anqKipqqusrrCztba2uLq8vb/Avb29vLy7ubWysK6tq6qpqaimpaOioaGioqKipKSjo6OjoqGgoKCgoJ6bmZeWlZWVlJOSkJCRkpOUlZWXl5aVlJOTk5OTk5STkpCPj4+OjIqIiIiIh4iJi4yNjYyMiomIiIeHh4eHh4aFg4KCgoKCgoKCgoKDhIWFhYSDg4SFhYWFhYaFhYSDg4KCgoKCgoKCgoKBgYGCg4ODgoODgoKBgYGBgYGAgIGBgYCBgYKDg4OCgoKCgoGBgoKCgoKCgYGCgoKCgoKDg4OCgoKCgYB+fX19fX5+fX18fHt7enp6eXdzcGxnWz8cBQAAAAECAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDBAUGBwgJCgsLCwsLCwsLCwsKCgoJCAgICAgIBwYGBgUFBgYHBwgICAgICAgJCQgICAgICAgICAcGBgUFBgYHBwgICAgICAgHBgYFBQUFBQUFBQUFBQUFBQUFBQUFBAMDAgIBAAAFGDdTYGdscHN0dXd4enp6ent7e3t7e3t7fHx8fX19fX5+fn59fX19fX1+fn5+f4CAgICAgICAgYGBgYGAgICAgICAgICAgICAgICAgYGBgYGBgYCAgICAgICBgYGAgICAgICAgYGAgICAgIB/f39/f4CAgIGBgYGBgICAgIGBgYCAgICBgICBgYGBgYGAgICAgYGAgICBgYGAgYGBgYGAgICAgICAgIGBgYGBgICAgYGBgICAgICBgYGAgICAgYGBgoKBgICAgICBgYKCgYCAgICAgICAgICAgICAgIGBgYGCgoKCgYGBgYGBgYGBgYGBgYGAgICAgICAgICBgYGCgoKCg4ODg4ODgoKCgYGBgYKCgoKBgoOEg4ODg4OEhISEhIODg4OEhISEhISCgYGBgYGBgYGBgYGDhYWFhISEhIOEhIWGh4eHh4iIiYmKi4qKi4uLiouLjI2Nj5CQkZKTk5KSkpOTlJSVlZWWlpeZmZiXmJmbnZ6enp2cnZ6eoKKlp6mrq6urrK2vsLO2uLq6vL6/v8DBv76+vby6ubazsbCurKupqainpqSjoqKio6KjpKWko6OjoqGgoKCgn56cmZeWlZWVlZWUkpGSk5SUlZaXl5aVlJSUlJSUlJSUk5KRkZGRkI6MioqKioqMjo+Pj4+OjIuKioqJiYmKiomIh4WEhISEhISEhIWFhoeHhoaGhoaHh4iIiIeHhoaGhYWFhYWFhYWFhYWEhIWGh4eGhoaHhoaFg4ODg4OCgoODhISEhIWFhYWFhYWFhYWEhIWFhYWEhISFhYWFhYWFhYWFhYWGhIKBgICAgYGBgH9/f35+fn59fHp2c25oWz8cBQAAAQICAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMEBQUGCAkKCwsLCwsLCwsLCwsLCwoKCQkICAgICAcHBgYGBgcICAgICAgICQkKCgoJCAgICAgICAgHBgYGBgcICAgICAgICAgIBwYFBQUFBQUFBQUFBQUFBQUFBQUFBAMDAgIBAAAEFzdSYGhtcXR1dnh6fH19fX19fX19fX19fX1+f39/f3+AgICAf3+AgICAgICAgIGCgoKCgoKDg4ODgoKCgoKCgoKCgoKCgoKCgoKCgoKDg4OCgoKCg4ODg4OCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCg4ODg4ODg4KCgoODg4KCgoOCgoKDg4ODg4OCgoKCg4ODgoKDg4ODg4OEhIODhISEg4KCg4SEhISEg4ODg4ODg4OCg4ODg4KCg4ODhISEhISDg4KCg4OEhIWFhIODg4ODg4KCgoODg4OCgoKDg4SEhIODg4ODg4ODg4ODg4ODg4ODgoKCgoKDg4ODg4SEhYWFhoaGhoWFhISEg4ODg4SEg4ODg4WGhoaGhoaHh4aGhoWFhYaGhoaGhoWEg4KDg4ODhISEg4SGiIiIh4eHhoaHh4iKioqKi4yNjo6Ojo6NjY2NjY2Ojo+QkZKTk5SVlJSUlJWVlpaWl5eYmZucnJqZmZucnqCgoKCfn6CgoqSnqqytraytra6wsrW3ubq8vb+/wMDBwL++vLq4t7a0srGvrauqqamop6WkoqKio6Kio6OioaGhoaCfn6Cgn56cmpiWlpaWlpaVlJOSk5OTlJWWlpWUlJSUlJSUlJSUlJOSkZGRkZGPjYyMjIyOjo+Pj46OjIuLi4uLi4yMjIuKiYeGhoaGhoaGhoaGh4iJiIiIiIiIiYmJiYmIiIiIh4aGhoaHh4aGhoaGhoeIiYmJiImJiYmIh4eHhoaGhoaHh4iIiIiIiIiIiIiHh4eHh4eHh4aGhoaHh4eHh4eHh4eHh4iIhoSDg4ODg4ODgoKCgoGAgYCAfnx5dXBqXD8cBQAAAQICAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwQEBQYHCQoLCwsLCwsLCwsLCwsLCwsKCgoJCAgICAgIBwcHBwgICAgICAgJCgoKCwoKCQgICAgICAgICAcHBwgICAgICAgICAgIBwYGBQUFBQUFBQUFBQUFBQUFBQUFBQQDAwIBAAAEFjVQYGhuc3Z4eXp9f4B/f39/f39/f39+fn+AgYGCgoKCgoKCgYGCg4ODg4KCgoOEhIOEhISEhISFhISEhISEhISEhISEhISEhYWEhIWFhoWEhISFhYWFhYWFhISDg4OCg4ODg4SEhISEhISFhYSEhIWFhYWGhYWFhYWFhYWFhYWFhYWFhISFhoaFhYWEhISFhYWFhYWFhYWFhYaGh4eHiIiIh4aFhoaGhoaGhoWFhYWFhYWGhoaGhYWFhoaGhoaGhoaFhYWFhYWGhoaHhoaGhoaFhYWFhYaGhoaFhYWFhYaGhYWFhYWFhYWEhISFhYWFhYaGhYWFhYWFhYWFhoeHh4iHh4iIiIeHhoaGhYWFhYWFhYWFhYeIiYiIiImJiYmJiIiIiIiIiIiIiIeFhISFhoaGhoeHiIiKi4uLi4uKiouMjI2Ojo6Oj5CRkZGRkJCPj4+QkZGSk5OUlJWWlpaWlpaWl5eXmJiZmZqanJ+gn52bm5yfoaKioaGgoKGipKaoq62tra2trq+xs7W3uLm7vb6/wMHCwcC+uri2tbW0s7KwrqyqqqqpqKWkoqKioqKhoaGgoJ+fn5+fn6Cgn56dm5iXlpaWlpaWlJOTk5OTk5SVlZSTk5OTk5OTlJSTk5KSkZGRkZGQj42NjY2Ojo6Ojo6NjIyLi4uMjI2NjIyLiomJiIeHh4eHh4eHiImJiYmIiImJiYmJiYmJiYmJiIeHh4eHh4eHh4iIiIiJioqKioqKi4uLi4qKiomJiYmJioqKioqKioqKiomJiYmJiYiIiIeHh4eHiIiIiIiIiIiJiYmJh4aEhISFhYWEhISEg4KCgoKBgH16dnFqXD8cBQAAAQIDAwMDAwMDAwMDAwMDAwMDAwMDAwMDBAQFBgcICgoLCwsLCwsLCwsLCwsLCwsLCwoKCQkICAgICQkJCQgICAgICQkKCgsLCwsKCgkICAgICAkJCQkJCAgICAgICAgICAgICAcGBgUFBQUFBQUFBQUFBQUFBQUFBQQDAwICAQADES1MX2huc3d5enx/gYKBgYGBgYGBgYGBgYGCgoOEhISEhIOEhISEhIWFhISEhIWGhoaGhoaGhoaGh4aGhoaGhoaGhoaGhoaGhoaHh4eHh4eGhoaHh4eHh4eHhoaFhYSEhIWFhYWGhoaGhoeHhoaGh4eHh4eHh4eHh4aGh4eHh4eHh4eHh4eHh4eHh4aGhoaHh4eHh4eHh4eHiIiJiYmJioqJiYiIiIiIh4eHh4eHh4eHh4iJiYmJiYiIiImJiIiIiIiIh4eHh4eHh4eHh4eHh4eGhoaGh4eHh4eHh4eHh4eHh4eHh4eHh4aGhoaGhoaGh4eHh4eHhoaHh4iIiYmJiYmJiYmKiYiHh4eGhoaGh4eGhoeHh4mKi4qKioqKi4uLi4qKioqKi4uLiomIh4iJiYqKioqLjI2Ojo6NjY2Oj4+Pj5CQkZGSk5OUlJOSkpGRkZGTlJSVlpeXmJmZmZmYmJiZmZmZmpqbnZ6eoKGioZ+dnZ6hpKWjoqGgoKKkpqeqrK6ur6+vsLGztLW3uLm6vL2/wMLDw8K+uri3trW1tLOyr62sq6uqqKakpKOjo6OjoqGgn56enp6enp6enZ2cmpeWlZWVlZWUk5KSkpKTk5OTkpKRkZGRkZGRkZGRkJCQj4+Pj4+Pj46NjIyNjY2NjY2Mi4uLi4uLi4uMi4qKiomJiYiIiIiIiIiIiImJiYiIiIiJiYmJiYmJiYmJiYmJiYmJiImJioqJiYmKioqLi4qKi4uLi4uLioqKioqKioqKioqKioqKioqKioqKioqJiYiIiIiIiImJiYmJioqKioqJiIaFhYWFhYWFhYSEg4KCgoKCgH16dnFqWz4bBQABAgIDAwMDAwMDAwMDAwMDAwMDAwMDAwMDBAUFBggJCgsLCwsLCwsLCwsLCwsLCwsLCwsKCgoJCQgJCgoKCgkICAgJCgoKCwsLCwsLCgoJCAgICQoKCgoKCQgICAgICAgICAgICAgHBgUFBQUFBQUFBQUFBQUFBQUFBQQDAwMCAQABCSFDXWhudHd5e3x/gYKCgoKCg4KCgoKCgoKCg4SFhYWFhYWFhYWFhYWFhYWFhoaHh4eHiIiIiIiIiIiIiIiIiIiHh4eHh4eHh4eHh4eHh4eHh4eHh4iIiIiIiIiIh4eHh4eIiIeIiIiIiIiIiIiIiIiIiIiIiImJiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiImJiYqKioqKioqKioqLi4uLi4qKioqKiYmJiYmJiYmJiYqKioqKioqKioqKioqKioqKiomJiYmJiIiIiIiIiIeHh4eHh4eIiIiIiIiIiIiIh4eHiIiIiIeHiIiIiIiIiIiIiIeHh4iJioqLi4uKiouLi4uLi4qJiIiHh4eIiIiIiIiJiouMjIyMjIyMjIyMjIyMjI2Njo2NjYyLiouLjIyMjIyNjo+Pj4+Pj4+PkI+PkJCRkpKTlJSUlJSTk5OSkpKTlJSVlpiZmZqbm5ubmpqampqZmpudnqChoqOjoqCfoKKkp6elo6GgoKKkpqirrq+wsLCwsbO0tbe4ubq7vL6/wcPExcO/u7m5uLe2tra1sq+trKyrqaempqampaalpKOioZ+fn56dnZ2cnJuamJaUk5OTk5OSkZCQkZKTk5KSkZGRkZCQj4+Pj4+Ojo2NjY2NjY6Ojo6NjIuLi4uLi4uLioqKioqKiouLiomIiIiIiYmJioqJiYmJiYmJiYmJiYmJiYmJiYmKioqKiouLi4uLioqLi4uKioqKioqKioqKioqKioqKioqKioqKioqKioqKioqKioqKioqKioqKioqJiYmJioqKioqKioqKioqKiIaFhYWFhYWFhYSDgoKCgoKBf3x6dnFpWTwaBQECAgMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDBAUGBwkKCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwoKCgkKCgsLCgoJCAkKCgsLCwsLCwsLCwoKCQgJCgoLCwsKCgkICAgICAgICAgICAgHBgUFBQUFBQUFBQUFBQUFBQUFBQQDAwMCAgEABRw/XGhudHd6e31/gYODgoODg4OCgoKCgoKDhIWGhoaHh4eHh4aGhoeHhoaGh4eIiIiIiYmJiYmJiYmJioqKiomIiIeIiIiIiIeHh4eHh4iIiIiIh4iIiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmKioqKiYmJiYmJiYmJiYmJiYmJiYiIiIiIiIiIiYuLjIyMjIyLi4qKiouLjIyMjIyLi4yMjIuLi4qKioqKioqKioqKioqLi4yMi4yMjIyLi4uLjIyLioqJiYmJiYiIh4eHh4eIiIiIiIiIiIiIiIiHiIiIiIiIiYmKioqKiYmIiIeIiYqLjIyMjIyMjIyMjIyMjIuKiomJiYmJiYmJiYqKi4yNjY2NjY2NjY2MjI2NjY6Pj46Ojo2NjIyMjY2NjY2Ojo6Oj5CQj4+Pj46Oj5CQkZOUlJSUlJSUlJOTkpGSk5KTlZaXmJmZmpubmpqampmYmZqdnqChoqOjoqGhoqWnqKinpKKgoKKlp6mrrq+wsLCxsrO1t7i6u7u9vr/Bw8TG'),c=>c.charCodeAt(0))
 const tex=new T.DataTexture(bytes,768,64,T.RedFormat)
 tex.minFilter=tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 const phase={value:0}
 const selected=new Set()
 const zone=new T.Box3(new T.Vector3(124,-242,-5.1),new T.Vector3(129,-217,-2.5))
 for(const o of world.children){
   if(!o.isMesh||(!['snow','wood','reed'].includes(o.name)))continue
   const g=o.geometry
   if(!g.boundingBox)g.computeBoundingBox()
   if(!g.boundingBox.intersectsBox(zone)||selected.has(o.material))continue
   const apron=o.name==='snow',wood=o.name==='wood'
   const mat=o.material
   selected.add(mat)
   const prev=mat.onBeforeCompile
   const key=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>key+'-sky119-'+o.name
   mat.onBeforeCompile=function(shader,renderer){
     prev.call(this,shader,renderer)
     shader.uniforms.apronVisibility={value:tex}
     shader.uniforms.sunPhase=phase
     shader.vertexShader='varying vec3 wadaUVW;\n'+shader.vertexShader.replace(
       '#include <begin_vertex>',`#include <begin_vertex>
       vec3 wadaP=position-vec3(127.6306988718,-232.2963211432,-7.7467498741);
       wadaUVW=vec3(dot(wadaP.xy,vec2(0.0485011177,0.9988231283)),dot(wadaP.xy,vec2(-0.9988231283,0.0485011177)),wadaP.z);`)
     shader.fragmentShader='varying vec3 wadaUVW; uniform sampler2D apronVisibility; uniform float sunPhase;\n'+
       shader.fragmentShader.replace('#include <opaque_fragment>',`
       {
         float u=wadaUVW.x,d=wadaUVW.y,h=wadaUVW.z;
         if(u>-9.48&&u<15.04&&d>-.06&&d<1.60&&h>2.65&&h<4.75){
           float along=smoothstep(0.,.28,min(u+9.48,15.04-u));
           ${apron?`
             float dz=h-(3.33-.43*d/1.58);
             float receiver=(1.-smoothstep(.006,.026,abs(dz)))*along;
             // A separate roll covers the short cross gable of the porch.
             float sky=texture2D(apronVisibility,vec2((u+9.48)/24.52,d/1.6)).r;
             float access=.065+.935*pow(clamp(sky*1.29,0.,1.),1.10);
             vec3 tint=mix(vec3(.74,.87,1.),vec3(1.),access);
             outgoingLight*=mix(vec3(1.),access*tint,receiver);
           `:wood?`
             float cover=(1.-smoothstep(1.02,1.58,d))*(1.-smoothstep(3.54,3.8,h));
             float edge=smoothstep(2.72,3.16,h)*smoothstep(.01,.20,d);
             outgoingLight*=1.-.77*cover*along*edge;
           `:`
             float layer=smoothstep(3.31,3.67,h)*(1.-smoothstep(4.39,4.7,h))*along;
             float cut=(1.-smoothstep(3.4,3.83,h))*smoothstep(3.14,3.4,h);
             float exposed=smoothstep(1.12,1.34,d);
             vec3 fill=vec3(.0026,.0047,.0086)*layer*(1.-sunPhase)*exposed;
             outgoingLight=outgoingLight*(1.-.42*cut)*mix(vec3(1.),vec3(.69,.79,.91),layer)+fill;
           `}
         }
       }
       #include <opaque_fragment>`)
   }
 }
 return day=>{phase.value=day}
}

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
    seconds:{value:0},day:{value:0},dark:{value:0},bankMap:{value:atlas.tex},mapBox:{value:atlas.bounds},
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
    draw(cam,time,day,moved,night){
      if(!enabled)return
      uniforms.seconds.value=time;uniforms.day.value=day;uniforms.dark.value=night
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
uniform float planeHeight,quality,seconds,day,dark,fogDensity;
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
  float fill=1.-.84*dark;
  deep*=fill;
  vec3 baseColor=mix(deep,bed*fill,exp(-vec3(6.,4.7,4.2)*path))*mix(.32,.90,day);
  vec3 sky=mix(fogColor,zenith,smoothstep(.0,.85,R.z));
  vec3 env=sky*(.42+.42*day);
  float lod=clamp(mix(1.38,2.65,smoothstep(.33,.68,longWave.x))+ice*2.+(river?1.15:0.)+smoothstep(20.,95.,dist),0.,5.);
  if(quality>0.){
    vec4 reflected=mirrorVP*vec4(P.xy,planeHeight,1.);
    vec2 uv=reflected.xy/max(.001,reflected.w)*.5+.5;
    vec2 n=mat2(viewMatrix[0].xy,viewMatrix[1].xy)*grad;
    // At low grazing angles the surface normal mainly shifts the vertical image.
    uv+=vec2(n.x*.39,-dot(grad,normalize(eye.xy+vec2(.0001)))*.68)*(pond?.65:1.);
    vec2 inset=min(uv,1.-uv);
    float valid=smoothstep(0.,.042,min(inset.x,inset.y))*step(.001,reflected.w);
    float err=abs(planeHeight-P.z);
    valid*=1.-smoothstep(.18+.006*dist,1.55+.04*dist,err);
    vec3 scenery=textureLod(mirrorMap,clamp(uv,.001,.999),lod).rgb;
    if(pond){
      // Integrate an elliptical cone over the reflected aperture.
      vec2 pen=vec2(.0028,.0068)*(1.+.65*longWave.x);
      float mip=min(5.,lod+.96);
      vec3 blur=.32*textureLod(mirrorMap,uv,mip).rgb;
      for(int j=0;j<6;j++){
        float a=float(j)*1.04719755;
        blur+=.113333*textureLod(mirrorMap,uv+pen*vec2(cos(a),sin(a)),mip).rgb;
      }
      scenery=mix(scenery,blur,.92);
    }
    env=mix(env,scenery,valid*quality);
  }
  float contact=smoothstep(pond?.48:.01,pond?1.7:river?3.:.17,edge);
  vec3 color=mix(baseColor,env,clamp(F*(1.12-.13*day)+.025,.0,1.));
  color=mix(color,deep*(.52+.55*day),.18+.12*shoal);
  color*=mix(.29,.9,contact);
  // Overcast fill on the shaded side of the pond. Keep the warm specular separate.
  color+=vec3(.010,.017,.024)*fill*(.44+.56*day)*(pond?1.:.45)*contact;
  // Wada lantern. An elongated highlight broken by the surface slope.
  if(pond&&length(lampPos.xy-P.xy)<24.){
    vec3 L=normalize(lampPos-P);
    vec3 halfV=normalize(L+view);
    vec2 sep=halfV.xy-N.xy;
    vec2 ax=normalize(view.xy+vec2(.0001));
    float vx=dot(ax,sep),vy=dot(vec2(-ax.y,ax.x),sep);
    float glint=.56*exp(-vx*vx*395.-vy*vy*495.)+.18*exp(-dot(sep,sep)*138.);
    color+=vec3(1.,.38,.074)*glint*(.82-.51*day)*contact;
  }
  float sparkle=pow(max(0.,dot(R,normalize(vec3(-.54,-.255,.69)))),190.);
  color+=vec3(.71,.76,.82)*sparkle*day*.18;
  if(!pond){
    float churn=smoothstep(.71,.96,smallWave.x*.48+longWave.x*.52);
    color+=vec3(.16,.21,.23)*fill*churn*(.05+.72*shoal)*band(base*axis2);
  }
  color=mix(color,mix(vec3(.032,.050,.079),vec3(.114,.162,.197),day)*fill*(.64+.46*grit),ice*.84);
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
  function place(x,y,z,clearance=1.65) {
    // Keep interpolation inside the DEM, including along its last row.
    pose.x=clamp(x,x0+step,x0+(nx-2)*step)
    pose.y=clamp(y,y0+step,y0+(ny-2)*step)
    const floor=ground(pose.x,pose.y)
    pose.z=Math.max(floor+clearance,Math.min(1500,z))
    pose.height=pose.z-floor
  }
  function reset([x,y,z],orbit,elevation,range) {
    const d=range*Math.cos(elevation)
    const east=x+Math.sin(orbit)*d,north=y+Math.cos(orbit)*d
    place(east,north,Math.max(z+range*Math.sin(elevation),ground(east,north)+6))
    pose.heading=Math.atan2(x-pose.x,y-pose.y)
    pose.tilt=Math.atan2(z-pose.z,Math.hypot(x-pose.x,y-pose.y))
  }
  function shot([x,y,z],[a,b,c],low=false) {
    place(x,y,z,low?.50:1.65)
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
    const clearance=Math.min(1.65,pose.height+.86*Math.hypot(forward,right,up))
    place(x+d*s+right*c,y+d*c-right*s,z+forward*Math.sin(tilt)+up,clearance)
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
 const [T,{landscape,wear125},osm,terrain]=await Promise.all([
   import('./three.module.min.js'),import('./mesh.js?v=1371'),
   load('./osm.json?v=118'),load('./landscape.json?v=110')
 ])
 const D={...terrain,...osm}
 D.compact=matchMedia('(pointer:coarse)').matches||navigator.deviceMemory<=4
 const [fullEave,edges121,releaseData,cedar122]=await Promise.all([
   fetchEave(T,D.compact),pathGeometry121(T),load('./release-28.json'),loadCedar122(T)])
 D.cut121=edges121.length>0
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
 const {ground,deck,materials,valid,correction,museumLamp,lanes131}=landscape(T,world,D)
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
 for(const key of ['kuri131','beck131','cross133','bend134','lane135','fork136','sillSnow136','gableStone135','north137'])materials[key]=world.getObjectByName(key).material
 for(const key of ['paving','drift','lane129','kuri131','beck131','cross133','bend134','lane135','fork136','sillSnow136','gableStone135','north137']){
   const mat=materials[key]
   mat.customProgramCacheKey=()=> 'ogimachi-113-'+key
   mat.onBeforeCompile=shader=>{
     const vary='varying vec3 roadPoint;\n'+(key==='paving'?'varying vec3 vRut;\n':'')
     shader.vertexShader=(key==='paving'?'attribute vec3 rut130;\n':'')+vary+shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\n roadPoint=position;'+(key==='paving'?'vRut=rut130;':''))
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
       '#include <color_fragment>\n'+((key==='lane129'||key==='kuri131'||key==='beck131'||key==='cross133'||key==='bend134'||key==='lane135'||key==='fork136'||key==='north137'||key==='sillSnow136'||key==='gableStone135')?`
         vec2 p=roadPoint.xy+${key==='gableStone135'||key==='sillSnow136'?'roadPoint.z':'0.'}*vec2(.558,.849);
         float grains=roadNoise(p*71.);
         float churn=roadNoise(p*12.+roadNoise(p*3.1)*.92);
         float soil=1.-smoothstep(.19,.62,diffuseColor.g);
         float high=1.-smoothstep(.32,1.3,length(fwidth(p))*71.);
         diffuseColor.rgb*=1.+(.16+.27*soil)*((churn-.5)+high*(grains-.5));
       `:key==='paving'?`
         vec2 st=mat2(.969,.247,-.247,.969)*roadPoint.xy;
         float drag=roadNoise(st*vec2(9.,.95));
         float puddle=roadNoise(roadPoint.xy*1.1);
         float grain=roadNoise(roadPoint.xy*42.)-.5;
         vec2 delta129=roadPoint.xy-vec2(74.681,-226.569);
         float apron=1.-smoothstep(5.,10.,length(delta129));
         float lateral=delta129.x-mix(.313,.052,smoothstep(-1.7,1.7,delta129.y))*delta129.y;
         float berm=abs(lateral)+grain*.046+(drag-.5)*.24+(puddle-.5)*.47;
         float slush129=smoothstep(2.43,2.91,berm);
         vec3 road129=mix(vec3(.107,.123,.132),vec3(.39,.414,.42),slush129);
         road129*=.69+.38*drag+.32*grain+.21*puddle;
         diffuseColor.rgb=mix(diffuseColor.rgb,road129,apron*.93);
         float asphalt=1.-smoothstep(.15,.26,diffuseColor.g);
         float water=smoothstep(.33,.73,.52*puddle+.48*drag);
         diffuseColor.rgb*=mix(1.,.86-.43*water+.17*grain,asphalt);
         if (vRut.z>.5) {
           vec2 lane=vRut.xy;
           float drift=.58*(roadNoise(lane*vec2(.07,.145))-.5);
           float notch=abs(abs(lane.x+drift)-.81);
           float smear=roadNoise(lane*vec2(25.,1.16));
           float detail=1.-smoothstep(.42,1.8,length(fwidth(lane))*65.);
           float scrape=mix(.5,roadNoise(lane*vec2(65.,3.12)),detail);
           float track=(1.-smoothstep(.035,.125+.312*smear,notch))*(.44+.56*scrape);
           float grit=roadNoise(roadPoint.xy*6.4);
           float wetArea=.72*puddle+.28*grit;
           float film=clamp(.87*smoothstep(.33,.75,wetArea)+.87*track,0.,1.);
           float cut=.03+.53*smoothstep(.32,.68,wetArea);
           float rim=(1.-smoothstep(0.,cut,vRut.z-1.))*(.16+.75*grit);
           vec3 tar=mix(vec3(.123,.125,.129),vec3(.039,.051,.058),film);
           vec3 dirt=mix(vec3(.15,.128,.10),vec3(.60,.62,.62),.5+grain);
           float grazing=1.-abs(normalize(cameraPosition-roadPoint).z);
           diffuseColor.rgb=mix(tar,dirt,rim)*(.83+.57*grain*detail+.32*grit);
           diffuseColor.rgb+=vec3(.055,.067,.078)*film*film*(.2+.8*grazing);
         }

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
 let shotHome=null,presets1371=null
 function home(){
    if(shotHome){flight.shot(...shotHome)}
    else flight.reset(focus,orbit,elev,zoom)
    dirty=true
 }
 function leaveShot(){
    presets1371?.label(null)
    if(shotHome){shotHome=null;camera.fov=51;camera.updateProjectionMatrix()}
 }
 home()
 let shortWalk=false,reverse130=false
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
   // The road mesh follows a straight deck across the stream, above the DEM.
   if(s>=418.477&&s<=424.486){
      const t=(s-418.477)/6.009
      return (1-t)*ground(43.816,-593.988)+t*ground(47.424,-589.182)+.14
   }
   return s<D.marks[1]?deck(s/D.marks[1]):ground(...p)+.14
 }
 function bearing(s){
   if(reverse130){
     const a=at(s+3),b=at(s-5)
     const t=Math.max(0,Math.min(1,(D.marks[2]+9-s)/9))
     return Math.atan2((1-t)*(b[0]-a[0])+t*(41.126-a[0]),(1-t)*(b[1]-a[1])+t*(-659.038-a[1]))
   }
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
// Ease the eye height over the measured-in-model flagstone step.
function entryHeight131(path){
  const ease=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
  return path.map(([x,y,z],i)=>{
    const s=7.46*i/(path.length-1)
    return [x,y,z+(-2.307+.019*ease(7.31,7.46,s)-z)*ease(6.81,7.12,s)]
  })
}
lanes131.walks.kuri.path=entryHeight131(lanes131.walks.kuri.path)
const walks={
 'porch-side':{...lanes131.walks.porch133,side:true,title:'Фонарь',label:'К крытому входу'},
 'cart-side':{...lanes131.walks.store133,side:true,title:'Тележка',label:'К мастерской'},
 'barrel-side':{...lanes131.walks.hall134,side:true,title:'Бочки',label:'К бочкам'},
 'sled-side':{...lanes131.walks.sled134,side:true,title:'Сани',label:'К саням'},
 'barn-side':{...lanes131.walks.barn134,side:true,title:'Снопы',label:'К снопам'},
 'cedar-road':{...lanes131.walks.cedar135,side:true,title:'Переулок',label:'От саней к хвойным'},
 'joiner-yard':{...lanes131.walks.joiner135,side:true,west:true,title:'Верстак',label:'К столярному навесу'},
 'pine-yard':{...lanes131.walks.pine135,side:true,west:true,title:'Хвоя',label:'К заснеженным ветвям'},
 'grain-yard':{...lanes131.walks.grain135,side:true,west:true,title:'Амбар',label:'К ступеням амбара'},
 'field-south':{...lanes131.walks.south136,side:true,west:true,title:'К дворам',label:'От развилки к двум дворам'},
 'field-north':{...lanes131.walks.north136,side:true,west:true,title:'На север',label:'От развилки на север'},
 'kaki-yard':{...lanes131.walks.persimmon136,side:true,west:true,court:true,title:'Хурма',label:'Под навес с хурмой'},
 'wicker-yard':{...lanes131.walks.baskets136,side:true,west:true,court:true,title:'Корзины',label:'К плетёным корзинам'},
 'hut-yard':{...lanes131.walks.hut137,side:true,west:true,north:true,title:'Снегоступы',label:'К домику за зеркалом'},
 'net-yard':{...lanes131.walks.net137,side:true,west:true,north:true,title:'Сети',label:'К сушилке с сетью'},
 'mochi-yard':{...lanes131.walks.mochi137,side:true,west:true,north:true,title:'Моти',label:'К ступе у дома'},
 'paddy-side':{...lanes131.walks.gate137,side:true,west:true,north:true,title:'У поля',label:'К просвету в плетне'},
 'north-path':{...lanes131.walks.beck,path:lanes131.walks.beck.path.slice().reverse(),title:'От улицы',label:'С юга через перекрёсток к каналу'},
 'log-yard':{...lanes131.walks.wood,side:true,title:'Дрова',label:'К поленнице'},
 'shed-yard':{...lanes131.walks.shed,side:true,title:'Сарай',label:'К лестнице сарая'},
 'canal-path':{...lanes131.walks.beck,title:'У канала',key:'J',label:'Тропа у канала'},
 'temple-yard':{...lanes131.walks.kuri,title:'Во двор',key:'K',label:'К ступеням Myōzen-ji'},
 porch:{path:D.spur.path,title:'Крыльцо',key:'8',label:'Крыльцо Wada'},
 museum:{...D.spur.museum,title:'Музей',key:'9',label:'Музей Binen Yumeromu'},
 house:{...D.spur.house,title:'У входа',key:'0',label:'Дом у поворота'}}
let branch=null
const metres=n=>n.toFixed(1).replace('.',',')
for(const [id,line] of Object.entries(walks)){
  line.route=line.path;line.lengths=[0]
  for(let i=1;i<line.path.length;i++)line.lengths.push(line.lengths.at(-1)+dist(line.path[i-1],line.path[i]))
  line.total=line.lengths.at(-1)
  const b=line.button=document.createElement('button')
  b.textContent=line.title;b.title=line.label+' · '+metres(line.total)+' м'+(line.key?' · клавиша '+line.key:'')
  b.hidden=!line.key
  b.onclick=()=>toLane(id)
  buttons[id==='porch'?4:id==='museum'?3:1].after(b)
}
const canal132=walks['canal-path']
 D.alleyLength132=canal132.total
 let fromNorth132=false
 for(const side of Object.values(walks).filter(w=>w.side)){
   let closest=Infinity
   const parent=side.north?walks['field-north']:side.court?walks['field-south']:side.west?walks['cedar-road']:canal132
   parent.route.forEach((p,i)=>{
     const gap=dist(p,side.path[0])
     if(gap<closest){closest=gap;side.join=parent.lengths[i]}
   })
 }
 const backToStreet=document.createElement('button')
backToStreet.textContent='На улицу'
backToStreet.hidden=true
$('position').after(backToStreet)
function chooseLine(id){
  const next=walks[id]||null
  if(branch===next&&!reverse130)return
  reverse130=false
  if(next?.side&&!branch?.side)fromNorth132=branch===walks['north-path']
  branch=next;shortWalk=!!branch
  const north=branch===walks['field-north']||branch?.north
  const south=branch===walks['field-south']||branch?.court
  const west=branch===walks['cedar-road']||branch?.west
  for(const w of Object.values(walks))if(!w.key){
    const fork=w===walks['field-north']||w===walks['field-south']
    w.button.hidden=north?!(w.north||fork):south?!(w.court||fork):
      west?w.court||w.north||!(w.west||w===walks['cedar-road']):
      w.west||!(branch===canal132||branch===walks['north-path']||branch?.side)
  }
  backToStreet.textContent=branch?.north?'На северную улицу':branch?.court?'Из двора':branch?.west?'В переулок':branch?.side?'На тропу':'На улицу'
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
  const keepClosed132=$('guide').hidden
  leaveShot()
  chooseLine(id)
  selected=-1;distance=0;pitch=branch===walks.museum?.025:-.09;yaw=0
  const [x,y]=at(total*.55)
  focus=[x,y,ground(x,y)];orbit=-1.24;elev=.52;zoom=35
  home();center=[x,y];scale=12
  switchMode('walk')
  if(keepClosed132&&(branch===canal132||branch===walks['north-path']||branch?.side))$('guide').hidden=true
}
function toPorch(){toLane('porch')}
backToStreet.onclick=()=>{
  if(branch?.side){
    const s=branch.join
    if(branch.west){
      toLane(branch.north?'field-north':branch.court?'field-south':'cedar-road')
      distance=s;update();return
    }
    toLane(fromNorth132?'north-path':'canal-path')
    distance=fromNorth132?total-s:s
    update();return
  }
  const station=branch?.station
  if(station==null){go(4);switchMode('walk');return}
  chooseLine(false);selected=-1;distance=station;pitch=.025;yaw=0
  switchMode('walk')
}
function porchHeight(d){
  return (roadZ(d-.28)+2*roadZ(d-.14)+3*roadZ(d)+2*roadZ(d+.14)+roadZ(d+.28))/9
}

 function update(){
    dirty=true;$('progress').value=reverse130?D.spur.museum.station-distance:distance
    $('position').textContent=reverse130?'К храму · '+Math.round(distance-D.marks[2])+' м':shortWalk?metres(distance)+' / '+metres(total)+' м':Math.round(distance)+' / 1 608 м'
    for(let i=0;i<buttons.length;i++)buttons[i].classList.toggle('on',selected===i)
 }
 function stop(){audioScene.jump();playing=false;$('go').textContent='▶　Идти'}
 function switchMode(m){
    presets1371?.close()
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
    $('hint').textContent=m==='aerial'?'W/S — по взгляду, A/D — в стороны. Q/E — вниз и вверх. Shift ускоряет. Тяните мышью или кликните для захвата. Esc освобождает курсор. Колесо — вперёд и назад. R — вернуть вид, 1–7 — сменить, H — скрыть панели.':'Идите по маршруту клавишами W и S. Мышь — обзор, F — следы под ногами, G — автопрогулка, H — скрыть панели. R возвращает взгляд вперёд. 8 — крыльцо, 9 — музей, 0 — дом, J — канал, K — двор у храма. Esc возвращает из двора на тропу, с тропы на улицу.'
    lastShadow=null;update()
 }
 function togglePlay(){
    if(playing){stop();return}
    if(reverse130&&distance<=D.marks[2]+.01)distance=D.spur.museum.station
    if(distance>=total-.01){if(shortWalk)distance=0;else go(0)}
    if(mode!=='walk')switchMode('walk')
    yaw=0;pitch=reverse130?-.11:branch===walks.museum?.065:shortWalk?-.09:.018;playing=true;selected=-1;$('go').textContent='Ⅱ　Стоп';update()
 }
 for(const id of ['aerial','walk','plan'])$(id).onclick=()=>switchMode(id)
 $('info').onclick=()=>{if(mode==='plan')$('layers').hidden=!$('layers').hidden;else $('guide').hidden=!$('guide').hidden}
 $('home').onclick=home
 $('go').onclick=togglePlay;$('speed').onclick=()=>{rate=rate===1?3:rate===3?8:1;$('speed').textContent=rate+'×'}
 $('sun').oninput=lighting
 $('progress').max=total
 $('progress').oninput=()=>{distance=reverse130?Math.max(D.marks[2],D.spur.museum.station-Number($('progress').value)):+$('progress').value;selected=-1;stop();yaw=0;pitch=reverse130?-.11:.025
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
       if(footView27){
         const behind=Math.max(0,distance+(reverse130?.77:-.77)),p=at(behind)
         camera.position.set(p[0],p[1],roadZ(behind)+.94)
       }
       const tilt=shortWalk?0:Math.max(-.37,Math.min(.37,Math.atan2(roadZ(distance+(reverse130?-7:7))-h,7)))
       const theta=Math.min(1.48,Math.max(-1.48,pitch+tilt-(footView27?1.09:0)))
       camera.lookAt(camera.position.x+Math.sin(a),camera.position.y+Math.cos(a),camera.position.z+Math.tan(theta))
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
 window.addEventListener('themechange',()=>{dirty=true})
 function draw(){
   const light=document.documentElement.dataset.theme==='light'
   const dpi=plane.width/innerWidth
   ctx.setTransform(dpi,0,0,dpi,0,0);ctx.fillStyle=light?'#ecf2e7':'#192e3a';ctx.fillRect(0,0,innerWidth,innerHeight)
   function path(p,close=false){
     ctx.beginPath();for(const q of p)ctx.lineTo(...screen(q));if(close)ctx.closePath()
   }
   function line(p,c,w){path(p);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()}
   function poly(p,c){path(p,true);ctx.fillStyle=c;ctx.fill()}
   for(const f of D.river)poly(f.p,'#258fbe80')
   if($('osm').checked){
     for(const f of D.fields){poly(f.p,'#9cc28036');line(f.p,light?'#71895898':'#c7e9a198',.85)}
     for(const h of D.buildings){
       const hover=h===selectedHouse
       poly(h.p,hover?'#ffcd57b5':h.steep?'#efb56875':'#0d213859')
       ctx.strokeStyle=light
         ? (hover?'#3e2d05':h.steep?'#914918':'#445c6f')
         : (hover?'#fff':h.steep?'#ffcf89':'#e5f1f8')
       ctx.lineWidth=hover?2:.9;ctx.stroke()
     }
     for(const f of D.channels){
       if(f.axis==='inferred')ctx.setLineDash([4,3])
       line(f.stations.map(([x,y])=>[x,y]),light?'#1881a3':'#6cdefa',Math.max(1.7,f.width_m*scale))
       ctx.setLineDash([])
     }
     for(const r of D.roads)line(r.p,light?'#677b8699':'#ecf8ff95',Math.max(1,r.width*scale*.49))
   }
   if($('ref').checked){
     for(const f of D.gsi)line(f.p,light?'#bd3146':'#ff838a',1.45)
     for(const r of D.gsiRoad)line(r.p,light?'#bd3146':'#ff838a',2)
   }
   if($('edits').checked)for(const [i,d] of D.grid.corrections){
      const {x0,y0,nx}=D.grid,[x,y]=screen([x0+4*(i%nx),y0+4*Math.floor(i/nx)])
      ctx.fillStyle=(light?'rgba(0,125,147,':'rgba(64,232,248,')+Math.min(.88,.16+Math.abs(d)*.24)+')'
      ctx.fillRect(x-2*scale,y-2*scale,4*scale,4*scale)
   }
   if($('trace').checked){
     line(route,'#233243',5);line(route,'#ffcb71',2.4)
     for(const [label,k,xy] of points){
       const [x,y]=screen(xy)
       ctx.fillStyle=light?'#342405':'#fff3c4';ctx.beginPath();ctx.arc(x,y,3.8,0,Math.PI*2);ctx.fill()
       ctx.font='600 13px Segoe UI';ctx.lineWidth=4;ctx.strokeStyle=light?'#fffdf3':'#102536';ctx.strokeText(label,x+8,y-5);ctx.fillText(label,x+8,y-5)
     }
     const [x,y]=screen(at(distance))
     ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fillStyle='#ff703c';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke()
   }
   const meters=[1,2,5,10,20,50,100,200,500].find(v=>v*scale>59)||500
   ctx.fillStyle=light?'#243946':'#ebf5f7';ctx.fillRect(innerWidth-151,innerHeight-146,meters*scale,2);ctx.font='13px Segoe UI'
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
    if(reverse130){
      distance=Math.min(D.spur.museum.station,Math.max(D.marks[2],distance-ds))
      if(distance<=D.marks[2]||distance>=D.spur.museum.station)stop()
    }else distance=Math.max(0,Math.min(total,distance+ds))
    if(distance>=total&&shortWalk){stop();yaw=0;pitch=-.08}else if(distance>=total){stop();yaw=Math.atan2(-142,-470)-bearing(distance);pitch=-.19}
    if(branch===walks.museum&&oldStation<.55&&distance>=.55)avalanche.play()
    audioScene.move(contacts27(oldStation,distance))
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
    if(e.code==='KeyF'&&mode==='walk'){
      footView27=!footView27;pitch=0;yaw=0;dirty=true
    }
    if(e.code==='KeyJ')toLane('canal-path')
    if(e.code==='KeyK')toLane('temple-yard')
    if(e.code==='Digit8')toPorch()
    if(e.code==='Digit9')toLane('museum')
    if(e.code==='Digit0')toLane('house')
    if(e.code==='Escape'&&mode==='walk'&&branch)backToStreet.click()
    if(e.code==='KeyM')switchMode(mode==='plan'?'aerial':'plan')
    if(e.code==='KeyH')for(const el of document.querySelectorAll('header,footer,#guide:not([hidden]),aside:not([hidden]),[data-hide]')){
       if(el.hidden){el.hidden=false;delete el.dataset.hide}else{el.hidden=true;el.dataset.hide='1'}
    }
    if(e.code==='KeyR'&&mode==='aerial'&&shotHome?.[0]===waterViews['roof-slide'][0])avalanche.play(true)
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
// R2.7. A session owns only changed ENU cells. The six kernels per foot
// come from the R2.6 solver. Interpolation after overlapping steps is a
// display approximation, independent of the scene's saved snow state.
function makeTracks27(T,world,D,ground,stamps){
 const {floor,ceil,abs,min,max,hypot}=Math
 const pitch=stamps.pitch_mm/1000,N=24,tile=N*pitch,span=256
 const clamp=x=>max(0,min(1,x)),mix=(a,b,t)=>a+(b-a)*t
 const id=(x,y)=>x*131072+y,tiles=new Map(),active=new Map()
 const cover=new Uint8Array(span*span)
 const mask=new T.DataTexture(cover,span,span,T.RedFormat)
 mask.minFilter=mask.magFilter=T.NearestFilter
 mask.generateMipmaps=false
 mask.needsUpdate=true
 const origin=new T.Vector2()
 const bins=new Map(),patchMaterials=new Map()
 let installed=false,clock=0,sequence=0,version=0,displayed=-1,epoch=-1
 let last=null
 const kinds={north137:'snow',fork136:'snow',lane135:'snow',bend134:'snow',cross133:'snow',kuri131:'snow',beck131:'snow',flags131:'sett',lane129:'snow',paving:'snow',packed:'snow',slab:'bridge',wood:'wood',crossgrain:'wood',
   bankRock:'sett',stone:'sett',river:'water',stream:'water',pond:'water',channel:'water'}
 // Match the exact packed surface with an indexed relief patch. All other
 // shading code (including the road noise) runs unchanged on the replacement.
 function materialPair(material){
   if(patchMaterials.has(material))return
   const base=material.onBeforeCompile,prior=material.customProgramCacheKey()
   const copy=material.clone()
   copy.onBeforeCompile=base
   copy.customProgramCacheKey=()=>prior
   copy.polygonOffset=true
   copy.polygonOffsetFactor=-.2
   copy.polygonOffsetUnits=-1
   patchMaterials.set(material,copy)
   material.customProgramCacheKey=()=>prior+'-step27'
   material.onBeforeCompile=function(shader,renderer){
     base.call(this,shader,renderer)
     shader.uniforms.contactMask={value:mask}
     shader.uniforms.contactOrigin={value:origin}
     const vary='varying vec2 contactPoint;\n'
     shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
       '#include <begin_vertex>\ncontactPoint=position.xy;')
     shader.fragmentShader=vary+'uniform sampler2D contactMask; uniform vec2 contactOrigin;\n'+
       shader.fragmentShader.replace('#include <color_fragment>',
         '#include <color_fragment>\nvec2 tileUV=(contactPoint-contactOrigin)/'+(span*tile).toFixed(6)+';\n'+
         // Leave a subpixel overlap at the outer edge only. With MSAA the
         // discard decision applies to a whole pixel while the tile edge
         // covers individual samples, which would expose the underlying DEM.
         'vec2 pad27=min(vec2(.00012),.86*fwidth(tileUV)+.000003);\n'+
         'if(all(greaterThanEqual(tileUV,vec2(0.)))&&all(lessThan(tileUV,vec2(1.)))&&texture2D(contactMask,tileUV).r>.5){\n'+
         ' vec2 cross27=vec2(pad27.x,-pad27.y);\n'+
         ' if(texture2D(contactMask,tileUV+pad27).r>.5&&texture2D(contactMask,tileUV-pad27).r>.5&&\n'+
         '    texture2D(contactMask,tileUV+cross27).r>.5&&texture2D(contactMask,tileUV-cross27).r>.5)discard;\n}')
   }
   material.needsUpdate=true
 }
 function install(){
   if(installed)return
   installed=true
   // Only the two designated road meshes are deformable. Other horizontal
   // faces participate solely as vetoes. All batches use world coordinates.
   for(const mesh of world.children){
     const kind=kinds[mesh.name]
     if(!kind||!mesh.isMesh)continue
     if(kind==='snow')materialPair(mesh.material)
     // Paving batches share one shader, including aprons outside the
     // R1.30 wet-road frame. A zero depth channel switches the frame off.
     if(mesh.name==='paving'&&!mesh.geometry.hasAttribute('rut130')){
       const count=mesh.geometry.attributes.position.count
       mesh.geometry.setAttribute('rut130',new T.BufferAttribute(new Float32Array(3*count),3))
     }
     const hard29=mesh.geometry.userData.hard29
     if(mesh.name==='paving'&&hard29?.length!==mesh.geometry.attributes.position.count/3)
       throw Error('Missing road surface mask')
     const {position,color}=mesh.geometry.attributes,idx=mesh.geometry.index?.array
     const v=position.array
     for(let j=0;j<(idx?idx.length:position.count);j+=3){
       const i=idx?3*idx[j]:j*3,k=idx?3*idx[j+1]:i+3,l=idx?3*idx[j+2]:i+6
       const x=v[i],y=v[i+1],z=v[i+2],a=v[k]-x,b=v[k+1]-y,c=v[l]-x,d=v[l+1]-y
       const det=a*d-b*c
       if(abs(det)<(kind==='wood'?.00042:1e-7))continue
       if(kind!=='snow'&&(z>ground(x,y)+.83||z<ground(x,y)-.62))continue
       const lowX=floor(x+min(0,a,c)),highX=floor(x+max(0,a,c))
       const lowY=floor(y+min(0,b,d)),highY=floor(y+max(0,b,d))
       if((highX-lowX+1)*(highY-lowY+1)>4096)continue
       const type=hard29?.[j/3]?'asphalt':kind
       const f={x,y,z,ax:d/det,ay:-c/det,bx:-b/det,by:a/det,dz:v[k+2]-z,ez:v[l+2]-z,
         type,material:mesh.material,rgb:color?.array,rut:mesh.geometry.attributes.rut130?.array,index:i,j:k,k:l}
       for(let p=lowX;p<=highX;p++)for(let q=lowY;q<=highY;q++){
         const key=id(p,q)
         let bin=bins.get(key)
         if(!bin){bin=[];bins.set(key,bin)}
         bin.push(f)
       }
     }
   }
 }
 function support(x,y,check=true){
   const bin=bins.get(id(floor(x),floor(y)))
   if(!bin)return null
   let top=-Infinity,best,obstacle=-Infinity,block,pavement=-Infinity
   for(const f of bin){
     const dx=x-f.x,dy=y-f.y,u=f.ax*dx+f.ay*dy,v=f.bx*dx+f.by*dy
     if(u< -1e-6||v< -1e-6||u+v>1.000001)continue
     const z=f.z+u*f.dz+v*f.ez
     if(f.type==='asphalt')pavement=max(pavement,z)
     if(f.type==='snow'||f.type==='asphalt'){
       if(z>top){top=z;best=f}
     }else if(z>obstacle){obstacle=z;block=f}
   }
   if(check&&block&&obstacle>top-.09)return {type:block.type,z:obstacle}
   if(!best)return null
   return {type:best.type,z:top,face:best,thickness:top-pavement}
 }
 function exposed(x,y){
   const u=world.getObjectByName('flurry')?.material.uniforms
   if(!u||!u.heightMap.value.version)return 1
   const {data,width}=u.heightMap.value.image
   const i=floor((x-u.origin.value.x)*width/u.span.value),j=floor((y-u.origin.value.y)*width/u.span.value)
   if(i<0||j<0||i>=width||j>=width)return 1
   return data[j*width+i]>ground(x,y)+1?0:1
 }
 // Cell components are first/15/60 minute surface offsets in mm plus
 // the deposition clock when the contact was committed.
 function value(t,k){
   if(!t)return 0
   const a=t.a,minutes=(clock-a[k+3])*t.open/60
   if(minutes<15)return mix(a[k],a[k+1],minutes/15)
   if(minutes<60)return mix(a[k+1],a[k+2],(minutes-15)/45)
   return a[k+2]
 }
 function node(i,j){
   const x=floor(i/N),y=floor(j/N)
   return value(tiles.get(id(x,y)),4*((j-y*N)*N+i-x*N))
 }
 function stamp(x,y,e,n,side){
   const f=stamps.feet[side<0?0:1],mm=stamps.unit_mm
   const x0=floor(x/pitch),y0=floor(y/pitch)
   const r=ceil(.335/pitch)
   let fresh=0,already=0,low=0,high=0,count=0
   const touched=new Set()
   for(let j=y0-r;j<=y0+r;j++)for(let i=x0-r;i<=x0+r;i++){
     const dx=i*pitch-x,dy=j*pitch-y
     const u=((dx*n-dy*e)*1000-f.x0_mm)/stamps.pitch_mm
     const v=((dx*e+dy*n)*1000-f.y0_mm)/stamps.pitch_mm
     const p=floor(u),q=floor(v)
     if(p<0||p>=f.nx-1||q<0||q>=f.ny-1)continue
     const off=q*f.nx+p
     const raw=a=>mm*mix(mix(a[off],a[off+1],u-p),
       mix(a[off+f.nx],a[off+f.nx+1],u-p),v-q)
     // The shell may be only millimetres thick where the walk meets
     // the road. Clip every kernel to the hard substrate at that node.
     const support29=support(i*pitch,j*pitch)
     if(support29?.type!=='snow')continue
     const sample=a=>max(-1000*support29.thickness,raw(a))
     const single=sample(f.first),repeat=sample(f.repeat)
     const first15=sample(f.first15),first60=sample(f.first60)
     const repeat15=sample(f.repeat15),repeat60=sample(f.repeat60)
     if(max(abs(single),abs(repeat),abs(first15),abs(first60),abs(repeat15),abs(repeat60))<.055)continue
     const tx=floor(i/N),ty=floor(j/N),key=id(tx,ty)
     let t=tiles.get(key)
     if(!t){
       t={x:tx,y:ty,a:new Float32Array(4*N*N),open:exposed((tx+.5)*tile,(ty+.5)*tile)}
       tiles.set(key,t)
     }
     const k=4*((j-ty*N)*N+i-tx*N),prior=value(t,k)
     const overlap=single*prior>0?clamp(prior/single):0
     if(single< -4){fresh-=single;already+=min(-single,max(0,-prior))}
     const now=mix(single,repeat,overlap)
     // Keep a deeper crossing instead of replacing it by a shallow edge.
     if(now*prior>0&&abs(now)<abs(prior))continue
     if(prior< -2&&now>=0)continue
     t.a[k]=now
     t.a[k+1]=mix(first15,repeat15,overlap)
     t.a[k+2]=mix(first60,repeat60,overlap)
     t.a[k+3]=clock
     touched.add(key)
     count++;low=min(low,now);high=max(high,now)
   }
   for(const key of touched){
     const t=tiles.get(key)
     for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
       const p=active.get(id(t.x+i,t.y+j))
       if(p)p.dirty=true
     }
   }
   version++
   return {low,high,count,compression:already/max(1,fresh)}
 }
 // R2.9. Sample a footprint in the same local axes as stamp(). A subsampled
 // R2.6 indentation field is a load proxy, not a measured pressure map.
 const pads29=stamps.feet.map(f=>{
   const samples=[]
   for(let j=0;j<f.ny;j+=2)for(let i=0;i<f.nx;i+=2){
     const depth=-f.first[j*f.nx+i]*stamps.unit_mm
     if(depth<=4)continue
     const w=(f.x0_mm+i*stamps.pitch_mm)/1000,h=(f.y0_mm+j*stamps.pitch_mm)/1000
     samples.push({w,h,depth,zone:h<-.052?'heel':h<.045?'mid':'toe'})
   }
   return samples
 })
 function contact(line,d,at,side,sign,material){
   const [x,y]=at(d),a=at(d-.18),b=at(d+.18)
   const len=hypot(b[0]-a[0],b[1]-a[1])
   if(!len)return
   const e=sign*(b[0]-a[0])/len,n=sign*(b[1]-a[1])/len
   const E=x+.0485*side*n,Y=y-.0485*side*e
   let imprint=null,contact29=null,mix29=null
   // The deck, Wada stone apron and wooden steps retain their surveyed
   // contact intervals. The snow, plough residue and wet roads use geometry.
   // The through route on the cleared road is dry by construction. A
   // crossing side path drawn a few mm above it must not deposit a print.
   if(material==='snow'||material==='slush'||(line!=='main'&&material==='asphalt')){
     install()
     const weights={},zones={heel:{},mid:{},toe:{}}
     for(const {w,h,depth,zone} of pads29[side<0?0:1]){
       const hit=support(E+n*w+e*h,Y-e*w+n*h)
       let k=hit?.type??(material==='snow'?'sett':material)
       if(k==='water'||(k==='asphalt'&&material==='slush'))k='slush'
       weights[k]=(weights[k]||0)+depth
       zones[zone][k]=(zones[zone][k]||0)+depth
     }
     function normalize(values){
       const total=Object.values(values).reduce((a,b)=>a+b,0)
       for(const k in values)values[k]/=total
       return values
     }
     const keys=Object.keys(weights)
     normalize(weights)
     for(const zone of Object.values(zones))normalize(zone)
     contact29=zones
     material=keys.reduce((a,b)=>weights[a]>=weights[b]?a:b)
     if(keys.length>1)mix29=weights
     if(weights.snow){
       const print=stamp(E,Y,e,n,side)
       if(print.count)imprint=print
     }
   }
   const compression=imprint?.compression||0
   const variant=(++sequence*5+floor(d*17))%8
   const gain=m=>({bridge:.82,snow:.80,wood:.86}[m]||1)*(m==='snow'?1-.19*compression:1)
   const amplitude=mix29?Object.keys(mix29).reduce((a,m)=>a+mix29[m]*gain(m),0):gain(material)
   const weight=(.94+.08*Math.sin(7.21*sequence))*amplitude
   const step={material,side,variant,weight,compression}
   if(mix29)step.mix29=mix29
   return {line,d,E,Y,e,n,step,imprint,contact29}
 }
 let reference=0
 for(let i=1;i<=165;i++){
   const a=D.spur.path[i-1],b=D.spur.path[i]
   reference+=hypot(b[0]-a[0],b[1]-a[1])
 }
 // Cross station boundaries, never render-frame boundaries. The same side
 // returns to the same ENU location on another forward walk.
 function travel(line,a,b,at,material){
   if(a===b)return []
   const sign=b>a?1:-1,events=[]
   function interval(start,end,origin,stride,serial){
     const lo=max(start,min(a,b)),hi=min(end,max(a,b))
     if(lo>hi)return
     const first=ceil((lo-origin-1e-9)/stride),final=floor((hi-origin+1e-9)/stride)
     for(let k=first;k<=final;k++){
       const d=origin+k*stride
       if(d<=0||d<start||d>=end||sign*(d-a)<=1e-9||sign*(b-d)<-1e-9)continue
       events.push({d,side:((k+serial)&1?1:-1)*sign})
     }
   }
   if(line==='porch'){
     interval(.2,14.7,reference,.621,0)
     interval(14.7,Infinity,14.88,.34,11)
   }else interval(0,Infinity,.345,line==='main'?.745:.621,0)
   events.sort((p,q)=>sign*(p.d-q.d))
   const contacts=[]
   for(const v of events){
     if(last&&last.line===line&&abs(last.d-v.d)<.10)continue
     const event=contact(line,v.d,at,v.side,sign,material(line,v.d))
     if(event){last=event;contacts.push(event)}
   }
   return contacts
 }
 function makePatch(t){
   const L=N+1,n=L*L
   const pos=new Float32Array(3*n),rgb=new Float32Array(3*n),height=new Float32Array(n)
   const indices=new Uint16Array(6*N*N),valid=new Uint8Array(n)
   let ptr=0,material=null
   const faces29=new Array(n),materials29=new Set(),ruts29=new Float32Array(3*n)
   for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
     const x=(t.x*N+i)*pitch,y=(t.y*N+j)*pitch,k=j*L+i
     pos[3*k]=x;pos[3*k+1]=y
     const hit=support(x,y,false)
     if(!hit)continue
     valid[k]=1
     const f=hit.face
     faces29[k]=material=patchMaterials.get(f.material)
     materials29.add(material)
     height[k]=hit.z
     const dx=x-f.x,dy=y-f.y,u=f.ax*dx+f.ay*dy,v=f.bx*dx+f.by*dy
     for(let c=0;c<3;c++){
       rgb[3*k+c]=(1-u-v)*f.rgb[f.index+c]+u*f.rgb[f.j+c]+v*f.rgb[f.k+c]
       if(f.rut)ruts29[3*k+c]=(1-u-v)*f.rut[f.index+c]+u*f.rut[f.j+c]+v*f.rut[f.k+c]
     }
   }
   if(!material)return null
   // A tile can straddle the end of the apron. Retain the supported part
   // and extend only its last cell to close the cut against the riser.
   for(let j=0;j<N;j++)for(let i=0;i<N;i++){
     const k=j*L+i
     if(!(valid[k]||valid[k+1]||valid[k+L]||valid[k+L+1]))continue
     const source=valid[k]?k:valid[k+1]?k+1:valid[k+L]?k+L:k+L+1
     for(const q of [k,k+1,k+L,k+L+1])if(!valid[q]){
       height[q]=height[source];faces29[q]=faces29[source]
       for(let ch=0;ch<3;ch++)ruts29[3*q+ch]=ruts29[3*source+ch]
       for(let ch=0;ch<3;ch++)rgb[3*q+ch]=rgb[3*source+ch]
     }
     indices[ptr++]=k;indices[ptr++]=k+1;indices[ptr++]=k+L
     indices[ptr++]=k+1;indices[ptr++]=k+L+1;indices[ptr++]=k+L
   }
   // A one-cell halo supplies identical finite differences on both sides
   // of a tile edge, even when the previous boot was on the other tile.
   const H=N+3,base=new Float32Array(H*H)
   for(let j=-1;j<=N+1;j++)for(let i=-1;i<=N+1;i++){
     let h=height[max(0,min(N,j))*L+max(0,min(N,i))]
     if(i<0||j<0||i>N||j>N)h=support((t.x*N+i)*pitch,(t.y*N+j)*pitch,false)?.z??h
     base[(j+1)*H+i+1]=h
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(pos,3))
   g.setAttribute('color',new T.BufferAttribute(rgb.slice(),3))
   g.setAttribute('normal',new T.BufferAttribute(new Float32Array(3*n),3))
   g.setAttribute('rut130',new T.BufferAttribute(ruts29,3))
   if(materials29.size>1){
     const groups=new Map(Array.from(materials29,m=>[m,[]]))
     for(let k=0;k<ptr;k+=3){
       const a=indices[k],b=indices[k+1],c=indices[k+2]
       const owner=faces29[b]===faces29[c]?faces29[b]:faces29[a]
       groups.get(owner).push(a,b,c)
     }
     material=[]
     let start=0
     for(const [shader,triangles] of groups){
       if(!triangles.length)continue
       indices.set(triangles,start)
       g.addGroup(start,triangles.length,material.length)
       material.push(shader)
       start+=triangles.length
     }
   }
   g.setIndex(new T.BufferAttribute(indices.subarray(0,ptr),1))
   const m=new T.Mesh(g,material)
   m.name='footprint27';m.receiveShadow=true
   world.add(m)
   return {m,height,rgb,base,dirty:true}
 }
 const levels=new Float32Array((N+3)**2)
 function reshape(t,patch){
   const g=patch.m.geometry,{position,color,normal}=g.attributes,H=N+3
   for(let j=-1;j<=N+1;j++)for(let i=-1;i<=N+1;i++){
     const k=(j+1)*H+i+1
     levels[k]=patch.base[k]+node(t.x*N+i,t.y*N+j)*.001
   }
   for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
     const k=j*(N+1)+i,h=(j+1)*H+i+1,mm=(levels[h]-patch.height[k])*1000
     // Keep the snow above the road shader's asphalt threshold. The fresh
     // cover progressively restores diffuse reflectance inside the hollow.
     const owner=i===N||j===N?tiles.get(id(t.x+(i===N),t.y+(j===N))):t
     const since=owner?clock-owner.a[4*((j%N)*N+i%N)+3]:0
     const refill=clamp(since*(owner?.open||0)/3600)
     const shade=1-mix(.28,.085,Math.sqrt(refill))*clamp(-mm/30)+.22*clamp(mm/6)
     position.setZ(k,levels[h])
     const dx=levels[h-1]-levels[h+1],dy=levels[h-H]-levels[h+H]
     const scale=1/Math.sqrt(dx*dx+dy*dy+4*pitch*pitch)
     normal.setXYZ(k,dx*scale,dy*scale,2*pitch*scale)
     color.setXYZ(k,patch.rgb[3*k]*shade,patch.rgb[3*k+1]*shade,
       patch.rgb[3*k+2]*(shade+.036*clamp(-mm/23)))
   }
   position.needsUpdate=color.needsUpdate=normal.needsUpdate=true
   g.computeBoundingSphere()
   patch.dirty=false
 }
 let cx=NaN,cy=NaN
 function draw(camera){
   if(!tiles.size)return
   const x=floor(camera.position.x/tile),y=floor(camera.position.y/tile)
   const moved=!Number.isFinite(cx)||abs(x-cx)>16||abs(y-cy)>16
   const fresh=floor(clock/15)
   if(!moved&&version===displayed&&fresh===epoch)return
   if(moved){cx=x;cy=y}
   const ox=cx-span/2,oy=cy-span/2
   origin.set(ox*tile,oy*tile)
   cover.fill(0)
   for(const [key,t] of tiles){
     let p=active.get(key)
     if(abs(t.x-cx)>112||abs(t.y-cy)>112){
       if(p){world.remove(p.m);p.m.geometry.dispose();active.delete(key)}
       continue
     }
     if(!p){
       p=makePatch(t)
       if(!p)continue
       active.set(key,p)
     }
     if(p.dirty||fresh!==epoch)reshape(t,p)
     cover[(t.y-oy)*span+t.x-ox]=255
   }
   mask.needsUpdate=true
   epoch=fresh;displayed=version
 }
 function tick(dt,amount){clock+=max(0,dt)*clamp(amount/.56)}
 return {prepare:install,travel,tick,draw,reference,node,tiles,active,mask,resetStride:()=>{last=null}}
}

 for(const o of edges121)world.add(o)
 const lamp133=world.getObjectByName('porchLight133')
 lamp133.material.emissive.setRGB(.63,.24,.046)
 const lantern133=new T.PointLight(0xffad6d,0,3.98,2)
 lamp133.geometry.computeBoundingSphere()
 lantern133.position.copy(lamp133.geometry.boundingSphere.center)
 world.add(lantern133)
 // WebGL only. Partition static triangles without replacing normals or materials.
// Bound the complete triangles, including branches that straddle a cell edge.
// Three tests each sphere separately for the camera, mirrors and the shadow map.
function culling137(T,world,inspect=null){
 const cells=new Map()
 const stats={before:0,after:0,triangles:0}
 for(const obj of [...world.children]){
   const fir=/^fir(Wood|Needles|Snow)13[467]$/.test(obj.name)
   if(!fir&&obj.name!=='forest')continue
   const g=obj.geometry,p=g.attributes.position.array,idx=g.index?.array
   const count=idx?idx.length:p.length/3,grid=fir?16:460
   if(count<6000)continue
   const buckets=new Map()
   for(let j=0;j<count;j+=3){
     const m=idx?idx[j]:j,k=3*m
     const cell=Math.floor(p[k]/grid)*4096+Math.floor(p[k+1]/grid)
     let group=buckets.get(cell)
     if(!group){
       group={indices:[],bounds:new T.Box3()}
       buckets.set(cell,group)
     }
     const {indices,bounds:{min,max}}=group
     for(let q=j;q<j+3;q++){
       const i=idx?idx[q]:q,x=p[3*i],y=p[3*i+1],z=p[3*i+2]
       indices.push(i)
       min.x=Math.min(min.x,x);max.x=Math.max(max.x,x)
       min.y=Math.min(min.y,y);max.y=Math.max(max.y,y)
       min.z=Math.min(min.z,z);max.z=Math.max(max.z,z)
     }
   }
   if(buckets.size===1)continue
   stats.before++
   let n=0
   for(const [cell,{indices,bounds}] of buckets){
     const part=new T.BufferGeometry()
     for(const [key,attr] of Object.entries(g.attributes))part.setAttribute(key,attr)
     part.setIndex(indices)
     part.boundingBox=bounds
     part.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
     part.boundingSphere.radius+=.001
     const mesh=new T.Mesh(part,obj.material)
     mesh.castShadow=obj.castShadow;mesh.receiveShadow=obj.receiveShadow;mesh.name=obj.name
     world.add(mesh)
     if(!fir){
       if(!cells.has(cell))cells.set(cell,[])
       cells.get(cell).push(mesh)
     }
     stats.after++;n+=indices.length
   }
   if(n!==count)throw Error('Missing canopy faces')
   stats.triangles+=n/3
   world.remove(obj)
 }
 // Most legacy batches occupy the same forest cells. Interleave neither
 // vertices nor channels: copy runs from each source in original face order.
 if(inspect)inspect()
 stats.split=stats.after
 for(const pieces of cells.values()){
   if(pieces.length<2)continue
   const first=pieces[0],merged=new T.BufferGeometry()
   const count=pieces.reduce((n,o)=>n+o.geometry.index.count,0)
   if(!pieces.every(o=>o.material===first.material&&o.castShadow===first.castShadow))continue
   for(const [key,attr] of Object.entries(first.geometry.attributes)){
     const size=attr.itemSize,packed=new Float32Array(size*count)
     let offset=0
     for(const piece of pieces){
       const g=piece.geometry,src=g.attributes[key].array,idx=g.index.array
       for(let i=0;i<idx.length;){
         const start=idx[i],k=i++
         while(i<idx.length&&idx[i]===start+i-k)i++
         const n=(i-k)*size
         packed.set(src.subarray(start*size,start*size+n),offset)
         offset+=n
       }
     }
     if(offset!==packed.length)throw Error('Missing canopy attribute')
     merged.setAttribute(key,new T.BufferAttribute(packed,size,attr.normalized))
   }
   const mesh=new T.Mesh(merged,first.material)
   mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;mesh.name=first.name
   merged.computeBoundingSphere()
   merged.boundingSphere.radius+=.001
   world.add(mesh)
   for(const piece of pieces)world.remove(piece)
   stats.after-=pieces.length-1
 }
 return stats
}

 culling137(T,world)
 const patina=dress122(T,world,cedar122,wear125(D,ground))
 const surface124=materials124(T,world)
 const glow=glow121(T,world)
 const avalanche=roofEvent(T,world,releaseData)
 const tracks27=makeTracks27(T,world,D,ground,{"pitch_mm":8,"unit_mm":0.1,"feet":[{"x0_mm":-174.0,"y0_mm":-282.0,"nx":44,"ny":72,"shear":-0.068,"first":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,4,6,7,8,8,7,6,5,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,8,12,15,18,20,20,19,16,13,10,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,11,15,21,26,31,34,34,32,28,23,18,13,8,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,11,15,19,24,28,33,36,36,34,31,26,22,18,14,9,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,11,14,15,16,18,20,22,24,25,24,22,20,18,18,17,14,9,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,10,14,15,12,-55,-186,-226,-225,-206,-202,-222,-227,-196,-85,13,17,18,14,8,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,14,18,15,-56,-324,-346,-348,-348,-347,-347,-348,-348,-347,-338,-145,15,21,20,12,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,10,19,22,17,-152,-267,-271,-297,-320,-337,-343,-329,-307,-279,-267,-256,2,23,25,18,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,13,24,27,19,-228,-334,-316,-291,-268,-267,-267,-267,-274,-302,-325,-341,-68,26,30,23,11,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,16,28,32,23,-216,-348,-348,-348,-344,-329,-318,-334,-346,-348,-348,-347,-106,28,35,28,14,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,17,31,36,26,-151,-285,-311,-331,-345,-348,-348,-348,-343,-328,-307,-278,-103,30,38,31,16,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,17,31,37,28,-160,-302,-274,-267,-269,-294,-312,-291,-268,-267,-274,-302,-150,29,37,31,16,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,15,29,35,30,-141,-348,-347,-336,-318,-294,-270,-290,-316,-335,-347,-348,-180,30,36,29,16,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,13,25,35,35,-71,-323,-339,-348,-348,-348,-347,-348,-348,-348,-343,-328,-155,35,36,27,14,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,9,22,36,44,25,-254,-267,-281,-309,-329,-343,-335,-317,-291,-268,-267,-83,48,41,27,11,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,19,38,57,67,-86,-290,-273,-240,-229,-229,-229,-229,-255,-286,-246,46,67,51,28,11,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,17,39,66,82,75,7,-277,-298,-286,-265,-273,-293,-299,-197,55,82,81,59,31,11,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,16,39,67,83,79,-90,-265,-286,-298,-299,-299,-297,-282,-258,-20,84,82,62,34,14,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,17,38,60,70,47,-214,-203,-203,-214,-247,-244,-211,-203,-204,-198,55,69,57,37,18,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,19,37,50,51,-95,-299,-293,-274,-250,-218,-214,-247,-273,-293,-299,-116,48,49,39,23,9,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,9,23,37,43,35,-177,-278,-295,-299,-299,-299,-298,-299,-299,-297,-282,-230,27,41,41,30,14,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,12,27,40,38,22,-200,-203,-205,-234,-262,-284,-290,-270,-243,-210,-203,-204,-54,35,43,35,19,7,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,14,30,42,37,-29,-297,-283,-261,-232,-205,-203,-203,-203,-215,-248,-274,-293,-181,31,44,40,24,10,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,16,34,44,37,-66,-289,-299,-299,-299,-294,-277,-265,-285,-298,-299,-299,-297,-252,27,43,44,29,13,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,18,36,45,36,-68,-203,-219,-251,-275,-294,-299,-299,-299,-290,-270,-243,-210,-203,-5,41,46,33,16,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,19,37,46,37,-118,-271,-245,-213,-203,-204,-230,-250,-224,-203,-203,-215,-248,-274,-78,39,47,37,18,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,20,38,47,37,-123,-299,-299,-298,-285,-264,-236,-209,-235,-264,-286,-298,-299,-299,-127,37,48,39,21,7,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,20,38,48,38,-76,-239,-266,-286,-298,-299,-299,-298,-299,-299,-299,-290,-269,-242,-112,35,47,41,22,8,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,19,37,48,39,-77,-227,-203,-203,-215,-248,-272,-290,-279,-255,-223,-203,-203,-216,-152,34,47,41,23,8,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,17,35,47,41,-57,-299,-292,-273,-249,-217,-203,-203,-203,-206,-235,-264,-286,-298,-193,33,46,41,24,8,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,15,33,46,42,-4,-278,-295,-299,-299,-298,-287,-268,-277,-295,-299,-299,-299,-290,-171,32,45,40,23,8,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,13,29,44,43,28,-184,-206,-235,-263,-284,-298,-299,-299,-296,-279,-255,-223,-203,-117,33,45,39,22,8,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,10,25,42,44,31,-189,-260,-231,-204,-203,-212,-244,-238,-207,-203,-206,-236,-264,-138,33,43,36,20,7,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,21,37,44,34,-112,-299,-299,-294,-276,-252,-221,-220,-253,-277,-295,-299,-299,-100,34,42,33,17,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,16,32,42,37,-1,-249,-276,-294,-299,-299,-299,-299,-299,-299,-296,-278,-254,-24,34,39,30,14,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,11,26,39,39,27,-145,-203,-204,-231,-260,-282,-287,-266,-237,-206,-203,-190,19,35,36,25,11,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,19,33,39,31,-62,-284,-263,-235,-206,-203,-203,-203,-221,-253,-278,-179,24,34,32,20,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,13,26,35,33,22,-211,-299,-299,-295,-278,-269,-289,-299,-299,-299,-54,26,32,27,15,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,8,18,29,33,27,-14,-234,-273,-292,-299,-299,-298,-287,-265,-167,18,27,29,21,10,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,11,21,29,29,21,-54,-198,-203,-227,-246,-217,-203,-187,-16,21,26,23,14,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,14,22,27,25,18,-67,-237,-239,-213,-241,-235,-47,17,23,23,17,9,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,14,21,23,21,16,-1,-98,-142,-101,-1,15,19,20,17,10,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,13,18,20,19,16,14,13,13,15,17,17,15,10,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,14,16,16,16,15,15,15,14,12,9,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,9,11,12,12,11,10,8,6,4,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,5,6,6,5,5,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"first15":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,4,4,3,3,2,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,6,8,9,10,10,9,8,7,5,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,6,9,12,15,17,19,19,18,16,13,10,7,5,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,13,17,21,24,26,27,25,23,19,15,12,9,6,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,11,12,13,16,19,22,22,21,18,15,13,14,12,9,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,7,10,10,3,-13,-25,-23,-21,-19,-19,-20,-22,-23,-16,3,12,12,9,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,6,9,11,2,-30,-94,-162,-200,-210,-207,-206,-210,-203,-172,-111,-37,2,13,13,9,4,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,8,12,10,-13,-91,-212,-265,-287,-294,-296,-296,-295,-289,-272,-231,-150,-27,10,16,12,7,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,5,11,15,11,-25,-144,-248,-289,-302,-309,-314,-315,-311,-305,-295,-275,-218,-44,5,18,16,9,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,7,13,19,15,-24,-187,-275,-304,-308,-305,-304,-304,-304,-306,-308,-300,-247,-94,-6,20,20,12,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,16,23,19,-21,-191,-282,-315,-322,-322,-319,-318,-320,-323,-323,-312,-260,-119,-12,22,23,15,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,17,25,21,-18,-168,-267,-305,-317,-322,-324,-324,-324,-322,-316,-302,-254,-129,-13,23,25,16,8,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,17,25,23,-16,-155,-260,-297,-304,-306,-309,-310,-308,-305,-304,-297,-258,-149,-13,24,25,17,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,7,16,24,23,-13,-137,-264,-310,-317,-314,-310,-308,-309,-314,-317,-312,-272,-164,-12,24,25,16,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,14,23,25,0,-94,-244,-303,-318,-322,-323,-323,-323,-323,-320,-308,-261,-145,-7,27,25,15,7,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,12,22,31,24,-23,-205,-269,-292,-302,-308,-310,-309,-304,-296,-278,-227,-92,9,33,27,15,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,22,36,43,19,-120,-222,-266,-274,-272,-271,-271,-272,-270,-252,-207,-3,41,44,30,15,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,22,39,54,54,22,-48,-249,-270,-272,-270,-271,-273,-263,-227,-1,43,60,52,33,17,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,21,39,56,59,28,-120,-224,-260,-269,-271,-271,-268,-255,-210,-64,36,60,53,36,19,8,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,21,37,50,43,-4,-174,-228,-244,-249,-252,-251,-247,-242,-222,-161,5,44,48,36,21,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,22,34,39,10,-98,-213,-255,-260,-256,-252,-251,-255,-259,-255,-217,-120,6,37,35,24,13,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,12,23,33,30,-9,-148,-230,-261,-269,-270,-271,-271,-271,-270,-264,-240,-178,-21,25,34,27,16,7,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,14,25,32,23,-24,-179,-230,-245,-253,-258,-263,-264,-260,-254,-247,-233,-189,-81,4,31,30,20,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,16,27,31,10,-62,-203,-251,-256,-253,-248,-246,-246,-246,-249,-254,-254,-229,-148,-11,29,33,24,13,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,8,18,29,30,2,-83,-209,-258,-268,-270,-268,-265,-264,-267,-270,-270,-266,-248,-191,-19,26,35,27,15,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,19,31,31,-1,-92,-198,-241,-255,-262,-268,-270,-270,-270,-267,-260,-252,-236,-189,-48,17,35,30,18,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,20,32,31,-5,-108,-209,-245,-248,-247,-248,-250,-251,-249,-247,-246,-248,-243,-204,-88,3,33,32,20,9,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,10,21,32,32,-5,-113,-219,-260,-268,-265,-259,-254,-250,-253,-259,-265,-268,-260,-220,-114,-5,32,33,22,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,10,21,32,33,-1,-98,-206,-251,-264,-269,-270,-271,-272,-271,-271,-270,-266,-253,-215,-122,-7,32,34,23,11,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,20,32,33,2,-87,-197,-237,-246,-250,-255,-261,-264,-262,-256,-251,-246,-239,-213,-135,-9,32,34,23,12,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,8,19,31,34,7,-76,-209,-255,-260,-255,-250,-247,-246,-246,-248,-252,-258,-258,-233,-155,-11,31,34,24,12,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,17,29,35,18,-45,-207,-256,-268,-270,-269,-267,-264,-266,-269,-270,-270,-263,-232,-149,-11,30,33,23,11,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,15,27,35,27,-19,-177,-230,-250,-258,-265,-269,-270,-270,-269,-263,-255,-243,-210,-126,-10,30,32,22,11,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,13,25,34,29,-13,-148,-223,-246,-247,-247,-249,-251,-250,-247,-246,-246,-243,-212,-119,-9,29,31,20,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,21,31,30,-5,-109,-219,-259,-266,-263,-257,-253,-252,-256,-263,-267,-260,-217,-101,-5,28,28,18,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,18,28,32,14,-48,-197,-247,-265,-269,-270,-271,-271,-271,-270,-267,-252,-200,-64,8,28,26,16,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,14,24,31,23,-19,-137,-212,-241,-251,-257,-263,-263,-259,-252,-244,-227,-173,-28,18,28,23,13,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,19,28,26,-2,-85,-198,-242,-250,-248,-246,-246,-246,-249,-247,-222,-139,-19,21,26,19,10,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,7,15,23,27,16,-27,-176,-237,-261,-267,-265,-264,-267,-267,-255,-207,-87,-5,21,23,15,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,18,24,23,1,-63,-181,-234,-258,-266,-268,-266,-255,-223,-159,-29,12,22,19,11,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,6,13,20,23,15,-17,-89,-163,-214,-233,-237,-231,-210,-154,-63,-2,17,19,14,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,14,19,19,8,-27,-90,-160,-186,-193,-185,-157,-81,-18,11,18,15,10,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,4,9,14,17,16,6,-18,-48,-91,-108,-92,-48,-16,6,15,15,11,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,12,15,14,8,-1,-18,-24,-19,-2,8,13,13,10,7,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,12,12,11,7,6,7,10,11,11,9,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,6,8,9,10,10,9,9,9,8,7,5,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,4,5,6,6,6,6,5,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,3,3,3,2,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"first60":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,2,2,2,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,2,3,3,3,3,3,3,2,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,3,4,5,5,6,6,6,5,4,3,3,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,4,5,6,7,8,8,7,7,6,5,4,3,2,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,3,3,4,4,5,6,6,5,5,4,4,4,4,3,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,1,-1,-4,-6,-7,-8,-7,-7,-7,-7,-6,-4,-1,2,3,3,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,2,1,-4,-12,-21,-30,-35,-38,-39,-39,-38,-36,-31,-23,-14,-5,1,3,3,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,2,3,1,-4,-16,-33,-53,-71,-83,-90,-93,-93,-91,-85,-74,-58,-38,-20,-6,1,4,4,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,-1,-12,-33,-63,-95,-124,-144,-155,-160,-161,-157,-148,-131,-105,-74,-42,-17,-3,3,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,3,-4,-21,-52,-94,-139,-176,-202,-216,-223,-223,-219,-208,-187,-155,-112,-68,-31,-8,2,5,4,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,3,-6,-29,-68,-120,-174,-217,-245,-261,-267,-268,-264,-253,-232,-196,-147,-92,-45,-14,1,6,5,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,5,4,-7,-33,-78,-137,-196,-242,-271,-287,-293,-294,-291,-281,-261,-225,-172,-112,-57,-20,0,6,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,6,5,-7,-34,-82,-145,-206,-254,-284,-299,-305,-306,-304,-295,-276,-241,-188,-125,-66,-24,-1,6,7,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,5,7,6,-5,-33,-81,-144,-207,-257,-287,-303,-309,-311,-308,-301,-283,-249,-197,-133,-71,-26,-2,7,7,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,5,7,7,-3,-29,-75,-138,-202,-253,-285,-302,-309,-311,-309,-302,-285,-251,-199,-135,-72,-26,-1,7,8,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,8,8,0,-23,-66,-126,-190,-243,-278,-297,-306,-308,-306,-299,-282,-248,-196,-131,-69,-24,0,8,8,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,8,9,4,-14,-51,-107,-170,-226,-265,-288,-299,-302,-300,-293,-274,-239,-184,-120,-60,-18,4,10,9,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,8,11,9,-3,-33,-82,-143,-201,-246,-274,-287,-292,-291,-282,-261,-222,-165,-101,-45,-8,9,12,10,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,12,14,7,-14,-55,-112,-172,-223,-256,-274,-280,-279,-269,-245,-203,-142,-79,-28,3,15,15,11,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,13,17,15,0,-34,-87,-147,-202,-241,-261,-269,-267,-257,-232,-187,-124,-63,-16,11,19,18,12,7,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,14,19,18,6,-26,-76,-137,-192,-231,-252,-261,-260,-249,-225,-181,-122,-62,-16,11,20,18,13,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,14,18,17,2,-31,-82,-141,-194,-230,-249,-256,-256,-247,-226,-188,-134,-77,-28,2,16,18,14,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,8,13,16,12,-7,-44,-97,-154,-202,-233,-249,-256,-255,-249,-232,-201,-155,-100,-49,-12,9,15,14,9,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,13,13,5,-18,-60,-115,-170,-212,-238,-251,-256,-256,-252,-239,-215,-177,-126,-72,-28,0,12,13,10,6,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,9,12,11,-1,-29,-75,-131,-183,-221,-243,-253,-257,-257,-254,-245,-227,-195,-149,-95,-45,-10,8,13,11,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,9,12,9,-6,-38,-87,-143,-193,-227,-246,-255,-258,-258,-256,-250,-236,-209,-167,-114,-61,-20,4,12,12,8,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,6,10,12,8,-10,-45,-96,-152,-200,-231,-248,-256,-258,-259,-257,-253,-242,-220,-182,-130,-75,-29,0,11,13,9,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,7,10,12,7,-12,-49,-102,-157,-203,-233,-249,-256,-259,-259,-258,-255,-246,-227,-193,-143,-87,-38,-5,10,13,10,6,3,1,1,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,11,12,7,-13,-52,-105,-160,-205,-235,-250,-256,-258,-259,-258,-255,-248,-231,-200,-154,-97,-46,-9,9,13,11,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,11,13,7,-14,-52,-105,-161,-206,-235,-250,-256,-259,-259,-258,-256,-250,-235,-206,-161,-106,-52,-13,7,13,11,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,11,13,7,-12,-50,-103,-159,-205,-234,-250,-256,-259,-259,-259,-257,-251,-237,-210,-167,-112,-58,-16,6,13,12,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,1,2,3,7,11,13,8,-10,-47,-99,-156,-202,-233,-249,-256,-259,-259,-259,-257,-251,-239,-213,-171,-116,-61,-19,5,13,12,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,1,1,3,6,10,13,9,-7,-42,-93,-150,-199,-231,-248,-256,-258,-259,-259,-257,-252,-239,-214,-173,-118,-63,-20,4,13,12,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,13,11,-4,-36,-86,-143,-193,-227,-246,-255,-258,-259,-259,-257,-252,-239,-214,-172,-118,-63,-20,4,12,11,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,9,13,12,0,-29,-76,-132,-184,-221,-243,-253,-258,-259,-259,-257,-251,-238,-212,-169,-115,-60,-19,4,12,11,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,8,12,12,3,-22,-65,-119,-173,-213,-238,-251,-257,-258,-258,-256,-250,-236,-208,-164,-110,-56,-17,5,11,10,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,11,12,6,-15,-53,-104,-158,-203,-232,-248,-255,-258,-258,-255,-248,-232,-202,-157,-102,-51,-14,5,11,10,6,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,6,10,12,8,-8,-40,-87,-141,-188,-222,-243,-253,-257,-257,-254,-246,-227,-194,-147,-92,-43,-10,6,10,9,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,9,11,10,-2,-28,-69,-120,-170,-209,-234,-248,-254,-255,-251,-240,-218,-182,-133,-79,-35,-6,7,10,8,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,10,3,-16,-51,-98,-148,-190,-221,-239,-248,-249,-245,-231,-206,-166,-116,-65,-26,-2,8,9,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,6,9,10,6,-7,-34,-74,-121,-166,-201,-224,-236,-239,-233,-216,-187,-145,-96,-50,-17,1,8,8,5,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,9,8,0,-19,-51,-91,-134,-171,-198,-214,-218,-211,-192,-160,-118,-73,-35,-9,4,8,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,5,8,8,5,-7,-29,-61,-98,-134,-162,-180,-185,-177,-157,-125,-87,-50,-20,-2,5,7,5,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,6,7,7,1,-13,-35,-63,-92,-118,-135,-140,-133,-114,-87,-56,-29,-9,2,6,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,4,6,7,5,-2,-15,-33,-54,-74,-87,-92,-87,-72,-51,-30,-12,-1,4,5,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,4,6,6,3,-3,-13,-25,-38,-47,-50,-47,-37,-24,-12,-2,3,5,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,5,5,3,-2,-7,-14,-19,-21,-19,-14,-8,-2,2,4,4,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,2,3,4,4,3,1,-2,-4,-5,-4,-2,0,2,3,3,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,3,3,2,1,1,1,2,3,3,3,2,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,2,3,2,2,2,2,2,2,2,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,2,2,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"repeat":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,2,2,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,7,9,10,10,9,8,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,3,6,10,15,19,23,26,26,24,21,17,12,8,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,4,8,14,20,27,33,39,43,44,41,36,30,23,17,11,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,9,14,19,25,31,36,42,46,47,44,39,34,28,23,18,12,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,14,18,20,21,23,26,29,31,31,30,28,25,24,23,22,18,12,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,12,18,19,16,-64,-217,-266,-268,-249,-246,-265,-268,-229,-99,17,22,23,18,10,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,9,18,23,20,-65,-381,-403,-405,-405,-405,-404,-405,-405,-405,-396,-171,20,27,25,16,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,13,24,28,21,-184,-326,-329,-356,-379,-396,-401,-387,-367,-338,-326,-311,4,30,32,23,10,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,17,30,34,25,-265,-392,-375,-350,-327,-326,-326,-326,-332,-362,-383,-399,-78,34,39,30,14,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,20,36,41,30,-252,-405,-405,-405,-401,-388,-377,-393,-404,-405,-405,-405,-123,36,45,35,18,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,8,22,40,46,34,-183,-344,-371,-389,-402,-405,-405,-405,-401,-387,-366,-337,-125,38,48,39,20,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,22,40,47,36,-188,-362,-333,-326,-327,-353,-371,-351,-327,-326,-333,-362,-176,37,48,40,21,7,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,20,37,45,39,-163,-405,-404,-394,-377,-354,-328,-349,-375,-393,-404,-405,-209,38,46,37,20,7,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,16,32,45,45,-84,-382,-398,-405,-405,-405,-404,-405,-405,-405,-401,-387,-184,45,47,35,17,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,12,28,45,57,33,-310,-326,-340,-368,-387,-400,-394,-376,-350,-326,-326,-99,61,53,34,15,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,8,24,48,72,85,-96,-337,-321,-286,-274,-274,-274,-275,-302,-334,-285,60,85,64,36,14,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,21,50,84,104,95,12,-324,-349,-335,-314,-322,-343,-349,-229,70,104,102,75,39,14,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,20,49,85,105,100,-106,-314,-336,-349,-349,-349,-348,-332,-306,-21,107,104,78,44,17,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,22,48,75,89,61,-257,-247,-247,-259,-294,-291,-256,-247,-248,-237,71,87,72,47,22,7,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,8,24,46,63,64,-109,-349,-343,-323,-298,-263,-259,-295,-322,-343,-349,-133,61,62,49,29,12,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,12,29,47,54,44,-209,-327,-345,-349,-349,-349,-349,-349,-349,-348,-332,-273,34,52,52,37,18,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,15,34,50,48,28,-242,-247,-249,-280,-311,-333,-340,-319,-291,-255,-247,-248,-64,44,54,45,24,8,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,18,38,53,47,-33,-348,-332,-309,-279,-249,-247,-247,-247,-260,-296,-323,-343,-211,39,55,51,31,12,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,21,42,55,46,-77,-339,-349,-349,-349,-345,-326,-314,-335,-349,-349,-349,-348,-296,34,54,55,37,16,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,7,23,45,57,46,-82,-247,-265,-299,-324,-344,-349,-349,-349,-340,-319,-290,-255,-247,-6,52,58,42,20,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,8,24,47,58,46,-137,-320,-293,-258,-247,-248,-276,-298,-270,-247,-247,-260,-296,-323,-90,49,59,46,23,7,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,8,25,48,59,47,-143,-349,-349,-348,-335,-313,-283,-253,-281,-312,-335,-349,-349,-349,-147,47,60,49,26,9,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,8,25,48,60,48,-92,-286,-314,-336,-349,-349,-349,-349,-349,-349,-349,-340,-318,-290,-135,44,60,51,28,10,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,7,23,47,60,49,-91,-273,-247,-247,-261,-295,-322,-340,-328,-303,-269,-247,-247,-261,-181,43,59,52,29,10,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,21,45,59,51,-65,-349,-343,-323,-297,-262,-247,-247,-247,-250,-282,-313,-336,-349,-226,41,58,52,30,10,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,19,41,58,53,-3,-328,-346,-349,-349,-349,-337,-317,-326,-345,-349,-349,-349,-340,-202,41,57,51,29,10,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,16,37,56,55,35,-224,-250,-282,-311,-334,-348,-349,-349,-346,-328,-303,-269,-247,-142,41,56,49,27,10,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,12,32,52,56,39,-222,-309,-278,-248,-247,-257,-291,-285,-251,-247,-250,-283,-313,-162,41,55,46,25,8,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,9,26,47,56,43,-130,-349,-349,-344,-325,-300,-266,-266,-301,-327,-345,-349,-349,-116,42,53,42,22,7,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,20,40,53,47,-1,-296,-325,-344,-349,-349,-349,-349,-349,-349,-346,-328,-302,-29,43,50,37,18,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,14,32,49,49,34,-176,-247,-248,-277,-308,-332,-337,-314,-284,-251,-247,-231,24,44,46,31,14,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,9,24,41,49,39,-71,-334,-312,-282,-250,-247,-247,-247,-266,-301,-327,-209,30,43,40,25,10,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,16,32,44,42,28,-246,-349,-349,-346,-328,-318,-339,-349,-349,-349,-62,33,41,33,18,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,10,23,37,42,34,-17,-279,-322,-343,-349,-349,-349,-337,-314,-200,23,35,36,26,12,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,14,27,37,36,27,-65,-241,-247,-273,-294,-263,-247,-227,-18,27,33,29,18,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,17,28,34,31,22,-78,-281,-286,-258,-288,-277,-55,21,29,29,21,11,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,9,18,26,29,27,20,0,-114,-166,-117,0,19,24,26,21,13,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,16,22,25,24,20,17,16,17,19,22,22,19,13,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,13,17,20,20,20,19,19,19,18,15,11,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,12,14,15,15,14,13,11,8,4,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,6,7,7,7,6,4,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,2,2,2,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"repeat15":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,4,5,5,4,4,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,8,10,12,13,13,12,10,8,6,4,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,8,11,15,19,22,24,25,23,21,17,13,9,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,9,13,17,22,27,31,34,35,33,29,25,20,16,11,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,9,13,15,16,19,23,27,30,30,29,25,21,18,18,16,12,8,4,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,12,13,6,-11,-20,-18,-15,-12,-12,-13,-16,-18,-14,8,16,16,12,7,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,12,14,5,-31,-104,-196,-243,-256,-254,-253,-256,-247,-208,-130,-33,6,17,16,11,6,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,5,10,16,14,-12,-104,-264,-317,-340,-348,-350,-351,-349,-343,-324,-280,-189,-23,15,21,16,9,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,7,14,20,17,-22,-177,-300,-345,-360,-367,-371,-372,-369,-362,-353,-331,-270,-43,10,24,21,12,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,17,25,21,-19,-228,-328,-362,-366,-364,-362,-362,-362,-364,-366,-358,-297,-106,-3,27,25,16,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,20,29,26,-14,-232,-335,-373,-380,-380,-377,-376,-378,-381,-381,-370,-311,-140,-6,30,30,19,9,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,11,22,32,30,-10,-206,-319,-363,-375,-380,-382,-382,-382,-380,-374,-360,-307,-156,-5,32,32,21,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,22,33,31,-8,-190,-312,-355,-363,-365,-367,-368,-367,-364,-362,-354,-310,-182,-5,33,33,21,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,20,32,32,-5,-166,-314,-367,-376,-373,-369,-366,-368,-372,-375,-369,-323,-199,-4,33,32,21,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,8,18,30,34,5,-108,-295,-360,-376,-379,-381,-381,-381,-381,-378,-364,-311,-177,3,36,32,20,9,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,15,29,40,34,-16,-257,-324,-348,-358,-364,-367,-365,-360,-351,-332,-274,-116,19,44,34,19,8,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,13,28,46,56,36,-140,-271,-316,-323,-321,-319,-319,-321,-320,-300,-253,11,56,56,38,20,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,12,27,49,70,73,42,-43,-297,-319,-321,-319,-320,-322,-311,-268,14,61,78,66,42,21,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,11,27,50,72,77,48,-146,-270,-308,-318,-320,-320,-317,-303,-256,-67,57,79,68,45,24,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,12,27,47,64,59,11,-213,-273,-290,-296,-299,-298,-294,-288,-267,-203,21,60,62,46,27,12,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,13,27,44,51,21,-122,-255,-303,-308,-304,-299,-298,-302,-308,-303,-261,-149,18,49,45,30,16,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,15,29,42,40,0,-183,-275,-310,-318,-319,-320,-321,-320,-319,-312,-286,-217,-15,34,43,35,21,9,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,18,32,41,31,-19,-221,-275,-292,-300,-306,-312,-313,-308,-301,-293,-279,-228,-94,9,40,38,25,12,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,20,34,39,17,-67,-245,-299,-304,-300,-295,-293,-292,-293,-296,-301,-301,-273,-181,-3,38,42,30,16,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,10,23,37,39,7,-96,-249,-306,-317,-319,-318,-314,-312,-315,-319,-319,-315,-295,-234,-12,35,44,34,19,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,11,24,39,40,4,-108,-238,-288,-303,-311,-317,-319,-319,-319,-316,-309,-299,-283,-233,-48,24,44,38,22,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,12,26,40,41,2,-131,-250,-291,-295,-294,-294,-298,-299,-297,-293,-293,-295,-290,-244,-102,9,43,40,25,11,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,12,26,41,42,3,-137,-261,-307,-316,-314,-307,-301,-298,-301,-307,-314,-317,-308,-262,-139,3,43,42,27,13,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,12,26,41,43,4,-117,-247,-298,-313,-318,-319,-320,-321,-320,-320,-319,-315,-300,-257,-150,1,42,43,29,14,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,11,25,40,43,7,-103,-236,-283,-292,-297,-303,-309,-313,-310,-304,-298,-292,-285,-255,-168,-1,42,44,30,15,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,10,24,39,43,13,-87,-249,-303,-309,-303,-298,-293,-292,-292,-294,-300,-306,-306,-277,-190,-2,41,43,30,15,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,22,37,45,26,-44,-252,-305,-317,-318,-318,-316,-313,-314,-318,-319,-318,-311,-276,-183,-2,40,42,29,14,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,8,19,35,45,36,-12,-218,-276,-297,-306,-314,-318,-319,-319,-318,-312,-303,-290,-252,-156,-2,39,41,28,14,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,16,31,43,39,-5,-183,-267,-292,-294,-293,-296,-299,-298,-294,-293,-293,-289,-253,-145,-2,38,39,26,12,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,13,27,40,39,1,-131,-262,-307,-315,-311,-305,-300,-300,-304,-311,-316,-307,-258,-119,0,37,36,23,11,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,10,22,36,40,21,-48,-240,-294,-314,-318,-319,-320,-320,-320,-319,-316,-299,-244,-68,13,37,33,20,9,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,17,30,39,31,-13,-170,-255,-287,-299,-305,-311,-312,-307,-300,-291,-272,-215,-23,25,36,29,17,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,13,24,35,34,2,-99,-238,-288,-297,-294,-293,-292,-293,-296,-294,-266,-171,-13,28,33,24,13,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,18,29,34,23,-23,-217,-282,-309,-315,-314,-313,-316,-315,-302,-250,-98,-1,28,29,19,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,5,13,23,31,29,6,-64,-222,-279,-307,-315,-317,-314,-302,-267,-199,-26,17,28,24,14,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,16,25,29,20,-16,-103,-197,-257,-279,-283,-276,-253,-189,-65,1,23,25,18,10,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,18,24,25,12,-28,-107,-199,-224,-232,-224,-196,-94,-18,15,22,19,13,6,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,6,11,17,22,21,9,-19,-48,-109,-130,-110,-49,-16,10,19,18,14,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,11,16,19,18,12,1,-19,-25,-19,0,11,16,16,13,8,4,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,9,13,15,16,14,10,9,10,13,14,14,11,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,11,12,12,12,12,11,10,8,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,6,7,8,8,7,7,5,4,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,2,3,3,3,3,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"repeat60":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,2,2,2,2,2,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,3,3,4,4,4,4,4,3,2,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,3,4,5,6,7,8,8,7,7,6,5,4,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,5,6,7,9,10,11,11,10,9,8,7,5,4,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,4,5,5,6,7,8,9,9,9,8,7,6,6,5,5,4,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,3,4,3,0,-2,-5,-6,-6,-5,-5,-5,-5,-4,-2,1,4,5,5,4,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,2,-4,-13,-23,-32,-39,-41,-42,-42,-41,-39,-33,-25,-14,-4,2,5,5,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,2,-4,-18,-38,-61,-82,-96,-104,-107,-107,-105,-98,-86,-67,-44,-22,-5,3,5,5,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,4,4,0,-13,-38,-73,-112,-146,-170,-184,-190,-190,-186,-175,-155,-124,-86,-48,-18,-1,5,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,5,4,-3,-23,-60,-111,-165,-210,-241,-258,-265,-266,-261,-248,-223,-184,-133,-79,-35,-8,4,7,6,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,6,5,-5,-32,-79,-142,-207,-259,-293,-311,-318,-319,-315,-302,-277,-234,-174,-108,-52,-15,3,8,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,5,8,6,-6,-37,-91,-162,-234,-289,-323,-341,-348,-349,-346,-335,-311,-268,-205,-131,-66,-21,2,9,8,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,6,9,7,-5,-38,-95,-171,-246,-303,-337,-355,-362,-363,-360,-351,-329,-287,-224,-147,-76,-25,1,9,9,6,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,9,-3,-35,-94,-171,-247,-305,-341,-359,-367,-368,-366,-357,-337,-297,-234,-156,-82,-28,1,10,10,7,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,10,0,-31,-87,-163,-240,-301,-339,-358,-366,-368,-366,-358,-338,-299,-237,-159,-83,-28,1,11,10,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,11,3,-23,-75,-148,-225,-289,-331,-353,-362,-365,-363,-355,-335,-295,-233,-154,-79,-25,3,12,11,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,6,10,13,8,-13,-57,-125,-202,-269,-316,-342,-354,-358,-356,-347,-326,-284,-219,-141,-68,-17,7,14,12,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,15,14,0,-35,-95,-169,-240,-293,-326,-341,-346,-344,-334,-311,-266,-196,-117,-49,-5,14,17,13,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,11,16,19,13,-12,-61,-129,-203,-266,-305,-325,-332,-330,-319,-293,-243,-166,-88,-27,8,21,20,14,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,6,11,18,24,23,6,-33,-96,-171,-241,-287,-310,-318,-317,-306,-278,-223,-140,-65,-11,18,27,23,16,9,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,11,18,25,26,13,-23,-83,-159,-228,-276,-300,-309,-308,-296,-268,-216,-139,-65,-11,18,27,24,17,10,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,11,18,24,24,8,-30,-92,-165,-230,-273,-296,-304,-303,-293,-269,-223,-156,-86,-28,8,23,23,18,11,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,11,17,21,17,-4,-48,-112,-183,-240,-277,-296,-303,-303,-295,-276,-240,-183,-117,-54,-9,14,21,18,12,7,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,11,16,18,9,-18,-69,-135,-201,-252,-283,-298,-304,-304,-299,-285,-256,-210,-148,-83,-30,3,17,18,13,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,11,16,15,2,-31,-87,-155,-217,-262,-288,-301,-305,-305,-302,-292,-270,-232,-176,-111,-51,-9,12,17,14,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,12,16,13,-4,-42,-101,-170,-229,-270,-292,-302,-306,-306,-304,-296,-280,-249,-199,-134,-70,-20,7,17,16,11,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,13,16,11,-9,-51,-112,-180,-237,-275,-295,-303,-306,-307,-305,-300,-287,-261,-216,-154,-87,-31,2,16,17,12,7,3,1,1,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,13,16,10,-12,-56,-119,-186,-241,-277,-296,-304,-307,-307,-306,-302,-292,-269,-229,-170,-101,-42,-3,14,17,13,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,1,2,4,9,14,16,10,-13,-59,-123,-190,-244,-278,-296,-304,-306,-307,-306,-303,-294,-275,-238,-182,-114,-52,-8,13,17,14,9,4,2,1,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,14,17,10,-13,-60,-124,-191,-245,-279,-297,-304,-306,-307,-306,-304,-296,-279,-245,-191,-124,-60,-13,11,17,15,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,14,17,11,-12,-58,-121,-189,-243,-278,-296,-304,-307,-307,-307,-304,-298,-282,-250,-198,-132,-66,-17,10,17,15,10,5,2,1,0,0,0,0,0,0,0,0,0,0,0,1,2,4,9,14,17,12,-9,-53,-116,-184,-240,-277,-295,-304,-306,-307,-307,-305,-298,-283,-253,-203,-137,-70,-19,9,17,15,10,5,2,1,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,13,17,14,-6,-47,-109,-178,-236,-274,-294,-303,-306,-307,-307,-305,-299,-284,-254,-205,-139,-72,-20,8,17,15,10,5,2,1,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,13,17,15,-2,-40,-99,-169,-229,-270,-292,-302,-306,-307,-307,-305,-299,-284,-254,-204,-139,-72,-21,8,17,15,10,5,2,1,0,0,0,0,0,0,0,0,0,0,0,1,1,3,7,12,17,16,3,-31,-88,-156,-219,-263,-289,-301,-306,-307,-307,-305,-298,-282,-251,-201,-135,-69,-20,8,16,14,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,11,16,17,6,-23,-75,-141,-205,-254,-283,-298,-304,-306,-306,-304,-297,-280,-247,-195,-129,-65,-17,8,15,13,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,14,16,9,-15,-60,-123,-188,-241,-276,-294,-303,-306,-306,-303,-295,-276,-241,-186,-120,-58,-14,9,15,12,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,13,16,12,-7,-45,-102,-167,-224,-264,-288,-300,-304,-305,-301,-292,-270,-231,-174,-107,-49,-9,10,14,11,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,7,11,15,13,1,-30,-80,-142,-202,-248,-278,-294,-301,-302,-298,-285,-260,-217,-157,-93,-38,-4,11,13,10,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,9,13,14,6,-17,-59,-115,-175,-227,-263,-284,-294,-296,-291,-275,-245,-197,-137,-76,-28,0,11,12,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,11,13,9,-6,-38,-86,-143,-197,-239,-266,-280,-284,-277,-257,-222,-172,-113,-58,-18,4,11,10,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,9,12,11,2,-20,-58,-107,-159,-204,-236,-255,-260,-251,-229,-190,-140,-86,-39,-9,6,10,9,6,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,11,7,-6,-33,-71,-116,-159,-193,-214,-220,-211,-187,-149,-103,-58,-22,-1,8,9,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,7,10,9,2,-14,-40,-74,-109,-140,-161,-167,-159,-136,-103,-66,-32,-9,4,8,7,5,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,8,9,7,-1,-16,-38,-63,-87,-104,-109,-103,-85,-60,-35,-13,0,6,7,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,7,7,5,-2,-14,-29,-44,-55,-59,-54,-43,-28,-13,-2,4,6,6,4,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,6,6,4,-1,-8,-15,-22,-24,-22,-16,-8,-1,3,5,5,4,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,5,5,4,2,-2,-4,-5,-4,-2,1,3,5,4,4,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,4,4,4,3,2,2,2,3,3,4,4,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,3,3,3,3,3,3,3,3,2,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,2,2,2,2,2,2,2,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"x0_mm":-175.0,"y0_mm":-279.0,"nx":44,"ny":71,"shear":0.08,"first":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,3,3,3,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,8,10,11,12,12,10,8,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,9,13,18,22,25,26,26,23,19,14,10,6,3,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,7,12,17,21,27,31,35,37,36,32,27,22,16,12,7,4,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,12,17,20,22,26,29,32,33,32,29,25,22,18,15,12,7,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,12,17,18,17,16,11,-9,-16,-18,-17,-15,-2,14,14,14,14,11,7,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,11,18,19,16,-44,-248,-339,-343,-327,-308,-318,-336,-347,-308,-137,12,15,15,10,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,8,16,23,21,5,-254,-317,-335,-347,-348,-348,-348,-347,-339,-323,-300,-47,17,19,14,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,11,22,28,23,-87,-290,-268,-267,-275,-304,-322,-308,-280,-267,-267,-287,-130,19,24,19,10,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,15,28,33,25,-163,-348,-343,-327,-305,-276,-267,-279,-307,-327,-342,-348,-153,23,29,23,12,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,18,32,36,26,-183,-336,-347,-348,-348,-347,-341,-347,-348,-348,-345,-332,-118,27,33,27,13,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,20,34,37,26,-177,-267,-275,-304,-326,-342,-347,-337,-319,-296,-270,-267,-78,30,36,28,14,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,8,20,33,36,26,-255,-326,-305,-276,-267,-267,-273,-267,-268,-292,-317,-335,-70,31,36,27,13,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,18,31,36,29,-277,-348,-348,-347,-336,-318,-311,-330,-344,-348,-348,-348,-27,33,34,25,11,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,16,31,40,39,-209,-305,-327,-342,-348,-348,-348,-348,-344,-329,-310,-264,30,37,33,20,9,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,15,32,49,58,-144,-275,-267,-268,-289,-316,-316,-291,-268,-267,-277,-148,52,45,32,17,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,15,36,61,76,49,-183,-284,-270,-239,-211,-214,-246,-275,-274,-151,59,71,54,32,14,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,17,40,68,85,80,-2,-280,-299,-299,-293,-296,-299,-299,-228,59,83,81,59,32,12,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,21,43,66,80,69,-159,-228,-259,-282,-297,-291,-271,-246,-214,-39,81,78,58,31,12,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,11,26,44,56,61,-102,-260,-229,-204,-203,-207,-203,-203,-218,-250,-222,63,64,51,30,12,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,16,31,43,45,22,-276,-299,-299,-293,-273,-252,-268,-288,-298,-299,-299,-25,47,45,31,15,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,8,22,37,42,35,-72,-229,-259,-282,-297,-299,-299,-299,-297,-283,-261,-232,-84,35,41,34,18,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,12,28,42,42,28,-202,-229,-203,-203,-211,-244,-263,-242,-210,-203,-205,-234,-174,28,40,37,22,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,16,33,44,40,-13,-298,-299,-292,-273,-247,-213,-203,-224,-255,-278,-295,-299,-249,27,41,40,25,10,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,20,38,46,37,-75,-260,-283,-297,-299,-299,-298,-293,-299,-299,-299,-292,-273,-235,26,41,42,27,11,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,9,24,41,46,34,-131,-203,-203,-212,-245,-271,-291,-296,-279,-257,-227,-203,-203,-216,21,42,43,29,12,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,11,27,43,46,31,-232,-292,-272,-246,-213,-203,-203,-205,-203,-208,-239,-266,-287,-298,14,42,44,30,13,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,12,29,45,44,28,-262,-298,-299,-299,-298,-284,-261,-259,-281,-297,-299,-299,-298,-284,21,43,45,30,13,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,13,31,46,43,18,-203,-212,-245,-271,-292,-299,-299,-299,-299,-289,-270,-244,-212,-195,27,44,45,29,12,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,14,32,46,42,-6,-272,-245,-212,-203,-203,-227,-258,-252,-221,-203,-203,-221,-253,-238,29,45,45,28,11,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,14,32,45,41,-16,-299,-299,-298,-283,-261,-231,-204,-212,-244,-270,-290,-299,-299,-216,32,46,43,26,10,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,14,31,44,40,-3,-246,-272,-292,-299,-299,-299,-294,-298,-299,-299,-297,-281,-259,-122,34,47,41,23,8,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,13,29,43,40,8,-212,-203,-203,-228,-259,-282,-297,-286,-266,-239,-208,-203,-207,-70,37,46,37,20,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,11,27,41,39,24,-285,-283,-260,-230,-204,-203,-204,-203,-203,-227,-257,-280,-294,-7,40,45,33,16,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,9,24,38,39,26,-236,-299,-299,-299,-293,-273,-255,-274,-293,-299,-299,-299,-226,28,42,42,27,12,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,20,34,38,27,-121,-229,-259,-282,-297,-299,-299,-299,-295,-278,-254,-224,-77,32,42,37,21,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,16,30,36,29,-83,-229,-204,-203,-211,-243,-259,-233,-205,-203,-210,-229,4,35,40,31,16,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,12,25,33,30,-1,-288,-293,-273,-247,-214,-205,-233,-261,-283,-297,-148,26,37,35,23,10,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,8,19,29,30,21,-166,-297,-299,-299,-298,-295,-299,-299,-298,-254,5,30,35,29,16,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,13,23,28,24,-10,-199,-244,-271,-291,-293,-274,-250,-213,-39,24,32,30,21,10,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,8,17,24,24,18,-73,-210,-203,-203,-203,-203,-210,-77,19,27,29,23,13,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,11,18,22,20,14,-75,-238,-262,-264,-215,-54,17,23,26,22,15,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,11,17,19,17,14,10,-20,-10,12,16,20,22,20,14,8,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,6,11,15,16,16,15,14,15,16,18,19,17,12,7,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,8,11,13,14,14,15,15,14,12,9,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,7,9,9,9,9,8,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,3,4,4,3,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"first15":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,2,2,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,5,5,6,5,5,4,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,7,9,11,13,13,13,12,10,7,5,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,13,16,19,22,23,22,20,17,14,10,7,4,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,8,11,14,17,21,23,25,26,25,23,20,17,14,11,8,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,8,11,13,12,12,12,10,9,9,8,8,9,10,9,11,10,7,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,8,11,13,7,-10,-27,-33,-49,-55,-57,-56,-54,-43,-31,-26,0,10,10,7,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,11,14,10,-14,-88,-203,-263,-274,-272,-268,-270,-273,-270,-236,-144,-35,3,11,10,6,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,9,15,17,4,-43,-204,-268,-302,-314,-317,-317,-316,-315,-308,-283,-215,-83,-10,12,12,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,12,19,17,-12,-106,-236,-286,-300,-305,-309,-311,-310,-307,-303,-290,-243,-124,-20,13,16,10,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,15,23,20,-17,-154,-268,-309,-315,-311,-307,-306,-308,-312,-315,-309,-264,-143,-21,16,19,12,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,18,26,22,-16,-177,-276,-314,-323,-324,-324,-324,-324,-324,-322,-311,-261,-131,-16,20,22,14,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,10,19,27,23,-16,-188,-269,-300,-310,-316,-321,-322,-319,-315,-309,-296,-245,-109,-10,23,23,15,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,19,27,24,-16,-215,-285,-305,-306,-305,-304,-305,-305,-306,-308,-301,-250,-95,-4,24,23,14,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,18,27,25,-13,-223,-293,-318,-322,-319,-316,-315,-318,-321,-320,-308,-253,-64,8,25,22,13,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,18,29,30,-3,-191,-271,-305,-317,-321,-322,-322,-320,-317,-308,-283,-225,-17,23,28,20,11,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,18,32,39,15,-134,-228,-274,-289,-294,-299,-299,-295,-288,-272,-229,-150,7,35,30,19,9,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,20,36,51,46,-1,-182,-251,-271,-270,-264,-265,-271,-267,-240,-169,8,45,46,33,18,8,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,22,40,57,60,30,-56,-245,-269,-275,-275,-274,-272,-261,-227,2,46,61,52,34,17,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,12,25,41,55,52,17,-162,-229,-253,-264,-268,-267,-260,-246,-203,-82,33,59,51,33,17,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,14,27,40,43,16,-122,-205,-239,-245,-245,-246,-246,-246,-246,-230,-175,11,45,45,31,17,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,18,29,36,25,-24,-193,-247,-265,-267,-263,-260,-262,-266,-267,-255,-201,-56,18,36,30,18,8,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,11,22,31,30,0,-93,-202,-246,-263,-269,-270,-270,-270,-268,-263,-249,-206,-99,-2,30,30,20,9,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,15,26,33,25,-18,-163,-224,-242,-245,-248,-252,-254,-253,-249,-246,-242,-219,-144,-14,27,31,22,11,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,18,29,33,14,-53,-205,-255,-265,-261,-254,-249,-248,-251,-257,-262,-264,-247,-187,-16,27,32,24,13,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,10,21,32,32,1,-92,-208,-255,-268,-270,-271,-271,-271,-270,-270,-269,-265,-248,-196,-18,27,34,26,14,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,12,24,34,31,-9,-128,-210,-239,-248,-254,-261,-266,-267,-263,-257,-252,-246,-236,-194,-21,26,35,27,15,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,14,26,36,31,-13,-178,-241,-256,-253,-249,-246,-245,-246,-246,-249,-254,-258,-255,-213,-27,26,35,28,15,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,15,28,36,29,-16,-200,-253,-267,-270,-269,-265,-261,-261,-265,-269,-269,-268,-259,-214,-22,27,36,28,16,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,16,28,36,26,-25,-192,-238,-252,-261,-267,-270,-270,-270,-269,-266,-260,-253,-237,-188,-16,29,36,28,15,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,16,29,35,20,-44,-198,-243,-247,-246,-247,-250,-253,-253,-250,-247,-247,-247,-235,-182,-14,30,36,27,14,6,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,16,29,34,17,-52,-208,-259,-268,-265,-258,-252,-248,-250,-255,-261,-266,-263,-240,-169,-12,31,35,25,13,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,16,28,34,19,-43,-200,-252,-266,-270,-271,-271,-271,-271,-270,-270,-267,-256,-219,-126,-8,32,34,23,12,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,15,27,33,22,-33,-189,-235,-245,-251,-257,-263,-267,-265,-259,-254,-247,-236,-195,-85,3,32,32,21,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,14,25,32,25,-20,-205,-249,-255,-251,-247,-245,-245,-246,-247,-252,-255,-248,-201,-49,16,33,29,18,8,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,12,23,31,25,-18,-184,-247,-266,-270,-268,-263,-261,-263,-268,-269,-264,-242,-177,-18,25,33,26,14,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,20,28,24,-15,-130,-216,-250,-263,-269,-270,-270,-270,-268,-261,-246,-203,-102,-5,28,31,22,11,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,17,25,24,-5,-90,-196,-235,-244,-248,-251,-253,-251,-247,-243,-227,-175,-43,13,30,27,17,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,13,22,24,9,-46,-201,-248,-258,-254,-249,-248,-252,-256,-253,-223,-133,-18,22,28,22,13,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,18,23,16,-23,-153,-230,-260,-269,-271,-271,-268,-262,-242,-193,-45,9,26,25,17,9,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,14,20,19,1,-58,-171,-225,-251,-262,-262,-252,-227,-174,-84,-9,19,24,20,12,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,5,10,16,19,12,-20,-93,-164,-210,-225,-225,-207,-162,-96,-25,11,22,20,14,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,11,16,16,4,-31,-93,-159,-179,-178,-149,-84,-29,6,18,19,15,9,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,11,14,13,3,-18,-35,-53,-49,-32,-13,6,15,17,14,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,12,12,7,4,-2,0,5,10,14,14,12,8,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,6,8,10,10,10,10,10,11,12,11,9,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,4,6,7,8,8,9,8,8,7,5,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,4,5,5,4,4,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,2,2,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"first60":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,2,2,2,2,2,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,3,3,4,4,4,4,4,3,3,2,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,4,5,6,7,7,7,6,5,4,3,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,5,5,6,7,8,8,8,7,6,5,4,4,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,2,3,4,4,3,3,3,3,3,3,3,2,2,2,2,3,3,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,3,0,-4,-8,-12,-14,-15,-16,-16,-15,-14,-11,-7,-3,1,2,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,2,-2,-11,-23,-35,-44,-51,-54,-56,-55,-53,-48,-40,-28,-16,-6,0,2,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,3,-1,-12,-31,-54,-78,-96,-108,-115,-117,-116,-112,-102,-86,-63,-39,-18,-5,1,3,2,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,4,5,2,-7,-27,-58,-96,-131,-158,-175,-184,-187,-185,-179,-165,-140,-106,-68,-35,-12,-1,3,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,5,0,-15,-44,-87,-137,-181,-214,-233,-242,-245,-244,-236,-219,-189,-146,-96,-51,-20,-3,3,4,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,6,5,-2,-22,-60,-113,-170,-219,-252,-271,-280,-283,-281,-273,-255,-222,-174,-116,-63,-25,-4,3,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,7,6,-3,-28,-72,-132,-193,-243,-275,-292,-300,-302,-300,-292,-274,-240,-189,-128,-70,-28,-5,4,5,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,5,8,7,-4,-32,-80,-144,-207,-256,-286,-301,-308,-309,-307,-300,-282,-247,-194,-130,-70,-27,-3,5,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,6,8,7,-4,-33,-85,-151,-214,-262,-290,-305,-310,-311,-309,-301,-282,-246,-192,-126,-66,-24,-1,6,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,6,9,8,-3,-33,-85,-151,-215,-262,-291,-304,-309,-310,-307,-298,-277,-239,-183,-117,-59,-19,1,8,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,6,10,9,-1,-29,-79,-145,-209,-257,-286,-300,-306,-306,-302,-291,-268,-226,-168,-103,-48,-12,5,9,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,12,4,-21,-68,-131,-195,-245,-277,-293,-299,-299,-293,-279,-251,-205,-145,-82,-33,-4,8,10,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,12,15,10,-10,-51,-110,-175,-228,-263,-281,-288,-288,-280,-262,-228,-176,-115,-57,-16,6,12,11,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,13,18,16,1,-35,-90,-154,-210,-248,-268,-276,-275,-266,-244,-204,-146,-84,-33,0,14,15,12,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,14,19,19,5,-28,-80,-143,-199,-238,-258,-266,-265,-254,-229,-185,-124,-63,-16,10,19,17,12,7,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,10,15,19,17,1,-34,-86,-146,-198,-234,-253,-259,-258,-247,-222,-178,-118,-58,-13,12,20,18,12,7,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,6,10,15,17,10,-12,-52,-105,-161,-207,-236,-251,-257,-255,-245,-223,-183,-127,-68,-21,7,17,17,12,7,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,11,14,12,-1,-30,-75,-129,-180,-218,-241,-253,-256,-255,-247,-228,-193,-142,-84,-34,-2,13,15,11,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,8,12,13,7,-13,-50,-100,-153,-198,-229,-247,-255,-257,-256,-249,-234,-204,-158,-101,-49,-11,8,13,11,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,9,13,12,1,-26,-69,-122,-173,-213,-238,-251,-256,-258,-256,-251,-238,-213,-171,-116,-61,-19,5,12,12,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,6,10,13,10,-6,-38,-86,-141,-190,-224,-244,-253,-257,-258,-257,-253,-242,-220,-181,-127,-70,-24,2,12,12,8,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,11,13,8,-12,-49,-101,-156,-202,-232,-248,-256,-258,-259,-258,-254,-245,-225,-188,-135,-76,-28,1,12,12,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,12,13,6,-18,-60,-114,-169,-211,-237,-251,-257,-259,-259,-258,-255,-247,-227,-191,-139,-79,-30,0,12,13,9,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,13,13,3,-23,-68,-125,-179,-218,-241,-253,-257,-259,-259,-258,-255,-247,-228,-193,-140,-81,-30,0,12,13,9,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,9,13,13,2,-27,-75,-134,-186,-224,-244,-254,-258,-259,-259,-258,-255,-247,-228,-192,-139,-80,-30,1,13,13,10,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,13,12,0,-31,-81,-139,-191,-227,-246,-255,-258,-259,-259,-258,-255,-246,-226,-189,-136,-77,-28,2,13,13,9,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,13,12,-2,-34,-84,-143,-194,-229,-247,-255,-258,-259,-259,-257,-254,-244,-222,-184,-130,-72,-25,3,13,13,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,13,11,-3,-35,-86,-145,-196,-230,-248,-255,-258,-259,-259,-257,-252,-241,-217,-177,-122,-66,-21,4,13,13,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,9,13,11,-3,-35,-85,-144,-195,-229,-247,-255,-258,-259,-259,-257,-251,-237,-210,-167,-112,-58,-16,6,13,12,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,9,12,11,-2,-33,-83,-141,-192,-227,-246,-255,-258,-259,-258,-255,-248,-232,-201,-155,-100,-48,-11,8,13,11,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,8,12,10,-1,-31,-78,-136,-188,-224,-245,-254,-257,-258,-257,-254,-244,-224,-190,-141,-86,-38,-6,10,13,10,6,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,11,10,0,-27,-72,-128,-180,-219,-242,-253,-257,-258,-256,-251,-239,-215,-176,-125,-72,-28,-1,11,12,9,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,10,1,-22,-63,-116,-169,-211,-236,-250,-255,-256,-254,-246,-230,-201,-158,-106,-56,-18,4,11,11,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,6,9,9,3,-16,-52,-102,-155,-199,-228,-245,-252,-253,-249,-238,-217,-182,-136,-85,-40,-9,7,11,10,6,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,8,9,5,-10,-41,-86,-137,-183,-216,-236,-245,-246,-239,-224,-198,-159,-111,-64,-26,-2,9,10,8,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,6,8,6,-5,-29,-67,-114,-160,-197,-220,-231,-232,-223,-203,-172,-130,-85,-43,-13,3,9,9,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,5,7,6,0,-17,-48,-88,-131,-168,-193,-206,-207,-195,-172,-138,-98,-58,-25,-4,7,9,7,5,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,6,6,3,-8,-29,-60,-96,-130,-155,-169,-169,-156,-131,-99,-65,-34,-11,3,8,8,6,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,4,6,5,-1,-14,-35,-62,-89,-110,-121,-121,-109,-88,-62,-36,-15,-1,6,7,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,5,3,-4,-16,-33,-51,-66,-74,-73,-64,-49,-32,-15,-3,4,6,6,4,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,4,2,-4,-13,-22,-31,-36,-35,-30,-21,-11,-3,3,5,5,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,3,2,-2,-6,-10,-12,-12,-9,-5,-1,3,4,5,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,3,2,1,0,-1,-1,0,2,3,4,4,3,2,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,3,3,3,2,2,2,3,3,3,3,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,2,2,2,2,2,2,2,2,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"repeat":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,2,3,4,4,4,3,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,12,14,15,15,13,10,8,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,7,12,17,23,28,32,34,33,29,24,18,13,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,5,9,15,21,27,34,40,45,47,46,41,35,28,21,15,10,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,9,16,21,25,29,33,37,41,43,41,38,33,28,23,19,15,10,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,16,21,23,21,20,15,-10,-19,-20,-20,-18,-1,18,18,19,18,14,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,14,23,25,20,-50,-289,-395,-401,-386,-367,-378,-394,-404,-359,-160,15,20,19,13,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,10,21,29,27,7,-306,-376,-394,-404,-405,-405,-405,-405,-397,-382,-359,-56,21,24,18,9,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,14,28,36,29,-102,-349,-326,-326,-334,-363,-381,-367,-339,-326,-326,-347,-154,25,30,24,12,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,19,35,42,32,-190,-405,-401,-386,-365,-335,-326,-338,-366,-386,-400,-405,-177,29,37,30,15,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,8,23,41,46,34,-217,-394,-404,-405,-405,-405,-399,-405,-405,-405,-403,-391,-139,34,43,34,17,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,9,25,43,48,33,-215,-326,-334,-364,-385,-400,-405,-395,-378,-355,-328,-326,-94,39,47,36,18,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,10,25,42,46,33,-297,-385,-364,-335,-326,-326,-331,-326,-327,-352,-376,-393,-81,40,47,35,17,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,9,23,40,46,37,-322,-405,-405,-404,-394,-377,-370,-389,-402,-405,-405,-405,-29,43,44,32,15,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,20,39,51,50,-253,-364,-385,-400,-405,-405,-405,-405,-402,-388,-369,-319,39,48,42,26,11,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,19,41,62,73,-170,-334,-326,-326,-349,-375,-375,-350,-327,-326,-336,-176,66,57,40,21,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,19,46,77,95,64,-203,-324,-311,-278,-248,-252,-285,-315,-311,-166,76,90,69,40,18,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,22,51,86,107,101,2,-327,-349,-349,-343,-346,-349,-349,-265,74,105,103,75,40,15,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,9,26,54,84,100,88,-193,-275,-307,-332,-348,-341,-321,-294,-259,-46,102,99,73,39,15,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,13,32,55,71,77,-118,-308,-276,-248,-247,-252,-247,-247,-264,-298,-261,80,81,65,38,16,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,20,39,55,56,29,-323,-349,-349,-343,-322,-300,-317,-338,-349,-349,-349,-26,59,57,39,19,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,10,27,47,53,44,-87,-275,-308,-332,-348,-349,-349,-349,-348,-332,-309,-279,-101,44,52,42,23,8,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,15,35,53,52,35,-240,-275,-247,-247,-256,-291,-312,-289,-255,-247,-250,-281,-206,36,51,47,28,10,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,20,41,56,50,-13,-348,-349,-343,-322,-294,-258,-247,-270,-303,-327,-345,-349,-291,34,51,50,31,12,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,8,25,47,58,46,-89,-308,-333,-348,-349,-349,-348,-343,-349,-349,-349,-342,-323,-281,32,52,53,34,14,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,11,30,52,58,42,-158,-247,-247,-256,-292,-320,-342,-346,-329,-305,-273,-247,-247,-261,27,52,55,36,15,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,13,34,55,57,39,-271,-342,-321,-294,-258,-247,-247,-250,-247,-253,-287,-315,-337,-349,18,53,56,38,16,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,15,37,57,56,35,-308,-348,-349,-349,-348,-334,-310,-308,-331,-347,-349,-349,-348,-334,26,54,57,38,16,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,17,39,58,54,23,-247,-257,-293,-321,-342,-349,-349,-349,-349,-340,-319,-291,-257,-237,35,55,57,37,15,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,17,40,58,53,-6,-321,-293,-257,-247,-247,-273,-306,-300,-266,-247,-247,-267,-301,-281,37,57,56,35,14,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,18,40,57,52,-17,-349,-349,-348,-333,-309,-277,-248,-257,-292,-319,-340,-349,-349,-252,40,58,54,33,12,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,17,39,55,51,-3,-293,-321,-342,-349,-349,-349,-345,-348,-349,-349,-347,-331,-307,-146,43,59,51,29,10,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,16,37,54,50,11,-257,-247,-247,-274,-307,-331,-347,-336,-315,-286,-252,-247,-251,-83,47,58,47,25,8,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,14,34,51,50,30,-333,-333,-309,-276,-248,-247,-249,-247,-247,-274,-305,-329,-345,-6,50,56,41,20,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,12,30,48,49,32,-277,-349,-349,-349,-343,-323,-304,-323,-343,-349,-349,-349,-264,35,53,52,34,15,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,9,25,43,48,34,-146,-275,-308,-332,-348,-349,-349,-349,-345,-327,-303,-270,-93,40,53,47,27,10,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,7,20,37,45,36,-98,-276,-248,-247,-255,-291,-308,-280,-249,-247,-255,-274,6,45,50,39,20,7,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,15,31,42,38,0,-337,-343,-322,-295,-259,-249,-280,-310,-333,-348,-172,33,46,45,29,13,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,10,24,36,38,26,-195,-348,-349,-349,-348,-346,-349,-349,-349,-297,7,38,44,36,20,8,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,17,29,35,30,-11,-242,-292,-320,-341,-343,-323,-298,-258,-47,30,40,38,26,12,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,10,21,30,30,22,-86,-255,-247,-247,-247,-247,-254,-92,24,34,36,29,16,7,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,14,23,28,25,18,-87,-279,-310,-313,-253,-62,21,29,33,28,18,9,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,14,21,24,22,17,13,-22,-11,15,20,25,28,25,18,10,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,13,18,21,20,19,18,18,20,23,23,21,16,9,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,14,16,17,18,18,18,18,16,12,7,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,9,11,12,12,11,10,7,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,5,5,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"repeat15":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,2,2,2,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,4,5,6,7,7,7,6,5,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,6,9,12,14,16,17,17,15,12,10,7,4,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,9,13,17,21,25,28,29,28,26,22,17,13,9,6,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,14,18,22,27,30,33,34,33,30,26,22,18,14,10,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,14,17,17,17,17,15,14,15,14,13,14,15,13,15,13,10,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,5,10,15,17,11,-8,-23,-29,-48,-56,-58,-58,-55,-42,-27,-23,4,13,13,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,14,19,15,-12,-94,-250,-317,-329,-327,-324,-325,-328,-325,-286,-179,-33,6,15,12,7,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,5,12,19,22,8,-43,-256,-322,-359,-371,-375,-375,-374,-373,-365,-339,-264,-94,-9,16,16,10,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,7,16,24,24,-9,-125,-286,-343,-358,-364,-368,-370,-369,-366,-361,-347,-293,-149,-18,18,20,13,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,20,29,27,-10,-187,-319,-367,-373,-370,-366,-364,-367,-371,-374,-366,-315,-174,-15,23,25,16,7,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,11,23,33,31,-9,-216,-328,-371,-381,-383,-382,-382,-382,-382,-380,-369,-313,-158,-10,28,28,18,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,12,24,35,32,-9,-231,-323,-358,-369,-375,-379,-380,-378,-373,-368,-354,-297,-127,-5,31,30,19,8,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,12,24,35,33,-8,-261,-339,-363,-364,-363,-363,-363,-363,-365,-367,-359,-300,-107,1,32,30,18,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,12,24,35,35,-4,-270,-348,-375,-379,-377,-374,-374,-376,-379,-378,-366,-307,-65,14,33,28,16,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,11,23,37,41,8,-235,-323,-361,-374,-378,-380,-380,-378,-374,-365,-339,-277,-9,32,36,26,14,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,10,23,41,52,29,-172,-274,-326,-342,-349,-357,-357,-350,-342,-324,-276,-190,21,46,39,24,12,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,11,25,46,65,63,14,-217,-295,-318,-316,-304,-307,-317,-314,-281,-199,25,61,59,41,23,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,12,28,51,73,79,50,-52,-291,-316,-323,-323,-322,-320,-307,-269,18,64,79,66,43,22,8,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,14,31,52,70,70,36,-203,-274,-301,-312,-317,-316,-308,-292,-248,-91,54,76,65,42,21,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,18,34,50,56,31,-149,-247,-285,-291,-292,-292,-292,-293,-292,-276,-217,28,60,57,40,21,9,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,11,23,37,46,35,-18,-235,-294,-314,-316,-311,-308,-310,-315,-315,-303,-245,-61,27,47,38,22,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,14,28,40,40,5,-110,-243,-293,-311,-318,-319,-319,-319,-318,-312,-296,-248,-118,3,39,38,25,12,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,8,18,33,42,34,-11,-201,-269,-288,-292,-295,-299,-302,-300,-296,-293,-288,-262,-178,-7,36,39,27,14,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,10,23,37,42,21,-53,-250,-303,-314,-309,-302,-296,-294,-299,-305,-311,-312,-293,-228,-9,36,41,30,16,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,13,26,40,41,6,-108,-249,-302,-317,-319,-320,-320,-320,-319,-319,-318,-314,-295,-240,-11,36,43,32,18,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,6,15,30,43,41,-1,-158,-252,-285,-295,-302,-309,-315,-316,-312,-305,-299,-293,-282,-239,-15,35,44,34,19,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,17,33,45,41,-4,-218,-286,-303,-301,-296,-292,-292,-292,-293,-296,-301,-306,-304,-259,-21,34,45,35,19,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,8,19,35,46,39,-8,-244,-300,-316,-319,-318,-314,-309,-309,-313,-318,-318,-317,-307,-261,-15,36,46,35,20,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,8,20,36,46,35,-20,-236,-284,-300,-309,-316,-319,-319,-319,-318,-315,-309,-300,-283,-232,-9,39,46,35,19,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,9,21,36,44,28,-43,-242,-290,-294,-293,-293,-297,-301,-301,-298,-294,-293,-294,-281,-224,-6,40,46,34,18,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,9,21,36,43,24,-52,-253,-308,-317,-313,-306,-299,-295,-297,-303,-309,-315,-312,-285,-206,-3,41,45,32,16,6,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,8,20,35,43,26,-42,-245,-300,-315,-319,-320,-320,-321,-320,-319,-319,-316,-304,-261,-154,0,42,43,29,15,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,8,19,34,42,30,-29,-234,-281,-292,-298,-305,-312,-316,-314,-308,-301,-294,-282,-234,-100,8,42,40,26,12,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,7,17,31,41,33,-14,-250,-297,-303,-299,-293,-292,-292,-292,-294,-299,-302,-295,-246,-48,23,43,37,22,10,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,15,29,39,33,-11,-225,-293,-315,-319,-317,-312,-309,-312,-317,-318,-312,-288,-217,-12,34,42,32,18,8,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,13,25,36,32,-9,-160,-258,-297,-312,-318,-319,-319,-319,-317,-310,-293,-244,-120,-1,37,39,27,14,5,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,4,10,21,32,31,-2,-106,-236,-281,-291,-295,-299,-301,-299,-294,-289,-272,-217,-42,20,38,34,22,10,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,8,17,28,31,14,-46,-245,-296,-306,-302,-297,-295,-300,-304,-300,-267,-167,-11,30,36,28,16,7,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,5,13,23,29,22,-18,-190,-274,-308,-317,-320,-320,-317,-310,-288,-235,-43,15,33,31,21,11,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,9,17,25,25,5,-59,-209,-269,-299,-311,-311,-299,-272,-212,-92,-6,25,31,25,15,7,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,6,12,20,24,16,-20,-112,-198,-253,-271,-270,-250,-197,-118,-25,16,28,25,18,9,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,14,20,20,8,-32,-111,-197,-218,-220,-186,-98,-29,10,24,24,18,11,5,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,4,9,14,18,17,6,-18,-33,-57,-51,-30,-12,10,20,21,17,12,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,13,16,15,10,7,0,2,8,13,17,18,15,11,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,8,11,13,13,13,13,13,14,15,14,12,9,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,6,8,9,10,11,11,11,10,8,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,5,5,6,6,6,5,4,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,2,2,2,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"repeat60":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,2,2,2,3,3,3,2,2,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,4,5,5,5,5,5,4,3,3,2,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,3,5,6,7,8,9,9,9,8,7,6,5,3,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,5,6,8,9,10,11,11,11,10,9,7,6,5,4,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,4,5,6,5,5,5,5,6,6,5,5,4,4,4,4,4,4,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,5,4,2,-3,-7,-11,-13,-15,-15,-16,-15,-13,-10,-6,-1,2,4,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,5,4,-1,-11,-24,-38,-49,-57,-61,-62,-62,-59,-54,-44,-31,-17,-6,1,4,4,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,5,5,0,-13,-35,-63,-90,-112,-126,-133,-136,-135,-130,-119,-99,-73,-44,-20,-5,2,4,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,5,6,4,-7,-30,-67,-113,-155,-188,-208,-217,-221,-219,-212,-195,-166,-125,-79,-40,-13,0,4,4,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,7,2,-15,-50,-102,-162,-216,-255,-277,-288,-292,-290,-281,-261,-225,-173,-113,-59,-22,-2,5,5,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,5,8,8,0,-23,-69,-133,-202,-261,-301,-323,-333,-336,-334,-325,-304,-265,-207,-137,-73,-28,-3,5,6,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,6,9,9,-1,-30,-83,-156,-230,-289,-327,-347,-356,-358,-356,-347,-326,-286,-225,-150,-81,-30,-3,6,7,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,10,10,-2,-34,-93,-170,-247,-305,-340,-358,-365,-367,-365,-356,-335,-294,-230,-153,-81,-29,-2,8,8,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,11,11,-1,-36,-98,-178,-255,-312,-345,-362,-368,-369,-367,-357,-335,-293,-227,-149,-76,-25,1,9,9,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,12,12,0,-35,-98,-179,-257,-313,-345,-361,-367,-368,-364,-354,-330,-285,-217,-137,-67,-19,4,11,9,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,8,13,14,3,-30,-91,-172,-250,-307,-340,-356,-362,-363,-359,-346,-319,-270,-199,-120,-53,-11,8,12,9,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,14,16,9,-20,-77,-154,-232,-292,-329,-347,-353,-354,-348,-332,-299,-245,-171,-95,-35,-1,12,13,9,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,15,20,16,-6,-55,-128,-207,-271,-312,-332,-340,-340,-332,-312,-272,-210,-134,-64,-14,10,17,14,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,10,17,24,23,7,-34,-101,-180,-250,-295,-317,-326,-325,-315,-291,-243,-170,-94,-32,5,20,21,15,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,11,19,26,27,13,-24,-88,-166,-236,-282,-306,-314,-313,-301,-274,-221,-139,-65,-11,18,26,23,16,9,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,12,20,26,24,7,-32,-96,-171,-236,-278,-300,-307,-305,-293,-265,-212,-134,-61,-8,20,27,23,16,9,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,13,20,22,15,-9,-56,-121,-191,-247,-281,-298,-304,-302,-291,-265,-217,-148,-75,-19,13,24,22,15,9,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,14,19,17,3,-32,-87,-153,-215,-261,-287,-300,-304,-302,-293,-271,-229,-168,-97,-37,2,18,20,15,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,15,18,11,-12,-56,-117,-182,-236,-273,-293,-302,-305,-303,-296,-278,-242,-187,-119,-55,-10,13,18,15,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,7,12,16,16,4,-27,-79,-144,-206,-254,-283,-297,-304,-305,-304,-298,-283,-253,-203,-137,-70,-19,8,17,15,10,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,8,13,17,14,-4,-42,-100,-167,-225,-267,-290,-301,-305,-306,-305,-300,-288,-262,-215,-150,-81,-26,6,16,15,11,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,15,17,12,-11,-56,-119,-185,-240,-276,-295,-303,-306,-307,-306,-302,-291,-267,-224,-159,-88,-30,4,16,16,11,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,16,18,9,-18,-68,-135,-201,-251,-282,-298,-304,-307,-307,-306,-303,-293,-271,-228,-164,-92,-32,4,17,17,12,7,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,11,17,18,7,-24,-79,-148,-213,-260,-287,-300,-305,-307,-307,-306,-303,-294,-272,-230,-166,-93,-32,4,17,17,12,7,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,12,17,17,5,-29,-87,-158,-222,-266,-290,-301,-306,-307,-307,-306,-303,-293,-271,-229,-165,-92,-31,4,18,17,12,7,3,1,0,0,0,0,0,0,0,0,0,0,0,1,1,3,7,12,17,17,3,-33,-93,-165,-228,-270,-292,-302,-306,-307,-307,-306,-302,-292,-269,-225,-161,-88,-29,5,18,17,12,7,3,1,0,0,0,0,0,0,0,0,0,0,0,1,1,4,7,12,17,16,1,-37,-98,-169,-231,-272,-293,-303,-306,-307,-307,-305,-301,-289,-264,-219,-154,-83,-26,7,18,17,12,7,3,1,0,0,0,0,0,0,0,0,0,0,0,1,1,4,7,12,17,15,0,-39,-100,-171,-233,-273,-294,-303,-306,-307,-307,-305,-300,-286,-258,-210,-144,-76,-22,8,18,16,11,6,3,1,0,0,0,0,0,0,0,0,0,0,0,1,1,3,7,12,16,15,-1,-38,-99,-170,-232,-273,-294,-303,-306,-307,-307,-304,-298,-282,-250,-198,-132,-66,-16,10,18,15,10,5,3,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,7,12,16,15,0,-36,-96,-167,-229,-271,-293,-302,-306,-307,-306,-303,-294,-275,-239,-184,-117,-55,-10,12,17,14,9,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,11,15,15,1,-33,-91,-161,-223,-267,-291,-301,-305,-306,-305,-301,-290,-267,-226,-167,-101,-42,-4,14,17,13,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,3,6,10,14,14,3,-29,-83,-151,-214,-260,-287,-300,-305,-306,-304,-298,-283,-255,-209,-148,-83,-30,2,15,16,11,7,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,9,13,13,4,-23,-72,-137,-201,-251,-281,-296,-303,-304,-301,-292,-273,-239,-187,-125,-64,-18,7,15,14,10,6,3,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,11,13,6,-17,-60,-120,-184,-237,-272,-291,-299,-300,-295,-282,-258,-217,-161,-99,-45,-8,10,15,12,8,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,6,10,12,7,-10,-46,-100,-162,-217,-257,-280,-291,-292,-285,-267,-235,-189,-132,-74,-28,0,12,14,10,6,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,5,8,11,9,-4,-32,-78,-135,-191,-234,-262,-275,-276,-265,-242,-204,-155,-99,-49,-13,6,13,12,8,5,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,7,9,9,2,-19,-55,-103,-155,-200,-231,-246,-246,-232,-204,-164,-115,-67,-27,-2,10,12,10,6,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,5,7,9,5,-7,-33,-70,-114,-155,-185,-201,-201,-185,-156,-118,-76,-38,-11,5,10,10,7,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,4,6,8,7,0,-15,-40,-73,-105,-131,-145,-144,-130,-104,-73,-42,-16,0,8,10,8,5,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,4,6,7,4,-3,-18,-38,-59,-77,-87,-86,-76,-57,-36,-17,-2,6,8,8,6,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,3,4,6,6,3,-4,-14,-25,-36,-41,-41,-34,-24,-12,-2,4,7,7,5,4,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,5,5,3,-1,-6,-11,-13,-13,-10,-5,0,4,6,6,5,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,4,4,4,3,2,0,0,0,1,3,4,5,5,4,3,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,3,3,4,4,3,3,3,4,4,4,4,3,2,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,2,2,3,3,3,3,3,3,3,2,2,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,2,2,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}]})
 let footView27=false
 function contacts27(a,b){
   const line=branch?Object.keys(walks).find(k=>walks[k]===branch):'main'
   return tracks27.travel(line,a,b,at,audioScene.surface)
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
  if(line==='north-path'){line='canal-path';d=D.alleyLength132-d}
  if(['hut-yard','net-yard','mochi-yard','paddy-side'].includes(line))return d<1.12?'slush':'snow'
  if(line==='kaki-yard'||line==='wicker-yard')return d<1.17?'slush':'snow'
  if(line==='field-south'||line==='field-north')return d<1.2?'snow':'slush'
  if(line==='cedar-road')return d<5?'asphalt':d<6.12?'slush':'snow'
  if(line==='joiner-yard'||line==='pine-yard'||line==='grain-yard')return d<1.17?'slush':'snow'
  if(line==='barrel-side'||line==='sled-side'||line==='barn-side')return d<1.73?'asphalt':d<2.24?'slush':'snow'
  if(line==='porch-side'||line==='cart-side')return d<1.38?'asphalt':d<1.81?'slush':'snow'
  if(line==='canal-path'&&d>65.9)return d<67.5?'slush':'asphalt'
  if(line==='log-yard'||line==='shed-yard')return 'snow'
  if(line==='canal-path'||line==='temple-yard'){
    if(line==='canal-path'&&d>D.alleyLength132-1.6)return 'slush'
    if(line==='temple-yard'&&d>6.97)return 'sett'
    return d<1.46?'asphalt':d<2.22?'slush':'snow'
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

// The audio thread owns synthesis, smoothing and voice lifetimes. Main thread
// messages carry only the latest spatial sample and one optional real contact.
const windField=makeAcoustics(D)
const sound = (()=>{
  const button=$('sound'), volume=$('volume'), status=$('soundStatus')
  let context, output, on=false, timer, pending=null, beat=0, failed=false
  function pose(){
    if(!on||!output)return
    const [x,y]=mode==='aerial'?[flight.pose.x,flight.pose.y]:at(distance)
    const state=spatial(windField,x,y,mode==='aerial'?flight.pose.heading:bearing(distance)+yaw)
    state.level=(mode==='walk'?1:.35)*Number(volume.value)/100
    if(pending&&mode==='walk')state.step=pending
    pending=null
    output.port.postMessage(state)
  }
  function move(events){
    if(!on||!output)return
    // At time-lapse rates keep the audio cadence, selecting actual impacts.
    for(const e of events){
      if(beat<=0){pending=e.step;beat=rate*(keys.has('ShiftLeft')?2:1)}
      beat--
    }
  }
  // Finite impulse from one location. User mute terminates all active tails.
  const rushes=new Set()
  function rush(camera,point,impact){
    if(!on||!context||context.state!=='running')return
    const to=new T.Vector3(...point).sub(camera.position),range=to.length()
    if(range>28)return
    const pan=new T.Vector3(1,0,0).applyQuaternion(camera.quaternion).dot(to.normalize())
    const sr=context.sampleRate,duration=impact?.86:1.04
    const buf=context.createBuffer(1,Math.floor(sr*duration),sr),a=buf.getChannelData(0)
    let seed=impact?21214:281214,lo=0,mid=0
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1)
    const pulses=impact?releaseData.body.map(b=>[b[3]-releaseData.first,b[1]]):[]
    const envelope=new Float32Array(a.length)
    for(const [t,h] of pulses)for(let k=0;k<sr*.15;k++){
      const j=Math.round(t*sr)+k
      if(j>=0&&j<a.length)envelope[j]+=h*.37*Math.exp(-k/(sr*.037))
    }
    for(let i=0;i<a.length;i++){
      const t=i/sr,n=random()
      lo+=(n-lo)*(1-Math.exp(-860/sr));mid+=(n-mid)*(1-Math.exp(-8200/sr))
      const mix=impact?envelope[i]*(lo*1.35+mid*.28):Math.sin(Math.PI*t/duration)**1.4*(mid*.26+n*.023)
      a[i]=mix*Math.min(1,t*120,(duration-t)*55)
    }
    const panner=context.createStereoPanner(),gain=context.createGain(),src=context.createBufferSource()
    panner.pan.value=Math.max(-1,Math.min(1,pan))
    gain.gain.value=(impact?.85:.64)*Math.min(1,5/(1+range))*Number(volume.value)/100
    src.buffer=buf
    src.connect(panner).connect(gain).connect(context.destination)
    rushes.add(src);src.onended=()=>{rushes.delete(src);src.disconnect();gain.disconnect();panner.disconnect()}
    src.start()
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
    for(const src of rushes)src.stop()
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
      const url=URL.createObjectURL(new Blob(["// R1.11 \u2022 stereo synthesis. No wall clock, I/O or Web Audio dependency.\n// The same sample kernel runs in the offline master and the derivative worklet.\nconst mix = Object.freeze({\n  seed:161214, wind:.039, river:.064, stream:.098, boots:.52, room:.12,\n  glideMs:85, master:.92, ceiling:.86\n})\n\n// Unity-RMS band from a difference of correlated low passes driven by U[-1,1].\nfunction band(rate, low, high) {\n  const a=1-Math.exp(-2*Math.PI*low/rate), b=1-Math.exp(-2*Math.PI*high/rate)\n  const scale=Math.sqrt(3/(a/(2-a)+b/(2-b)-2*a*b/(a+b-a*b)))\n  let slow=0, fast=0\n  return v=>{\n    slow+=a*(v-slow)\n    fast+=b*(v-fast)\n    return (fast-slow)*scale\n  }\n}\n\nfunction randomStream(seed) {\n  let n=seed|0\n  return ()=>{\n    n^=n<<13; n^=n>>>17; n^=n<<5\n    return (n>>>0)/2147483648-1\n  }\n}\n\n// C1 interpolation between successive gusts, never a repeated loop.\nfunction swell(rate, seconds, random) {\n  let a=random(), b=random(), f=0, df=1/(rate*seconds)\n  return ()=>{\n    if((f+=df)>=1){ f-=1; a=b; b=random(); df=1/(rate*seconds*(1+.44*random())) }\n    return a+(b-a)*f*f*(3-2*f)\n  }\n}\n\nfunction ripple(rate, random) {\n  let remaining=0,t=0,hz=0,duration=0,phase=0,amplitude=0\n  return agitation=>{\n    if(--remaining<=0){\n      const size=(random()+1)*.5\n      hz=(370+2450*size*size)/rate\n      duration=rate*(.054-.036*size)\n      amplitude=(.15+.85*random()**4)*(.82-.3*size)\n      remaining=rate*(.011+.14*random()**2)/(1+.39*agitation)\n      t=phase=0\n    }\n    if(t>=1)return 0\n    t+=1/duration\n    phase+=hz*(1+.19*t)\n    return amplitude*Math.sin(2*Math.PI*phase)*(1-t)**3*Math.min(1,t*20)\n  }\n}\n\n// Broad, partly coherent air and river. The stream is a narrower, separate source.\nfunction ambience(rate, seed) {\n  const random=randomStream(seed)\n  const trunk=band(rate,45,230), needles=band(rate,520,2400)\n  const roll=band(rate,76,390), rush=band(rate,510,3100)\n  const flicker=swell(rate,.57,random)\n  return (gale, wind, river, flow)=>{\n    const flutter=flicker()\n    const air=trunk(random())*(.62+.23*gale+.07*flutter)\n      +needles(random())*(.115+.084*gale+.032*flutter)*(.25+.75*wind)\n    const current=roll(random())*(.52+.08*flow)\n      +rush(random())*(.33+.046*flutter+.037*flow)\n    return mix.wind*wind*air+mix.river*river*current\n  }\n}\n\nfunction brook(rate,seed) {\n  const random=randomStream(seed), gurgle=band(rate,190,840), splash=band(rate,930,5000)\n  const surface=swell(rate,.16,random), glint=swell(rate,.049,random)\n  const bubbles=Array.from({length:5},()=>ripple(rate,random))\n  return flow=>{\n    const eddy=surface(), flash=glint()\n    let v=gurgle(random())*(.315+.095*eddy+.04*flow)+splash(random())*(.185+.073*flash+.062*flow)\n    for(let i=0;i<bubbles.length;i++)v+=2.08*bubbles[i](eddy)\n    return v\n  }\n}\n\n// A fractional interaural delay and a gentle far-ear high cut. Stereo approximation.\nfunction ear(rate, sign) {\n  const history=new Float32Array(Math.ceil(.001*rate)+3)\n  const cutoff=1-Math.exp(-2*Math.PI*1750/rate)\n  let cursor=0, lp=0\n  return (sample,pan)=>{\n    const side=sign*pan, far=Math.max(0,-side)\n    const lag=.00057*rate*far, delay=Math.floor(lag)\n    history[cursor]=sample\n    const j=(cursor+history.length-delay)%history.length\n    const delayed=history[j]+(lag-delay)*(history[(j+history.length-1)%history.length]-history[j])\n    cursor=(cursor+1)%history.length\n    lp+=cutoff*(delayed-lp)\n    return (delayed+.76*far*(lp-delayed))*Math.sqrt(1+.80*side)\n  }\n}\n\nfunction createMixer(rate, bank, seed=mix.seed) {\n  const left=ambience(rate,seed+164), right=ambience(rate,seed+321), common=ambience(rate,seed)\n  const rnd=randomStream(seed+599), slow=swell(rate,4.2,rnd), fast=swell(rate,1.19,rnd)\n  const surge=swell(rate,.81,rnd), current=swell(rate,.36,rnd)\n  const streams=[brook(rate,seed+1225),brook(rate,seed+4254)]\n  const ears=Array.from({length:4},(_,i)=>ear(rate,i%2?1:-1))\n  const names29=Object.keys(bank)\n  const stepVoices=Array.from({length:5},()=>({\n    clip:null,count:0,parts:names29.map(()=>({clip:null,gain:0,snow:false}))\n  }))\n  const taps=new Float32Array(Math.round(rate*.047))\n  const early=Math.round(rate*.018)\n  const slew=1-Math.exp(-1000/(mix.glideMs*rate))\n  let target={wind:0,river:0,level:0,wet:[0,0],pan:[0,0]}\n  let wind=0,river=0,gain=0,l=0,r=0,px=0,py=0,cursor=0,voice=0\n  function control(state) {\n    target=state\n    if(state.step){\n      const {material,variant,side,weight}=state.step\n      const slot=stepVoices[voice++%stepVoices.length]\n      slot.clip=bank[material][variant]\n      slot.count=0\n      const weights=state.step.mix29\n      if(weights){\n        let total=0\n        for(const name of names29){\n          const w=weights[name]\n          if(!Number.isFinite(w)||w<=0)continue\n          const part=slot.parts[slot.count++]\n          part.clip=bank[name][variant]\n          part.gain=w\n          part.snow=name==='snow'\n          total+=w\n        }\n        for(let i=0;i<slot.count;i++)slot.parts[i].gain/=total\n      }\n      slot.index=0;slot.side=side;slot.weight=weight;slot.damp=state.step.compression||0;slot.low=0\n    }\n  }\n  function render(L,R) {\n    for(let i=0;i<L.length;i++){\n      wind+=slew*(target.wind-wind)\n      river+=slew*(target.river-river)\n      l+=slew*(target.wet[0]-l); r+=slew*(target.wet[1]-r)\n      px+=slew*(target.pan[0]-px); py+=slew*(target.pan[1]-py)\n      gain+=slew*3*(target.level-gain)\n      const gale=.75*slow()+.49*fast(), flow=surge(), eddy=current()\n      const bed=common(gale,wind,river,flow)*.69\n      const a=streams[0](eddy)*l*mix.stream,b=streams[1](eddy)*r*mix.stream\n      let sum=0,diff=0\n      for(let j=0;j<stepVoices.length;j++){\n        const s=stepVoices[j]\n        if(!s.clip)continue\n        let v\n        if(s.count>1){\n          // Synthetic snow compression only filters the snowy contribution.\n          let sample=0\n          for(let k=0;k<s.count;k++){\n            const part=s.parts[k]\n            let raw=part.clip[s.index]\n            if(part.snow){\n              s.low+=.19*(raw-s.low)\n              raw+=.61*s.damp*(s.low-raw)\n            }\n            sample+=raw*part.gain\n          }\n          s.index++\n          v=sample*s.weight*mix.boots\n        }else{\n          const raw=s.clip[s.index++];s.low+=.19*(raw-s.low)\n          v=(raw+.61*s.damp*(s.low-raw))*s.weight*mix.boots\n        }\n        if(s.index>=s.clip.length)s.clip=null\n        sum+=v;diff+=v*s.side*.115\n      }\n      const echo=mix.room*(1-.82*wind)\n      const tap1=taps[(cursor+early)%taps.length],tap2=taps[cursor]\n      taps[cursor]=sum;cursor=(cursor+1)%taps.length\n      const mid=bed+sum\n      const x=mid+.72*left(gale,wind,river,flow)+ears[0](a,px)+ears[2](b,py)-diff+echo*(tap1+.48*tap2)\n      const y=mid+.72*right(gale,wind,river,flow)+ears[1](a,px)+ears[3](b,py)+diff+echo*(tap2+.48*tap1)\n      L[i]=mix.ceiling*Math.tanh(gain*mix.master*x/mix.ceiling)\n      R[i]=mix.ceiling*Math.tanh(gain*mix.master*y/mix.ceiling)\n    }\n  }\n  return {control,render}\n}\nclass Ogimachi extends AudioWorkletProcessor {\n  constructor(options){\n    super()\n    this.dsp=createMixer(sampleRate,options.processorOptions.bank)\n    this.port.onmessage=e=>this.dsp.control(e.data)\n    this.reported=false\n  }\n  process(inputs,outputs){\n    const [left,right]=outputs[0]\n    this.dsp.render(left,right)\n    if(!this.reported&&Math.abs(left[0])+Math.abs(right[0])>.001){\n      this.reported=true\n      this.port.postMessage('signal')\n    }\n    return true\n  }\n}\nregisterProcessor('ogimachi',Ogimachi)\n"],{type:'text/javascript'}))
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
    on=true;pending=null;beat=0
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
  return {pose,rush,move,jump:()=>{pending=null;beat=0}}
})()

return {...sound,
 surface:(line,d)=>['main','porch','house','museum'].includes(line)?surface(D,line,d):'snow',
 windAt:(x,y)=>windField(x,y).wind}
})()
// A procedural Three.js derivative of the master, in its original ENU frame.
const climate=(()=>{
// R1.19, derivative only. All positions are in world ENU metres. The map
// samples static cover, independent of the camera direction and accumulation.
function shelter(T,world,D,ground,deck){
 const {floor,ceil,min,max,abs}=Math
 const size=320,step=.16,half=size/2,tile=16
 const data=new Float32Array(size*size)
 const map=new T.DataTexture(data,size,size,T.RedFormat,T.FloatType)
 map.minFilter=map.magFilter=T.NearestFilter
 map.generateMipmaps=false
 const origin=new T.Vector2()
 const surfaces=new Set(['homes','iron','slab','snow','snow122','snow128','snow126','snow127','shopSnow135','grainSnow135','gableSnow135','courtSnow136','curbSnow136','sillSnow136','hutSnow137','yardSnow137','windSnow137','mantle','wood','reed','river','stream','pond','channel'])
 const bins=new Map(),key=(i,j)=>i*65536+j
 for(const mesh of world.children){
   if(!mesh.isMesh||!surfaces.has(mesh.name))continue
   const v=mesh.geometry.attributes.position.array,idx=mesh.geometry.index?.array
   // Keep even small snow triangles on the canopy and the indexed west eave.
   const cutoff=mesh.name.startsWith('snow')||mesh.name==='mantle'?1e-8:.006
   const count=idx?idx.length:v.length/3
   for(let j=0;j<count;j+=3){
     const i=idx?3*idx[j]:j*3,k=idx?3*idx[j+1]:i+3,l=idx?3*idx[j+2]:i+6
     const x=v[i],y=v[i+1],a=v[k],b=v[k+1],c=v[l],d=v[l+1]
     if(abs((a-x)*(d-y)-(c-x)*(b-y))<cutoff)continue
     const i0=floor(min(x,a,c)/tile),j0=floor(min(y,b,d)/tile)
     const wide=max(x,a,c)>(i0+2)*tile||max(y,b,d)>(j0+2)*tile
     const id=wide?Infinity:key(i0,j0)
     let batch=bins.get(id)
     if(!batch){batch=[];bins.set(id,batch)}
     batch.push(v,i,k,l)
   }
 }
 function paint(batch){
   if(!batch)return
   for(let j=0;j<batch.length;j+=4){
     const v=batch[j],i=batch[j+1],k=batch[j+2],l=batch[j+3]
     const x=(v[i]-origin.x)/step-.5,y=(v[i+1]-origin.y)/step-.5,z=v[i+2]
     const a=(v[k]-v[i])/step,b=(v[k+1]-v[i+1])/step
     const c=(v[l]-v[i])/step,d=(v[l+1]-v[i+1])/step
     const left=max(0,ceil(x+min(0,a,c)-.5)),right=min(size-1,floor(x+max(0,a,c)+.5))
     const bottom=max(0,ceil(y+min(0,b,d)-.5)),top=min(size-1,floor(y+max(0,b,d)+.5))
     if(left>right||bottom>top)continue
     // Conservative rasterization: test the entire texel against each edge.
     // Bound the highest point in the cell by both plane and triangle maxima.
     const inv=1/(a*d-b*c),r=.500001*abs(inv)
     const ps=r*(abs(c)+abs(d)),pt=r*(abs(a)+abs(b)),ph=r*(abs(a-c)+abs(b-d))
     const dz=v[k+2]-z,ez=v[l+2]-z
     const pad=r*(abs(d*dz-b*ez)+abs(a*ez-c*dz)),peak=max(z,v[k+2],v[l+2])
     for(let q=bottom;q<=top;q++)for(let p=left;p<=right;p++){
       const s=((p-x)*d-(q-y)*c)*inv,t=((q-y)*a-(p-x)*b)*inv
       if(s< -ps||t< -pt||s+t>1+ph)continue
       const index=q*size+p
       data[index]=max(data[index],min(peak,z+s*dz+t*ez+pad))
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
   // Integral texel shifts prevent the roof silhouette creeping as we move.
   cx=Math.round(x/step)*step;cy=Math.round(y/step)*step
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
 // 2.7 candidates/m³ in a periodic box of volume 6.4 R³, before fading.
 const baseCount=D.compact?22000:48000,radius=Math.cbrt(baseCount/(6.4*2.7))
 const count=baseCount+(D.compact?12500:30000),innerRadius=D.compact?5.2:6.8
 const geometry=new T.BufferGeometry()
 const starts=new Float32Array(3*count),traits=new Float32Array(4*count)
 let seed=121214
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(let i=0;i<count;i++){
   const zone=i<baseCount?radius:innerRadius
   starts[3*i]=rand()*zone*2
   starts[3*i+1]=rand()*zone*2
   starts[3*i+2]=rand()*zone*1.6
   for(let j=0;j<4;j++)traits[4*i+j]=rand()
 }
 geometry.setAttribute('position',new T.BufferAttribute(starts,3))
 geometry.setAttribute('flake',new T.BufferAttribute(traits,4))
 const uniforms={
   seconds:{value:0},travel:{value:0},gust:{value:0},density:{value:0},daylight:{value:1},
   baseCount:{value:baseCount},innerRadius:{value:innerRadius},nearGain:{value:0},nightSnow:{value:0},
   fieldRadius:{value:radius},pixelHeight:{value:1080},heightMap:{value:mask.map},
   origin:{value:mask.origin},span:{value:mask.span},pixelLimit:{value:64},
   previousVP:{value:new T.Matrix4()},inverseTime:{value:0},
   focusM:{value:5.8},exposureS:{value:.01},fStop:{value:3.5},
   porch:{value:new T.Vector4()},door:{value:new T.Vector4()},
   porchColor:{value:new T.Color()},doorColor:{value:new T.Color()}
 }
 const material=new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,depthTest:true,
   vertexShader:`
     uniform float seconds, travel, gust, density, daylight, fieldRadius, pixelHeight, span;
     uniform float baseCount,innerRadius,nearGain,nightSnow;
     uniform float inverseTime, focusM, exposureS, fStop, pixelLimit;
     uniform mat4 previousVP;
     uniform vec2 origin;
     uniform sampler2D heightMap;
     uniform vec4 porch, door;
     uniform vec3 porchColor, doorColor;
     attribute vec4 flake;
     varying vec4 colour;
     varying vec4 shape;
     float roof(vec2 p){
       return texture2D(heightMap,(p-origin)/span).r;
     }
     vec3 bounce(vec3 p,vec4 lightPos,vec3 energy){
       vec3 d=lightPos.xyz-p;
       float r2=dot(d,d);
       float fall=max(0.,1.-r2/(lightPos.w*lightPos.w));
       // Both lamps hang under eaves. Attenuate light above the lantern.
       float shade=smoothstep(-1.35,-.10,d.z);
       return energy*shade*fall*fall/(.35+r2);
     }
     void main(){
       float t=seconds,phase=flake.x*6.2831853;
       float size=flake.y*flake.y;
       float speed=.48+.55*size+.38*flake.z;
       float rate=.79+.56*flake.z,sway=phase+t*rate;
       vec3 p=position+vec3(travel,.32*travel,-speed*t);
       p+=vec3(.113*sin(sway)+.051*sin(1.81*sway),.138*cos(sway+.38)+.042*sin(2.2*sway),.035*cos(1.37*sway));
       bool inner=float(gl_VertexID)>=baseCount;
       float zone=inner?innerRadius:fieldRadius;
       vec3 box=zone*vec3(2.,2.,1.6);
       vec3 here=mod(p-cameraPosition+.5*box,box)-.5*box;
       p=cameraPosition+here;
       vec4 mv=viewMatrix*vec4(p,1.);
       float depth=-mv.z;
       float vis=(1.-smoothstep(.64,.99,length(here)/zone))
                *(1.-smoothstep(.59,.79,abs(here.z)/zone))
                *smoothstep(.18,.45,depth)
                *smoothstep(flake.w*.92,flake.w*.92+.08,inner?nearGain:density);
       vec4 clip=projectionMatrix*mv;
       gl_Position=vec4(2.,2.,2.,1.);
       gl_PointSize=1.;
       colour=vec4(0.);
       shape=vec4(0.);
       if(vis<.001||any(greaterThan(abs(clip.xy),vec2(clip.w))))return;

       // Differentiate the very same world trajectory used for placement.
       vec3 vel=vec3(gust,.32*gust,-speed)+rate*vec3(
         .113*cos(sway)+.051*1.81*cos(1.81*sway),
         -.138*sin(sway+.38)+.042*2.2*cos(2.2*sway),
         -.035*1.37*sin(1.37*sway));
       float cover=max(roof(p.xy),roof(p.xy-vel.xy*.10));
       vis*=smoothstep(.018,.19,p.z-cover);
       if(vis<.001)return;
       vec3 warm=bounce(p,porch,porchColor)+bounce(p,door,doorColor);
       float lit=clamp(dot(warm,vec3(.6,.32,.08)),0.,1.);
       vec3 sky=mix(vec3(.33,.47,.70),vec3(.95,1.035,1.14),daylight);
       colour.rgb=sky*(1.-.42*nightSnow)+warm*1.6;

       // Derivative of clip.xy/clip.w includes motion along the optical axis.
       // The previous view-projection adds translation, pan, tilt and zoom.
       vec4 dv=projectionMatrix*viewMatrix*vec4(vel,0.);
       vec4 old=previousVP*vec4(p,1.);
       vec2 ndc=clip.xy/clip.w;
       vec2 move=(dv.xy-ndc*dv.w)/clip.w;
       if(old.w>.13)move+=(ndc-old.xy/old.w)*inverseTime;
       float py=projectionMatrix[1][1],px=projectionMatrix[0][0];
       vec2 trail=.5*pixelHeight*vec2(py/px,1.)*move*exposureS;
       float lengthPx=length(trail);
       vec2 axis=lengthPx>.0001?trail/lengthPx:vec2(1.,0.);
       float scale=.5*pixelHeight*py;
       float diameter=(.0014+.0064*size)*scale/depth*(inner?1.65:1.);
       // Thin-lens circle of confusion, sensor long edge 36 mm.
       float focal=.018*min(px,py);
       float coc=scale*focal/fStop*abs(1./depth-1./focusM)*focusM/(focusM-focal);
       float width=sqrt(diameter*diameter+coc*coc+5.76);
       float streak=min(lengthPx,min(.72*pixelLimit,32.));
       gl_PointSize=min(pixelLimit,ceil(width*1.32+streak+1.));
       gl_Position=clip;
       float w=max(1.,min(width,(gl_PointSize-streak)/1.32));
       shape=vec4(axis*gl_PointSize/w,streak/w,clamp(coc/width,0.,1.));
       // Subpixel scattering proxy for display, attenuated by defocus and motion.
       float scatter=min(2.8,diameter*2.7);
       float area=min(1.,(diameter*diameter+scatter)/(width*(width+.72*streak)));
       float flutter=.86+.105*sin(2.4*sway)+.035*cos(5.1*sway);
       colour.a=vis*min(.94,area*flutter*(1.80+.45*lit));
     }`,
   fragmentShader:`
     varying vec4 colour;
     varying vec4 shape;
     void main(){
       vec2 q=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y)*2.;
       vec2 xy=vec2(dot(q,shape.xy),dot(q,vec2(-shape.y,shape.x)));
       float x=abs(xy.x);
       vec2 r=vec2(max(0.,x-shape.z),xy.y);
       float d2=dot(r,r);
       if(d2>=1.69)discard;
       // Seven rounded blades are only perceptible in a large defocus disc.
       if(shape.w>.24&&d2>.02){
         float a=atan(q.y,q.x);
         float blade=cos(mod(a+.448799,.897598)-.448799);
         d2*=mix(1.,blade*blade*1.1099,shape.w);
       }
       float core=mix(exp(-1.87*d2),1.-smoothstep(.42,1.29,d2),shape.w*.79);
       float tail=1.-.33*smoothstep(max(0.,shape.z-.96),shape.z+.88,x)*min(1.,shape.z);
       float alpha=colour.a*core*tail*(1.-smoothstep(.97,1.69,d2));
       if(alpha<.002)discard;
       gl_FragColor=vec4(colour.rgb,alpha);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 })
 const points=new T.Points(geometry,material),pixels=new T.Vector2()
 points.name='flurry'
 points.frustumCulled=false
 points.visible=false
 let measured=false
 points.onBeforeRender=renderer=>{
   uniforms.pixelHeight.value=renderer.getDrawingBufferSize(pixels).y
   if(!measured&&renderer.getContext){
     const gl=renderer.getContext()
     uniforms.pixelLimit.value=Math.min(128,gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1])
     measured=true
   }
 }
 world.add(points)
 function light(source,pos,color){
   pos.value.set(source.position.x,source.position.y,source.position.z,source.distance||6)
   color.value.copy(source.color).multiplyScalar(source.visible?source.intensity:0)
 }
 const phase=t=>.62*t-.23/.71*Math.cos(.71*t)-.12/1.37*Math.cos(1.37*t)
 const lastVP=new T.Matrix4(),eye=new T.Vector3(),orientation=new T.Quaternion()
 let last=0,previous=NaN,drift=0
 return function update(camera,time,amount,day,wind,focusM=5.8,night=0){
   const exposure=.16+.84*wind,dt=time-last
   if(dt<0||!Number.isFinite(previous)){
     drift=(phase(time)-phase(0))*exposure
   }else{
     drift+=(phase(time)-phase(last))*.5*(exposure+previous)
   }
   previous=exposure;last=time
   const {x,y,z}=camera.position
   const fade=Math.max(0,Math.min(1,(20-(z-mask.surface(x,y)))/12))
   const continuous=points.visible&&dt>0&&dt<.20&&eye.distanceToSquared(camera.position)<4&&
       Math.abs(orientation.dot(camera.quaternion))>.96
   points.visible=amount>0&&fade>0
   if(!points.visible)return
   camera.updateMatrixWorld()
   uniforms.previousVP.value.copy(lastVP)
   uniforms.inverseTime.value=continuous?1/dt:0
   lastVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   eye.copy(camera.position)
   orientation.copy(camera.quaternion)
   mask.refresh(x,y)
   uniforms.seconds.value=time
   uniforms.travel.value=drift
   uniforms.gust.value=exposure*(.62+.23*Math.sin(.71*time)+.12*Math.sin(1.37*time))
   const boost=Math.max(0,(amount-.6)/.4)
   geometry.setDrawRange(0,boost>0?count:baseCount)
   uniforms.nearGain.value=boost*fade
   uniforms.nightSnow.value=night
   uniforms.density.value=amount*fade
   uniforms.daylight.value=day
   uniforms.focusM.value=Number.isFinite(focusM)?Math.max(.4,focusM):5.8
   light(lamp,uniforms.porch,uniforms.porchColor)
   const nearDoor=camera.position.distanceToSquared(lantern133.position)<camera.position.distanceToSquared(entryLamp.position)
   light(nearDoor?lantern133:entryLamp,uniforms.door,uniforms.doorColor)
 }
}

// The pole is fixed. A single forward view from the convex glass is enough
// near the bend. Outside its field the silvering fades to the matte backing.
function roadMirror136(T,world,renderer,compact){
 const panel=world.getObjectByName('curbMirror136')
 const {position,normal}=panel.geometry.attributes
 const axis=new T.Vector3().fromBufferAttribute(normal,0).normalize()
 const eye=new T.Vector3().fromBufferAttribute(position,0)
 const lens=new T.PerspectiveCamera(136,1,.29,4100)
 lens.up.set(0,0,1);lens.position.copy(eye)
 lens.lookAt(eye.clone().add(axis))
 lens.updateMatrixWorld()
 const size=compact?192:448
 const target=new T.WebGLRenderTarget(size,size,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const proj=new T.Matrix4().multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
 const live={value:0}
 const glass=panel.material=panel.material.clone()
 glass.customProgramCacheKey=()=>'road-mirror-136'
 glass.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{roadImage:{value:target.texture},mirrorVP:{value:proj},silver:live})
   const vary='varying vec3 panelPoint; varying vec3 panelNormal;\n'
   s.vertexShader=vary+s.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n panelPoint=position; panelNormal=normal;')
   s.fragmentShader=vary+'uniform mat4 mirrorVP; uniform sampler2D roadImage; uniform float silver;\n'+
    s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 dir136=normalize(panelPoint-cameraPosition);
      vec3 n136=normalize(panelNormal);
      vec4 clip136=mirrorVP*vec4(reflect(dir136,n136),0.);
      vec2 uv136=clip136.xy/max(.01,clip136.w);
      float field136=1.-smoothstep(.72,1.,max(abs(uv136.x),abs(uv136.y)));
      float coat136=1.-smoothstep(.48,.73,diffuseColor.g);
      float weight136=field136*coat136*smoothstep(.08,.38,clip136.w)*silver;
      vec3 image136=texture2D(roadImage,clamp(uv136*.5+.5,0.,1.),.5).rgb;
      outgoingLight=mix(outgoingLight,image136*vec3(.87,.916,.97),weight136*.92);
      #include <opaque_fragment>`)
 }
 let last=-1
 const hidden=world.children.filter(o=>o===panel||o.isPoints)
 return (camera,light)=>{
   const distance=camera.position.distanceTo(eye)
   live.value=Math.min(1,Math.max(0,(22-distance)/6))
   if(!live.value||last===light)return
   const restore=hidden.map(o=>o.visible),prior=renderer.getRenderTarget()
   const shadows=renderer.shadowMap.needsUpdate
   try{
     hidden.forEach(o=>o.visible=false)
     renderer.setRenderTarget(target)
     renderer.clear()
     renderer.render(world,lens)
     last=light
   }finally{
     renderer.setRenderTarget(prior)
     renderer.shadowMap.needsUpdate=shadows
     hidden.forEach((o,i)=>o.visible=restore[i])
   }
 }
}
  const mirror136=roadMirror136(T,world,renderer,D.compact)
  const skyPhase=skyUnderEave(T,world)
  const snow=flurry(T,world,D,{ground,deck,lamp,entryLamp})
  const water=installWater(T,world,D,renderer,sky,[pathDrape,marker])
  $('waterFX').onchange=()=>{water.set($('waterFX').checked);dirty=true}
  const control=$('snowfall'),light=$('sun')
  let night=1,day=0,amount=.56,seconds=0,remember=.56,wind=.8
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
    const level=+light.value
    night=1-Math.pow(Math.min(1,level/35),1.6)
    day=Math.max(0,(level-35)/65)
    amount=+control.value/100;skyPhase(day);glow(day);patina(day);surface124(day)
    if(amount>0)remember=amount
    tone(world.background,0x8292ae,0xe1e5e8).lerp(new T.Color(0x192842),night)
    tone(sky.material.uniforms.zenith.value,0x253a65,0x889daf).lerp(new T.Color(0x040a1a),night)
    world.fog.color.copy(world.background)
    tone(hemi.color,0xaccaff,0xe2edff);tone(hemi.groundColor,0x9ca9c4,0xe2dfd8)
    hemi.intensity=.89+1.62*day-.80*night
    sun.intensity=.23+.75*day-.20*night
    tone(sun.color,0x96b4ff,0xfff0de)
    materials.light.color.setRGB(2.53-2.03*day,1.26-.84*day,.61-.28*day)
    for(const pool of pools)pool.intensity=1.52-1.38*day
    lantern133.intensity=(1-day)*(1.47+.96*night)
    lamp133.material.emissiveIntensity=1+1.86*night+.51*(1-day)
    lamp.intensity=3.2-2.6*day;entryLamp.intensity=5.8-4.25*day
    for(const [b,active] of [[overcast,day===1],[twilight,level===35],[$('night'),level===0],[toggle,amount>0]]){
      b.setAttribute('aria-pressed',String(active));b.classList.toggle('on',active)
    }
    dirty=true
  }
  overcast.onclick=()=>{light.value=100;apply()}
  twilight.onclick=()=>{light.value=35;apply()}
  $('night').onclick=()=>{light.value=0;apply()}
  toggle.onclick=()=>{control.value=amount?0:Math.round(100*remember);apply()}
  control.oninput=apply
  function draw(moved){
    const walk=mode==='walk'
    if(moved){
      const {x,y}=camera.position
      wind=walk||flight.pose.height<20?audioScene.windAt(x,y):1
      world.fog.density=(walk?(distance>1500?.0013:.0023):.00069)*(1+amount*.65)
    }
    // Keep optical focus on the preset subject until the pilot moves away.
    let focusM=5.8
    if(!walk&&shotHome){
      const offset=Math.hypot(camera.position.x-shotHome[0][0],
        camera.position.y-shotHome[0][1],camera.position.z-shotHome[0][2])
      const weight=Math.max(0,1-offset/3)
      focusM+=(Math.hypot(...shotHome[0].map((v,i)=>v-shotHome[1][i]))-focusM)*weight
    }
    snow(camera,seconds,amount,day,wind,focusM,night)
    tracks27.draw(camera)
    mirror136(camera,+$('sun').value)
    water.draw(camera,seconds,day,moved,night)
    renderer.render(world,camera)
  }
  function tick(dt){
    if(!document.hidden){seconds+=dt;tracks27.tick(dt,amount)}
    return !document.hidden&&mode!=='plan'&&((amount>0&&(mode==='walk'||flight.pose.height<20))||water.active())
  }
  return {apply,draw,tick}
})()

 onresize=resize;resize();resetMap();lighting();switchMode('aerial')
 const waterViews={...{"fork-arrival": [[-50.15, -525.75, -3.228], [-55.86, -520.63, -3.07], 26], "road-mirror": [[-53.9, -521.69, -3.09], [-56.585, -520.711, -2.36], 27], "fork-back": [[-51.3325, -513.186, -3.214], [-56.12, -523.99, -3.16], 28], "fork-grove": [[-50.8, -524.2, -3.35], [-63.7, -520.3, -1.35], 28], "lane-return": [[-51.1465, -524.6491, -3.2101], [-41.5692, -538.6955, -3.2358], 29], "hut-door": [[-57.364, -516.177, -3.03], [-59.184, -515.863, -3.137], 25], "hut-front": [[-53.63, -518.2, -3.07], [-59.74, -514.951, -2.62], 20], "snow-forks": [[-50.5, -510.4, -3.26], [-56.3, -509.4, -2.16], 22], "north-stand": [[-46.9, -497.8, -3.31], [-38.8, -495.2, -2.02], 21], "winter-line": [[-51.6, -514.7, -3.22], [-47.7, -501.7, -1.62], 25], "net": [[-47.991, -493.87, -3.22], [-50.17, -493.24, -3.34], 17], "net-house": [[-46.24, -496.3, -3.36], [-50.57, -492.13, -2.56], 17], "mochi": [[-46.12, -482.52, -3.58], [-47.55, -482.18, -4.13], 16], "mochi-house": [[-44.8, -484.15, -3.58], [-47.46, -481.01, -3.395], 16], "windbreak": [[-44.27, -484.9, -3.86], [-41.49, -481.33, -4.77], 26], "paddy-gate": [[-43.91, -478.17, -4.39], [-40.304, -476.5, -4.96], 23], "north-bend": [[-47.87, -501.74, -3.27], [-45.41, -487.5, -3.09], 25], "field-return": [[-41.65, -466.71, -3.726], [-44.68, -480.62, -3.33], 27]},...{"side-road": [[-22.3973, -553.1987, -3.085], [-35.0558, -546.0185, -3.3216], 26], "gable-pump": [[-36.185, -545.874, -3.239], [-33.41, -543.36, -3.91], 32], "pump-house": [[-38.36, -542.747, -3.266], [-32.58, -542.49, -3.094], 24], "west-turn": [[-32.2435, -549.0577, -3.174], [-40.9782, -538.2841, -3.0159], 25], "runner": [[-26.7621, -552.1659, -4.203], [-28.8357, -549.0007, -4.4521], 32], "grain-store": [[-45.973, -531.805, -3.477], [-54.0546, -533.0774, -2.62], 23], "lane-return": [[-51.1465, -524.6491, -3.2101], [-41.5692, -538.6955, -3.2358], 29], "field-junction": [[-53.9424, -544.8642, 14.1608], [-40.4858, -537.9413, -3.92], 24], "fork-arrival": [[-50.15, -525.75, -3.228], [-55.86, -520.63, -3.07], 26], "road-mirror": [[-53.9, -521.69, -3.09], [-56.585, -520.711, -2.36], 27], "fork-back": [[-51.3325, -513.186, -3.214], [-56.12, -523.99, -3.16], 28], "south-road": [[-57.981, -526.39, -3.02], [-67.23, -537.61, -2.71], 29], "persimmon": [[-60.386, -534.235, -3.04], [-60.93, -536.185, -2.53], 20], "kaki-house": [[-59.649, -530.094, -3.13], [-59.257, -537.335, -0.91], 16], "basket": [[-69.229, -535.636, -2.71], [-70.38, -535.07, -3.032], 18], "wicker-house": [[-65.4, -535.7, -2.86], [-70.4, -535.23, -2.46], 17], "fork-grove": [[-50.8, -524.2, -3.35], [-63.7, -520.3, -1.35], 28], "field-grove": [[-42.35, -541.21, -3.41], [-50.6, -546.3, -1.8], 24], "ditch": [[-59.23, -527.02, -4.04], [-60.945, -527.32, -4.54], 27]},...{"cedar-pair": [[-47.061, -530.242, -3.43764], [-41.17, -527.02, -1.45], 17], "bend-return": [[-19.9883, -550.4047, -3.014], [-14.9635, -529.999, -2.753], 29], "low-bend": [[-15.8393, -532.8688, -4.3377], [-18.1023, -544.7038, -4.0107], 31], "sled": [[-21.574, -555.457, -3.12], [-25.78, -549.02, -3.25], 35], "gable-pump": [[-36.185, -545.874, -3.239], [-33.41, -543.36, -3.91], 32], "pump-house": [[-38.36, -542.747, -3.266], [-32.58, -542.49, -3.094], 24], "side-road": [[-22.3973, -553.1987, -3.085], [-35.0558, -546.0185, -3.3216], 26], "runner": [[-26.7621, -552.1659, -4.203], [-28.8357, -549.0007, -4.4521], 32], "west-turn": [[-32.2435, -549.0577, -3.174], [-40.9782, -538.2841, -3.0159], 25], "under-pines": [[-42.1583, -538.3742, -3.3521], [-41.5631, -527.7255, -1.4733], 22], "lane-return": [[-51.1465, -524.6491, -3.2101], [-41.5692, -538.6955, -3.2358], 29], "field-junction": [[-53.9424, -544.8642, 14.1608], [-40.4858, -537.9413, -3.92], 24], "joiner": [[-41.623, -538.058, -3.46587], [-34.826, -531.496, -3.53], 31], "joiner-bench": [[-37.08562, -535.18581, -3.45564], [-34.28, -531.73, -4.018], 32], "grain-store": [[-45.973, -531.805, -3.477], [-54.0546, -533.0774, -2.62], 23], "rice-sacks": [[-50.1014, -533.2259, -3.5], [-53.28, -533.123, -3.36], 24]},...{"crossing": [[43.3473, -543.407, -2.6464], [34.0747, -539.4658, -4.5982], 24], "long-banks": [[7.7971, -533.1509, -3.2622], [-0.4701, -529.3318, -4.1789], 26], "from-west": [[-8.4852, -528.2588, -3.3575], [2.5983, -529.5155, -4.4791], 24], "whole-street": [[7.2832, -560.3133, 18.0888], [19.6807, -531.62, -4.5083], 25], "tree-line": [[-8.4852, -528.2588, -3.3575], [2.37, -539.305, -0.81], 30], "snow-fir": [[0.44, -535.12, -3.1532], [2.37, -539.305, -3.56], 32], "cedar-pair": [[-47.061, -530.242, -3.43764], [-41.17, -527.02, -1.45], 17], "south-bend": [[-12.0729, -525.0026, -3.2437], [-17.2294, -540.7928, -2.8046], 25], "bend-return": [[-19.9883, -550.4047, -3.014], [-14.9635, -529.999, -2.753], 29], "pasture": [[-2.2598, -543.0088, -2.7601], [-10.5421, -531.2681, -3.4991], 30], "field-rail": [[-14.3088, -538.3019, -3.6812], [-9.28, -532.6708, -3.8484], 27], "low-bend": [[-15.8393, -532.8688, -4.3377], [-18.1023, -544.7038, -4.0107], 31], "barrels": [[-14.81443, -528.70475, -3.37], [-19.16193, -530.01446, -4.01], 35], "hall": [[-7.37489, -523.62194, -3.24], [-19.11935, -527.22751, -2.62], 25], "sled": [[-21.574, -555.457, -3.12], [-25.78, -549.02, -3.25], 35], "straw": [[-20.498, -551.757, -3.15], [-14.14, -551.71, -3.24], 31]},...{"north-return": [[41.1615, -551.6193, -2.6776], [36.8839, -564.7206, -2.8165], 27], "upper-yard": [[39.2144, -558.0371, -2.4582], [42.8946, -548.7813, -3.4061], 26], "end-lane": [[43.2571, -542.9311, -2.7093], [42.0462, -548.716, -3.4604], 24], "crossing": [[43.3473, -543.407, -2.6464], [34.0747, -539.4658, -4.5982], 24], "snow-road": [[34.1741, -539.1197, -3.3207], [22.6343, -535.8282, -4.5729], 26], "long-banks": [[7.7971, -533.1509, -3.2622], [-0.4701, -529.3318, -4.1789], 26], "from-west": [[-8.4852, -528.2588, -3.3575], [2.5983, -529.5155, -4.4791], 24], "melt-edge": [[21.2983, -535.372, -4.2804], [17.9695, -533.5946, -4.727], 32], "whole-street": [[7.2832, -560.3133, 18.0888], [19.6807, -531.62, -4.5083], 25], "paper-light": [[23.41, -536.85, -3.22], [26.85, -533.74, -3.26], 23], "covered-door": [[27.61, -536.27, -3.33], [27.31, -533.69, -3.53], 29], "engawa": [[34.129, -570.728, -2.3428], [38.01, -567.22, -2.176], 26], "winter-tree": [[35.3783, -568.1697, -2.1751], [37.024, -569.8826, -2.0867], 26], "persimmon": [[40.8849, -553.2496, -2.6136], [43.5364, -554.4018, -2.0069], 29], "tubs": [[41.5296, -550.8358, -2.5263], [43.31, -551.51, -3.04], 27], "workshop": [[-1.24598, -533.00666, -3.3851], [-2.67574, -526.19808, -3.0251], 23], "cart": [[-3.76443, -529.69292, -3.5851], [-4.69113, -525.85645, -4.4251], 35], "tea": [[36.27, -566.49, -1.685], [38.44, -567.146, -1.81], 32]},...{"past-house": [[32.0536, -590.0392, -2.4446], [27.2852, -587.2356, -3.8389], 23], "alley-turn": [[27.7665, -588.3312, -2.9209], [29.7095, -580.6604, -4.1375], 24], "backwater": [[28.249, -584.9826, -3.0297], [31.8768, -588.9496, -3.7508], 25], "yard-lane": [[30.2575, -579.9095, -3.1608], [34.9713, -570.9893, -2.9367], 24], "shed-walk": [[33.7844, -571.7696, -2.5143], [39.4078, -565.4008, -1.9938], 24], "north-return": [[41.1615, -551.6193, -2.6776], [36.8839, -564.7206, -2.8165], 27], "upper-yard": [[39.2144, -558.0371, -2.4582], [42.8946, -548.7813, -3.4061], 26], "end-lane": [[43.2571, -542.9311, -2.7093], [42.0462, -548.716, -3.4604], 24], "water-end": [[31.6719, -588.2862, -2.8078], [34.9482, -588.1763, -4.0981], 25], "yards-above": [[18.1326, -591.3612, 11.2526], [34.1612, -577.7566, -3.9583], 24], "cut-bank": [[29.2751, -583.6357, -4.0171], [30.5851, -581.0783, -4.5417], 31], "byre-view": [[31.826, -576.071, -2.7885], [39.9084, -578.9819, -0.9144], 35], "toolshed": [[36.7803, -577.6817, -1.3344], [39.4648, -580.3478, -1.1744], 28], "firewood": [[33.361, -572.509, -2.61], [28.48, -571.39, -3.83], 33], "log-ends": [[30.88, -571.21, -3.37], [28.51, -571.4, -3.9], 27], "basket": [[54, -567, -0.8475], [53.38, -571.88, -0.77], 28]},...{"gate-lane": [[25.58, -649.43, -0.9829], [32.4, -652.42, -1.8586], 23], "kuri-path": [[32.78, -653.11, -0.7233], [30.61, -662.01, -1.629], 24], "porch-stone": [[29.77, -651.36, -1.7927], [34.48, -653.62, -1.9992], 29], "lane-back": [[33.66, -653.52, -0.856], [26.33, -649.95, -2.1655], 25], "temple-steps": [[28.45, -663.59, -0.639], [27.66, -668.22, -1.5863], 26], "canal-turn": [[43.47, -595.84, -1.3086], [37.01, -593.65, -3.0878], 24], "yard-turn": [[38.47, -593.72, -1.7098], [43.24, -595.92, -2.5342], 23], "canal-yard": [[33.9, -590.96, -2.2985], [38.98, -594.27, -2.7735], 24], "branch-wide": [[42.47, -590.46, 2.4255], [36.55, -595.32, -3.0194], 26], "entry-wide": [[27.5, -645.21, 1.9225], [32, -654.4, -2.198], 25], "winter-foot": [[52.2813, -659.7775, -0.1767], [49.5381, -659.5661, -0.9248], 27], "reed-foot": [[51.22805, -659.5667, -0.83476], [49.71702, -659.90199, -1.35476], 32]},...{"temple-way": [[28.8079, -643.6164, -1.0782], [24.4949, -653.7356, -0.9108], 26], "drain": [[47.5524, -589.011, -1.4039], [42.6305, -592.4496, -2.6269], 23], "asphalt": [[26.4013, -469.0697, -4.1526], [36.8343, -472.556, -5.2136], 29], "museum-road": [[5.6646, -458.6744, -4.0224], [10.2781, -463.6808, -4.5905], 23], "tracks-road": [[88.0787, -557.598, -2.4353], [87.0767, -562.4128, -2.9034], 35], "runoff": [[45.55, -590.1, -1.96], [43.11, -590.12, -3.04], 25], "stream-road": [[42.3, -584.45, 1.31], [46.3, -592.11, -2.61], 30], "yukigakoi": [[52.2813, -659.7775, -0.1767], [49.5381, -659.5661, -0.9248], 27], "binding": [[50.7622, -659.7603, -0.183], [49.5381, -659.5661, -0.9248], 34], "reed-screen": [[67.2475, -563.5084, -1.0155], [69.6745, -562.2124, -1.7115], 27]},...{"turn": [[106.7055, -230.5889, -6.4532], [111.2925, -230.8019, -7.3226], 23], "back": [[111.622, -227.2672, -6.5256], [110.9918, -231.1275, -7.5372], 23], "edge": [[109.4042, -230.9284, -7.6075], [111.286, -230.8716, -7.8202], 31], "approach": [[73.5379, -230.2184, -5.9138], [76.5918, -226.8087, -7.2275], 26], "thaw": [[79.5485, -227.1806, -6.9233], [76.9589, -226.8547, -7.6244], 32], "lane": [[90.4331, -228.5468, -6.3435], [109.2851, -230.9134, -7.9305], 33], "bend": [[100.3552, -222.89239999999998, -2.1551], [111.3714, -229.9556, -7.7724], 29]},...{"snow-ridge": [[32.2, -314.3, 6.65], [43, -303, 1.18], 39], "snow-wing": [[34.55, -301.27, -0.8], [39.78, -295.2, -3.04], 36], "snow-lip": [[89.52, -584.45, 2.4], [94, -577, 1.55], 44]},...{"yard": [[43.671, -329.182, -4.89], [49.45, -328.1, -5.27], 23], "shed": [[47.411, -315.657, -5.02], [55.483, -314.225, -5.584], 50], "row": [[68, -330, 16], [42, -309, -0.5], 30], "fields": [[19, -298, 10], [43, -306, -0.6], 27], "annex": [[81, -589, 5.75], [99, -577, 2.4], 30], "kuri": [[30.8, -646, 0.12], [35.42, -653.52, 0.04], 24], "kuri-door": [[28.76, -648.645, -0.92], [36.098, -651.838, -0.07], 23], "wada-north": [[130, -191, -5.34], [134, -218, -1.7], 35], "wada-ridge": [[120, -204, 2.43], [134, -218, 0.01], 42], "courtyard": [[44.606, -325.801, -4.906], [50.3, -326.8, -5.22], 29], "storehouse": [[47.411, -315.657, -5.02], [55.42, -317.2, -5.13], 33], "vessels": [[-83.202, -614.24, -2.381], [-79.6, -610.1, -3], 27], "cedar-close": [[1.17, -460.69, -4.31], [-0.83, -459.45, -4.45], 43], "shoji": [[48.66, -326.95, -5.08], [51.8, -328.51, -3.96], 38], "temple": [[60.25, -632.8, -0.29], [45.7, -648.51, 3.95], 25], "museum-wall": [[2.26, -459.32, -3.86], [-1.55, -457.46, -3.78], 35], "bays": [[-83.202, -614.24, -2.38], [-77.64, -601.755, -1.24], 26], "above-lane": [[43, -353, 14], [46, -305, -2], 36], "loom": [[94.83, -594.54, -0.49], [99.87, -582.51, 2.61], 24], "street-house": [[44.606, -325.801, -4.91], [56.419, -329.53, -3.67], 27], "plaster": [[-109.674, -604.25, -2.01], [-110.197, -593.151, -0.49], 25]},...{"loom": [[94.83, -594.54, -0.49], [99.87, -582.51, 2.61], 24], "ladder": [[29.83, -427.98, -3.7], [26.88, -438.94, -1.19], 24], "mats": [[85.29, -191.03, -5.95], [89.87, -176.17, -3.14], 25], "shutters": [[57.95, -255.83, -4.96], [51.33, -265.42, -2.31], 25], "temple": [[60.25, -632.8, -0.29], [45.7, -648.51, 3.95], 25], "plaster": [[-109.674, -604.25, -2.01], [-110.197, -593.151, -0.49], 25], "bays": [[-83.202, -614.24, -2.38], [-77.64, -601.755, -1.24], 26], "joinery": [[46.476, -319.038, -4.98], [42.132, -309.314, -3.77], 26], "street-house": [[44.606, -325.801, -4.91], [56.419, -329.53, -3.67], 27], "sidewall": [[215.226, -259.159, -3.29], [224.598, -264.999, -1.82], 26], "museum-wall": [[2.26, -459.32, -3.86], [-1.55, -457.46, -3.78], 35], "above-lane": [[43, -353, 14], [46, -305, -2], 36], "ladder-side": [[21.83, -423.08, 0.32], [25.68, -438.41, -0.88], 22]},
    'roof-slide':[[4.56906,-459.65997,-1.71573],[-.63099,-459.36539,-3.13573],16.8],
    'after-slide':[[1.97894,-459.58143,-3.96573],[.30331,-459.72243,-5.26573],32],
    'path':[[122.6922,-236.2818,-6.1484],[124.7,-231.73,-6.61],22],
    'feet':[[122.8557,-233.933,-7.236],[123.58,-232.213,-7.694],24],
    'lantern':[[120.82609,-235.43581,-6.11675],[125.92271,-232.21338,-5.87175],18.3],
    snowfall:[[120.82609,-235.43581,-6.11675],[125.92271,-232.21338,-5.87175],18.3],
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
    const villageStops={...{"fork-arrival": 1, "road-mirror": 1, "fork-back": 1, "fork-grove": 1, "lane-return": 1, "hut-door": 1, "hut-front": 1, "snow-forks": 1, "north-stand": 1, "winter-line": 1, "net": 1, "net-house": 1, "mochi": 1, "mochi-house": 1, "windbreak": 1, "paddy-gate": 1, "north-bend": 1, "field-return": 1},...{"side-road": 1, "gable-pump": 1, "pump-house": 1, "west-turn": 1, "runner": 1, "grain-store": 1, "lane-return": 1, "field-junction": 1, "fork-arrival": 1, "road-mirror": 1, "fork-back": 1, "south-road": 1, "persimmon": 1, "kaki-house": 1, "basket": 1, "wicker-house": 1, "fork-grove": 1, "field-grove": 1, "ditch": 1},...{"cedar-pair": 1, "bend-return": 1, "low-bend": 1, "sled": 1, "gable-pump": 1, "pump-house": 1, "side-road": 1, "runner": 1, "west-turn": 1, "under-pines": 1, "lane-return": 1, "field-junction": 1, "joiner": 1, "joiner-bench": 1, "grain-store": 1, "rice-sacks": 1},...{"crossing": 1, "long-banks": 1, "from-west": 1, "whole-street": 1, "tree-line": 1, "snow-fir": 1, "cedar-pair": 1, "south-bend": 1, "bend-return": 1, "pasture": 1, "field-rail": 1, "low-bend": 1, "barrels": 1, "hall": 1, "sled": 1, "straw": 1},...{"north-return": 1, "upper-yard": 1, "end-lane": 1, "crossing": 1, "snow-road": 1, "long-banks": 1, "from-west": 1, "melt-edge": 1, "whole-street": 1, "paper-light": 1, "covered-door": 1, "engawa": 1, "winter-tree": 1, "persimmon": 1, "tubs": 1, "workshop": 1, "cart": 1, "tea": 1},...{"past-house": 1, "alley-turn": 1, "backwater": 1, "yard-lane": 1, "shed-walk": 1, "north-return": 1, "upper-yard": 1, "end-lane": 1, "water-end": 1, "yards-above": 1, "cut-bank": 1, "byre-view": 1, "toolshed": 1, "firewood": 1, "log-ends": 1, "basket": 1},...{"gate-lane": 1, "kuri-path": 1, "porch-stone": 1, "lane-back": 1, "temple-steps": 1, "canal-turn": 1, "yard-turn": 1, "canal-yard": 1, "branch-wide": 1, "entry-wide": 1, "winter-foot": 1, "reed-foot": 1},...{"temple-way": 1, "drain": 1, "asphalt": 2, "museum-road": 3, "tracks-road": 2, "runoff": 1, "stream-road": 1, "yukigakoi": 1, "binding": 1, "reed-screen": 2},...{"turn": 4, "back": 4, "edge": 4, "approach": 4, "thaw": 4, "lane": 4, "bend": 4},...{"snow-ridge": 3, "snow-wing": 3, "snow-lip": 3},"yard": 3, "shed": 3, "row": 3, "fields": 3, "annex": 3, "kuri": 1, "kuri-door": 1, "wada-north": 4, "wada-ridge": 4, "courtyard": 3, "storehouse": 3, "vessels": 3, "cedar-close": 3, "shoji": 3, "temple": 1, "museum-wall": 3, "bays": 3, "above-lane": 3, "loom": 3, "street-house": 3, "plaster": 3}
    go(villageStops[name]??(name==='river'?0:4))
    presets1371.label(name)
    selected=-1;update()
    focus=target.slice()
    const [x,y,z]=eye.map((v,i)=>v-focus[i])
    orbit=Math.atan2(x,y);elev=Math.atan2(z,Math.hypot(x,y));zoom=Math.hypot(x,y,z)
    shotHome=[eye,target,["fork-arrival", "road-mirror", "fork-back", "fork-grove", "lane-return", "hut-door", "hut-front", "snow-forks", "north-stand", "winter-line", "net", "net-house", "mochi", "mochi-house", "windbreak", "paddy-gate", "north-bend", "field-return"].includes(name)||["side-road", "gable-pump", "pump-house", "west-turn", "runner", "grain-store", "lane-return", "field-junction", "fork-arrival", "road-mirror", "fork-back", "south-road", "persimmon", "kaki-house", "basket", "wicker-house", "fork-grove", "field-grove", "ditch"].includes(name)||["cedar-pair", "bend-return", "low-bend", "sled", "gable-pump", "pump-house", "side-road", "runner", "west-turn", "under-pines", "lane-return", "field-junction", "joiner", "joiner-bench", "grain-store", "rice-sacks"].includes(name)||["crossing", "long-banks", "from-west", "whole-street", "tree-line", "snow-fir", "cedar-pair", "south-bend", "bend-return", "pasture", "field-rail", "low-bend", "barrels", "hall", "sled", "straw"].includes(name)||["north-return", "upper-yard", "end-lane", "crossing", "snow-road", "long-banks", "from-west", "melt-edge", "whole-street", "paper-light", "covered-door", "engawa", "winter-tree", "persimmon", "tubs", "workshop", "cart", "tea"].includes(name)||["past-house", "alley-turn", "backwater", "yard-lane", "shed-walk", "north-return", "upper-yard", "end-lane", "water-end", "yards-above", "cut-bank", "byre-view", "toolshed", "firewood", "log-ends", "basket"].includes(name)||["gate-lane", "kuri-path", "porch-stone", "lane-back", "temple-steps", "canal-turn", "yard-turn", "canal-yard", "branch-wide", "entry-wide", "winter-foot", "reed-foot"].includes(name)||name==='edge'||name==='thaw'||["temple-way", "drain", "asphalt", "museum-road", "tracks-road", "runoff", "stream-road", "yukigakoi", "binding", "reed-screen"].includes(name)];flight.shot(...shotHome)
    camera.fov=name==='canopy'?70:360/Math.PI*Math.atan(18/(lens*Math.max(1,camera.aspect)))
    camera.updateProjectionMatrix()
    if(mode!=='aerial')switchMode('aerial')
    $('guide').hidden=true
    dirty=true
 }
// Camera shortcuts reuse the surveyed scene's existing named views.
 presets1371=(()=>{
    const menu=$('shotMenu'),toggle=$('shotToggle'),nav=$('shotNav')
    const buttons=new Map()
    const names=[]
    const groups=[["Северная улица", {"winter-line": "Вдоль улицы", "hut-front": "Дом за зеркалом", "hut-door": "Снегоступы", "net-house": "Сушилка с сетью", "mochi": "Ступа для моти", "snow-forks": "Снег на ветвях", "windbreak": "Плетень у поля"}], ["Развилка и дворы", {"road-mirror": "Дорожное зеркало", "persimmon": "Связки хурмы", "wicker-house": "Плетёные корзины", "pump-house": "Двор с насосом", "joiner-bench": "Верстак", "rice-sacks": "Мешки в амбаре", "sled": "Сани"}], ["От улицы к каналу", {"straw": "Снопы", "barrels": "Бочки", "cart": "Тележка", "paper-light": "Бумажный фонарь", "toolshed": "Сарай", "firewood": "Дрова", "canal-yard": "Двор у канала"}], ["Вада и долина", {"canopy": "Крыльцо Вада", "lantern": "Фонарь у входа", "thatch": "Соломенный свес", "water": "Берег пруда", "channel": "Вдоль канала", "river": "Река Сё", "valley-home": "Вся долина"}]]
    let current=null
    function close(refocus=false){
       menu.hidden=true
       toggle.setAttribute('aria-expanded','false')
       if(refocus)toggle.focus({preventScroll:true})
    }
    function label(name){
       current=buttons.has(name)?name:null
       for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key===current))
       $('shotName').textContent=buttons.get(current)?.textContent||''
       const at=names.indexOf(current)
       for(const [id,d] of [['shotPrev',-1],['shotNext',1]]){
          const next=names[(at<0?(d<0?names.length-1:0):(at+d+names.length)%names.length)]
          $(id).title=buttons.get(next).textContent
          $(id).onclick=()=>pick(next)
       }
    }
    function pick(name){
       close(menu.contains(document.activeElement))
       keys.clear()
       if(name==='valley-home'){
          leaveShot()
          focus=[0,-301,0];orbit=-.31;elev=.56;zoom=808
          selected=-1;home();update();label(name)
       }else waterView(name)
    }
    for(const [group,entries] of groups){
       const box=document.createElement('div')
       box.setAttribute('role','group');box.setAttribute('aria-label',group)
       const heading=document.createElement('strong')
       heading.textContent=group
       box.append(heading)
       for(const [key,title] of Object.entries(entries)){
          const b=document.createElement('button')
          b.type='button';b.textContent=title
          b.onclick=()=>pick(key)
          buttons.set(key,b);names.push(key);box.append(b)
       }
       menu.append(box)
    }
    toggle.onclick=()=>{
       if(!menu.hidden)return close()
       menu.hidden=false
       toggle.setAttribute('aria-expanded','true')
       const b=buttons.get(current)||buttons.values().next().value
       b.focus({preventScroll:true})
       b.scrollIntoView({block:'nearest'})
    }
    document.addEventListener('pointerdown',e=>{
       if(!menu.hidden&&!nav.contains(e.target))close()
    })
    document.addEventListener('focusin',e=>{
       if(!menu.hidden&&!nav.contains(e.target))close()
    })
    document.addEventListener('keydown',e=>{
       if(!menu.hidden){
          if(e.code==='Escape'){e.preventDefault();close(true)}
          else if(e.code==='KeyH')close()
       }
    })
    label(null)
    return {close,label}
 })()

 $('porch').onclick=()=>waterView('canopy')
 $('pond').onclick=()=>waterView('water')
 const view=location.hash.slice(1)
 const snowy={snowfall:'snowfall','snow-eave':'thatch','snow-pond':'water'}
 if(Object.hasOwn(snowy,view)){
    $('sun').value=35;$('snowfall').value=72;lighting();waterView(snowy[view])
 }else if(Object.hasOwn(waterViews,view)){
    $('sun').value=100;$('snowfall').value=0;lighting();waterView(view)
 }
 if(view==='upper-street'||view==='west-road'){
   toLane('canal-path');distance=view==='west-road'?119.3:66.96;update()
   $('sun').value=100;$('snowfall').value=0;lighting();$('guide').hidden=true
 }else if(Object.hasOwn(walks,view)){
   toLane(view)
   if(view==='canal-path'||view==='temple-yard'||!walks[view].key){
     $('sun').value=100;$('snowfall').value=0;lighting();$('guide').hidden=true
   }
 }
 if(view==='snow'||view==='day'||view==='blue'){
    go(3);distance=811.46;selected=-1;pitch=.025;yaw=0
    $('sun').value=view==='day'?100:35
    $('snowfall').value=view==='snow'?56:0
    lighting();switchMode('walk');$('guide').hidden=true
 }
 if(view==='roof-slide')avalanche.play(true)
 if(view==='after-slide')avalanche.pose(2.1)
 if(view==='lantern'){$('sun').value=35;lighting()}
 const nightViews={night:'cover',blizzard:'snowfall','night-pond':'water'}
 if(Object.hasOwn(nightViews,view)){
    $('sun').value=0;$('snowfall').value=view==='blizzard'?100:56
    lighting();waterView(nightViews[view])
 }
 if(view==='plan')switchMode('plan')
 if(view==='bridge'){go(0);switchMode('walk')}
 if(view==='street'){go(3);switchMode('walk')}
 if(view==='to-temple'||view==='cross-walk'||view==='sole'){
    const sole=view==='sole'
    go(sole?4:3)
    if(!sole){
       reverse130=true
       $('progress').max=D.spur.museum.station-D.marks[2]
       $('progress').setAttribute('aria-label','От музея к храму Myōzen-ji')
    }
    distance=sole?903.78:view==='cross-walk'?428:D.spur.museum.station
    selected=-1;pitch=sole?0:-.11;yaw=0
    $('sun').value=100;$('snowfall').value=0
    lighting();switchMode('walk');$('guide').hidden=true
 }
 if(view==='lane-walk'||view==='turn-walk'){
    go(4);distance=view==='lane-walk'?897.3:932.4;selected=-1;pitch=-.19;yaw=0
    $('sun').value=100;$('snowfall').value=0
    lighting();switchMode('walk');$('guide').hidden=true
 }
 if(view==='wada'){go(4);switchMode('walk')}
 if(view==='lookout'){go(6);switchMode('walk')}
// Partition large opaque, stationary ENU meshes only after all edits.
// No new vertices. Each camera, including both reflections and the sun,
// tests the complete bounds of each cell, including crossing triangles.
function tiles1371(T,world,inspect){
 const sizes=new Map([['DEM',600],['snow128',116],['slush',166],['drift',180],['paving',205]])
 for(const obj of [...world.children]){
   const cell=sizes.get(obj.name)
   if(!cell||!obj.isMesh||obj.material.transparent||!obj.visible)continue
   const g=obj.geometry,p=g.attributes.position.array,idx=g.index?.array
   const count=idx?.length??p.length/3
   if(count<210000||g.groups.length||g.drawRange.count!==Infinity)continue
   const buckets=new Map(),lookup=new Uint16Array(count/3)
   const groups=[]
   for(let j=0;j<count;j+=3){
     const i=3*(idx?idx[j]:j)
     const key=Math.floor(p[i]/cell)*65536+Math.floor(p[i+1]/cell)
     let group=buckets.get(key)
     if(!group){
        group={id:groups.length,count:0,offset:0,bounds:new T.Box3()}
        buckets.set(key,group);groups.push(group)
     }
     group.count+=3
     lookup[j/3]=group.id
   }
   if(groups.length<2||groups.length>128)continue
   for(const group of groups)group.indices=new Uint32Array(group.count)
   for(let j=0;j<count;j+=3){
     const group=groups[lookup[j/3]],{min,max}=group.bounds
     for(let q=j;q<j+3;q++){
       const i=idx?idx[q]:q,k=3*i,x=p[k],y=p[k+1],z=p[k+2]
       group.indices[group.offset++]=i
       min.x=Math.min(x,min.x);min.y=Math.min(y,min.y);min.z=Math.min(z,min.z)
       max.x=Math.max(x,max.x);max.y=Math.max(y,max.y);max.z=Math.max(z,max.z)
     }
   }
   const parts=[]
   for(const {bounds,indices} of groups){
     const part=new T.BufferGeometry()
     for(const key in g.attributes)part.setAttribute(key,g.attributes[key])
     part.setIndex(new T.BufferAttribute(indices,1))
     part.boundingBox=bounds
     part.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
     part.boundingSphere.radius+=.002
     const mesh=new T.Mesh(part,obj.material)
     mesh.name=obj.name;mesh.castShadow=obj.castShadow;mesh.receiveShadow=obj.receiveShadow
     mesh.renderOrder=obj.renderOrder
     world.add(mesh);parts.push(mesh)
   }
   inspect?.(obj,parts,lookup)
   world.remove(obj)
 }
}

 tracks27.prepare()
 tiles1371(T,world)
 if(view==='sole'){footView27=true;contacts27(900,distance);dirty=true}
 if(['tracks','tracks-repeat','tracks-covered','street-tracks','turn-tracks'].includes(view)){
    const street=view==='street-tracks',turn=view==='turn-tracks'
    chooseLine(street?'museum':turn?false:'porch')
    const aim=turn?937.99:tracks27.reference
    const from=turn?932:0,to=street?total:turn?944:11.6
    contacts27(from,to)
    if(view==='tracks-repeat'){tracks27.resetStride();contacts27(from,to)}
    if(view==='tracks-covered')tracks27.tick(3600,.56)
    const point=(d,dz)=>[...at(d).slice(0,2),roadZ(d)+dz]
    const eye=point(street?5.77:aim-1.12,1.56),target=point(street?3.96:aim+.18,-.014)
    distance=to;focus=target.slice();shotHome=[eye,target]
    flight.shot(eye,target)
    camera.fov=360/Math.PI*Math.atan(18/((street?27:32)*Math.max(1,camera.aspect)))
    camera.updateProjectionMatrix()
    $('sun').value=100;$('snowfall').value=0;$('showLine').checked=false
    lighting();switchMode('aerial');$('guide').hidden=true
    dirty=true
 }
 let last=performance.now()
 function frame(now){
    const elapsed=Math.max(0,(now-last)/1000),dt=Math.min(.1,elapsed);last=now
    const movingSnow=!document.hidden&&mode!=='plan'&&avalanche.tick(elapsed,audioScene,camera)
    const animate=climate.tick(elapsed)||movingSnow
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
