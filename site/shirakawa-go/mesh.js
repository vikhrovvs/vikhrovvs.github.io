// Metric display mesh, +E +N +U. Build in material batches with a deterministic seed.
function baseValley(T,world,D){
 const grid=D.grid, unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
 const height=new Int32Array(unpack(grid.z).buffer), water=unpack(grid.water),valid=unpack(grid.valid)
 const Z=i=>height[i]*.01+200, bit=(a,i)=>!!(a[i>>3]&(1<<(i&7)))
 const nx=grid.nx,ny=grid.ny,idx=(x,y)=>Math.round((x-grid.x0)/4)+nx*Math.round((y-grid.y0)/4)
 const ground=(x,y)=>{
   const u=(x-grid.x0)/4,v=(y-grid.y0)/4,i=Math.floor(u),j=Math.floor(v)
   if(i<0||j<0||i>=nx-1||j>=ny-1)return -40
   const k=i+j*nx,a=u-i,b=v-j
   return a+b<=1 ? Z(k)*(1-a-b)+Z(k+1)*a+Z(k+nx)*b :
   Z(k+nx+1)*(a+b-1)+Z(k+1)*(1-b)+Z(k+nx)*(1-a)
 }
 let seed=2412
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const mix=(a,b,t)=>a+(b-a)*t
 const land=new T.BufferGeometry(),vert=new Float32Array(nx*ny*3),shade=vert.slice(),indices=[]
 const tint=new T.Color()
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const k=j*nx+i,x=grid.x0+i*4,y=grid.y0+j*4,z=Z(k)
   vert.set([x,y,z],k*3)
   const slope=Math.hypot(Z(Math.min(height.length-1,k+1))-z,Z(Math.min(height.length-1,k+nx))-z)
   const tone=(.89+rnd()*.12)*(1-Math.min(.56,slope*.079))
   tint.set(0xe1eaf2).multiplyScalar(tone).toArray(shade,k*3)
   if(i<nx-1&&j<ny-1)indices.push(k,k+1,k+nx,k+nx,k+1,k+nx+1)
 }
 land.setIndex(indices);land.setAttribute('position',new T.BufferAttribute(vert,3));land.setAttribute('color',new T.BufferAttribute(shade,3))
 land.computeVertexNormals()
 const base=new T.Mesh(land,new T.MeshLambertMaterial({vertexColors:true}))
 base.name='DEM';base.receiveShadow=true;world.add(base)
 let hideOld=false
 const materials={},batches={},colors=new Map()
 function rgb(c){if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c)}
 function tri(key,c,p,q,r){
   if(hideOld)return
   const b=batches[key]??={verts:[],rgb:[]},color=rgb(c)
   b.verts.push(...p,...q,...r)
   for(let j=0;j<3;j++)b.rgb.push(color.r,color.g,color.b)
 }
 function quad(key,c,p,q,r,s){tri(key,c,p,q,r);tri(key,c,p,r,s)}
 function flush(){
   for(const [key,b] of Object.entries(batches)){
     if(!b.verts.length)continue
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(b.verts,3));g.setAttribute('color',new T.Float32BufferAttribute(b.rgb,3))
     g.computeVertexNormals()
     const m=materials[key]??=(key==='light'?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}):
              new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
     const o=new T.Mesh(g,m)
     o.name=key
     o.castShadow=['homes','forest','deck'].includes(key)
     o.receiveShadow=!['light','river'].includes(key)
     world.add(o)
     b.verts.length=0;b.rgb.length=0
   }
 }
 function strip(key,pts,w,c,z){
   let last=null
   for(let i=0;i<pts.length;i++){
     let [x,y]=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)]
     const d=w*.5/Math.max(.00001,Math.hypot(b[0]-a[0],b[1]-a[1]))
     const side=s=>{let u=x+s*(b[1]-a[1])*d,v=y-s*(b[0]-a[0])*d;return [u,v,z(u,v,i,s)]}
     const cur=[side(1),side(-1)]
     if(last)quad(key,c,last[0],cur[0],cur[1],last[1])
     last=cur
   }
 }
 const cut=pts=>T.ShapeUtils.triangulateShape(pts.map(([x,y])=>new T.Vector2(x,y)),[])
 const line=(p,q,t)=>p.map((v,k)=>mix(v,q[k],t))
 function fill(key,poly,c,z){
   const p=poly.slice()
   if(p.length>2&&p.at(-1)[0]===p[0][0]&&p.at(-1)[1]===p[0][1])p.pop()
   const vs=p.map(([x,y])=>[x,y,z(x,y)])
   for(const face of cut(p))tri(key,c,...face.map(i=>vs[i]))
 }
 for(const field of D.fields){
    const p=field.p.concat([field.p[0]])
    const pts=[]
    for(let i=1;i<p.length;i++){
      const n=Math.ceil(Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])/2.3)
      for(let j=0;j<n;j++)pts.push(line(p[i-1],p[i],j/n))
    }
    pts.push(p.at(-1))
    strip('bund',pts,.64,0xa9bbc7,(x,y)=>ground(x,y)+.118)
 }
 for(const p of D.ponds)if(!(p.id in D.detail.ponds))fill('pond',p.p,0x356475,(x,y)=>ground(x,y)+.24)
 const profile=[[-950,-12.2],[-800,-13.7],[-610,-16.3],[-440,-17.5],[-310,-19.5],[-120,-21.5],[0,-23.6],[180,-25.5],[405,-27.5],[670,-29.4],[950,-31.2]]
 function level(y){
   let i=1;while(i<profile.length-1&&y>profile[i][0])i++
   const [a,u]=profile[i-1],[b,v]=profile[i]
   return mix(u,v,(y-a)/(b-a))
 }
 for(const f of D.river){
    const points=f.p.slice(0,-1)
    function wet(a,b,c,depth){
       const lo=Math.min(a[1],b[1],c[1]),hi=Math.max(a[1],b[1],c[1])
       if(hi-lo>42&&depth<5){
          const ab=line(a,b,.5),ac=line(a,c,.5),bc=line(b,c,.5)
          wet(a,ab,ac,depth+1);wet(b,bc,ab,depth+1);wet(c,ac,bc,depth+1);wet(ab,bc,ac,depth+1)
       }else tri('river',0x24586a,...[a,b,c].map(([x,y])=>[x,y,level(y)+.14]))
    }
    for(const t of cut(points))wet(...t.map(i=>points[i]),0)
 }
 for(const f of D.streams)strip('stream',f.p,3.8,0x2a5b74,(x,y)=>ground(x,y)+.18)
 const bridge=D.roads.find(f=>f.id===26828141).p,ends=[bridge[0],bridge.at(-1)]
 const za=ground(...ends[0])+.22,zb=ground(...ends[1])+.22
 function deck(t){return mix(za,zb,t)+1.15*Math.sin(t*Math.PI)}
 flush()
 const shells=[]
 // Clip the actual footprint triangles against the ridge. No replacement bounding boxes.
 for(let h of D.buildings){
   hideOld=h.id===236248680
   if(h.custom&&!hideOld)continue
   if(hideOld)h={...h,steep:false}
   const a=h.ridge_deg*Math.PI/180,nx=-Math.sin(a),ny=Math.cos(a),[cx,cy]=h.center
   const side=p=>(p[0]-cx)*nx+(p[1]-cy)*ny
   const z=ground(cx,cy)+riseAtHouse(h),floor=z+.3
   const stories=h.steep||h.area<80||rnd()<.45?1:2
   const high=stories*2.7+.45,slope=h.steep?1.22:Math.min(.33,5/h.width)
   const top=p=>floor+high+slope*Math.max(0,h.width/2-Math.abs(side(p)))
   const panel=h.steep?0x39271f:[0x64493c,0x846857,0x584239,0x68544d,0x98846f][Math.floor(rnd()*5)]
   const pts=h.p,roof=p=>[...p,top(p)+.42]
   for(const t of cut(pts))for(const s of [-1,1]){
     const q=[]
     for(let k=0;k<3;k++){
       const u=pts[t[k]],v=pts[t[(k+1)%3]],d=side(u)*s,e=side(v)*s
       if(d>=0)q.push(u)
       if((d<0)!==(e<0))q.push(line(u,v,d/(d-e)))
     }
     for(let j=2;j<q.length;j++)tri('homes',0xe8f0fa,roof(q[0]),roof(q[j-1]),roof(q[j]))
   }
   const winding=Math.sign(pts.reduce((a,[x,y],i)=>{const q=pts[(i+1)%pts.length];return a+x*q[1]-q[0]*y},0))
   const windows={}
   if(!hideOld&&h.distance<38)shells.push({h,top,winding,side,stories,high,floor,panel,windows})
   for(let k=0;k<pts.length;k++){
     const u=pts[k],v=pts[(k+1)%pts.length],dx=v[0]-u[0],dy=v[1]-u[1],len=Math.hypot(dx,dy)
     if(len<.1)continue
     const point=(t,h,d=0)=>[u[0]+dx*t+winding*dy/len*d,u[1]+dy*t-winding*dx/len*d,floor+h]
     const panelAt=(l,r,b,t,d,c,key='homes')=>quad(key,c,point(l,b,d),point(r,b,d),point(r,t,d),point(l,t,d))
     const mid=side(u)*side(v)<0?side(u)/(side(u)-side(v)):0
     for(const [l,r] of (mid?[[0,mid],[mid,1]]:[[0,1]])){
        const hl=top(line(u,v,l))-floor,hr=top(line(u,v,r))-floor
        quad('homes',panel,point(l,-4),point(r,-4),point(r,hr),point(l,hl))
        for(const [offset,c] of [[-.23,h.steep?0x3c2b21:0x343136],[.09,0xdbe6ee]]){
           let ht=offset<0?.32:.33
           quad('homes',c,point(l,hl+offset,.12),point(r,hr+offset,.12),point(r,hr+offset+ht,.12),point(l,hl+offset+ht,.12))
        }
        quad('homes',0xe7eef4,point(l,hl+.42),point(r,hr+.42),point(r,hr+.42,.12),point(l,hl+.42,.12))
        quad('homes',0x392e2b,point(l,hl-.23),point(r,hr-.23),point(r,hr-.23,.12),point(l,hl-.23,.12))
     }
     if(len<2)continue
     for(let fl=0;fl<stories;fl++){
       let count=Math.max(1,Math.floor(len/2.1))
       panelAt(0,1,fl*2.7+2.35,fl*2.7+2.53,.036,0x302724)
       for(let j=0;j<count;j++){
         const l=(j+.114)/count,r=(j+.886)/count,b=.72+fl*2.7
         panelAt(j/count,j/count+.105/len,-1,high,.023,0x342826)
         if(rnd()<.18)continue
         if(h.distance<38)windows[k+'/'+fl+'/'+j]=true
         const light=rnd()<.31
         panelAt(l,r,b,b+1.29,.041,light?(rnd()<.5?0xffb16a:0xffda92):0x27323b,light?'light':'homes')
         for(let m=1;m<=4;m++){const v=l+(r-l)*m/5;panelAt(v,v+.046/len,b,b+1.29,.056,0x2d2623)}
         panelAt(l,r,b+.72,b+.786,.063,0x302721)
         panelAt(l,r,b-.14,b,.064,0x49332b)
       }
     }
     if(h.steep&&mid>.25&&mid<.75&&len>5){
       for(const k of [-1,1]){
         let t=mid+k*1.04/len
         panelAt(t-.73/len,t+.73/len,high+.35,high+1.48,.032,k===-1?0xffb966:0x1d2122,k===-1?'light':'homes')
         panelAt(t-.04/len,t+.04/len,high+.35,high+1.48,.05,0x39261e)
       }
     }
   }
 }
 flush()
 hideOld=false
 // Survey background. Avoid putting trees across the route or houses.
 const reserved=new Set()
 const key=(x,y)=>Math.floor(x/4)*10000+Math.floor(y/4)
 for(const r of D.roads)for(const p of r.p)reserved.add(key(...p))
 for(const h of D.buildings){
   const [x,y]=h.center
   for(let i=-h.length*.7;i<=h.length*.7;i+=3)for(let j=-h.length*.7;j<=h.length*.7;j+=3)reserved.add(key(x+i,y+j))
 }
 const trees=[]
 function pine(x,y,z,h){
   trees.push([x,y,z,h])
   const a=rnd()*6.28,levels=h>10?4:3,c=rnd()<.5?0x253d41:0x334950
   for(let l=0;l<levels;l++){
      let r=h*(.206-l*.041),b=z+h*(.08+l*.197)
      const peak=[x,y,b+h*(.37+rnd()*.09)],ring=[]
      for(let j=0;j<5;j++)ring.push([x+r*Math.cos(a+j*1.257+l),y+r*Math.sin(a+j*1.257+l),b+rnd()*.075*h])
      for(let j=0;j<5;j++){
         const p=ring[j],q=ring[(j+1)%5]
         tri('forest',c,p,q,peak)
         if(l===levels-1||rnd()<.61){
           let u=line(p,peak,.22+rnd()*.28),v=line(q,peak,.21+rnd()*.25)
           u[2]+=.14;v[2]+=.14
           tri('forest',0xb7c9d6,u,v,[x,y,peak[2]+.2])
         }
      }
   }
 }
 for(let i=0;i<(D.compact?9500:29500);i++){
    let x=rnd()*1710-855,y=rnd()*1690-900,z=ground(x,y)
    if(z<4&&x>-285&&x<248&&y<140&&y>-811)continue
    if(z<1||bit(water,idx(x,y)))continue
    if(x>-480&&x<470&&y<530){
      let avoid=false
      for(let j=-2;j<=2;j++)for(let l=-2;l<=2;l++)if(reserved.has(key(x+j*4,y+l*4)))avoid=true
      if(avoid)continue
    }
    if(Math.hypot(x-140,y-125)<28)continue
    pine(x,y,z-1.6,7+rnd()*12)
    if(i%1800===0)flush()
 }
 flush()
 // Small garden clusters. Keep clearance on the paths and across the bridge.
 for(let j=0;j<2150;j++){
    const x=rnd()*496-258,y=rnd()*870-781,z=ground(x,y)
    if(z< -13||z>11||reserved.has(key(x,y))||bit(water,idx(x,y)))continue
    if(D.roads.some(r=>r.p.some(([u,v])=>Math.abs(u-x)<4.4&&Math.abs(v-y)<4.4)))continue
    if(x>64&&x<154&&y>-255&&y< -162)continue
    if(Math.sin(x*.116)+Math.sin(y*.066)<.75&&x> -140)continue
    pine(x,y,z-.32,3.8+rnd()*6)
 }
 flush()
 const corrections=new Map(grid.corrections)
 for(let i=0;i<(D.compact?2700:8500);i++){
    const x=rnd()*1650-825,y=-900-rnd()*995,z=ground(x,y)
    if(z<4||bit(water,idx(x,y)))continue
    pine(x,y,z-1.6,8+rnd()*14)
    if(i%1800===0)flush()
 }
 flush()
 return {shells,ground,deck,trees,materials,level,valid:(x,y)=>bit(valid,idx(x,y))&&!bit(water,idx(x,y)),
         correction:(x,y)=>corrections.get(idx(x,y))}
}

// R1.6 display layer, local E/N/U metres. Designed dimensions are separate from interpreted fabric.
export function landscape(T,world,D){
 const cfg=D.detail, bridge=cfg.bridge, W=cfg.wada
 const env=baseValley(T,world,D),{ground,materials}=env
 const {sin,cos,hypot,PI,abs,max,min,ceil,floor}=Math
 const mix=(a,b,t)=>a+(b-a)*t,clamp=x=>max(0,min(1,x))
 const lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t))
 const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i])
 const vec=(a,b)=>a.map((v,i)=>b[i]-v)
 const unit=v=>v.map(x=>x/max(1e-8,hypot(...v)))
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 let seed=cfg.seed
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const pick=a=>a[floor(rand()*a.length)]
 const snow=0xe6eef7,ice=0xb3cad5,cedar=0x523427,dark=0x302320,metal=0x494442
 const boards=[0x724833,0x684533,0x674031,0x593626,0x78523b,0x5e3a2a]
 const straw=[0x88603a,0x644029,0x9b7045,0x59351d,0x75502e]
 let skipGarden=false
 const batches=new Map(),colors=new Map()
 function tri(key,c,p,q,r,hard29=false){
   if(skipGarden||D.skipEave)return
   if(!batches.has(key))batches.set(key,{v:[],c:[]})
   const b=batches.get(key)
   if(key==='paving')(b.hard29??=[]).push(+hard29)
   if(!colors.has(c))colors.set(c,new T.Color(c).toArray())
   const color=colors.get(c)
   b.v.push(...p,...q,...r);b.c.push(...color,...color,...color)
 }
 function quad(k,c,a,b,d,e,hard29=false){tri(k,c,a,b,d,hard29);tri(k,c,d,e,a,hard29)}
 function flush(){
   for(const [key,b] of batches){
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(b.v,3))
     g.setAttribute('color',new T.Float32BufferAttribute(b.c,3))
     if(b.hard29)g.userData.hard29=Uint8Array.from(b.hard29)
     g.computeVertexNormals()
     if(['powder','drift','mantle'].includes(key)){
       average1371(g,key==='drift')
     }
     if(key==='bankRock'){
       const p=g.attributes.position
       const levels=new Float32Array(p.count)
       for(let j=0;j<p.count;j++){
          const x=p.getX(j),y=p.getY(j)
          levels[j]=x<0?env.level(y)+.14:y> -229.48?
            (x>112?D.detail.ponds[586014673]:D.detail.ponds[662319024]):ground(x,y)+.066
       }
       g.setAttribute('waterline',new T.BufferAttribute(levels,1))
     }
     const m=materials[key]??=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
     const o=new T.Mesh(g,m);o.name=key;o.castShadow=o.receiveShadow=true;world.add(o)
   }
   batches.clear()
 }
 const up=[0,0,1]
 // A square section timber or a tapered cable, with actual end faces.
 function rod(k,c,p,q,r,n=4,r2=r){
   const axis=unit(vec(p,q)),u=unit(cross(axis,abs(axis[2])>.94?[1,0,0]:up)),v=cross(axis,u)
   let a,b,first,last
   for(let j=0;j<=n;j++){
     const t=(j+.5)*2*PI/n,dir=add(u.map(x=>x*cos(t)),v,sin(t))
     const x=add(p,dir,r),y=add(q,dir,r2)
     if(j){quad(k,c,a,x,y,b);if(j>1&&j<n){tri(k,c,first,x,a);tri(k,c,last,b,y)}}
     else{first=x;last=y}
     a=x;b=y
   }
 }
 function block(k,c,P,x0,x1,y0,y1,z0,z1){
   const p=[P(x0,y0,z0),P(x1,y0,z0),P(x1,y1,z0),P(x0,y1,z0)]
   const q=[P(x0,y0,z1),P(x1,y0,z1),P(x1,y1,z1),P(x0,y1,z1)]
   quad(k,c,...q);quad(k,c,...p.slice().reverse())
   for(let i=0;i<4;i++){let j=(i+1)%4;quad(k,c,p[i],p[j],q[j],q[i])}
 }
 function lump(k,c,p,w,d,h,n=9){
   if(k==='snow')k='powder'
   let prev
   const cap=add(p,up,h),base=add(p,up,-h*.83)
   for(const a of [-.54,.18,.77,1.21]){
     const ring=[]
     for(let i=0;i<n;i++){
       const t=i*2*PI/n,r=cos(a)*(1+.09*sin(t*3+p[0])+.035*cos(p[1]+a*7-t))
       ring.push(add(p,[cos(t)*w*r,sin(t)*d*r,h*(sin(a)+.082*sin(t*2+p[1])*cos(a))]))
     }
     for(let i=0;i<n;i++){
       const j=(i+1)%n
       if(prev)quad(k,c,prev[i],prev[j],ring[j],ring[i])
       else tri(k,c,base,ring[j],ring[i])
       if(a>1)tri(k,c,cap,ring[i],ring[j])
     }
     prev=ring
   }
 }
 const br=D.roads.find(f=>f.id===bridge.id)
 const start=br.p[0],end=br.p.at(-1),length=hypot(...vec(start,end))
 const axis=unit(vec(start,end)),approach=(length-bridge.length)/2
 const seat=(length-bridge.span)/2,sag=bridge.span/bridge.span_sag
 const frac=s=>clamp((s-seat)/bridge.span)
 const zAt=s=>mix(...cfg.seats,frac(s))-4*sag*frac(s)*(1-frac(s))
 function deck(t){
    const s=clamp(t)*length
    return zAt(s)
 }
 const widthAt=(s,width)=>.5*mix(width[0],width[1],(2*frac(s)-1)**2)
 const B=(s,w,h)=>[start[0]+s*axis[0]-w*axis[1],start[1]+s*axis[1]+w*axis[0],zAt(s)+h]
 const rail=(s,sign,h)=>B(s,sign*(widthAt(s,bridge.clear_m)+.047),h)
 for(let i=0;i<224;i++){
   const a=i/224*length,b=(i+1)/224*length
   const gap=(a+b)/2<approach||(a+b)/2>length-approach
   const P=(u,s,z)=>B(u,s*(gap?2:widthAt(u,bridge.slab_m)),z)
   quad('slab',gap?0x848786:0x807e79,P(a,-1,0),P(b,-1,0),P(b,1,0),P(a,1,0))
   const bottom=-bridge.thickness
   quad('slab',0x73706a,P(a,1,bottom),P(b,1,bottom),P(b,-1,bottom),P(a,-1,bottom))
   for(const s of [-1,1]){
     quad('slab',0x8e8477,P(a,s,bottom),P(b,s,bottom),P(b,s,0),P(a,s,0))
     const edge=(u,w,z)=>B(u,s*(widthAt(u,bridge.slab_m)-w),z)
     const q=u=>.23+.065*sin(u*1.25+s)+.04*sin(u*4.4)
     quad('snow',snow,edge(a,0,.03),edge(a,q(a),.045),edge(b,q(b),.045),edge(b,0,.03))
   }
 }
 for(const s of [-1,1]){
   const count=54,post=0x5c3b2b
   for(let j=0;j<=count;j++){
     const a=approach+j*bridge.length/count,b=a+bridge.length/count
     rod('iron',post,rail(a,s,0),rail(a,s,1.15),.056,8)
     rod('iron',post,rail(a,s,.01),rail(a,s,.105),.101,8)
     if(j===count)continue
     for(let i=1;i<=4;i++){
       const z=.015+i*.224
       rod('iron',0x1e1e1c,rail(a,s,z),rail(b,s,z),.012,7)
       rod('iron',0x402e25,rail(a-.085,s,z),rail(a+.085,s,z),.024,7)
     }
     rod('iron',0x483e33,rail(a,s,1.1),rail(b,s,1.1),.061,8)
     rod('snow',snow,rail(a,s,1.157),rail(b,s,1.157),.047,6)
     if(j%3===0)rod('joint',0x56514e,rail(a,-1,.003),rail(a,1,.003),.011)
   }
 }
 for(const s of [approach,length-seat]){
   block('slab',0x756f67,B,s,s+5,-2,2,-6,-bridge.thickness)
   for(const side of [-1,1]){
     const w=side*1.82
     block('stone',0x645f55,B,s,s+.65,w-.18,w+.18,0,1.18)
     block('snow',snow,B,s-.04,s+.69,w-.22,w+.22,1.18,1.27)
   }
 }
 flush()
 // Packed road surfaces and banks. Clearance masks exclude crossings, ponds and buildings.
 for(const road of D.roads){
   if(road.id===br.id)continue
   const retired=road.id===236248804||road.id===236248800
   if(retired&&!D.collect129)continue
   const pts=road.p,n=pts.length,width=road.width
   const hard29=!['footway','path','steps'].includes(road.kind)
   const za=ground(...pts[0]),zb=ground(...pts.at(-1))
   function sample(i,w,h){
     const p=pts[i],v=unit(vec(pts[max(0,i-1)],pts[min(n-1,i+1)]))
     const x=p[0]-v[1]*w,y=p[1]+v[0]*w
     const z=road.bridge?mix(za,zb,i/(n-1)):ground(x,y)
     return [x,y,z+.124+h]
   }
   const big=width>3.5,roadway=big?0x606468:width<2?0x98a4a9:0x777e81
   const edges=big?[-.5,-.455,-.39,-.32,-.23,-.16,-.1,0,.1,.16,.23,.32,.39,.455,.5]:[-.5,-.36,0,.36,.5]
   for(let i=1;i<n;i++){
     function point(j,k){
       const w=edges[k],a=abs(w)
       return sample(j,w*roadWidth(road,pts[j],w)+(a===.5||!big?0:.026*sin(j*.36)),.022*(1-2*a)-((a>=.16&&a<=.23)?.012:0))
     }
     if(!road.bridge)for(const e of [0,edges.length-1]){
       const a=point(i-1,e),b=point(i,e)
       quad(retired?'retired129':'paving',0x9aa3a7,a,b,add(b,up,-.42),add(a,up,-.42),hard29)
     }
     for(let k=1;k<edges.length;k++){
       const side=abs(edges[k]+edges[k-1])/2
       const color=side>.45?0xb7c0c5:big&&side>.16&&side<.23?0x515457:roadway
       quad(retired?'retired129':'paving',road.id===984794589?0xabb7bd:color,point(i-1,k-1),point(i,k-1),point(i,k),point(i-1,k),hard29)
     }
   }
 }
 flush()
 const roofs=[],screens=[]
 // Individual gassho frames. Local x is across the ridge, y north along the ridge.
 for(const h of D.buildings){
   if(h.distance>46)continue
   seed=(h.id^cfg.seed)>>>0
   const [cx,cy]=h.center,z=ground(cx,cy)+riseAtHouse(h),a=h.ridge_deg*PI/180
   const P=(x,y,d)=>[cx+x*sin(a)+y*cos(a),cy-x*cos(a)+y*sin(a),z+d]
   const bar=(c,p,q,w,k='wood')=>rod(k,c,P(...p),P(...q),w)
   const box=(c,x,X,y,Y,b,t,k='wood')=>block(k,c,P,x,X,y,Y,b,t)
   const hero=h.id===W.id,near=h.distance<15||hero
   if(!h.custom){
     // Retain the actual irregular walls and align timber sills and corner posts to them.
     if(h.distance>=26)continue
     const pts=h.p
     for(let i=0;i<pts.length;i++){
       let u=pts[i],v=pts[(i+1)%pts.length],len=hypot(...vec(u,v))
       if(len<2.8)continue
       const base=[...u,ground(...u)-.12]
       rod('wood',dark,base,[...u,z+2.99],.112)
       rod('wood',pick(boards),[...u,z+.78],[...v,z+.78],.082)
       if(!near)continue
       const n=ceil(len/.94)
       for(let j=0;j<n;j++){
         const p=lerp(u,v,j/n)
         if(rand()<.19)continue
         rand();rand();rand()
       }
       const along=unit(vec(u,v)),side=(u[0]-cx)*along[1]-(u[1]-cy)*along[0]>0?1:-1
       const F=(l,out,b)=>[u[0]+l*along[0]+side*out*along[1],u[1]+l*along[1]-side*out*along[0],z+b]
       for(let j=0;j<len;j+=.165)
         quad('wood',pick(boards),F(j,.05,.22),F(min(j+.154,len),.05,.22),F(min(j+.154,len),.05,.92),F(j,.05,.92))
       if(len>5){
         const e=.71
         rod('iron',metal,F(.23,e,2.79),F(.23,e,.14),.061,7)
         for(let j=.1;j<len;j+=.71)rod('wood',dark,F(j,0,3),F(j,e,2.74),.069)
       }
     }
     continue
   }
   const L=(hero?W.length:h.length-1.08)/2,A=(hero?W.width:h.width-1.04)/2
   const H=hero?3.62:3.1+rand()*.45, R=hero?7.68:A+.74,Y=hero?12.26:L+.76
   const pitch=hero?1.32:1.13+rand()*.26,peak=H+R*pitch,depth=hero?.77:.52
   roofs.push({h,P,L,A,H,R,Y,pitch,peak,depth,hero,near})
   const base=.46
   box(0x5c534b,-A,A,-L,L,-2,base,'stone')
   box(0x422f23,-A,A,-L,L,base,H)
   for(const s of [-1,1]){
     const y=s*L
     tri('wood',dark,P(-A,y,H),P(A,y,H),P(0,y,peak))
     const eave=peak-A*pitch
     quad('wood',dark,P(s*A,-L,H),P(s*A,L,H),P(s*A,L,eave),P(s*A,-L,eave))
     for(const sign of [-1,1])tri('wood',dark,P(sign*A,y,H),P(sign*A,y,eave),P(0,y,peak))
     // Gable planks, floor beams and two tiers of attic lights.
     const planks=ceil(A*2/(near?.185:.34))
     const front=(x,h,d=.03)=>P(x,y+s*d,h)
     for(let i=0;i<planks;i++){
       const x=A*(2*i/planks-1),q=A*(2*(i+1)/planks-1)-.012
       quad('wood',pick(boards),front(x,base),front(q,base),front(q,peak-abs(q)*pitch),front(x,peak-abs(x)*pitch))
     }
     for(const b of [base,2.77,H,H+2.47,H+4.8]){
       const w=min(A,(peak-b)/pitch-.12)
       if(w>0)rod('wood',dark,front(-w,b,.12),front(w,b,.12),.15)
     }
     function lattice(Q,mid,w,b,t,lit){
       let l=mid-w/2,r=mid+w/2
       quad(lit?'light':'glass',lit?pick([0xe4a968,0xc17b4e,0xffdb94]):pick([0x27323a,0x354148,0x1d2528]),Q(l,b,.09),Q(r,b,.09),Q(r,t,.09),Q(l,t,.09))
       for(const y of [b,t])rod('wood',dark,Q(l-.07,y,.15),Q(r+.07,y,.15),.067)
       for(let i=0;i<=6;i++){
         const x=mix(l,r,i/6)
         rod('wood',i%3?cedar:dark,Q(x,b,.13),Q(x,t,.13),i%3?.016:.044)
       }
       for(const f of [.33,.67])rod('wood',cedar,Q(l,mix(b,t,f),.14),Q(r,mix(b,t,f),.14),.02)
       rod('snow',snow,Q(l,b+.06,.165),Q(r,b+.06,.165),.035)
     }
     for(const [b,n] of [[1.03,4],[H+.5,3],[H+2.92,2]]){
       const w=min(A*1.76,(peak-b-1.38)*1.48/pitch)
       if(w<1.6)continue
       for(let i=0;i<n;i++)lattice(front,((i+.5)/n-.5)*w,w/n*.82,b,b+1.24,rand()<.31)
     }
     if(h.id!==236248680||s<0){
     const wall=(v,b,d=.035)=>P(s*(A+d),v,b)
     const bays=max(3,Math.round(2*L/1.86)),bay=2*L/bays
     for(let j=0;j<=bays;j++){
       const u=-L+bay*j
       rod('wood',dark,wall(u,base,.09),wall(u,H,.09),.126)
       if(j===bays)break
       const entry=j===(hero&&s===-1?4:floor(bays*.33)),lit=rand()<.31
       for(let k=0;k<8;k++){
         const l=u+bay*k/8,r=l+bay/8-.012
         quad('wood',pick(boards),wall(l,base),wall(r,base),wall(r,H),wall(l,H))
       }
       if(entry||rand()>.21)lattice(wall,u+bay/2,bay-.26,entry?.56:1.04,2.56,lit)
       if(entry){
         for(let k=0;k<3;k++){
           const p=s*(A+.12+k*.31)
           box(0x6a6158,p-.38,p+.38,u-.08,u+bay+.08,-.32,.48-k*.14,'stone')
         }
       }else if(near&&rand()<.48){
         const Q=(v,t)=>wall(v,.29+t*1.68,.64-t*.4)
         screens.push({Q,u,bay,h,s})
         quad('screen',pick([0x84959c,0x758895,0xadb4b5]),Q(u,0),Q(u+bay,0),Q(u+bay,1),Q(u,1))
         for(let k=0;k<=8;k++)rod('iron',0x72828c,Q(u+bay*k/8,0),Q(u+bay*k/8,1),.012)
         for(const t of [.17,.65,1])rod('wood',0x946849,Q(u,t),Q(u+bay,t),.047)
       }
     }
     for(const b of [base,2.71,H-.12])rod('wood',dark,wall(-L,b,.14),wall(L,b,.14),.134)
     // Low peripheral eaves project beyond the main thatch.
     const E=(v,t,b)=>wall(v,H-.44-t*.43+b,t*(hero?1.58:1.02))
     for(const [b,c,k] of [[0,0x323535,'iron'],[.15,snow,'snow']])
       quad(k,c,E(-L-.5,0,b),E(L+.5,0,b),E(L+.5,1,b),E(-L-.5,1,b))
     quad('wood',cedar,E(-L-.5,1,0),E(L+.5,1,0),E(L+.5,1,.15),E(-L-.5,1,.15))
     for(let j=-L;j<L;j+=.63)rod('wood',cedar,E(j,0,-.08),E(j,1,-.08),.068)
     }
     // Solid thatch, overhang, uneven snow and visible reeds at the eave.
     const roof=(u,v,b=0)=>P(s*u*R,v,peak-u*R*pitch+b)
     const cap=(u,v)=>{
       const melt=clamp(.24+.63*sin(v*1.14+u*3)+.36*cos(v*4+u*13)+.29*sin(v*7-u*34))
       const cut=clamp((u-.71)*3.45)*melt
       if(h.id===236248680&&s===1){
         const edge=clamp((u-.79)/.21)*clamp((Y-Math.abs(v))/.43)
         const gap=(y,d)=>Math.exp(-(((v-y)/d)**2))
         const loss=.52*gap(-5.7,.82)+.24*gap(-7.3,.46)+.34*gap(1.42,1.13)+.58*gap(5.62,.43)+.28*gap(7.21,.36)
         const pull=edge*(.098+loss+.052*sin(v*4.6)+.036*cos(v*19))
         return roof(u-cut*.026-pull/R,v,depth+.36+.05*sin(v*1.71+u*5)+.06*cos(v*3.1-u*8)+.045*sin(v*6)*u+.085*sin(v*.87+u*14)-cut*.14)
       }
       return roof(u-cut*.026,v,depth+.36+.06*sin(v*1.71+u*5)+.042*cos(v*3.1-u*8)+.045*sin(v*6)*u+.085*sin(v*.87+u*14)-cut*.14)
     }
     quad('reed',0x3e291c,roof(0,-Y),roof(0,Y),roof(1,Y),roof(1,-Y))
     for(const y of [-Y,Y]){
       quad('reed',0x66442a,roof(0,y),roof(1,y),roof(1,y,depth),roof(0,y,depth))
       rod('wood',dark,roof(.015,y,-.04),roof(.99,y,-.04),.13)
       for(let j=0;j<(near?96:32);j++){
         const t=rand()
         rod('reed',pick(straw),roof(t,y,.02),roof(t+.013,y,depth*.94),.03)
       }
     }
     const n=hero?105:near?47:23,m=hero?32:near?18:9
     for(let i=0;i<n;i++){
       const v=mix(-Y,Y,i/n),v1=mix(-Y,Y,(i+1)/n)
       quad('reed',pick(straw),roof(1,v),roof(1,v1),roof(1,v1,depth),roof(1,v,depth))
       if(h.id===236248680&&s===1){
         const under=y=>{
           const p=cap(1,y),r=roof(1,y,depth)
           return [p[0],p[1],r[2]+pitch*hypot(p[0]-r[0],p[1]-r[1])]
         }
         quad('reed',0x604129,roof(1,v,depth),roof(1,v1,depth),under(v1),under(v))
         quad('snow',snow,under(v),under(v1),cap(1,v1),cap(1,v))
       }else if(!hero||s>0||!D.fullEave)quad('snow',snow,roof(1,v,depth),roof(1,v1,depth),cap(1,v1),cap(1,v))
       for(let j=0;j<m;j++){
         const t=j/m,t1=(j+1)/m
         if(!hero||s>0||!D.fullEave||j<26)quad('mantle',snow,cap(t,v),cap(t1,v),cap(t1,v1),cap(t,v1))
         if(i===0||i===n-1){
           const u=i?v1:v
           quad('snow',snow,roof(t,u,depth),roof(t1,u,depth),cap(t1,u),cap(t,u))
         }
       }
       D.skipEave=hero&&s<0
       for(let k=0;k<(near?10:2);k++){
         const y=mix(v,v1,rand())
         rod('reed',pick(straw),roof(1,y,depth*rand()),roof(1+.009*rand(),y,-.065*rand()),.016)
       }
       D.skipEave=hero&&s<0&&D.fullEave
       if(near&&rand()<.49)rod('ice',ice,roof(1,v),roof(1,v,-.13-.45*rand()),.034,6,.002)
       D.skipEave=false
     }
     for(const v of [-L,0,L])bar(cedar,[0,v,peak-.27],[s*R,v,H-.22],.13)
   }
   const ridge=v=>P(0,v,peak+depth+.34+.065*sin(v*1.71)+.047*cos(v*3.1)+.076*sin(v*.87))
   for(let j=0;j<64;j++){
     const v=Y*(j/32-1),q=v+Y/32
     rod('snow',snow,ridge(v),ridge(q),.168+.026*sin(v*3),9,.168+.026*sin(q*3))
   }
   if(hero){
     // West porch with timber steps and a small cross gable.
     const y=-2.78

     for(const s of [-1,1]){
       bar(dark,[-A-2.1,y+s*1.48,.46],[-A-2.1,y+s*1.48,2.98],.137)
       const u=y+s*2.08
       for(const [h,c,k] of [[0,dark,'wood'],[.2,snow,'snow']]){
         quad(k,c,P(-A,y,3.98+h),P(-A-2.86,y,3.98+h),P(-A-2.86,u,2.88+h),P(-A,u,2.88+h))
         bar(c,[-A-2.86,y,3.98+h],[-A-2.86,u,2.88+h],.136,k)
       }
       bar(dark,[-A-2.82,y,2.84],[-A-2.82,u,2.84],.11)
     }
     for(let i=0;i<16;i++){
       const b=.24+i*.085
       bar(i%2?dark:cedar,[-A-1.3,4,b],[-A-1.3,8.5,b],.063)
     }
     for(let i=0;i<7;i++)lump('snow',snow,P(-A-1.3,4+.69*i,1.56),.25,.78,.2)
   }
   flush()
 }
 flush()
 // Pond margins, winter planting and overhead silhouettes.
 seed=cfg.seed
 for(const f of D.ponds){
   const z=cfg.ponds[f.id]
   if(z===undefined)continue
   const pts=f.p,vs=pts.map(([x,y])=>new T.Vector2(x,y))
   for(const face of T.ShapeUtils.triangulateShape(vs,[]))
     tri('pond',0x284e58,...face.map(i=>[...pts[i],z]))
   for(let i=0;i<pts.length;i++){
     const a=pts[i],b=pts[(i+1)%pts.length],n=ceil(hypot(...vec(a,b))/.44)
     for(let j=0;j<n;j++){
       const p=lerp(a,b,j/n),q=lerp(a,b,(j+1)/n)
       const h=max(z+.23,ground(...p)+.12)
       quad('bankRock',0x3e403d,[...p,z-.55],[...q,z-.55],[...q,h],[...p,h])
       for(let m=0;m<2;m++)lump('bankRock',pick([0x635c51,0x414143,0x514f48,0x716966]),[...p,h-.2-m*.27],.34,.34,.23+rand()*.07)
       rand();rand();rand()
     }
   }
 }
 function tree(x,y,h){
   const z=ground(x,y)-.12
   const stem=[x,y,z],crown=[x+.15,y-.17,z+h*.5]
   rod('bark',0x463b32,stem,crown,h*.026,7,h*.013)
   function fork(p,a,len,r,d){
     const q=add(p,[cos(a)*len*.71,sin(a)*len*.71,len*(.56+rand()*.68)])
     rod('bark',0x453731,p,q,r,5,r*.63)
     if(d>1)rod('snow',snow,add(p,up,r*.87),add(q,up,r*.65),r*.62,5,r*.45)
     if(d>0)for(let k of [-1,1])fork(q,a+k*(.36+rand()*1.14),len*(.55+rand()*.21),r*.61,d-1)
   }
   for(let j=0;j<7;j++)fork(lerp(stem,crown,.56+rand()*.44),j*2.39,h*(.18+rand()*.11),h*.011,4)
   lump('snow',snow,[x,y,z+.17],.71,.69,.34)
 }
 const garden=[[114.8,-214,5.5],[120,-210.2,5.8],[144,-206,8],[149,-232,9],[151,-236,8],[107,-220,4.4],[94,-214,6.5],[94,-205,9],[91,-201,7],[106,-189,5.4]]
 skipGarden=true
 for(const v of garden)tree(...v)
 skipGarden=false
 // Gravel and exposed stones along the Shō, with intermittent snow on larger rocks.
 for(const {p} of D.river)for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],n=ceil(hypot(...vec(a,b))/.85)
   for(let j=0;j<n;j++){
     const [x,y]=lerp(a,b,j/n)
     if(y< -750||y> -435||x< -375||x> -150)continue
     for(let k=0;k<3;k++){
       const u=x+rand()*5-2.5,v=y+rand()*2-1,z=ground(u,v)
       if(z> -11)continue
       const w=.22+rand()**2*.94
       lump('bankRock',pick([0x4c4947,0x645e53,0x5b5753,0x423e3d]),[u,v,z+.19],w,w*.82,w*.83,6)
       if(w>.59&&rand()>.22)lump('snow',snow,[u,v,z+.19+w*.65],w*.81,w*.75,w*.31,6)
     }
   }
 }
 flush()
 // Snowy field ridges and sparse, irregular stakes off the road network.
 function free(x,y,r){
   if(D.roads.some(f=>f.p.some(p=>abs(p[0]-x)<r+f.width*.5+.5&&abs(p[1]-y)<r+f.width*.5+.5)))return false
   return !D.buildings.some(h=>hypot(h.center[0]-x,h.center[1]-y)<h.length*.62+r)
 }
 for(const f of D.fields){
   for(let i=0;i<f.p.length;i++){
     const p=f.p[i],q=f.p[(i+1)%f.p.length],len=hypot(...vec(p,q))
     if(len<5||p[1]>80||p[1]<-790||p[0]<-170||p[0]>230)continue
     const n=ceil(len/2.5)
     for(let j=0;j<n;j++){
       const a=lerp(p,q,j/n),b=lerp(p,q,(j+1)/n)
       const u=[...a,ground(...a)+.15],v=[...b,ground(...b)+.15]
       rod('snow',snow,u,v,.24,7,.21)
       if(!j&&rand()<.52&&free(...a,.45)){
         const h=.55+rand()*.63
         rod('wood',cedar,u,add(u,up,h),.055)
         lump('snow',snow,add(u,up,h),.09,.09,.08)
       }
       if(!j&&rand()<.12&&free(...a,2.4))tree(...a,3.8+rand()*4.6)
     }
   }
 }
 // Low snow mounds beside ploughed paths; re-use the intersection exclusions.
 for(const f of D.roads)if(f.banks)for(let i=1;i<f.p.length-1;i++){
   const side=rand()<.5?1:-1
   if(!f.banks[side>0?1:0][i]||rand()>.8)continue
   const [u,v]=unit(vec(f.p[i-1],f.p[i+1]))
   const [x,y]=add(f.p[i],[-v,u],side*(f.width*.5+.71)),z=ground(x,y)
   rand();rand();rand()
   if(i%11===0&&f.width>=3.5){
     for(let j=0;j<5;j++)rod('pole',j%2?snow:0xaa3825,[x,y,z+j*.36],[x,y,z+(j+1)*.36],.037,7)
   }
 }
 flush()
 const api={T,world,D,ground,tri,quad,rod,block,lump,flush,lerp,vec,add,unit,up,
            snow,ice,cedar,dark,metal,boards,straw,doors:[],entryPoints:{}}
 facades(api)
 Object.assign(api,{shells:env.shells,roofs,screens})
 museum(api)
 const lanes=approaches(api)
 banks(api)
 for(const v of garden)deciduous(api,...v)
 flush()
 winter(api,env.shells)
 landing(api)
 slush(api)
 Object.assign(api,{shells:env.shells,roofs,screens})
 joinery(api)
 thatch(api)
 neighbours(api)
 frontages(api)
 canopies(api)
 const joins=corners(api,api.swell)
 flush()
 const street=street122(api)
 const gables=gassho122(api)
 flush()
 const removed=strip126(T,world)
 const {profiles,sheets}=snow128(api)
 const addresses=address126(api)
 const repairs=repairs125(api)
 const yards=courts127(api)
 flush()
 const lane129=road129(api,materials)
 const wetStreet=street130(api),panels130=screens130(api)
 const lanes131=yard131(api),feet131=toes131(api)
 const sheds132=byre132(api),stock132=woodpile132(api)
 const cross133=street133(api,lanes131),lots133=[courts133(api),porch133(api),store133(api)]
 const grove134=fir134(api),turn134=bend134(api,lanes131,grove134),lots134=[hall134(api),farm134(api)]
 const west135=lane135(api,lanes131),lots135=[gable135(api),shop135(api),grain135(api)]
 const fork136=junction136(api,lanes131),courts136Info=courts136(api),grove136=trees136(api)
 for(const [key,path] of Object.entries(fork136.paths))lanes131.walks[key+'136']={station:lanes131.walks.cedar135.station,path}
 const stretch137=north137(api,lanes131,fork136)
 const outpost137=hut137(api),yards137=northYards137(api),canopy137=grove137(api)
 return {...env,stretch137,outpost137,yards137,canopy137,fork136,courts136Info,grove136,west135,lots135,grove134,turn134,lots134,cross133,lots133,sheds132,stock132,lanes131,feet131,street130:wetStreet,screens130:panels130,lane129,removed,profiles,sheets,addresses,repairs,yards,street,gables,lanes,joins,museumLamp:api.museumLamp,deck,widthAt,bridgePoint:B,doorCount:api.doors.length}
}

// R1.7. Coordinates in each facade frame are along wall, outward, up (metres).
export function facades(api) {
 const {D,ground,quad,rod,block,lump,flush,vec,unit,snow,cedar,dark,metal,boards}=api
 const {sin,cos,hypot,PI,floor,round,min,abs}=Math
 const W=D.detail.wada
 let seed
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[floor(rand()*a.length)]
 const beam=(F,p,q,r,c=dark,n=4,k='wood')=>rod(k,c,F(...p),F(...q),r,n)
 const box=(F,c,l,r,d,D,b,t,k='wood')=>block(k,c,F,l,r,d,D,b,t)
 const panel=(F,c,l,r,d,b,t,k='wood')=>quad(k,c,F(l,d,b),F(r,d,b),F(r,d,t),F(l,d,t))

 // Timber door with a recessed pair of pulls, lower kick boards and transom.
 function entry(F,w,b,t,d,lit,spacing){
   box(F,dark,-w-.08,w+.08,d-.08,d,b,t)
   for(const s of [-1,1]){
     const x=s*w/2,r=w/2-.048
     panel(F,lit?0xda9a59:0x263336,x-r,x+r,d+.008,b+.38,t-.16,lit?'light':'glass')
     for(let j=0;j<4;j++)panel(F,pick(boards),x-r+j*r/2,x-r+(j+1)*r/2-.008,d+.01,b+.045,b+.37)
     for(const z of [b+.04,b+.38,t-.39,t-.16])beam(F,[x-r,d+.036,z],[x+r,d+.036,z],.036)
     const n=round(2*r/spacing)
     for(let j=0;j<=n;j++){
       const a=x-r+j*2*r/n
       beam(F,[a,d+.026,b+.38],[a,d+.026,t-.16],j&&j<n?.016:.035,cedar)
     }
     box(F,0x211c18,x-r-.03,x-r+.03,d,d+.07,b,t-.12)
     box(F,0x312922,x+r-.03,x+r+.03,d,d+.07,b,t-.12)
     box(F,0x917152,s*.073-.019,s*.073+.019,d+.071,d+.079,b+.78,b+.96,'iron')
   }
   box(F,cedar,-w-.15,w+.15,d-.03,d+.12,t-.14,t)
   box(F,0x92745a,-w-.07,w+.07,d-.04,d+.12,b-.035,b+.025)
 }
 function lamp(F,x,d,z,lit){
   beam(F,[x,0,z+.31],[x,d+.11,z+.31],.032,metal,4,'iron')
   beam(F,[x,d,z+.17],[x,d,z+.31],.011,metal,6,'iron')
   box(F,lit?0xffbc75:0xaa9279,x-.097,x+.097,d-.096,d+.096,z-.17,z+.17,lit?'light':'iron')
   for(const y of [-.17,.17])box(F,dark,x-.128,x+.128,d-.128,d+.128,z+y-.025,z+y+.025)
   for(const a of [-.098,.098])for(const b of [-.098,.098])
     beam(F,[x+a,d+b,z-.17],[x+a,d+b,z+.17],.015)
 }
 // Split firewood with light end grain inside darker bark. Vary the exposed lengths.
 function stack(F,x,n){
   const w=n*.071+.04
   for(const a of [x-w,x+w])beam(F,[a,.53,-.42],[a,.53,1.34],.069,cedar)
   box(F,cedar,x-w,x+w,.15,.78,.19,.28)
   for(let j=0;j<8;j++)for(let i=0;i<n-j%2;i++){
     if(j===7&&rand()<.4)continue
     const u=x+(i-(n-1-j%2)/2)*.142,z=.35+j*.121,r=.058+rand()*.015,d=.63+rand()*.13
     beam(F,[u,.17,z],[u,d,z],r,pick([0x33231d,0x45362d,0x574339]),7,'bark')
     beam(F,[u,d,z],[u,d+.004,z],r*.85,pick([0xa77b52,0xc59865,0xbd8b52,0x856046]),7)
   }
   box(F,dark,x-w-.1,x+w+.1,.12,.87,1.29,1.34)
   for(let i=0;i<5;i++)lump('snow',snow,F(x+w*(i*.45-.9),.61,1.36),.24,.23,.09+rand()*.06,6)
 }
 // Inclined tied reed screen, F12. The farmhouses already have winter panels
 // along the eaves, so restrict these screens to the gable ends.
 function mat(F,l,r){
   const M=(x,d,t)=>F(x,.91-.55*t+d,.08+t*1.89)
   panel(M,0x997450,l,r,0,0,1)
   for(let x=l;x<r;x+=.027){
     const a=x+rand()*.011
     beam(M,[a,.015,.02],[a+.018,.015,.986+rand()*.036],.014,pick([0xb9986c,0x94714a,0xc3ac85,0xa58961]))
   }
   for(const x of [l,r])beam(M,[x,.04,-.23],[x,.04,1.13],.058,0x765435,7)
   for(const z of [.2,.52,.86]){
     beam(M,[l-.11,.104,z],[r+.11,.104,z],.037,0x86724f,7)
     for(const x of [l,r])for(const s of [-1,1])
       beam(M,[x-.052,.135,z+s*.037],[x+.052,.135,z-s*.037],.009,0x3c4740)
   }
 }
 function wada(F){
   // Match the existing steps and cross gable at y = -2.78.
   const P=(u,d,z)=>F(u-2.78,d,z)
   entry(P,.86,.54,2.69,.211,true,.088)
   for(let i=0;i<13;i++)pick(boards)

   for(const s of [-1,1]){
     const x=s*1.48
     box(P,cedar,x-.09,x+.09,.12,2.93,2.79,2.96)
     box(P,dark,x-.157,x+.157,1.95,2.25,2.61,2.8)
     for(const d of [1.71,2.39])beam(P,[x,2.1,2.28],[x,d,2.8],.066,cedar)
     beam(P,[x,2.1,2.24],[s*.92,2.1,2.84],.069,cedar)
     for(let i=0;i<9;i++){
       const u=i*.217+.06,t=3.88-u*.529
       beam(P,[s*u,2.69,2.87],[s*u,2.69,t],.049,pick(boards))
       beam(P,[s*u,1.37,t],[s*u,2.91,t],.055,cedar)
     }
     beam(P,[0,2.75,2.87],[s*1.4,2.75,3.15],.056)
   }
   beam(P,[0,2.81,2.84],[0,2.81,3.93],.086)
   lamp(P,1.18,.45,2.16,true)
   // End posts and lashings on the slatted guard already in the scene.
   for(const x of [4,5.51,7.01,8.5]){
     beam(F,[x,1.39,-.44],[x,1.39,1.63],.068,cedar,7)
     for(const b of [.47,1.28])for(let i=0;i<4;i++)
       beam(F,[x-.057,1.44,b+i*.013],[x+.057,1.44,b+i*.013],.008,0xbda280)
   }
 }
 function gableEave(F,A){
   // Lower pent roofs at both gables of Wada. Keep attic lights clear.
   const E=(x,d,h)=>F(x,d,3.19-.32*d+h)
   const w=A+.27
   for(const [b,c,k] of [[0,0x353639,'iron'],[.17,snow,'snow']])
     quad(k,c,E(-w,0,b),E(w,0,b),E(w,1.26,b),E(-w,1.26,b))
   for(const x of [-w,w])quad('wood',cedar,E(x,0,0),E(x,1.26,0),E(x,1.26,.17),E(x,0,.17))
   panel(E,cedar,-w,w,1.26,0,.09)
   panel(E,snow,-w,w,1.26,.09,.17,'snow')
   beam(E,[-w,1.19,-.043],[w,1.19,-.043],.072)
   for(let j=0;j<=24;j++){
     const x=A*(j/12-1)
     beam(E,[x,0,-.055],[x,1.27,-.055],.049,pick(boards))
     if(j%6===0)beam(F,[x,.14,2.52],[x,.96,2.83],.062)
   }
 }
 function kuri(F,L){
   // Substantial beams and joinery, in register with the existing bays.
   const n=round(2*L/1.86),w=2*L/n
   for(let j=0;j<=n;j++){
     const u=j*w-L
     box(F,dark,u-.127,u+.127,.72,.95,-.55,.47,'stone')
     box(F,cedar,u-.092,u+.092,.75,.93,.47,2.45)
     box(F,dark,u-.148,u+.148,.7,.98,2.13,2.28)
     beam(F,[u,.06,2.48],[u,1.17,2.36],.105,cedar)
     if(j>0)beam(F,[u,.84,1.86],[u-.44,.84,2.28],.065)
     if(j<n)beam(F,[u,.84,1.86],[u+.44,.84,2.28],.065)
   }
   box(F,dark,-L-.32,L+.32,.735,.941,2.26,2.416)
   const P=(x,d,z)=>F(x+(floor(n*.33)+.5)*w-L,d,z)
   entry(P,w*.41,.52,2.48,.21,false,.074)
   lamp(P,w*.32,.48,2.02,true)
 }
 for(const h of D.buildings){
   if(h.distance>15)continue
   seed=(h.id^D.detail.seed^0x7b9312af)>>>0
   const [cx,cy]=h.center,z=ground(cx,cy)+riseAtHouse(h)
   if(h.custom){
     const hero=h.id===W.id,a=h.ridge_deg*PI/180
     const A=(hero?W.width:h.width-1.04)/2,L=(hero?W.length:h.length-1.08)/2
     const P=(u,v,t)=>[cx+u*sin(a)+v*cos(a),cy-u*cos(a)+v*sin(a),z+t]
     const F=(x,d,t)=>P(-A-d,x,t)
     if(hero){
       wada(F)
       const north=(x,d,t)=>P(x,L+d,t)
       gableEave(north,A)
       gableEave((x,d,t)=>P(x,-L-d,t),A)
       mat(north,-A+.18,-A+3.03)
       mat(north,-A+3.13,-A+5.34)
       stack(F,1.87,12)
     }else if(h.id===236248630){
       kuri(F,L)
       mat((x,d,t)=>P(x,L+d,t),-A+.3,-A+3.49)
     }else if(h.id!==236248680&&h.distance>3.5&&A>3.2){
       const s=rand()<.5?1:-1
       mat((x,d,t)=>P(x,s*(L+d),t),-A+.21,-A+2.88)
     }
     continue
   }
   if(h.area<42||h.distance>12)continue
   // Pick one street-facing bay from the original polygon. Its winding gives
   // the outward normal even when the centroid lies outside a concave outline.
   const p=h.p,wind=Math.sign(p.reduce((a,[x,y],i)=>{
     const q=p[(i+1)%p.length]
     return a+x*q[1]-q[0]*y
   },0))
   let best
   for(let i=0;i<p.length;i++){
     const a=p[i],b=p[(i+1)%p.length],length=hypot(...vec(a,b))
     if(length<5.2)continue
     const [u,v]=unit(vec(a,b)),n=floor(length/2.1),w=length/n
     const F=(l,d,t)=>[a[0]+l*u+d*v*wind,a[1]+l*v-d*u*wind,z+t]
     const [x,y]=F(length/2,0,0)
     for(const [rx,ry] of D.route){
       const r=hypot(rx-x,ry-y)
       if(r>19||r>=(best?.r??Infinity)||wind*((rx-x)*v-(ry-y)*u)<r*.7)continue
       best={F,r,n,w}
     }
   }
   if(!best)continue
   const {F,n,w}=best,j=floor(rand()*n),centre=(j+.5)*w
   const P=(x,d,t)=>F(centre+x,d,t)
   const open=(x,w,d)=>!D.route.some(([rx,ry])=>{
     const [a,b]=F(x,0,0)
     return hypot(rx-a,ry-b)<hypot(w,d)+1.15
   })
   if(!open(centre,1,.48))continue
   const lit=rand()<.27
   api.doors.push(P(0,0,0))
   if(h.id===236408794)api.entryPoints.house=P(0,0,0)
   entry(P,min(.84,w*.385),.31,2.62,.12,lit,pick([.087,.136,.225]))
   box(P,0x524e4b,-.98,.98,.08,.51,-.42,.27,'stone')
   if(rand()<.52)lamp(P,.73,.4,2.28,lit)
   for(let i=0;i<n;i++)if(i!==j){
     const x=(i+.5)*w
     if(!open(x,w*.49,.92))continue
     if(rand()<.13&&h.distance>2.7){
       stack(F,x,9)
     }else if(rand()<.41){
       const l=x-w*.41,r=l+w*(.23+rand()*.28)
       box(F,dark,l,r,.082,.113,.92,2.39)
       for(let b=.97;b<2.35;b+=.084)
         beam(F,[l,.15,b],[r,.15,b],.043,pick(boards))
     }
   }
 }
 flush()
}

// ENU metres. Crossings inherit the road centreline, grade and mapped surface.
export function winter(api, shells) {
 const {D,ground,quad,flush,lerp,vec,unit,add,snow,doors}=api
 const {min,max,sin,cos,hypot,ceil,abs,PI}=Math
 const smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t)}
 // World-space frequencies keep adjacent strips in phase across polygon seams.
 const swell=(x,y)=>.13*sin(1.81*x+.72*y)+.12*cos(.55*x-1.6*y)
                   +.08*sin(x*3.48+y*3.7)+.043*cos(9.26*x-y*5.36)+.022*sin(17*x+12*y)
 function ribbon(n,row,key='powder',colors=null){
   let a=row(0)
   for(let i=1;i<=n;i++){
     const b=row(i/n)
     for(let j=1;j<b.length;j++)quad(key,colors?colors[j-1]:snow,a[j-1],b[j-1],b[j],a[j])
     a=b
   }
 }
 api.swell=swell
 // Low skirt feathered into the DEM. Leave room for steps at each entrance.
 function skirt(u,v,normal,width,height,entry=()=>1){
   const l=hypot(...vec(u,v))
   if(l<.45)return
   ribbon(ceil(l/.24),t=>{
     const p=lerp(u,v,t),[x,y]=p,noise=swell(x,y)
     const fade=smooth(min(t,1-t)*l/.85)*entry(t*l)
     const w=width*(.96+.6*noise)
     return [[-.14,-.16],[.02,.52],[.22,.91],[.41,1],[.55,.95],[.68,.78],
             [.8,.43],[.91,.12],[1.04,-.15]].map(([r,k])=>{
       const [a,b]=add(p,normal,w*r)
       return [a,b,ground(a,b)+fade*height*k*(.95+.49*noise+.54*swell(a,b))-.05]
     })
   })
 }
 for(const {h,top,winding,side} of shells){
   const pts=h.p
   for(let i=0;i<pts.length;i++){
     const u=pts[i],v=pts[(i+1)%pts.length],l=hypot(...vec(u,v))
     if(l<.4)continue
     const [a,b]=unit(vec(u,v)),normal=[b*winding,-a*winding]
     if(h.distance<16&&h.distance>1.3&&!(h.id===1466646310&&i===3)){
       const nearby=doors.filter(p=>hypot(p[0]-u[0],p[1]-u[1])<l+2)
       skirt(u,v,normal,1.05,.59,s=>{
         const [x,y]=add(u,[a,b],s)
         return nearby.reduce((k,p)=>min(k,smooth((hypot(x-p[0],y-p[1])-1.05)/.64)),1)
       })
     }
     // Split at the actual ridge, retaining the underlying footprint.
     const edge=(p,q)=>ribbon(ceil(hypot(...vec(p,q))/.33),t=>{
       const r=lerp(p,q,t),z=top(r),j=swell(...r),d=.23+.17*j
       return [[.02,.407],[.11,.46+.09*j],[d,.43+.15*j],[d+.07,.36+.17*j],
               [d+.08,.25+.18*j],[d+.025,.154+.15*j],[.095,.12]].map(([w,k])=>[...add(r,normal,w),z+k])
     },'mantle')
     if(side(u)*side(v)<0){
       const mid=lerp(u,v,side(u)/(side(u)-side(v)))
       edge(u,mid);edge(mid,v)
     }else edge(u,v)
   }
   flush()
 }
 const W=D.detail.wada
 for(const h of D.buildings)if(h.custom){
   const hero=h.id===W.id,a=h.ridge_deg*PI/180
   const x=[sin(a),-cos(a)],y=[cos(a),sin(a)]
   const L=(hero?W.length:h.length-1.08)/2,A=(hero?W.width:h.width-1.04)/2
   const P=(u,v)=>add(add(h.center,x,u),y,v)
   const n=max(3,Math.round(2*L/1.86))
   for(const s of [-1,1]){
     const porch=hero&&s===-1
     const pos=h.id===236248680&&s>0?L+4.95:porch?L-2.78:(Math.floor(n*.33)+.5)*2*L/n
     skirt(P(s*A,-L),P(s*A,L),x.map(c=>s*c),porch?2.45:1.55,porch?1.13:.76,
           u=>smooth((abs(u-pos)-(porch?1.82:1.03))/.86))
     skirt(P(-A,s*L),P(A,s*L),y.map(c=>s*c),1.53,.81)
   }
 }
 flush()
 // Rounded return over the stone lip of each pond with a dark undercut.
 for(const f of D.ponds){
   const z=D.detail.ponds[f.id]
   if(z===undefined)continue
   const pts=f.p,n=pts.length
   for(let i=0;i<n;i++){
     const u=pts[i],v=pts[(i+1)%n],l=hypot(...vec(u,v))
     if(l<.01)continue
     const normal=j=>{
       const [a,b]=unit(vec(pts[(j+n-1)%n],pts[(j+1)%n]))
       return [-b,a]
     }
     const a=normal(i),b=normal(i+1)
     ribbon(ceil(l/.16),t=>{
       const p=lerp(u,v,t),dir=unit(lerp(a,b,t)),s=swell(...p)
       const h=max(z+.23,ground(...p)+.12)
       return [-.53,-.89,-1,-.94,-.77,-.49,-.22,.04,.32,.61,.8,.95,1,.89,.53].map((r,k)=>{
         const [x,y]=add(p,dir,r*(.69+.55*s))
         const depth=(k<2||k>12)?-.22:.46
         return [x,y,h+depth*Math.sqrt(1-r*r)*(1+s*.53+.53*swell(x,y))-.13]
       })
     })
   }
 }
 flush()
 // Re-use the road intersection masks, interpolating in metres, not point indices.
 for(const f of D.roads)if(f.banks){
   if(f.id===236248800||f.id===236248804)continue
   const p=f.p,n=p.length,big=f.width>3.5
   const tangent=i=>unit(vec(p[max(0,i-1)],p[min(n-1,i+1)]))
   for(const s of [-1,1]){
     const mask=f.banks[+(s>0)]
     for(let i=1;i<n;i++){
       if(!(mask[i]||mask[i-1]))continue
       const len=hypot(...vec(p[i-1],p[i]))
       if(len<.01)continue
       ribbon(ceil(len/(D.compact?.48:.137)),t=>{
         const q=lerp(p[i-1],p[i],t),[a,b]=unit(lerp(tangent(i-1),tangent(i),t))
         const fade=smooth(mask[i-1]*(1-t)+mask[i]*t)
         const edge=add(q,[-b,a],s*f.width/2),j=swell(...edge)
         const w=(big?1:.7)*(.98+.51*j)
         const grit=.023*sin(q[0]*21+q[1]*14)+.036*cos(q[0]*9-q[1]*17)
         return [[-.19,-.01],[-.09,.064],[-.03,.22],[.015,.38],[.075,.56],[.18,.82],
                 [.31,.96],[.44,1],[.59,.94],[.76,.73],[.94,.37],[1.14,-.16]].map(([r,k])=>{
           const [x,y]=add(edge,[-b,a],s*(w*r+.24*j+grit*(1-smooth(r*1.86))))
           const zone=f.id===1268046903?smooth((q[1]+336)/9)*smooth((-231-q[1])/9)*fade:0
           const relief=zone*(.133*sin(q[1]*2.7+j*5)+.086*cos(q[1]*4.1+s)+.06*sin(q[1]*11.2))
           const h=(big?.79:.54)*k*(.94+.5*j+.52*swell(x,y)+grit*(1-smooth(r*1.7)))
           return [x,y,ground(x,y)-.12+fade*api.bank(x,y)*(.236+h+relief*Math.max(0,k))]
         })
       },'drift',[0x656359,0x847f73,0x9c9b8e,0xb4b7b1,0xcbd6de,0xdbe5ec,snow,snow,snow,snow,0xdbe6ee])
     }
   }
   flush()
 }
}

// ENU metres. Crossings inherit the road centreline, grade and mapped surface.
export function banks(api){
 const {D,ground,tri,quad,block,lump,flush,lerp,vec,unit,add,snow,dark,boards}=api
 const {min,max,ceil,round,sin,hypot}=Math
 let seed=171214
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[Math.floor(rand()*a.length)]
 const stones=[0x554f48,0x645e55,0x474440,0x615c57,0x767065,0x525354]
 const wet=[0x2d3536,0x3e403e,0x31332d,0x42413d]
 function crossing({id,surface}){
   const road=D.roads.find(r=>r.id===id),a=road.p[0],b=road.p.at(-1)
   const length=hypot(...vec(a,b)),w=road.width/2
   const za=ground(...a),zb=ground(...b),[dx,dy]=unit(vec(a,b))
   const P=(u,v,h)=>[a[0]+dx*u-dy*v,a[1]+dy*u+dx*v,za+(zb-za)*u/length+.124+h]
   const timber=surface==='wood',roadway=surface==='asphalt'
   block(timber?'wood':'stone',timber?dark:0x575955,P,0,length,-w,w,-.21,roadway?-.009:.012)
   if(!roadway){
     const n=round(length/(timber?.16:.23)),step=length/n
     if(timber){
       for(let i=0;i<n;i++){
         const x=i*step,h=.052+.005*rand()
         block('wood',pick(boards),P,x,x+step-.007,-w,w,.01,h)
         for(const s of [-1,1])lump('iron',0x51483c,P(x+.5*step,s*(w-.11),h),.012,.012,.006,5)
       }
     }else{
       const rows=ceil(w*2/.28),pitch=w*2/rows
       for(let j=0;j<rows;j++){
         const y=j*pitch-w
         for(let i=0;i<n+j%2;i++){
           const x=(i-(j%2)/2)*step
           block('stone',pick(stones),P,max(0,x),min(length,x+step)-.008,
                 y,y+pitch-.009,.01,.051+rand()*.009)
         }
       }
     }
   }
   for(const s of [-1,1]){
     const y=s*(w-.043)
     block(timber?'wood':'stone',timber?dark:0x74746b,P,0,length,y-.066,y+.066,0,roadway?.23:.109)
     const n=ceil(length/.085)
     let prev
     for(let i=0;i<=n;i++){
       const x=length*i/n, taper=min(1,i*.45,(n-i)*.45)
       const width=.132+.024*sin(7*x+y)+.013*sin(17*x)
       const depth=.102+.031*sin(x*5+s)+.015*sin(16*x+y)
       const ring=[[-.79,-.23],[-1,.35],[-.78,.76],[-.4,.93],[0,1],[.55,.93],[.93,.62],[1,.3],[.79,-.23]]
         .map(([u,v])=>P(x,y+u*width,(roadway?.23:.109)-.031+taper*(.031+v*depth)))
       if(prev)for(let j=1;j<ring.length;j++)
         quad('powder',snow,prev[j-1],ring[j-1],ring[j],prev[j])
       prev=ring
     }
   }
 }
 // The western footpath is close to the lip. Give the opposite bank a deeper,
 // slumped cornice. All elevations are relative to the local DEM.
 function wada(rows,w){
   const {cos,PI,abs}=Math
   const smooth=x=>{x=max(0,min(1,x));return x*x*(3-2*x)}
   const seed0=seed
   seed=181214
   function tuft(origin){
     const n=7+round(10*rand())
     for(let j=0;j<n;j++){
       const t=rand()*2*PI,u=cos(t),v=sin(t),len=.115+rand()**2*.34
       const bend=.18+rand()*.65
       const pos=f=>add(origin,[u*(.024+len*bend*f*f),v*(.024+len*bend*f*f),len*(f-.48*bend*f**3)])
       const left=f=>add(pos(f),[-v,u,0],.0048*(1-.82*f))
       const right=f=>add(pos(f),[v,-u,0],.0048*(1-.82*f))
       const color=pick([0x81633a,0x927453,0x594936,0xb49b6a])
       for(let m=0;m<4;m++){
         const a=m*.25,b=a+.25
         quad('straw',color,left(a),right(a),right(b),left(b))
       }
       if(rand()<.18)lump('straw',0x907451,pos(.93),.008,.009,.021,4)
     }
   }
   for(const s of [-1,1]){
     const east=s===1
     let prev,wall
     for(let i=0;i<rows.length-1;i++){
       const L=rows[i],R=rows[i+1],key=east?'b':'a'
       for(let k=0;k<4;k++){
         const t=k*.25,q=i+t,dist=q*.38
         const clearance=(1-t)*L[key]+t*R[key]
         if(clearance<.27){prev=wall=null;continue}
         const edge=smooth((clearance-.27)/.64)
         const swell=.56*sin(.84*dist+2.34*s)+.29*sin(2.42*dist+.37*s)+.15*sin(4.27*dist+s)
         const offset=.107+.039*sin(.9*dist+1.6*s)+.018*cos(4.9*dist-s)
         const side=(u,z)=>lerp(L.P(s*(w+offset+u),z),R.P(s*(w+offset+u),z),t)
         const h=.085+edge*(.207+.055*sin(dist*3.4+s)+.048*swell)
         const cover=smooth((swell+(east?.61:.32))/.69)*edge
         if(!k){
           const lo=side(-.015,.082),hi=side(.002,.67*h)
           lump('bankRock',pick(wet),lo,.167+.043*rand(),.22+.074*rand(),.104+.033*rand(),7)
           lump('bankRock',pick([...wet,...stones]),hi,.129+.059*rand(),.21+.068*rand(),h*(.32+.061*rand()),7)
           if(wall)quad('bankRock',0x2d302b,wall.lo,lo,hi,wall.hi)
           wall={lo,hi}
           if(edge>.7&&rand()<.49){
             const z=.06+.035*rand(),r=.062+.052*rand(),p=side(-.163,z)
             lump('bankRock',pick(wet),p,r,r*1.6,r*.92,6)
             if(cover>.55&&rand()<.53)
               lump('snow',snow,add(p,[0,0,r*.8]),r*.92,r*1.52,r*.47,7)
           }
           if(cover<.45&&edge>.72&&rand()<.44)
             tuft(side(.034,.65*h))
         }
         // The narrow ice shelf breaks up against protruding wet stones.
         const frost=smooth((sin(1.87*dist+s)+.51*sin(3.9*dist-s)-.32)/.64)*edge
         const width=frost*(.095+.072*rand())
         const rim=[side(-offset-.064,.075),side(-offset-.078-width,.079+.004*rand()),
                    side(-offset-.083-width,.062)]
         // Return the underside under the lip, then bury the downhill edge in snow.
         const depth=(east?.373:.235)*cover*(1+.29*swell+.095*sin(6.6*dist-s))
         const base=h*(.925-.29*cover)
         const span=(.07+(east?.247:.188)*cover)*(1+.114*sin(5.1*dist+s)+.047*cos(13.3*dist))
         const profile=[[-.36,-.09],[-.76,-.07],[-.96,.07],[-1,.32],[-.93,.61],[-.75,.8],
                        [-.43,.93],[-.08,1],[.31,.98],[.68,.78],[.85,.42],[.94,.04]]
         const ring=profile.map(([u,f],j)=>{
           const droop=j>8?(j-8)/3:0
           const z=base+depth*f-droop*(base+.055)
           return side(span*u+.016*cover*sin(9*dist+u*2),z)
         })
         if(prev){
           if(frost>0||prev.frost>0)for(let j=1;j<3;j++)
             quad('ice',j===1?0x718c94:0x506671,prev.rim[j-1],rim[j-1],rim[j],prev.rim[j])
           if(cover>0||prev.cover>0)for(let j=1;j<ring.length;j++){
             const face=[prev.ring[j-1],ring[j-1],ring[j],prev.ring[j]]
             quad('powder',j<3?0xa9bbc0:j<5?0xd4e1e6:snow,...(east?face:face.reverse()))
           }
         }
         prev={ring,cover,rim,frost}
       }
     }
   }
   seed=seed0
 }
 for(const reach of D.channels){
   const S=reach.stations,n=S.length-1,w=reach.width_m/2,wide=w>1
   const decks=reach.crossings.map(({id})=>{
     const road=D.roads.find(r=>r.id===id),a=road.p[0],b=road.p.at(-1)
     const [dx,dy]=unit(vec(a,b)),length=hypot(...vec(a,b))
     return p=>{
       const [x,y]=vec(a,p),t=(x*dx+y*dy)/length
       if(Math.abs(x*dy-y*dx)<road.width/2+.5&&t>=-.1&&t<=1.1)
         p[2]=min(p[2],ground(...a)*(1-t)+ground(...b)*t+.044)
     }
   })
   const rows=S.map(([x,y,a,b],i)=>{
     const [dx,dy]=unit(vec(S[max(0,i-1)].slice(0,2),S[min(n,i+1)].slice(0,2)))
     const P=(v,h)=>{
       const u=x-v*dy,t=y+v*dx
       return [u,t,ground(u,t)+h]
     }
     // Keep the stream visible over the DEM without changing the walking surface.
     const level=.066+.003*sin(i*1.6)
     const water=[-1,-.82,-.32,.32,.82,1].map(f=>P(f*w,level+.003*rand()))
     for(const p of water)for(const lower of decks)lower(p)
     return {P,water,a,b}
   })
   for(let i=1;i<=n;i++){
     const l=rows[i-1].water,r=rows[i].water
     for(let j=0;j<5;j++){
       const col=[0x1d3439,0x254953,0x2a545d,0x24454f,0x1b3437][j]
       quad('channel',col,l[j],r[j],r[j+1],l[j+1])
     }
     if(rand()<.48){
       const j=rand()<.5?1:3,u=lerp(l[j],r[j],.09),v=lerp(l[j],r[j],.91)
       const k=p=>add(p,[0,0,.006])
       tri('glint',pick([0x4c7981,0x719897,0x38666d]),k(u),k(v),k(lerp(v,r[j+1],.12)))
     }
   }
   if(!wide)wada(rows,w)
   else for(const s of [-1,1]){
     let prev
     for(let i=0;i<=n;i++){
       const {P,a,b}=rows[i],clear=s<0?a:b
       if(clear<.27){prev=null;continue}
       const scale=min(1,(clear-.27)/.57)
       const offset=.106+.039*sin(i*.27)+.031*rand()
       const h=.085+scale*((wide?.285:.165)+.066*sin(i*.83)+.056*rand())
       const height=h+scale*((wide?.32:.17)+.097*sin(i*.31)+.046*rand())
       const side=(u,z)=>P(s*(w+offset+u),z)
       const rock=side(0,h*.53)
       lump('bankRock',pick(stones),rock,.202+.064*rand(),.247+.046*rand(),.58*h,6)
       if(wide&&i%2===0)
         lump('bankRock',pick(wet),side(-.168,.064),.178,.248,.082+.078*rand(),5)
       const span=(wide?.38:.212)*(.9+.16*rand()+.17*sin(i*.68+s)+.12*sin(i*.31))
       const profile=[[-.95,-.05],[-1,.29],[-.83,.69],[-.54,.9],[0,1],[.68,.92],[1,.55],[1.3,-.74]]
       const ring=profile.map(([u,f])=>side(span*u,h*.67+(height-h*.67)*f))
       const cap=sign=>{
         const center=side(0,h*.71)
         for(let j=0;j<ring.length;j++){
           const pair=[ring[j],ring[(j+1)%ring.length]]
           tri('powder',snow,center,...(sign*s>0?pair.reverse():pair))
         }
       }
       if(!prev)cap(-1)
       if(i===n||S[i+1][s<0?2:3]<.27)cap(1)
       if(prev){
         quad('bankRock',0x3f4039,prev.base,side(0,-.12),side(0,h*.86),prev.high)
         for(let j=1;j<ring.length;j++){
           const q=[prev.ring[j-1],ring[j-1],ring[j],prev.ring[j]]
           quad('powder',j===1?0xb5c4c9:snow,...(s===1?q:q.reverse()))
         }
       }
       prev={ring,base:side(0,-.12),high:side(0,h*.86)}
     }
   }
   for(const bridge of reach.crossings)crossing(bridge)
 }
 flush()
}

// Winter garden, ENU metres. Only the ten individual trees around Wada.
export function deciduous(api,x,y,h){
 const {ground,tri,quad,rod,lump,unit,vec,add,lerp,up,snow}=api
 const {cos,sin,PI,min,max,round,floor,pow}=Math
 let seed=Math.imul(round(x*100),73856093)^Math.imul(round(y*100),19349663)^api.D.detail.seed
 function rand(){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   return seed/4294967296
 }
 const wiggle=k=>(rand()*2-1)*k
 const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
 const dir=(a,b)=>[cos(a)*cos(b),sin(a)*cos(b),sin(b)]
 // The two trees between the Wada camera and the entrance have narrower crowns.
 const foreground=(x===114.8&&y===-214)||(x===120&&y===-210.2)
 const z=ground(x,y),phase=2*PI*rand(),spread=(.88+.22*rand())*(foreground?.77:1)
 const colors=[0x3e322b,0x524338,0x4c433c,0x443b34,0x574b3f,0x3e3832]
 const bark=colors[floor(rand()*colors.length)]

 // Parallel-transport the section along the curve. Continuous rings keep the
 // branch elbows closed and share the shallow longitudinal furrows of the bark.
 function sweep(path,radii,n){
   let previous,side
   const grain=Array.from({length:n},()=>1+wiggle(.11))
   const shades=grain.map(g=>g<.936?0x372f2a:g>1.085?0x62544a:bark)
   for(let j=0;j<path.length;j++){
     const tangent=unit(vec(path[max(0,j-1)],path[min(path.length-1,j+1)]))
     if(!side)side=Math.abs(tangent[0])<.87?[1,0,0]:[0,1,0]
     const normal=unit(cross(tangent,side))
     side=cross(normal,tangent)
     const ring=grain.map((g,i)=>{
       const a=2*PI*i/n,r=radii[j]*(n<7?1:g)
       return add(add(path[j],side,r*cos(a)),normal,r*sin(a))
     })
     for(let i=0;i<n;i++){
       const k=(i+1)%n
       if(previous)quad('bark',n>=7?shades[i]:bark,previous[i],previous[k],ring[k],ring[i])
       if(j===path.length-1)tri('bark',bark,path[j],ring[i],ring[k])
     }
     previous=ring
   }
 }

 // A short, irregular snow ridge on the upper side of a supporting bough.
 function cushion(a,b,r){
   const axis=unit(vec(a,b)),left=unit(cross(up,axis))
   const lift=cross(axis,left)
   const width=r*(1.15+rand()*.45)
   let prev
   for(const [t,f] of [[-.04,.08],[.14,.91],[.45,1.08],[.78,.83],[1,.09]]){
     const p=add(lerp(a,b,t),lift,r*(.62-.3*t))
     const row=[[-.84,0],[-1,.51],[-.65,1.11],[.07,1.38],[.81,.94],[1,.37],[.85,0]]
       .map(([u,v])=>add(add(p,left,width*f*u),lift,width*f*v*(1+wiggle(.14))))
     if(prev)for(let i=1;i<row.length;i++)
       quad('powder',snow,prev[i-1],row[i-1],row[i],prev[i])
     prev=row
   }
 }

 // Lateral growth alternates on a continuing leader. Each order has its own
 // segment count and curvature. The fine twigs have no uniform snow outline.
 function limb(p,az,elev,len,r,order){
   const n=[7,5,3][order],path=[p],radii=[r]
   const turn=wiggle(.5),rise=.29+rand()*.46
   let side=rand()<.5?1:-1
   for(let i=1;i<=n;i++){
     az+=turn/n+wiggle(.18)
     elev=min(1.51,elev+rise*i/(n*n)+wiggle(.13))
     path.push(add(path.at(-1),dir(az,elev),len*(1+wiggle(.24))/n))
     radii.push(r*pow(1-.91*i/n,.83))
     if(i===n||i===1&&order===0||rand()<.16)continue
     side*=-1
     const a=az+side*(.4+rand()*.94),b=min(1.48,elev+wiggle(.53)+.14)
     const length=len*(.63-.36*i/n)*(1+wiggle(.3))
     if(order<2)limb(path[i],a,b,length,radii[i]*(.52+rand()*.21),order+1)
     else rod('bark',bark,path[i],add(path[i],dir(a,b),length),max(.0022,radii[i]*.54),3,.001)
   }
   sweep(path,radii,[8,5,3][order])
   if(order===0){
     lump('snow',snow,add(path[1],up,r*.87),r*1.9,r*1.8,r*1.47,6)
     for(let i=0;i<4;i++)if(rand()<.69&&path[i+1][2]-path[i][2]<len/n*.87)
       cushion(path[i],path[i+1],radii[i])
   }
 }

 // A flared foot, exposed roots and a drift broken by the trunk.
 const R=h*(.022+rand()*.006)
 for(let i=0;i<6;i++){
   const angle=phase+i*PI/3+wiggle(.24),d=dir(angle,0)
   const a=add([x,y,z+1.9*R],d,.62*R),b=add([x,y,z+.04],d,R*(1.6+rand()))
   const q=add(b,dir(angle+wiggle(.43),0),R*(1.8+rand()))
   q[2]=ground(q[0],q[1])-.12
   sweep([a,b,q],[R*.49,R*.39,.018],6)
   if(i!==2&&i!==3)lump('snow',snow,add(b,up,-.045),R*2.7,R*2.1,R*(1+rand()),7)
 }
 const trunk=[[x,y,z-.19]],radii=[1.78*R]
 let drift=phase
 for(const f of [0,.064,.175,.282,.346,.415,.51,.584,.65,.711,.803,.88,.949,1]){
   drift+=wiggle(1.16)
   const t=f-(trunk.at(-1)[2]-z)/h
   const q=add(trunk.at(-1),dir(drift,0),h*t*(.07+.24*rand()))
   trunk.push([q[0],q[1],z+h*f])
   radii.push(R*(1.04-f)*(f<.04?1.46:1))
 }
 sweep(trunk,radii,13)
 let angle=phase
 for(let j=4;j<=12;j++){
   angle+=2.4+wiggle(.57)
   const f=(trunk[j][2]-z)/h
   const elevation=.12+.83*f+wiggle(.27)
   const length=h*min(.49,.97*(1-f))*spread*(1+wiggle(.18))
   limb(trunk[j],angle,elevation,length,radii[j]*(.51+rand()*.21),0)
 }
}

// Inferred packed snow between the mapped path junction and the first Wada tread.
export function landing(api){
 const {D,ground,lerp,quad,flush}=api
 const W=D.detail.wada,h=D.buildings.find(o=>o.id===W.id)
 const [cx,cy]=h.center,z=ground(cx,cy),a=h.ridge_deg*Math.PI/180
 const s=Math.sin(a),c=Math.cos(a),r=D.roads.find(o=>o.id===984794589)
 const [x,y]=r.p[0],half=r.width/2
 // Overlap the end of the packed path and tuck the raised apron into the riser.
 // Outside the walking surface feather both shoulders into the existing DEM.
 function row(t){
   const out=[]
   for(const k of [-1.6,-1.23,-1,-.72,-.34,0,.34,.72,1,1.23,1.6]){
     const v=k*half,u=-W.width/2-3.35
     const start=[x-.09+v*c,y+v*s]
     const end=[cx+u*s+(v-2.78)*c,cy-u*c+(v-2.78)*s]
     const p=lerp(start,end,t),edge=Math.abs(k)
     const crown=.022*Math.min(1,edge)
     const height=(ground(...start)+.146)*(1-t)+z*t-crown
     const fade=Math.max(0,(edge-1)/.6)
     const ripple=.004*Math.sin(16*t+5*k)*Math.sin(Math.PI*t)
     out.push([...p,(height+ripple)*(1-fade)+(ground(...p)-.04)*fade])
   }
   return out
 }
 let prev=row(0)
 for(let i=1;i<=10;i++){
   const cur=row(i/10)
   for(let j=1;j<cur.length;j++){
     const shoulder=j<=2||j>=cur.length-2
     const color=0xabb7bd
     quad('paving',color,prev[j-1],cur[j-1],cur[j],prev[j])
   }
   prev=cur
 }
 flush()
}

// Broken aggregates along the plough blade and grit dragged back onto the road.
export function slush(api) {
 const {D,ground,tri,quad,flush,lerp,vec,unit,add}=api
 const {floor,ceil,sin,cos,hypot,min,max}=Math
 let seed=181214
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 function clod(p,axis,r,h,c){
   if(api.bank(...p)<.94)return
   const [x,y]=p,z=ground(x,y)+.125,[a,b]=axis
   const apex=[x+r*.17,y-r*.15,z+h],phase=rand()*6.28,ring=[],top=[]
   for(let j=0;j<5;j++){
     const angle=phase+j*1.257,rx=r*cos(angle)*(.7+.6*rand()),ry=r*.64*sin(angle)
     ring.push([x+a*rx-b*ry,y+b*rx+a*ry,z-.012])
     top.push([x+.69*(a*rx-b*ry),y+.69*(b*rx+a*ry),z+h*(.68+.21*sin(j+phase))])
   }
   for(let j=0;j<5;j++){
     const k=(j+1)%5
     quad('slush',c,ring[j],ring[k],top[k],top[j])
     tri('slush',c,top[j],top[k],apex)
   }
 }
 for(const f of D.roads)if(f.banks&&f.width>=3.3){
   for(const s of [-1,1]){
     const m=f.banks[+(s>0)]
     for(let i=1;i<f.p.length;i++){
       if(!(m[i-1]&&m[i]))continue
       const a=f.p[i-1],b=f.p[i],v=vec(a,b),u=unit(v),l=hypot(...v)
       for(let j=0;j<l;j+=.18+rand()*.45){
         const q=lerp(a,b,j/l),dirt=sin(q[0]*2.7+q[1]*.83)+cos(q[1]*3.2)
         if(dirt<-.58||rand()<.22)continue
         const side=[-u[1]*s,u[0]*s],pos=add(q,side,f.width/2-.063)
         const n=D.compact?2:3+floor(rand()*6)
         for(let k=0;k<n;k++){
           const p=add(add(pos,u,rand()*.54-.27),side,.13-rand()**2*.34)
           const size=.018+.144*rand()**2
           clod(p,u,size,size*(.29+.49*rand()),[0x978e7c,0x83827a,0xc0c2be,0xa9a399,0x74736d][floor(rand()*5)])
         }
       }
     }
   }
 }
 flush()
 // The packed path around the Wada ditch meets deep snow on the field side.
 // Taper at both bridgeheads and at the turn onto the porch apron.
 for(const f of D.roads)if([984794589,984794594].includes(f.id)){
   if(D.cut121&&f.id===984794589)continue
   const length=[0],p=f.p
   for(let i=1;i<p.length;i++)length.push(length.at(-1)+hypot(...vec(p[i-1],p[i])))
   const tangent=i=>unit(vec(p[max(0,i-1)],p[min(p.length-1,i+1)]))
   for(const s of [-1,1]){
     // East edge of 984794594 is already the stone-lined lip in banks.mjs.
     if(f.id===984794594&&s===1)continue
     let prev
     for(let i=1;i<p.length;i++){
       const n=ceil((length[i]-length[i-1])/.115)
       for(let j=+(i>1);j<=n;j++){
         const t=j/n,d=length[i-1]+t*(length[i]-length[i-1])
         if(d>15.5)break
         const [x,y]=lerp(p[i-1],p[i],t),[a,b]=unit(lerp(tangent(i-1),tangent(i),t))
         const gap=f.id===984794594?Math.abs(y+241.93):100
         const fade=max(0,min(1,(d-.8)/.85,(length.at(-1)-d-.87)/.85,(gap-.87)/.77,(15.5-d)/2))
         const wobble=.054*sin(3.2*d+s)+.044*cos(d*5.8)+.023*sin(d*11.4)
         const depth=(.19+.108*sin(d*1.54+s)+.064*cos(d*2.7)+wobble*.61)*fade
         const row=[[-.155,.0,.118],[-.08,.38,.14],[.04,.81,.147],[.16,1,.145],[.31,.91,.108],[.47,.54,.064],[.68,0,-.045]].map(([r,k,h])=>{
           const out=s*(f.width/2+r*(.9+wobble*1.6)+wobble)
           const u=x-b*out,v=y+a*out
           return [u,v,ground(u,v)-.08+fade*(h+.08)+k*depth]
         })
         if(prev)for(let k=1;k<row.length;k++)quad('powder',k<2?0xc2c9ca:0xe3ebf1,prev[k-1],row[k-1],row[k],prev[k])
         prev=row
       }
     }
   }
 }
 flush()
}

// Wada's west porch. Local axes run north along the boards, out from the wall, up.
// The formal entrance is documented. The carpentry and its wear are interpretation.
export function joinery(api){
 const {D,ground,tri,quad,block,rod,flush}=api
 const W=D.detail.wada,h=D.buildings.find(o=>o.id===W.id)
 const [cx,cy]=h.center,z=ground(cx,cy),a=h.ridge_deg*Math.PI/180
 const s=Math.sin(a),c=Math.cos(a)
 const P=(u,d,t)=>[cx-(W.width/2+d)*s+(u-2.78)*c,cy+(W.width/2+d)*c+(u-2.78)*s,z+t]
 let seed=(D.detail.seed^h.id^0x28a40)>>>0
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=v=>v[Math.floor(random()*v.length)]
 const heart=[0x694531,0x704c38,0x644331,0x73513a,0x66412f,0x77523e]
 const sawn=[0x815e47,0x956e4e,0x775541,0x8c654a]
 const iron=[0x322c27,0x554841,0x453731,0x574c41]
 const beam=(key,color,p,q,r,n=8,r2=r)=>rod(key,color,P(...p),P(...q),r,n,r2)
 const pin=(x,d,t,r)=>beam('iron',pick(iron),[x,d,t-.004],[x,d,t+.0017],r,9,r*.83)

 // Sweep a closed, rounded cross-section. The vertical profile wears faster
 // near the centre of each front lip, leaving the level walking surface intact.
 function board(l,r,d,e,b,t,color,rad,wear=0){
   const cap=pick(sawn),bevel=Math.min(rad*.48,.003)
   const cuts=[l,l+bevel,...(wear?[-1.02,-.58,-.16,.45,.97]:[]),r-bevel,r]
   let last
   for(const x of cuts){
     const ring=[],inset=(x===l||x===r)?bevel:0
     for(let k=0;k<4;k++){
       const front=k===0||k===3,top=k<2
       const radius=front?rad+(top?wear*Math.exp(-2*x*x):0):Math.min(.0011,rad)
       const u=front?e-radius:d+radius,v=top?t-radius:b+radius
       for(let j=0;j<=3;j++){
         const angle=(k+j/3)*Math.PI/2
         const rounded=Math.max(.00025,radius-inset)
         ring.push(P(x,u+rounded*Math.cos(angle),v+rounded*Math.sin(angle)))
       }
     }
     const centre=P(x,(d+e)/2,(b+t)/2)
     for(let i=0;i<ring.length;i++){
       const j=(i+1)%ring.length
       if(last)quad('crossgrain',color,last[i],last[j],ring[j],ring[i])
       if(x===l)tri('endgrain',cap,centre,ring[j],ring[i])
       if(x===r)tri('endgrain',cap,centre,ring[i],ring[j])
     }
     last=ring
   }
 }

 // Fine tapered marks following the fibres. No marks beyond the board edges.
 function polish(d,e,t,n){
   for(let i=0;i<n;i++){
     const len=.027+.21*random(),w=.00065+.002*random(),z=t+.00055
     const x=(random()<.5?1:-1)*(.035+len+.64*random()),y=d+.024+(e-d-.048)*random()
     const color=pick([0x937158,0x996c49,0x513527,0x825c43])
     quad('crossgrain',color,P(x-len,y,z),P(x,y-w,z),P(x+len*.72,y+w*.51,z),P(x,y+w,z))
   }
 }

 // Threshold, twin sliding tracks and a narrow rail across each transom.
 board(-1.025,1.025,.274,.434,.512,.571,0x806044,.007,.004)
 for(const d of [.353,.396])
   board(-.91,.91,d,d+.012,.57,.574,0x483529,.0014)
 for(const side of [-1,1]){
   const x=.43*side
   for(const t of [2.338,2.439])
     board(x-.389,x+.389,.244,.269,t-.01,t+.01,0x523726,.003)
   for(let j=0;j<9;j++){
     const v=x-.382+(j+.5)*.764/9
     block('wood',0x654730,P,v-.005,v+.005,.241,.26,2.329,2.507)
   }
   // Squared timber jambs and dark iron fittings flush with the pull plates.
   const u=side*.943
   block('wood',0x4b3225,P,u-.059,u+.059,.133,.322,.566,2.555)
   for(const t of [.72,2.41])
     beam('endgrain',0x976f4d,[u,.314,t],[u,.326,t],.014,8)
   for(const t of [1.341,1.477])
     beam('iron',0x392920,[side*.073,.284,t],[side*.073,.295,t],.0055)
   beam('iron',0x3c3028,[side*.073,.29,1.358],[side*.073,.29,1.46],.012,10)
   // Metal straps and timber pegs at the post foot and brace. Keep the lamp clear.
   const post=1.48*side
   for(const t of [.594,.693]){
     block('iron',0x3f3732,P,post-.102,post+.102,1.998,2.202,t,t+.026)
     for(const dx of [-.059,.059])
       beam('iron',0x776451,[post+dx,2.2,t+.013],[post+dx,2.207,t+.013],.008)
   }
   for(const t of [2.295,2.372])
     beam('endgrain',0x77523c,[post,2.185,t],[post,2.203,t],.014,8)
 }
 board(-1.05,1.05,.315,.36,2.555,2.665,0x68462e,.006)

 // Thirteen boards on joists, preserving the 5 mm joints of the earlier deck.
 const fixings=[-1.54,-.74,.74,1.54]
 for(const x of fixings)
   block('wood',0x413127,P,x-.051,x+.051,.06,2.36,.346,.52)
 for(let i=0;i<13;i++){
   const d=.25+i*.165
   board(-1.66,1.66,d,d+.16,.52,.546,pick(heart),.0019)
   polish(d,d+.16,.546,7)
   for(const x of fixings)pin(x+.007*(random()-.5),d+.077+.008*random(),.546,.007)
 }
 // Recessed plinth and stepped side cheeks, leaving the cut ends visible.
 // The dark bedding below the joints also retains the old joint heights.
 block('wood',0x352820,P,-1.56,1.56,.002,2.344,-.32,.343)
 block('wood',0x382821,P,-1.592,1.592,.004,2.381,.486,.52)
 for(const side of [-1,1]){
   for(let i=0;i<10;i++){
     const x=side*1.605
     block('wood',pick(heart),P,x-.031,x+.031,.014+.227*i,.236+.227*i,-.309,.507)
   }
   for(const t of [.032,.39]){
     const x=side*1.634
     block('wood',0x493227,P,x-.024,x+.024,.049,2.326,t,t+.096)
     for(const d of [.166,.929,1.665,2.24])
       beam('endgrain',pick(sawn),[x,d,t+.048],[side*1.66,d,t+.048],.013,8)
   }
 }
 for(let j=0;j<4;j++){
   const d=2.4+j*.33,t=.52-j*.13
   const previous=j?d-.33:2.344
   const top=j===0?.52:t-.049
   block('wood',0x372720,P,-1.55,1.55,previous,d-.045,-.32,top)
   if(j){
     // Two broad boards per tread, with a generously eased leading edge.
     for(let k=0;k<2;k++){
       const start=k?previous+.14:previous,end=k?d:previous+.1385
       board(-1.66,1.66,start,end,top,t,pick(heart),.005,k?.006:0)
       for(const x of fixings)pin(x+.007*(random()-.5),start+.08,t,.0085)
       polish(start,end,t,12)
     }
     for(const side of [-1,1]){
       const x=side*1.58
       block('wood',pick(heart),P,x-.043,x+.043,previous+.003,d-.042,-.303,top)
       for(const h of [t-.103,t-.193])
         beam('iron',pick(iron),[x,d-.113,h],[side*1.63,d-.113,h],.011)
     }
   }
   // Front riser with an inset seam and a continuous rounded nosing.
   const base=j===3?-.32:t-.147
   board(-1.635,1.635,d-.052,d-.012,base,top,0x503626,.004)
   if(j<3)board(-1.66,1.66,d-.02,d+.009,t-.06,t+.02,0x856046,.005,.006)
   for(const x of fixings)
     beam('endgrain',pick(sawn),[x,d-.02,t-.091],[x,d-.009,t-.091],.011,8)
 }
 flush()
}

// ENU metres. Static detail over the original roof geometry and winter guards.
export function thatch(api){
 const {D,roofs,screens,rod,quad,tri,add,lerp,flush}=api
 const {sin,cos,PI,abs,min,floor}=Math
 const wada=D.detail.wada.id,kuri=236248630
 const gold=[0xb3824b,0x956136,0x94693f,0xb9925c,0x79502c]
 const ends=[0x554134,0x473326,0x52382a,0x644733,0x392c25,0x73543a]
 const cord=[0xaa8963,0xbfa075,0x977755,0x806344]
 let seed
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[floor(rand()*a.length)]
 const jig=r=>r*(rand()*2-1)
 const tie=(p,q,r=.008,c=pick(cord))=>rod('reed',c,p,q,r,4)

 // Two faces of a narrow stalk bundle, tapering to a split point.
 function fibre(c,a,b,r,axis){
   const p=add(a,axis,r),q=add(a,axis,-r),m=lerp(a,b,.72)
   const u=add(m,axis,r*.68),v=add(m,axis,-r*.68)
   quad('reed',c,p,q,v,u)
   tri('reed',c,u,v,b)
 }

 function edge({P,R,Y,H,depth,pitch,hero},s){
   // Out from the cut face, along the eave, up from the exposed lower edge.
   const E=(a,v,b)=>P(s*(R+a),v,H+b)
   const along=E(0,1,0).map((a,i)=>a-E(0,0,0)[i])
   const margin=v=>.04+.026*sin(3.43*v+s)+.015*cos(11*v)+.011*sin(v*32-s)
   // Irregular cut. Shared boundaries between patches, independently frayed tips.
   const profile=v=>{
     const d=margin(v),m=.38+.1*cos(v*5)
     return [E(-.19,v,.19*pitch-.009),E(.034,v,-d),E(.065+d*.3,v,depth*m),
       E(.044+d*.52,v,depth*(m+.2)),E(.016+d*.14,v,depth-.037),E(-.008,v,depth-.01)]
   }
   D.skipEave=hero&&s<0
   let v=-Y,row=profile(v)
   while(v<Y){
     const next=min(Y,v+.107+rand()*.16),end=profile(next),bias=jig(.034)
     for(let i=1;i<row.length;i++)
       quad('reed',pick(i<3?gold:ends),row[i-1],end[i-1],end[i],row[i])
     const n=(s<0?27:13)+floor(rand()*9)
     for(let k=0;k<n;k++){
       const y=v+(next-v)*rand(),d=margin(y)
       const upper=rand()<.44
       const top=depth*(upper?.64+rand()*.34:.17+rand()*.37)
       const bottom=upper?top-depth*(.19+rand()*.28):-d-.018-rand()**3*.163
       const a=E(upper?.018:.049,y,top)
       const b=E(.073+rand()*.076,y+bias+jig(.026),bottom)
       fibre(pick(upper||rand()<.27?ends:gold),a,b,.004+.009*rand(),along)
     }
     v=next
     row=end
   }
   D.skipEave=false
   // Cut back the poles under the west porch so the two roofs do not cross.
   const porch=hero&&s<0
   const spans=porch?[[-Y+.1,-4.2],[-1.36,Y-.1]]:[[-Y+.1,Y-.1]]
   for(const [a,b] of spans){
     const rail=v=>E(-.17,v,-.063)
     rod('wood',0x70472e,rail(a),rail(b),.064,9)
     rod('wood',0x583524,E(-.33,a,.115),E(-.33,b,.115),.052,8)
     for(let y=a+.22;y<b-.06;y+=1.02+jig(.16)){
       const T=(d,l,h)=>E(d,y+l,-.184-d*.25+h)
       rod('wood',0x563623,T(-.61,0,0),T(.13,0,0),.071,10)
       rod('wood',0x513524,T(-.13,0,0),E(-.59,y,.59*pitch+.024),.058,7)
       // A continuous helical winding over the round projecting pole.
       const ring=(t,d)=>T(.094-.125*t+d,.078*cos(12*PI*t),.078*sin(12*PI*t))
       D.skipEave=hero&&s<0&&D.fullEave
       const n=s<0?48:30
       for(let j=0;j<n;j++)
         quad('reed',pick(cord),ring(j/n,0),ring((j+1)/n,0),
           ring((j+1)/n,-.018),ring(j/n,-.018))
       D.skipEave=false
       for(const k of [-1,1]){
         const x=E(-.17,y+k*.088,.037),q=T(-.131,-k*.078,-.066)
         tie(x,q,.013)
         tie(E(-.168,y+k*.104,.027),T(-.135,-k*.061,-.075),.009)
       }
     }
   }
   // The gable section follows the pitch, with shorter fibres near the ridge.
   for(const sign of [-1,1]){
     for(let x=.075;x<R-.08;x+=.014+.033*rand()){
       const b=depth*(.1+.85*rand()),d=.065+.21*rand()
       const G=(u,v,t)=>P(s*u,sign*(Y+v),H+(R-u)*pitch+t)
       fibre(pick(b<.33*depth?gold:ends),G(x,-.004,b),G(x+d,.018+rand()*.041,b+jig(.06)),
         .006+rand()*.012,[0,0,1])
     }
   }
 }

 function guard({u,bay,Q,h,s},P){
   // Preserve the clear strips on the winter guards. Only the guard beside
   // Wada's west door receives a lower woven insert.
   const outward=P(s,0,0).map((v,i)=>v-P(0,0,0)[i])
   const W=(x,t,d)=>add(Q(u+x,t),outward,d)
   for(const x of [.046,bay-.046]){
     rod('wood',0x765034,W(x,-.078,.064),W(x,1.035,.064),.031,7)
     for(const t of [.17,.65,1])for(const k of [-1,1]){
       const a=W(x-k*.046,t-.024,.029),b=W(x+k*.034,t+.023,.04)
       const c=W(x,t,.104)
       tie(a,c,.007,0x544d39)
       tie(c,b,.007,0x6a6452)
     }
   }
   if(h.id!==wada||s>0||abs(u+bay/2+2.78)>2.12)return
   const l=.078,r=bay-.078
   quad('reed',0x886947,W(l,.035,.02),W(r,.035,.02),W(r,.626,.02),W(l,.626,.02))
   for(let x=l;x<r;x+=.012+rand()*.009){
     const p=W(x,.029+jig(.012),.028),q=W(x+.016+jig(.01),.627+jig(.021),.026)
     rod('reed',pick(gold),p,q,.009+rand()*.004,4,.008)
   }
   for(const t of [.245,.452,.57]){
     let prev=W(l,t,.049)
     for(let j=1;j<=34;j++){
       const p=W(l+(r-l)*j/34,t+.004*sin(j*.8),j%2?.037:.049)
       tie(prev,p,.005,0x765234)
       prev=p
     }
   }
 }

 for(const roof of roofs){
   const id=roof.h.id
   if(id!==wada&&id!==kuri&&id!==236248680)continue
   seed=(id^D.detail.seed^0x7d463425)>>>0
   for(const side of [-1,1])edge(roof,side)
   for(const panel of screens)if(panel.h.id===id)guard(panel,roof.P)
   flush()
 }
}

// Local frame (x along facade, y outward, z from the existing floor).
export function neighbours(api){
 const {D,shells,doors,quad,block,rod,flush,snow,dark,metal,boards}=api
 const {hypot,min,max,floor,sin,ceil}=Math
 let seed
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[floor(rand()*a.length)]
 for(const {h,top,winding,stories,high,floor:z,windows} of shells){
   if(h.custom||D.compact&&h.distance>15)continue
   seed=(h.id^0x191214)>>>0
   const trim=pick([0x35231d,0x6d4932,0x544137,0x423431,0x775740])
   const depth=.096+.15*rand(),style=floor(rand()*4)
   const pts=h.p
   for(let k=0;k<pts.length;k++){
     const [x,y]=pts[k],[X,Y]=pts[(k+1)%pts.length],len=hypot(X-x,Y-y)
     if(len<2)continue
     const dx=(X-x)/len,dy=(Y-y)/len
     const P=(u,d,t)=>[x+dx*u+winding*dy*d,y+dy*u-winding*dx*d,z+t]
     const box=(c,a,b,d,e,l,r,key='wood')=>block(key,c,P,a,b,d,e,l,r)
     const bar=(c,p,q,r,key='wood')=>rod(key,c,P(...p),P(...q),r,4)
     const face=(c,a,b,d,l,r,key='wood')=>quad(key,c,P(a,d,l),P(b,d,l),P(b,d,r),P(a,d,r))
     const [cx,cy]=P(len/2,0,0)
     let dist=Infinity,front=-1
     for(const [u,v] of D.route){
       const r=(u-cx)**2+(v-cy)**2
       if(r>=dist)continue
       dist=r
       front=winding*((u-cx)*dy-(v-cy)*dx)
     }
     dist=Math.sqrt(dist)
     if(front<-.5*dist||dist>(D.compact?19:45))continue
     const near=dist<17,rich=near&&(!D.compact||dist<10)
     const bays=max(1,floor(len/2.1)),width=len/bays
     seed=(h.id^Math.imul(k+1,38873)^0x191214)>>>0
     // Connect the existing downpipe to a gutter under the first-storey roof.
     if(len>5&&h.distance<15&&rich&&h.distance>1.3){
       const [p,q]=P(.23,.71,0)
       const outlet=doors.every(([u,v])=>hypot(u-p,v-q)>1.29)
       if(outlet){
         box(metal,.018,len-.018,.696,.776,2.447,2.511,'iron')
         box(0x413b37,.127,.333,.63,.79,2.312,2.461,'iron')
         for(const t of [.34,1.31,2.26]){
           bar(0x383432,[.23,.71,t],[.23,.71,t+.043],.084,'iron')
         }
       }
     }
     // Gable boarding and exposed verge trim above the existing upper beam.
     if(!h.steep&&len>3.1){
       const n=ceil(len/(near?.165:.33)),base=high-.57
       for(let j=0;j<n;j++){
         const a=j*len/n,b=(j+1)*len/n-.009
         const H=u=>top(P(u,0,0))-z-.17
         if(min(H(a),H(b))<=base)continue
         quad('wood',pick(boards),P(a,.041,base),P(b,.041,base),P(b,.041,H(b)),P(a,.041,H(a)))
       }
       box(trim,0,len,.018,.137,base-.082,base+.033)
     }
     // Separate hoods, with the underside and the snow following the same pitch.
     function hood(a,b,base,e){
       const E=(u,d,t)=>P(u,d,base-.24*d+t)
       block('iron',0x444243,E,a,b,.012,e,-.05,0)
       const n=ceil((b-a)/.33)
       let last
       for(let j=0;j<=n;j++){
         const u=a+(b-a)*j/n,h=.085+.023*sin(5*u)+.022*rand()
         const row=[[.04,.057],[e*.82,h],[e+.024,.82*h],[e+.049,.43*h],[e,-.014]].map(([d,z])=>E(u,d,z))
         if(last)for(let i=1;i<row.length;i++)quad('powder',snow,last[i-1],row[i-1],row[i],last[i])
         last=row
       }
       for(const u of [a+.106,b-.106]){
         rod('wood',trim,E(u,.026,-.074),E(u,e,-.074),.06)
         rod('wood',dark,E(u,.029,-.245),E(u,e*.73,-.091),.036)
       }
     }
     for(let j=0;j<bays;j++){
       seed=(h.id^Math.imul(k+1,38873)^Math.imul(j+1,97403)^0x191214)>>>0
       const mid=(j+.5)*width,a=mid-width*.386,b=mid+width*.386
       const [px,py]=P(mid,0,0)
       const entry=doors.some(([u,v])=>hypot(px-u,py-v)<width*.5+1.01)
       const safe=h.distance>1.18
       if(near&&stories>1){
         box(trim,a-.102,a-.03,.025,.112,2.88,high-.52)
         if(style===1||style===3){
           for(let m=0;m<6;m++)
             face(pick(boards),mid-width*.5,mid+width*.5,.054,2.716+m*.091,2.797+m*.091)
         }
       }
       for(let fl=stories-1;fl>=0;fl--){
         if(!fl&&(!safe||entry))continue
         const lo=.72+2.7*fl,hi=lo+1.29
         if(windows&&!windows[k+'/'+fl+'/'+j]){
           // A closed slatted panel or a service box sits only in a blind bay.
           if(!near)continue
           if(fl||style===0){
             box(dark,a,b,.025,.088,lo,hi)
             for(let m=0;m<13;m++){
               const t=lo+.097*m
               face(pick(boards),a+.042,b-.042,.113,t,t+.073)
             }
             for(const u of [a+.022,mid,b-.022])box(trim,u-.032,u+.032,.045,.134,lo,hi)
           }else if(rich){
             const u=b-.33
             box(0x736d61,u-.16,u+.16,.018,.185,1.04,1.48,'iron')
             box(0x464740,u-.085,u+.085,.185,.193,1.286,1.37,'glass')
             for(let m=0;m<4;m++)face(metal,u-.103,u+.103,.196,1.093+m*.033,1.106+m*.033,'iron')
             for(const v of [u-.09,u+.09])bar(metal,[v,.077,.11],[v,.077,1.04],.019,'iron')
             bar(metal,[u,.07,1.48],[u,.07,2.63],.022,'iron')
             // Short wall rack, bent wire hooks and a folded cloth under the eave.
             if(width>2.2&&j%2===0){
               const l=a+.075,m=l+.61
               box(trim,l,m,.027,.097,1.74,1.838)
               for(let i=0;i<3;i++){
                 const v=l+.083+i*.219
                 bar(metal,[v,.08,1.787],[v,.195,1.745],.012,'iron')
                 bar(metal,[v,.195,1.745],[v,.199,1.803],.012,'iron')
               }
               const cloth=pick([0x6b7066,0x414e5a,0x977659])
               for(let i=0;i<7;i++){
                 const u=l+.164+i*.039,v=u+.039
                 const hem=x=>P(x,.17+.018*sin(87*x),1.275+.035*sin(32*x))
                 const fold=x=>P(l+.302+(x-l-.302)*.23,.184,1.775)
                 quad('homes',cloth,hem(u),hem(v),fold(v),fold(u))
               }
             }
           }
           continue
         }
         const d=fl?depth:.084
         for(const u of [a-.031,b+.031])box(trim,u-.034,u+.034,.015,d,lo-.07,hi+.057)
         box(trim,a-.081,b+.081,.019,d+.041,hi,hi+.076)
         box(dark,a-.08,b+.08,.013,d+.069,lo-.082,lo-.005)
         if(!near)continue
         if(fl){
           if(style===2||rand()<.23)hood(a-.128,b+.128,hi+.321,.412+rand()*.19)
           const shutter=rand()<.58
           if(shutter){
             const left=rand()<.5,r=min(.113,(.114*width-.091)/2),u=left?a-.074-r:b+.074+r
             box(trim,u-r,u+r,.036,d+.036,lo,hi)
             for(let m=0;m<10;m++)face(pick(boards),u-r,u+r,d+.042,lo+.127*m,lo+.127*m+.099)
           }
           if(rich&&style!==2&&rand()<.47){
             const e=d+.162
             for(const u of [a+.082,b-.082]){
               bar(trim,[u,.045,lo-.105],[u,e,lo-.105],.044)
               bar(trim,[u,e,lo-.125],[u,e,lo+.28],.036)
             }
             bar(trim,[a,e,lo+.256],[b,e,lo+.256],.049)
             bar(dark,[a,e,lo-.075],[b,e,lo-.075],.041)
             for(let u=a+.22;u<b-.1;u+=.146)bar(trim,[u,e,lo-.065],[u,e,lo+.25],.017)
             if(rand()<.68)bar(snow,[a+.05,e,lo+.306],[b-.053,e,lo+.306],.034,'snow')
           }else if(rand()<.72)box(snow,a,b,d-.028,d+.059,lo-.006,lo+.029,'snow')
         }else if(len<=5&&rich)hood(a-.137,b+.137,hi+.385,.466)
       }
     }
   }
 }
 flush()
}

// Trial layer R1.10. Consume the same profile at both ends of each convex turn.
export function corners(api,swell){
 const {shells,unit,vec,quad,snow,flush,add}=api
 let count=0
 for(const {h,top,winding} of shells){
   const pts=h.p
   for(let i=0;i<pts.length;i++){
     const a=pts[(i+pts.length-1)%pts.length],p=pts[i],b=pts[(i+1)%pts.length]
     const u=vec(a,p),v=vec(p,b)
     if(Math.min(Math.hypot(...u),Math.hypot(...v))<.4)continue
     const turn=Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1])
     if(turn*winding<.015)continue
     const [dx,dy]=unit(u),start=Math.atan2(-dx*winding,dy*winding)
     const n=Math.ceil(Math.abs(turn)/.18),j=swell(...p),d=.23+.17*j,z=top(p)
     // R1.8 edge profile, with two extra sub-surface points to close the exposed soffit.
     const rows=[[0,.407],[.02,.407],[.11,.46+.09*j],[d,.43+.15*j],
        [d+.07,.36+.17*j],[d+.08,.25+.18*j],[d+.025,.154+.15*j],[.095,.12],[0,.12]]
     const section=(k)=>{
       const angle=start+turn*k/n,normal=[Math.cos(angle),Math.sin(angle)]
       return rows.map(([w,t])=>[...add(p,normal,w),z+t])
     }
     let last=section(0)
     for(let k=1;k<=n;k++){
       const next=section(k)
       for(let m=1;m<rows.length;m++){
         if(m===1)api.tri('mantle',snow,last[0],next[m],last[m])
         else if(m===rows.length-1)api.tri('mantle',snow,last[m-1],next[m-1],last[m])
         else quad('mantle',snow,last[m-1],next[m-1],next[m],last[m])
       }
       last=next
     }
     // The fascia in baseValley ends 12 cm out from each wall.
     // Meet adjacent boards at the mitre, retaining the existing elevation.
     const face=(angle)=>[.12*Math.cos(angle),.12*Math.sin(angle)]
     const l=face(start),r=face(start+turn),m=add(l,r,1)
     const scale=1/(1+Math.cos(turn))
     if(scale<6){
       const mid=m.map(k=>k*scale)
       const P=(d,k)=>[p[0]+d[0],p[1]+d[1],z+k]
       const c=0x392e2b
       for(const [a,b] of [[l,mid],[mid,r]]){
         quad('wood',c,P(a,-.23),P(b,-.23),P(b,.11),P(a,.11))
         api.tri('wood',c,P([0,0],-.23),P(b,-.23),P(a,-.23))
         api.tri('wood',c,P([0,0],.11),P(a,.11),P(b,.11))
       }
     }
     count++
   }
 }
 flush()
 return count
}

// Lower continuous hoods over the ground floor only. ENU metres.
export function canopies(api){
 const {D,shells,doors,ground,tri,quad,rod,flush,snow,ice}=api
 const {hypot,ceil,sin,cos,min}=Math
 for(const {h,winding,floor} of shells){
   if(h.custom||h.distance>=15)continue
   // Follow any corrected structural elevation. The DEM remains unchanged
   // for local clearance checks at the icicles.
   const z=floor-.3,points=h.p,n=points.length
   let seed=(D.detail.seed^h.id^0x1435abe)>>>0
   const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
   const trim=[0x523427,0x644739,0x493630,0x563e33][h.id%4]
   // Mirror the original eligibility and the 0.71 m rafter projection.
   const edges=points.map(([x,y],i)=>{
     const [a,b]=points[(i+1)%n],len=hypot(a-x,b-y)
     if(len<=5)return null
     return {len,dx:winding*(b-y)/len,dy:winding*(x-a)/len}
   })
   // The same mitre vector works at every offset, from the fascia's inner
   // face out to the snow lip. Both adjacent slopes consume the same joint.
   const joints=points.map((p,i)=>{
     const a=edges[(i+n-1)%n],b=edges[i]
     if(!a||!b)return null
     const dot=1+a.dx*b.dx+a.dy*b.dy
     if(dot<.4)return null
     return {dx:(a.dx+b.dx)/dot,dy:(a.dy+b.dy)/dot}
   })
   for(let i=0;i<n;i++){
     const edge=edges[i]
     if(!edge)continue
     const j=(i+1)%n,a=points[i],b=points[j]
     const l=joints[i]||edge,r=joints[j]||edge
     const at=(t,d,u)=>[
       (1-t)*(a[0]+l.dx*d)+t*(b[0]+r.dx*d),
       (1-t)*(a[1]+l.dy*d)+t*(b[1]+r.dy*d),z+u]
     function strip(k,c,p,q,r,s){
       if(winding>0)quad(k,c,p,q,r,s)
       else quad(k,c,s,r,q,p)
     }
     // Keep the existing rafters and downpipes. The exposed board is a
     // bevelled box sharing its top edge with the overhanging snow.
     const wood=[[.772,2.868],[.780,2.851],[.780,2.761],[.766,2.732],
                 [.64,2.732],[.64,2.797],[0,3.04]]
     const colors=[0x614335,trim,0x493126,0x392822,trim,0x494543]
     for(let k=1;k<wood.length;k++){
       const p=wood[k-1],q=wood[k]
       strip(k===6?'iron':'wood',colors[k-1],at(0,...p),at(0,...q),at(1,...q),at(1,...p))
     }
     if(!joints[i]){
       rod('wood',trim,at(0,.01,2.999),at(0,.74,2.787),.068)
     }
     if(!joints[j]){
       rod('wood',trim,at(1,.01,2.999),at(1,.74,2.787),.068)
     }
     // Evaluate drift in world space so the cap, underside and lip close
     // exactly at both endpoints, including opposite polygon windings.
     function profile(t){
       const [x,y]=at(t,.77,0)
       const w=.43*sin(x*1.7+y*.75)+.32*cos(y*2.9-x*.62)+.17*sin(x*6.1+y*4.85)
              +.08*sin(x*10.1-y*11.3)
       const deep=.5+.5*w
       const d=.815+.093*deep
       return [[0,3.16+.016*w],[.29,3.085+.035*w],[.57,3.027+.055*w],
               [d-.095,2.973+.07*w],[d-.015,2.924+.069*w],[d,2.864+.041*w],
               [d-.022,2.831+.03*w],[.772,2.868]].map(([u,v])=>at(t,u,v))
     }
     function close(t,row){
       const loop=row.concat(wood.slice(1).map(p=>at(t,...p)))
       const center=at(t,.676,2.90)
       for(let k=0;k<loop.length;k++){
         const p=loop[k],q=loop[(k+1)%loop.length]
         const snowy=k<row.length-1
         const plus=(t===1)===(winding>0)
         tri(snowy?'snow':'wood',snowy?snow:trim,center,plus?p:q,plus?q:p)
       }
     }
     const steps=ceil((edge.len+1.42)/(D.compact?.47:.228))
     let prev=profile(0)
     if(!joints[i])close(0,prev)
     for(let k=1;k<=steps;k++){
       const row=profile(k/steps)
       for(let m=1;m<row.length;m++)
         strip('mantle',snow,prev[m-1],prev[m],row[m],row[m-1])
       prev=row
     }
     if(!joints[j])close(1,prev)
     // Short, sparse melt groups, away from doors. The clearance check
     // follows the DEM locally rather than a single height at the centroid.
     for(let u=.65+rand()*2.9;u<edge.len-.52;u+=2.4+rand()*5.6){
       if(rand()>.60)continue
       const count=1+Math.floor(rand()*4)
       for(let k=0;k<count;k++){
         const t=(u+k*(.066+.038*rand()))/edge.len
         const [x,y,cap]=profile(t)[6]
         const length=min(.074+.27*rand()**2,cap-ground(x,y)-2.34)
         if(length<.075||doors.some(([a,b])=>hypot(a-x,b-y)<1.86))continue
         rod('ice',ice,[x,y,cap+.034],[x,y,cap-length],.012+rand()*.019,6,.0018)
       }
     }
   }
 }
 flush()
}

// Two interpreted street elevations. Coordinates follow each footprint edge.
export function frontages(api){
 const {shells,doors,quad,block,rod,flush,boards,dark,metal}=api
 const {ceil,floor,hypot,min,max}=Math
 let seed
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[floor(rand()*a.length)]
 for(const {h,top,winding,side,stories,floor:z,windows} of shells){
   const long=h.id===1466646310
   if((!long&&h.id!==236408794)||h.custom||stories!==1)continue
   const cedar=long?0x5e3c28:0x49352b,trim=long?0x362620:0x684735
   const p=h.p
   for(let k=0;k<p.length;k++){
     const a=p[k],b=p[(k+1)%p.length],L=hypot(b[0]-a[0],b[1]-a[1])
     const dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L
     if(L<5)continue
     const P=(u,d,t)=>[a[0]+u*dx+d*dy*winding,a[1]+u*dy-d*dx*winding,z+t]
     const box=(c,l,r,d,e,y,Y,key='wood')=>block(key,c,P,l,r,d,e,y,Y)
     const bar=(c,A,B,r,key='wood',n=4)=>rod(key,c,P(...A),P(...B),r,n)
     const flat=(c,l,r,d,y,Y,key='wood')=>quad(key,c,P(l,d,y),P(r,d,y),P(r,d,Y),P(l,d,Y))
     const gable=side(a)*side(b)<0,street=winding*dy>.78
     if(!street&&!gable)continue
     seed=(0x101214^h.id^Math.imul(k+1,38873))>>>0
     const count=max(1,floor(L/2.1)),width=L/count
     // Gable tie and rake boards follow the actual split at the ridge.
     if(gable){
       const m=L*side(a)/(side(a)-side(b)),H=u=>top(P(u,0,0))-z-.25
       const base=2.963,tip=H(m)
       if(!long){
         // Short facade: narrow courses of overlapping weatherboards.
         for(let j=0;base+j*.147<tip-.113;j++){
           const y=base+.147*j,t=y+.143
           const l=v=>m*max(0,(v-H(0))/(tip-H(0)))
           const r=v=>L-(L-m)*max(0,(v-H(L))/(tip-H(L)))
           quad('wood',pick(boards),P(l(y),.096,y),P(r(y),.096,y),P(r(t),.056,t),P(l(t),.056,t))
         }
       }
       box(trim,.08,L-.08,.012,.204,base-.101,base+.048)
       for(const end of [0,L]){
         bar(dark,[end,.156,H(end)],[m,.156,tip],.108)
         const x=m+(end-m)*.55
         box(cedar,x-.072,x+.072,.053,.172,base,H(x))
         const joint=x+(m-x)*.47
         bar(cedar,[x,.157,base+.021],[joint,.157,H(joint)-.038],.079)
         for(const u of [x-.041,x+.041])
           bar(0x261d1a,[u,.203,base-.024],[u,.221,base-.024],.016,'iron',6)
       }
       if(long){
         // Paired recessed ventilation grilles below the king post.
         box(dark,m-.097,m+.097,.038,.198,base,tip)
         for(const s of [-1,1]){
           const u=m+s*.757,l=u-.548,r=u+.548,y=base+.164,t=min(H(l),H(r))-.179
           box(0x211d1a,l,r,.043,.115,y,t)
           for(let j=0;j<12;j++){
             const x=l+.05+.09*j
             box(pick(boards),x-.022,x+.022,.093,.173,y,t)
           }
           for(const b of [y,t])box(trim,l-.094,r+.094,.066,.208,b-.043,b+.043)
           for(const x of [l,r])box(cedar,x-.039,x+.039,.077,.182,y,t)
         }
       }else{
         box(cedar,m-.083,m+.083,.038,.171,base,tip)
         for(const s of [-1,1]){
           const u=m+s*.81
           bar(dark,[u,.143,base+.031],[m,.143,tip-.22],.086)
         }
         box(0x3c2b21,m-.231,m+.231,.022,.21,tip-.22,tip-.077)
       }
     }
     // Hooks and a wrapped reed roll on a narrow head rail. The cords return
     // to the wall behind the roll, clear of the downpipe at x=.23.
     function shade(l,r,drop){
       box(trim,l-.045,r+.045,.028,.235,2.163,2.218)
       const y=2.106-drop
       for(let j=0;j<ceil(drop/.025);j++){
         const t=2.106-j*.025
         bar(pick([0x84633e,0x966f40,0xb08b59]),[l,.214,t],[r,.214,t],.012,'straw',5)
       }
       bar(0x906739,[l-.029,.212,y],[r+.029,.212,y],.057,'straw',9)
       for(let i=0;i<5;i++){
         const x=l+.081+i*(r-l-.162)/4
         bar(0x51402c,[x,.223,y],[x,.223,2.166],.006)
         if(i===1||i===3){
           bar(0x3d3329,[x-.014,.212,y],[x+.014,.212,y],.064,'wood',9)
           bar(0x5e4d35,[x,.269,y],[x,.236,2.177],.009)
         }
       }
     }
     // A shallow rail under the sill supports an unmarked timber planter
     // with bare stems. Positions are local to the two selected end walls.
     function planter(mid){
       const l=mid-.407,r=mid+.407
       for(const u of [l+.075,r-.075]){
         bar(dark,[u,.028,.468],[u,.389,.468],.045)
         bar(trim,[u,.026,.228],[u,.321,.443],.041)
       }
       box(0x422f23,l,r,.122,.367,.486,.667)
       box(0x2d241d,l+.024,r-.024,.143,.342,.667,.683,'stone')
       for(let j=0;j<7;j++)box(pick(boards),l+j*.116,l+j*.116+.111,.355,.388,.485,.692)
       for(const y of [.523,.653])box(metal,l-.015,r+.015,.383,.396,y,y+.017,'iron')
       for(let i=0;i<13;i++){
         const x=l+.071+.658*rand(),d=.171+.123*rand(),h=.108+rand()**2*.324
         const bend=.17*(rand()-.5),joint=[x+bend*.28,d,.681+h*.47]
         bar(0x614831,[x,d,.671],joint,.007,'bark')
         for(const s of [-1,1])bar(0x715235,joint,[x+bend+s*.057,d+s*.024,.682+h*(.68+.32*rand())],.004,'bark')
       }
     }
     for(let j=0;j<count;j++){
       const mid=(j+.5)*width,l=mid-width*.386,r=mid+width*.386
       const [x,y]=P(mid,0,0)
       if(doors.some(([u,v])=>hypot(u-x,v-y)<width*.5+1))continue
       const open=windows[k+'/0/'+j]
       // Existing firewood and shutters on the shorter, street-facing wall.
       if(!long&&street){
         if(j===0||j===1||j===2||j===5)continue
         if(j===4){
           for(const u of [l+.114,r-.114]){
             box(0x2f2721,u-.028,u+.028,.123,.179,.743,1.991)
             for(const t of [.86,1.827])box(metal,u-.049,u+.049,.157,.192,t,t+.081,'iron')
           }
           // A short broom on a peg under the eave, above the snow drift.
           const x=r-.114
           bar(metal,[x,.139,1.929],[x,.306,1.942],.017,'iron',6)
           for(const s of [-1,1])bar(0x6a5234,[x,.258,1.947],[x+s*.021,.258,1.852],.007)
           bar(0x835b35,[x,.259,1.865],[x+.037,.268,1.402],.019,'wood',7)
           for(let i=0;i<32;i++){
             const u=(i-15.5)/15.5,d=.269+.035*(rand()-.5)
             bar(pick([0x84633e,0x966f40,0xb08b59]),[x+.031+u*.026,d,1.473],
                 [x+.065+u*.124,d+.013,1.14+rand()*.028],.009,'straw',5)
           }
           for(const t of [1.455,1.421,1.38])
             box(0x40372c,x-.029,x+.109,.236,.299,t,t+.013)
         }
         continue
       }
       if(!open)continue
       const key=long?(street?[0,1,2,2,3,1,0,2,1,3][j]:[1,3,2,0,1][j]):(j+k)%3
       // Deeper sliding stiles, stops, low lattice and transoms. Retain the
       // original pane geometry and all lit/unlit decisions.
       const mullion=l+.4*(r-l)+.023
       box(trim,mullion-.033,mullion+.033,.048,.118,.718,2.012)
       for(const t of key===0?[1.073,1.737]:key===2?[.944,1.178,1.772]:[1.796])
         box(cedar,l,r,.055,.092,t-.013,t+.013)
       if(key===1||key===3){
         const t=key===1?1.029:1.381
         box(trim,l-.041,r+.041,.054,.21,.617,.704)
         box(trim,l-.041,r+.041,.109,.201,t,t+.049)
         const n=ceil((r-l)/(long?.096:.141))
         for(let i=0;i<=n;i++){
           const u=l+i*(r-l)/n
           box(pick(boards),u-.016,u+.016,.131,.171,.681,t)
         }
         for(const u of [l,r])box(dark,u-.023,u+.023,.052,.203,.679,t+.056)
       }
       if(long&&street&&[3,4,8].includes(j))shade(l,r,j===4?.437:.195)
       if(gable&&((long&&k===2&&j===3)||(!long&&k===1&&j===2)))planter(mid)
     }
   }
 }
 flush()
}

// Binen Yumeromu. Static winter interpretation. All dimensions in metres.
export function museum(api){
 const {roofs,rod,quad,tri,block,flush,snow,dark,boards}=api
 const {P,A,L,H}=roofs.find(o=>o.h.id===236248680)
 const {sin,cos,PI}=Math
 // Positive x is the viewer's right when facing the eastern wall.
 const F=(x,d,z)=>P(A+d,x+4.95,z)
 const box=(c,a,b,d,e,h,t,k='wood')=>block(k,c,F,a,b,d,e,h,t)
 const bar=(c,a,b,r,k='wood',n=7)=>rod(k,c,F(...a),F(...b),r,n)
 const panel=(c,l,r,d,b,t,k='wood')=>quad(k,c,F(l,d,b),F(r,d,b),F(r,d,t),F(l,d,t))
 const lo=-L-4.95,hi=L-4.95
 let seed=236248680
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const timber=()=>boards[Math.floor(rnd()*boards.length)]
 api.entryPoints.museum=F(0,0,0)
 api.doors.push(F(0,0,0))
 for(let i=lo;i<hi;i+=.17)panel(timber(),i,Math.min(i+.162,hi),.045,.4,H)
 for(let i=lo;i<hi;i+=.51){
   box(rnd()<.6?0x746e64:0x77736c,i,Math.min(i+.49,hi),.03,.28,-.48,.29+rnd()*.029,'stone')
 }
 for(const x of [lo,lo+2,lo+4,lo+6,lo+8,-2.87,-.91,.91,2.96,hi])
   box(0x39271f,x-.08,x+.08,.047,.224,.24,H)
 for(const z of [.32,2.32,H-.12])box(0x39271f,lo,hi,.065,.185,z,z+.142)
 // Far end of the facade with deep shoji lights and removable storm boards.
 for(let i=0;i<5;i++){
   const a=lo+i*2+.09,b=a+1.79
   panel(i===2?0xf9cd8c:0x4a4b49,a,b,.141,.78,2.18,i===2?'light':'glass')
   for(let j=0;j<=8;j++)bar(dark,[a+j*.223,.176,.78],[a+j*.223,.176,2.19],j%4?.013:.029)
   for(let j=0;j<4;j++)bar(dark,[a,.177,.78+j*.47],[b,.177,.78+j*.47],.021)
   box(dark,a,b,.09,.38,.665,.78)
   box(snow,a,b,.214,.39,.78,.821,'snow')
   for(let j=0;j<5;j++)box(timber(),a,b,.18,.278,.37+j*.135,.487+j*.135)
 }
 // Sliding panels, upper translucent strips and the dark reveal behind the noren.
 for(const side of [-1,1]){
   const left=side<0?-2.78:1
   for(let j=0;j<8;j++)panel(timber(),left+j*.222,left+j*.222+.217,.18,.34,1.81)
   panel(side<0?0xd4ac83:0x9ca5a5,left,left+1.77,.183,1.82,2.26,side<0?'light':'glass')
   for(let j=0;j<=10;j++)bar(0x826341,[left+j*.177,.2,1.82],[left+j*.177,.2,2.26],.012)
   box(0x573827,left,left+1.78,.142,.22,1.77,1.824)
 }
 panel(0x120e0e,-.848,.848,.144,.3,2.32)
 for(const x of [-.805,.805])box(dark,x-.034,x+.034,.15,.25,.27,2.32)
 box(0x755137,-.92,.92,.07,.37,.22,.306)
 for(let i=0;i<2;i++)box(0x777068,-1.03,1.03,.26+i*.36,.63+i*.36,-.37,.246-i*.126,'stone')
 bar(0x453123,[-.76,.295,2.26],[.76,.295,2.26],.023)
 for(const side of [-1,1]){
   function cloth(j,k){
     const x=side*(.014+j*.57+.032*k*k)
     return F(x,.306+.033*sin(36*x+k)+.023*sin(15*x-3*k)+.027*k,2.26-k*(1.37+.018*sin(12*x)))
   }
   for(let j=0;j<24;j++)for(let k=0;k<15;k++){
     const v=(a,b)=>cloth((j+a)/24,(k+b)/15)
     quad('linen',k===14?0xb7b2a1:0xddd8c8,v(0,0),v(1,0),v(1,1),v(0,1))
   }
 }
 // Live-edge sign, irregular silhouette and fixed ink stencil in local space.
 const sign=(t,b)=>F((t-.5)*3.49,.324,2.48+.24*sin(t*PI)+b)
 for(let j=0;j<36;j++){
   const S=(i,b)=>sign(i/36,b*.5+.045*sin(i*.38+b)+.018*cos(i*2+b))
   quad('wood',0x94613a,S(j,0),S(j+1,0),S(j+1,1),S(j,1))
 }
 const ink=[[0,10,52,1,10,52,2,10,52,3,10,52,4,10,52,5,28,33,6,28,33,7,28,33,8,27,34,9,12,50,10,12,50,11,12,50,12,12,50,13,28,33,14,28,33,15,28,33,16,7,55,17,7,55,18,7,55,19,7,55,20,7,55,22,27,33,23,27,34,24,27,33,25,8,54,26,8,54,27,8,54,28,8,54,29,8,54,30,25,36,31,24,37,32,23,30,32,31,38,33,22,30,33,32,39,34,21,29,34,33,41,35,19,28,35,34,44,36,16,27,36,35,47,37,12,25,37,36,51,38,7,24,38,38,55,39,7,22,39,40,55,40,8,19,40,42,54,41,8,16,41,45,54,42,9,12,42,50,53],[0,16,30,0,38,43,0,47,52,1,15,31,1,38,43,1,47,53,2,15,32,2,38,43,2,48,53,3,14,32,3,38,43,3,48,52,4,13,31,4,38,43,4,49,50,5,13,19,5,26,31,5,37,43,6,12,18,6,25,54,7,11,17,7,25,54,8,10,17,8,19,22,8,25,54,9,9,16,9,18,23,9,24,54,10,8,15,10,17,54,11,7,14,11,18,29,11,36,44,12,8,13,12,20,28,12,36,44,13,9,12,13,14,16,13,21,28,13,36,45,14,10,11,14,13,17,14,21,27,14,35,45,15,12,18,15,21,27,15,35,46,16,12,19,16,20,26,16,34,40,16,41,47,17,14,25,17,34,40,17,42,47,18,15,25,18,33,39,18,42,48,19,16,24,19,32,39,19,43,49,20,16,23,20,31,38,20,43,50,21,15,22,21,30,37,21,44,51,22,13,21,22,29,37,22,45,53,23,12,20,23,28,36,23,45,54,24,10,19,24,26,35,24,46,55,25,8,18,25,25,34,25,47,55,26,8,17,26,26,33,26,48,54,27,9,15,27,27,32,27,49,54,28,9,14,28,28,30,28,51,53,29,10,12,30,14,15,30,46,49,31,14,17,31,24,27,31,34,38,31,44,50,32,13,18,32,22,28,32,33,38,32,44,50,33,12,18,33,23,28,33,33,39,33,45,51,34,12,18,34,23,28,34,34,39,34,45,52,35,11,17,35,23,28,35,34,39,35,46,52,36,10,17,36,23,28,36,34,40,36,47,53,37,9,16,37,23,28,37,35,40,37,47,54,38,8,15,38,23,28,38,35,40,38,48,54,39,7,15,39,23,29,39,35,41,39,48,55,40,8,14,40,23,29,40,35,41,40,49,54,41,9,13,41,23,29,41,35,41,41,50,52,42,11,12,42,50,51],[0,16,21,0,41,46,1,15,19,1,43,47,2,14,18,2,44,48,3,13,16,3,46,49,4,12,15,4,47,50,5,12,14,5,48,50,6,11,14,6,48,51,7,11,13,7,49,51,8,10,12,8,50,52,9,10,12,9,50,52,10,9,11,10,51,53,11,9,11,11,51,53,12,9,11,12,51,53,13,8,10,13,52,54,14,8,10,14,52,54,15,8,10,15,52,54,16,8,10,16,52,54,17,8,10,17,52,54,18,8,10,18,52,54,19,8,10,19,52,54,20,8,10,20,52,54,21,8,10,21,52,54,22,8,10,22,52,54,23,9,11,23,51,53,24,9,11,24,51,53,25,9,11,25,51,53,26,10,12,26,50,52,27,10,12,27,50,52,28,11,13,28,49,51,29,11,14,29,48,51,30,12,14,30,48,50,31,12,15,31,47,50,32,13,16,32,46,49,33,14,18,33,44,48,34,15,19,34,43,47,35,16,21,35,41,46,36,17,23,36,39,45,37,19,26,37,36,43,38,21,41,39,23,39,40,26,36],[0,11,13,0,33,39,1,11,17,1,33,39,2,11,18,2,33,39,3,11,18,3,33,39,4,11,17,4,33,44,5,11,17,5,30,46,6,11,17,6,27,48,7,11,17,7,26,49,8,11,16,8,24,50,9,11,16,9,23,40,9,42,51,10,11,16,10,22,30,10,34,40,10,44,51,11,11,16,11,21,28,11,34,40,11,45,52,12,10,16,12,20,27,12,34,40,12,46,52,13,10,16,13,19,26,13,34,40,13,47,53,14,10,16,14,18,25,14,34,40,14,47,53,15,10,15,15,18,24,15,34,40,15,47,53,16,10,15,16,17,23,16,34,40,16,47,53,17,10,15,17,17,22,17,34,40,17,48,53,18,10,15,18,16,21,18,34,40,18,47,53,19,10,20,19,34,40,19,47,53,20,10,20,20,34,40,20,47,53,21,10,19,21,25,26,21,34,40,21,47,53,22,10,19,22,24,27,22,34,40,22,47,53,23,10,18,23,24,27,23,34,40,23,46,52,24,10,18,24,23,28,24,34,39,24,45,52,25,10,18,25,23,29,25,34,39,25,44,51,26,10,17,26,24,30,26,33,39,26,43,51,27,10,17,27,24,39,27,41,50,28,11,17,28,25,49,29,11,17,29,26,48,30,11,17,30,28,47,31,11,17,31,30,45,32,11,15,32,31,42,33,30,37,34,29,36,35,28,35,36,27,35,37,26,34,38,24,33,39,23,32,40,25,31,41,27,29],[0,34,41,1,14,18,1,34,41,2,14,20,2,34,40,3,14,20,3,34,40,4,15,21,4,33,39,5,15,21,5,33,39,6,15,21,6,33,39,7,15,21,7,29,40,8,16,21,8,25,43,9,16,21,9,23,45,10,16,47,11,16,48,12,17,28,12,31,37,12,40,49,13,16,26,13,30,36,13,42,50,14,15,24,14,30,36,14,43,51,15,14,23,15,30,35,15,44,51,16,13,23,16,29,35,16,45,52,17,13,24,17,29,35,17,46,52,18,12,24,18,28,34,18,46,52,19,11,18,19,19,24,19,28,34,19,47,53,20,11,17,20,19,25,20,27,33,20,47,53,21,10,16,21,20,25,21,27,33,21,47,53,22,10,16,22,20,32,22,47,53,23,10,15,23,20,32,23,47,53,24,10,15,24,21,31,24,47,53,25,9,15,25,21,30,25,46,53,26,9,15,26,22,30,26,46,53,27,9,15,27,22,29,27,46,52,28,9,15,28,21,30,28,45,52,29,9,15,29,20,31,29,44,52,30,9,16,30,18,31,30,43,51,31,10,30,31,42,51,32,10,25,32,26,29,32,41,50,33,10,24,33,27,28,33,39,49,34,11,22,34,37,49,35,12,21,35,34,48,36,14,19,36,31,46,37,32,45,38,33,43,39,34,41,40,35,38],[0,16,42,1,16,42,2,17,41,3,17,28,3,32,40,4,17,24,4,31,39,5,18,20,5,30,38,6,29,37,7,28,36,8,27,35,9,27,34,10,26,33,11,25,32,12,24,31,13,23,30,14,22,29,14,33,42,15,21,28,15,30,44,16,20,27,16,28,46,17,19,47,18,19,48,19,18,32,19,40,49,20,17,29,20,42,49,21,16,26,21,43,50,22,15,25,22,44,50,23,14,23,23,44,50,24,13,22,24,44,50,25,12,20,25,44,51,26,10,19,26,44,51,27,10,18,27,44,51,28,10,17,28,44,50,29,11,16,29,43,50,30,12,15,30,43,50,31,13,14,31,42,50,32,41,49,33,39,49,34,38,48,35,35,47,36,32,46,37,28,45,38,25,43,39,26,41,40,27,39,41,27,36,42,28,32],[0,20,26,1,20,26,2,20,26,3,20,26,3,30,34,4,20,34,5,10,34,6,10,34,6,43,45,7,10,34,7,42,47,8,10,31,8,41,48,9,10,26,9,40,50,10,20,25,10,40,51,11,20,25,11,42,52,12,20,25,12,44,53,13,20,25,13,45,54,14,14,25,14,46,55,15,13,25,15,47,54,16,12,25,16,48,53,17,11,25,17,49,53,18,10,16,18,19,25,18,50,52,19,10,15,19,20,25,20,10,14,20,20,25,21,10,14,21,20,25,22,10,14,22,20,25,23,10,14,23,20,25,23,41,42,24,10,15,24,20,25,24,41,45,25,10,15,25,19,25,25,41,47,26,10,25,26,41,47,27,11,24,27,42,48,28,11,24,28,42,48,29,12,23,29,42,48,30,14,22,30,42,48,31,17,22,31,41,48,32,17,22,32,41,48,33,16,22,33,40,48,34,16,23,34,39,47,35,17,25,35,36,47,36,17,46,37,17,46,38,18,45,39,19,43,40,20,41,41,24,36],[0,11,18,0,20,28,0,29,55,1,10,17,1,21,55,2,9,16,2,22,28,2,29,55,3,8,15,3,16,22,3,24,28,3,29,34,3,50,55,4,6,14,4,17,22,4,25,27,4,29,34,4,50,55,5,6,13,5,17,21,5,29,34,5,50,55,6,7,12,6,17,21,6,29,34,6,50,55,7,7,11,7,17,21,7,29,34,7,50,55,8,7,9,8,10,27,8,29,55,9,10,27,9,32,52,10,10,27,10,32,51,11,10,27,11,32,51,12,10,15,12,22,27,12,32,37,12,46,51,13,10,15,13,22,27,13,32,37,13,46,51,14,10,15,14,22,27,14,32,37,14,46,51,15,10,27,15,32,37,15,46,51,16,10,27,16,32,37,16,46,51,17,10,27,17,32,38,17,46,51,18,10,27,18,32,51,19,10,15,19,22,27,19,32,51,20,10,15,20,22,27,20,32,52,21,10,15,21,22,27,21,32,52,22,10,27,22,32,37,23,10,27,23,32,37,24,10,27,24,32,37,25,10,27,25,32,38,26,10,15,26,32,54,27,10,15,27,32,54,28,10,15,28,22,25,28,32,54,29,10,15,29,21,26,29,32,54,30,10,15,30,21,26,30,32,37,30,48,54,31,10,15,31,22,27,31,32,37,31,48,54,32,10,15,32,22,27,32,32,37,32,48,54,33,10,15,33,20,28,33,32,37,33,48,54,34,10,28,34,32,37,34,48,54,35,10,29,35,32,38,35,48,54,36,6,29,36,32,54,37,7,23,37,24,30,37,32,54,38,7,19,38,24,30,38,32,54,39,7,16,39,25,30,39,32,54,40,7,12,40,25,27,40,32,37,40,48,54,41,8,9,41,32,37,41,48,54,42,32,37,42,48,54]]
 ink.forEach((runs,i)=>{
   const at=(x,y)=>{const a=sign(.04+i*.116+x*.00175,.428-y*.0056);return [a[0]+.022*sin(67.94*PI/180),a[1]-.022*cos(67.94*PI/180),a[2]]}
   for(let j=0;j<runs.length;j+=3){
     const y=runs[j],a=runs[j+1],b=runs[j+2]
     quad('wood',0x1d1410,at(a,y),at(b,y),at(b,y+1.02),at(a,y+1.02))
   }
 })
 // Shaded pendant on the left of the sign, with a ceramic bulb socket.
 bar(0x342824,[-2.08,.29,H],[-2.08,.83,H-.04],.029,'iron')
 bar(0x262624,[-2.08,.8,H-.05],[-2.08,.8,2.59],.009,'iron')
 bar(0x5c4d39,[-2.08,.8,2.65],[-2.08,.8,2.545],.046,'iron',12)
 for(let i=0;i<24;i++){
   const hood=(j,r,z)=>F(-2.08+r*cos(j*PI/12),.8+r*sin(j*PI/12),z)
   quad('iron',0x6a6d60,hood(i,.05,2.57),hood(i+1,.05,2.57),hood(i+1,.177,2.48),hood(i,.177,2.48))
   tri('light',0xffdd9b,hood(i,.164,2.47),hood(i+1,.164,2.47),F(-2.08,.8,2.53))
 }
 api.lump('light',0xffde9d,F(-2.08,.8,2.445),.064,.064,.073)
 api.museumLamp=F(-2.08,.80,2.346)
 // Wheel with radial spokes. Slatted bamboo bench and bound wooden pail.
 for(let i=0;i<24;i++){
   const rim=t=>[-4.32+.51*cos(t*PI/12),.635,.69+.51*sin(t*PI/12)]
   bar(0x56493a,rim(i),rim(i+1),.037)
   if(i%2===0)bar(0x927456,[-4.32,.635,.69],rim(i),.019)
 }
 bar(dark,[-4.32,.48,.69],[-4.32,.79,.69],.094)
 for(const x of [2.01,3.2])for(const s of [-1,1])
   bar(0x8e7042,[x,.87+.23*s,-.2],[x,.87-.19*s,.46],.042)
 for(let i=0;i<8;i++)bar(0xb79258,[1.71,.66+i*.064,.456],[3.5,.66+i*.064,.456],.036)
 box(snow,1.75,3.45,.64,1.12,.493,.58,'snow')
 for(let j=0;j<18;j++){
   const p=(i,t)=>[-1.42+.26*cos(i*PI/9),.77+.26*sin(i*PI/9),t]
   bar(timber(),p(j,.04),p(j,.72),.05)
   const band=(i,t)=>[-1.42+.308*cos(i*PI/9),.77+.308*sin(i*PI/9),t]
   for(const t of [.18,.57])bar(0x484035,band(j,t),band(j+1,t),.019,'iron')
 }
 for(let x=lo;x<hi;x+=.49)bar(dark,[x,.09,H+.16],[x,1.24,H-.05],.065)
 flush()
}

// Both approaches start at exact projections on the long itinerary. No DEM edits.
function riseAtHouse(h){return h.id===236408794?.79:0}
function roadWidth(road,p,w){
 if(road.id!==1268046903||w<0)return road.width
 const t=Math.max(0,Math.min(1,(p[1]+421)/6,(-389-p[1])/5))
 const side=1.19+.008*(p[1]+414)
 return road.width+(2*side-road.width)*t*t*(3-2*t)
}

export function approaches(api){
 const {D,ground,entryPoints,quad,flush,lerp,vec,unit,add,snow}=api
 const {min,max,sin,cos,hypot,ceil,abs}=Math
 const clamp=t=>min(1,max(0,t))
 const ease=t=>clamp(t)**2*(3-2*clamp(t))
 const paths=[]
 for(const key of ['museum','house']){
   const target=entryPoints[key],end=target.slice(0,2),museum=key==='museum'
   let distance=Infinity,start,station=0,along=0
   for(let i=1;i<D.route.length;i++){
     const a=D.route[i-1],b=D.route[i],v=vec(a,b),l=hypot(...v)
     if(l<1e-6)continue
     const t=clamp(((end[0]-a[0])*v[0]+(end[1]-a[1])*v[1])/(l*l))
     const p=lerp(a,b,t),r=hypot(...vec(p,end))
     if(r<distance){distance=r;start=p;station=along+t*l}
     along+=l
   }
   const [u,v]=unit(vec(start,end)),axis=[u,v],side=[-v,u]
   const width=museum?.94:.855,edge=museum?2.825:1.85
   const frame=(s,x)=>add(add(start,axis,s),side,x)
   paths.push({key,start,end,station,distance,axis,side,width,stop:distance-(museum?1.18:.78)})
   // Packed return, sediment, cut profile and intermittent boot tracks.
   const rows=[-1.42,-1.2,-1.04,-.96,-.85,-.7,-.46,-.24,0,.24,.46,.7,.85,.96,1.04,1.2,1.42]
   const from=edge-.16,to=distance-(museum?.74:.33),n=ceil((to-from)/.075)
   function point(s,r,h=0){
     const wiggle=.036*sin(5*s)+.018*cos(13*s)+.007*sin(23*s+31*r)
     const [x,y]=frame(s,r*(width+wiggle))
     const a=ease((s-from)/.29),b=ease((s-edge)/(to-edge))
     const grade=ground(x,y)
     const exit=museum?target[2]+.007:target[2]+.172
     const z=grade+.078+.045*a
     const center=z*(1-b)+max(grade+.045,exit)*b
     const rim=ease((abs(r)-.69)*2.65)*a*(1-b*.71)
     const pile=(.23+.082*sin(6*s+r*3)+.052*cos(17*s+r))*rim
     const cut=ease((abs(r)-1.04)/.38)
     return [x,y,(center+pile+h)*(1-cut)+(grade-.06)*cut]
   }
   let prev
   for(let i=0;i<=n;i++){
     const s=from+(to-from)*i/n,row=rows.map(r=>point(s,r))
     if(i)for(let k=1;k<rows.length;k++){
       const t=abs(rows[k]+rows[k-1])/2
       quad(t>.88?'powder':'packed',t>1?snow:t>.88?0xb7bdc0:t>.73?0x92979a:t>.5?0xadb2b4:0x9ca1a1,
         prev[k-1],row[k-1],row[k],prev[k])
     }
     prev=row
   }
   // Session contacts replace the painted boot marks.
 }
 api.bank=(x,y)=>{
   let fade=1
   for(const p of paths){
     const dx=x-p.start[0],dy=y-p.start[1]
     if(abs(dx)>10||abs(dy)>10)continue
     const t=clamp((dx*p.axis[0]+dy*p.axis[1])/p.distance)*p.distance
     const d=hypot(dx-t*p.axis[0],dy-t*p.axis[1])
     fade=min(fade,ease((d-p.width+.035)/.57))
   }
   return fade
 }
 flush()
 return paths
}

// R1.22 · ordinary houses. All joinery, finishes and assignments are inferred.
// The old windows, their emissive backing, the entrances and the RNG stay intact.
export function street122(api){
 const {D,quad,tri,rod,shells,doors,flush}=api
 const {floor,ceil,min,max,hypot,sin,abs}=Math
 const wood='timber122',lime='plaster122',reed='reed122',paper='paper122',
       glass='glass122',snow='snow122',iron='metal122',stone='stone122'
 // Contrasts picked for neighbouring addresses along the same sight lines.
 const selection={
   236248623:'screen',236248629:'lime',973431586:'slat',586014684:'cedar',
   236248632:'gallery',236248705:'lime',973431590:'screen',
   979532058:'gallery',236248667:'cedar',236248647:'screen',236248698:'lime',
   979532056:'slat',236248703:'cedar',979532060:'screen',979532061:'lime',
   236248650:'cedar',236248670:'gallery',236408737:'gallery',236408744:'lime',
   1466664122:'screen',1466664123:'cedar',1466664124:'lime',1466664125:'slat',
   1466664126:'cedar',986683700:'slat'
 }
 // frame, siding, highlights, inset panels, short entrance drape
 const finishes={
   gallery:[0x3c2b24,0x76513a,0x996c49,0xae9b81,0x594138],
   lime:[0x362b26,0x554539,0x8e7259,0xddd4bd,0x3e4950],
   screen:[0x514031,0x806044,0xb99768,0xb9a382,0x635243],
   cedar:[0x502e20,0x934e32,0xad6d46,0xd3c2a3,0x39464d],
   slat:[0x302924,0x514338,0x786255,0xa99f8b,0x6a4432]
 }
 const tint=(c,q)=>[16,8,0].reduce((r,s)=>r|(min(255,Math.round(((c>>s)&255)*q))<<s),0)
 // Integer hashing per address / wall / bay. No dependence on traversal order.
 function hash(v){
   v=Math.imul(v^(v>>>16),0x7feb352d)
   v=Math.imul(v^(v>>>15),0x846ca68b)
   return ((v^(v>>>16))>>>0)/4294967296
 }
 const report={houses:[],walls:0,gables:0,panels:0,galleries:0,screens:0,drapes:0}
 // Firewood on the ground floor in facades.mjs occupies a full bay. Only put
 // leaning screens on walls without a front door or its associated wood piles.
 const route=[...D.route,...(D.spur?.path||[])]
 for(const {h,winding,windows,top,side,stories,high,floor:z} of shells){
   if(h.steep||h.custom||h.distance>26||[1466646310,236408794].includes(+h.id))continue
   const seed=hash(h.id^0x484f5553)
   const choices=stories>1?['gallery','lime','cedar','slat','lime']:
                 h.area>80?['slat','cedar','lime','screen']:['screen','cedar','slat','lime']
   const style=selection[h.id]||choices[floor(seed*choices.length)]
   const [frame,siding,hi,infill,cloth]=finishes[style].map(c=>tint(c,.87+.22*hash(h.id^c)))
   const pale=style==='lime',gallery=style==='gallery',red=style==='cedar',screen=style==='screen'
   const frontages=[]
   for(let k=0;k<h.p.length;k++){
     const a=h.p[k],b=h.p[(k+1)%h.p.length],L=hypot(b[0]-a[0],b[1]-a[1])
     if(L<2.1)continue
     const dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L
     const P=(u,d,t)=>[a[0]+u*dx+winding*d*dy,a[1]+u*dy-winding*d*dx,z+t]
     const [cx,cy]=P(L/2,0,0)
     let distance=Infinity,facing=0,clear=Infinity
     for(const [x,y] of route){
       const u=(x-cx)*dx+(y-cy)*dy,d=winding*((x-cx)*dy-(y-cy)*dx)
       const r=u*u+d*d
       if(r<distance){distance=r;facing=d}
       if(abs(u)<L*.5+.95)clear=min(clear,abs(d))
     }
     distance=Math.sqrt(distance)
     if(distance>30||facing<-.17*distance||clear<1.17)continue
     const detailed=distance<18,close=distance<13
     const seedK=h.id^Math.imul(k+1,38873)
     const entryU=[]
     for(const [x,y] of doors){
       const u=(x-a[0])*dx+(y-a[1])*dy,d=(x-a[0])*dy-(y-a[1])*dx
       if(abs(d)<.055&&u>0&&u<L)entryU.push(u)
     }
     const Q=(m,c,p,q,r,s)=>winding>0?quad(m,c,p,s,r,q):quad(m,c,p,q,r,s)
     const A=(m,c,p,q,r)=>winding>0?tri(m,c,p,r,q):tri(m,c,p,q,r)
     const face=(c,l,r,d,i,j,m=wood)=>Q(m,c,P(l,d,i),P(l,d,j),P(r,d,j),P(r,d,i))
     function box(c,l,r,d,e,i,j,m=wood){
       const p=[P(l,d,i),P(r,d,i),P(r,e,i),P(l,e,i)],q=[P(l,d,j),P(r,d,j),P(r,e,j),P(l,e,j)]
       Q(m,c,...q);Q(m,c,p[3],p[2],p[1],p[0])
       for(let n=0;n<4;n++){const v=(n+1)&3;Q(m,c,p[n],p[v],q[v],q[n])}
     }
     const beam=(c,p,q,r,m=wood,n=4)=>rod(m,c,P(...p),P(...q),r,n)
     const grain=i=>tint(siding,.83+.32*hash(seedK^Math.imul(137,i)))
     const base=high-.465,H=u=>top(P(u,0,0))-z-.245
     const ridge=side(a)*side(b)<0?L*side(a)/(side(a)-side(b)):0
     const sill=max(base,2.904)
     const bays=max(1,floor(L/2.1)),width=L/bays
     const front={k,distance,centre:P(L/2,.12,stories>1?2.89:1.75),bays,entryU}
     frontages.push(front)
     report.walls++
     // Raised plaster or staggered siding below the original roof edge. Split
     // every run at the true ridge instead of assuming a symmetric triangle.
     if(ridge>.8&&ridge<L-.8&&H(ridge)>sill+.48){
       report.gables++
       const peak=H(ridge),foot=u=>{
         if(H(u)>=sill+.035)return u
         return u+(ridge-u)*(sill+.035-H(u))/(peak-H(u))
       }
       const l=foot(.048),r=foot(L-.048)
       for(const [x,y] of [[l,ridge],[ridge,r]]){
         if(pale||gallery){
           Q(lime,infill,P(x,.066,sill),P(x,.066,H(x)),P(y,.066,H(y)),P(y,.066,sill))
         }else{
           const n=ceil((y-x)/(red?.168:.21))
           for(let j=0;j<n;j++){
             const u=x+j*(y-x)/n,v=u+(y-x)/n-.006,d=.062+hash(seedK^j)*.009
             Q(wood,grain(j+(x===l?731:21)),P(u,d,sill),P(u,d,H(u)),P(v,d,H(v)),P(v,d,sill))
             if(!red&&detailed&&j%3===1)beam(frame,[u,.091,sill],[u,.091,H(u)],.026)
           }
         }
         beam(frame,[x,.098,H(x)],[y,.098,H(y)],.084)
       }
       box(frame,l,r,.043,.156,sill-.067,sill+.04)
       for(const u of [l+(ridge-l)*.44,r-(r-ridge)*.44]){
         if(H(u)>sill+.16)box(frame,u-.055,u+.055,.057,.127,sill+.032,H(u))
       }
       // Louvered attic opening, with recessed backing, projecting lintel and
       // individually pitched slats. A central post replaces it on short ends.
       const w=min(.72,.19*(r-l),min(ridge-l,r-ridge)*.37),low=sill+.125
       const t=min(low+.73,H(ridge-w)-.14,H(ridge+w)-.14)
       if(t-low>.24&&w>.27&&!screen){
         box(0x231e1a,ridge-w,ridge+w,.059,.095,low,t)
         for(const u of [ridge-w,ridge+w])box(frame,u-.042,u+.042,.064,.175,low-.04,t+.036)
         for(const q of [low,t])box(frame,ridge-w-.102,ridge+w+.102,.067,.21,q-.035,q+.035)
         const n=ceil((t-low)/.096)
         for(let j=1;j<n;j++){
           const q=low+j*(t-low)/n
           Q(wood,grain(362+j),P(ridge-w,.167,q-.053),P(ridge-w,.102,q+.011),
             P(ridge+w,.102,q+.011),P(ridge+w,.167,q-.053))
         }
         box(frame,ridge-.031,ridge+.031,.098,.182,low+.031,t-.031)
         box(frame,ridge-.055,ridge+.055,.059,.153,t+.027,peak)
       }else box(frame,ridge-.058,ridge+.058,.059,.153,sill,peak)
     }
     // A timber snow guard runs continuously across the upper bays, in front
     // of the separate pre-existing window rails. Its brackets carry the cap.
     if(gallery&&stories>1&&detailed&&clear>1.92&&L>4.7){
       report.galleries++
       const l=.18,r=L-.18,e=.628
       for(let j=0;j<=bays;j++){
         const u=l+j*(r-l)/bays
         box(frame,u-.056,u+.056,.014,e+.047,3.126,3.23)
         beam(frame,[u,.047,2.918],[u,e-.127,3.147],.056)
         box(siding,u-.047,u+.047,e-.037,e+.051,3.15,3.981)
         for(const v of [3.342,3.897])beam(0x65594d,[u,e+.046,v],[u,e+.068,v],.015,iron,7)
       }
       box(frame,l-.089,r+.089,e-.069,e+.071,3.224,3.379)
       box(frame,l-.1,r+.1,e-.064,e+.073,3.963,4.047)
       const n=ceil((r-l)/.106)
       for(let i=1;i<n;i++){
         const q=i*bays/n
         if(abs(q-Math.round(q))*(r-l)/bays<.086)continue
         const u=l+i*(r-l)/n
         box(grain(i),u-.019,u+.019,e-.022,e+.024,3.36,3.977)
       }
       // A little wind-blown snow rests on the narrow rail, varied both in
       // height and in overhang. End faces close the snow into the handrail.
       let prev
       for(let i=0;i<=n;i++){
         const u=l-.057+(r-l+.114)*i/n
         const h=.053+.018*sin(u*3.1)+.007*sin(u*8.01)+.012*hash(seedK^i)
         const row=[[-.064,0],[-.046,h*.79],[.018,h],[.068,h*.71],[.084,h*.25],[.072,0]]
           .map(([d,t])=>P(u,e+d,4.042+t))
         if(prev)for(let q=1;q<row.length;q++)Q(snow,0xe5edf6,prev[q-1],row[q-1],row[q],prev[q])
         if(!i||i===n)for(let q=1;q<row.length-1;q++)
           A(snow,0xe1eaf5,row[0],row[i?q:q+1],row[i?q+1:q])
         prev=row
       }
     }
     for(let j=0;j<bays;j++){
       const l=j*width,r=l+width,c=(l+r)/2,u=c-width*.386,v=c+width*.386
       const door=entryU.some(x=>abs(x-c)<.08),mix=seedK^Math.imul(j+1,97403)
       for(let fl=0;fl<stories;fl++){
         const baseZ=fl*2.7,p=baseZ+.72,t=p+1.29
         const open=windows[k+'/'+fl+'/'+j],chance=hash(mix^fl)
         if(!fl&&door)continue
         const x=l+.111,y=r-.018
         // Light infill within the original structural grid, narrow timber
         // returns down the sides, and individual overlapping skirt boards.
         if(pale||gallery||red&&fl){
           face(infill,x,y,.017,t+.067,baseZ+2.344,lime)
           face(infill,x,u-.019,.015,p-.088,t+.071,lime)
           face(infill,v+.019,y,.015,p-.088,t+.071,lime)
           if(!open)face(infill,u-.019,v+.019,.015,p-.088,t+.065,lime)
         }else{
           for(let q=0;q<2;q++)face(grain(j*9+q),x,y,.019,t+.079+q*.128,t+.2+q*.128)
         }
         box(frame,l+.006,l+.103,.011,.078,baseZ+(fl?.105:-.42),baseZ+2.398)
         if(fl&&pale)face(infill,x,y,.058,baseZ+.05,baseZ+.614,lime)
         else if(!fl&&detailed){
           box(0x625e55,x,y,.009,.061,-.51,-.081,stone)
           for(let i=0;i<5;i++){
             const q=-.092+.147*i,d=.047+.006*hash(mix^i)
             Q(wood,grain(j*11+i),P(x,d,q),P(x,.023,q+.149),P(y,.023,q+.149),P(y,d,q))
             Q(wood,frame,P(x,.021,q),P(x,d,q),P(y,d,q),P(y,.021,q))
           }
         }
         if(!open)continue
         report.panels++
         // Split sliding sashes. One partial opaque screen leaves the rest
         // of the original panes lit. A different rhythm per household.
         const left=(hash(mix^595)>.5),span=(v-u)*(pale?.494:red?.395:.596)
         const a=left?u+.015:v-span,b=left?u+span:v-.015
         if((pale||red||gallery)&&chance<.84){
           const color=pale?0xbdbaaa:gallery?0x9b9281:0x9a8f79
           const lo=p+.023,top=t-(red?.352:.032)
           const pane=chance<.23
           face(pane?0x3f5154:tint(color,.87+.18*chance),a,b,.071,lo,top,pane?glass:paper)
           for(const w of [a,b])box(frame,w-.019,w+.019,.065,.103,lo-.012,top+.018)
           const n=ceil((b-a)/(pane?.46:.283))
           for(let i=1;i<n;i++){
             const w=a+(b-a)*i/n
             face(siding,w-.01,w+.01,.079,lo,top)
           }
           const count=pane?2:pale?5:3
           for(let m=0;m<=count;m++){
             const q=lo+m*(top-lo)/count
             face(m===0||m===count?frame:siding,a,b,.084,q-.013,q+.013)
           }
           if(close){
             const w=left?b:a
             box(0x302b26,w-.014,w+.014,.091,.114,p+.418,p+.565,iron)
           }
         }else if(!screen||fl||!detailed){
           const n=ceil((v-u)/(red?.171:gallery?.155:.105))
           const end=t-(chance<.3?.32:.044)
           for(let i=1;i<n;i++){
             const w=u+(v-u)*i/n
             if(close)box(grain(i+229),w-.014,w+.014,.068,.103,p+.043,end)
             else face(grain(i+229),w-.017,w+.017,.086,p+.043,end)
           }
           for(const q of [p+.057,end])box(frame,u,v,.052,.11,q-.032,q+.032)
         }
         if(screen&&!fl&&detailed&&clear>1.92&&(entryU.length||j%3!==2)){
           report.screens++
           // On an inhabited entrance wall use a short hanging blind. The
           // ground below must remain available for the pre-existing log rack.
           const short=entryU.length>0,lo=short?1.588:-.045
           const a=max(u+.065,.393),b=v-.05,top=short?2.206:1.42+.325*chance
           const depth=q=>short?.386-.061*q:.564-.201*q
           const mat=(w,q,d=0)=>P(w,depth(q)+d,q)
           Q(reed,0x967451,mat(a,lo),mat(a,top),mat(b,top),mat(b,lo))
           const n=ceil((b-a)/.028)
           for(let i=0;i<n;i++){
             const w=a+i*(b-a)/n,q=top+.046*hash(mix^i),d=.006+.009*hash(seedK^i)
             Q(reed,tint(hi,.81+.36*hash(mix^i^663)),mat(w,lo,d),mat(w+.011,q,d),
              mat(w+.034,q+.008,d),mat(w+.023,lo,d))
           }
           for(const w of [a,b]){
             rod(wood,0x735b40,mat(w,short?lo-.02:-.46,.025),mat(w,top+.093,.025),short?.025:.043,7)
             beam(frame,[w,.04,top-.073],[w,depth(top)+.04,top-.073],.035)
           }
           for(const q of short?[lo+.053,top-.069]:[.38,top-.247]){
             rod(wood,hi,mat(a-.072,q,.082),mat(b+.072,q,.082),.034,7)
             for(const w of [a,b])for(const s of [-1,1])
               rod(reed,0x404536,mat(w-.04,q+s*.048,.084),mat(w+.04,q-s*.048,.126),.008)
           }
         }
       }
       // A short split fabric valance, well above the entry step and below
       // the existing hood. No invented words or shop identities.
       if(door&&detailed&&(red||pale||gallery)&&clear>1.54){
         report.drapes++
         const n=red?5:3,width=.96*min(1.46,(r-l)*.688)
         const rail=2.406,d=.303
         beam(frame,[c-width/2-.078,d,rail],[c+width/2+.078,d,rail],.021,wood,8)
         for(const w of [c-width/2,c+width/2])beam(0x393533,[w,.055,rail],[w,d,rail],.018,iron)
         for(let i=0;i<n;i++){
           const a=c-width/2+i*width/n+.009,b=a+width/n-.018
           const low=2.187+.021*hash(mix^i)
           const fold=(u,s)=>P(u,d+.016+.019*sin(61*u)+s*.015,rail+.019+s*(low-rail-.019+.007*sin(u*45)))
           for(let m=0;m<14;m++){
             const x=a+(b-a)*m/14,y=a+(b-a)*(m+1)/14
             for(const [p,q,color] of [[0,.86,cloth],[.86,.905,0xb7ab93],[.905,1,cloth]])
               Q(paper,color,fold(x,q),fold(x,p),fold(y,p),fold(y,q))
           }
         }
       }
     }
   }
   if(frontages.length)report.houses.push({id:h.id,style,stories,frontages})
 }
 flush()
 return report
}

// R1.22 · Architectural studies, not measured elevations. The layout table
// is explicit so a newly identified house can be corrected independently.
// Primary gable: paper gallery F08, service loft F09, paired lights F02,
// tall mullions F01, winter shutters F12, or the substantial temple frame.
export function gassho122(api){
 const {D,ground,roofs,tri,quad,rod,flush}=api
 const {sin,cos,PI,abs,hypot,min,max,floor,round,ceil}=Math
 const designs={
   // profile, board palette, principal end, ladder slope, winter screen
   236248630:['kuri',0,1,0,0],    236248638:['gallery',1,-1,0,1],
   236248642:['pair',3,-1,0,0],   236248643:['blinds',4,-1,0,-1],
   236248645:['loft',2,-1,0,0],   236248648:['tall',2,1,-1,1],
   236248652:['gallery',4,1,0,0], 236248666:['tall',1,1,0,-1],
   236248671:['blinds',0,1,0,0],  236248693:['blinds',3,-1,0,1],
   236248701:['pair',1,1,0,1],    236248707:['loft',2,1,0,0],
   236248713:['gallery',3,-1,1,-1],236408777:['pair',0,1,0,1],
   236408781:['tall',4,1,0,0],    586010780:['loft',3,-1,0,0],
   586010792:['gallery',2,1,0,-1],586010794:['blinds',1,-1,0,1],
   976320757:['pair',4,1,0,0],    979532057:['blinds',2,1,0,0],
   1466646322:['loft',0,1,0,0]
 }
 const timber='timber122',reed='reed122',snow='snow122',metal='metal122'
 const palettes=[
   [0x31231e,0x49332a,0x5c4230,0x50372b,0x705038],
   [0x3d302a,0x705b49,0x685343,0x826957,0x8c745e],
   [0x4c3021,0x845331,0x774827,0x996640,0xa5744b],
   [0x322722,0x523c33,0x49362c,0x604739,0x785841],
   [0x40261c,0x643727,0x784633,0x85543a,0x915c40]
 ]
 const ice=0xe6eef5,wire=0x454746,rope=[0xbba179,0x927149,0x836245,0xb49265]
 const glazing=[0x243137,0x303d43,0x3b4b50,0x465b63,0x263336]
 const paper=[0xd6c6a9,0xd7d3c7,0xccc6b6,0xe3d8bf,0xc0b29e]
 const report={primary:[],secondary:[]}
 let seed
 function reset(id,salt){
   // Nearby OSM ids differ only in their lowest bits. Diffuse these before
   // choosing a palette or a second elevation from the independent stream.
   let x=id^D.detail.seed^salt
   x=Math.imul(x^(x>>>16),0x7feb352d)
   x=Math.imul(x^(x>>>15),0x846ca68b)
   seed=(x^(x>>>16))>>>0
 }
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[floor(rand()*a.length)]
 const jig=w=>w*(2*rand()-1)
 const line=(F,col,a,b,r,k=timber,n=4,r2=r)=>rod(k,col,F(...a),F(...b),r,n,r2)
 const face=(F,col,l,r,d,b,t,k=timber)=>quad(k,col,F(l,d,b),F(r,d,b),F(r,d,t),F(l,d,t))
 function slab(F,col,l,r,d,e,b,t,k=timber){
   const a=F(l,d,b),v=F(r,d,b),w=F(r,e,b),q=F(l,e,b)
   const A=F(l,d,t),B=F(r,d,t),C=F(r,e,t),E=F(l,e,t)
   quad(k,col,A,B,C,E);quad(k,col,q,w,v,a)
   quad(k,col,a,v,B,A);quad(k,col,v,w,C,B)
   quad(k,col,w,q,E,C);quad(k,col,q,a,A,E)
 }
 // The snow lip is continuous along each cap. The steel roof and the snow
 // follow the same fall. Return the skin underneath its overhanging edge.
 function brow(F,l,r,z,projection,deep,col){
   const P=(u,d,t)=>F(u,d,z-.235*(d-.25)+t)
   const p=.245,q=projection,w=r-l
   slab(P,0x444543,l,r,p,q,-.017,.006,metal)
   slab(P,col,l+.024,r-.024,q-.068,q+.008,-.094,-.014)
   const n=max(4,ceil(w/.23)),base=deep?.112:.063
   let last
   for(let j=0;j<=n;j++){
     const u=l+w*j/n,t=base*(1+.19*sin(3*u)+.11*cos(8*u)+jig(.08))
     const d=q+.029+jig(.012)
     const row=[P(u,p,t*.81),P(u,q-.061,t),P(u,d,t*.8),P(u,d+.009,t*.35),P(u,q,.004)]
     if(last)for(let k=1;k<row.length;k++)
       quad(snow,k<3?ice:0xc9d8e1,last[k-1],row[k-1],row[k],last[k])
     if(j===0||j===n){
       const end=P(u,p,.005)
       for(let k=1;k<row.length;k++)tri(snow,0xd2dfe8,end,row[k],row[k-1])
     }
     last=row
   }
   const bays=max(2,round(w/1.36))
   for(let i=0;i<=bays;i++){
     const u=l+.11+(w-.22)*i/bays
     line(P,col,[u,p,-.082],[u,q-.022,-.082],.053)
     if(deep)line(P,col,[u,.31,-.42],[u,q-.14,-.138],.04)
   }
 }
 // Solid reveal, deep sill, panel stiles, bars set back behind the outer
 // frame. The louvred and boarded closures are opaque all the way through.
 function opening(F,col,x,w,b,h,kind,count,small=false){
   const l=x-w*.5,r=x+w*.5,t=b+h,d=.293,th=small?.037:.056
   const frame=col[0],rail=col[1],light=pick(paper)
   const closed=kind==='shut'||kind==='louvre'
   face(F,0x201e1a,l,r,d,b,t)
   for(const a of [l,r])slab(F,frame,a-th,a+th,d-.012,.393,b-.066,t+.069)
   slab(F,rail,l-.1,r+.1,d,.416,b-.092,b-.004)
   slab(F,frame,l-.076,r+.076,d,.387,t-.005,t+.092)
   const gap=w/count
   for(let j=0;j<count;j++){
     const a=l+j*gap,y=a+gap
     if(closed){
       if(kind==='shut'){
         const n=max(2,round(gap/.148))
         for(let m=0;m<n;m++)face(F,pick(col.slice(1)),a+gap*m/n+.005,a+gap*(m+1)/n-.005,.308+jig(.004),b,t)
       }else{
         const n=ceil(h/.115)
         for(let m=0;m<n;m++){
           const z=b+h*m/n
           quad(timber,pick(col.slice(1)),F(a,.329,z),F(y,.329,z),F(y,.307,z+h/n-.012),F(a,.307,z+h/n-.012))
         }
       }
     }else{
       const opaque=kind==='paper'||kind==='mix'&&j%3!==0
       face(F,opaque?light:pick(glazing),a+.009,y-.009,.303,b+.008,t-.008,opaque?'paper122':'glass122')
       const strips=opaque?(small?2:4):kind==='fine'?6:2
       for(let m=1;m<strips;m++){
         const v=a+gap*m/strips
         line(F,opaque?col[2]:frame,[v,.323,b],[v,.323,t],opaque?.009:.015)
       }
       if(!opaque||kind==='mix'){
         const rows=kind==='fine'?3:1
         for(let k=1;k<=rows;k++){
           const v=b+h*k/(rows+1)
           // Seat both ends 6 mm into the 48 mm stile. Neighbouring
           // glazing bars no longer have coincident end caps inside it.
           line(F,rail,[a+.018,.337,v],[y-.018,.337,v],.019)
         }
       }
     }
     if(j)slab(F,rail,a-.024,a+.024,.314,.371,b,t)
   }
   if(closed)for(const y of [b+.154,t-.15]){
     slab(F,frame,l+.025,r-.025,.343,.383,y-.028,y+.028)
     for(const u of [l+.105,r-.105])line(F,wire,[u,.379,y],[u,.391,y],.015,metal,6)
   }
   if(!small){
     for(let j=0;j<2;j++){
       const a=l+.052+j*w*.51
       const end=min(r-.04,a+w*(.19+.23*rand()))
       line(F,0xd8e5ee,[a,.397,b+.011],[end,.397,b+.011],.021,snow,6,.012)
     }
   }
 }
 // A rectangular post seen end-on and a separate continuous spiral of
 // lashings. F07 shows both the exposed end and the changes in fibre angle.
 function lashing(F,x,z,d,col){
   line(F,col,[x,.28,z],[x,d,z],.086,timber,10)
   line(F,0x8b6947,[x,d-.005,z],[x,d+.005,z],.067,timber,10)
   const turn=(i,offset)=>F(x+.09*cos(i*PI/4),d-.033-.018*i/8+offset,z+.09*sin(i*PI/4))
   for(let i=0;i<32;i++)
     quad(reed,pick(rope),turn(i,0),turn(i+1,0),turn(i+1,-.014),turn(i,-.014))
 }
 function front(roof,sign,profile,col,principal){
   const {P,A,L,H,peak,pitch}=roof
   const F=(x,d,t)=>P(x,sign*(L+d),t)
   const dark=col[0],light=col.slice(1),height=peak-H
   const top=x=>peak-abs(x)*pitch
   const width=t=>min(A-.22,(peak-t-.29)/pitch)
   // The old outermost tie extends to d=.2261. The new planks sit in
   // front of it and return against the end wall on both sides.
   const foot=H-.18
   for(const side of [-1,1]){
     const x=side*A
     quad(timber,dark,F(0,.239,foot),F(x,.239,foot),F(x,.239,top(x)),F(0,.239,peak))
     quad(timber,dark,F(x,.009,foot),F(x,.24,foot),F(x,.24,top(x)),F(x,.009,top(x)))
   }
   const cross=profile==='gallery'||profile==='kuri'
   if(cross){
     const n=ceil((height+.18)/(.14+rand()*.05))
     for(let i=0;i<n;i++){
       const b=foot+(peak-foot)*i/n,t=foot+(peak-foot)*(i+1)/n-.012
       const w=min(A,(peak-b)/pitch),a=min(A,(peak-t)/pitch)
       const c=pick(light)
       quad(timber,c,F(-w,.275,b),F(w,.275,b),F(a,.254,t),F(-a,.254,t))
       quad(timber,dark,F(-w,.245,b),F(w,.245,b),F(w,.275,b),F(-w,.275,b))
     }
   }else{
     const n=ceil(A/(profile==='loft'?.194:.163))
     for(let i=-n;i<n;i++){
       const a=i*A/n+.006,b=(i+1)*A/n-.005,d=.259+jig(.008)
       quad(timber,pick(light),F(a,d,foot),F(b,d,foot),F(b,d,top(b)),F(a,d,top(a)))
       quad(timber,col[1],F(b,d,foot),F(b,.242,foot),F(b,.242,top(b)),F(b,d,top(b)))
     }
   }
   slab(F,dark,-A-.086,A+.086,.228,.39,foot-.035,H+.071)
   const xBeam=H+2.27
   if(height>3.9){
     const a=width(xBeam)
     slab(F,col[1],-a-.05,a+.05,.255,.372,xBeam-.079,xBeam+.059)
   }
   const columns=max(2,round(A/(cross?1.01:1.55)))
   for(let j=-columns;j<=columns;j++){
     const x=j*(A-.09)/columns,t=top(x)-.129
     slab(F,dark,x-.052,x+.052,.266,.291,H+.078,t)
   }
   for(const side of [-1,1]){
     const w=A+.54
     // Rake timber follows the original underside, terminating well inside
     // the gable thatch, leaving its cut section exposed.
     line(F,col[1],[0,.567,peak-.173],[side*w,.567,top(w)-.173],.116)
     line(F,dark,[0,.586,peak-.315],[side*(w-.094),.586,top(w-.094)-.315],.039)
     const n=ceil(w*1.14)
     for(let i=1;i<=n;i++){
       const u=(i-.44)*w/n
       line(F,pick(light),[side*u,.06,top(u)-.092],[side*u,.648,top(u)-.092],.066,timber,7)
       if(principal&&i%2===1)lashing(F,side*u,top(u)-.164,.716,dark)
     }
   }
   const lower=H+.39,upper=xBeam+.31
   const a=width(H+1.94)-.085
   if(profile==='gallery'){
     opening(F,col,0,1.63*a,lower,1.37,'paper',max(3,round(1.63*a/.79)))
     brow(F,-a,a,H+2.077,.755,false,col[1])
     if(width(upper+1.17)>1.24){
       const w=width(upper+1.17)
       opening(F,col,0,min(w*.91,1.9),upper+.06,1.065,'paper',2)
       for(const k of [-1,1])opening(F,col,k*.819*w,.258*w,upper,.76,'paper',1,true)
     }
   }else if(profile==='loft'){
     const w=min(1.51,a*1.37)
     opening(F,col,0,w,lower-.17,1.65,'shut',2)
     if(height>4.5)opening(F,col,0,.8,upper,.46,'louvre',1,true)
     for(const k of [-1,1])if(a>1.46)opening(F,col,k*.813*a,.5,lower+.18,.72,'louvre',1,true)
   }else if(profile==='kuri'){
     for(let j=-2;j<=2;j++)opening(F,col,j*a*.39,a*.326,lower,1.452,j===0?'fine':'mix',3)
     const w=width(upper+1.55)
     for(let j=-1;j<=1;j++)opening(F,col,j*w*.64,w*.532,upper,1.40,'fine',3)
     brow(F,-a-.39,a+.39,H+2.146,1.116,true,dark)
     opening(F,col,0,2.1,upper+2.04,1.02,'louvre',3)
   }else if(profile==='pair'){
     for(const k of [-1,1])opening(F,col,k*a*.509,a*.81,lower,1.288,k===1?'mix':'fine',max(2,round(a/.83)))
     const w=width(upper+1.26)
     if(w>.81)opening(F,col,0,min(w*1.65,2.33),upper,1.13,'paper',2)
   }else if(profile==='tall'){
     opening(F,col,0,1.80*a,H+.224,1.73,'fine',max(3,round(a*1.7)))
     const w=width(upper+1.216)
     if(w>.92)opening(F,col,0,min(2.93,1.76*w),upper,1.143,'mix',3)
     brow(F,-A-.14,A+.14,2.938,1.127,true,col[2])
   }else{
     const w=a*.434
     for(const j of [-1,0,1])opening(F,col,j*a*.626,w+(j?.018:.317),lower,1.36,
       j===0?'fine':j<0?'shut':'louvre',j===0?2:1)
     const b=width(upper+1.012)
     if(b>.74)opening(F,col,0,min(1.77,1.7*b),upper,.94,'shut',2)
     brow(F,-a*.96,a*.96,H+2.095,.84,false,dark)
   }
   // Air slot below the ridge, where the headroom allows it.
   if(height>5.93&&profile!=='kuri'){
     opening(F,col,0,.773,peak-1.812,.471,'louvre',1,true)
   }
   // Projecting cross ties and weathered clips. Retain the lower windows
   // and the old reed screens, including the temple's own entrance.
   if(principal){
     for(const k of [-1,1]){
       const x=k*(A-.268)
       slab(F,wire,x-.046,x+.046,.386,.401,H-.203,H+.145,metal)
       for(const t of [H-.145,H+.026])line(F,0x65584b,[x,.395,t],[x,.424,t],.018,metal,6)
     }
   }
 }
 // F12 · Inclined bundled reeds on the long wall. The two sides of the
 // entry bay stay clear. The plinth and the lower bamboo are above grade.
 function screen({P,A,L},side,col){
   const n=max(3,round(2*L/1.86)),bay=2*L/n
   const wall=(u,d,t)=>P(side*(A+d),u,t)
   const count=1+(n>6?1:0)
   for(let j=n-count;j<n;j++){
     const a=-L+j*bay+.091,b=a+bay-.182
     const top=1.63+rand()*.39
     const F=(u,d,t)=>wall(u,.958-.283*t+d,t)
     for(const u of [a,b]){
       slab(wall,0x665d54,u-.1,u+.1,.712,.993,-.09,.29,'stone122')
       line(F,col[1],[u,.012,.22],[u,.012,top+.18],.055,timber,7)
     }
     face(F,0x99774f,a,b,0,.23,top,reed)
     const strips=ceil((b-a)/.021)
     for(let i=0;i<strips;i++){
       const x=a+(b-a)*i/strips,u=x+.014+jig(.006),t=top+jig(.061),d=.014+jig(.009)
       quad(reed,pick(rope),F(x,d,.222),F(u,d,.222),F(u+.018,d,t),F(x+.018,d,t-.02))
     }
     for(const t of [.43,.91,top-.162]){
       line(F,0x90734e,[a-.071,.062,t],[b+.071,.062,t],.037,timber,7)
       for(const u of [a,b])for(const k of [-1,1])
         line(F,0x3a4941,[u-.047,.097,t-.04*k],[u+.047,.097,t+.04*k],.009,metal)
     }
     line(F,0xcddbe3,[a,.086,top-.129],[b-.12,.086,top-.129],.016,snow,6,.007)
   }
 }
 // A rare maintenance ladder, parallel to a snow-covered slope. The rails
 // extend past the ridge. Its location on these particular houses is inferred.
 function ladder({P,R,Y,pitch,H,depth},side,sign){
   const B=(u,v,t)=>P(side*u,sign*(Y-.695+v),H+(R-u)*pitch+depth+.625+t)
   for(const v of [-.235,.235]){
     line(B,0x7d6852,[R+.161,v,0],[-.62,v,0],.052)
     for(const u of [.14,R*.39,R*.72,R-.22])line(B,wire,[u,v,-.59],[u,v,-.021],.019,metal,6)
   }
   const n=ceil((R+.68)*hypot(1,pitch)/.358)
   for(let j=0;j<n;j++){
     const u=R+.064-(R+.669)*(j+.5)/n
     line(B,0x967858,[u,-.256,.006],[u,.256,.006],.034,timber,6)
   }
 }
 for(const roof of roofs){
   const {h}=roof,recipe=designs[h.id]
   if(!recipe||!h.steep)continue
   const [profile,index,sign,rail,mat]=recipe,col=palettes[index]
   reset(h.id,0x120e65)
   const back=profile==='kuri'?profile:pick(['pair','loft','blinds','tall'].filter(x=>x!==profile))
   front(roof,sign,profile,col,true)
   front(roof,-sign,back,col,false)
   if(rail)ladder(roof,rail,sign)
   if(mat)screen(roof,mat,col)
   report.primary.push({id:h.id,profile,back,sign,rail,mat,index})
 }
 flush()

 // Background shells use their own polygon wall normals and roof heights,
 // not the rectangular offsets of the custom houses. Match the upper
 // apertures of baseValley() and keep all near-ground assignments intact.
 for(const h of D.buildings){
   if(!h.steep||h.custom)continue
   const a=h.ridge_deg*PI/180,[x,y]=h.center,z=ground(x,y)+3.45,p=h.p
   const offset=pt=>-(pt[0]-x)*sin(a)+(pt[1]-y)*cos(a)
   const winding=Math.sign(p.reduce((r,[u,v],i)=>{const b=p[(i+1)%p.length];return r+u*b[1]-v*b[0]},0))
   reset(h.id,0x6ab85)
   const col=pick(palettes)
   for(let j=0;j<p.length;j++){
     const v=p[j],w=p[(j+1)%p.length],d=offset(v),e=offset(w)
     if(d*e>=0)continue
     const t=d/(d-e),l=hypot(w[0]-v[0],w[1]-v[1])
     if(t<=.25||t>=.75||l<=5||abs(d-e)/l<.92)continue
     const dx=(w[0]-v[0])/l,dy=(w[1]-v[1])/l
     const F=(u,out,h)=>[v[0]+(l*t+u)*dx+out*winding*dy,v[1]+(l*t+u)*dy-out*winding*dx,z+h]
     const peak=h.width*.61,slope=abs(d-e)/l*1.22
     const side=min(l*t,l*(1-t),peak/slope)-.08
     const mode=floor(rand()*4)
     line(F,col[1],[-side,.135,.119],[side,.135,.119],.085)
     for(const s of [-1,1]){
       line(F,col[2],[s*side,.167,peak-side*slope-.126],[0,.167,peak-.126],.111)
       const u=s*1.04
       if(mode===0&&s<0||mode===1&&s>0){
         face(F,col[1],u-.747,u+.747,.102,.32,1.498)
         for(let i=0;i<7;i++){
           const x=u-.734+.21*i
           face(F,pick(col.slice(1)),x,x+.198,.116,.341,1.486)
         }
       }else if(mode===3)face(F,pick(paper),u-.744,u+.744,.088,.316,1.498,'paper122')
       for(const q of [-1,0,1])face(F,col[0],u+.73*q-.041,u+.73*q+.041,.132,.286,1.534)
       for(const y of [.311,1.523])line(F,col[0],[u-.824,.119,y],[u+.824,.119,y],.067)
     }
     const top=peak-1.29
     if(top>2.42){
       const w=.43+rand()*.24
       face(F,col[0],-w,w,.043,top-.63,top)
       for(let i=0;i<4;i++)face(F,col[1],-w,w,.053,top-.602+.15*i,top-.54+.15*i)
     }
     report.secondary.push({id:h.id,edge:j,mode,anchors:[
       F(0,0,peak),F(-l*t,0,max(0,peak-1.22*abs(d))),F(l*(1-t),0,max(0,peak-1.22*abs(e)))]})
   }
 }
 flush()
 return report
}

// R1.23. Additional courses on the existing roofs. Dimensions in metres in
// the local ridge frame, x across, y along. See docs/ROOFS123.md for evidence.
export function roofs123(api){
 const {ground,D,roofs,shells,rod,quad,tri,flush}=api
 const {abs,sin,cos,hypot,ceil,min,max,floor,PI,exp}=Math
 const timber='timber123',straw='thatch123',snow='snow123',iron='metal123'
 const cap=0xe7eef5,edge=0xd7e3ed,shade=0xb6c9d6,dark=0x392a22
 const pale=[0x865c38,0x956a44,0xb38a5a,0x9e744d,0x775332]
 const wet=[0x43332a,0x4c382a,0x58402d,0x4b372a,0x624732]
 const signs=[-1,1],records=[],skip=new Set([236248621,236248680,236248630])
 let seed
 function reset(id){
   let a=id^D.detail.seed^0x52313233
   a=Math.imul(a^(a>>>16),0x7feb352d)
   a=Math.imul(a^(a>>>15),0x846ca68b)
   seed=(a^(a>>>16))>>>0
 }
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[floor(rand()*a.length)],mix=(a,b,t)=>a+(b-a)*t
 const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
 const bell=t=>exp(-t*t)
 // Every extension must have room for its own posts and a clear street.
 // In particular, don't grow the east side of the three houses on the bend.
 function clear(h,P,x,l,r,s){
   const [cx,cy]=h.center,a=h.ridge_deg*PI/180
   const local=([u,v])=>[s*((u-cx)*sin(a)-(v-cy)*cos(a)),(u-cx)*cos(a)+(v-cy)*sin(a)]
   const close=(pt,g)=>{const [u,v]=local(pt);return u>h.width/2-.23&&u<x+g&&v>l-g&&v<r+g}
   for(const road of D.roads)for(const p of road.p)if(close(p,road.width*.5+.7))return false
   for(const line of [D.route,D.spur.path,D.spur.house.path,D.spur.museum.path,...D.streams.map(v=>v.p)])
     for(const p of line)if(close(p,1.75))return false
   for(const b of D.buildings){
     if(b.id===h.id||hypot(cx-b.center[0],cy-b.center[1])>h.length+b.length+7)continue
     for(let i=0;i<b.p.length;i++){
       const p=b.p[i],q=b.p[(i+1)%b.p.length],n=ceil(hypot(p[0]-q[0],p[1]-q[1])/.45)
       for(let j=0;j<n;j++)if(close(blend(p,q,j/n),b.steep?1.15:1))return false
     }
   }
   for(const y of [l,r,(l+r)/2]){
     const [u,v,z]=P(s*x,y,0)
     if(abs(ground(u,v)-z)>.7)return false
   }
   return true
 }
 // Low shelter in front of one or more bays. Offset, inclination, snow
 // cornice, end boards and the lengths of open/closed sections vary together.
 function wing({h,P,L,A,H},record){
   const featured=h.id===979532057||h.id===236248638
   if(!featured&&rand()<.16)return
   const length=min(L*1.52,featured?7.2:3.1+4.4*rand())
   const shift=featured?.42:rand(),start=-L+.16+(2*L-length-.32)*shift
   const first=featured||rand()<.5?-1:1
   for(const s of [first,-first]){
     if(h.id===236248648&&s===-1||h.id===236248713&&s===1)continue
     const d=featured?2.54:1.75+.84*rand(),l=start,r=start+length
     if(!clear(h,P,A+d,l,r,s))continue
     const F=(y,x,z)=>P(s*(A+x),y,z)
     const enclosed=featured||rand()>.42,bays=max(2,ceil((length-.68)/2.05)),bay=(length-.68)/bays
     const left=l+.34,v=d-.28,Z=x=>H-.31-.276*x
     const c=pick(wet),sheet=pick([0x4b4846,0x353b3d,0x504139])
     const Q=(y,x,z)=>F(y,x,Z(x)+z)
     // Counter-flashing overlaps the existing short eave.
     quad(iron,sheet,Q(l,.84,0),Q(r,.84,0),Q(r,d,0),Q(l,d,0))
     quad(timber,c,Q(l,d,0),Q(r,d,0),Q(r,d,-.124),Q(l,d,-.124))
     for(const y of [l,r])quad(timber,c,Q(y,.84,0),Q(y,d,0),Q(y,d,-.12),Q(y,.84,-.12))
     for(let y=l+.03;y<r;y+=.42)rod(timber,c,Q(y,.84,-.06),Q(y,d,-.06),.064)
     rod(timber,dark,Q(left-.23,v,-.13),Q(r-.11,v,-.13),.125)
     const n=ceil(length/.25),thick=.09+.115*rand()
     let prev
     for(let j=0;j<=n;j++){
       const y=mix(l,r,j/n),t=thick*(1+.18*sin(3*y)+.13*sin(7*y)+rand()*.1),end=d+.03+rand()*.034
       const row=[Q(y,.84,t*.63),Q(y,d-.32,t),Q(y,d-.02,t*.92),Q(y,end,t*.56),Q(y,end-.017,t*.18),Q(y,d,-.006)]
       for(let k=1;k<row.length;k++){
         if(prev)quad(snow,k<3?cap:k===3?edge:shade,prev[k-1],prev[k],row[k],row[k-1])
         if(j===0||j===n)tri(snow,edge,Q(y,.84,0),row[k],row[k-1])
       }
       prev=row
     }
     for(let j=0;j<=bays;j++){
       const y=left+j*bay,z=Z(v)-.14
       const [u,w,g]=F(y,v,0),b=ground(u,w)-g
       rod('stone123',0x69655e,F(y,v,b-.21),F(y,v,b+.24),.176,6,.138)
       rod(timber,c,F(y,v,b+.17),F(y,v,z),.116)
       for(const k of signs)if(j>0&&k<0||j<bays&&k>0)
         rod(timber,c,F(y,v,z-.48),F(y+k*.49,v,z),.062)
       if(!enclosed||j===bays||j===0)continue
       const panel=(m,col,x,l,r,b,t)=>quad(m,col,F(l,x,b),F(r,x,b),F(r,x,t),F(l,x,t))
       panel(timber,dark,v-.06,y,y+bay,b-.49,z)
       const top=z-.19
       for(let i=0;i<12;i++){
         const a=y+i*bay/12
         panel(timber,pick(wet),v,a,a+bay/12-.014,b-.42,top-.69)
       }
       panel('glass123',0x3c474b,v+.01,y,y+bay,top-.68,top)
       for(let i=1;i<6;i++)panel(timber,c,v+.04,y+i*bay/6-.02,y+i*bay/6+.02,top-.69,top)
       for(const t of [top,top-.69,b+.39])rod(timber,c,F(y-.024,v+.037,t),F(y+bay,v+.037,t),.067)
     }
     if(enclosed)for(const y of [left+bay,r-.34]){
       const n=ceil((v-.74)/.16)
       for(let i=0;i<n;i++){
         const x=mix(.74,v,i/n),u=mix(.74,v,(i+1)/n)-.008
         quad(timber,pick(wet),F(y,x,-.92),F(y,u,-.92),Q(y,u,-.06),Q(y,x,-.06))
       }
     }
     record.wing={s,l,r,d,enclosed,bays}
     return
   }
 }
 // A short, transverse gable over an upper bay in selected broad sheet roofs.
 // Its back and both cheeks enter the old slope, the cap drops over the verge.
 function cross({P,R,Y,H,pitch},record){
   const s=rand()<.5?-1:1,mid=Y*(rand()-.5)*.98,w=min(1.48+1.12*rand(),Y*.55)
   const F=(x,y,t)=>P(s*(R+x),mid+y,H+t),base=min(.93+w*.4,R*.945*pitch+.34)
   const e=.43+.39*rand(),c=pick(wet)
   for(const k of signs){
     const Q=(x,y,t)=>F(x,k*y,base-y*.43+t)
     quad(timber,c,F(.14,0,.08),F(.14,k*w,.08),Q(.14,w,0),Q(.14,0,0))
     quad(timber,0x5e4435,F(.14,k*w,.08),F(-R*.86,k*w,.08),Q(-R*.86,w,0),Q(.14,w,0))
     const r=[[-R*.97,0],[-R*.97,w+.15],[e,w+.15],[e,0]]
     quad(iron,0x433c36,...r.map(p=>Q(...p,0)))
     quad(snow,cap,...r.map(p=>Q(...p,.19)))
     for(let i=1;i<3;i++){
       const a=r[i],b=r[i+1]
       quad(snow,edge,Q(...a,0),Q(...b,0),Q(...b,.19),Q(...a,.19))
       rod(timber,dark,Q(...a,-.06),Q(...b,-.06),.092)
       rod(snow,edge,Q(...a,.151),Q(...b,.151),.064,6,.071)
     }
   }
   const horizontal=rand()<.5,w0=min(w*.56,(base-1.296)/.43),n=horizontal?7:ceil(2*w0/.089)
   for(let j=0;j<n;j++){
     const z=.731+j*.079,u=(j/n*2-1)*w0
     if(horizontal)quad(timber,j%2?0x795b43:0x684d38,F(.15,-w0,z),F(.15,w0,z),F(.21,w0,z+.059),F(.21,-w0,z+.059))
     else rod(timber,pick(pale),F(.18,u,.72),F(.18,u,base-.43*abs(u)-.09),.043)
   }
   record.cross={s,mid,w,e,horizontal}
 }
 function course(frame){
   const {h,P,R,Y,H,peak,pitch}=frame,id=h.id,G=h.steep,custom=h.custom,close=h.distance<18
   reset(id)
   const edges=[[],[]],record={id,custom,steep:G,sides:[]}
   records.push(record)
   const f=rand()*6.28,wind=rand()-.5,skin=G?.58+.26*rand():.207+.115*rand()
   const ridge=(custom?1.34:G?.81:.59)+rand()*(G?.32:.19)
   const g=(custom?.15:G?.32:.25)+rand()*(custom?.118:.24)
   const top=custom?1.175:G?.717:.567
   const n=ceil(2*Y/(custom?.36:G&&close?.43:G?.95:1.32))
   const m=custom?10:G&&close?9:G?5:4
   const lower=custom?-.071:G?-.24:-.261
   const cover=pick([0x373a38,0x49413b,0x4c4946,0x4e3b32])
   record.ridge=P(0,0,peak+ridge+.09*cos(f))
   record.skin=skin
   for(const s of signs){
     const spread=(custom?.15:G?.27:.265)+(custom?.113:G?.24:.328)*rand()
     record.sides.push(spread)
     const sun=rand(),curl=rand(),fall=rand()
     let prev
     for(let i=0;i<=n;i++){
       const v=2*i/n-1,y=(Y+g)*v,phase=f+2.17*s
       const wave=.47*sin(y*1.17+phase)+.29*sin(2.84*y-phase)+.16*cos(5.18*y+f)+.08*sin(y*7.7)
       const dip=bell((y-Y*.48*sin(phase))/(.47+.57*fall))
       const e=R+spread+(G?.088:.036)*wave
       const dz=G?.045*wave:.014*wave
       const z=peak-e*pitch
       const cut=custom?max(-.48+pitch*(e-R),lower-.092*sun+dz):lower+dz
       const rim=max(cut+skin,(custom?.558:G?.312:.074)+dz)
       edges[s<0?0:1].push([e,rim,f])
       const lip=max(rim+.068,top-.103*sun+(G?.125:.058)*wave-.194*dip)
       const row=[],F=(x,b,t=0)=>P(s*x,y+t,peak-x*pitch+b)
       for(let j=0;j<=m;j++){
         const u=j/m,x=u*(e-.09),drift=bell((u-.39-.083*sin(y*.66+phase))/.28)
         const swell=.059*sin(1.11*y+f+x*.86)+.036*cos(2.36*y+f-x*2.19)+.027*sin(.52*y+x*2.8)
         const width=G?.59+.49*curl:.49
         const t=top+(ridge-top)*bell(x/width)+(G?.18:.094)*drift*(.63+s*wind)
            +swell*min(1,x*1.7)*(G?1:.52)+.088*cos(y*.82+f)*bell(x/.65)
         const b=max(u>.8?rim+.081:.01,t+.65*(lip-top)*u**8)
         row.push(F(x,b))
       }
       const out=.054+.058*wave-.106*dip
       const end=(x,t)=>P(s*(e+x),y,z+t)
       row.push(end(out,lip-.012),end(out+.026,mix(lip,rim,.52)),end(out-.007,rim+.006),
          end(-.096,rim-.018),end(-.022,rim-.105),end(.015,mix(rim,cut,.62)),end(-.014,cut),F(R-.17,custom?.026:lower))
       if(prev){
         for(let j=1;j<row.length;j++){
           const snowed=j<=m+4,k=snowed?snow:G?straw:iron
           const c=snowed?(j<=m?cap:j<=m+2?edge:shade):!G?cover:j===m+7?pick(pale):pick(wet)
           if(s>0)quad(k,c,prev[j-1],prev[j],row[j],row[j-1])
           else quad(k,c,prev[j],prev[j-1],row[j-1],row[j])
         }
         if(G&&close){
           for(let j=0;j<(custom?3:2);j++){
             const u=rand(),p=blend(prev[m+6],row[m+6],u),q=blend(prev[m+7],row[m+7],u)
             const a=end(rand()*.066,-.08-rand()*.19+cut)
             rod(straw,pick(pale),p,blend(q,a,.49),.014+.012*rand(),3,.002)
           }
           if(rand()<.21+.23*sun){
             const p=row[m+2],q=[p[0],p[1],p[2]-.083-.37*rand()]
             rod(snow,0xc3d6e1,p,q,.029,5,.002)
           }
         }
       }
       // End returns: reed bundles sit between a damp top band and a timber
       // carrier. The outer dark corner is carried all the way to the soffit.
       if(i===0||i===n){
         let prior
         const sign=i===0?-1:1
         for(let j=0;j<=m;j++){
           const x=j*(e-.09)/m,bottom=mix(lower,cut,j/m),t=j===m?rim-.018:bottom+skin+.042*cos(x*3+f)
           const chain=[row[j],F(x,t+.036,sign*.066),F(x,t),F(x,t-.098,sign*.015),F(x,bottom),F(x,custom?.026:bottom,-sign*(g+.032))]
           if(prior){
             for(let b=1;b<chain.length;b++){
               const c=b<=2?edge:!G?cover:b===3?pick(wet):b===4?pick(pale):dark
               quad(b<=2?snow:b===5?timber:G?straw:iron,c,prior[b-1],chain[b-1],chain[b],prior[b])
             }
             if(G&&close){
               const a=prior[4],b=chain[4]
               rod(timber,dark,blend(a,b,-.023),b,.074,5)
               for(let u=0;u<4;u++){
                 const k=(u+.45*rand())/4
                 rod(straw,pick(pale),blend(a,b,k),blend(prior[2],chain[2],k+.06),.026,3,.009)
               }
               if(j%2){
                 const Q=(d,t)=>F(x,t,d*sign)
                 rod(timber,0x5b412c,Q(-.18,bottom+.035),Q(.122,bottom+.035),.069,6)
                 for(const d of [.031,.06,.089])rod(straw,0xb69b71,Q(d,bottom+.035),Q(d+.018,bottom+.035),.083,7)
               }
             }
           }
           prior=chain
         }
         tri(snow,edge,prior[2],row[m],prior[1])
         for(let j=m;j<m+4;j++)tri(snow,edge,prior[2],row[j],row[j+1])
         for(let j=m+4;j<m+8;j++)tri(G?straw:iron,G?pick(wet):cover,prior[4],row[j],row[j+1])
         tri(G?straw:iron,G?dark:cover,prior[4],prior[2],row[m+4])
       }
       prev=row
     }
   }
   if(custom)wing(frame,record)
   else if(!G&&R>3.64&&Y>4.35&&(rand()<.32||id===236248667)&&id!==979532058)cross(frame,record)
   api.blanket(frame,record,edges,g,lower)
 }
 for(const r of roofs)if(!skip.has(r.h.id))course(r)
 const near=new Map(shells.map(v=>[v.h.id,v]))
 for(const h of D.buildings){
   if(h.custom||skip.has(h.id))continue
   const body=near.get(h.id)
   if(!h.steep&&(!body||h.fill<.99||h.p.length!==4||h.width<3.6))continue
   const a=h.ridge_deg*PI/180,[x,y]=h.center,z=body?body.floor:ground(x,y)+.3
   const P=(u,v,t)=>[x+sin(a)*u+cos(a)*v,y-cos(a)*u+sin(a)*v,z+t]
   const R=h.width/2,Y=h.length/2,pitch=h.steep?1.22:min(.33,5/h.width)
   const H=body?body.high:3.15
   course({h,P,R,Y,H,pitch,peak:H+R*pitch})
 }
 flush()
 return records
}

// R1.25. One address-level history, modified by orientation, splash zone and
// individual board selection. Synthetic weathering, not a calendar age.
export function wear125(D,ground){
 const blocks=new Map(),history={}
 const token=(x,y)=>Math.floor(x/8)*4096+Math.floor(y/8)
 const hash=i=>{i=Math.imul(i^(i>>>16),0x7feb352d);i=Math.imul(i^(i>>>15),0x846ca68b);return ((i^(i>>>16))>>>0)/4294967296}
 for(const h of D.buildings){
   const [x,y]=h.center,z=ground(x,y)+(h.id===236408794?.79:0)
   const stamp=hash(h.id^1251214)
   const paint=.12+.83*stamp,leak=.24+.71*hash(h.id^0x46aa),service=stamp<.34?.084:stamp>.76?.011:.034
   const a=h.ridge_deg*Math.PI/180
   const row={x,y,z,paint,leak,service,id:h.id,cs:Math.cos(a),sn:Math.sin(a),w:h.width*.5,l:h.length*.5}
   for(let i=-Math.ceil(h.length/8)-1;i<=Math.ceil(h.length/8)+1;i++)
    for(let j=-Math.ceil(h.length/8)-1;j<=Math.ceil(h.length/8)+1;j++){
      const tag=token(x+8*i,y+8*j)
      if(!blocks.has(tag))blocks.set(tag,[])
      blocks.get(tag).push(row)
    }
 }
 function building(x,y){
   const candidates=blocks.get(token(x,y))
   let best=2.75,house
   if(candidates)for(const h of candidates){
     const u=Math.abs((x-h.x)*h.sn-(y-h.y)*h.cs)-h.w
     const v=Math.abs((x-h.x)*h.cs+(y-h.y)*h.sn)-h.l
     const d=Math.abs(Math.max(u,v))+.36*Math.max(0,Math.min(u,v))
     if(d<best){best=d;house=h}
   }
   return house
 }
 function process(p,key,fix){
   const values=new Float32Array(p.length),same=(i,j)=>p[i]===p[j]&&p[i+1]===p[j+1]&&p[i+2]===p[j+2]
   for(let i=0;i<p.length;){
     const pair=i+18<=p.length&&((same(i,i+9)&&same(i+6,i+12))||(same(i,i+15)&&same(i+6,i+9)))
     const end=i+(pair?18:9)
     const x=(p[i]+p[i+6])/2,y=(p[i+1]+p[i+7])/2,z=(p[i+2]+p[i+8])/2
     const h=building(x,y)
     if(!h){i=end;continue}
     const a=p[i+3]-p[i],b=p[i+4]-p[i+1],c=p[i+5]-p[i+2]
     const u=p[i+6]-p[i+3],v=p[i+7]-p[i+4],w=p[i+8]-p[i+5]
     let nx=b*w-c*v,ny=c*u-a*w
     const flat=Math.abs(a*v-b*u),size=Math.hypot(nx,ny)
     if(size<.00005||flat>size*.35){i=end;continue}
     if(nx*(x-h.x)+ny*(y-h.y)<0){nx=-nx;ny=-ny}
     nx/=size;ny/=size
     const south=.5-.5*ny
     const seed=(h.id^Math.round(x*37)^Math.imul(Math.round(y*37),65537)^Math.imul(Math.round(z*43),83717))
     const rng=hash(seed),rain=hash(seed^0x7837)
     const span=Math.hypot(a,b),len=Math.abs(w)
     const plank=pair&&Math.abs(c)<.015&&Math.hypot(u,v)<.004&&span>.102&&span<.31&&len>.42&&len<4.2
     const newBoard=plank&&rng<h.service
     const stats=history[h.id]??={wear:h.paint,runoff:h.leak,renewed:0,patches:0}
     if(newBoard)stats.renewed++
     const fade=Math.min(.91,h.paint*(.35+.44*south+.15*rain))
     for(let j=i;j<end;j+=3){
       const height=Math.max(0,p[j+2]-h.z)
       const stream=.5+.5*Math.sin(2.87*p[j]+2.31*p[j+1]+.83*Math.cos(p[j+1]*5.71))
       const damp=h.leak*(.87*Math.exp(-Math.max(0,height-.32)*2.34)+.18*stream+.28*Math.pow(rain,8))
       values[j]=newBoard?.04:fade
       values[j+1]=Math.min(.94,damp)
       values[j+2]=newBoard?1:0
     }
     if(fix&&plank&&!newBoard&&rain>.913&&key==='timber122'&&z-h.z>.83&&stats.patches<4){
       // A spliced-in foot, standing 8 mm proud. Nail heads sit on the
       // outward face. Clamp to the shorter edge on trapezoidal siding.
       const z2=p[i+(same(i,i+9)?17:14)]
       const bottom=Math.max(Math.min(p[i+2],z2),Math.min(p[i+5],p[i+8]))
       const top=Math.min(Math.max(p[i+2],z2),Math.max(p[i+5],p[i+8]))
       if(top-bottom>.52){
         const F=(s,d,t)=>[x+s*a/span+d*nx,y+s*b/span+d*ny,bottom+t]
         const width=span*.465,height=.26+.16*rng
         fix.block('timber125',rng<.5?0x926947:0x80634f,F,-width,width,.001,.009,.019,height)
         for(const s of [-width*.59,width*.59])for(const t of [.064,height-.045])
            fix.rod('metal125',0x524c45,F(s,.008,t),F(s,.014,t),.0062,7)
         stats.patches++
       }
     }
     i=end
   }
   return values
 }
 return {process,history}
}
export function repairs125(api){
 const wear=wear125(api.D,api.ground)
 for(const o of api.world.children)if(o.name==='timber122')wear.process(o.geometry.attributes.position.array,o.name,api)
 api.flush()
 return wear.history
}

// R1.26 · The old street entrance is 7.65 m down the wall from path 987028623.
// Remove only the local trim on that wall and the R122 north gable insert.
// The shell, terrain, route, deck, roof and all other buildings stay in place.
export function strip126(T,world){
 const cut={},s=Math.sin(66.5*Math.PI/180),c=Math.cos(66.5*Math.PI/180)
 for(const o of world.children){
   const key=o.name,g=o.geometry
   const attic=key.endsWith('122')
   if(!o.isMesh||(!attic&&!['wood','stone','iron','screen','light','glass','reed','snow','ice'].includes(key)))continue
   if(g.index||!g.attributes.position)continue
   const p=g.attributes.position.array
   const keep=new Uint8Array(p.length/9)
   let n=0
   for(let i=0;i<p.length;i+=9){
     const x=(p[i]+p[i+3]+p[i+6])/3-41.126,y=(p[i+1]+p[i+4]+p[i+7])/3+659.038
     const z=(p[i+2]+p[i+5]+p[i+8])/3+2.054755
     const u=x*c+y*s,d=-x*s+y*c-7.485
     const hide=attic?u>11.475&&u<12.72&&Math.abs(d+7.485)<8.6&&z>3.1:
        Math.abs(u)<11.57&&d>.004&&d<1.38&&z>-.45&&z<(key==='reed'||key==='ice'?2.22:3.24)
     if(!hide){keep[i/9]=1;n++}
   }
   if(n===keep.length)continue
   cut[key]=(cut[key]||0)+keep.length-n
   for(const [k,a] of Object.entries(g.attributes)){
     const step=a.itemSize*3,b=new a.array.constructor(n*step)
     for(let i=0,t=0;i<keep.length;i++)if(keep[i]){
        for(let j=0;j<step;j++)b[t++]=a.array[i*step+j]
     }
     g.setAttribute(k,new T.BufferAttribute(b,a.itemSize,a.normalized))
   }
   g.boundingBox=null;g.boundingSphere=null
 }
 return cut
}

export function address126(api){
 const {roofs,quad,tri,block,rod,flush}=api
 const W=roofs.find(o=>o.h.id===236248621),K=roofs.find(o=>o.h.id===236248630)
 const dark=0x392c24,cedar=0x624938,silver=0x7d6954,join=0x503d30,white=0xe6e1d6
 const wood='timber126',iron='metal126',snow='snow126',paper='paper126',lime='plaster126',stone='stone126'
 let seed=1261214
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const tint=()=>[0x594637,0x64503f,0x685746,0x514234,0x735b47][Math.floor(rand()*5)]
 const slab=(F,x,X,d,D,b,t,col=dark,m=wood)=>block(m,col,F,x,X,d,D,b,t)
 const face=(F,x,X,d,b,t,col=dark,m=wood)=>quad(m,col,F(x,d,b),F(X,d,b),F(X,d,t),F(x,d,t))
 const beam=(F,p,q,r,col=dark,m=wood,n=4)=>rod(m,col,F(...p),F(...q),r,n)
 const log=[]
 function studs(F,l,r,d,b,t,n,col=dark,th=.032){
   for(let i=0;i<=n;i++){
     const x=l+i*(r-l)/n
     slab(F,x-th,x+th,d,d+.035,b,t,col)
   }
 }
 function row(F,count,w,b,h,pattern,d){
   log.push({count,w,b,h,pattern})
   const l=-count*w*.5,r=-l,t=b+h
   slab(F,l-.075,r+.075,d-.031,d+.112,b-.114,b,dark)
   slab(F,l-.096,r+.096,d-.031,d+.104,t,t+.096,join)
   for(let i=0;i<count;i++){
     const x=l+i*w,y=x+w,style=pattern[i]
     face(F,x,y,d,b,t,0x171719)
     if(style==='p'){
       face(F,x+.015,y-.015,d+.015,b,t,white,paper)
       for(let j=1;j<=4;j++)beam(F,[x+.02,d+.026,b+j*h/5],[y-.02,d+.026,b+j*h/5],.009,0xb6ab95)
       studs(F,x+.03,y-.03,d+.021,b,t,4,0xb1a48f,.009)
     }else if(style==='s'){
       const n=Math.ceil(w/.15)
       for(let j=0;j<n;j++)face(F,x+j*w/n+.004,x+(j+1)*w/n-.004,d+.018,b,t,tint())
       for(const y0 of [b+.13,b+h*.5,t-.13])slab(F,x+.05,y-.05,d+.018,d+.052,y0-.035,y0+.035,cedar)
     }else{
       face(F,x+.02,y-.02,d+.008,b+.02,t-.02,0x20272a,'glass126')
       for(const q of [.2,.45])slab(F,x+.02,y-.02,d+.032,d+.086,b+q,b+q+.048,join)
     }
   }
   studs(F,l,r,d+.052,b,t,count,join,.046)
   for(const x of [l,r])slab(F,x-.085,x+.085,d+.06,d+.135,b-.13,t+.14,dark)
   beam(F,[l+.035,d+.109,b+.01],[r-.044,d+.109,b+.01],.026,0xd3dfeb,snow,6)
 }
 function gable(house,temple){
   const {P,A,L,H,pitch,peak}=house
   const F=(x,d,z)=>P(x,L+d,z)
   const top=x=>peak-Math.abs(x)*pitch
   const base=H-.176,d=.253
   for(let k=-1;k<=1;k+=2){
     const n=Math.ceil(A/.19)
     for(let j=0;j<n;j++){
       const x=k*A*j/n,y=k*(A*(j+1)/n-.006)
       quad(wood,tint(),F(x,d,base),F(y,d,base),F(y,d,top(y)),F(x,d,top(x)))
       quad(wood,dark,F(y,d-.024,base),F(y,d,base),F(y,d,top(y)),F(y,d-.024,top(y)))
     }
     const w=A+.49
     beam(F,[0,.56,peak-.177],[w*k,.56,top(w)-.177],.125,dark)
     for(let j=0;j<16;j++){
       const x=k*w*(j+.5)/16,z=top(x)-.15
       beam(F,[x,.07,z],[x,.656,z],.081,tint(),wood,8)
       for(const q of [.49,.515,.54])beam(F,[x,q,z],[x,q+.018,z],.095,0x90714b,wood,8)
     }
   }
   const end=temple?H+6.84:H+6.08
   for(let i=0;i<=(temple?12:10);i++){
     const x=(i/(temple?12:10)*2-1)*(A-.13)
     slab(F,x-.047,x+.047,.255,.289,base,top(x)-.064,dark)
   }
   for(let z=base+.05;z<peak-.62;z+=.53){
     const x=Math.min(A,(peak-z-.18)/pitch)
     slab(F,-x,x,.29,.315,z,z+.034,join)
   }
   for(const z of [base+.05,H+2.445,H+4.78,end]){
      const x=Math.min(A,(peak-z-.25)/pitch)
      slab(F,-x,x,.27,.39,z-.068,z+.064)
   }
   if(temple){
     row(F,7,1.34,H+.365,1.81,'spspsps',.337)
     row(F,5,1.26,H+2.74,1.69,'gsgsg',.337)
     row(F,3,1.16,H+5.046,1.547,'sps',.337)
     // Thin pent roof above the ground floor with open diagonal braces.
     const E=(x,y,z)=>F(x,y,H-.044-y*.31+z)
     slab(E,-A-.17,A+.17,.24,1.44,-.066,.023,0x433f38,iron)
     slab(E,-A-.19,A+.19,.23,1.47,.025,.146,0xe2eaf1,snow)
     for(let j=-12;j<=12;j++){
       const x=j*A/12
       beam(E,[x,.18,-.114],[x,1.446,-.114],.053,cedar)
       if(j%3===0)beam(E,[x,.16,-.87],[x,1.17,-.135],.074,join)
     }
   }else{
     // Seen over the pond. Centre light split in two, with two lower wings.
     row(F,8,1.095,H+.22,2.035,'sgpggpgs',.345)
     row(F,2,1.13,H+2.92,1.73,'pp',.345)
     for(const side of [-1,1]){
       const S=(x,y,z)=>F(x+side*2.35,y,z)
       row(S,1,.91,H+2.707,1.31,'p',.351)
     }
     for(const x of [-1.23,1.23])slab(F,x-.053,x+.053,.399,.463,H+2.53,H+4.86)
   }
 }
 gable(W,false);gable(K,true)
 const {P,A,H,L}=K,F=(u,d,z)=>P(-A-d,u,z)
 const w=2*L/12,bay=j=>w*j-L
 // Local u points left as seen from the road. Bay 7 meets the spur.
 const centre=bay(7.5)
 slab(F,-L,L,.028,.106,-.55,.29,0x574f44,stone)
 for(let j=0;j<12;j++){
   const l=bay(j),r=bay(j+1),mid=(l+r)/2
   if(j===7){
     // A recessed pair of dark sliding leaves, without inventing a room behind.
     face(F,l,r,.038,.29,2.18,0x191719)
     for(const a of [l+.085,r-.144])slab(F,a,a+.06,.024,.219,.31,2.13,join)
     slab(F,l+.085,r-.084,.056,.205,2.032,2.115,join)
     for(const [a,b,d] of [[l+.11,mid+.09,.112],[mid+.056,r-.097,.062]]){
        face(F,a,b,d,.365,2.055,0x343737,'glass126')
        for(let i=0;i<6;i++)slab(F,a+(b-a)*i/6,a+(b-a)*(i+1)/6-.006,d+.01,d+.029,.38,.802,0x46362d)
        studs(F,a,b,d+.016,.765,2.05,9,0x392d27,.013)
        for(const z of [.365,.77,1.63,1.993])slab(F,a,b,d+.016,d+.054,z,z+.047,0x4d392f)
        slab(F,b-.048,b+.006,d+.04,d+.068,.375,2.04,join)
     }
     slab(F,mid+.038,mid+.065,.18,.196,1.15,1.32,0x9a7951,iron)
     for(let k=0;k<4;k++){
       const x=l+.06+k*.122
       slab(F,x,x+.116,.195,.25,.24,2.17,tint())
     }
     // The winter bank peaks near d=.58. Carry the landing past it.
     for(let i=0;i<4;i++){
       const start=i===0?.12:.935+(i-1)*.321,end=.935+i*.321,z=.35-i*.154
       slab(F,l-.06,r+.06,start,end,-.52,z-.054,0x564f48,stone)
       for(let j=0;j<3;j++){
          const a=l-.081+j*(w+.162)/3
          slab(F,a,a+(w+.162)/3-.008,start,end+.022,z-.055,z,0x796f63,stone)
       }
     }
     slab(F,l+.082,r-.082,.041,.308,.32,.383,cedar)
   }else{
     const front=j<7
     const n=front?13:10
     for(let k=0;k<n;k++)face(F,l+k*w/n+.004,l+(k+1)*w/n-.004,.176,.29,front?1.13:2.17,tint())
     if(front){
        face(F,l,r,.16,1.13,2.17,j%3?0xc6bfb0:0x384043,j%3?paper:'glass126')
        studs(F,l,r,.175,1.12,2.17,7,cedar,.014)
     }
   }
   if(j>=7&&j<=10){
     face(F,l,r,.177,2.145,3.55,0xd8d4c6,lime)
     const x=mid,z=2.79
     const ring=[[-.286,-.11],[-.212,-.196],[.212,-.196],[.286,-.11],[.286,.11],[.212,.196],[-.212,.196],[-.286,.11]]
     for(let k=0;k<8;k++){
       const pt=(i,d)=>F(x+ring[i%8][0],d,z+ring[i%8][1])
       tri(paper,0x89857a,F(x,.191,z),pt(k,.191),pt(k+1,.191))
       rod(wood,0x302a25,pt(k,.226),pt(k+1,.226),.041)
     }
     for(const dx of [-.135,0,.135])beam(F,[x+dx,.213,z-.178],[x+dx,.213,z+.178],.023,dark)
   }else{
     face(F,l,r,.163,2.195,3.56,0x979994,paper)
     studs(F,l,r,.18,2.25,3.53,12,cedar,.024)
   }
 }
 for(let j=0;j<=12;j++){
   const x=bay(j)
   slab(F,x-.088,x+.088,.089,.294,-.34,3.532,tint())
   slab(F,x-.146,x+.146,.06,.338,-.58,.29,0x514a44,stone)
   beam(F,[x,.148,3.34],[x,.712,3.21],.081,cedar)
 }
 slab(F,-L,L,.17,.302,2.113,2.286)
 slab(F,-L,L,.123,.323,3.31,3.474)
 // Boards and snow at the edge of the raised verandah, common to both views.
 for(let k=0;k<4;k++)slab(F,bay(2),bay(7),.26+k*.155,.407+k*.155,.258,.356,tint())
 for(let j=2;j<=6;j++){
    slab(F,bay(j),bay(j)+.14,.696,.828,-.58,.26)
    for(let i=0;i<5;i++){
      const u=bay(j)+.2+.22*i
      api.lump(snow,0xe1ecf3,F(u,.799,.36),.174,.086,.036+.016*rand(),7)
    }
 }
 for(let j=8;j<=11;j++){
   const u=bay(j)+.043
   beam(F,[u,.704,-.44],[u-.031,.703,3.29],.052,silver,wood,8)
   for(let k=0;k<4;k++)beam(F,[u-.03,.702,2.989+k*.024],[u-.03,.702,3.007+k*.024],.061,0x926f45,wood,8)
 }
 const x=bay(7)-.56
 slab(F,x-.48,x+.48,.439,.51,1.33,1.83,0x735a40)
 slab(F,x-.38,x-.26,.351,.452,.29,2.09,join)
 slab(F,x+.26,x+.38,.351,.452,.29,2.09,join)
 for(const y of [x-.39,x+.39])beam(F,[y,.484,1.58],[y,.531,1.58],.026,0x464340,iron,7)
 flush()
 return {wada:W.h.id,kuri:K.h.id,rows:log,bays:12,vents:4,door:F(centre,.25,.35),doorU:centre,previousU:bay(3.5),path:987028623}
}

// R1.27. Synthetic winter courtyards, located against actual R1.22 facades.
// Each line gives OSM id, wall index, then objects (type, station along wall,
// outward offset, rotation in degrees, variant or size). Metres throughout.
export function courts127(api){
 const {ground,shells,rod,tri,quad,flush}=api
 const {sin,cos,PI,abs,max,min,hypot,floor,ceil}=Math,turn=2*PI
 const timber='timber127',snow='snow127',reed='reed127',metal='metal127',
       glass='glass127',stone='stone127',lime='plaster127',fabric='fabric127',leaf='foliage127'
 const rows=[
  [236248698,0,['pine',1.64,2.77,-11,1.08],['vessels',3.76,1.92,-8],['shed',8.55,2.39,4,0]],
  [236248647,0,['shed',.68,2.68,-9,1],['berries',1.64,4.22,8,.95],
    ['pine',5.85,3.54,16,.91],['fence',6.26,4.99,-9,2.46]],
  [236248667,0,['berries',.67,1.88,12,.91],['bench',3.96,2.05,-5,1],
    ['fence',9.95,2.92,-1,3.82],['wrapped',8.93,2.05,3,1.12],['wrapped',10.34,2.08,-7,.88]],
  [236248632,1,['shed',1.83,2.53,7,2],['vessels',3.66,2.82,-17],
    ['pine',8.76,2.93,23,1.14],['berries',10.42,3.94,4,.98]],
  [236248703,0,['bench',1.02,1.98,7,0],['berries',5.57,2.37,14,1.16]],
  [236248714,0,['pine',1.02,3.42,-20,1.02],['wrapped',5.47,2.47,9,1.3]],
  [236248663,0,['fence',1.97,3.35,-4,3.26],['berries',2.24,2.13,1,1.16],
    ['bench',8.8,1.97,2,2]],
  [236248670,3,['shed',1.61,2.59,-8,2],['pine',5.81,3.19,7,1.04],
    ['fence',7.72,4.83,1,4.64],['wrapped',8.66,3.56,6,.83],['berries',14.41,2.35,7,.82]],
  [236248646,3,['vessels',12.46,1.91,-8],['bench',5.26,1.86,0,1]],
  [236408751,3,['wrapped',1.27,3.12,-6,1.17],['wrapped',2.55,2.85,3,.75],['bench',8.22,2.26,6,0]],
  [236408799,0,['bench',2.98,2.25,-8,2],['pine',11.52,3.14,-4,1.22]],
  [586010793,0,['berries',2.43,2.64,12,.97],['shed',11.02,2.37,-2,1]],
  [586014670,3,['vessels',1.19,2.66,-13],['bench',5.22,2.15,8,2]],
  [1466664127,0,['pine',1.48,2.84,-22,.91],['vessels',7.05,2.32,0]],
  [660927469,3,['bench',2.69,2.24,3,0],['fence',9.64,4.65,8,3.72],['berries',8.73,3.55,-4,.79]],
  [977877757,0,['wrapped',1.94,2.55,-5,1.12],['wrapped',3.16,2.75,8,1.03],['bench',6.58,2.18,7,1]],
  [977877751,3,['pine',6.64,3.02,5,1.09],['vessels',2.15,1.87,8]],
  [976320754,5,['berries',4.04,2.12,-7,1.09]]
 ]
 const stats={yards:[],counts:{}}
 const shade=(c,f)=>[16,8,0].reduce((r,s)=>r|(min(255,Math.round(((c>>s)&255)*f))<<s),0)
 const mix=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v))
 const add=(a,x=0,y=0,z=0)=>[a[0]+x,a[1]+y,a[2]+z]
 const snowy=0xe6edf7,bark=0x49382f,iron=0x464644,rope=0xa38a5c
 for(const [id,k,...items] of rows){
   const shell=shells.find(s=>+s.h.id===id)
   if(!shell||shell.h.steep||shell.h.custom)continue
   const {h,winding}=shell,[x,y]=h.p[k],[X,Y]=h.p[(k+1)%h.p.length],L=hypot(X-x,Y-y)
   const dx=(X-x)/L,dy=(Y-y)/L
   const entry={id,k,objects:[]}
   stats.yards.push(entry)
   for(const [kind,u,d,deg,arg] of items){
     const a=deg*PI/180,cosA=cos(a),sinA=sin(a)
     const east=x+dx*u+winding*dy*d,north=y+dy*u-winding*dx*d,z=ground(east,north)
     let seed=(id^Math.imul(Math.round(u*100),38873)^0x127c0ffe)>>>0
     const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
     const pick=t=>t[floor(t.length*rand())]
     const boards=pick([0x79543b,0x664a37,0x866043,0x625046,0x785643])
     const wood=()=>shade(boards,.8+.38*rand())
     const dark=shade(boards,.59)
     const P=([i,j,t])=>{
       const s=i*cosA-j*sinA,v=j*cosA+i*sinA
       return [east+dx*s+winding*dy*v,north+dy*s-winding*dx*v,z+t]
     }
     const G=(u,v)=>{const [m,n]=P([u,v,0]);return ground(m,n)-z}
     const A=(m,c,p,q,r)=>winding>0?tri(m,c,P(p),P(r),P(q)):tri(m,c,P(p),P(q),P(r))
     const Q=(m,c,p,q,r,s)=>winding>0?quad(m,c,P(p),P(s),P(r),P(q)):quad(m,c,P(p),P(q),P(r),P(s))
     const beam=(c,p,q,r,n=5,t=r,m=timber)=>rod(m,c,P(p),P(q),r,n,t)
     function box(c,l,r,b,f,lo,hi,m=timber,tilt=0){
       const ring=t=>[[l,b,t+b*tilt],[r,b,t+b*tilt],[r,f,t+f*tilt],[l,f,t+f*tilt]]
       const p=ring(lo),q=ring(hi)
       Q(m,c,...q);Q(m,c,p[3],p[2],p[1],p[0])
       for(let j=0;j<4;j++){const i=(j+1)%4;Q(m,c,p[j],p[i],q[i],q[j])}
     }
     // Revolved or irregular oval section. No coincident poles in the rings.
     function lathe(m,c,o,profile,n=12,ratio=1,rough=0,phase=0){
       let prev
       for(const [r,h] of profile){
         const row=Array.from({length:n},(_,i)=>{
           const a=i*turn/n,b=r*(1+rough*(.41*sin(3*a+phase)+.29*sin(5*a-phase)+.3*rand()))
           return add(o,b*cos(a),b*ratio*sin(a),h+r*rough*.24*sin(4*a+phase))
         })
         if(prev)for(let i=0;i<n;i++){
           const j=(i+1)%n
           Q(m,c,prev[i],prev[j],row[j],row[i])
         }
         const first=!prev
         if(first||r===profile.at(-1)[0]&&h===profile.at(-1)[1]){
           const center=add(o,0,0,h)
           for(let i=0;i<n;i++){
             const j=(i+1)%n
             A(m,c,center,row[first?j:i],row[first?i:j])
           }
         }
         prev=row
       }
     }
     function mound(o,x,y,h,c=snowy,m=snow,n=10){
       lathe(m,c,o,[[x*.66,-h*.58],[x,-h*.1],[x*.944,h*.38],[x*.65,h*.82],[x*.24,h]],n,y/x,.123,rand()*turn)
     }
     function boulder(x,y,r){
       const h=G(x,y)+r*.14
       mound([x,y,h],r,r*.81,r*.73,pick([0x504e49,0x534c42,0x72685b,0x494941]),stone,8)
       mound([x-.018,y+.01,h+r*.47],r*1.03,r*.83,.066+r*.43)
     }
     // Snow along narrow timbers. Rows wrap over both edges, varying the
     // footprint and easing off at the ends instead of intersecting flat caps.
     function ridge(l,r,y,h,w,t){
       const n=max(5,ceil((r-l)/.098))
       let last
       for(let i=0;i<=n;i++){
         const x=l+(r-l)*i/n,k=.57+.43*min(1,i*.67,(n-i)*.67)
         const r0=w*(1+.084*sin(4.2*x)+.07*rand()),depth=t*k*(.95+.13*sin(3*x)+.08*rand())
         const row=[[-.76,-.15],[-1,.32],[-.81,.71],[-.37,.94],[.27,1],[.84,.77],[1,.35],[.75,-.15]]
           .map(([u,v])=>[x,y+u*r0,h+v*depth])
         if(last)for(let j=1;j<row.length;j++)Q(snow,snowy,last[j-1],row[j-1],row[j],last[j])
         if(i===n||i===0)for(let j=1;j<row.length-1;j++)A(snow,snowy,row[0],row[i?j:j+1],row[i?j+1:j])
         last=row
       }
     }
     function tie(o,r,m=reed){
       for(let i=-1;i<=1;i++)beam(rope,add(o,0,0,.014*i-.0065),add(o,0,0,.014*i+.0065),r+.002*rand(),9,r,m)
     }
     function fence(width){
       const l=-width/2,r=-l,n=ceil(width/1.76)
       const top=(id===236248663?1.087:.81)+.18*rand()
       for(let i=0;i<=n;i++){
         const x=l+width*i/n,h=top+.09+.09*rand()
         beam(dark,[x,0,-.28],[x,0,h],.065,8,.057)
         mound([x,0,h+.026],.095,.09,.08)
         mound([x,.014,G(x,0)],.172,.153,.144)
         for(const z of [.29,top])tie([x,0,z],.072)
       }
       for(const h of [.29,top]){
         beam(wood(),[l-.112,.09,h],[r+.112,.09,h],.044,8,.036)
         for(let i=0;i<=n;i++){
           const x=l+width*i/n
           for(const sign of [-1,1])for(const q of [-1,1]){
             beam(0x443c2e,[x-.052,.135,h+.056*sign+.007*q],[x+.052,.135,h-.056*sign+.007*q],.006,5,.006,reed)
           }
         }
       }
       const blades=ceil(width/(.153+rand()*.07))
       for(let j=1;j<blades;j++){
         const x=l+j*width/blades,h=top+.013+.065*rand()
         if(abs(j*n/blades-Math.round(j*n/blades))*width/n<.103)continue
         beam(wood(),[x,.041,.08+rand()*.065],[x+.018*rand(),.04,h],.037,6,.032)
       }
       ridge(l-.125,r+.137,.085,top+.035,.08,.105)
     }
     function wrapped(scale){
       // Winter guard of staggered bent poles and bundled reeds. A few dark
       // leaf sprays show through the open base and below the upper lashing.
       const h=scale*1.32
       for(let i=0;i<5;i++){
         const a=i*turn/5,pt=r=>[cos(a)*r,sin(a)*r]
         beam(wood(),[...pt(.375*scale),-.21],[...pt(.028),h+.12+.13*rand()],.022,7,.017)
         mound([...pt(.28*scale),.26*scale],.178*scale,.152*scale,.178*scale,0x354233,leaf,7)
       }
       const n=86
       for(let j=0;j<n;j++){
         const angle=j*turn/n,b=.11+.07*rand(),t=.90+.033*rand()
         const p=(a,f)=>{
           const r=scale*(.353-.277*f+.068*sin(PI*f))
           return [r*cos(a),r*sin(a),h*f]
         }
         const c=shade(0xa78854,.73+.56*rand())
         for(const [s,e] of [[b,.56],[.56,t]])
           Q(reed,c,p(angle,s),p(angle+turn/n,s),p(angle+turn/n,e),p(angle,e))
       }
       for(const f of [.26,.61,.855]){
         const r=scale*(.353-.277*f+.068*sin(PI*f))+.011
         const p=j=>[cos(j*turn/20)*r,sin(j*turn/20)*r,h*f]
         for(let j=0;j<20;j++)beam(0x685338,p(j),p(j+1),.012,5,.012,reed)
       }
       tie([0,0,h*.975],.062)
       mound([0,0,h*.935],.147,.137,.085)
       mound([-.025,0,.057],.465*scale,.43*scale,.14*scale)
     }
     // A cut-back evergreen, separately modelled axes and asymmetric sprays.
     function pine(s){
       const mirror=rand()<.5?-1:1,tilt=.03+.11*rand(),phase=turn*rand()
       const at=f=>[s*mirror*(.132*sin(9*f)-f*tilt),s*(.061*sin(11*f)+.046*f),s*f*2.35]
       for(let i=0;i<12;i++)
         beam(shade(bark,.85+rand()*.32),at(i/12),at((i+1)/12),s*(.098-.0068*i),8,s*(.092-.0068*i))
       for(let j=0;j<4;j++){
         const a=j*1.7+phase
         beam(bark,at(.11),[.28*cos(a),.28*sin(a),-.063],.068,7,.023)
       }
       function pad(o,angle,size){
         const color=pick([0x243b2e,0x354633,0x283b32,0x384938,0x283e30])
         mound(o,size,size*.84,size*.4,shade(color,.74),leaf,9)
         // Thin tapered fans on short hanging branchlets project beyond the
         // dark mass, including underneath the white shoulder of each pad.
         for(let t=0;t<27;t++){
           const a=angle+t*2.39996,r=size*(.78+.5*rand())
           const p=add(o,.41*r*cos(a),.37*r*sin(a),.024)
           const q=add(o,r*cos(a),r*.81*sin(a),size*(rand()*.4-.32))
           const end=add(q,.035*cos(a),.035*sin(a),-.019-rand()*.057)
           const span=size*(.129+.08*rand()),sx=-sin(a)*span,sy=cos(a)*span
           const c=shade(color,.72+.58*rand())
           A(leaf,c,p,add(q,-sx,-sy,.01),end);A(leaf,c,p,end,add(q,sx,sy,-.009))
           for(let i=-2;i<=2;i++){
             const b=a+i*.43,tip=add(q,.085*cos(b),.085*sin(b),.065*rand()-.048)
             A(leaf,shade(c,.91+.2*rand()),add(q,sx*.15,sy*.15),add(q,-sx*.15,-sy*.15),tip)
           }
         }
         if(rand()<.90)mound(add(o,-size*.096,size*.06,size*.305),size*.86,size*.734,size*(.21+.18*rand()))
       }
       for(let i=0;i<10;i++){
         const theta=phase+2.397*i+.25*rand(),f=.185+.079*i
         const length=s*(1.09-.57*f+.128*rand()),r=.042*s*(1-.64*f)
         const base=at(f),elbow=add(base,.43*length*cos(theta),.43*length*sin(theta),s*(.18+.1*rand()))
         const tip=add(base,.883*length*cos(theta),.883*length*sin(theta),s*(.15+.16*rand()))
         beam(bark,base,elbow,r,7,r*.78)
         beam(bark,elbow,tip,r*.76,6,r*.35)
         if(i%3===0)beam(snowy,add(elbow,0,0,r*.78),add(mix(elbow,tip,.8),0,0,r*.45),r*.63,6,r*.32,snow)
         for(const sign of [-1,1]){
           const a=theta+sign*(.76+rand()*.5),q=add(tip,.194*s*cos(a),.194*s*sin(a),s*(.059+.062*rand()))
           beam(bark,mix(elbow,tip,.73),q,r*.43,5,r*.2)
           pad(q,a,s*(.244+.086*rand()-.046*f))
         }
         if(i%3!==2){
           const twig=add(elbow,0,0,s*.108)
           beam(bark,elbow,twig,r*.45,5,r*.29)
           pad(twig,theta+.9,s*.227)
         }
       }
       pad(at(1),phase,s*.316)
       // A slender prop tied below the leading lateral branch.
       const support=at(.49),foot=add(support,.18*mirror,-.107,-support[2]-.16)
       beam(wood(),foot,add(support,0,0,.085),.027,7,.024)
       tie(support,.082)
       mound([0,0,.079],.647*s,.541*s,.291*s)
       for(const [x,y,r] of [[.45,.32,.282],[-.37,.48,.206],[.59,.05,.164]])boulder(x*s,y*s,r*s)
     }
     function berries(s){
       // Dormant shrubs with a few clusters of berries against the snow.
       for(let i=0;i<12;i++){
         const a=i*2.399+rand()*.5,h=s*(.69+.66*rand()),c=shade(bark,.88+.33*rand())
         const root=[.13*cos(a),.13*sin(a),-.086]
         const mid=[.245*s*cos(a),.245*s*sin(a),h*.58]
         const tip=[.51*s*cos(a),.51*s*sin(a),h]
         beam(c,root,mid,.016,5,.011)
         beam(c,mid,tip,.011,4,.004)
         for(let j=0;j<5;j++){
           const p=mix(mid,tip,.22+.143*j),b=a+(j%2?1:-1)*(.87+rand()*.7)
           const q=add(p,.157*s*cos(b),.157*s*sin(b),s*(.11+.1*rand()))
           beam(c,p,q,.005,4,.002)
           if(rand()<.28){
             for(let k=0;k<4;k++){
               const o=add(q,.018*cos(k*1.8),.018*sin(k*1.8),-.008*k)
               beam(shade(0x94332b,.71+.39*rand()),add(o,0,0,-.011),add(o,0,0,.011),.013,5,.012,leaf)
             }
           }else if(rand()<.74){
             const l=add(q,.072*cos(b),.072*sin(b),-.079)
             for(const side of [-1,1]){
               const m=add(mix(q,l,.52),-.022*sin(b)*side,.022*cos(b)*side,.013)
               A(leaf,0x3c4630,q,m,l)
             }
           }
         }
         if(i%4===0)mound(add(mid,0,0,.038),.102*s,.087*s,.053*s)
       }
       mound([0,0,.059],s*.478,s*.441,s*.181)
       boulder(.32*s,.14*s,s*.237);boulder(-.282*s,.236*s,s*.194)
     }
     function jar(x,y,h,s,lid=true){
       const o=[x,y,h],form=(m,c,p)=>lathe(m,c,o,p.map(([r,t])=>[r*s,t*s]),18)
       const glaze=pick([0x4a5249,0x535f64,0x5c4232,0x54483c,0x3e4844])
       // Fired clay storage pot, unglazed heel and two glaze bands.
       form(stone,0x795940,[[.114,0],[.129,.032],[.122,.053]])
       form(glass,glaze,[[.12,.029],[.167,.129],[.198,.248],[.19,.326],[.164,.373],[.125,.395],[.125,.447]])
       form(glass,shade(glaze,1.29),[[.125,.396],[.143,.404],[.141,.435],[.128,.448]])
       for(const t of [.258,.289]){
         const r=.203-(t-.258)*.09
         form(stone,0x9b8c76,[[r-.005,t],[r,t+.004],[r-.002,t+.013]])
       }
       if(lid){
         form(timber,wood(),[[.158,.447],[.163,.459],[.158,.478]])
         box(dark,x-.052*s,x+.052*s,y-.017*s,y+.017*s,h+.476*s,h+.519*s)
         mound(add(o,-s*.032,.017,s*.494),s*.13,s*.126,s*.042)
       }else form(stone,0x231e19,[[.113,.448],[.112,.45]])
     }
     function pail(x,y,h,s=1){
       const o=[x,y,h],r=s*.173
       const form=(m,c,p)=>lathe(m,c,o,p.map(([r,h])=>[r*s,h*s]),20)
       const c=pick([0x525f65,0x665c52,0x455657,0x755145])
       form(metal,c,[[.132,0],[.136,.032],[.172,.306],[.173,.322]])
       for(const [h,r] of [[.028,.138],[.263,.171],[.309,.178]]){
         form(metal,0x8c8a83,[[r-.004,h],[r+.003,h+.006],[r,h+.015]])
       }
       form(metal,0x2d3030,[[.162,.321],[.161,.326]])
       // Curved swing handle and turned wooden grip.
       const point=a=>[x+cos(a)*(r+.011),y+.074*sin(a),h+s*(.271+.19*sin(a))]
       for(let j=0;j<14;j++)beam(0x85817c,point(j*PI/14),point((j+1)*PI/14),.005,5,.005,metal)
       beam(wood(),point(5.57*PI/14),point(8.43*PI/14),.015,8,.014)
       for(const t of [0,PI])beam(iron,add(point(t),-.016),add(point(t),.016),.021,8,.021,metal)
     }
     function vessels(){
       const width=1.3
       for(const x of [-.49,.47]){
         box(0x544e47,x-.102,x+.104,-.209,.212,-.23,.131,stone)
         mound([x,.11,.014],.235,.202,.126)
       }
       for(let i=0;i<3;i++)box(wood(),-width*.5,width*.5,-.257+i*.173,-.091+i*.173,.129,.19)
       jar(-.37,.012,.19,1.16)
       jar(.051,-.064,.19,.82,false)
       pail(.435,.068,.19,.96)
       mound([-.35,.266,.017],.36,.213,.179)
     }
     function crate(x,y,z){
       for(const i of [-1,1])for(const j of [-1,1]){
         box(dark,x+i*.28-.024,x+i*.28+.024,y+j*.178-.026,y+j*.178+.026,z,z+.312)
       }
       box(wood(),x-.301,x+.301,y-.206,y+.206,z,z+.022)
       for(const s of [-1,1])for(let i=0;i<3;i++){
         const t=z+.01+i*.104,w=x+s*.314
         box(wood(),x-.328,x+.328,y+s*.216-.012,y+s*.216+.012,t,t+.081)
         box(wood(),w-.012,w+.012,y-.199,y+.199,t+.006,t+.084)
         for(const j of [-1,1])beam(iron,[x+j*.282,y+s*.228,t+.04],[x+j*.282,y+s*.232,t+.04],.007,6,.007,metal)
       }
     }
     function broom(x,y,z,lean){
       const pos=t=>[x+t*lean,y-.17*t,z+t]
       beam(0x986c40,pos(.22),pos(1.37),.023,8,.017)
       for(let i=0;i<57;i++){
         const x0=rand()-.5,y0=rand()-.5,r=.011*rand()+.005
         const a=add(pos(.014+.028*rand()),.37*x0,.122*y0,0)
         const b=add(pos(.239),.202*x0,.079*y0,0)
         const c=add(pos(.405+.042*rand()),.062*x0,.051*y0,0)
         const color=shade(0x986f37,.77+.44*rand())
         beam(color,a,b,r,4,r*.92,reed);beam(color,b,c,r*.92,4,.004,reed)
       }
       for(const [t,r] of [[.244,.103],[.33,.068],[.406,.042]])tie(pos(t),r)
     }
     function scoop(x,y,z,lean){
       const c=pick([0x944033,0x7d3120,0x435853])
       const blade=(i,t)=>[x+i*.195+t*lean,y-.217*t+.052*i*i,z+t]
       for(let i=0;i<9;i++){
         const l=-1+2*i/9,r=l+2/9
         Q(metal,c,blade(l,0),blade(l,.286),blade(r,.286),blade(r,0))
         Q(metal,0x777269,add(blade(l,0),0,.003),add(blade(l,.025),0,.003),add(blade(r,.025),0,.003),add(blade(r,0),0,.003))
         if(i%2===1)beam(shade(c,.78),blade(l,.06),blade(l,.28),.008,5,.01,metal)
       }
       for(const sign of [-1,1]){
         beam(c,blade(sign,0),blade(sign,.285),.014,6,.014,metal)
         beam(c,blade(0,1.043),add(blade(0,1.165),sign*.076),.014,6,.015,metal)
       }
       beam(wood(),blade(0,.15),blade(0,1.094),.023,8,.02)
       beam(c,blade(0,.13),blade(0,.367),.031,8,.026,metal)
       beam(c,add(blade(0,1.165),-.081),add(blade(0,1.165),.081),.021,8,.021,metal)
     }
     function towel(x,y,z){
       const color=pick([0x43535b,0x7f5244,0x8f8a78])
       const pt=(s,t)=>[x+s*.161+.006*sin(13*s+t),y+.012*sin(16*s+1.4*t)+min(t,0)*.33,
         z-max(t,0)*(.326+.01*sin(4*s))+.011*cos(14*s)*max(-t,0)]
       for(let i=0;i<20;i++)for(const [l,r,col] of [[-1,0,color],[0,.54,color],[.54,.793,color],[.793,.85,0xb7af97],[.85,.94,color],[.94,1,0xb7af97]]){
         const u=i*.1-1,v=u+.1
         Q(fabric,col,pt(u,r),pt(u,l),pt(v,l),pt(v,r))
       }
     }
     function bench(type){
       const h=.676+.082*rand()
       for(const i of [-1,1])for(const j of [-1,1]){
         const x=.66*i,y=.207*j
         box(dark,x-.048,x+.048,y-.048,y+.048,-.18,h-.04)
         box(iron,x-.051,x+.051,y-.051,y+.051,h-.134,h-.098,metal)
         if(j>0)mound([x,y,.01],.16,.135,.11)
       }
       for(const i of [-1,1]){
         const y=i*.187
         box(wood(),-.73,.73,y-.046,y+.046,h-.167,h-.05)
       }
       for(let j=0;j<3;j++)box(wood(),-.82,.82,-.304+j*.205,-.105+j*.205,h-.052,h)
       if(type===0){
         crate(-.26,-.039,h);jar(.415,-.036,h,.97);towel(-.134,.256,h+.334)
       }else if(type===1){
         broom(-.39,.429,-.045,.111);pail(.26,.014,h,.92);towel(.36,.323,h+.014)
         box(wood(),-.592,-.492,-.249,-.166,h,1.45)
         box(wood(),-.647,-.226,-.255,-.179,1.345,1.426)
         beam(iron,[-.235,-.208,1.361],[-.235,-.208,1.199],.012,6,.012,metal)
         beam(iron,[-.235,-.208,1.197],[-.248,-.081,1.17],.011,6,.011,metal)
         // Twisted cord hung from the hook, each strand runs continuously.
         let prev
         for(let j=0;j<=126;j++){
           const a=j*turn/18,b=.088+.005*sin(1.7*a)
           const q=[-.239+b*cos(a),-.19+j*.00067+.005*sin(a*2),1.032+.156*sin(a)]
           if(prev)beam(rope,prev,q,.009,5,.009,reed)
           prev=q
         }
       }else{
         scoop(.44,.442,-.05,-.156);jar(-.457,-.086,h,.96);jar(-.046,.072,h,.72,false)
       }
       ridge(-.83,.788,-.273,h+.001,.079,.087)
       mound([-.39,.172,.028],.313,.254,.123)
     }
     function firewood(x,y,z,w,rows){
       const n=floor(w/.148),step=w/n,r=.473*step
       for(let row=0;row<rows;row++){
         for(let i=0;i<n-row%2;i++){
           if(row===rows-1&&rand()<.31)continue
           const u=x+(i-(n-row%2-1)/2)*step,q=z+r+row*step*.879+.003*rand(),l=y+.095*rand()
           const p=[u,l,q],a=rand()*turn
           beam(shade(0x493830,.76+rand()*.45),[u+.015*rand(),l-.64,q],p,r,7,r*.984)
           beam(shade(0xaa784a,.76+.42*rand()),p,add(p,0,.005),r*.84,7,r*.843)
           const cut=(s,d)=>add(p,s*cos(a)-d*sin(a),.006,s*sin(a)+d*cos(a))
           A(timber,bark,cut(.059,.003),cut(.059,-.004),cut(.007,.001))
         }
       }
     }
     function roof(w,t,pitch){
       const a=w+.234,b=.81
       box(dark,-a,a,-b,b,t-.092,t-.021,timber,pitch)
       box(0x514f48,-a-.017,a+.017,-b-.023,b+.023,t-.038,t,metal,pitch)
       for(const s of [-1,1]){
         box(wood(),-a-.028,a+.028,b*s-.033,b*s+.033,t-.134,t-.025,timber,pitch)
         for(const x of [-a+.044,0,a-.044])
           beam(iron,[x,s*(b+.026),t+b*s*pitch-.083],[x,s*(b+.042),t+b*s*pitch-.083],.014,7,.014,metal)
       }
       for(let i=0;i<=6;i++){
         const x=(i/3-1)*(a-.089)
         box(wood(),x-.04,x+.04,-b+.023,b-.023,t-.149,t-.084,timber,pitch)
       }
       // Layered soft lip around a single pitched metal sheet. Rounded corners
       // are built on the sheet itself using a common profile and a noisy crest.
       const rings=[],count=72,exponent=.226,phase=rand()*turn
       for(const [radius,height] of [[.991,-.009],[1.028,.025],[1.052,.099],[1.036,.171],[.988,.211],[.914,.254],[.715,.281],[.45,.299],[.21,.305]]){
         const row=[]
         for(let i=0;i<count;i++){
           // Uniform polar spacing on the superellipse would leave long
           // straight segments on the front. Sample the rectangular perimeter.
           const a0=i*4/count,k=floor(a0),f=(a0-k)*2-1
           const [u,v]=[[1,f],[-f,1],[-1,-f],[f,-1]][k]
           const r=radius/(abs(u)**(2/exponent)+abs(v)**(2/exponent))**(exponent/2)
           const rough=.012*sin(5.7*u+2*v)+.011*sin(9*v+phase)+.013*rand()
           const x=u*(r*a+rough),y=v*(r*b+rough)
           const z=height+(.022*sin(x*3.9+y+phase)+.015*sin(y*5.2+x*7.9)+.013*rand())*min(1,max(0,height)*13)
           row.push([x,y,t+y*pitch+z])
         }
         const prev=rings.at(-1)
         if(prev)for(let i=0;i<count;i++){
           const j=(i+1)%count
           Q(snow,snowy,prev[i],prev[j],row[j],row[i])
         }
         rings.push(row)
       }
       const row=rings.at(-1)
       for(let i=0;i<count;i++)A(snow,snowy,row[i],row[(i+1)%count],[0,0,t+.31])
       for(const s of [-1,1]){
         const x=s*(a-.27)
         const p=[x,.858,t+.86*pitch+.066]
         for(let i=0;i<3;i++){
           const q=add(p,.058*i)
           beam(0xafc5d0,q,add(q,0,.003,-.117-rand()*.213),.017,7,.002,glass)
         }
       }
     }
     function shed(type){
       const w=[.884,.948,.96][type],t=[1.938,2.095,2.032][type],pitch=[-.134,.193,.111][type]
       for(const i of [-1,1])for(const j of [-1,1]){
         const x=i*(w-.07),y=.493*j
         box(0x5d5b54,x-.111,x+.111,y-.112,y+.112,-.21,.164,stone)
         box(wood(),x-.061,x+.061,y-.061,y+.061,.125,t+y*pitch-.088)
         box(iron,x-.064,x+.064,y-.064,y+.064,.134,.213,metal)
         mound([x,y,.039],.226,.189,.154)
       }
       for(const s of [-1,1]){
         const y=s*.485
         box(dark,-w,w,y-.077,y+.077,t+y*pitch-.237,t+y*pitch-.144)
         box(dark,-w,w,y-.055,y+.055,.118,.229)
       }
       for(let i=0;i<6;i++)box(wood(),-w+.023,w-.023,-.527+i*.179,-.354+i*.179,.224,.266)
       // Boarded back and visible returns. Sliding panel in the closed store,
       // open front in the woodshed, lapped side boards on the utility bay.
       box(type===1?0x9e907a:dark,-w,w,-.566,-.537,.174,t-.535*pitch-.136,type===1?lime:timber)
       for(let i=0;i<12;i++){
         const u=-w+i*w/6
         box(wood(),u,u+w/6-.006,-.537,-.514,.212,t-.524*pitch-.163)
       }
       for(const s of [-1,1]){
         const x=s*(w-.024)
         for(let i=0;i<7;i++){
           const y=-.572+i*.164
           box(wood(),x-.023,x+.023,y,y+.155,.168,t+min(y*pitch,(y+.155)*pitch)-.095)
         }
         for(const h of [.276,t-.332])box(dark,x-.038,x+.039,-.573,.573,h,h+.079)
         beam(dark,[x*.94,.445,t-.264],[x*.94,.079,t-.642],.053,4)
       }
       if(type===0){
         box(dark,.274,.332,-.511,.531,.222,t-.289)
         for(const h of [.969,1.536])box(wood(),-w+.072,.302,-.433,.449,h,h+.046)
         firewood(-.247,.36,.267,1.009,5)
         firewood(-.253,.32,1.017,1.011,3)
         box(dark,.297,.825,.349,.415,1.219,1.31)
         broom(.48,.794,-.014,.061);scoop(.814,.795,-.025,-.123)
       }else if(type===1){
         box(0x282521,-w+.07,w-.07,.411,.496,.251,t-.233)
         for(let j=0;j<2;j++){
           const x=(j-.5)*(w-.119),w0=(w-.138)/2,y=.518+.049*j
           for(let m=0;m<5;m++){
             const l=x-w0+m*w0*.4
             box(wood(),l,l+w0*.4-.006,y-.023,y,.243,1.48)
           }
           box(0x314043,x-w0,x+w0,y-.018,y,1.47,t-.211,glass)
           for(let n=1;n<4;n++){
             const q=x-w0+n*w0*.5
             box(dark,q-.018,q+.018,y,y+.021,1.478,t-.213)
           }
           for(const z of [.288,1.438,t-.259])box(dark,x-w0,x+w0,y-.023,y+.043,z,z+.072)
           const r=x+(j?-1:1)*(w0-.081)
           box(iron,r-.022,r+.022,y,y+.024,.943,1.176,metal)
         }
         scoop(-.657,.826,-.017,.118)
       }else{
         for(const z of [.736,1.269])box(wood(),-w+.08,.225,-.474,.455,z,z+.068)
         crate(-.295,.086,.266);crate(-.321,.14,.804)
         jar(-.47,.062,1.337,.87,false);pail(-.046,.104,1.337,.85)
         towel(-.427,.463,.81)
         for(const x of [.284,.717])beam(wood(),[x,.631,.131],[x,.113,1.829],.036,7,.034)
         for(let i=0;i<6;i++){
           const p=mix([.278,.631,.131],[.278,.113,1.829],.11+.156*i)
           beam(wood(),p,add(p,.447),.026,7,.025)
         }
       }
       roof(w,t,pitch)
       mound([-.55,.559,.046],.488,.307,.163)
     }
     entry.objects.push({kind,u,d,arg,origin:[east,north,z]})
     stats.counts[kind]=(stats.counts[kind]||0)+1
     ;({pine,berries,wrapped,fence,shed,bench,vessels})[kind](arg)
   }
 }
 flush()
 return stats
}

// Snow cover for roofs123. Units: ENU metres. The framing, thatch and RNG
// sequence of the archived roofs stay intact. Replace only their white faces.
export function snow128(api){
 const {world,T,D}=api
 const {sin,cos,hypot,exp,sqrt,min,max,ceil,floor,abs,PI}=Math
 const sat=x=>min(1,max(0,x)),mix=(a,b,t)=>a+(b-a)*t
 const curve=t=>t*t*(3-2*t),bell=x=>exp(-x*x)
 const hash=i=>{i=Math.imul(i^(i>>>16),0x7feb352d);i=Math.imul(i^(i>>>15),0x846ca68b);return ((i^(i>>>16))>>>0)/4294967296}
 const h=(i,j,seed)=>hash(seed^Math.imul(i,277803737)^Math.imul(j,1013904223))
 function noise(x,y,seed){
   const i=floor(x),j=floor(y),u=curve(x-i),v=curve(y-j)
   return 2*mix(mix(h(i,j,seed),h(i+1,j,seed),u),mix(h(i,j+1,seed),h(i+1,j+1,seed),u),v)-1
 }
 const P=[],C=[],F=[],report=[]
 const filter={...api}
 for(const k of ['tri','quad','rod'])filter[k]=(mat,...args)=>{if(mat!=='snow123')api[k](mat,...args)}
 // Linear colours. Compacted seams and the shaded core scatter less light.
 function add(q,l,cold=0){
   const i=P.length/3
   P.push(...q)
   C.push(.837*l*(1-.18*cold),.898*l*(1-.081*cold),.954*l)
   return i
 }
 const quad=(a,b,c,d)=>F.push(a,b,c,a,c,d)
 // CCW perimeter seen from above. Continuous outer collar round all four
 // corners, returning underneath the rim into the original bearer.
 function collar(edges,seed,detail){
   const rings=[]
   let icicles=0
   for(const e of edges){
     const {i,l,z,d,q,dir,t,fracture,over}=e
     const thick=q[2]-z
     if(!(thick>.012&&thick<2.1))throw Error('Snow edge thickness outside design envelope: '+thick)
     const offset=(v,height,lum,cold)=>add([q[0]+dir[0]*v,q[1]+dir[1]*v,height],lum,cold)
     const sag=d*min(.33,thick*.69)
     const low=z-sag
     const H=q[2]-low
     const line=.28+.058*sin(3.2*t+seed)+.057*noise(1.7*t,1,seed)
     const r=[i,
       offset(over*.73,q[2]-.10*H,l*.981,.08),
       offset(over*.97,q[2]-.258*H,l*.957,.13),
       offset(over,low+H*(line+.119),l*.90,.34),
       offset(over*.935,low+H*(line+.043),l*.79,.53),
       offset(over*.87,low+H*line,l*(.76-.12*fracture),.61),
       offset(over*.946,low+H*(line-.05),l*.86,.31),
       offset(over*.78,low+H*.065,l*.71,.59),
       offset(over*.48,low,l*.65,.72),
       offset(0,z-.02,l*.60,.79),
       offset(-.072,z-.075,l*.55,.84)]
     rings.push(r)
     if(!detail||!e.drip||d<.19||hash(i*79^seed)>.23)continue
     const a=P.slice(r[7]*3,r[7]*3+3)
     const rr=.011+.017*hash(i+seed),len=.066+(.11+.26*d)*hash(seed-i)
     const tip=add([a[0]+.009,a[1],a[2]-len],.77,.67),first=P.length/3
     for(let j=0;j<6;j++){
       const phi=j*PI/3
       add([a[0]+rr*cos(phi),a[1]+rr*sin(phi),a[2]+.042],.84+.13*sin(phi),.54)
     }
     for(let j=0;j<6;j++)F.push(first+(j+1)%6,first+j,tip)
     icicles++
   }
   for(let j=0;j<rings.length;j++){
     const a=rings[j],b=rings[(j+1)%rings.length]
     for(let k=1;k<a.length;k++)quad(a[k-1],a[k],b[k],b[k-1])
   }
   return icicles
 }
 function sheet(nx,ny,sample,seed,detail){
   const sides=[[],[],[],[]],first=P.length/3,start=F.length/3
   for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
     const side=j===0&&i!==nx?0:i===nx&&j!==ny?1:j===ny&&i!==0?2:i===0?3:-1
     const p=sample(i/nx,j/ny,side)
     if(side>=0)sides[side].push(p)
     if(i&&j){
       const b=first+j*(nx+1)+i
       if((i+j)%2)quad(b-nx-2,b-nx-1,b,b-1)
       else quad(b-nx-1,b,b-1,b-nx-2)
     }
   }
   const end=F.length/3,icicles=collar([...sides[0],...sides[1],...sides[2].reverse(),...sides[3].reverse()],seed,detail)
   return {nx,ny,first,start,end,icicles,triangles:F.length/3-start}
 }
 filter.blanket=(frame,rec,edges,g,lower)=>{
   const {h:house,P:local,R,Y,A,H,pitch,peak}=frame
   const {id,custom,steep:G,skin}=rec
   const seed=id^1281214,rand=i=>hash(seed^Math.imul(i,0x9e3779b9))
   const hero=[979532057,979532058,979532059,236248638].includes(id)
   const near=hero||house.distance<20||custom
   const step=hero?(D.master128?.041:D.compact?.14:.076):
      D.master128?(near?.139:.277):D.compact?(near?.48:.98):near?.315:.71
   const L=Y+g,base=custom?1.12:G?.57:.395
   const relief=custom?.32:G?.36:.29
   const radius=G?.17+.157*rand(4):.33+.36*rand(4)
   const scale=id===979532057?.64:id===979532059?.98:.32+.66*rand(7)
   const origin=local(0,0,0),e0=local(1,0,0),east=e0[0]-origin[0],north=e0[1]-origin[1]
   const dir=(x,y)=>{const a=hypot(x,y);return [(east*x-north*y)/a,(north*x+east*y)/a]}
   const sides=[-1,1].map((s,k)=>{
     // Warm exposed slopes lose isolated tongues below the ridge. A broken
     // crown, thinner track and an uneven toe share the same centre line.
     const list=[],loss=G?(id===979532057?(s<0?.93:.54):id===979532059?(s>0?1:.52):rand(9+k)):.08
     const count=loss>.84?2:loss>.36?1:0
     for(let i=0;i<count;i++){
       const f=80+40*k+9*i
       list.push({y:L*((i+.12+.76*rand(f))*1.57/count-.785),w:.77+1.86*rand(f+1),
         a:.13+.29*rand(f+2),b:.60+.395*rand(f+3),slant:1.04*(rand(f+4)-.5),loss:loss*(.74+.26*rand(f+5))})
     }
     return list
   })
   const n=edges[0].length-1,m=ceil((R+.35)*hypot(1,pitch)/step),ny=n*max(1,ceil(2*L/n/step))
   let maxSag=0,maxLoss=0
   const main=sheet(2*m,ny,(u,v,side)=>{
     const k=u<.5?0:1,s=k?1:-1,y=(2*v-1)*L,b=min(n-1,floor(n*v)),a=v*n-b
     const left=edges[k][b],right=edges[k][b+1],E=mix(left[0],right[0],a)
     const x=(2*u-1)*E,X=abs(x),w=X/E,dist=X*hypot(1,pitch),along=dist*s
     const drift=noise(along*.33,y*.46,seed),flake=noise(along*4.8,y*4.7,seed+7)
     const crest=noise(y*.57,1,seed+34)
     const streak=noise(y*2.7+.23*drift,along*.32,seed+17)
     const chip=noise(y*8,along*2.7,seed+8)
     const bulk=.57+.39*scale+.29*drift+.155*noise(along*.87,y*.93,seed+6)+.079*streak+.041*flake
     let loss=0,crown=0,toe=0
     for(const g of sides[k]){
       const slope=E*hypot(1,pitch)
       const side=(y-g.y-g.slant*w+.184*drift+.084*streak+.053*chip)/g.w
       const shoulder=noise(y*1.41,dist*.51,seed+207)
       const driftline=side+.15*shoulder+.089*flake
       const spread=bell(driftline*1.48)
       const start=dist-g.a*slope-.53*side*side+.42*side-.41*shoulder-.19*chip-.084*streak
       const stop=dist-g.b*slope+.49*side-.48*streak-.13*chip
       const reach=g.loss*spread*(.88+.34*streak+.166*shoulder+.16*chip)
       const tail=curve(sat(-stop/1.53))
       loss=max(loss,reach*curve(sat(start/.21))*tail)
       crown=max(crown,reach*bell((start-.12)/.12))
       toe=max(toe,reach*bell((stop+.38)/.63))
     }
     const apron=curve(sat((w-.72)*4))
     const offset=relief*max(.028,bulk-loss*(.94+.34*streak)+.49*toe+.18*apron*(1+streak))
     // Smooth maximum of the two pitches at the ridge. Preserve a safe gap
     // above the previous structural underlay even on the sunken patches.
     const z0=peak-X*pitch,roll=pitch*(sqrt(X*X+radius*radius)-X)
     const ridge=(radius*pitch+.065+.123*crest)*bell(X/(radius*2.71))
     const rim=mix(left[1],right[1],a)
     const z=z0+max(base-.021,base+offset+ridge-roll-.038*crown,rim+.113-(E-X))
     const q=local(x,y,z),stain=sat((loss-.61+.155*streak+.172*chip)*2.34)
     const l=.986+.043*drift+.024*flake+.017*chip-.22*crown-.058*loss-.133*stain
     const i=add(q,l,.24*loss+.42*crown+.07*stain)
     maxLoss=max(maxLoss,loss)
     if(side<0)return
     const end=side%2===0,atEnd=abs(2*v-1)===1,eave=w===1
     const d=dir(eave?s:0,atEnd?(v===0?-1:1):0)
     const depth=lower+skin+.042*cos(X*3+left[2])
     const zmin=z0+(eave?rim-.018:depth)-.017
     const hang=sat(.34+.21*streak+.39*drift+.126*chip+.41*toe)
     maxSag=max(maxSag,hang*min(.33,(z-zmin)*.69))
     return {i,l,z:origin[2]+zmin,d:hang,q,dir:d,t:end?x:y,fracture:sat(.55+chip),drip:!end,
       over:(end?.106:.101)+(end?.069:.218)*hang+.017*chip}
   },seed,near)
   const item={id,main,maxSag,maxLoss}
   report.push(item)
   function patch(x0,x1,y0,y1,baseZ,depth,salt,wing){
     const nx=2*ceil((x1-x0)/max(.10,step)/2),ny=2*ceil((y1-y0)/max(.10,step)/2)
     return sheet(nx,ny,(u,v,side)=>{
       const x=mix(x0,x1,u),y=mix(y0,y1,v)
       const a=noise(x*1.38,y*.91,salt),b=noise(x*4.7,y*4.3,salt+5)
       const fleck=noise(x*9.3,y*10,salt-2)
       const h=depth(x,y,a)
       const z=baseZ(x,y),q=local(x,y,z+h*(1+.21*a+.093*b+.037*fleck))
       const l=.975+.039*a+.022*b+.013*fleck-.09*sat((h-.28)*3)
       const i=add(q,l,.1-.09*a)
       if(side<0)return
       const edge=dir(u===1?1:u===0?-1:0,v===1?1:v===0?-1:0)
       const hang=sat(.41+.36*a+.29*b+.13*fleck)
       return {i,l,z:origin[2]+z+.015,q,dir:edge,d:hang,t:x+y,fracture:sat(.51+b),
         over:.057+.137*hang,drip:wing&&(u===0||u===1)&&abs(x)>A+1.53}
     },salt,near)
   }
   if(rec.wing){
     const {s,d,l,r}=rec.wing,outer=A+d,inner=A+.84
     item.wing=patch(s<0?-outer:inner,s<0?-inner:outer,l,r,
       x=>H-.31-.276*(abs(x)-A),(x,y,a)=>{
         const dist=abs(x)-inner
         let load=.0
         for(const g of sides[s<0?0:1]){
           const dy=(y-g.y-g.slant+.165*a)/g.w
           load+=.187*g.loss*bell(dy)*bell((dist-.46-.22*a)/.56)
         }
         return .138+.032*scale+.174*bell((dist-.21-.105*a)/.42)+load+.029*a
       },seed+1001,true)
   }
   if(rec.cross){
     const {s,mid,w,e}=rec.cross,inner=R*.03,outer=R+e
     const floor=H+min(.93+w*.4,R*.945*pitch+.34)
     item.cross=patch(s<0?-outer:inner,s<0?-inner:outer,mid-w-.15,mid+w+.15,
       (x,y)=>floor-.43*abs(y-mid),(x,y)=>.22+.052*bell((y-mid)/.34),seed+301,false)
   }
 }
 const profiles=roofs123(filter)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(P,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(C,3))
 geo.setIndex(F)
 geo.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.89})
 const mesh=new T.Mesh(geo,mat)
 mesh.name='snow128'
 mesh.castShadow=mesh.receiveShadow=true
 world.add(mesh)
 return {profiles,sheets:report}
}

// R1.29. ENU metres. The two paths share one height field, including the
// shoulders inside the T. The broad paved roads retain their original mesh.
export function road129(api,materials){
 const {D,T,ground,world}=api
 const {abs,min,max,sqrt,hypot,floor,ceil,exp,sin,cos}=Math
 const clamp=t=>max(0,min(1,t)),mix=(a,b,t)=>a+(b-a)*t
 const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
 const bell=t=>exp(-t*t)
 function h(x,y){
   let i=129214^Math.imul(x,73856093)^Math.imul(y,19349663)
   i=Math.imul(i^(i>>>16),0x7feb352d)
   i=Math.imul(i^(i>>>15),0x846ca68b)
   return ((i^(i>>>16))>>>0)/4294967296
 }
 function noise(x,y){
   const i=floor(x),j=floor(y),a=smooth(x-i),b=smooth(y-j)
   return 2*mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),b)-1
 }
 const paths=[236248804,236248800].map(id=>D.roads.find(f=>f.id===id))
 const bins=new Map(),key=(x,y)=>x*4096+y
 for(const [axis,r] of paths.entries()){
   let length=0
   for(let j=1;j<r.p.length;j++){
     const [x,y]=r.p[j-1],[X,Y]=r.p[j],dx=X-x,dy=Y-y,L=hypot(dx,dy)
     const seg={axis,x,y,a:dx/L,b:dy/L,L,length,j,r}
     for(let i=floor(min(x,X)-2.4);i<=floor(max(x,X)+2.4);i++)
       for(let k=floor(min(y,Y)-2.4);k<=floor(max(y,Y)+2.4);k++){
         const id=key(i,k)
         if(!bins.has(id))bins.set(id,[])
         bins.get(id).push(seg)
       }
     length+=L
   }
 }
 const mouth=paths[0].p[0],fork=paths[0].p[19]
 const end=paths[1].p[0],east=paths[0].p.at(-1)
 function field(x,y,bin){
   let d0=10,d1=10,nearest,along,across,best=10
   for(const seg of bin){
     const u=x-seg.x,v=y-seg.y,t=clamp((seg.a*u+seg.b*v)/seg.L)*seg.L
     const dx=u-seg.a*t,dy=v-seg.b*t,dd=dx*dx+dy*dy
     if(seg.axis)d1=min(d1,dd)
     else d0=min(d0,dd)
     if(dd>=best)continue
     best=dd;nearest=seg;along=t;across=v*seg.a-u*seg.b
   }
   if(best>3.9)return
   const {j,axis,r,L,length}=nearest
   const s=length+along,side=across>0?1:0
   const m=r.banks[side],mask=mix(m[j-1],m[j],along/L)
   const atFork=hypot(x-fork[0],y-fork[1])
   const fade=max(smooth(mask),1-smooth((atFork-1.6)/1.2))
   const a=sqrt(d0),b=sqrt(d1)
   // Smooth union only at the two inside corners. The far side stays intact.
   const dist=min(a,b)-.21*clamp(1-abs(a-b)/.84)**2*smooth((y-fork[1]+.28)/.7)
   const broad=noise(x*.87,y*.87),chip=noise(x*6.8,y*6.8),fine=noise(x*21,y*21)
   const ridge=noise(x*2.7,y*2.7),pool=noise(x*1.63,y*1.63)
   const e=dist-.72-.067*broad-.043*ridge-.032*chip-.012*fine
   const u=(x-mouth[0])*.987-(y-mouth[1])*.16
   const endDist=min(hypot(x-east[0],y-east[1]),hypot(x-end[0],y-end[1]))
   const open=smooth((u-2.6)/1.5)*smooth((endDist-.4)/1.1)
   const bank=fade*open*api.bank(x,y)
   const foot=smooth((e+.13)/.24),crown=smooth((e+.022)/.41),back=smooth((e-.39)/.69)
   const face=(.29*foot+.71*crown)*(1-back)
   const rough=.064*ridge+.045*chip+.02*fine+.027*noise(4*x-3*y,3*y)
   const height=face*bank*(.43+.164*broad+.11*pool+rough)
   const offset=.061*noise(s*.37,axis*7+6)+.025*noise(s*1.7,2)
   const tread=across-offset
   const streak=noise(s*1.52,tread*14)
   const scrape=bell((abs(tread+.022*streak)-.49)/.033)*smooth((pool+.82)*.89)
   const groove=bell((abs(tread+.012*streak)-.39)/.023)*smooth((broad+.53)*1.3)
   const score=(scrape+.65*groove)*smooth((atFork-.55)/1.22)
   // Older scuffs, partly refilled and offset from the current visitor.
   let pressure=0
   for(let lane=0;lane<2;lane++){
     const stride=lane?.56:.63,i=Math.round(s/stride),q=h(i,13+lane)
     const dx=s-i*stride+.084*(q-.5)
     const dy=tread-(lane?.184:-.14)-.098*(i%2?1:-1)+.09*(h(i,7+lane)-.5)
     const sole=(dx/.143)**2+((dy+.16*dx)/.063)**2
     pressure+=smooth((1.36-sole)/1.13)*(.32+.68*q)
   }
   const centre=bell((dist-.19)/.36)
   const worn=centre*(.58+.29*streak+.17*pool)+.42*pressure+.31*score
   const mud=smooth((4.92-u+.54*broad+.17*chip)/2.45)
   const wet=smooth((.5+pool*.37+chip*.22+mud*.43-.54)*2.1)
   const cut=smooth((e-.015-.65*bank)/.23)
   let z=.146+.008*ridge+.0042*chip+.002*fine+.003*streak-.014*worn-.011*pressure-.007*score
   z+=height+.026*foot-.237*cut
   // Sink the apron into the paved road well inside its edge. Varying
   // contact length avoids both a straight transverse seam and the old spike.
   const entry=1.89+.44*broad+.163*chip+.32*dist+.082*ridge
   z-=.245*(1-smooth((u-entry+.38)/.83))
   if(y>end[1]-.24)z-=.25*smooth((y-end[1]+.31)/.36)
   if(x>east[0]-.23)z-=.25*smooth((x-east[0]+.31)/.38)
   const edge=smooth((e+.30)/.36)
   const stain=bell((e+.014+.04*chip)/.17)*(.69+.19*ridge+.23*chip)
   const strata=noise(.9*s,29*height+ridge*.63)*bell((e-.1)/.15)
   const seam=smooth((stain-.27)*2.1)
   const salt=clamp(.17+.37*stain+.44*wet+.22*mud)
   const light=clamp(.57+.079*pool+.043*chip+.056*fine+.049*streak-.22*worn-.068*pressure-.10*wet-.24*mud-.079*score)
   const top=clamp(.87+.042*broad+.033*fine+.021*chip-.57*stain-.14*(1-bank)+.104*strata)
   const tint=max(.043,mix(light,top,edge)-.11*seam-.063*stain-.045*mud)
   const rgb=[tint*(.81+.12*salt+.106*seam),tint*(.914+.019*salt),tint*(1.015-.133*salt-.146*seam)]
   return {z:ground(x,y)+z,rgb,e,bank,mud,dist,side,axis}
 }
 const step=D.master128?.016:D.compact?.067:.041
 const P=[],C=[],F=[],A=[],B=[],I=[]
 let seed=129214
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 function clod(x,y,z,r,dirty){
   const n=D.compact?5:7,k=A.length/3,angle=rand()*6.28,ratio=.51+rand()*.45
   const size=r*(.33+.47*rand()),grey=dirty?.12+.25*rand():.43+.38*rand()
   function vertex(dx,dy,dz,light){
     const l=grey*light
     A.push(x+dx,y+dy,z+dz)
     B.push(l*(dirty?.93:.89),l,l*(dirty?.95:1.04))
   }
   vertex(0,0,size,1)
   for(let j=0;j<n;j++){
     const theta=j*6.283185/n,dx=cos(theta)*r*(.8+.4*rand()),dy=sin(theta)*r*ratio
     const a=dx*cos(angle)-dy*sin(angle),b=dx*sin(angle)+dy*cos(angle)
     vertex(a*.71,b*.71,size*(.48+.38*rand()),.92)
     vertex(a,b,-.69*r,.52)
     const p=k+1+2*j,q=k+1+2*((j+1)%n)
     I.push(k,p,q,p,p+1,q+1,p,q+1,q)
   }
 }
 // Sparse rows in ENU so a grid vertex belongs to exactly one path patch.
 const nx=ceil(50/step),ny=ceil(54/step)
 let prev=new Int32Array(nx).fill(-1),cur=prev.slice()
 for(let j=0;j<ny;j++){
   const y=-234+j*step
   cur.fill(-1)
   for(let i=0;i<nx;i++){
     const x=73+i*step,bin=bins.get(key(floor(x),floor(y)))
     if(!bin)continue
     const v=field(x,y,bin)
     if(!v||v.z<ground(x,y)-.055)continue
     const k=P.length/3
     cur[i]=k
     P.push(x,y,v.z);C.push(...v.rgb)
     const a=prev[i-1],b=prev[i],c=cur[i-1]
     if(a>=0&&b>=0&&c>=0)F.push(a,b,k,a,k,c)
     else if(a>=0&&b>=0)F.push(a,b,k)
     else if(a>=0&&c>=0)F.push(a,k,c)
     else if(b>=0&&c>=0)F.push(b,k,c)
   }
   ;[cur,prev]=[prev,cur]
 }
 // Loose granular debris, deterministic independently of the surface resolution.
 for(let i=0;i<19000;i++){
   const isNorth=rand()<.5,p=paths[+isNorth].p,f=rand()*(p.length-1)
   const j=floor(f),a=p[j],b=p[j+1],w=(rand()>.5?1:-1)*(.33+.5*rand())
   const x=mix(a[0],b[0],f-j)+(isNorth?w:0),y=mix(a[1],b[1],f-j)+(isNorth?0:w)
   const v=field(x,y,bins.get(key(floor(x),floor(y))))
   if(!v||v.e>.04||v.dist<.38||v.z<ground(x,y)+.12)continue
   const r=.007+.037*rand()**3
   const chance=(.033+.31*bell((v.e+.064)/.126)+.21*v.mud)*smooth(.45+noise(x*2.9,y*2.9))
   if(rand()>chance||r<(D.master128?0:D.compact?.033:.018))continue
   clod(x,y,v.z-.12*r,r,rand()<.26+.54*v.mud)
 }
 // Wet grit on the asphalt. Sample the actual triangles, including ruts,
 // so these fragments stay grounded at the irregular end of the apron.
 const asphalt=[]
 for(const o of world.children)if(o.name==='paving'){
   const v=o.geometry.attributes.position.array
   for(let j=0;j<v.length;j+=9){
     const x=v[j],y=v[j+1],z=v[j+2]
     if(abs(x-mouth[0])>6||abs(y-mouth[1])>5)continue
     const a=v[j+3]-x,b=v[j+4]-y,c=v[j+6]-x,d=v[j+7]-y,det=a*d-b*c
     if(abs(det)<1e-6)continue
     asphalt.push((X,Y)=>{
       const u=(d*(X-x)-c*(Y-y))/det,w=(a*(Y-y)-b*(X-x))/det
       return u<0||w<0||u+w>1?-Infinity:z+u*(v[j+5]-z)+w*(v[j+8]-z)
     })
   }
 }
 for(let i=0;i<2200;i++){
   const t=rand()*2.45+.40,w=(rand()-.5)*(1.55+1.31*rand())
   const x=mouth[0]+t+.126*w,y=mouth[1]-.126*t+w
   const r=.005+.044*rand()**4
   if(r<(D.master128?0:D.compact?.027:.012))continue
   const v=field(x,y,bins.get(key(floor(x),floor(y))))
   const z=max(...asphalt.map(at=>at(x,y)))
   if(!v||!Number.isFinite(z)||v.z>z+.002)continue
   const weight=smooth((t-1.22+.6*noise(x*5,y*5))/.93)
   if(rand()>.54*weight)continue
   clod(x,y,z-r*.17,r,rand()<.94)
 }
 function add(name,p,c,f,material){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3))
   g.setAttribute('color',new T.Float32BufferAttribute(c,3))
   g.setIndex(f);g.computeVertexNormals()
   const o=new T.Mesh(g,material)
   o.castShadow=o.receiveShadow=true;o.name=name;world.add(o)
   return f.length/3
 }
 const snow=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 materials.lane129=snow
 return {step,surface:add('lane129',P,C,F,snow),clods:add('grit129',A,B,I,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))}
}

// R1.30. Local survey frame (ENU m). Keep the exact paving triangle order:
// R2.9 samples the same triangles that receive the road material.
export function street130(api){
 const {world,T,D,ground,unit,vec,block,quad,rod,lump,flush}=api
 const {min,max,abs,hypot,sin,cos,floor}=Math
 const smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t)}
 const main=world.getObjectByName('paving').geometry
 const v=main.attributes.position.array
 const uv=new Float32Array(v.length)
 const original=D.master128?v.slice():null
 const bridge=D.roads.find(f=>f.id===1260591570)
 const a=bridge.p[0],b=bridge.p.at(-1),[dx,dy]=unit(vec(a,b)),L=hypot(...vec(a,b))
 const za=ground(...a),zb=ground(...b)
 const P=(u,r,h)=>[a[0]+u*dx-r*dy,a[1]+u*dy+r*dx,za+(zb-za)*u/L+.124+h]
 const before=[],after=[],ranges=[]
 const sectors=new Set([1260591571,1260591570,26828143,26828145,1268046903])
 const edgeRows=[-.5,-.455,-.39,-.32,-.23,-.16,-.1,0,.1,.16,.23,.32,.39,.455,.5]
 let cursor=0
 for(const f of D.roads){
   if([26828141,236248800,236248804].includes(f.id))continue
   const sides=f.bridge?0:2,rows=f.width>3.5?14:4
   const n=f.p.length,first=cursor
   let length=0
   for(let j=1;j<n;j++){
     const p=f.p[j-1],q=f.p[j],len=hypot(...vec(p,q))
     // Tuck the side street and footpath under the through road at their
     // shared junction to avoid a bright exposed skirt over the approach.
     const spur=f.id===236408805
     if(spur&&j===1||f.id===27006189&&j===n-1){
       for(let r=0;r<rows+sides;r++)for(let k=0;k<6;k++){
         const end=k===1||k===2||k===3
         if(end!==spur)v[cursor+18*r+3*k+2]-=.074
       }
     }
     const enabled=spur||sectors.has(f.id)&&p[1]>-675&&p[1]<-445&&
       (f.id!==1268046903||p[1]>-475)
     if(enabled){
       const left=f.id===1260591571&&j===n-1,right=f.id===26828143&&j===1
       for(let r=0;r<rows+sides;r++)for(let k=0;k<6;k++){
         const i=cursor+18*r+3*k,end=k===1||k===2||k===3
         const origin=end?q:p,lat=hypot(v[i]-origin[0],v[i+1]-origin[1])
         if(lat>f.width/2+.065)throw Error('Road frame mismatch '+f.id+' '+j+' '+lat)
         const e=r<sides?(r===0?0:14):r-sides+Number(k>=2&&k<=4)
         const w=edgeRows[e],distance=length+(end?len:0)
         if((left&&end)||(right&&!end)||f.id===bridge.id&&((j===1&&!end)||(j===n-1&&end))){
           // One section at each abutment, shared by road and bridge.
           const t=left||f.id===bridge.id&&!end?0:L
           const z=.022*(1-2*abs(w))-(abs(w)>=.16&&abs(w)<=.23?.012:0)
           const bottom=r<sides&&k>=2&&k<=4
           const point=P(t,w*f.width,z-(bottom?.42:0))
           if(!bottom)before.push(abs(point[2]-v[i+2]))
           v.set(point,i)
           if(!bottom)after.push(abs(point[2]-v[i+2]))
         }
         if(r<sides)continue
         const side=w<0?-1:1
         uv[i]=w===0?0:lat*side
         uv[i+1]=distance
         uv[i+2]=1+max(0,f.width/2-lat)
       }
     }
     length+=len
     cursor+=18*(sides+rows)
   }
   if(sectors.has(f.id)||f.id===236408805)ranges.push({id:f.id,first:first/9,last:cursor/9})
 }
 if(cursor!==v.length)throw Error('Road triangle count '+cursor+' '+v.length)
 main.setAttribute('rut130',new T.BufferAttribute(uv,3))
 main.computeVertexNormals()
 main.attributes.position.needsUpdate=true
 if(original)main.userData.source130=original
 const details={ranges,deckLength:L,maxBefore:max(...before),maxAfter:max(...after),grilles:0,stones:0}
 let seed=301214
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[floor(rand()*a.length)]
 // Small cast-iron drainage inserts just inside the two existing curbs.
 // Their style and positions are interpretations, not a measured fitting.
 for(const side of [-1,1]){
   const F=(u,w,h)=>P(u,side*(1.55+w),h)
   for(const at of [.61,L-.61]){
     const B=(col,l,r,d,e,h,t)=>block('iron130',col,F,at+l,at+r,d,e,h,t)
     B(0x1d2121,-.372,.372,-.132,.132,.002,.011)
     for(const sign of [-1,1]){
       B(0x544e44,-.37,.37,sign*.124-.011,sign*.124+.011,.008,.024)
       B(0x5c554c,sign*.351-.019,sign*.351+.019,-.124,.124,.009,.025)
       for(const y of [-.091,.091]){
         rod('iron130',0x867b65,F(at+sign*.351,y,.024),F(at+sign*.351,y,.031),.009,6)
       }
     }
     for(let j=-10;j<=10;j++){
       const t=.032*j
       B(pick([0x535655,0x444749,0x454947,0x615849]),t-.007,t+.007,-.116,.116,.01,.024)
     }
     B(0x404341,-.339,.339,-.01,.01,.011,.022)
     for(let j=0;j<21;j++){
       const x=at+rand()*.65-.32,y=.118-rand()**3*.17
       const r=.004+.022*rand()**3
       lump('salt130',pick([0x756c57,0x9b978c,0xc0c4bd,0x494538]),F(x,y,.021),r,r*.71,r*.41,6)
     }
     details.grilles++
   }
   // Vertical seams and anchor plates on the outside of the concrete upstand.
   for(const u of [.15,L*.33,L*.67,L-.15]){
     block('iron130',0x59574e,P,u-.043,u+.043,side*1.864-.005,side*1.864+.005,-.113,.168)
     for(const h of [-.068,.114])rod('iron130',0x878273,P(u,side*1.866,h),P(u,side*1.881,h),.014,6)
   }
   for(let i=0;i<136;i++){
     const u=rand()*L,w=1.69-rand()**3*.29,r=.009+rand()**3*.061
     if((abs(u-.61)<.39||abs(u-L+.61)<.39)&&w<1.68)continue
     lump('salt130',pick([0x666763,0x777362,0xa7a69c,0xe0e5e3]),P(u,side*w,.008),r,r*.74,r*.49,6)
   }
 }
 // Rubble projecting from the mapped channel. Pick station samples, honour
 // the saved cross-road clearance, leave both crossing decks untouched.
 const reach=D.channels.find(c=>c.way===58631058),S=reach.stations
 const density=D.compact?2:D.master128?7:4
 for(let i=1;i<S.length-2;i++){
   const p=S[i],q=S[i+1]
   if(hypot(p[0]-45.62,p[1]+591.585)>11)continue
   const [u,w]=unit(vec(p.slice(0,2),q.slice(0,2)))
   for(const sign of [-1,1]){
     if(min(p[sign<0?2:3],q[sign<0?2:3])<.52)continue
     for(let j=0;j<7;j++){
       const t=(j+.2+.5*rand())/7
       const inset=rand(),r=(j===0?.146:.028)+.089*rand()
       const d=sign*(reach.width_m/2-.23*inset)
       const x=p[0]+(q[0]-p[0])*t-d*w,y=p[1]+(q[1]-p[1])*t+d*u
       const z=ground(x,y)+.073
       const tone=pick([0x46423a,0x53514c,0x393e3d,0x4c4945,0x665f53])
       const cap=rand(),stretch=.8+.42*rand()
       if(j>=density||abs((x-a[0])*dy-(y-a[1])*dx)<1.99)continue
       lump('rock130',tone,[x,y,z],r*stretch,r*.78,r*.78,8)
       if(cap>.58&&r>.08)lump('rime130',0xc7d2d7,[x,y,z+r*.61],r*.78,r*.6,r*.35,8)
       details.stones++
     }
   }
 }
 flush()
 return details
}

// R1.30. Yuki-gakoi studies, ENU m. Interpretations of F01 (winter
// panels) and F12 (woven mat and tied rails). Retain the old framed bays.
export function screens130(api){
 const {D,screens,roofs,rod,quad,tri,flush}=api
 const {sin,cos,PI,round,max,min}=Math
 const full=D.master128,compact=D.compact
 const report={classification:'interpretation',seed:1301214,panels:[],reeds:0,knots:0}
 const wood='timber130',reed='reed130',cord='cord130',metal='metal130',snow='snow130'
 const bark=[0x61503a,0x735637,0x906946,0x746048,0x897150]
 const straw=[0xc59865,0xa47c52,0xc3a372,0xb18a5c,0x8e704c,0xe0b989,0xbba071]
 const split=[0x574833,0x5d4931,0x674e38,0x605139]
 const ice=[0xd4e1ea,0xe1eaf2,0xe3eff7,0xdbe7f0]
 for(const {h,s,Q,u,bay} of screens){
   // The old west wall at Kuri was removed by strip126. Do not dress it.
   const temple=h.id===236248630&&s===1
   const lane=h.id===586010780&&s===-1
   const field=h.id===236408781&&s===-1
   if(!temple&&!lane&&!field)continue
   const {P}=roofs.find(o=>o.h.id===h.id)
   const normal=P(s,0,0).map((v,i)=>v-P(0,0,0)[i])
   // Local x along the bay, z above its foot and d outward from the panel.
   const F=(x,z,d)=>Q(u+x,z/1.68).map((v,i)=>v+d*normal[i])
   const width=bay-.18
   let seed=(h.id^report.seed^round(1000*u))>>>0
   const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
   const jig=n=>n*(rand()*2-1),choose=a=>a[Math.floor(rand()*a.length)]
   const bar=(kind,col,a,b,r,n=5,end=r)=>rod(kind,col,F(...a),F(...b),r,n,end)
   const face=(kind,col,a,b,c,d)=>s>0?quad(kind,col,a,b,c,d):quad(kind,col,d,c,b,a)
   const top=lane?1.567:field&&u>0?1.431:temple&&u<0?.739:1.101
   const phase=rand()*6.28,flax=lane?0x455448:field?0x394b45:0x57533b
   const support=choose(bark)
   report.panels.push({id:h.id,side:s,bay:u,width:bay,centre:F(bay/2,.84,0),wovenHeight:top})
   // A narrow opaque mat in front of the existing pale ribbed guard.
   // Split stalks darken at their wet toes, alternating across the stitch.
   const count=round(width/(full?.008:compact?.027:.014))
   face(reed,0x665238,F(.09,.01,.017),F(bay-.09,.01,.017),
       F(bay-.09,top-.026,.017),F(.09,top-.026,.017))
   for(let j=0;j<count;j++){
     const x=.09+(j+.5)*width/count
     const w=width/count*.49,r=w*(.53+.35*rand())
     const dx=jig(.015),c=choose(straw),c2=choose(split)
     const tip=top+jig(.026)+.011*sin(9*x+phase)
     const base=.006+jig(.014),splash=.078+.026*sin(14*x)+jig(.045)
     const offset=.024+jig(.004)+.0023*sin(47*x)
     let prev
     for(const z of [base,splash,tip]){
       const X=x+dx*z/top+.004*sin(3*x+z*2)
       const row=[F(X-w,z,offset),F(X,z,offset+r),F(X+w,z,offset)]
       if(prev){
         const colour=z===splash?c2:c
         if(compact)face(reed,colour,prev[0],prev[2],row[2],row[0])
         else for(let k=0;k<2;k++)face(reed,colour,prev[k],prev[k+1],row[k+1],row[k])
       }
       prev=row
     }
     if(!compact&&j%3===0)bar(reed,c,[x+dx,tip-.059,offset],[x+dx+jig(.008),tip+.018,offset+.006],.003,4,.0016)
   }
   report.reeds+=count
   // Fine transverse bindings with visible over-under loops.
   for(let z=.137;z<top-.041;z+=.214){
     const n=compact?17:full?74:36
     let prev
     for(let j=0;j<=n;j++){
       const x=.091+width*j/n,p=[x,z+.004*sin(12*x+phase),j%2?.037:.031]
       if(prev)bar(cord,0x745a3e,prev,p,.0028,4)
       prev=p
     }
   }
   // The upper part remains exposed on the short mats. Fine surface ribs
   // retain the cadence of the eight old metal dividers and F01 blue-grey.
   if(!compact){
     for(let j=0;j<8;j++){
       const n=full?10:5
       for(let k=1;k<n;k++){
         const x=bay*(j+k/n)/8
         const z=top+.045
         bar(metal,0xa3b1b2,[x,z,.001],[x,1.66,.001],.0018,4)
       }
     }
   }
   const posts=[.046,bay-.046]
   // Kuri already has posts at both edges from thatch.guard.
   if(!temple)for(const x of posts){
     bar(wood,support,[x,-.29,.061],[x,1.728,.061],.042,8,.032)
     for(const z of [.21,.78,1.3,1.654])bar(wood,0x4c3b28,[x,z,.061],[x,z+.013,.061],.043,8)
   }
   function knot(x,z,sign){
     // Cross-lashing over a projecting split bamboo rail with tucked ends.
     for(const direction of [-1,1])for(const offset of [-.008,.006]){
       const nodes=[[-.049,-.067,.06],[-.045,-.038,.12],[-.024,-.017,.144],
                    [.027,.019,.146],[.045,.04,.119],[.051,.065,.067]]
       let last
       for(const [a,b,d] of nodes){
         const p=[x+direction*a+offset,z+b,d+.004*direction]
         if(last)bar(cord,flax,last,p,.0064,compact?4:6)
         last=p
       }
     }
     const tip=[x+.025*sign,z-.034,.156]
     bar(cord,0x35463b,[x-.02*sign,z-.016,.151],tip,.0135,7)
     for(const a of [-1,1]){
       const p=[x+.034*sign,z-.073,.166+.008*a]
       bar(cord,flax,tip,p,.006,5)
       bar(cord,flax,p,[x+.026*sign+.014*a,z-.11,.166+.008*a],.005,5,.003)
     }
     report.knots++
   }
   function cap(l,r,z,depth,thick){
     const n=max(8,round((r-l)/(full?.017:compact?.082:.037)))
     let prev
     for(let j=0;j<=n;j++){
       const t=j/n,x=l+(r-l)*t
       const edge=min(1,.2+min(t,1-t)*10)
       const h=thick*edge*(.95+.19*sin(16*x+phase)+.102*cos(39*x)+jig(.11))
       const w=.041*edge*(1+.085*sin(23*x+phase)+jig(.07))
       const row=[[-.96,-.49],[-.96,.28],[-.64,.8],[-.23,1],[.29,.94],[.78,.74],[1,.23],[.97,-.51]]
          .map(([a,b])=>F(x,z+.022+h*b,depth+w*a))
       if(prev)for(let k=0;k<row.length-1;k++){
         face(snow,k===6?ice[0]:ice[2],prev[k],row[k],row[k+1],prev[k+1])
       }
       if(j===0||j===n){
         const center=F(x,z+.022,depth)
         for(let k=0;k<row.length-1;k++){
           const p=row[k],q=row[k+1]
           tri(snow,ice[1],center,...(j===0?[p,q]:[q,p]))
         }
       }
       prev=row
     }
   }
   for(const z of [.2856,1.092,1.68]){
     const d=.111
     bar(wood,z>1.5?support:0x8b784e,[-.032,z,d],[bay+.032,z,d],.033,compact?7:10,.029)
     // Pinched nodes on the split cane and visible hollow ends.
     for(let j=.24;j<bay-.11;j+=.382){
       bar(wood,0x615036,[j,z,d],[j+.012,z,d],.035,9)
       bar(wood,0xa89568,[j+.012,z,d],[j+.018,z,d],.034,9)
     }
     for(const sign of [-1,1]){
       const x=sign<0?-.032:bay+.032
       bar(wood,0xb99c69,[x,z,d],[x+.002*sign,z,d],.03,9)
       bar(wood,0x3f3326,[x+.002*sign,z,d],[x+.003*sign,z,d],.021,9)
       knot(sign<0?posts[0]:posts[1],z,sign)
     }
     if(z<.4||z>1.5)cap(.009,bay-.035,z,d,z<.4?.048:.026)
     else{
       cap(.04,bay*.37,z,d,.023)
       cap(bay*.59,bay*.94,z,d,.036)
     }
   }
 }
 flush()
 return report
}

// R1.31. Two shovelled passages in the R1.30 ENU frame. The compacted
// strip may meander inside a mapped corridor. No survey of winter depths.
export function yard131(api){
 const {D,T,world,ground,quad,tri,rod,lump,flush,unit,vec}=api
 const {sin,cos,hypot,floor,ceil,min,max,abs,exp}=Math
 const clamp=t=>max(0,min(1,t)),ease=t=>clamp(t)**2*(3-2*clamp(t))
 const step=(a,b,x)=>ease((x-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t
 const seed=1311412
 let state=seed
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 function lattice(x,y){
   let a=Math.imul(x,321317)+Math.imul(y,2134219)+seed|0
   a=Math.imul(a^(a>>>13),0x7feb352d)
   a=Math.imul(a^(a>>>16),0x846ca68b)
   return ((a^(a>>>15))>>>0)/4294967296
 }
 function noise(x,y){
   const i=floor(x),j=floor(y),u=ease(x-i),v=ease(y-j)
   return mix(mix(lattice(i,j),lattice(i+1,j),u),mix(lattice(i,j+1),lattice(i+1,j+1),u),v)
 }
 const full=D.master128,compact=D.compact
 const paving=world.getObjectByName('paving').geometry,v=paving.attributes.position.array
 if(full)paving.userData.before131=v.slice()
 const roads=new Map(D.roads.map(r=>[r.id,r]))
 const report={classification:'interpretation',seed,roads:[],gravel:0,walks:{}}
 const path=roads.get(27006189).p
 const fronts=new Set([987028618,987028619,987028623,987028621,987028620])
 // Recess just the obsolete road strips and their skirts. Keep the rest
 // of the village, dry flags, abutments and triangle identities untouched.
 let cursor=0
 for(const f of D.roads){
   if([26828141,236248800,236248804].includes(f.id))continue
   const stride=18*((f.width>3.5?14:4)+(f.bridge?0:2))
   const count=f.p.length-1,first=cursor
   for(let j=0;j<count;j++){
     const lane=f.id===27006189,exit=f.id===987028622
     if(fronts.has(f.id)||lane&&j>=count-9||exit&&j===0){
       for(let i=0;i<stride;i+=3){
         const end=[1,2,3].includes(i/3%6)
         if(lane&&j===count-9&&!end||exit&&end)continue
         v[cursor+i+2]-=.24
       }
     }
     cursor+=stride
   }
   if(fronts.has(f.id)||[27006189,987028622].includes(f.id))report.roads.push({id:f.id,first:first/9,last:cursor/9})
 }
 if(cursor!==v.length)throw Error('Yard paving order')
 paving.computeVertexNormals()
 paving.attributes.position.needsUpdate=true
 for(const gate of [true,false]){
   const origin=gate?roads.get(987028619).p[0]:path.at(-1)
   const [dx,dy]=unit(vec(origin,gate?roads.get(987028623).p.at(-1):path.at(-10)))
   const point=(s,r)=>[origin[0]+s*dx+r*dy,origin[1]+s*dy-r*dx]
   const key=gate?'kuri':'beck'
   const axis=s=>gate?-.23*step(4,8,s)+.072*sin(s*1.6):
       step(1.05,4.52,s)*(.969+.095*sin(.85*s))*step(17.37,12.5,s)
   const side=r=>7.59+.14*sin(.91*r)+.41*step(12,17.92,r)
   const half=gate?1.01:.731
   const limit=gate?7.46:12.25
   const width=gate?10.14:18.04
   const depth=gate?19.15:2.68
   function field(s,r){
     const [x,y]=point(s,r),g=ground(x,y)
     const sidePath=gate&&r>0
     const h0=noise(.77*x,.77*y),h1=noise(2.61*x,2.61*y)
     const fine=noise(x*9,y*9),crust=noise(x*33,y*33)
     const rough=.55*h0+.31*h1+.14*fine
     const rag=.245*(h0-.5)+.074*(h1-.5)+.031*(fine-.5)
     const a=abs(r-axis(s))-half
     const b=sidePath?abs(s-side(r))-.765:9
     // Rounded inside of the turn, continuous in both local directions.
     const q=max(0,.68-abs(a-b))
     const dist=min(a,b)-q*q/.68*.25+rag
     const arm=b<a,along=arm?r:s,across=arm?s-side(r):r-axis(s)
     const start=step(1.72,2.76,s)
     const end=gate?step(19.14,17.12,r):step(17.54,14.61,s)
     const wall=gate?step(9.76,8.41,s):step(-.31,.45,r)*step(2.65,2.12,r)
     const fall=gate?step(9.76,9.16,s)*step(19.14,18.42,r):step(18.04,17.71,s)
     const toe=step(-.41,.03,dist)
     const peak=step(-.067,.42+.14*(h1-.5),dist)*step(1.55,.47,dist)
     const nick=step(.51,.91,noise(x*1.14,y*1.14))
     const bank=start*end*wall
     const chipped=peak*(.313+.45*h0+.127*h1+.052*fine-.182*nick)
     const loose=toe*(.071+.034*fine+.015*crust)*step(1.73,.45,dist)
     const groove=abs(abs(across+.043*sin(1.37*along))-.168)
     const wheel=step(.234,.025,groove)*(.33+.67*noise(across*19,along*2.7))
     const compacted=.131+.063*rough+.018*(fine-.5)+.013*(crust-.5)-.026*wheel
     const apron=gate?step(6.83,7.99,s)*step(1.53,.81,abs(r+.13)):0
     const upper=gate?step(14.55,14.89,r)*step(17.26,16.9,r)*step(.97,.61,abs(across)):0
     const rise=gate?(step(15.32,15.37,r)+step(16.33,16.38,r)-(r-14.83))*.095*upper:0
     let top=g+compacted+bank*(chipped+loose)+rise
     top=mix(top,g+.153+.012*rough,apron)
     const inlet=.19*(h1-.5)+.093*(fine-.5)-.14*step(.6,1.1,abs(r))
     const merge=gate?step(.98,1.89,s+inlet):step(.83,1.78,s-.13*r+inlet)
     // Drop the buried perimeter through the underlying village snow.
     const fade=min(step(-2.51,-1.89,r),step(depth,depth-.48,r),step(width,width-.42,s),fall,merge,
         gate?max(step(3.13,2.63,r),step(4.72,5.29,s)):1)
     const bed=g-.083
     const lip=step(1.91,2.67,s)
     const smoothTop=mix(g+.137+.028*rough,top,lip)
     const z=mix(bed,smoothTop,fade)
     const white=step(-.015,.335,dist+.082*(fine-.5))*mix(.4,1,step(1.7,2.67,s+.17*h0))
     const grime=step(.16,.76,rough+.11*wheel-.16*toe)
     const striae=noise(across*22,along*1.78)
     const wet=clamp(.65*grime+.28*wheel+.17*striae+.19*(1-start)+.21*apron)
     const hue=mix(.17,.56,1-wet)*(.72+.42*crust+.16*fine)
     const dirt=step(-.32,.04,dist)*step(.34,.02,dist)
     const cap=.68+.168*h0+.063*fine-.19*dirt
     const color=[mix(hue*(.86+.25*dirt),cap*.91,white),mix(hue*(.947+.073*dirt),cap*.974,white),
                  mix(hue*(1.015-.066*dirt),cap*1.05,white)]
     return {p:[x,y,z],color,dist,bank,fade}
   }
   const n=ceil(limit/.04)
   const route=[]
   for(let i=0;i<=n;i++){
     const s=limit*i/n,{p}=field(s,axis(s))
     p[2]=max(p[2],ground(...p)+.14)
     route.push(p)
   }
   report.walks[key]={station:gate?D.marks[2]:416.236,path:route}
   if(!gate)alley132(api,report,field,axis,point,noise)
   else{
   const pitch=full?.035:compact?.108:.062
   const nx=ceil((width-.92)/pitch),ny=ceil((depth+2.52)/pitch)
   const pos=[],col=[],indices=[]
   for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
     const s=.92+(width-.92)*i/nx,r=-2.52+(depth+2.52)*j/ny
     if(gate&&r>3.31&&s<4.55)continue
     const f=field(s,r),m=pos.length/3
     pos.push(...f.p);col.push(...f.color)
     if(!j||!i||gate&&r>3.31&&s-(width-.92)/nx<4.55)continue
     const skip=gate&&r>3.31?ceil((4.55-.92)*nx/(width-.92)):0
     const prev=m-nx-1+skip
     indices.push(prev-1,m-1,m,prev-1,m,prev)
   }
   const geom=new T.BufferGeometry()
   geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   geom.setAttribute('color',new T.Float32BufferAttribute(col,3))
   geom.setIndex(indices);geom.computeVertexNormals()
   const o=new T.Mesh(geom.toNonIndexed(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
   geom.dispose()
   o.name=key+'131';o.castShadow=o.receiveShadow=true
   world.add(o)
   }
   if(gate){
     // An inferred landing between packed snow and the measured-in-model
     // base of the R1.26 steps. Independent worn arrises, open bed joints.
     const stones=[0x76736c,0x6a6862,0x71706b,0x67625c,0x70695e,0x74716b]
     const rows=[[-1.24,-.63,.105,.76],[-1.22,-.832,-.14,.42,.76],[-1.22,-.568,.194,.76]]
     for(const [j,edges] of rows.entries()){
       for(let i=1;i<edges.length;i++){
         const l=edges[i-1]+.006,h=edges[i]-.006
         const a=6.982+j*.39,b=a+.376,z=-2.306+j*.019+.007*rand()
         const ring=[[a,l+.028],[a+.023,l],[b-.019,l],[b,l+.035],
                     [b,h-.018],[b-.031,h],[a+.025,h],[a,h-.023]]
         const F=(s,r,t)=>[...point(s,r),t+.009*(s-a)-.004*r]
         const rim=ring.map(([s,r])=>F(s,r,z-.014))
         const crown=ring.map(([s,r])=>F(mix(s,(a+b)*.5,.063),mix(r,(l+h)*.5,.048),z-.003*rand()))
         const centre=F((a+b)*.5,(l+h)*.5,z+.002)
         const c=stones[(i*3+j*2)%stones.length]
         for(let k=0;k<8;k++){
           const p=(k+1)%8
           tri('flags131',c,centre,crown[p],crown[k])
           quad('flags131',0x635f57,crown[k],crown[p],rim[p],rim[k])
           const down=u=>[u[0],u[1],u[2]-.139]
           quad('flags131',0x4c4946,rim[k],rim[p],down(rim[p]),down(rim[k]))
         }
       }
     }
   }else{
     // One thin snow guide on the canal-side shoulder, as in F05.
     const at=h=>[...point(3.21+.014*h,1.55+.021*h),ground(...point(3.21,1.55))+h]
     for(let i=0;i<7;i++)rod('guide131',i%2?0xdad7c7:0x9e3026,at(.08+.216*i),at(.296+.216*i),.021,10)
     rod('guide131',0x594e40,at(.021),at(.819),.027,10)
     lump('guide131',0xd1dadf,at(1.592),.026,.028,.021,8)
   }
   // Embed centimetre-sized slush and mineral chips in the cut shoulders.
   for(let k=0;k<5200;k++){
     const arm=gate&&rand()<.66
     const along=arm?1+rand()*16.7:2.13+rand()*(gate?5.72:13.12)
     const off=(rand()<.5?-1:1)*((arm?.765:half)-.25*rand()**3+.24*rand())
     const {p,dist,bank,fade}=arm?field(side(along)+off,along):field(along,axis(along)+off)
     const t=rand(),u=rand(),size=.008+.041*t**4
     if(!gate&&along>12.55||k>=(full?1650:compact?270:720)||fade<.99||bank<.27||dist<-.32||dist>.18)continue
     const shade=u>.47?0xcbd6d8:u>.21?0xa9aea9:u>.084?0x8e8d81:0x6a645c
     p[2]-=size*.28
     lump('chips131',shade,p,size,size*(.71+.28*u),size*(.32+.41*t),full?7:5)
     report.gravel++
   }
 }
 flush()
 return report
}

// R1.31. Residual snow under the six R1.30 winter screens. ENU metres.
// F01: uneven remnants with a darker undercut and a clear threshold.
// F12: soft contact against inclined mats. Individual profiles are
// interpretations fitted to R1.30 powder and DEM, not measured depths.
export function toes131(api){
 const {D,screens,roofs,ground,quad,rod,flush}=api
 const {min,max,sin,cos,exp,round}=Math
 const report={classification:'interpretation',seed:1311214,panels:[],straw:0}
 // Heights above Q(v,0) along each panel. The first and last threshold
 // share 80 mm of their bay with the adjacent stone steps.
 const profile=[
   [236248630, 1,-7.653,[.22,.19,.09,.16,.28,.18,.13,.06],true],
   [236248630, 1, 1.913,[.39,.46,.54,.42,.38,.45,.51,.42]],
   [236248630, 1, 7.653,[.14,.28,.32,.45,.41,.42,.56,.47]],
   [236408781,-1,-6.720,[.08,.12,.17,.13,.22,.33,.23,.17]],
   [236408781,-1,  .960,[.12,.19,.26,.23,.14,.13,.21,.24]],
   [586010780,-1,-4.340,[.08,.16,.29,.26,.21,.28,.12,.07],true]
 ]
 const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
 const bell=t=>exp(-t*t)
 for(const {h,s,Q,u,bay} of screens){
   const row=profile.find(([id,side,v])=>id===h.id&&side===s&&Math.abs(u-v)<.001)
   if(!row)continue
   const [,,,heights,step]=row
   const {P}=roofs.find(o=>o.h.id===h.id)
   const N=P(s,0,0).map((v,i)=>v-P(0,0,0)[i])
   const origin=Q(u,0),A=Q(u+1,0).map((v,i)=>v-origin[i])
   const F=(x,d,z)=>[origin[0]+A[0]*x+N[0]*d,origin[1]+A[1]*x+N[1]*d,origin[2]+z]
   let state=(h.id^report.seed^round(1000*u))>>>0
   const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
   const phase=rand()*6.283,skew=rand()-.5
   const left=-.106,right=bay+(step?-.115:.112)
   // Sag and compacted pockets around the lower edge. Use continuous
   // functions so the same contact line survives the three tessellations.
   function section(x){
     const t=max(0,min(1,x/bay))*(heights.length-1)
     const k=min(heights.length-2,Math.floor(t))
     const top=heights[k]+ease(t-k)*(heights[k+1]-heights[k])
     const crest=top+.021*sin(14*x+phase)+.008*sin(41*x+phase)
     const lip=.477+.063*cos(x*8+phase)+.024*sin(x*17)+.029*cos(x*4)+.04*skew
     const settling=.031+.022*sin(10*x+phase)+.006*cos(43*x)
     const cut=.025-crest*.4/1.68+settling*.22
     const end=ease(min(x-left,right-x)/(step&&x>bay*.67?.213:.157))
     return {crest,lip,settling,cut,end}
   }
   function surface(x,d,{crest,lip,settling,cut,end}){
     const base=ground(...F(x,d,0))-origin[2]-.034
     const shoulder=.102+.044*cos(x*9+phase)
     const run=ease((d-shoulder)/(lip-shoulder))
     const back=ease((d+.195)/.085)
     const hollow=settling*bell((d-cut-.018)/.048)
     const fluting=.011*sin(20*d+12*x+phase)+.006*sin(45*d-31*x)
       +.0026*sin(83*x+13*d)*cos(81*d)+.0018*sin(133*d-95*x)
     const crust=crest-hollow+fluting-.024*bell((d-lip*.74)/.053)
     return base+(crust-base)*back*end*(1-run)
   }
   const nx=D.master128?126:D.compact?32:66
   const nd=D.master128?48:D.compact?14:26
   let prev,outer=0,peak=-Infinity
   for(let j=0;j<=nx;j++){
     const x=left+(right-left)*j/nx,sc=section(x)
     const points=[]
     for(let k=0;k<=nd;k++){
       const d=-.195+(sc.lip+.195)*k/nd
       const z=surface(x,d,sc)
       outer=max(outer,d)
       peak=max(peak,z)
       points.push(F(x,d,z))
       if(j&&k){
         const wet=d/sc.lip+.034*sin(17*x+phase)+.024*sin(27*x)
         const colour=wet>.88?0x9ea7a7:wet>.79?0xb7c7cf:wet>.67?0xcbdbe4:
           Math.abs(d-sc.cut-.012)<.032?0xcddde8:0xe4edf4
         const corners=[prev[k-1],prev[k],points[k],points[k-1]]
         quad('footSnow131',colour,...(s===1?corners:corners.reverse()))
       }
     }
     prev=points
   }
   // A few bent split ends emerge from each mat and sink back into the
   // crest. Start inside the reeds, not in mid-air above the trough.
   for(let i=0;i<7;i++){
     const x=.14+rand()*(right-.37),sc=section(x)
     const dx=(rand()-.5)*.084,reach=.048+.065*rand()
     const z=sc.crest+.055+rand()*.051
     const a=F(x,.018-z*.4/1.68,z)
     const b=F(x+.38*dx,sc.cut+.025,sc.crest+.026)
     const d=sc.cut+reach
     const c=F(x+dx,d,surface(x+dx,d,section(x+dx))-.022)
     const col=[0x8c704d,0x927c59,0x685439,0xb0905f][i%4]
     rod('straw131',col,a,b,.0028,4,.0024)
     rod('straw131',col,b,c,.0024,4,.0012)
     report.straw++
   }
   report.panels.push({id:h.id,side:s,bay:u,outer,peak,stepClearance:step?bay-right-.08:null})
 }
 flush()
 return report
}

// R1.32. Continue OSM 27006189 from the canal to 27006193.
// s follows the first leg of the path, r points right towards the second.
// Winter cuts, openings and the residual lip at the channel are inferred.
export function alley132(api,report,field,axis,point,noise){
 const {D,T,ground,world,lump,unit,vec}=api
 const {floor,ceil,hypot,sin,cos,min,max,abs,exp}=Math
 const clamp=t=>min(1,max(0,t)),mix=(a,b,t)=>a+(b-a)*t
 function step(a,b,t){t=clamp((t-a)/(b-a));return t*t*(3-2*t)}
 function smin(a,b,k){return min(a,b)-.25*k*max(0,1-abs(a-b)/k)**2}
 const seed=1321612,master=D.master128,low=D.compact
 let state=seed
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const info=report.extension={seed,classification:'interpretation',axis:27006189,exit:27006193,retired:0,clods:0}
 const floorMesh=world.getObjectByName('paving').geometry
 const v=floorMesh.attributes.position.array
 if(master)floorMesh.userData.before132=v.slice()
 const lane=report.roads.find(f=>f.id===info.axis)
 const points=D.roads.find(f=>f.id===info.axis).p.slice().reverse()
 const [a,b]=unit(vec(points[0],points[9]))
 const local=([x,y])=>{x-=points[0][0];y-=points[0][1];return [a*x+b*y,b*x-a*y]}
 const anchors=[9,19,27,35].map(i=>local(points[i]))
 info.anchors=anchors
 const offset=(i,t)=>{
   const [x,y]=anchors[i],[u,w]=anchors[i+1]
   return mix(x,u,(t-y)/(w-y))
 }
 const mid=r=>{
   const y=anchors[1][1],z=anchors[2][1]
   const x=mix(mix(offset(0,r),offset(1,r),step(y-1.6,y+1.6,r)),offset(2,r),step(z-2,z+2,r))
   return x+(.092*sin(.74*r)+.133*sin(.45*r+.3))*step(.6,4,r)*step(48,44,r)
 }
 // Only the last nine segments were recessed in R1.31. Retain all
 // hard/soft flags and tuck the original skirts down with their surfaces.
 const cut=points.length-1-9
 if(lane.last-lane.first!==12*(points.length-1))throw Error('Alley layout changed')
 for(let j=0;j<=cut;j++)for(let k=0;k<36;k++){
   if(j===cut&&[1,2,3].includes(k%6))continue
   v[lane.first*9+j*108+k*3+2]-=.24
   info.retired++
 }
 floorMesh.computeVertexNormals();floorMesh.attributes.position.needsUpdate=true
 const turn=anchors[0][0],end=anchors[3][1]
 const rightArm=s=>11.63+.106*(s-10.04)+.114*sin((s-10.04)*1.13)
 const leftArm=s=>16.46+.138*sin((s-22.43)*1.11)
 function surface(s,r){
   if(s<11.82&&r<3.12)return field(s,r)
   const [x,y]=point(s,r),g=ground(x,y)
   const u=s-mid(r)
   const broad=noise(x*.45,y*.45),rough=noise(x*1.67,y*1.67)
   const scar=noise(x*4.77,y*4.77),chip=noise(x*14,y*14),dust=noise(x*33,y*33)
   const scatter=.26*(broad-.5)+.172*(rough-.5)+.064*(scar-.5)+.037*(chip-.5)
   const width=.727+.077*sin(.66*r+1)+.09*(broad-.45)
   const lead=hypot(max(0,s-turn),r-axis(s))-.788
   let d=smin(lead,hypot(u,min(0,r)) - width,.89)
   const toBarn=hypot(max(0,s-17.7,9.98-s),r-rightArm(s))-.705
   const toRack=hypot(max(0,17.74-s,s-22.27),r-leftArm(s))-.615
   const landing=hypot(max(0,15.38-s,s-17.85),r-24.76+.15*(s-17))-.86
   const crossing=hypot(max(0,16.05-s,s-19.42),r-38.07-.25*(s-19))-.679
   const spur=min(toBarn,toRack,landing,crossing)
   d=smin(d,spur,.64)+scatter
   const along=lead<-.02||spur<-.02?s:r
   const w=lead<-.02?r-axis(s):toBarn<0?r-rightArm(s):toRack<0?r-leftArm(s):u
   const wear=step(.24,.03,abs(abs(w+.046*sin(along*1.14))-.16))
   const drag=noise(w*16,along*2.7)
   const pack=.138+.043*broad+.019*(scar-.5)+.022*(chip-.5)+.008*(dust-.5)-.023*wear*(.55+.45*drag)
   const lip=step(-.16,.045,d)*step(.72,.08,d)
   const shelf=step(-.016,.355+.145*(rough-.5),d)*step(1.76,.45,d)
   const fold=.54+.22*sin(.79*r+.38*s)+.18*cos(.32*r-1.44*s)
   const shoulder=.208+.465*broad+.133*rough+.073*scar+.134*fold
   const windrow=.73+.39*step(-.3,.5,u)*step(19,30,r)+.11*sin(.37*r)
   const keep=min(step(9.62,10.94,s),step(23.01,21.88,s),
     r<11.6?step(19.76+.088*r,18.75+.088*r,s):1,
     r>18?step(14.55+.044*(r-20),15.39+.044*(r-20),s):1)
   const exit=end-.143*(s-anchors[3][0])
   const stop=step(exit-1.65,exit-3.72,r)
   const mound=keep*stop*step(1.9,1.56,d)*(windrow*shelf*shoulder+(.052+.058*chip)*lip)
   const bed=g-.093
   const border=min(step(-2.51,-1.89,r),step(24,22.58,s),step(1.97,1.31,d),
      step(exit+.67,exit+.21,r+.092*(rough-.5)),max(step(3.55,2.52,r),step(11.57,13.07,s),step(2.42,1.32,toBarn)))
   // The cross street starts at the centreline. Carry a packed apron across its open half.
   let z=mix(bed,g+mix(.145,pack,stop)+mound,border)
   const grit=step(-.37,.081,d)*step(.38,.042,d)*(.6*rough+.4*chip)
   const white=step(-.04,.31,d+.11*(scar-.5))
   const polished=clamp(.24+.43*rough+.25*wear+.22*drag+.13*(1-stop)-.13*broad)
   const tone=mix(.53,.163,polished)*(.776+.28*chip+.176*dust)
   const cap=.676+.162*broad+.064*scar-.18*grit
   const color=[mix(tone*(.865+.16*grit),cap*.894,white),mix(tone*.955,cap*.969,white),mix(tone*(1.027-.18*grit),cap*1.036,white)]
   if(s<14.93&&r<=3.12){
      const t=step(11.82,14.93,s),base=field(s,r)
      z=mix(base.p[2],z,t)
      for(let i=0;i<3;i++)color[i]=mix(base.color[i],color[i],t)
   }
   return {p:[x,y,z],color,d,keep:keep*stop*border}
 }
 // Preserve the entrance camera and round off the ninety-degree turn. A
 // sampled quadratic has the same tangents as the two cleared legs.
 const route=report.walks.beck.path,rad=1.96
 const append=(s,r)=>{
   const p=surface(s,r).p
   if(r>end-2.6)p[2]=mix(p[2],ground(...p)+.14,step(end-2.62,end-1.98,r))
   route.push(p)
 }
 const sa=turn-rad,ra=axis(sa)
 for(let i=1;i<=88;i++){const s=mix(12.25,sa,i/88);append(s,axis(s))}
 for(let i=1;i<=80;i++){
   const t=i/80
   append((1-t)**2*sa+2*t*(1-t)*turn+t*t*mid(rad),ra*(1-t)**2+t*t*rad)
 }
 for(let i=1;i<=1180;i++){const r=mix(rad,end,i/1180);append(mid(r),r)}
 function pathTo(name,s0,s1,fn){
    const path=[]
    for(let i=0;i<=200;i++){
      const s=mix(s0,s1,i/200),r=fn(s)
      path.push(surface(s,r).p)
    }
    report.walks[name]={station:416.236,path}
 }
 pathTo('wood',mid(16.34),21.69,leftArm)
 pathTo('shed',mid(12.48),10.85,rightArm)
 // Regular grid in a single frame keeps vertices exactly shared at
 // junctions. Only triangulate the support mask and its buried perimeter.
 const pitch=master?.039:low?.115:.075
 const x0=.92,y0=-2.52,nx=ceil((24.4-x0)/pitch),ny=ceil((50.24-y0)/pitch)
 const pos=[],rgb=[],index=[]
 let prev
 for(let j=0;j<=ny;j++){
   const row=new Int32Array(nx+1).fill(-1),r=y0+j*pitch
   for(let i=0;i<=nx;i++){
     const s=x0+i*pitch
     if(r>3.32&&s<(r>8.5&&r<15.62?6.95:11.35)||r>20&&abs(s-mid(r))>6.04)continue
     const f=surface(s,r),m=pos.length/3
     row[i]=m
     pos.push(...f.p);rgb.push(...f.color)
     if(!i||!j||row[i-1]<0||prev[i-1]<0||prev[i]<0)continue
     index.push(prev[i-1],row[i-1],m,prev[i-1],m,prev[i])
   }
   prev=row
 }
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 mesh.setIndex(index);mesh.computeVertexNormals()
 const o=new T.Mesh(mesh.toNonIndexed(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 o.name='beck131';o.castShadow=o.receiveShadow=true;world.add(o);mesh.dispose()
 // Wet grit gathers asymmetrically at the bends and outside the wheel track.
 const tones=[0x868179,0xa69f94,0xabadac,0xbbbdbb,0xced0cc,0xd3dadb]
 for(let j=0;j<3900;j++){
   const r=.64+rand()*45.7,w=(rand()<.48?-1:1)*(.78+.36*(rand()-.5))
   const u=rand(),size=.007+.042*u**4,tint=tones[floor(rand()*tones.length)]
   if(j>=(master?3900:low?520:1370))continue
   const f=surface(mid(r)+w,r)
   if(f.d<-.325||f.d>.185||f.keep<.78)continue
   f.p[2]-=.25*size
   lump('grain132',tint,f.p,size,size*.69,size*.58,master?6:5);info.clods++
 }
 // The surveyed channel stops east of the turn. Dress the last dry edge
 // without extending the stream through the lane.
 const reach=D.channels.find(c=>c.way===58631058),S=reach.stations,t=S.at(-1),prevT=S.at(-2)
 const [m,n]=unit(vec(prevT.slice(0,2),t.slice(0,2)))
 const edge=(u,w,h)=>{const x=t[0]+m*u-n*w,y=t[1]+n*u+m*w;return [x,y,ground(x,y)+h]}
 for(let j=0;j<17;j++){
    const w=(j-8)*.182,y=.14+.083*cos(w*2.45)+.058*rand(),rad=.174+.117*rand()
    lump('riprap132',tones[j%3],edge(.028,w,y),rad*.87,rad,rad*.86,9)
    for(let k=0;k<6;k++){
       const z=.018+.091*rand(),q=.15+.11*rand()
       lump('riprap132',k%2?0x47443c:0x57534c,edge(-.113-.28*rand(),w+.135*(rand()-.5),z),q*.72,q*.63,q*.69,7)
    }
 }
 // A continuous overhang with an irregular shaded underside.
 let last
 const count=master?132:low?43:79
 for(let i=0;i<=count;i++){
   const w=-1.87+3.74*i/count
   const h=.29+.35*step(.42,1.57,abs(w))+.128*noise(w*3,45)+.043*sin(7*w)
   const nose=.16+.18*step(.54,1.52,abs(w))+.085*noise(w*4,89)
   const row=[[-nose,.216],[-nose-.04,h*.77],[-nose+.04,h*.95],[.104,h],[.33,h*.91],[.58,h*.54],[.84,-.09]].map(([u,z])=>edge(u,w,z+.028*noise(u*10,w*8)))
   if(last)for(let k=1;k<row.length;k++)api.quad('cap132',k===1?0x8f9ea8:k===2?0xcad4de:0xe0e9f1,last[k-1],last[k],row[k],row[k-1])
   last=row
 }
 return info
}

// R1.32. Interpretation in the blind east bay of an existing shell.
// ENU metres. The rack, winter stock and snow load are not survey data.
export function woodpile132(api){
 const {D,shells,ground,tri,quad,block,rod,flush}=api
 const {sin,cos,abs,min,max,hypot,floor,ceil,PI,exp}=Math
 const shell=shells.find(s=>s.h.id===1466664159)
 const {h,windows}=shell,[a,b]=h.p.slice(2)
 const L=hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L
 const bay=L/floor(L/2.1),origin=[a[0]+1.5*bay*dx,a[1]+1.5*bay*dy,shell.floor]
 if(windows['2/0/1']||bay<2.4)throw Error('Woodpile bay is no longer clear')
 // Local x runs along the wall towards the south, y out into the yard.
 const P=(x,y,z)=>[origin[0]-dx*x+dy*y,origin[1]-dy*x-dx*y,origin[2]+z]
 const soil=(x,y)=>ground(...P(x,y,0))-origin[2]
 const seed=1321214
 let state=seed
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const pick=palette=>palette[floor(rand()*palette.length)]
 const timber='pileWood132',bark='pileBark132',cut='pileEnd132'
 const metal='pileMetal132',snow='pileSnow132',stone='pileStone132'
 const beam=0x5b4435,shade=0x302721,iron=0x393837
 const boards=[0x674832,0x6a5240,0x5b4132,0x473326,0x795b43,0x564436]
 const box=(key,c,...q)=>block(key,c,P,...q)
 const nail=(x,y,z)=>rod(metal,0x766c5b,P(x,y-.009,z),P(x,y+.005,z),.008,6)
 const report={classification:'interpretation',seed,id:h.id,edge:2,bay:1,origin,
   front:P(0,.69,.78),footings:[],split:0,round:0,peak:0}

 // Two sleepers carried on stone pads, deck boards and splayed brackets.
 const pitch=y=>1.854-.264*y
 const roof=(x,y,z)=>P(x,y,pitch(y)+z)
 for(const sign of [-1,1]){
   const x=sign*1.081
   for(const y of [.169,.752]){
     const low=soil(x,y)-.19
     report.footings.push({base:P(x,y,low),ground:origin[2]+soil(x,y)})
     box(stone,pick([0x655f57,0x57524b,0x575759]),x-.109,x+.109,y-.091,y+.094,low,-.078)
     box(stone,0x7b7771,x-.095,x+.098,y-.082,y+.084,-.084,-.056)
     box(timber,pick(boards),x-.049,x+.049,y-.049,y+.049,-.056,pitch(y)-.065)
     box(metal,iron,x-.053,x+.053,y-.053,y+.053,-.061,.014)
     for(const z of [.143,1.396]){
       box(metal,iron,x-.052,x+.052,y-.052,y+.052,z,z+.034)
       nail(x,y+.052,z+.017)
     }
     // Narrow longitudinal checks on the exposed faces.
     for(let i=0;i<9;i++){
       const u=x-.044+rand()*.082,z=.15+rand()*.95
       tri(timber,pick([0x362b24,0x81634b,0x5b4231]),P(u,y+.0495,z),
           P(u+.002,y+.0495,z+.155+.28*rand()),P(u+.003,y+.0495,z+.05))
     }
   }
   for(const s of [-1,1]){
     const y=s===1?.753:.165
     const F=(u,v,z)=>P(x+u,y-s*(z-1.213)+v,z)
     block(timber,beam,F,-.034,.034,-.046,.046,1.213,1.529)
   }
   for(const z of [.35,.756,1.19])
     box(timber,pick(boards),x-.061,x-.031,.133,.796,z,z+.061)
 }
 for(const y of [.246,.665]){
   box(timber,shade,-1.11,1.11,y-.053,y+.053,-.056,.042)
   block(timber,beam,roof,-1.125,1.125,y-.053,y+.053,-.198,-.09)
 }
 const deck=.086
 for(let i=0;i<5;i++){
   const y=.171+i*.118
   box(timber,pick(boards),-1.03,1.03,y,y+.113,.04,deck)
 }
 // Split cross sections settle on a shared height profile at 2 mm pitch.
 // This is a placement algorithm, not a dynamic rigid-body simulation.
 // Shape RNG is independent of render detail to keep silhouettes identical.
 const half=1.006,step=.002,N=Math.round(2*half/step)
 const skyline=new Float64Array(N+1).fill(deck),stock=[]
 for(let iter=0;iter<240;iter++){
   const split=rand()<.84,span=split?1.32+rand()*1.68:2*PI
   const r=split?.084+rand()*.079:.035+rand()*.041
   const n=split?5:10,angle=rand()*2*PI,stretch=.83+.25*rand()
   const arc=[]
   for(let j=0;j<(split?n+1:n);j++){
     const t=angle+span*j/n,s=r*(.953+.085*rand())
     arc.push([cos(t)*s,sin(t)*s*stretch])
   }
   const outline=split?[[0,0],...arc]:arc
   const left=min(...outline.map(p=>p[0])),right=max(...outline.map(p=>p[0]))
   const width=ceil((right-left)/step),peak=max(...outline.map(p=>p[1]))
   const lower=[],upper=[]
   for(let j=0;j<=width;j++){
     const x=min(right-1e-8,left+max(1e-8,j*step))
     let lo=Infinity,hi=-Infinity
     for(let k=0;k<outline.length;k++){
       const [p,q]=outline[k],[s,t]=outline[(k+1)%outline.length]
       if((x>=p)===(x>=s))continue
       const v=q+(t-q)*(x-p)/(s-p)
       lo=min(lo,v);hi=max(hi,v)
     }
     lower.push(lo);upper.push(hi)
   }
   let best=Infinity,index=0,bottom=0
   const preferred=rand()*2-1
   for(let j=0;j<=N-width;j+=2){
     const x=(j+width*.5)*step-half
     let z=-Infinity
     for(let k=0;k<=width;k++)z=max(z,skyline[j+k]-lower[k])
     // One end has already been used. Keep a little headroom for drying.
     const level=z+peak+.18*x+.184*exp(-((x-.58)**2)/.09)+.056*abs(x-preferred)
     if(level<best&&z+peak<1.409){best=level;index=j;bottom=z}
   }
   if(best>1.28)break
   for(let k=0;k<=width;k++)skyline[index+k]=bottom+upper[k]
   stock.push({arc,split,x:index*step-left-half,z:bottom,r})
   report[split?'split':'round']++
 }
 // The grid selects the horizontal arrangement. Refine each drop against
 // exact polygon edges so a narrow corner cannot slip between samples.
 // The smallest vertical gap is attained at a vertex of either polygon.
 function clearance(points,edges,sign){
   let gap=-Infinity
   for(const [x,z] of points){
     for(let i=0;i<edges.length;i++){
       const [p,q]=edges[i],[u,v]=edges[(i+1)%edges.length]
       if(x<min(p,u)||x>max(p,u)||p===u)continue
       gap=max(gap,sign*(q+(v-q)*(x-p)/(u-p)-z))
     }
   }
   return gap
 }
 const settled=[]
 for(const log of stock){
   const section=log.split?[[0,0],...log.arc]:log.arc
   const shape=section.map(([x,z])=>[x+log.x,z])
   const l=min(...shape.map(p=>p[0])),r=max(...shape.map(p=>p[0]))
   let z=deck-min(...shape.map(p=>p[1]))
   for(const old of settled){
     if(l>old.r||r<old.l)continue
     z=max(z,clearance(shape,old.shape,1),clearance(old.shape,shape,-1))
   }
   log.z=z
   for(const p of shape){p[1]+=z;report.peak=max(report.peak,p[1])}
   settled.push({shape,l,r})
 }
 // The end grain is cut from each billet's actual unsplit parent, including
 // radial checks and the narrow transition from sapwood to outer bark.
 const tan=[0xbd8855,0xa5744b,0xc49863,0xac7747,0xbf945f,0x916343,0xd1a678]
 const dark=[0x3e3027,0x4a3628,0x5b4032,0x342b24,0x58473a]
 const tint=(c,s)=>[16,8,0].reduce((a,b)=>a+(min(255,Math.round((c>>b&255)*s))<<b),0)
 for(const {arc,split,x,z,r} of stock){
   const y=.624+.118*rand(),rear=.174+.055*rand(),skew=(rand()-.5)*.136
   const F=([u,v],s=1,d=0)=>P(x+u*s,y+skew*u*s+d,z+v*s)
   const B=([u,v])=>P(x+u,rear,z+v)
   const centre=[0,0],face=pick(tan),shell=pick(dark)
   const rings=D.master128?7:D.compact?2:4
   const heart=.47+.25*rand(),b=.884+rand()*.052
   const check=floor(rand()*(arc.length-1)),core=.085+rand()*.18
   const splitHue=pick(tan),cracked=rand()<.64
   for(let i=0;i<arc.length-(split?1:0);i++){
     const p=arc[i],q=arc[(i+1)%arc.length]
     quad(bark,tint(shell,1+.18*sin(38*x+i*5)),B(p),F(p),F(q),B(q))
     tri(bark,shade,B(centre),B(p),B(q))
     quad(bark,shell,F(p,b),F(q,b),F(q),F(p))
     let last=0
     for(let j=1;j<=rings;j++){
       const t=b*j/rings
       const col=tint(face,(t<heart?.91:1.101)*(1+.031*sin(19*x+i*2+j*4)))
       if(last)quad(cut,col,F(p,last),F(q,last),F(q,t),F(p,t))
       else tri(cut,col,F(centre),F(q,t),F(p,t))
       if(j<rings&&!D.compact){
         const s=t-.00146/r
         quad(cut,tint(face,.79),F(p,s,.0003),F(q,s,.0003),F(q,t,.0003),F(p,t,.0003))
       }
       last=t
     }
     if(i===check&&cracked){
       const mid=p.map((v,k)=>(v+q[k])*.5)
       const off=p.map((v,k)=>mid[k]+(v-mid[k])*.145)
       tri(cut,shade,F(mid,core,.00078),F(mid,.862,.00078),F(off,.88,.00078))
       tri(cut,shade,F(mid,.42,.0008),F(q,.607,.0008),F(mid,.456,.0008))
     }
   }
   if(split)for(const [p,q] of [[centre,arc[0]],[arc.at(-1),centre]]){
     const S=(u,t)=>{
       const l=p.map((v,i)=>v+(q[i]-v)*u)
       const a=B(l),b=F(l)
       return a.map((v,i)=>v+t*(b[i]-v))
     }
     const n=D.compact?2:6
     for(let k=0;k<n;k++){
       const l=k/n,h=(k+1)/n
       quad(timber,tint(splitHue,.84+.086*sin(k*9+x)),S(l,0),S(l,1),S(h,1),S(h,0))
     }
   }
 }

 // Boards under a folded metal cap. Its overhang is deeper than the logs.
 for(const x of [-1.08,-.542,0,.542,1.08])
   block(timber,pick(boards),roof,x-.04,x+.04,.063,.982,-.101,-.024)
 for(let i=0;i<12;i++)
   block(timber,pick(boards),roof,-1.2+i*.2,-1.001+i*.2,.069,.958,-.033,0)
 block(timber,beam,roof,-1.194,1.194,.94,.978,-.106,-.009)
 block(metal,0x4c4946,roof,-1.202,1.202,.059,.997,-.01,.012)
 block(metal,iron,roof,-1.202,1.202,.983,.998,-.048,.008)
 for(let k=-2;k<=2;k++)nail(k*.54,.978,pitch(.978)-.072)
 // Rounded, asymmetric shoulder and a soft overhanging lip, closed underneath.
 const nx=D.master128?92:D.compact?26:56,ny=D.master128?28:D.compact?8:18
 const grid=[]
 for(let i=0;i<=nx;i++){
   const x=(i/nx-.5)*2.431,row=[]
   for(let j=0;j<=ny;j++){
     const y=.064+j/ny*(.955+.012*sin(7*x)+.009*cos(16*x))
     const roll=min(1,(1.216-abs(x))/.159,(1-j/ny)/.156)
     const load=.174+.027*sin(x*3+y*2)+.014*cos(9*x+5*y)+.006*sin(x*29+y*17)
     const z=.032+load*Math.sqrt(roll*(2-roll))+.004*cos(38*x-22*y)
     row.push(roof(x,y,z))
     if(i&&j)quad(snow,0xe3ecf4,grid[i-1][j-1],row[j-1],row[j],grid[i-1][j])
   }
   grid.push(row)
 }
 const rim=[...grid.map(r=>r[0]),...grid[nx].slice(1),...grid.slice(0,nx).reverse().map(r=>r[ny]),...grid[0].slice(1,ny).reverse()]
 const base=([x,y])=>[x,y,origin[2]+pitch((x-origin[0])*dy-(y-origin[1])*dx)+.005]
 for(let i=0;i<rim.length;i++){
   const p=rim[i],q=rim[(i+1)%rim.length]
   quad(snow,0xc7d5e0,base(p),base(q),q,p)
   tri(snow,0xa7b7c5,roof(0,.5,.005),base(q),base(p))
 }
 flush()
 return report
}

// R1.32. Two existing small footprints. Their use, carpentry, stairs,
// tools and snow are interpretations. ENU metres, colours in sRGB.
export function byre132(api){
 const {shells,ground,block,rod,lump,quad,flush,D}=api
 const {sin,cos,hypot,PI,min,max,ceil}=Math
 const W='byreWood132',M='byreMetal132',R='byreRope132',S='byreSnow132',K='byreStone132'
 const report={classification:'interpretation',seed:1321412,faces:[],treads:[],laths:0}
 let state=report.seed
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const choose=a=>a[Math.floor(random()*a.length)]
 const timber=[0x674737,0x765540,0x86664d,0x715242,0x7d604e,0x5c4337]
 const oak=[0x9d7951,0x936a43,0x84644a,0x997655,0x886147]
 const rocks=[0x665f58,0x706a60,0x89857e,0x6a6864,0x8e8477]
 const dark=0x392c27,iron=0x37383b,patina=0x68514a,ice=0xdce9f0
 const full=D.master128,low=D.compact
 for(const [id,index] of [[976320759,3],[976320758,0],[976320758,3]]){
   const {h,winding,floor}=shells.find(o=>o.h.id===id)
   const a=h.p[index],b=h.p[(index+1)%h.p.length]
   const len=hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/len,dy=(b[1]-a[1])/len
   const F=(x,d,z)=>[a[0]+dx*x+winding*dy*d,a[1]+dy*x-winding*dx*d,floor+z]
   const base=(x,d)=>ground(...F(x,d,0))-floor
   const box=(key,c,l,r,d,e,u,v)=>block(key,c,F,l,r,d,e,u,v)
   const bar=(key,c,p,q,r,n=6,s=r)=>rod(key,c,F(...p),F(...q),r,low?min(5,n):n,s)
   const flake=(x,d,z,w,t,h)=>lump(S,ice,F(x,d,z),w,t,h,low?6:9)
   const post=(x,depth,bottom,height,w,c)=>box(W,c,x-w,x+w,.035,depth,bottom,height)
   const pin=(x,d,z,r=.012)=>bar(M,iron,[x,d-.012,z],[x,d+.005,z],r,7)
   function loop(key,c,x,d,z,rx,rz,r,angle=0){
     const n=low?14:full?40:24
     let prev
     for(let j=0;j<=n;j++){
       const a=j*2*PI/n
       const p=[x+rx*cos(a)+angle*sin(a),d+.007*cos(a*2),z+rz*sin(a)]
       if(j)bar(key,c,prev,p,r,5)
       prev=p
     }
   }
   // Narrow interruptions and split grain on the outward face of boards.
   function plank(l,r,d,u,v,c){
     box(W,c,l,r,d-.038,d,u,v)
     report.laths++
     for(let j=0;j<(low?1:full?9:4);j++){
       const x=l+.011+(r-l-.022)*random(),z=u+(v-u)*.73*random()
       const dz=(v-u)*(.055+random()*.21),w=.001+.0026*random()
       const q=d+.001
       quad(W,j%4?0x513b30:0xa48261,F(x-w,q,z),F(x+.002-w,q,z+dz),
            F(x+.002+w*.37,q,z+dz),F(x+w,q,z+.004))
     }
   }
   report.faces.push({id,index,origin:F(0,0,0),length:len})
   if(id===976320758){
     if(index===3){
       // Only the open southwest end. Leave the slot beside 586010777 clear.
       const poles=[]
       for(let j=0;j<10;j++){
         const x=.38+.064*j,d=.51+.093*random()
         const start=[x,d,base(x,d)-.025],end=[.65+.039*j,.112,1.81+.47*random()]
         const at=t=>start.map((n,i)=>n+t*(end[i]-n))
         bar(W,choose(oak),start,end,.029,7,.021)
         for(let t=.18;t<.92;t+=.166)bar(W,0x594731,at(t),at(t+.009),.031,7)
         bar(W,0x3d3423,end,[end[0],end[1],end[2]+.002],.016,6)
         poles.push(at(.61))
       }
       for(let j=0;j<3;j++){
         let prev
         for(let k=0;k<=24;k++){
           const t=2*PI*k/24
           const p=[poles[5][0]+.247*cos(t),.27+.071*sin(t),1.094+.014*j+.009*cos(t)]
           if(k)bar(R,0x84714a,prev,p,.009,5)
           prev=p
         }
       }
       continue
     }
     // Gable side, worked around the old reed screens and the little hood.
     for(const x of [.16,len/2,len-.16]){
       post(x,.213,base(x,.16)-.03,2.38,.074,0x554035)
       for(const z of [.32,2.15])box(M,patina,x-.082,x+.082,.189,.224,z,z+.034)
     }
     for(let j=0;j<19;j++){
       const x=.18+j*(len-.36)/18
       const z=2.19+.26*(1-Math.abs(2*x/len-1))
       bar(W,0x705038,[x,.14,z-.22],[x,.69,z+.182],.041,5)
       box(W,dark,x-.034,x+.034,.076,.77,z+.141,z+.214)
     }
     // A shallow woven winnowing tray hanging between the guards.
     const cx=len/2,z=1.27,r=.403
     bar(M,iron,[cx,.105,1.868],[cx,.43,1.868],.018)
     for(const side of [-1,1])bar(R,0x8b714d,[cx,.381,1.89],[cx+side*.19,.39,1.62],.008)
     const n=low?15:full?47:29
     for(let k=1-n;k<n;k++){
       const y=k*r/n,u=Math.sqrt(r*r-y*y)
       for(const dir of [0,1]){
         const at=(t,b)=>[cx+(dir?y:t),.352+.037*(t*t+y*y)/(r*r)+b,z+(dir?t:y)]
         const count=low?2:ceil(u/.038)*2
         let p=at(-u,0)
         for(let j=1;j<=count;j++){
           const q=at(-u+2*u*j/count,(j+k+dir)%2===0?.004:-.004)
           bar(R,dir?0x9c7854:0xba9664,p,q,.0039,4)
           p=q
         }
       }
     }
     for(const d of [.39,.42])loop(W,0x765335,cx,d,z,r,r,.021)
     continue
   }

   // West elevation. The existing blind bay takes two sliding plank leaves.
   // Run the stone footing down to the actual falling terrain at every course.
   for(let j=0;j<5;j++){
     let x=-.03
     const z=.072-j*.245
     while(x<len+.02){
       const r=min(len+.05,x+.34+.36*random())
       const d=.168+.047*random()
       if(z>base((x+r)/2,d)-.09)box(K,choose(rocks),x,r-.009,.018,d,z-.239,z)
       x=r
     }
   }
   const B=len/3
   for(let j=0;j<=3;j++)post(j*B,.203,.043,2.375,.076,0x51382b)
   box(W,dark,-.075,len+.075,.048,.215,2.19,2.335)
   for(let j=0;j<29;j++){
     const x=len*j/28
     box(W,choose(timber),x-.035,x+.035,.13,.69,2.347,2.429)
     if(j%4===0)bar(W,0x573f30,[x,.19,2.11],[x,.54,2.381],.041,5)
   }
   box(W,0x806454,-.065,len+.065,.64,.738,2.32,2.398)
   for(const j of [1,2]){
     const l=j*B,r=l+B
     for(let k=0;k<15;k++)plank(l+B*k/15+.004,l+B*(k+1)/15-.003,.106+random()*.012,.065,.66,choose(timber))
     for(const z of [.572,2.007])box(W,0x523c2f,l,r,.043,.181,z,z+.081)
     for(let k=0;k<=18;k++){
       const x=l+B*(.114+.772*k/18)
       post(x,.121,.647,2.012,k%3?.012:.022,k%3?0x6e513d:dark)
     }
     for(const z of [.83,1.442,1.883])box(W,dark,l+.224,r-.224,.119,.149,z,z+.028)
     for(const x of [l+.161,r-.161])plank(x-.092,x+.092,.142,.641,2.016,choose(timber))
   }
   box(W,dark,.061,B-.06,.011,.104,.01,2.19)
   for(let j=0;j<2;j++){
     const l=.086+j*(B/2-.078),r=l+B/2-.094
     for(let k=0;k<9;k++){
       const step=(r-l)/9
       plank(l+k*step+.003,l+(k+1)*step-.003,.152+.009*random(),.038,2.141,choose(oak))
     }
     for(const x of [l+.036,r-.036])post(x,.193,.026,2.145,.037,0x57392b)
     for(const z of [.087,.71,1.96]){
       box(W,0x624638,l,r,.158,.197,z,z+.092)
       for(const x of [l+.056,r-.056])pin(x,.197,z+.045)
     }
     const x=j?r-(r-l)+.127:r-.127
     box(M,iron,x-.038,x+.038,.154,.184,.868,1.13)
     for(const z of [.891,1.08])bar(M,patina,[x,.18,z],[x,.241,z],.014,8)
     bar(M,0x474141,[x,.241,.88],[x,.241,1.093],.017,8)
     for(const t of [l+.15,r-.15]){
       box(M,iron,t-.027,t+.027,.197,.224,1.997,2.222)
       bar(M,patina,[t,.203,2.21],[t,.256,2.21],.059,12)
       pin(t,.262,2.21,.021)
     }
   }
   box(M,iron,-.03,B+.91,.188,.239,2.136,2.172)
   // Six rises to the threshold. The lowest nosing lands at the mapped
   // spur end (38.12, -581.05, -3.15). Snow is confined to the margins.
   const high=.014,lowZ=-3.15-floor,rise=(high-lowZ)/6
   const x0=.54,x1=2.02
   for(let j=0;j<6;j++){
     const d=.39+j*.24,z=high-rise*j
     box(W,choose(timber),x0,x1,j?d-.242:.056,d,z-.063,z)
     box(W,dark,x0+.044,x1-.044,d-.083,d-.039,z-rise-.033,z-.06)
     for(const x of [x0+.113,x1-.113]){
       box(K,choose(rocks),x-.095,x+.095,d-.239,d-.091,min(z-.25,base(x,d)-.075),z-.063)
       bar(M,iron,[x,d-.084,z-.018],[x,d-.084,z+.002],.01,6)
     }
     for(let k=0;k<3;k++){
       const t=d-.039-k*.064
       box(W,0x544238,x0+.09,x1-.09,t-.003,t+.003,z,z+.0015)
     }
     // The rail shelters the left margin, the outer edge catches more snow.
     for(const side of [0,1]){
       const u=random(),s=side?-1:1,edge=side?x1:x0
       const width=(side?.082:.041)+.046*u+.011*j
       for(let k=0;k<6;k++){
         const t=k/5
         const w=width*(.69+.27*cos(3.1*t+u)+.14*sin(j+9*t))
         if(!side&&j===3&&k<4)continue
         flake(edge+s*(.021+.54*w),d-.211+t*.174,z+.002,w,.048+.016*u,
            (.021+.007*j+.023*side)*(.91+.15*cos(j+4*t)))
       }
       if(side)for(let k=0;k<8;k++){
         const r=.004+.012*(.5+.5*sin(k*43+j*17))
         flake(edge-.082-width*(.46+.47*cos(k*17))+r,d-.115+.096*sin(19*k+j),z+.001,r*1.6,r,r*.49)
       }
     }
     report.treads.push(F(1.28,d,z))
   }
   for(const j of [0,2,5]){
     const d=.329+j*.24,z=high-j*rise
     box(W,0x65412f,.489,.568,d-.047,d+.047,min(base(.53,d)-.031,z-.18),z+.839)
     pin(.531,d+.047,z+.712,.017)
   }
   for(const z of [.407,.833]){
     const rail=d=>[.529,d,high+z-(d-.329)*rise/.24]
     bar(W,0x815e40,rail(.241),rail(1.619),.047,9)
     if(z>.8){
       // A continuous windward lip with a hand-worn gap. Keep this noise
       // stream independent of the chosen tessellation.
       const noise=Array.from({length:15},()=>random())
       for(const [a,b] of [[.25,.586],[.923,1.614]]){
         let last
         const n=ceil((b-a)/(full?.009:low?.041:.019))
         for(let k=0;k<=n;k++){
           const d=a+(b-a)*k/n,p=rail(d),u=13*(d-.25)/1.365,i=Math.floor(u)
           const grit=noise[i]+(noise[i+1]-noise[i])*(u-i)
           const taper=.17+.83*Math.sqrt(min(1,(d-a)*13,(b-d)*12))
           const width=taper*(.032+.017*grit+.004*cos(d*39))
           const height=taper*(.022+.018*grit+.005*sin(d*30))
           const row=[]
           for(let m=0;m<=10;m++){
             const t=PI*m/10
             row.push(F(p[0]+width*cos(t)+.008*taper,d,p[2]+.033+height*sin(t)))
           }
           if(last)for(let m=1;m<row.length;m++)
             quad(S,m<3?0xc1cfda:ice,last[m-1],last[m],row[m],row[m-1])
           last=row
         }
       }
     }
   }
   // Iron hooks, hanging hemp coil, broom and a curved snow scoop.
   const hook=(x,z)=>{
     bar(M,iron,[x,.067,z],[x,.365,z],.017,8)
     bar(M,iron,[x,.365,z],[x,.383,z+.053],.017,8)
   }
   hook(2.49,1.862)
   for(let k=0;k<7;k++)loop(R,choose([0x987349,0xa18051,0xb29362]),2.49,.22+.021*k,
     1.49-.008*k,.186+.018*random(),.368+.008*k,.014,.036*sin(k))
   for(const x of [2.4,2.43,2.46])bar(R,0x684d34,[x,.17,1.875],[x,.376,1.816],.012)
   bar(R,0x997148,[2.42,.362,1.83],[2.43,.34,.841],.012)
   const broom=(t,x=0)=>[3.07+.22*t+x,.271+.389*t,1.818-1.42*t]
   bar(W,0x967144,broom(0),broom(1),.027,8,.032)
   for(let k=0;k<(low?24:full?133:69);k++){
     const x=3.23+.151*(random()*2-1),d=.78+.133*random()
     const end=[x,d,base(x,d)+.04+.04*random()]
     bar(R,choose([0x74512e,0x997346,0xaf8b50,0x8d693e]),broom(.949),end,.011,4,.006)
   }
   for(const t of [.971,1.015,1.087])bar(R,dark,broom(t),broom(t+.019),.04+(t-.96)*.26)
   const tool=t=>[3.78+.346*t,.268+.491*t,1.722-1.839*t]
   bar(W,0x9b7856,tool(0),tool(1),.027,9)
   for(const side of [-1,1]){
     const p=tool(-.088)
     p[0]+=side*.095
     bar(M,0x854437,tool(0),p,.015,6)
     bar(W,0x8d5734,p,tool(-.088),.021,8)
   }
   const scoop=(j,t)=>{
     const p=tool(.808+.208*t)
     return [p[0]+.234*j,p[1]+.117*j*j+.012,p[2]]
   }
   for(let k=0;k<16;k++){
     const x=k/8-1,y=x+.125
     quad(M,0x994838,scoop(x,0),scoop(y,0),scoop(y,1),scoop(x,1))
     if(k%4===0)rod(M,0x723e31,scoop(x,0),scoop(x,1),.009,5)
     rod(M,0x838388,scoop(x,1),scoop(y,1),.012,5)
   }
   hook(3.069,1.745)
   hook(3.78,1.692)
   // Tapered pole ladder. Both feet separately follow the sloping DEM.
   const rail=(s,t)=>{
     const x=5.81+s*(.343-.079*t)+.21*t,d=1.035-.84*t
     return [x,d,base(5.81+s*.343,1.035)*(1-t)+2.23*t]
   }
   for(const s of [-1,1]){
     bar(W,0x896544,rail(s,0),rail(s,1),.052,8,.039)
     const p=rail(s,0)
     flake(p[0],p[1],p[2]+.02,.16,.177,.149)
   }
   for(let i=1;i<=8;i++){
     const t=i*.113
     bar(W,choose(oak),rail(-1.16,t),rail(1.16,t),.036,8)
     for(const s of [-1,1])for(const offset of [-.012,.011])
       bar(R,0x54412e,rail(s,t+offset-.007),rail(s,t+offset+.007),.056-.012*t,7)
     if(i<5)for(let k=0;k<4;k++){
       const p=rail(-.743+k*.185,t)
       flake(p[0],p[1],p[2]+.035,.051,.035,.019)
     }
   }
 }
 flush()
 return report
}

// R1.33 • ENU, metres. Winter clearing on OSM 27006193 is an interpretation.
// The walk turns west towards 1268046903. Positive t is the house side.
export function street133(api,lanes){
 const {D,T,world,unit,vec,ground,lump,flush}=api
 const {floor,ceil,hypot,sin,cos,min,max,abs,exp}=Math
 const clamp=t=>max(0,min(1,t)),ease=t=>clamp(t)**2*(3-2*clamp(t))
 const step=(a,b,x)=>ease((x-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t
 const seed=1331412
 let state=seed
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 function lattice(x,y){
   let a=Math.imul(x,321317)+Math.imul(y,2134219)+seed|0
   a=Math.imul(a^(a>>>13),0x7feb352d)
   a=Math.imul(a^(a>>>16),0x846ca68b)
   return ((a^(a>>>15))>>>0)/4294967296
 }
 function noise(x,y){
   const i=floor(x),j=floor(y),u=ease(x-i),v=ease(y-j)
   return mix(mix(lattice(i,j),lattice(i+1,j),u),mix(lattice(i,j+1),lattice(i+1,j+1),u),v)
 }
 const full=D.master128,low=D.compact
 const pavement=world.getObjectByName('paving').geometry,v=pavement.attributes.position.array
 if(full)pavement.userData.before133=v.slice()
 const id=27006193,road=D.roads.find(f=>f.id===id),origin=road.p[0]
 const [a,b]=unit(vec(origin,road.p.at(-1)))
 const L=hypot(...vec(origin,road.p.at(-1)))
 const point=(s,t)=>[origin[0]+a*s+b*t,origin[1]+b*s-a*t]
 const station=([x,y])=>[(x-origin[0])*a+(y-origin[1])*b,(x-origin[0])*b-(y-origin[1])*a]
 const info={id,classification:'interpretation',seed,length:L,retired:0,clods:0}
 // Recess exactly this strip, including its two skirts.
 let index=0
 for(const f of D.roads){
   if([26828141,236248800,236248804].includes(f.id))continue
   const count=18*((f.width>3.5?14:4)+(f.bridge?0:2))*(f.p.length-1)
   if(f.id===id){
     for(let i=index;i<index+count;i+=3){v[i+2]-=.26;info.retired++}
   }
   index+=count
 }
 if(index!==v.length||info.retired!==2880)throw Error('Cross street layout changed')
 pavement.computeVertexNormals();pavement.attributes.position.needsUpdate=true
 const south=station([26.97279,-535.064987]),west=station([-1.976,-527.435])
 const driver=s=>.132*sin(s*.42)+.107*sin(s*.19-.13)
 function sample(s,t){
   const [x,y]=point(s,t),g=ground(x,y)
   const mass=noise(s*.38,t*.61),layer=noise(s*1.72,t*2.7),peel=noise(s*4.55,t*6.4)
   const chips=noise(s*11.31,t*17.73),dust=noise(s*37,t*36)
   const rough=.48*mass+.25*layer+.18*peel+.09*chips
   const side=t>0?1:-1
   const jog=.1*sin(.52*s)+.068*cos(s*.31)
   const scatter=.31*(mass-.5)+.165*(layer-.5)+.087*(peel-.5)+.032*(chips-.5)
   // A plough can push spoil out onto the field at the two wider pockets.
   const pull=step(.16,1.42,-t)*(.61*step(3.43,.97,abs(s-27.27))+.39*step(2.94,.76,abs(s-8.51)))
   const blade=abs(t-jog)-1.706+scatter+.055*sin(.265*s+side)-pull
   // Rounded side openings. The shed has a wider turning area than the door.
   const door=abs(s-south[0]-.028*(t-2.7))-.985
   const yard=min(abs(s-west[0])-1.675,abs(s-51.2)-1.96)
   const gap=min(door,yard,abs(s-.181*t)-.781)
   const arm=max(gap+scatter*.56,1.02-t)
   const join=max(abs(s-.021*t)-.79,t+1.02)
   const cobble=min(arm,join)
   const edge=min(blade,cobble)-.148*max(0,1-abs(blade-cobble)/.59)**2
   const erosion=step(-.28,.074,edge)
   const tire=abs(abs(t-driver(s))-.776)
   const stria=noise(.63*s,23.72*t),scrub=noise(1.47*s,44.3*t)
   const rut=step(.24,.067,tire+.109*(stria-.5))
   const centre=step(.61,.08,abs(t-driver(s)))
   const crust=step(-.43,.107,blade+.211*(peel-.5))
   const residue=clamp(.065+.46*centre+.72*crust+.49*(rough-.5)+.298*(stria-.5)-.45*rut)
   const wet=.142-.014*rut+.01*residue+.015*(layer-.5)+.008*(peel-.5)+.006*(chips-.5)+.005*(scrub-.5)
   const pack=mix(wet,.156+.012*(dust-.5)+.014*(layer-.5),step(-.34,.08,blade))
   // Stop the near bank short of the foundations. Feather all margins
   // below the existing ground, also at both cross streets.
   const byDoor=step(13,14.4,s)*step(30,28.8,s)
   const byStore=step(42.4,44.2,s)*step(55.39,53.8,s)
   const boundary=mix(mix(4.41,4.27,byDoor),2.42+.68*step(.14,-.27,abs(s-west[0])-1.675),byStore)
   const mask=min(step(-1.51,-.81,s),step(L-1.68,L-2.66,s),
     step(boundary,boundary-.38,t),step(-4.46,-3.72,t),max(step(-2.51,-1.7,t),step(.85,1.66,s)),
     max(step(2.93,2.38,t),step(1.13,2.1,s)))
   const rise=step(-.05,.37+.22*(layer-.5),edge)
   const plough=step(-.157,.056,edge)*step(.73,.09,edge)
   const fold=.54+.29*sin(.97*s+1.3*t)+.145*cos(1.43*s-.92*t)
   const height=(.244+.414*mass+.221*layer+.076*peel+.153*fold)*(side<0?1.09:.86)
   const settle=step(1.993,.403,edge)*step(55.63,52.92,s)*step(-.49,2.12,s)
   const leeward=step(.46,1.64,-t)
   const shelf=mix(1,(.93+.26*sin(.328*s)+.14*cos(.723*s))*(1-1.11*pull),leeward)
   const crest=step(.29,.64,edge)*step(1.71,.62,edge)*step(3.4,.45,abs(s-30.8))
   const mound=settle*(height*rise*shelf+(.061+.084*chips)*plough+.34*crest*leeward)
   const flatten=step(2.89,.34,s)
   const h=mix(pack,.153,flatten)+mound
   const Z=g+mix(-.085,h,mask)
   const dirty=step(-.37,.012,edge)*step(.6,.094,edge)
   const snow=.641+.274*rough-.081*(1-peel)-dirty*(.128+.154*chips)
   const loose=clamp(.71*residue+.29*dust+.22*(peel-.5))
   const base=mix(.035,.372,loose**1.44)*(.896+.174*chips+.14*stria)*(1-.323*rut)
   const bright=step(-.037,.32,edge+.17*(chips-.5))
   const rgb=[mix(base*(.87+.18*crust),snow*.912,bright),mix(base*.987,snow*.978,bright),mix(base*(1.07-.199*crust),snow*1.043,bright)]
   return {p:[x,y,Z],rgb,edge,mask,hard:blade<-.208&&residue<.56}
 }
 // Corner between the long lane and the new road has no discontinuous yaw.
 const route=lanes.walks.beck.path
 if(route.length!==1656)throw Error('Alley layout changed')
 route.splice(-43)
 const [u,w]=station(route.at(-1))
 const add=(s,t)=>route.push(sample(s,t).p)
 for(let j=1;j<=75;j++){
   const k=j/75
   add(u*(1-k)**2+1.86*k*k,w*(1-k)**2)
 }
 const offset=s=>(.136*sin(s*.249)+.097*cos(s*.511)) *step(2,6,s)*step(56,51,s)
 const stop=L-3.04
 for(let j=1;j<=1350;j++){
   const s=mix(1.86,stop,j/1350)
   add(s,offset(s))
 }
 for(const [name,[s,t]] of [['porch133',south],['store133',west]]){
   const path=[]
   for(let i=0;i<=104;i++)path.push(sample(s,mix(offset(s),t,i/104)).p)
   lanes.walks[name]={station:lanes.walks.beck.station,path}
 }
 const pitch=full?.036:low?.118:.074
 const nx=ceil((L+.2)/pitch),ny=ceil(9.03/pitch)
 // One welded surface across both wheel channels, packed central snow
 // and the dirty banks. Triangle flags feed the existing R2.9 lookup.
 const pos=[],rgb=[],idx=[],hard=[],dry=[]
 for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
   const f=sample(-1.61+i*pitch,-4.52+j*pitch),k=pos.length/3
   pos.push(...f.p);rgb.push(...f.rgb);dry.push(+f.hard)
   if(i&&j){
     const n=k-ny-1
     idx.push(n-1,n,k,k,k-1,n-1)
     hard.push(+(dry[n-1]+dry[n]+dry[k]>1),+(dry[k]+dry[k-1]+dry[n-1]>1))
   }
 }
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 mesh.setIndex(idx);mesh.computeVertexNormals()
 const o=new T.Mesh(mesh.toNonIndexed(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 o.name='cross133';o.castShadow=o.receiveShadow=true
 o.geometry.userData.hard29=Uint8Array.from(hard)
 world.add(o);mesh.dispose()
 const tones=[0x8a847a,0x93928a,0x757570,0x56514a,0xb7b9b5,0xd4dce0,0xdbdeda]
 for(let j=0;j<3900;j++){
   const s=rand()*54.46+.47,t=(rand()<.49?-1:1)*(1.36+.56*rand())+.09*sin(s*.49)
   const r=.007+.056*rand()**3,tone=tones[floor(rand()*tones.length)]
   if(j>=(full?3900:low?400:1260))continue
   const f=sample(s,t)
   if(f.edge<-.391||f.edge>.17||f.mask<.99)continue
   f.p[2]-=.234*r
   lump('grit133',tone,f.p,r*1.21,r*.56,r*.48,full?6:5);info.clods++
 }
 // Snow guides follow F05 in colour. Their individual sites are inferred.
 info.guides=[]
 for(const [s,t,tilt,H] of [[11.28,-2.015,-.029,1.54],[30.91,-2.102,.018,1.69]]){
   const z=ground(...point(s,t))
   const at=h=>[...point(s+tilt*h,t-.021*h),z+h]
   info.guides.push(at(H))
   api.rod('guideMetal133',0x534c42,at(.006),at(H-.945),.031,9)
   for(let i=0;i<5;i++)api.rod('guideMetal133',i%2?0xdedacc:0x9c3427,at(H-.19*(5-i)),at(H-.19*(4-i)),.021,10)
   lump('guideSnow133',0xd6e0e5,at(H+.009),.033,.031,.023,8)
 }
 flush()
 return info
}

// R1.33. West courts along 27006189. The two buildings, eaves, original
// steps and R1.32 clearings are retained. Garden and produce are synthetic
// interpretations, not a record of the occupants or their livelihoods.
export function courts133(api){
 const {ground,shells,roofs,D,rod,block,lump,quad,tri,flush}=api
 const {PI,sin,cos,hypot,min,max,ceil}=Math
 const W='courtsWood133',S='courtsSnow133',K='courtsStone133',R='courtsRope133',M='courtsMetal133'
 const report={classification:'interpretation',seed:1331412,produceSeed:1353904909,faces:[],fruits:0,vats:0,stays:0}
 let state=report.seed
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const choose=a=>a[Math.floor(rand()*a.length)]
 const full=D.master128,low=D.compact
 const cedar=[0x865f3a,0x936843,0x805939,0x9b7757,0x725336,0x765431]
 const rock=[0x797465,0x6a6860,0x848078,0x56574c]
 const dark=0x493326,ash=0x74573e,hemp=0xb59660,iron=0x45423b,ice=0xe3eef5
 for(const id of [586010777,976320757]){
   let F
   if(id===586010777){
     const {h,winding,floor}=shells.find(o=>o.h.id===id)
     const [a,b]=[h.p[3],h.p[0]],length=hypot(a[0]-b[0],a[1]-b[1])
     const dx=(b[0]-a[0])/length,dy=(b[1]-a[1])/length
     F=(x,d,z)=>[a[0]+x*dx+winding*d*dy,a[1]+x*dy-winding*d*dx,floor+z]
   }else{
     const {P,A,L}=roofs.find(o=>o.h.id===id)
     F=(x,d,z)=>P(-A-d,x-L,z)
   }
   report.faces.push({id,origin:F(0,0,0),out:F(0,1,0)})
   const base=(x,d)=>ground(...F(x,d,0))-F(x,d,0)[2]
   const box=(k,c,l,r,d,e,u,v)=>block(k,c,F,l,r,d,e,u,v)
   const bar=(k,c,a,b,r,n=6,s=r)=>rod(k,c,F(...a),F(...b),r,low?min(5,n):n,s)
   const snow=(x,d,z,w,t,h)=>lump(S,ice,F(x,d,z),w,t,h,low?6:9)
   // Closed profile of revolution in the horizontal plane. The hollow
   // profiles return inwards to an inner floor, avoiding coincident caps.
   function turn(k,c,x,d,shape,n=low?10:full?28:18){
     let prev
     for(let j=0;j<=n;j++){
       const a=2*PI*j/n
       const row=shape.map(([r,z])=>F(x+cos(a)*r,d+sin(a)*r,z))
       if(j)for(let i=1;i<row.length;i++){
         const col=shape[i][2]??c
         if(!shape[i-1][0])tri(k,col,prev[i-1],row[i],prev[i])
         else if(!shape[i][0])tri(k,col,prev[i-1],row[i-1],row[i])
         else quad(k,col,prev[i-1],row[i-1],row[i],prev[i])
       }
       prev=row
     }
   }
   // Soft residue along a rim, interrupted where hands have brushed it.
   function rim(x,d,z,r,h,start,end){
     const count=ceil((end-start)*(low?4:full?15:8))
     let prev
     for(let j=0;j<=count;j++){
       const t=j/count,a=start+(end-start)*t
       const w=min(1,.17+min(t,1-t)*7)*h*(.88+.23*sin(5*a)+.11*sin(13*a))
       const row=[[-1,-.38],[-.9,.45],[-.41,.84],[.28,1],[.84,.73],[1.08,-.42]]
         .map(([u,v])=>F(x+cos(a)*(r+w*u),d+sin(a)*(r+w*u),z+w*v))
       if(j)for(let i=1;i<row.length;i++)quad(S,i===5?0xcadce7:ice,prev[i-1],prev[i],row[i],row[i-1])
       prev=row
     }
   }
   if(id===586010777){
     // Open veranda and short overhead reed blinds. Leave the low central
     // R1.32 landing clear between the garden and the stone basin.
     for(const x of [2.12,3.52,5.32,6.37]){
       const z=base(x,.87)
       box(K,choose(rock),x-.141,x+.141,.74,1.012,z-.11,z+.45)
       box(W,dark,x-.076,x+.076,.805,.947,z+.37,2.38)
       bar(W,ash,[x,.876,1.96],[x,.16,2.342],.051)
       for(const y of [.107,2.134])box(M,iron,x-.082,x+.082,.799,.953,y,y+.036)
       snow(x,.95,z+.39,.222,.185,.115)
     }
     for(const y of [-.146,2.257])box(W,dark,1.953,6.51,.817,.979,y,y+.115)
     for(let j=0;j<31;j++){
       const x=1.928+.148*j
       box(W,choose(cedar),x,x+.143,.029,1.138,-.036,.027)
       for(const d of [.135,.894])bar(M,iron,[x+.052,d,.016],[x+.052,d,.03],.007)
       if(j<5||j>23){
         const tail=j<5?(5-j)/5:(j-23)/7
         for(let l=0;l<4;l++){
           const u=x+l*.039
           snow(u,1.048+.036*sin(9*u),.023,.085+.051*tail,.031+.135*tail,.012+.063*tail+.016*cos(8*u))
         }
       }
     }
     for(const [x,w,z] of [[2.24,1.174,1.72],[5.446,.812,1.41]]){
       const n=low?18:full?91:44
       for(let j=0;j<n;j++){
         const y=z+(2.279-z)*j/n
         bar(W,choose(cedar),[x,.942,y],[x+w,.957,y+.016],.53*(2.279-z)/n,5)
       }
       for(let k=0;k<4;k++){
         const t=x+.074+(w-.148)*k/3
         bar(R,dark,[t,.974,2.286],[t,.983,z-.052],.008,5)
       }
       bar(W,0x906f47,[x-.02,.948,z],[x+w+.02,.958,z+.012],.057,9)
     }
     // Low lacquered tea table, two folded vermilion cushions and cups.
     for(const x of [3.82,4.76])for(const d of [.356,.691])
       box(W,dark,x-.03,x+.03,d-.03,d+.03,.019,.316)
     box(W,0x593326,3.7,4.88,.248,.783,.311,.364)
     for(const x of [3.23,5.21]){
       for(const z of [.036,.082])box(R,z<.05?0x832c21:0xae4934,x-.279,x+.279,.22,.741,z,z+.048)
       for(const d of [.345,.603])box(R,0xcf8957,x-.28,x+.28,d,d+.018,.124,.133)
     }
     for(const x of [4.016,4.54])turn(K,0x8e9691,x,.548,[[0,.364],[.037,.364],[.051,.473],[.043,.475],[.041,.456],[0,.456,0x563925]])
     turn(M,0x353431,4.276,.443,[[0,.364],[.103,.364],[.144,.437],[.136,.508],[.073,.544],[.08,.561],[.022,.572],[.022,.602],[0,.606]])
     bar(M,iron,[4.18,.443,.442],[4.044,.443,.57],.041,8,.021)
     let last
     for(let j=0;j<=18;j++){
       const a=j*PI/18,p=[4.276,.443+.146*cos(a),.475+.234*sin(a)]
       if(last)bar(M,iron,last,p,.011)
       last=p
     }
     // Small evergreen held by yukitsuri. Groups of shoots follow the
     // descending outer boughs, with separate white caps on exposed pads.
     const cx=1.107,d=1.058,b=base(cx,d)
     bar(W,0x493931,[cx,d,b-.07],[cx-.093,d,1.348],.106,9,.036)
     bar(W,0x856844,[cx+.097,d,b-.04],[cx+.097,d,2.085],.043,8,.027)
     for(let j=0;j<19;j++){
       const a=j*2.39,r=.72-.021*j,z=-.46+.088*j
       const tip=[cx+r*cos(a),d+.82*r*sin(a),z+.083]
       const fork=[cx-.045,d,z-.19]
       bar(W,dark,fork,tip,.042,6,.019)
       for(let k=0;k<(low?3:6);k++){
         const t=.42+.59*rand(),x=cx+t*r*cos(a)+.11*(rand()-.5),y=d+.82*t*r*sin(a)
         const q=z+.06*rand()+.081*t
         // Fine fans break up each pad, leaving the inner twigs in shade.
         const needles='courtsNeedles133'
         lump(needles,0x1e302a,F(x,y,q),.119,.09,.062,6)
         const n=low?8:full?29:16
         for(let h=0;h<n;h++){
           const az=2*PI*(h+.26*rand())/n,U=cos(az),V=sin(az)
           const len=.116+.11*rand(),drop=.118*rand()-.075
           const pos=(u,w,H)=>F(x+len*u*U-w*V,y+.87*len*u*V+w*U,q+u*drop+H)
           const c=choose([0x1a3128,0x334a34,0x263b2b,0x415238])
           const tip=pos(1,0,.022),stem=pos(.13,0,0)
           tri(needles,c,stem,pos(.51,-.029,-.025),tip)
           tri(needles,c,stem,tip,pos(.61,.022,.012))
           for(let j=0;j<(full?6:low?1:3);j++){
             const u=.47+.47*rand(),r=(j%2?-1:1)*(.019+.025*rand())
             tri(needles,c,pos(u-.17,0,0),pos(u+.084,r,.022+.026*rand()),pos(u,.009,.012))
           }
         }
         if(k%2===0){
           snow(x,y,q+.063,.135,.117,.063)
           for(let i=0;i<6;i++)snow(x+.112*cos(i),y+.091*sin(i),q+.045,.069,.056,.031+.032*rand())
         }
       }
       if(j<11){
         const apex=[cx+.097,d,1.956+.018*(j%3)]
         const p=tip.map((v,i)=>(v+apex[i])/2)
         p[2]-=.033
         bar(R,hemp,apex,p,.005)
         bar(R,hemp,p,tip,.005)
         report.stays++
       }
     }
     for(const z of [1.924,1.949,1.974,1.999])bar(R,hemp,[cx+.097,d,z],[cx+.097,d,z+.021],.054,9)
     snow(cx+.097,d,2.081,.084,.093,.069)
     snow(cx,d,b+.315,.709,.534,.322)
     const q=7.329,v=.834,z=-.055
     lump(K,0x666356,F(q,v,base(q,v)+.261),.541,.476,.403,10)
     turn(K,0x777569,q,v,[[0,-.635],[.241,-.635],[.375,-.482],[.426,z-.129],[.409,z],[.315,z+.013],[.296,z-.1],[0,z-.1,0x42545b]])
     rim(q,v,z,.363,.089,-.42,3.688)
     bar(W,0xa18251,[q-.47,v-.117,z+.076],[q+.419,v+.105,z+.076],.018)
     turn(W,0x99713e,q-.213,v-.051,[[0,z+.022],[.082,z+.022],[.082,z+.143],[.069,z+.143],[.069,z+.063],[0,z+.063,0x644731]])
     continue
   }
   // Keep the arrangement independent of the garden's foliage tessellation.
   state=report.produceSeed
   // Produce hangs within the open section of the original R1.23 lean-to.
   // The stone treads at x 2.3–3.8 are left free. A shallow apron below
   // them beds into the extant side clearing at the R1.32 crossing.
   for(let j=0;j<2;j++){
     const d=1.48+j*.301,z=.037-j*.148
     for(let i=0;i<4;i++){
       const x=2.284+i*.347
       box(K,choose(rock),x,x+.34,d-.181,d+.124,base(x,d)-.131,z)
       if(i===0||i===3)snow(x+(i?.286:.058),d,z+.03,.091,.159,.092)
     }
   }
   const span=[3.956,5.493]
   for(const x of span){
     const d=1.32,b=base(x,d)
     box(K,0x736d5f,x-.12,x+.12,d-.104,d+.137,b-.079,b+.36)
     bar(W,dark,[x,d,b+.29],[x,d,2.288],.058,7)
     bar(W,ash,[x,d,1.804],[x,.58,2.172],.037)
     snow(x,d,b+.367,.178,.117,.091)
   }
   for(const d of [1.048,1.323]){
     bar(W,0x755338,[3.849,d,2.189],[5.587,d,2.189],.042,8)
     for(const x of span)bar(R,hemp,[x-.048,d,2.189],[x+.048,d,2.189],.046)
     const n=d>1.3?11:9
     for(let j=0;j<n;j++){
       const x=4.047+j*1.345/(n-1)
       const count=4+Math.floor(rand()*4)
       let p=[x,d,2.213]
       for(let i=0;i<count;i++){
         const y=1.958-.165*i-.042*rand()
         const q=[x+.035*sin(i*1.81+j),d+.039*cos(j+i*1.35),y]
         bar(R,0xc0ad7b,p,q,.0034,4)
         const col=choose([0xcd6030,0xb74923,0xcb5521,0xd97532,0xad441d,0xc06730])
         const r=.036+.012*rand()
         turn(R,col,q[0],q[1],[[0,y-.122],[.71*r,y-.101],[r,y-.059],[.85*r,y-.025],[.47*r,y-.017],[0,y-.01,0x614329]],low?5:full?10:7)
         bar(W,0x55452d,[q[0]-.021,q[1],y-.018],[q[0]+.025,q[1],y],.006,4)
         p=q
         report.fruits++
       }
     }
   }
   for(const x of span)bar(W,0x926b41,[x,.935,2.133],[x,1.44,2.133],.042)
   // Coopered tubs on timber runners outside the enclosed section. One
   // retains a split lid under a snow crown, others show their inner staves.
   for(const [x,d,r,h,lid] of [[6.37,2.22,.379,.81,true],[7.344,2.23,.431,.95,true],[8.276,2.168,.308,.604,false],[9.1,2.204,.362,.732,false]]){
     const b=base(x,d)+.205
     for(const sign of [-1,1]){
       const q=x+sign*r*.56
       box(W,dark,q-.068,q+.068,d-r-.035,d+r+.035,base(q,d)-.1,b)
     }
     const n=low?14:full?32:24
     const at=(a,t,z)=>F(x+r*t*cos(a),d+r*t*sin(a),b+z*h)
     for(let i=0;i<n;i++){
       const a=i*2*PI/n,e=(i+.985)*2*PI/n
       const col=choose(cedar),z=1+.016*rand()
       const section=[[.83,0],[.998,z],[.918,z],[.749,.072]]
       for(let k=1;k<section.length;k++){
         const p=section[k-1],q=section[k]
         quad(W,k===3?dark:col,at(a,...p),at(e,...p),at(e,...q),at(a,...q))
       }
     }
     for(const z of [.132,.691,.922]){
       const r0=r*(.84+.17*z)
       turn(M,iron,x,d,[[r0,b+h*z],[r0+.006,b+h*z+.027]],n)
     }
     turn(W,dark,x,d,[[.775*r,b+.081*h],[0,b+.081*h]],n)
     if(lid){
       for(let k=-4;k<=4;k++){
         const w=r*Math.sqrt(1-(k/4.61)**2)
         box(W,choose(cedar),x-w,x+w,d+(k-.477)*r/4.6,d+(k+.477)*r/4.6,b+h,b+h+.032)
       }
       snow(x,d,b+h+.057,r*.988,r*.965,.097)
       box(W,0x684731,x-.035,x+.035,d-r*.921,d+r*.921,b+h+.028,b+h+.109)
     }else rim(x,d,b+h,r*.952,.056,.43,4.48)
     for(let i=0;i<8;i++){
       const a=i*.821
       snow(x+.91*r*cos(a),d+.91*r*sin(a),b-.037,.154,.152,.108+.111*rand())
     }
     report.vats++
   }
 }
 flush()
 return report
}

// R1.33. South side of 586010795. The six bays and openings follow the
// R1.32 shell. The entrance, joinery, vegetables and winter cover are interpretations.
export function porch133(api){
 const {D,ground,tri,quad,block,rod,flush}=api
 const {PI,hypot,sin,cos,min,max,abs,exp,sqrt}=Math
 const h=D.buildings.find(o=>o.id===586010795),[a,b]=h.p.slice(2)
 const L=hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L
 const w=L/6,floor=ground(...h.center)+.3
 const P=(x,d,z)=>[a[0]+dx*(1.5*w+x)-dy*d,a[1]+dy*(1.5*w+x)+dx*d,floor+z]
 const soil=(x,d)=>ground(...P(x,d,0))-floor
 const report={classification:'interpretation',seed:1331214,id:h.id,edge:2,bay:1,
   threshold:P(0,.204,.014),tread:P(0,1.36,-.105),opening:1.75,
   approach:P(0,2.1,soil(0,2.1)+.14),daikon:0,footings:[],snowAprons:[]}
 const W='porchWood133',S='porchSnow133',M='porchMetal133',K='porchStone133'
 const R='porchRope133',A='porchLight133'
 let seed=report.seed
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=p=>p[Math.floor(rand()*p.length)]
 const timber=[0x735242,0x684433,0x664a39,0x5d4534,0x74503a,0x6a4835]
 const stone=[0x635e58,0x615e59,0x75716c,0x716c63,0x77746b]
 const oak=0x875c3e,dark=0x392c27,iron=0x393435,copper=0x756049
 const low=D.compact,full=D.master128
 const box=(key,c,...q)=>block(key,c,P,...q)
 const bar=(key,c,p,q,r,n=6,s=r)=>rod(key,c,P(...p),P(...q),r,low?min(6,n):n,s)
 const nail=(x,y,z)=>bar(M,iron,[x,y-.006,z],[x,y+.006,z],.007)
 function board(x,u,d,z,h,c){
   box(W,c,x,u,d-.024,d,z,h)
   for(let j=0;j<(full?7:low?1:3);j++){
     const a=x+.009+rand()*(u-x-.018),b=z+rand()*(h-z)*.61
     const e=b+(.085+rand()*.28)*(h-z)
     tri(W,pick([0x52382a,0x4c3021,0x94684b]),P(a,d+.0008,b),P(a+.002,d+.0008,e),P(a+.0036,d+.0008,b+.021))
   }
 }
 // Keep the windows of the original south wall. Blind bays 1, 3 and 5
 // can take vertical boards, window bays only a skirt and a narrow header.
 for(let k=-1;k<=4;k++){
   const x=k*w,l=x-w*.5,r=l+w
   for(let i=0;i<5;i++){
     const a=l+i*w/5
     box(K,pick(stone),a,a+w/5-.004,.003,.11,soil(a,.07)-.19,.056)
   }
   box(W,dark,l,r,.022,.118,.053,.138)
   box(W,dark,l,r,.035,.102,2.33,2.481)
   for(const z of [.145,2.033]){
     if(k===0||!(k%2)&&z>1)continue
     const end=!(k%2)?2.33:z>1?2.33:.564
     for(let i=0;i<16;i++){
       const a=l+.052+(w-.104)*i/16
       board(a,a+(w-.104)/16-.004,.053,z,end,pick(timber))
     }
   }
   box(W,pick(timber),l-.049,l+.052,.004,.142,soil(l,.095)-.041,2.482)
   if(k%2){
     for(const side of [-1,1]){
       const edge=x+side*w*.386
       box(W,dark,edge-.041,edge+.041,.019,.106,.57,2.032)
     }
     for(const z of [.568,2.004])box(W,oak,x-.956,x+.956,.032,.144,z,z+.066)
     for(let j=-4;j<=4;j++){
       const u=x+j*w*.0772
       box(W,0x533926,u-.013,u+.013,.044,.086,.633,2.01)
     }
   }
 }
 // Two stone courses and shallow worn doorstep. Posts stand on pads
 // sunk into the terrain. Keep the centre of the approach open.
 box(K,0x53504c,-1.03,1.03,.024,1.015,-.52,-.074)
 for(let i=-1;i<=1;i++)box(K,pick(stone),i*.639-.318,i*.639+.318,1.014,1.36,-.52,-.105)
 for(let i=-2;i<=2;i++)box(K,pick(stone),i*.416-.207,i*.416+.207,.034,1.032,-.078,-.009)
 box(W,oak,-.906,.906,.05,.22,-.007,.014)
 for(const side of [-1,1]){
   const x=side*.943
   box(W,dark,x-.076,x+.076,.01,.208,.006,2.311)
   const z=soil(x,.894)-.14
   report.footings.push(P(x,.894,z))
   box(K,pick(stone),x-.116,x+.116,.776,1.015,z,.122)
   box(K,0x827a6a,x-.098,x+.098,.792,.996,.112,.158)
   box(W,pick(timber),x-.068,x+.068,.826,.962,.155,2.264)
   for(const h of [.153,1.982]){
     box(M,iron,x-.072,x+.072,.822,.966,h,h+.079)
     for(const u of [-.045,.045])nail(x+u,.966,h+.038)
   }
   const brace=(u,d,z)=>P(x+u,.891-(z-1.527)*1.03+d,z)
   block(W,0x5a402f,brace,-.044,.044,-.068,.068,1.527,2.126)
   box(W,dark,x-.071,x+.071,.03,1.249,2.077,2.231)
   // Sliding pair, recessed vertical pulls and lower kick panels.
   const c=side*.43
   box(W,dark,c-.43,c+.43,.045,.099,.012,2.08)
   for(let k=0;k<8;k++){
     const a=c-.387+k*.097
     board(a,a+.094,.139,.089,.51,pick(timber))
   }
   for(const q of [-1,1])box(W,oak,c+q*.409-.022,c+q*.409+.022,.075,.161,.014,2.08)
   for(const z of [.021,.501,1.351,2.025])box(W,oak,c-.405,c+.405,.088,.156,z,z+.054)
   box(W,0x42413c,c-.386,c+.386,.098,.113,.55,2.025)
   for(let k=-5;k<=5;k++){
     const t=c+k*.069
     box(W,k%2?0x855536:0x936743,t-.011,t+.011,.109,.147,.55,2.028)
   }
   box(M,copper,.097*side-.023,.097*side+.023,.14,.159,.828,1.076)
   box(M,iron,.097*side-.013,.097*side+.013,.159,.164,.851,1.052)
 }
 box(W,dark,-1.198,1.198,.782,1.011,2.079,2.246)
 box(W,0x80563c,-1.173,1.173,1.011,1.035,2.104,2.178)
 box(W,dark,-.887,.887,.018,.147,2.078,2.35)
 for(let i=-8;i<=8;i++){
   const c=i*.102
   for(const side of [-1,1])bar(W,oak,[c-.049,.157,2.21-.107*side],[c+.049,.157,2.21+.107*side],.011,4)
 }
 // A shallow gable under the first floor sill. Overlap the two roof
 // planes at the ridge, then sweep one continuous blanket across them.
 const roof=(x,y,z)=>P(x,y,2.809-.339*abs(x)+z)
 for(const s of [-1,1]){
   const [l,r]=s<0?[-1.514,0]:[0,1.514]
   block(W,0x5d3d2c,roof,l,r,.034,1.451,-.095,-.024)
   block(M,0x484548,roof,l,r,.021,1.502,-.032,0)
   block(W,0x966744,roof,l,r,1.391,1.47,-.147,-.058)
   for(let j=0;j<7;j++){
     const x=s*(.096+j*.211)
     block(W,pick(timber),roof,x-.04,x+.04,.063,1.42,-.167,-.077)
   }
   for(let i=0;i<6;i++){
     const x=s*(.071+i*.15)
     board(x-.072,x+.072,1.004,2.214,2.734-.339*abs(x),pick(timber))
   }
   bar(W,dark,[0,1.041,2.241],[s*.54,1.041,2.49],.036,4)
 }
 box(W,0x694730,-.063,.063,.844,1.102,2.223,2.74)
 // Curved edges of the snow and a deep blue-grey line beneath the lip.
 const nx=full?112:low?32:66,ny=full?52:low?12:26
 function cap(i,j){
   const x=(i/nx-.5)*3.103,y=.045+j/ny*(1.491+.014*sin(7*x)+.011*cos(14*x))
   const t=min(1,(1.552-abs(x))/.186,(1-j/ny)/.091)
   const h=.186+.033*cos(4*x-2*y)+.015*sin(8*x+7*y)+.007*cos(28*x-21*y)
   return [roof(x,y,.024+sqrt(t*(2-t))*h),roof(x*.979,y*.969,-.014)]
 }
 let prev
 for(let i=0;i<=nx;i++){
   const row=[]
   for(let j=0;j<=ny;j++){
     const [a,b]=cap(i,j)
     row.push([a,b])
     if(i&&j)quad(S,0xe3ecf4,prev[j-1][0],row[j-1][0],a,prev[j][0])
     if(i&&(!j||j===ny)){
       const [p,q]=prev[j]
       quad(S,0xc3d1db,...(j?[p,a,b,q]:[q,b,a,p]))
     }
     if(j&&(!i||i===nx)){
       const [p,q]=row[j-1]
       quad(S,0xcbd8e2,...(i?[q,b,a,p]:[p,a,b,q]))
     }
   }
   prev=row
 }
 // Muted red steel post box with hinged lid, slot and keyhole.
 const cx=-.974
 box(M,0x87372c,cx-.17,cx+.17,.96,1.109,.923,1.322)
 box(M,0xa94732,cx-.151,cx+.151,1.108,1.121,.96,1.234)
 box(M,iron,cx-.121,cx+.121,1.107,1.125,1.24,1.275)
 block(M,0x9b4432,(x,y,z)=>P(x,y,z-.19*(y-.948)),cx-.187,cx+.187,.943,1.151,1.305,1.324)
 bar(M,copper,[cx,1.117,1.163],[cx,1.133,1.163],.017,10)
 for(const t of [-1,1])nail(cx+.131*t,1.12,.99)
 // A caged paper lamp fixed to the opposite post, off the clear opening.
 const lx=.988
 box(M,iron,lx-.036,lx+.036,.939,1.144,1.882,1.923)
 bar(M,iron,[lx,1.113,1.912],[lx,1.113,1.819],.016)
 bar(A,0xffcb86,[lx,1.113,1.514],[lx,1.113,1.819],.093,18)
 for(const z of [1.507,1.809])bar(M,iron,[lx,1.113,z],[lx,1.113,z+.022],.117,12)
 for(let i=0;i<6;i++){
   const t=2*PI*i/6,x=lx+.095*cos(t),y=1.113+.095*sin(t)
   bar(M,iron,[x,y,1.522],[x,y,1.813],.005)
 }
 // Daikon hung in pairs. Greenish shoulders, wrinkling ivory roots,
 // bent tips and folded leaf stems tied over the bamboo drying pole.
 for(const u of [1.438,3.368])bar(M,iron,[u,.043,2.211],[u,.413,2.188],.016)
 bar(W,0x8e7044,[1.34,.359,2.22],[3.449,.359,2.22],.026,9)
 for(let k=0;k<8;k++){
   const x=1.542+k*.241+.023*(rand()-.5),y=.359
   const knot=2.126-.143*rand()
   for(const s of [-1,1]){
     const u=x+s*(.041+.01*rand()),d=y+.042*s,z=knot-.067-.07*rand()
     const len=.322+.21*rand(),r=.035+.016*rand()
     const c=pick([0xdec995,0xe2d2a7,0xd3c397,0xf1dfae,0xe9d9b8])
     const bend=s*(.008+.032*rand()),phase=rand()*6.28
     const F=(t,dx=0,dy=0)=>[u+bend*t*t+.007*sin(4*t)+dx,d+.022*t*cos(phase)+dy,z-len*t]
     for(let i=-1;i<=1;i++){
       const col=pick([0x7d7740,0x7c6d39,0x908250,0x625a2d])
       const a=[x+.011*i,y+.012*s,knot],b=[x+.014*i,y+.034*s,2.231]
       bar(R,col,F(0,.011*i),a,.006,4)
       bar(R,col,a,b,.006,4)
       bar(R,col,b,[x+.008*i,y,2.262],.006,4)
     }
     const N=low?7:full?16:10
     let prev
     for(const [t,h] of [[0,.42],[.041,.83],[.131,1],[.308,.968],[.51,.91],[.715,.76],[.842,.617],[.934,.376],[.994,.118]]){
       const row=[]
       for(let j=0;j<N;j++){
         const a=j*2*PI/N,rho=r*h*(1+.096*cos(5*a+phase+t)+.048*sin(3*a+17*t))
         row.push(P(...F(t,rho*cos(a),rho*sin(a))))
       }
       if(prev)for(let j=0;j<N;j++){
         const q=(j+1)%N
         const colour=t<.1?0x9d995e:t<.16?0xc1b877:c
         quad(R,colour,prev[j],row[j],row[q],prev[q])
       }
       if(!prev||t>.99)for(let j=0;j<N;j++){
         const q=(j+1)%N
         tri(R,t>.99?c:0x968248,P(...F(t)),row[prev?q:j],row[prev?j:q])
       }
       prev=row
     }
     bar(R,0xc0a575,F(.973),F(1.047,bend*.35),.005,4,.002)
     bar(R,0xb19a63,F(1.047,bend*.35),F(1.119,bend*.59,-.009),.002,4,.0008)
     report.daikon++
   }
   for(const h of [knot,knot+.011])bar(R,0xb4945b,[x-.029,y,h],[x+.029,y,h],.023,8)
 }
 // Rounded shoulder along the base boards. The shoveled edge curls back
 // behind the side faces of the steps. Sample the true ground every row.
 for(const side of [-1,1]){
   const length=(side<0?1.5:4.5)*w
   const n=Math.ceil(length*(full?36:low?10:21)),m=full?48:low?12:24
   let prev,peak=0
   for(let i=0;i<=n;i++){
     const u=.948+(length-.948)*i/n,x=u*side,t=min(1,(u-.948)/.357,(length-u)/.44)
     const reach=1.18+.126*cos(2.1*x)+.18*cos(4.81*x)+.443*exp(-((u-1.33)**2)/.141)
     const row=[]
     for(let j=0;j<=m;j++){
       const v=j/m,d=.018+(reach-.018)*v
       const h=.483+.128*cos(3*u+side)+.042*sin(8*x+3*d)+.014*cos(18*u-8*d)+.008*sin(41*d+29*x)
       const depth=t*(h*(1-v*v)**.83-.074*exp(-((d-.244)**2)/.013))-.041
       row.push(P(x,d,soil(x,d)+depth))
       peak=max(peak,depth)
       if(i&&j){
         const q=[prev[j-1],row[j-1],row[j],prev[j]]
         const tint=v>.934?0x9bafb9:v>.832?0xcad9e2:0xe2ebf4
         quad(S,tint,...(side<0?q.reverse():q))
       }
     }
     prev=row
   }
   report.snowAprons.push({side,peak})
 }
 flush()
 return report
}

// R1.33. The workshop, parked cart and yard are interpretations.
// ENU metres. The steep house is outside the R1.22 near-shell radius.
export function store133(api){
 const {D,ground,block,quad,rod,lump,flush}=api
 const W='storeWood133',M='storeMetal133',K='storeStone133',S='storeSnow133',R='storeRope133'
 const {sin,cos,hypot,PI,min,max,exp,abs}=Math
 const h=D.buildings.find(o=>o.id===586010796),[a,b]=h.p.slice(2)
 const L=hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L
 if(!h.steep||abs(L-8.984)>.012)throw Error('Workshop footprint changed')
 const floor=ground(...h.center)+.3
 const F=(x,y,z)=>[a[0]+x*dx-y*dy,a[1]+x*dy+y*dx,floor+z]
 const base=(x,y)=>ground(...F(x,y,0))-floor
 const plan={classification:'interpretation',seed:1330619,id:h.id,edge:2,threshold:F(3.36,.41,-.04),crates:[],wheels:[]}
 const low=D.compact,full=D.master128
 let seed=plan.seed
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[Math.floor(rnd()*a.length)]
 const pine=[0x845d40,0x966d50,0x936643,0x785138,0xa37e59]
 const wood=[0x543a2c,0x563e31,0x48352a,0x684a34,0x584139,0x74503a]
 const dark=0x33231f,iron=0x322f2c,rust=0x634733,ice=0xe0e9f2
 const box=(...q)=>{const [key,c,...bounds]=q;block(key,c,F,...bounds)}
 const bar=(key,c,p,q,r,n=7,t=r)=>rod(key,c,F(...p),F(...q),r,low?min(5,n):n,t)
 const pin=(x,y,z,r=.012)=>bar(M,0x71614e,[x,y-.012,z],[x,y+.006,z],r,6)
 const dab=(x,y,z,w,d,t)=>lump(S,ice,F(x,y,z),w,d,t,low?5:8)

 // Recessed edge of the flagstone landing, split sill and mortised posts.
 for(let x=0;x<L-.01;){
   const t=min(L,x+.32+.41*rnd())
   box(K,pick([0x605751,0x70685c,0x595450]),x,t-.005,.012,.17+rnd()*.021,-.45,.052+.021*rnd())
   x=t
 }
 for(let i=0;i<5;i++){
   const x=2.09+i*.511
   box(K,0x675f56,x,x+.505,.104,.443+rnd()*.052,-.32,-.041+rnd()*.004)
 }
 box(W,dark,0,L,.025,.173,.04,.144)
 for(const x of [.071,2.139,4.59,6.771,L-.071]){
   box(W,pick(wood),x-.074,x+.074,.013,.199,.037,2.836)
   box(M,iron,x-.076,x+.076,.039,.203,.072,.16)
   for(const z of [.124,2.386])pin(x,.204,z)
 }
 for(const x of [.195,4.71,6.87]){
   const w=x<3?1.829:1.923
   for(let j=0;j<14;j++){
     const l=x+j*w/14
     box(W,pick(wood),l,l+w/14-.006,.048,.118+.011*rnd(),.116,.731)
   }
   for(const z of [.658,2.006])box(W,dark,x-.064,x+w+.054,.021,.185,z,z+.09)
   for(let j=0;j<=16;j++){
     const l=x+j*w/16,t=j%4?.013:.027
     box(W,j%4?0x674834:0x493227,l-t,l+t,.064,.149,.735,2.021)
   }
   box(W,0x593f34,x,x+w,.086,.14,1.091,1.125)
 }
 box(W,dark,0,L,.058,.211,2.221,2.377)
 // Two leaves with diagonal ledges and forged strap hinges.
 box(W,0x211c1a,2.195,4.526,.072,.113,-.035,2.247)
 for(const dir of [-1,1]){
   const hinge=3.36+dir*1.135
   const x=dir<0?2.232:3.372
   for(let k=0;k<8;k++){
     const t=x+.14*k
     box(W,pick(wood),t,t+.135,.114,.157+.007*rnd(),-.023,2.229)
   }
   for(const u of [hinge,3.36+dir*.049])box(W,0x784e37,u-.039,u+.039,.154,.191,-.024,2.21)
   for(const z of [.158,1.019,1.973]){
     box(W,0x735039,x,x+1.116,.158,.197,z,z+.108)
     if(z<1.9){
       const rail=(t,y,v)=>F(hinge-dir*(.04+1.045*t),y,z+.269+t*.737+v)
       block(W,0x6a4833,rail,0,1,.168,.192,0,.074)
     }
     if(z===1.019)continue
     const edge=hinge-dir*.369
     box(M,iron,min(edge,hinge)-.064,max(edge,hinge)+.064,.194,.211,z+.025,z+.087)
     for(const t of [.035,.221,.365])pin(hinge-dir*t,.211,z+.055)
     bar(M,rust,[hinge+dir*.041,.205,z-.025],[hinge+dir*.041,.205,z+.139],.023)
   }
   const latch=3.36+dir*.116
   box(M,iron,latch-.038,latch+.038,.179,.214,.885,1.165)
   for(const z of [.923,1.125])bar(M,iron,[latch,.203,z],[latch,.263,z],.011)
   bar(M,0x584332,[latch,.263,.922],[latch,.263,1.128],.013)
 }
 // Secondary hood with short braces, a tapering snow veil and exposed tails.
 const hood=(x,y,z)=>F(x,y,2.876-.313*y+z)
 for(let i=0;i<=24;i++){
   const x=.034+i*(L-.068)/24
   block(W,pick(wood),hood,x-.036,x+.036,.025,.939,-.103,-.016)
   if(i%4===0)bar(W,0x573a28,[x,.16,2.136],[x,.731,2.58],.044,5)
 }
 block(W,0x36271e,hood,-.072,L+.072,.008,.965,-.032,.04)
 block(M,iron,hood,-.077,L+.077,.906,.986,-.033,.056)
 let prev
 const n=full?191:low?52:99
 for(let i=0;i<=n;i++){
   const x=-.09+(L+.18)*i/n
   const v=.12+.027*sin(3*x)+.016*cos(8*x)+.008*sin(21*x)
   const d=.985+.041*sin(2.4*x)+.016*cos(12*x)
   const row=[[.016,.063],[.032,.12+v],[.41,.09+v],[d-.159,.043+v],[d,.031+.72*v],[d+.014,.049],[d-.123,.035]].map(([y,z])=>hood(x,y,z))
   if(prev)for(let k=1;k<row.length;k++)quad(S,k>4?0xcad4de:ice,prev[k-1],prev[k],row[k],row[k-1])
   prev=row
 }

 // Slatted produce boxes, empty handles, recessed floor and clinched nails.
 function crate(x,y,z,theta){
   const P=(u,v,t)=>F(x+cos(theta)*u-sin(theta)*v,y+cos(theta)*v+sin(theta)*u,z+t)
   const board=(...dims)=>block(W,pick(pine),P,...dims)
   for(let k=0;k<5;k++)board(-.292,.292,-.199+k*.08,-.123+k*.08,0,.023)
   for(const i of [-1,1]){
     for(const j of [-1,1])board(i*.257-.022,i*.257+.022,j*.166-.018,j*.166+.018,.018,.365)
     for(let k=0;k<4;k++){
       const t=.019+k*.089
       board(-.296,.296,i*.193-.009,i*.193+.009,t,t+.073)
       if(k!==3)board(i*.287-.009,i*.287+.009,-.182,.182,t,t+.073)
       else {
         board(i*.287-.009,i*.287+.009,-.182,-.078,t,t+.073)
         board(i*.287-.009,i*.287+.009,.078,.182,t,t+.073)
         board(i*.287-.009,i*.287+.009,-.078,.078,t+.045,t+.073)
       }
       if(!low)for(const j of [-1,1])rod(M,rust,P(i*.259,.195,t+.038),P(i*.259,.206,t+.038),.006,5)
     }
   }
   plan.crates.push(P(0,0,0))
 }
 box(W,0x59402d,.202,1.953,.219,.838,-.133,-.061)
 for(const x of [.28,1.01,1.874])box(K,0x534c48,x-.074,x+.075,.272,.797,-.345,-.13)
 crate(.663,.517,-.061,-.074)
 crate(.698,.512,.304,.046)
 crate(1.42,.489,-.061,.069)

 // A narrow handcart. The two rims and their iron tyres are swept in the
 // plane of the wheel. The box rests on through rails and a parking leg.
 const hub=7.075,zc=.218
 bar(M,iron,[hub,.106,zc],[hub,1.034,zc],.035,12)
 for(const side of [-1,1]){
   const y=.573+side*.393
   const wheel=(t,r,d)=>[hub+r*cos(t),y+d,zc+r*sin(t)]
   plan.wheels.push(F(hub,y,zc))
   const count=full?72:low?28:46
   for(let j=0;j<count;j++){
     const a=2*PI*j/count,b=2*PI*(j+1)/count
     for(const [k,c,r,s,d] of [[W,0x855634,.309,.349,.029],[M,0x423e38,.349,.363,.033]]){
       const P=(u,v,t)=>F(...wheel(u,v,t))
       block(k,c,P,a,b,r,s,-d,d)
     }
   }
   for(let j=0;j<12;j++){
     const t=j*PI/6+.207
     bar(W,0x96653e,wheel(t,.063,0),wheel(t,.318,0),.018,6,.012)
     if(!low)pin(...wheel(t,.334,.031),.005)
   }
   bar(W,0x79492c,[hub,y-.055,zc],[hub,y+.055,zc],.085,14)
   bar(M,0x36332f,[hub,y+.046,zc],[hub,y+.071,zc],.055,12)
   pin(hub,y+.072,zc,.021)
   const d=.572+side*.268
   box(W,0x7d5433,5.641,7.867,d-.029,d+.029,.234,.316)
   bar(W,0x785033,[5.8,d,.275],[5.077,d,.477],.041,7,.029)
   bar(W,0x4e3121,[5.077,d,.477],[4.834,d,.531],.033,9)
   bar(M,iron,[5.12,d,.465],[5.09,d,.473],.035,8)
   box(W,0x66442d,5.763,5.822,d-.027,d+.027,-.17,.251)
   for(let k=0;k<4;k++){
     const z=.359+.091*k
     box(W,pick(pine),6.222,7.898,d-.022,d+.022,z,z+.08)
     box(W,pick(pine),7.065+.838*side-.02,7.065+.838*side+.02,.321,.818,z,z+.08)
   }
   for(const x of [6.283,6.759,7.385,7.825]){
     box(W,0x67452e,x-.026,x+.026,d-.048,d+.047,.31,.745)
     for(const z of [.396,.673])pin(x,d+.048,z)
   }
 }
 for(let k=0;k<7;k++)box(W,pick(pine),6.164,7.948,.268+k*.088,.351+k*.088,.313,.358)
 crate(6.676,.571,.358,-.028)
 crate(7.424,.573,.358,.031)
 // Two loops of braided cord bind the stacked boxes to the pallet.
 for(const x of [.491,.864]){
   const b=[[.217,-.129],[.231,.082],[.284,.657],[.322,.679],[.708,.679],[.741,.638],[.833,-.113],[.811,-.142],[.217,-.129]]
   for(let i=1;i<b.length;i++)bar(R,0xb4966d,[x,...b[i-1]],[x,...b[i]],.008,5)
 }

 // Drift bevels taper at the opening. The contact patch under the tyres
 // and parking leg stays low, with a second bank curling past the jamb.
 const snow=(x,y)=>{
   const clear=min(1,max(0,(abs(x-3.36)-1.21)*2.6))
   const roll=exp(-((y-.24)**2)*6)
   const tail=exp(-((x-8.93)**2)*4.3)
   const height=.104+.128*roll+.286*tail+.224*exp(-((x-.017)**2)*4.1)
     +.013*cos(6*x+y*11)+.009*sin(18*x-y*12)+.007*cos(31*x+22*y)
   const fade=min(1,max(0,(1.107-y)*7.5),max(0,(x+.51)*4),max(0,(L+.43-x)*4))
   return F(x,y,base(x,y)-.055+fade*(.16+clear*(height-.10)))
 }
 for(let j=0;j<2;j++){
   let last
   const nx=full?159:low?45:89,ny=full?36:low?10:21
   for(let i=0;i<=nx;i++){
     const x=j?4.557+(L+.43-4.557)*i/nx:-.51+2.665*i/nx
     const row=[]
     for(let k=0;k<=ny;k++)row.push(snow(x,.027+1.08*k/ny))
     if(last)for(let k=1;k<row.length;k++)quad(S,ice,last[k-1],last[k],row[k],row[k-1])
     last=row
   }
 }
 for(let i=0;i<32;i++){
   const x=6.215+.05*i
   const h=.012+.015*sin(i*.27)
   if(h>.004)dab(x,.837,.707,.046,.026,h)
 }
 flush()
 return plan
}

// Southern arm of 1268046903. Metres from the junction, positive t to the west.
// All winter clearances and details between the OSM outlines are interpretations.
export function bend134(api,lanes,grove){
 const {D,T,world,unit,vec,ground,lump,flush,rod,block,quad}=api
 const {floor,ceil,hypot,sin,cos,min,max,abs,exp}=Math
 const clamp=t=>max(0,min(1,t)),ease=t=>clamp(t)**2*(3-2*clamp(t))
 const step=(a,b,x)=>ease((x-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t
 const seed=1341214
 let state=seed
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 function lattice(x,y){
   let a=Math.imul(x,321317)+Math.imul(y,2134219)+seed|0
   a=Math.imul(a^(a>>>13),0x7feb352d)
   a=Math.imul(a^(a>>>16),0x846ca68b)
   return ((a^(a>>>15))>>>0)/4294967296
 }
 function noise(x,y){
   const i=floor(x),j=floor(y),u=ease(x-i),v=ease(y-j)
   return mix(mix(lattice(i,j),lattice(i+1,j),u),mix(lattice(i,j+1),lattice(i+1,j+1),u),v)
 }
 const full=D.master128,low=D.compact
 const id=1268046903,road=D.roads.find(f=>f.id===id),origin=road.p[174]
 const [a,b]=unit(vec(origin,road.p[159]))
 const point=(s,t)=>[origin[0]+a*s+b*t,origin[1]+b*s-a*t]
 const station=([x,y])=>[(x-origin[0])*a+(y-origin[1])*b,(x-origin[0])*b-(y-origin[1])*a]
 const info={id,classification:'interpretation',seed,clods:0,retired:0,posts:[],cuts:0}
 // Filter at the mesh level after consuming all random numbers for the old forest.
 for(const o of world.children){
   if(o.name!=='forest')continue
   const forest=o.geometry,fp=forest.attributes.position.array,omit=[]
   for(let i=0;i<fp.length;i+=9){
     if(fp[i+7]>-525||fp[i+7]<-540)continue
     if(grove.trees.some(p=>abs(fp[i+6]-p.x)<.001&&abs(fp[i+7]-p.y)<.001))omit.push(i/3)
   }
   if(!omit.length)continue
   const keep=[],skip=new Set(omit)
   for(let j=0;j<fp.length/3;j+=3)if(!skip.has(j))keep.push(j,j+1,j+2)
   forest.setIndex(keep)
   info.retired+=omit.length
 }
 if(info.retired!==(low?0:76))throw Error('Forest changed '+info.retired)
 // Preserve all road surfaces. Lower only the superseded snow ribbon on
 // this road, blending the ends under the retained drifts in both editions.
 const drift=world.children.filter(o=>o.name==='drift').sort((x,y)=>y.geometry.attributes.position.count-x.geometry.attributes.position.count)
 const old=drift.find(o=>{
   const p=o.geometry.attributes.position
   for(let i=0;i<p.count;i+=3)if(abs(p.getY(i)+537)<1&&abs(p.getX(i)+12.6)<1)return true
 })
 const posOld=old.geometry.attributes.position,arr=posOld.array
 if(full)old.geometry.userData.original134=arr.slice()
 for(let i=0;i<arr.length;i+=3){
   const x=arr[i],y=arr[i+1]
   if(y< -573||y> -517||x< -35||x> -4)continue
   const [s,t]=station([x,y]),fade=step(-5.4,-3.1,s)*step(43,39,s)
   if(!fade||abs(t)>5.2)continue
   const z=arr[i+2]
   arr[i+2]-=1.84*fade
   if(z!==arr[i+2])info.cuts++
 }
 if(info.cuts<500)throw Error('Unexpected bank '+info.cuts)
 posOld.needsUpdate=true
 const hall=station([-17.5093,-527.2439]),sled=station([-25.698661,-550.34202]),barn=station([-15.209989,-550.700867])
 const sway=s=>.098*sin(s*.47)+.087*sin(s*.25-.51)
 const axis=s=>.155*sin(s*.33)*step(3,8,s)-.178*step(14,24,s)
 const rail=s=>-3.975-.086*sin(.67*s)
 const ball=u=>exp(-u*u)
 function sample(s,t){
   const [x,y]=point(s,t),g=ground(x,y)
   const mass=noise(.44*s,.82*t),pad=noise(1.71*s,2.1*t),chip=noise(6.6*s,8.1*t)
   const grain=noise(20*s,24*t),rake=noise(.92*s,t*28)
   const rough=.48*mass+.25*pad+.19*chip+.08*grain
   const shift=.33*(mass-.5)+.164*(pad-.5)+.087*(chip-.5)+.041*(grain-.5)
   const grade=step(-5,-1,s)*step(43,39,s)
   const blade=abs(t-sway(s))-mix(2.56,2.029+.13*sin(.41*s),grade)+shift
   const wc=min(abs(s-hall[0])-1.605,abs(s-28.33+.148*t)-1.86,abs(s-sled[0]-.29*(t-sled[1]))-.99)
   const ec=min(abs(s+.004*t)-1.82,abs(s-barn[0])-1.185,abs(s-28.33+.745*t)-1.23)
   const arm=max((t<0?ec:wc)+shift*.61,1.02-abs(t))
   const edge=min(blade,arm)-.213*max(0,1-abs(blade-arm)/.81)**2
   const plough=step(-.19,.08,edge)*step(.71,.09,edge)
   const rise=step(-.07,.35+.23*(pad-.5),edge)
   const wind=step(4,5.74,s)*step(17.6,15.77,s)*step(-2,-3.52,t)
   const height=.263+.36*mass+.184*pad+.103*chip+.073*sin(1.41*s+.63*t)
   const bank=rise*step(2.12,.53,edge)*height+(.068+.085*chip)*plough
   const pocket=ball((t-rail(s)+.06)/.615)*wind*(.36+.19*pad+.16*sin(.77*s))
   const mound=(bank+pocket)*grade
   const tyre=abs(abs(t-sway(s))-.854)
   const turn=abs(hypot(t+3.45,s-3.45)-3.45)
   const cut=min(tyre,s<3.45&&t<0?abs(turn-.854):100)
   const rut=step(.24,.062,cut+.11*(rake-.5))
   const centre=step(.68,.1,abs(t-sway(s)))
   const crust=step(-.52,.083,blade+.246*(chip-.5))
   const residue=clamp(.042+.486*centre+.67*crust+.56*(rough-.5)+.266*(rake-.5)-.49*rut)
   const wet=.169-.012*rut+.009*residue+.011*(pad-.5)+.006*(chip-.5)+.004*(grain-.5)
   const pack=mix(wet,.178+.01*(pad-.5),step(-.31,.16,blade))
   // The road at the original east arm fades out 1.68 m before the centre.
   const east=step(2.71,1.52,abs(s+.004*t))
   const limit=t<0?mix(4.96+.96*step(1.48,.89,abs(s-barn[0])),3.31,east):
       4.12+1.543*step(2.13,1.14,abs(s-hall[0]))+2.86*step(25.2,26.4,s)*step(30.87,29.3,s)
   const mask=min(step(-5.8,-3.4,s),step(43.6,41.8,s),step(limit,limit-.47,abs(t)))
   const overlap=east*step(-1.86,-2.8,t)
   const Z=g+mix(mix(-.058,.09,overlap),pack+mound-.032*overlap,mask)
   const stain=step(-.35,.04,edge)*step(.68,.06,edge)
   const snow=.66+.255*rough-.088*(1-chip)-stain*(.16+.16*grain)-.082*wind*ball((t-rail(s))/.19)
   const loose=clamp(.79*residue+.21*grain+.21*(chip-.5))
   const base=mix(.033,.41,loose**1.49)*(.86+.19*grain+.16*rake)*(1-.29*rut)
   const bright=step(-.052,.32,edge+.155*(grain-.5))
   const rgb=[mix(base*(.87+.17*crust),snow*.913,bright),mix(base*.987,snow*.978,bright),mix(base*(1.07-.19*crust),snow*1.042,bright)]
   return {p:[x,y,Z],rgb,edge,mask,hard:blade<-.215&&residue<.56}
 }
 const route=lanes.walks.beck.path
 if(route.length!==3038)throw Error('Prior path changed')
 const [u,w]=station(route.at(-1)),L=38.6
 for(let j=1;j<=120;j++){
   const k=j/120
   const p=sample(u*(1-k)**2+3.08*k*k,w*(1-k)**2).p
   p[2]=mix(route[3037][2],p[2],step(0,.1,k))
   route.push(p)
 }
 for(let j=1;j<=925;j++){
   const s=mix(3.08,L,j/925)
   route.push(sample(s,axis(s)).p)
 }
 for(const [name,[s,t]] of [['hall134',hall],['sled134',sled],['barn134',barn]]){
   const near=name==='sled134'?s-1.6:s
   const [ss,tt]=station(route.slice(3037).reduce((p,q)=>abs(station(q)[0]-near)<abs(station(p)[0]-near)?q:p))
   const path=[]
   for(let j=0;j<=149;j++){
     const k=j/149
     path.push(sample(mix(ss,s,k),mix(tt,t,k)).p)
   }
   lanes.walks[name]={station:lanes.walks.beck.station,path}
 }
 const pitch=full?.038:low?.118:.077
 const nx=ceil(49.64/pitch),ny=ceil(13.13/pitch)
 const pos=[],rgb=[],idx=[],hard=[],dry=[]
 for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
   const f=sample(-5.88+i*pitch,-6.04+j*pitch),k=pos.length/3
   pos.push(...f.p);rgb.push(...f.rgb);dry.push(+f.hard)
   if(i&&j){
     const n=k-ny-1
     idx.push(n-1,n,k,k,k-1,n-1)
     hard.push(+(dry[n-1]+dry[n]+dry[k]>1),+(dry[k]+dry[k-1]+dry[n-1]>1))
   }
 }
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 mesh.setIndex(idx);mesh.computeVertexNormals()
 const o=new T.Mesh(mesh.toNonIndexed(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 o.name='bend134';o.castShadow=o.receiveShadow=true
 o.geometry.userData.hard29=Uint8Array.from(hard)
 world.add(o);mesh.dispose()
 const tones=[0x8a847a,0x93928a,0x757570,0x56514a,0xb7b9b5,0xd4dce0,0xdbdeda]
 for(let j=0;j<(full?3870:low?400:1260);j++){
   const s=rand()*42.1-2.51,t=(rand()<.49?-1:1)*(1.61+.62*rand())+sway(s)
   const r=.009+.054*rand()**3,tone=tones[floor(rand()*tones.length)],f=sample(s,t)
   if(f.edge<-.391||f.edge>.17||f.mask<.99)continue
   f.p[2]-=.234*r
   lump('grit134',tone,f.p,r*1.21,r*.56,r*.48,full?6:5);info.clods++
 }
 // Uneven mortised pasture rails with wet ends and iron pegs.
 const W='railWood134',S='railSnow134',M='railMetal134'
 state=seed^0x3962
 const pegs=[4.73,6.35,8.13,9.98,11.67,13.43,15.31,16.92]
 let prev
 for(const [j,s] of pegs.entries()){
   const t=rail(s),z=ground(...point(s,t)),h=1.189+.123*rand()
   const lean=(rand()-.48)*.092
   const frame=(u,v,w)=>[...point(s+u,t+v+lean*w),z+w]
   info.posts.push(frame(0,0,h))
   block(W,j%2?0x503931:0x694839,frame,-.063,.063,-.061,.061,-.09,h)
   block(W,0x44332a,frame,-.065,.065,-.063,.063,.17,.48)
   const cover=.039+.079*rand()
   lump(S,0xe5edf6,frame(-.009,-.007,h+.012),.099,.101,cover,low?8:14)
   lump(S,0xdbe6ee,frame(.043,-.021,h-.001),.076,.077,cover*.72,low?7:12)
   if(prev){
     const u=s-prev.s
     const P=(d,v,w)=>prev.frame(d,v+(t-prev.t+(lean-prev.lean)*w)*d/u,w+(z-prev.z)*d/u)
     for(const top of [.56,1.061]){
       const face=top>.7?1:-1
       const side=.084*face
       block(W,[0x614638,0x6a4836,0x503829][j%3],P,.007,u-.007,side-.027,side+.027,top-.119,top)
       for(const end of [.037,u-.036])
         rod(M,0x3e3735,P(end,side,top-.05),P(end,side+.038*face,top-.05),.014,7)
       let last
       const n=low?14:full?44:26
       for(let i=0;i<=n;i++){
         const d=u*i/n
         const q=noise((prev.s+d)*3.1,top*23)
         const cap=.043+.127*q+.036*sin((prev.s+d)*3.7)
         const ring=[[-.049,-.008],[-.086,cap*.31],[-.064,cap*.83],[-.015,cap],[.051,cap*.82],[.089,cap*.32],[.052,-.008]]
           .map(([v,w])=>P(d,side+v*(.58+.74*q),top+w))
         if(last)for(let k=1;k<ring.length;k++)quad(S,k<3?0xcbd8e6:0xe1eaf2,last[k-1],last[k],ring[k],ring[k-1])
         last=ring
       }
     }
   }
   prev={frame,s,t,z,lean}
 }
 flush()
 return info
}

// R1.34. Hypothetical covered loading bay on the existing two-storey shell.
// Metres in ENU. The building is outside the R1.22 near-shell radius.
export function hall134(api){
 const {D,ground,quad,block,rod,lump,flush}=api
 const {hypot,cos,sin,PI,sqrt,abs,min,max,exp,ceil}=Math
 const W='hallWood134',M='hallMetal134',K='hallStone134',S='hallSnow134',R='hallRope134'
 const h=D.buildings.find(o=>o.id===586010784)
 const [a,b]=h.p.slice(1),L=hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L
 if(h.steep||abs(L-19.745)>.02)throw Error('Hall footprint changed')
 const floor=ground(...h.center)+.3
 const F=(x,y,z=0)=>[a[0]+x*dx-y*dy,a[1]+x*dy+y*dx,floor+z]
 const base=(x,y)=>ground(...F(x,y))-floor
 const plan={id:h.id,edge:1,classification:'interpretation',seed:1341214,threshold:F(7.84,.46,-.01),posts:[],vats:[]}
 const low=D.compact,full=D.master128
 let rng=plan.seed
 const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[Math.floor(random()*a.length)]
 const pine=[0x865635,0xab7248,0x96623e,0x916549,0x95623e,0x785139]
 const oak=[0x512f20,0x533c2a,0x503329,0x764f36,0x563925,0x453123,0x614033]
 const rock=[0x66625c,0x786f65,0x615e56,0x706658]
 const iron=0x332f2c,rust=0x724b34,coal=0x2a211e,ice=0xe0e9f2
 const box=(key,c,...q)=>block(key,c,F,...q)
 const bar=(key,c,p,q,r,n=6,s=r)=>rod(key,c,F(...p),F(...q),r,low?min(5,n):n,s)
 const pin=(x,y,z,r=.012)=>bar(M,rust,[x,y-.012,z],[x,y+.006,z],r,6)
 const dab=(x,y,z,w,d,t)=>lump(S,ice,F(x,y,z),w,d,t,low?6:9)
 const span=L/9

 // The old openings remain behind the lattice. Upper storey bays 1,2,3
 // and 5 are blind in the source snapshot, so carry those courses straight up.
 for(let x=0;x<L-.01;){
   const t=min(L,x+.344+.377*random())
   box(K,pick(rock),x,t-.006,.015,.154+random()*.045,-.53,.1)
   x=t
 }
 for(let j=0;j<=9;j++){
   const x=j*span
   box(W,pick(oak),x-.071,x+.071,.036,.184,.076,5.668)
   box(M,iron,x-.075,x+.075,.048,.188,.09,.151)
   pin(x,.191,.121)
   if(j===9)break
   for(let f=0;f<=1;f++){
     const z=f*2.7
     const blind=f&&[1,2,3,5].includes(j)
     const count=low?10:17
     const step=(span-.139)/count
     for(let k=0;k<count;k++){
       const u=x+.07+k*step
       box(W,pick(oak),u,u+step-.006,.026,.097+.016*random(),z+.075,z+(blind?2.355:.68))
     }
     if(blind)continue
     const bars=f?7:j<3?16:11
     for(let k=0;k<=bars;k++){
       const u=x+.201+(span-.402)*k/bars,v=k%4?.013:.023
       box(W,j>=6?0x704732:0x493128,u-v,u+v,.07,.155,z+.657,z+2.057)
     }
     for(const h of [.624,2.016])box(W,coal,x+.064,x+span-.064,.056,.183,z+h,z+h+.081)
     if(!f)for(const h of [1.01,1.661])box(W,0x4c3425,x+.07,x+span-.07,.095,.135,h,h+.032)
   }
 }
 for(const z of [.064,2.214,2.684,5.014,5.443])box(W,0x473026,-.074,L+.074,.087,.194,z,z+.146)
 // Worn stone threshold and a pair of tall, narrow-latticed sliding panels.
 for(let i=0;i<6;i++)box(K,pick(rock),6.53+i*.416,6.94+i*.416,.093,.466+random()*.057,-.26,-.012+.006*random())
 box(W,coal,6.495,8.997,.191,.216,-.008,2.251)
 for(let j=0;j<2;j++){
   const x=6.522+j*1.227
   box(W,0x6a462d,x,x+1.213,.218,.232,.054,2.164)
   for(let k=0;k<8;k++)box(W,pick(pine),x+.04+.141*k,x+.175+.141*k,.234,.25,.056,.614)
   for(let k=0;k<19;k++){
     const u=x+.077+k*.058
     box(W,k%3?0x65402a:0x4c3326,u-.009,u+.009,.235,.268,.61,2.132)
   }
   for(const v of [.031,1.181])box(W,0x785334,x+v-.036,x+v+.036,.219,.293,-.008,2.216)
   for(const z of [.034,.568,1.29,2.118])box(W,0x805436,x,x+1.212,.235,.286,z,z+.076)
   const u=x+(j?.121:1.074)
   box(M,iron,u-.032,u+.032,.27,.301,.795,1.128)
   bar(M,rust,[u,.314,.817],[u,.314,1.106],.014)
   for(const z of [.815,1.107])bar(M,iron,[u,.293,z],[u,.317,z],.017,7)
 }
 // Deep eaves sit on individual stone pads. Separate brackets and rafter
 // ends cast alternating shadows under the irregular rolled snow edge.
 const hood=(x,y,z)=>F(x,y,3.126-.245*y+z)
 const left=4.103,right=13.524
 for(const x of [4.38,6.24,9.21,13.16]){
   const y=1.926,g=base(x,y)
   plan.posts.push(F(x,y,g))
   box(K,pick(rock),x-.169,x+.169,y-.164,y+.164,g-.144,.192)
   box(K,0x928775,x-.142,x+.142,y-.136,y+.136,.186,.244)
   box(W,pick(oak),x-.091,x+.091,y-.09,y+.09,.238,2.586)
   box(M,iron,x-.094,x+.094,y-.094,y+.094,.238,.308)
   for(const v of [.269,2.13,2.349])pin(x,y+.096,v,.016)
   for(const sign of [-1,1]){
     if((x===4.38&&sign<0)||(x===13.16&&sign>0))continue
     const P=(u,v,t)=>F(x+sign*u,y+v,1.874+u+t)
     block(W,0x644631,P,.048,.551,-.066,.066,-.067,.073)
   }
   bar(W,pick(oak),[x,.189,2.842],[x,1.95,2.456],.094,5)
 }
 box(W,0x573828,left,right,1.818,2.028,2.364,2.559)
 for(let k=0;k<=27;k++){
   const x=left+.044+(right-left-.088)*k/27
   block(W,pick(oak),hood,x-.044,x+.044,.064,2.289,-.116,-.024)
   if(!low)block(W,0x98633b,hood,x-.031,x+.031,2.288,2.294,-.103,-.041)
 }
 for(let k=0;k<12;k++)block(W,pick(oak),hood,left,right,.064+k*.188,.248+k*.188,-.03,.026)
 block(M,0x282625,hood,left-.026,right+.026,.02,2.352,.025,.05)
 block(W,0x4d3023,hood,left-.028,right+.028,2.307,2.359,-.096,.039)
 const m=full?239:low?61:117
 let last
 for(let j=0;j<=m;j++){
   const x=left-.06+(right-left+.12)*j/m
   const c=.148+.057*sin(1.6*x)+.028*cos(4.63*x)+.009*sin(18.14*x)
   const r=2.383+.041*sin(2.9*x)+.023*sin(9*x)
   const row=[[.05,.031],[.082,.175+c],[.49,.182+c],[1.55,.144+c],[r-.198,.127+c],[r-.051,.059+c],[r,.031+.48*c],[r-.035,.039],[r-.146,.026]].map(([y,z])=>hood(x,y,z))
   if(last)for(let k=1;k<row.length;k++)quad(S,k>6?0xbbcad9:ice,last[k-1],last[k],row[k],row[k-1])
   if(!j||j===m)for(let k=2;k<row.length;k++)api.tri(S,0xcddbe3,row[0],row[k-1],row[k])
   last=row
 }

 // Coopered tubs, laid on two low raised sections rather than sunk into
 // the snow. Each stave has a narrow recess at the joint and its own tint.
 for(const [x0,x1] of [[4.56,6.057],[9.423,12.942]]){
   for(const x of [x0+.118,(x0+x1)/2,x1-.118]){
     for(const y of [.515,1.539])box(K,pick(rock),x-.093,x+.093,y-.083,y+.083,-.41,.016)
     box(W,0x453123,x-.056,x+.056,.374,1.695,.009,.107)
   }
   for(let j=0;j<9;j++)box(W,pick(oak),x0,x1,.353+.152*j,.498+.152*j,.104,.158)
 }
 function vat(x,y,r,height,n,bamboo,lid,phase){
   const z=.158
   const radius=t=>r*(.906+.036*t+.082*sin(PI*t))
   const P=(u,d,t)=>[x+cos(u)*(radius(t)+d),y+sin(u)*(radius(t)+d),z+height*t]
   const Q=(u,d,t)=>F(...P(u,d,t))
   const split=low?3:full?8:5
   for(let j=0;j<n;j++){
     const a=phase+2*PI*j/n,b=phase+2*PI*(j+1)/n
     const w=pick(pine),irregular=.006*cos(7*j+x)
     for(let k=0;k<split;k++){
       const t=k/split,v=(k+1)/split+(k===split-1?irregular:0)
       quad(W,w,Q(a+.006,0,t),Q(b-.006,0,t),Q(b-.006,0,v),Q(a+.006,0,v))
       quad(W,0x3e291c,Q(a-.006,-.003,t),Q(a+.006,0,t),Q(a+.006,0,v),Q(a-.006,-.003,v))
       if(!lid)quad(W,0x51331f,Q(b,-.03,t),Q(a,-.03,t),Q(a,-.03,v),Q(b,-.03,v))
     }
     quad(W,0xa37e50,Q(a+.006,0,1+irregular),Q(b-.006,0,1+irregular),Q(b-.006,-.03,1),Q(a+.006,-.03,1))
   }
   for(const [t,h] of [[.088,.055],[.279,.043],[.752,.045],[.904,.055]]){
     for(let j=0;j<n;j++){
       const a=phase+2*PI*j/n,b=phase+2*PI*(j+1)/n
       if(bamboo){
         for(let k=0;k<(low?2:3);k++){
           const v=t+(k-1)*.014/height
           bar(R,k===1?0x947240:0xb38a51,P(a,.004,v),P(b,.004,v),.009,5)
         }
       }else{
         block(M,j%4?0x3a3530:0x493932,Q,a,b,-.002,.01,t,t+h/height)
         if(j%6===0)bar(M,0x786558,P(a,.004,t+h/(2*height)),P(a,.014,t+h/(2*height)),.012,7)
       }
     }
     if(bamboo){
       for(let j=0;j<6;j++){
         const a=1.332+phase*.14+j*.011/r
         bar(R,0x9b6f3a,P(a,.014,t-.026/height),P(a+.017,.014,t+.024/height),.006,5)
       }
     }
   }
   const cap=lid?1.014:.05
   bar(W,0x382a1e,[x,y,z+cap*height-.034],[x,y,z+cap*height],radius(cap)-.018,n)
   if(lid){
     const Z=z+cap*height+.001,rad=radius(1)*1.025
     const C=(u,v,t)=>F(x+cos(phase)*u-sin(phase)*v,y+cos(phase)*v+sin(phase)*u,Z+t)
     const count=ceil(2*rad/.119)
     for(let i=0;i<count;i++){
       const u=(2*i+1-count)*rad/count
       const v=sqrt(rad*rad-u*u)
       block(W,pick(pine),C,u-rad/count+.002,u+rad/count-.002,-v,v,-.014,.016)
     }
     for(const v of [-rad*.433,rad*.433]){
       block(W,pick(oak),C,-rad*.943,rad*.943,v-.029,v+.029,.013,.067)
       for(const u of [-.8,.8])rod(M,rust,C(u*rad,v,.064),C(u*rad,v,.073),.008,6)
     }
     // Stones hold down the free lids. An uneven outline catches snow.
     lump(K,pick(rock),C(-.025,.01,.057),r*.42,r*.257,.077,low?7:10)
     if(x<6)for(let k=0;k<17;k++){
       const u=.047*k+.322
       dab(x+r*.86*cos(u),y+r*.86*sin(u),Z+.019,.061,.041,.018+.008*cos(k*.38))
     }
   }
   plan.vats.push({center:F(x,y,z),staves:n,r,height,bamboo,lid})
 }
 vat(5.265,1.033,.553,.837,26,true,true,.065)
 vat(9.979,1.147,.465,.81,26,false,false,.35)
 vat(11.124,1.026,.627,1.127,34,true,true,.114)
 vat(12.332,1.1,.499,.941,28,false,true,.653)
 // A dipper laid across the open rim. Hollow cylindrical bowl, extended
 // handle and a small cross peg through the timber ferrule.
 const bowl=[10.059,1.113,1.027]
 const A=(u,r,t)=>F(bowl[0]+r*cos(u),bowl[1]+r*sin(u),bowl[2]+t)
 for(let k=0;k<19;k++)block(R,k%2?0xa57441:0x9b723d,A,2*PI*k/19,2*PI*(k+1)/19,.113,.126,0,.139)
 bar(R,0x7d5229,bowl,[bowl[0],bowl[1],bowl[2]+.017],.117,18)
 bar(W,0x997047,[10.321,1.47,.986],[9.54,.608,1.042],.027,9,.021)
 bar(W,0x735033,[9.961,1.024,.992],[9.961,1.024,1.09],.019,7)

 // Copper rain chain at the end of the canopy. Opposing links terminate
 // in a hollow hewn catch basin with a frozen centre.
 const cx=13.475,cy=2.161
 box(M,iron,cx-.043,cx+.046,cy-.245,cy+.047,2.38,2.484)
 const chainN=low?8:full?14:10
 for(let j=0;j<29;j++){
   const point=t=>[cx+(j%2?.054:0)*cos(t),cy+(j%2?0:.054)*cos(t),2.394-j*.071+.068*sin(t)]
   for(let k=0;k<chainN;k++)
      bar(M,j%3?0x805337:0x795b43,point(2*PI*k/chainN),point(2*PI*(k+1)/chainN),.007,5)
 }
 const bx=13.493,by=1.976
 const basin=(u,r,z)=>F(bx+r*cos(u),by+.741*r*sin(u),z)
 for(let j=0;j<18;j++){
   const a=j*PI/9,b=(j+1)*PI/9
   block(K,j%3?0x645e55:0x766c61,basin,a,b,.297,.399,-.161,.408+.012*cos(j*2.6))
   if(j<8||j>14){
     const p=basin(a,.359,.414)
     lump(S,ice,p,.072,.062,.032+.021*sin(a),low?5:7)
   }
 }
 bar(K,0x7b8788,[bx,by,.218],[bx,by,.337],.287,18)

 // Two free-standing snow guards rise from the downslope bank. Rounded
 // bindings sit proud of the narrow pickets. Keep the centre bays open.
 for(const [x0,x1,H] of [[.352,3.713,1.361],[14.437,18.947,1.61]]){
   const tilt=(u,d,t)=>F(u,d+.69-.289*t,t)
   const sticks=ceil((x1-x0)/(low?.07:.038))
   for(let j=0;j<=sticks;j++){
     const x=x0+(x1-x0)*j/sticks
     const w=low?.031:.017
     const top=H+.036*sin(x*2.7)+.043*random()
     block(R,pick([0x82683e,0x927342,0x9c7d4a,0x745930]),tilt,x-w,x+w,0,.026,-.283,top)
   }
   for(const v of [.208,H*.515,H-.122]){
     block(W,0x694831,tilt,x0-.085,x1+.084,.022,.061,v-.027,v+.027)
     for(let j=0;j<5;j++){
       const x=x0+j*(x1-x0)/4
       for(const s of [-1,1])rod(R,0x493725,tilt(x+s*.045,.069,v-.042),tilt(x-s*.045,.069,v+.042),.009,5)
     }
   }
   for(const x of [x0,(x0+x1)/2,x1])block(W,0x573822,tilt,x-.039,x+.039,-.055,.009,-.343,H+.039)
 }
 // The outer corners collect higher drifts. Vary the cut, folds, and
 // exposure independently. The interior slopes away from the dry deck.
 const fall=(x,w)=>exp(-x*x/(w*w))
 const step=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
 function drift(x,u){
   const end=step(4.6,3.8,x)+step(13.316,14.682,x)
   const y=.014+u*(1.943+.116*cos(x*1.52)+.051*sin(7.6*x))
   const height=.365+.092*cos(x*1.63)+.136*sin(x*1.122)+.09*cos(5.3*x+2.41*y)
   const toe=height*fall(y-.571,.821)+.313*fall(y-.822,.404)
   const apron=.149+.022*cos(8*x+7*u)+.014*sin(22*x-5*u)
   const pinch=.218*fall(x-4.324,.247)+.119*fall(x-6.147,.271)+.129*fall(x-9.314,.282)+.191*fall(x-13.102,.277)
   const lip=pinch*fall(y-1.833,.413)
   const snow=apron+toe*end+lip+.019*sin(x*11+y*13)*cos(x*9-y*3)
   const gate=step(.992,1.633,abs(x-7.73))
   const margin=step(-.524,.219,x)*step(L+.536,L-.007,x)*step(1,.856,u)
   return F(x,y,base(x,y)-.08+margin*gate*(snow+.08))
 }
 const sx=full?486:low?152:267,sy=full?53:low?14:28
 let row
 for(let i=0;i<=sx;i++){
   const x=-.526+(L+1.079)*i/sx,current=[]
   for(let j=0;j<=sy;j++){
     current.push(drift(x,j/sy))
     if(i&&j)quad(S,j>sy*.9?0xd4e1ea:ice,row[j-1],current[j-1],current[j],row[j])
   }
   row=current
 }
 flush()
 return plan
}

// R1.34. Opposite yards south of 27006193. The house outlines are from
// R1.33. Uses, outbuildings attached to the walls, tools and snow are
// interpretations. All dimensions below are in metres in the ENU frame.
export function farm134(api){
 const {D,ground,tri,quad,block,rod,lump,flush}=api
 const {sin,cos,hypot,PI,min,max,exp,abs,sqrt,ceil}=Math
 const W='farmWood134',R='farmRope134',S='farmSnow134',M='farmMetal134',K='farmStone134'
 const report={classification:'interpretation',seed:1340619,entrances:[],mats:[],sheaves:0}
 let seed=report.seed
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const choose=p=>p[Math.floor(rand()*p.length)]
 const full=D.master128,low=D.compact
 const pine=[0x865c38,0x714931,0x956842,0x76513a,0x8c6441,0x785638]
 const oak=[0x574033,0x4e382c,0x583f30,0x423129,0x56372d,0x654a3a]
 const rush=[0xb3905d,0xc0a16c,0x927341,0xaa8452,0xa4824b,0x84673c]
 const rock=[0x7f7a6e,0x70695e,0x867f74,0x69655e]
 const dark=0x342820,iron=0x37302d,rope=0xb29869,snow=0xe1eaf2
 // X points along the wall, Y outwards. The narrow west yard turns
 // around the corner into the only blind bay at the near end.
 function face(id,k,bay,bays,sign){
   const h=D.buildings.find(o=>o.id===id),a=h.p[k],b=h.p[(k+1)%h.p.length]
   const L=hypot(b[0]-a[0],b[1]-a[1]),w=L/bays
   const dx=sign*(b[0]-a[0])/L,dy=sign*(b[1]-a[1])/L
   const floor=ground(...h.center)+.3
   const P=(u,y,z)=>[a[0]+(sign*(bay+.5)*w+u)*dx-y*dy,
                      a[1]+(sign*(bay+.5)*w+u)*dy+y*dx,floor+z]
   const soil=(x,y)=>ground(...P(x,y,0))-floor
   const box=(key,c,...q)=>block(key,c,P,...q)
   const bar=(key,c,p,q,r,n=6,s=r)=>rod(key,c,P(...p),P(...q),r,low?min(5,n):n,s)
   const bolt=(x,y,z)=>bar(M,0x726152,[x,y-.007,z],[x,y+.006,z],.011)
   const cap=(x,y,z,u,v,h)=>lump(S,snow,P(x,y,z),u,v,h,low?6:9)
   // Closed strip with an undulating overhang. Its lower edge sits inside
   // the timber rather than balancing a row of individual snow clumps.
   function lip(l,r,y,z,width,height){
     const n=ceil((r-l)*(low?9:full?37:19))
     let prev
     for(let i=0;i<=n;i++){
       const x=l+(r-l)*i/n,t=.43+.57*min(1,i*.36,(n-i)*.35)
       const h=height*t*(.83+.201*cos(3.21*x+y)+.167*sin(9*x)+.091*cos(22*x))
       const w=width*(.97+.052*cos(7*x)+.033*sin(15.7*x))
       const row=[[-.92,-.23],[-.99,.27],[-.57,.79],[.14,1],[.85,.79],[1.046,.39],[.947,-.23]]
         .map(([u,v])=>P(x,y+u*w,z+v*h))
       const m=row.length
       if(i)for(let k=0;k<m;k++){
         const j=(k+1)%m
         quad(S,k>4?0xb9cbd6:snow,prev[k],row[k],row[j],prev[j])
       }
       if(!i||i===n)for(let k=1;k<m-1;k++)tri(S,snow,row[0],row[i?k+1:k],row[i?k:k+1])
       prev=row
     }
   }
   function plank(x,width,y,z,top,col){
     box(W,col,x,x+width,y-.028,y,z,top)
     for(let i=0;i<(low?1:full?6:3);i++){
       const u=x+.008+rand()*(width-.018),a=z+.6*(top-z)*rand()
       const b=a+(.11+.27*rand())*(top-z)
       tri(W,choose([0x4b3225,0x7c563b,0x986d4b]),P(u,y+.0008,a),
           P(u+.002,y+.0008,b),P(u+.004,y+.0008,a+.017))
     }
   }
   // Irregular shoulder and shallow melt groove along the actual slope.
   function drift(l,r,depth,height,phase){
     const n=ceil((r-l)*(low?7:full?32:16)),m=low?8:full?28:15
     let prev
     for(let i=0;i<=n;i++){
       const x=l+(r-l)*i/n,row=[]
       const edge=min(1,(x-l)/.31,(r-x)/.44)
       const reach=depth*(.883+.139*sin(2.4*x+phase)+.062*cos(6*x)+.035*sin(11*x))
       for(let j=0;j<=m;j++){
         const v=j/m,d=.018+v*reach
         const cut=.053*exp(-((v-.218)**2)/.013)
         const h=height*(.84+.11*sin(4*x-2*v+phase)+.07*cos(9*x+v))
         const crust=.011*cos(21*x-7*v)+.006*sin(45*x+23*v)
         const z=soil(x,d)-.047+edge*((h-cut)*sqrt(1-v*v)+crust)
         row.push(P(x,d,z))
         if(i&&j)quad(S,v>.91?0xacbfcb:v>.77?0xcbd8e1:snow,
                      prev[j-1],row[j-1],row[j],prev[j])
       }
       prev=row
     }
   }
   // Preserve the procedural window layout of R1.33, including its sills.
   function frame(open){
     for(let i=0;i<bays;i++){
       const x=sign*(i-bay)*w,l=x-w*.5,r=l+w
       for(let j=0;j<5;j++){
         const a=l+j*w/5
         box(K,choose(rock),a,a+w/5-.004,.013,.126,soil(a,.07)-.164,.102)
       }
       box(W,dark,l,r,.043,.142,.093,.173)
       box(W,dark,l,r,.029,.142,2.303,2.504)
       box(W,choose(oak),l-.053,l+.053,.005,.156,.036,2.51)
       if(i===bay&&k!==1)continue
       const window=open.includes(i),n=ceil(w/.137),q=(w-.117)/n
       for(let j=0;j<n;j++)
         plank(l+.058+j*q,q-.004,.051,.172,window?.594:2.329,choose(oak))
       if(window){
         for(const z of [.565,1.995])box(W,choose(oak),x-w*.4,x+w*.4,.031,.129,z,z+.066)
         for(const s of [-1,1]){
           const u=x+s*w*.386
           box(W,choose(oak),u-.036,u+.036,.033,.122,.587,2.042)
         }
       }
     }
   }
   function entrance(west){
     const end=west?.9:1.2,half=west?.93:.97,d=west?1.8:2.1
     report.entrances.push({id,edge:k,bay,threshold:P(0,.15,0),width:half*2,
       tread:P(0,end,-.108),approach:P(0,d,soil(0,d)+.14)})
     for(let j=0;j<3;j++){
       const a=-half+2*half*j/3
       box(K,choose(rock),a,a+half*2/3-.004,.03,end,-.536,-.108)
     }
     box(K,0x777368,-half,half,.022,end-.327,-.119,-.02)
     box(W,dark,-1.048,1.048,.008,.102,-.017,2.353)
     box(W,choose(pine),-.976,.976,.086,.211,-.025,.001)
     for(const side of [-1,1]){
       const x=side*.47
       box(W,choose(oak),2*x-.066,2*x+.066,.067,.219,-.042,2.331)
       const count=west?7:10,v=.866/count
       for(let j=0;j<count;j++){
         const u=x-.433+v*j
         plank(u,v-.004,.142,.008,2.191,choose(west?pine:oak))
         if(!west)box(W,0x765940,u,u+.019,.132,.179,.539,2.137)
       }
       for(const z of [.124,west?1.011:.458,2.061])
         box(W,choose(oak),x-.435,x+.435,.142,.182,z,z+.083)
       if(west){
         // Hinged plank leaves with swept diagonal bracing and iron straps.
         for(const z of [.221,1.117]){
           const F=(u,d,t)=>P(x+side*(.274-.569*(t-z))+u,d,t)
           block(W,0x87613f,F,-.047,.047,.144,.181,z,z+.938)
         }
         for(const z of [.167,2.103]){
           const a=x+side*.239
           box(M,iron,a-.26,a+.26,.179,.194,z-.022,z+.022)
           for(let i=-1;i<=1;i++)bolt(a+i*.211,.194,z)
         }
       }
       const a=side*.074
       box(M,iron,a-.03,a+.03,.146,.191,.834,1.013)
       bar(M,0x8a6c45,[a,.191,.971],[a,.246,.971],.013)
       bar(M,0x8a6c45,[a,.246,.971],[a,.246,.869],.011)
       bar(M,0x8a6c45,[a,.246,.869],[a,.189,.869],.013)
     }
     box(W,choose(pine),-1.144,1.144,.035,.272,2.166,2.308)
   }
   // A narrow strip of wind-deposited snow sweeps across one roof plane.
   function awning(l,r,y,height,slope){
     const roof=(x,d,z)=>P(x,d,height-d*slope+z)
     block(M,0x484441,roof,l,r,.011,y,-.031,0)
     block(W,choose(oak),roof,l+.027,r-.027,.013,y-.026,-.074,-.028)
     block(W,0x774e34,roof,l,r,y-.044,y-.012,-.135,-.023)
     const n=ceil((r-l)/.286)
     for(let i=0;i<n;i++){
       const x=l+(i+.5)*(r-l)/n
       block(W,choose(pine),roof,x-.03,x+.03,.01,y-.021,-.139,-.064)
     }
     const nx=ceil((r-l)*(low?9:full?35:18)),ny=low?7:full?29:16
     let prev
     for(let i=0;i<=nx;i++){
       const x=l-.029+(r-l+.058)*i/nx,row=[]
       for(let j=0;j<=ny;j++){
         const v=j/ny,d=.014+(y+.014+.012*sin(9*x)+.008*cos(6*x))*v
         const t=min(1,i*18/nx,(nx-i)*18/nx,(1-v)*7)
         const h=.163+.034*sin(3*x+v)+.014*cos(9*x-4*v)+.008*sin(29*x-8*v)
         const a=roof(x,d,.028+h*sqrt(t*(2-t)))
         const b=roof(l+(r-l)*i/nx,.014+(y-.014)*v,-.014)
         row.push([a,b])
         if(i&&j)quad(S,snow,prev[j-1][0],row[j-1][0],a,prev[j][0])
         if(i&&j===ny)quad(S,0xc1cfdb,prev[j][0],a,b,prev[j][1])
         if(j&&(!i||i===nx)){
           const [p,q]=row[j-1]
           quad(S,0xd4e1ea,...(i?[q,b,a,p]:[p,a,b,q]))
         }
       }
       prev=row
     }
   }
   // Woven strips cross alternating staves in front of the lower windows.
   function mat(x,width,height,lean){
     const base=soil(x,.502)+.031
     const y=z=>.21+(height-z)*lean
     report.mats.push({id,edge:k,base:P(x,y(base),base),width})
     for(const side of [-1,1]){
       const u=x+side*width*.49
       bar(W,choose(pine),[u,y(base),base-.169],[u,y(height),height+.058],.039,8)
       bar(M,iron,[u,.041,height-.09],[u,.267,height-.09],.009)
     }
     const count=12,rows=ceil((height-base)/.039)
     for(let i=1;i<count;i++){
       const u=x+width*(i/count-.5)
       bar(W,0x775331,[u,y(base),base],[u,y(height),height],.012,5)
     }
     for(let j=0;j<rows;j++){
       const z=base+(height-base)*j/rows,c=choose(rush)
       let p,q
       for(let i=0;i<=count;i++){
         const u=x+width*(i/count-.5),d=y(z)+((i+j)%2?.015:-.015)
         const a=P(u,d,z),b=P(u,d-.035*lean,z+.035)
         if(i)quad(R,c,p,q,b,a)
         p=a;q=b
       }
     }
     for(const z of [base+.056,height-.069]){
       bar(W,0x765638,[x-width*.518,y(z)+.028,z],[x+width*.518,y(z)+.028,z],.028,7)
       for(const s of [-1,1])for(let i=-1;i<=1;i++){
         const u=x+s*width*.49+i*.012
         bar(R,rope,[u,y(z)-.018,z+.035],[u,y(z)+.062,z+.017],.006,5)
         bar(R,rope,[u,y(z)+.062,z+.017],[u,y(z)+.028,z-.047],.006,5)
       }
     }
     lip(x-width*.51,x+width*.51,.216,height-.013,.054,.072)
   }
   return {P,w,soil,bar,box,bolt,cap,lip,frame,entrance,drift,awning,mat}
 }
 const west=face(586010783,2,0,4,1),lane=face(586010783,1,1,3,1)
 const east=face(236248640,0,2,6,-1)
 lane.frame([0,1,2])
 lane.mat(-lane.w,2.284,1.477,.229)
 lane.mat(0,2.301,1.173,.252)
 lane.mat(lane.w,2.211,1.611,.196)
 lane.drift(-1.5*lane.w,1.5*lane.w,1.03,.674,2.56)
 west.frame([1,2]);west.entrance(true)
 west.awning(-1.172,1.32,.754,2.64,.214)
 for(const x of [-.968,.968]){
   west.box(W,dark,x-.052,x+.052,.035,.681,2.319,2.431)
   const F=(u,d,z)=>west.P(x+u,.182+.987*(z-1.955)+d,z)
   block(W,0x765030,F,-.038,.038,-.052,.052,1.955,2.356)
 }
 west.drift(.988,3.98,.633,.371,.48)
 west.drift(3.96,8.231,1.288,.612,.14)
 east.frame([0,1,4,5]);east.entrance(false)
 east.drift(1.026,5.93,1.413,.694,1.3)
 east.drift(-8.241,-3.39,1.811,.726,2.4)
 // The west sledge is parked sideways beyond the threshold, leaving the
 // line to the road clear. Both runners sit in the same inclined snow bed.
 {
   const {P,box,bar,bolt,cap,soil}=west
   const x=2.58,d=1.032
   const z=max(soil(x-1,d),soil(x+1,d))+.06
   report.sledge={centre:P(x,d,z),runnerLength:2.33}
   // A compacted pad under the runners meets the drift against the wall.
   const nx=low?20:full?74:42,ny=low?10:full?34:18
   let prev
   for(let i=0;i<=nx;i++){
     const a=x-1.527+3.038*i/nx,row=[]
     for(let j=0;j<=ny;j++){
       const b=.354+(1.446+.085*cos(6*a))*j/ny
       const v=min(1,i*5/nx,(nx-i)*5/nx,j*5/ny,(ny-j)*5/ny)
       const h=soil(a,b)-.032
       row.push(P(a,b,h+v*(z-h+.016+.008*cos(9*a+3*b))))
       if(i&&j)quad(S,j/ny>.82?0xb7c9d2:0xd9e4ed,prev[j-1],row[j-1],row[j],prev[j])
     }
     prev=row
   }
   for(const s of [-1,1]){
     const y=d+s*.289
     // Curved laminations and an iron shoe follow one continuous profile.
     for(const [key,c,l,r] of [[W,0x886141,.009,.093],[M,iron,-.006,.01]]){
       let prev
       const n=low?14:full?44:26
       for(let i=0;i<=n;i++){
         const u=i/n,t=max(0,(u-.72)/.28)
         const a=x+1.094-2.33*u,h=z+.348*t*t*t+.052*max(0,1-u*13)**2
         const pts=[[.034,l],[-.034,l],[-.034,r],[.034,r]].map(([v,w])=>P(a,y+v,h+w))
         if(i)for(let j=0;j<4;j++)quad(key,c,prev[j],prev[(j+1)%4],pts[(j+1)%4],pts[j])
         if(!i||i===n)quad(key,c,...(i?pts:pts.slice().reverse()))
         prev=pts
       }
     }
     for(const offset of [-.657,.043,.811]){
       const a=x+offset
       box(W,choose(oak),a-.041,a+.041,y-.036,y+.036,z+.076,z+.28)
       box(M,iron,a-.044,a+.044,y-.039,y+.039,z+.103,z+.138)
       bolt(a,y+.039,z+.119)
     }
     box(W,0x774231,x-.842,x+.984,y-.043,y+.043,z+.228,z+.307)
     bar(W,0x79492c,[x-.794,y,z+.25],[x-1.187,y,z+.355],.029)
     bar(R,rope,[x-1.191,y,z+.33],[x-1.361,d,z+.161],.011)
   }
   bar(W,0x754730,[x-1.186,d-.348,z+.319],[x-1.186,d+.348,z+.319],.031,8)
   for(let i=0;i<13;i++){
     const a=x-.828+.139*i
     box(W,choose(pine),a,a+.123,d-.367,d+.367,z+.302,z+.34)
     for(const s of [-1,1])bar(M,iron,[a+.061,d+s*.293,z+.329],[a+.061,d+s*.293,z+.342],.009,6)
     if(i>7)cap(a+.051,d-.223,z+.335,.097,.092+rand()*.097,.03+rand()*.066)
   }
   // A slack loop lies across three deck slats and tails off over the nose.
   let a=[x-1.361,d,z+.161]
   for(const b of [[x-1.271,d-.031,z+.359],[x-1.143,d-.018,z+.389],[x-.806,d-.053,z+.349]]){
     bar(R,rope,a,b,.012);a=b
   }
   const n=low?46:full?148:92
   for(let j=0;j<=n;j++){
     const t=j*6*PI/n,r=.221-j*.066/n
     const b=[x-.484-r*cos(t),d+.73*r*sin(t),z+.354+.004*sin(3*t)]
     bar(R,rope,a,b,.011,5);a=b
   }
 }
 // The east bay stores tied bundles upright on raised slats. A fall
 // towards the yard keeps snow from collecting at the wall connection.
 {
   const {P,box,bar,bolt,soil,cap,w}=east
   const x=-w
   east.awning(x-1.304,1.204,1.892,2.733,.191)
   for(const u of [x-1.075,x+1.081,1.071]){
     const d=1.46
     box(K,choose(rock),u-.128,u+.128,d-.123,d+.123,soil(u,d)-.155,-.088)
     box(W,0x523828,u-.065,u+.065,d-.066,d+.066,-.099,2.247)
     box(M,iron,u-.072,u+.072,d-.072,d+.072,-.099,.071)
     box(W,0x704831,u-.067,u+.067,.041,1.811,2.137,2.259)
     box(W,0x5b412d,u-.093,u+.093,1.288,1.578,2.248,2.414)
     const brace=(a,b,z)=>P(u+a,1.444-(z-1.553)*1.034+b,z)
     block(W,0x775135,brace,-.04,.04,-.055,.055,1.562,2.181)
     bolt(u,d+.072,.034)
   }
   box(W,dark,x-1.224,1.157,1.38,1.542,2.052,2.194)
   for(const d of [.298,1.274]){
     box(K,0x696159,x-1.09,x+1.09,d-.101,d+.101,-.573,-.095)
     box(W,0x47362b,x-1.087,x+1.091,d-.063,d+.063,-.096,-.007)
   }
   for(let i=0;i<16;i++){
     const l=x-1.045+.131*i
     box(W,choose(pine),l,l+.126,.159,1.46,-.009,.039)
   }
   for(const s of [-1,1]){
     const u=x+s*1.082
     for(let j=0;j<5;j++){
       const height=.254+j*.352
       box(W,choose(oak),u-.031,u+.031,.07,1.474,height,height+.103)
     }
   }
   // Each sheaf has two cinched waists and an uneven crown of individual
   // fibres. Preserve the same silhouette and ties across display tiers.
   seed=1340801
   for(let row=0;row<2;row++)for(let j=0;j<5;j++){
     const a=x-.784+.39*j+.025*(rand()-.5),d=.512+row*.589+.046*(rand()-.5)
     const H=1.222+rand()*.37+.24*(1-row),radius=.165+.029*rand()
     const phase=rand()*6.28,tilt=(rand()-.5)*.084,bend=.064*(rand()-.5)
     const F=(t,theta,r)=>{
       const u=t+.041*sin(phase)*sin(PI*t)+.014*cos(theta+phase)*sin(2*PI*t)
       return P(a+tilt*t+cos(theta)*r,d+bend*t+sin(theta)*r,.039+u*H)
     }
     const n=low?12:full?32:22
     let prev
     const course=[[0,1],[.14,.919],[.229,.617],[.276,.712],[.48,.78],
                   [.615,.663],[.68,.492],[.744,.676],[.91,.928],[1,.98]]
     for(const [t,h] of course){
       const ring=[]
       for(let i=0;i<n;i++){
         const theta=2*PI*i/n
         const r=radius*h*(1+.035*sin(theta*7+phase)+.023*sin(theta*11+t))
         const z=t===1?t+.022*cos(13*theta+phase):t
         ring.push(F(z,theta,r))
       }
       for(let i=0;i<n;i++){
         const k=(i+1)%n,c=rush[Math.floor(abs(sin(i*31.61+phase))*5.99)]
         if(prev)quad(R,c,prev[i],prev[k],ring[k],ring[i])
         if(t===1)tri(R,0x9a7848,F(.978,0,0),ring[i],ring[k])
       }
       prev=ring
     }
     for(const [t,h] of [[.229,.67],[.68,.532]]){
       for(const off of [-.01,0,.01]){
         let prev
         for(let i=0;i<=n;i++){
           const theta=2*PI*i/n
           const b=F(t+off+.003*sin(theta*2+phase),theta,h*radius)
           if(i)rod(R,off===0?0x55452d:0x735530,prev,b,.009,4)
           prev=b
         }
       }
     }
     for(let i=0;i<(full?108:low?19:47);i++){
       const theta=2.4*i+phase,r=radius*(.54+.494*abs(sin(i*42.13)))
       const top=1+.041*cos(7*i)+.03*sin(i+phase)
       const b=F(top,theta,r),c=F(top+.039,theta+.093,r+.017)
       const color=rush[(i+j*3)%rush.length]
       rod(R,color,F(.814,theta,r*.71),b,.0038,3,.0026)
       rod(R,color,b,c,.0026,3,.0013)
     }
     report.sheaves++
   }
   east.drift(-3.854,-1.092,1.922,.304,1.3)
   // Deep lower edge of the R1.33 steep thatch roof above the shed.
   const l=-3.5*w,r=2.5*w
   box(W,0x53402b,l,r,.051,.411,2.845,3.126)
   box(W,dark,l,r,.049,.368,2.779,2.858)
   const n=ceil((r-l)/(full?.033:low?.133:.069))
   for(let i=0;i<n;i++){
     const u=l+(r-l)*i/n
     box(R,choose([0x4c3928,0x614831,0x523d2b,0x5c4733]),u,u+(r-l)/n,.397,.418+.015*rand(),2.818+.071*rand(),3.14)
   }
   east.lip(l,r,.25,3.132,.244,.191)
 }
 flush()
 return report
}

// R1.34. Retain the three interpreted R1.33 garden roots. The original
// pine() stores z 32 cm below the DEM. All axes and lengths in ENU metres.
export function fir134(api){
 const {ground,D,rod,quad,tri,lump,flush}=api
 const W='firWood134',N='firNeedles134',S='firSnow134'
 const {PI,hypot,sin,cos,min,max,ceil}=Math
 const full=D.master128,low=D.compact
 const roots=[
   [2.371219839900732,-539.3053608704358,8.659146718401463],
   [-41.32260628417134,-528.6569310948253,9.125162223074586],
   [-40.89261616393924,-526.3681306308135,9.370626768749208]
 ]
 const report={classification:'interpretation',seed:1341412,trees:[]}
 const bark=[0x4d382d,0x534135,0x634737,0x6a4834,0x715441,0x544238]
 const leaves=[0x233d34,0x325145,0x213a31,0x284539,0x334939,0x3e5541]
 const buds=[0x425d48,0x52654d,0x435b43,0x4e654e,0x4e694b]
 const add=(p,q,t=1)=>p.map((v,i)=>v+q[i]*t)
 const mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t)
 const up=[0,0,1]
 for(let index=0;index<roots.length;index++){
   const [x,y,H]=roots[index],g=ground(x,y)
   const hero=index===0
   const tier=hero?(full?3:low?1:2):(full?1:0)
   const tree={x,y,z:g-.32,height:H,branches:0,sprays:0,patches:0}
   report.trees.push(tree)
   let state=(report.seed+index*93199)>>>0
   const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
   const pick=a=>a[Math.floor(rand()*a.length)]
   const offset=rand()*6.28,lean=hero?.173:index===1?-.323:.276
   const trunk=t=>[x+.087*sin(4*t)+.073*t,y+lean*t+.056*sin(8*t),g+t*(H-.32)]
   const radius=t=>.177*(1-t)**.81+.014
   const sides=hero?18:10
   let last
   for(let j=0;j<=15;j++){
     const t=(j-1)/14,c=trunk(t),row=[]
     for(let k=0;k<sides;k++){
       const a=2*PI*k/sides+.21*t
       const r=radius(t)*(1+.062*cos(k*8.15+1.4*t)+.041*sin(k*7.7))*(j===0?1.77:j===1?1.31:1)
       row.push(add(c,[cos(a),sin(a),0],r))
     }
     if(last)for(let k=0;k<sides;k++){
       const l=(k+1)%sides
       quad(W,bark[(k*7+Math.floor(j/6))%bark.length],last[k],last[l],row[l],row[k])
     }
     last=row
   }
   // An open depression at the trunk and a scalloped windward lip.
   const count=hero?66:34
   last=null
   for(let i=0;i<=count;i++){
     const a=2*PI*i/count,s=sin(a),c=cos(a)
     const h=.29+.087*sin(a*3+offset)+.044*cos(a*7)+.018*sin(a*21)
     const r=1+.168*sin(a*5+offset)+.068*cos(a*8)
     const row=[[.159,-.075],[.221,.097],[.286,h*.84],[.411,h],
        [.622,h*.847],[.893,h*.48],[1.118,h*.123],[1.31,-.069]].map(([u,z])=>{
       const d=u*(1+(r-1)*min(1,u)),X=x+d*c,Y=y+d*s
       return [X,Y,ground(X,Y)+z]
     })
     if(last)for(let k=1;k<row.length;k++)
       quad(S,k===1?0xa9bbc1:k===2?0xcadbe5:0xe1ecf5,last[k-1],last[k],row[k],row[k-1])
     last=row
   }
   // A tuft consists of curved overlapping side shoots. Individual needles
   // point away from the stem. The number of leaflets varies with detail,
   // but neither the supporting branches nor the snow derive from this RNG.
   function spray(p,q,bend,color,bright,scale,phase){
     const len=hypot(q[0]-p[0],q[1]-p[1])
     const u=[(q[0]-p[0])/len,(q[1]-p[1])/len,0],v=[-u[1],u[0],0]
     const at=t=>add(mix(p,q,t),up,-bend*t*(1-t))
     const n=[3,4,7,10][tier]
     const w=scale*(tier>1?.067:.093)
     const tint=bright?buds[phase%buds.length]:leaves[(phase+1)%leaves.length]
     const crown=at(.59)
     // Narrow dark central rachis, without flat billboard cards.
     const a=add(crown,v,.45*w),b=add(crown,v,-.45*w),m=add(crown,up,.34*w)
     tri(N,color,p,b,m);tri(N,color,p,m,a);tri(N,color,m,b,q);tri(N,tint,m,q,a)
     for(let i=0;i<n;i++){
       const side=i%2?1:-1,t=.035+.854*i/n
       const p0=at(t),p1=at(t+.156)
       const jitter=sin(phase+i*19.56)
       const width=w*(1.46-.61*t+.26*jitter)
       const tip=add(add(at(t+.252),v,side*width),up,width*(.37*cos(i*2.7+phase)-.716))
       const shoulder=add(add(at(t+.044),v,side*width*.77),up,-width*.241)
       if(side===1)quad(N,i%3?color:tint,p0,p1,tip,shoulder)
       else quad(N,i%3?color:tint,shoulder,tip,p1,p0)
       if(tier===3){
         const tail=add(tip,u,.042*scale)
         tri(N,tint,p0,tail,add(tip,up,.017*scale))
         tri(N,color,p1,add(tip,v,.018*side*scale),add(tip,up,-.026*scale))
       }
     }
     tree.sprays++
   }
   // Supported snow shelves taper at both ends. Wind scours one edge and
   // leaves small pendant lobes beyond the tips of the lateral sprays.
   function shelf(path,side,lo,hi,width,phase){
     const n=[4,5,8,12][tier]
     const outline=tier>1?[[-1,-.38],[-1.03,.15],[-.81,.59],[-.37,.91],[.17,1],[.71,.76],[1,.27],[.98,-.38],[.14,-.59]]:
         [[-1,-.31],[-.75,.65],[.07,1],[.87,.55],[1,-.32],[.07,-.51]]
     let prev
     for(let k=0;k<=n;k++){
       const t=k/n,u=lo+t*(hi-lo)
       const shape=.071+.927*sin(PI*t)**.52
       const w=width*shape*(.95+.106*sin(16*t+phase)+.1*cos(31*t))
       const c=add(add(path(u),side,width*.144*sin(7*t+phase)),up,.022+.313*w)
       const row=outline.map(([a,b])=>{
         const drift=1+.106*cos(phase+a*6+t*13)+.061*sin(t*24-a*2)
         return add(add(c,side,a*w*drift),up,b*w*.654*drift)
       })
       for(let j=0;j<row.length;j++){
         const l=(j+1)%row.length
         if(prev)quad(S,j>=row.length-2?0xa9c0cf:bias(j),prev[j],row[j],row[l],prev[l])
         if(k===0)tri(S,0xc0d4de,c,row[j],row[l])
         if(k===n)tri(S,0xc0d4de,c,row[l],row[j])
       }
       if(tier>1&&k===n-3&&sin(phase)>.21){
         const r=.39*w
         lump(S,0xd4e3ed,add(add(c,side,w*.81),up,-.14*w),r,r,.97*r,6)
       }
       prev=row
     }
     function bias(j){return j===0||j===outline.length-3?0xc9dce8:0xe2ecf4}
     tree.patches++
   }
   const layers=hero?16:12
   for(let j=0;j<layers;j++){
     const fraction=j/(layers-1),n=(hero?9:7)-Math.floor(fraction*3.2)
     const phase=offset+2.403*j+.19*rand()
     for(let i=0;i<n;i++){
       const a=phase+(i+.39*rand())*2*PI/n
       const s=sin(a),c=cos(a),u=[c,s,0],v=[-s,c,0]
       const level=.128+.845*fraction+.031*(rand()-.49)
       const origin=trunk(level)
       const radius=(hero?2.176:1.757)*(1-.898*fraction)*(.713+.431*rand())
       const scale=.53+.56*(1-fraction)
       const turn=(rand()-.5)*.49
       const load=.53+.29*rand()+.17*cos(a+offset)
       const dip=radius*(.16+.307*load-.401*fraction)
       const path=t=>{
         const rise=.122*sin(2*PI*t+.13*t)*scale+.161*t**5
         return add(add(add(origin,u,radius*t),v,radius*turn*t*t),up,rise-dip*t)
       }
       const diameter=.019+.041*(1-fraction)
       const links=tier>1?5:3
       for(let l=0;l<links;l++){
         const t=l/links
         rod(W,0x584133,path(t),path((l+1)/links),diameter*(1-.84*t),tier>1?6:4,diameter*(1-.84*(l+1)/links))
       }
       tree.branches++
       const sprays=hero?11:8
       for(let k=0;k<sprays;k++){
         const t=.114+.805*k/sprays
         const start=path(t),side=k%2?-1:1
         const w=(.136+.171*radius)*(.74+.371*rand())*(1-.43*t)
         const q=add(add(path(min(1.035,t+.249)),v,side*w),up,-(.087+.217*rand())*scale)
         const col=pick(leaves)
         const angle=Math.floor(rand()*628)
         if(tier===0&&k%3===2)continue
         spray(start,q,w*.818,col,k%3===0,scale,angle)
         if(tier>=2){
           const m=mix(start,q,.464),z=add(add(q,v,-side*w*.394),up,.1*scale)
           spray(m,add(z,u,w*.317),w*.61,col,true,scale*.79,angle+13)
         }
       }
       spray(path(.742),path(1.038),.072,pick(leaves),true,scale,27+i)
       const bearing=rand()*PI*2
       const thickness=scale*(.193+.23*rand())*load
       if(load>.576||j>layers-4){
         const start=.046+.245*rand(),end=.846+.189*rand()
         shelf(path,v,start,end,thickness,bearing)
         if(radius>.976&&load>.684){
           const hand=sin(a*15)>0?1:-1
           const reach=(.136+.171*radius)*.788
           shelf(t=>add(add(path(.24+t*.481),v,hand*reach*t),up,-.177*t),v,.046,.948,thickness*.761,bearing+1.28)
         }
       }
     }
   }
   lump(S,0xe3edf3,trunk(.995),.135,.121,.188,8)
 }
 flush()
 return report
}

// OSM 236248806 in ENU metres. Positive t faces the house with the sled.
// The position of the clearing, toe of the snow and wheel marks is inferred.
export function lane135(api,lanes){
 const {D,T,world,unit,vec,ground,lump,flush,rod}=api
 const {floor,ceil,hypot,sin,cos,min,max,abs,exp}=Math
 const clamp=t=>max(0,min(1,t)),ease=t=>clamp(t)**2*(3-2*clamp(t))
 const step=(a,b,x)=>ease((x-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t
 const seed=1351214
 let state=seed
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 function lattice(x,y){
   let a=Math.imul(x,321317)+Math.imul(y,2134219)+seed|0
   a=Math.imul(a^(a>>>13),0x7feb352d)
   a=Math.imul(a^(a>>>16),0x846ca68b)
   return ((a^(a>>>15))>>>0)/4294967296
 }
 function noise(x,y){
   const i=floor(x),j=floor(y),u=ease(x-i),v=ease(y-j)
   return mix(mix(lattice(i,j),lattice(i+1,j),u),mix(lattice(i,j+1),lattice(i+1,j+1),u),v)
 }
 const full=D.master128,low=D.compact
 const id=236248806,road=D.roads.find(f=>f.id===id),p=road.p
 const info={id,classification:'interpretation',seed,clods:0,retired:0,stakes:[]}
 const lengths=[0]
 for(let j=1;j<p.length;j++)lengths.push(lengths[j-1]+hypot(...vec(p[j-1],p[j])))
 const L=lengths.at(-1),start=p[0]
 if(abs(L-47.502)>.01||road.width!==3.7)throw Error('West lane layout changed')
 // Integrate a ramp in heading at each of the two corners. Outside the
 // transition bands this is exactly the original chord between surveyed nodes.
 const ramp=(x,w)=>x<-w?0:x>w?x:(x+w)**2/(4*w)
 const dir=(j,k)=>vec(p[j],p[k]).map(v=>v/(lengths[k]-lengths[j]))
 const u=dir(0,6),v=dir(6,9),w=dir(9,p.length-1)
 function frame(s){
   const b=s-lengths[6],c=s-lengths[9]
   const xy=start.map((x,j)=>x+s*u[j]+(v[j]-u[j])*ramp(b,2.52)+(w[j]-v[j])*ramp(c,2.75))
   const [a,d]=unit(u.map((x,j)=>x+(v[j]-x)*clamp(.5+b/5.04)+(w[j]-v[j])*clamp(.5+c/5.5)))
   return t=>[xy[0]+t*d,xy[1]-t*a]
 }
 const point=(s,t)=>frame(s)(t)
 // In R1.34 the generic asphalt penetrated the iron runners. Recess just
 // this road, including its skirts. Leave overlap at both intersections.
 const g=world.getObjectByName('paving').geometry,old=g.attributes.position.array
 if(full)g.userData.original135=old.slice()
 let index=0
 for(const f of D.roads){
   if([26828141,236248800,236248804].includes(f.id))continue
   const stride=18*((f.width>3.5?14:4)+(f.bridge?0:2))
   if(f.id===id){
     for(let j=0;j<p.length-1;j++){
       if(j<2||j>=23)continue
       for(let i=index+j*stride;i<index+(j+1)*stride;i+=3){
         old[i+2]-=.33;info.retired++
       }
     }
   }
   index+=stride*(f.p.length-1)
 }
 if(index!==old.length||info.retired!==2016)throw Error('Unexpected paving layout')
 g.attributes.position.needsUpdate=true
 const bell=t=>exp(-t*t),pinch=s=>step(2.2,7.8,s)*step(21.3,14.3,s)
 const line=s=>-.73*pinch(s)+.087*sin(.49*s)+.042*sin(.27*s)
 const lo=2.15,hi=44.5
 const yards=[
   ['joiner135',26.55,27.20,7.944],
   ['pine135',34.1,34.65,3.44],
   ['grain135',37.26,37.26,-4.59]
 ]
 const yardAxis=(from,to,end,t)=>mix(from,to,t/end)
 const f=([x,y])=>[(x-start[0])*u[0]+(y-start[1])*u[1],(x-start[0])*u[1]-(y-start[1])*u[0]]
 // The apron in bend134 was originally the exposed end of the road.
 // Keep the crossing at grade, then recess its lip *under* the lane.
 // Use the same colour field on the short remaining overlap.
 const apron=world.getObjectByName('bend134').geometry
 const A=apron.attributes.position.array,C=apron.attributes.color.array
 if(full)apron.userData.before135=A.slice()
 info.apron=0
 for(let i=0;i<A.length;i+=3){
   if(A[i]>-21||A[i]<-30||A[i+1]<-557||A[i+1]>-547)continue
   const [s,t]=f([A[i],A[i+1]])
   if(s<1.6||s>7.84||abs(t)>3.84)continue
   const q=sample(s,t)
   const toe=step(1.64,2.78,s+.27*(noise(s,t)-.5))*step(2.77,1.42,abs(t))
   const drop=step(3.015,4.38,s)*step(7.85,7.23,s)*step(3.36,2.14,abs(t))*q.show
   if(drop>0){A[i+2]=mix(A[i+2],min(A[i+2],q.p[2]-.155),drop);info.apron++}
   if(toe>0)for(let k=0;k<3;k++)C[i+k]=mix(C[i+k],q.rgb[k],toe)
 }
 apron.attributes.position.needsUpdate=apron.attributes.color.needsUpdate=true
 const entry=lanes.walks.beck.path[3814],[s0,t0]=f(entry)
 function sample(s,t,P=frame(s)){
   const [x,y]=P(t),z=ground(x,y)
   const slab=noise(.41*s,.54*t),pad=noise(1.7*s,1.83*t),chip=noise(s*5.41,t*7.78)
   const grit=noise(s*21,t*18),tooth=noise(s*.69,t*26.7)
   const shift=.246*(slab-.5)+.163*(pad-.5)+.092*(chip-.5)+.043*(grit-.5)
   const narrows=pinch(s)
   const lane=line(s),r=t-lane
   const blade=abs(r)-1.347-.075*sin(s*.81)+.182*narrows+shift
   const bench=s-yardAxis(26.55,27.20,7.944,t)
   const trees=s-yardAxis(34.1,34.65,3.44,t)
   const granary=s-37.26
   const pump=s-16.43
   const right=min(abs(bench)-1.08,abs(trees)-.744,abs(pump)-1.14,abs(s-6.15)-2.89)
   const neck=max(.51-abs(r),(t>0?right:abs(granary)-.938)+.58*shift)
   const edge=min(blade,neck)-.15*clamp(1-abs(blade-neck)/.6)**2
   const mask=step(2.3,5.77,s)*step(46.4,42.57,s)
   const mouth=step(3.21,6.1,s)*step(45.44,42.81,s)
   const foot=step(-.156,.12,edge)*step(.698,.08,edge)
   const rise=step(-.032,.38+.2*(pad-.46),edge)
   const fall=step(2.086,.71,edge)
   const shelf=step(10.73,15.46,s)*step(20.3,16.56,s)*step(1.1,2.26,t)
   const leeward=.56+.27*sin(.61*s+2.7*t)+.14*cos(1.81*s-.42*t)
   const bank=(.164+.32*slab+.226*pad+.106*chip+.236*leeward)
   const mass=rise*fall*bank*(t>0?1-.83*narrows:.957)+(.042+.088*grit)*foot
   const planted=step(2,2.95,t)*step(8.82,7.81,t)*step(3.09,1.23,abs(bench))
   const plot=step(1.6,2.22,-t)*step(5.35,4.35,-t)*step(2.79,1.33,abs(granary))
   const spur=max(planted,plot,step(1.31,2.23,t)*step(4.59,3.23,t)*step(2.14,.91,abs(trees)))
   const tread=step(-.35,.2,blade)
   const path=step(1.1,2.32,abs(r))
   const rut=abs(abs(r+.047*sin(.467*s)+.074*(tooth-.5))-.688)
   const wear=step(.207,.045,rut)
   const hard=step(.56,.09,abs(r))
   const scuff=step(.039,.007,abs(rut-.033-.044*(pad-.5)))
   const grain=clamp(.095+.5*hard+.65*tread+.31*(tooth-.5)+.49*(pad-.5)+.21*(chip-.5)-.486*wear)
   const seam=step(6.45,7.19,s)*step(10.58,9.43,s)*step(.19,.734,t)
   // The approach curves towards the runner bed. Two shallow grooves,
   // 578 mm apart like the runners, fill in towards the junction.
   const load=step(3.42,5.08,s)*step(7.43,6.96,s)
   const slide=abs(t-(1.4-.174*(s-7.5)-.094*(max(0,7.15-s)**2)))
   const tracks=load*bell((slide-.289+.016*(pad-.5))/.046)
   const overlap=step(2.68,3.37,s)*step(4.17,3.4,s)
   const approach=step(6.67,3.06,s+.77*slab+.33*tooth)
   // Expose the earlier compacted runner bed without cutting through the
   // junction or making a hard height discontinuity in the walkable strip.
   const h=mix(.181,.148,mask)+overlap*(.009+.004*(tooth-.5))+.014*grain-.013*wear-.006*scuff+.011*(pad-.5)+.005*(grit-.5)
   const pack=mix(h,.161+.016*(pad-.5)+.01*(chip-.5)-.012*bell((bench-.11)/.34),path)
   const snow=mouth*mass*(1-.82*seam)*(1-.775*shelf)*(1-.49*spur)
   const limits=t>0?max(3.94-1.49*narrows,9.12*step(3.84,1.92,abs(bench)),4.85*step(2.56,1.33,abs(trees))):max(4.31,5.644*step(2.87,1.51,abs(granary)))
   const show=min(step(lo,3.014,s),step(L-.38,L-2.61,s),step(limits,limits-.49,abs(t)))
   const z1=z+mix(-.096,pack+snow-.117*seam-.017*tracks+.022*overlap*path,show)
   const smudge=step(-.251,.02,edge)*step(.54,.048,edge)
   const granular=.603-.196*tracks+.125*pad+.127*slab+.083*chip-smudge*(.21+.171*grit)
   const softened=mix(.124,.339,grain**1.26)*(.82+.128*grit+.18*tooth+.064*pad)
   const patch=step(.24,.76,.53*slab+.47*chip)
   const dark=softened*(1-.184*wear)+.038*patch+.033*scuff
   const bright=max(.36*approach,step(-.025,.294,edge+.174*(chip-.5)),seam,path*.88)
   const rgb=[mix(dark*.906,granular*.931,bright),mix(dark*.989,granular*.978,bright),mix(dark*1.061,granular*1.043,bright)]
   const warm=approach*(.66+.23*pad)
   const slush=.153+.1*pad+.127*grit-.115*tracks
   const color=rgb.map((v,j)=>mix(v,slush*(1-.028*j),warm*(1-.93*rise)))
   return {p:[x,y,z1],rgb:color,hard:blade<-.196&&grain<.564,edge,show}
 }
 const path=[entry.slice()]
 for(let i=1;i<=1160;i++){
   const s=mix(s0,hi,i/1160),t=mix(t0,line(s),step(s0,3.33,s))
   const {p}=sample(s,t)
   p[2]=mix(ground(p[0],p[1])+.178,p[2],step(3.46,4.23,s))
   path.push(p)
 }
 const station=lanes.walks.beck.station
 lanes.walks.cedar135={station,path}
 for(const [name,from,to,end] of yards){
   const j=Math.round(1160*(from-s0)/(hi-s0))
   const s=mix(s0,hi,j/1160),start=path[j]
   const branch=[start.slice()]
   for(let i=1;i<=180;i++){
     const k=i/180
     branch.push(sample(mix(s,to,k),mix(line(s),end,k)).p)
   }
   lanes.walks[name]={station,path:branch}
 }
 const pitch=full?.035:low?.116:.072
 // Limit the mesh to the occupied apron rows. The far approaches use
 // a separate envelope so that the inside of the bend cannot fold over.
 const nx=ceil((L-lo)/pitch),ny=ceil(15.16/pitch)
 const pos=[],rgb=[],idx=[],hard=[],dry=[]
 for(let i=0;i<=nx;i++){
   const s=lo+i*pitch,P=frame(s)
   for(let j=0;j<=ny;j++){
     const t=-5.81+j*pitch,k=pos.length/3
     if((t>4.99&&abs(s-27.45)>4.47)||(t>4.03&&s<21)||(t<-4.41&&abs(s-37.26)>3.2)){
       pos.push(...P(clamp(t/4)*4),-12);rgb.push(0,0,0);dry.push(-1);continue
     }
     const q=sample(s,t,P)
     pos.push(...q.p);rgb.push(...q.rgb);dry.push(+q.hard)
     if(!i||!j)continue
     const n=k-ny-1
     if(dry[n-1]<0||dry[n]<0||dry[k-1]<0)continue
     idx.push(n-1,n,k,k,k-1,n-1)
     hard.push(+(dry[n-1]+dry[n]+dry[k]>1),+(dry[k]+dry[k-1]+dry[n-1]>1))
   }
 }
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 mesh.setIndex(idx);mesh.computeVertexNormals()
 const o=new T.Mesh(mesh.toNonIndexed(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 o.name='lane135';o.castShadow=o.receiveShadow=true
 o.geometry.userData.hard29=Uint8Array.from(hard)
 world.add(o);mesh.dispose()
 const tones=[0x8a847a,0x93928a,0x757570,0x56514a,0xb7b9b5,0xd4dce0,0xdbdeda]
 for(let i=0;i<(full?3220:low?313:1110);i++){
   const s=4.81+rand()*39,t=line(s)+(rand()>.5?1:-1)*(.964+rand()*.612)
   const q=sample(s,t),r=.007+.037*rand()**2
   if(q.edge<-.225||q.edge>.216||q.show<.99)continue
   q.p[2]-=r*.239
   lump('grit135',tones[floor(rand()*tones.length)],q.p,r*1.33,r*.64,r*.59,full?6:5)
   info.clods++
 }
 for(const [s,t,tilt,H] of [[14.8,-2.36,.063,1.61],[24.4,1.92,-.081,1.72],[39.34,-1.92,.025,1.48]]){
   const base=ground(...point(s,t)),at=h=>[...point(s+tilt*h,t+.018*h),base+h]
   info.stakes.push(at(H))
   rod('postMetal135',0x52483a,at(0),at(H-.91),.036,8)
   for(let i=0;i<5;i++)rod('postMetal135',i%2?0xe1dfd4:0xa9452c,at(H-.184*(5-i)),at(H-.184*(4-i)),.024,9)
   lump('postSnow135',0xe8eff4,at(H+.012),.044,.042,.034,8)
 }
 flush()
 return info
}

// R1.35. Return around the 586010783 sledge yard. R1.33 window bays,
// ridge and terrain are retained. Carpentry, pump and snow: interpretation.
export function gable135(api){
 const {D,ground,tri,quad,block,rod,flush}=api
 const {PI,hypot,sin,cos,min,max,sqrt,exp,abs,ceil}=Math
 const W='gableWood135',K='gableStone135',M='gableMetal135',S='gableSnow135'
 const h=D.buildings.find(o=>o.id===586010783)
 const floor=ground(...h.center)+.3,low=D.compact,full=D.master128
 const info={classification:'interpretation',id:h.id,seed:1350806,edges:[2,3],bays:3}
 let seed=info.seed
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[Math.floor(random()*a.length)]
 const cedar=[0x674732,0x765034,0x6a4835,0x5b412e,0x5f4130,0x724d35,0x855f41]
 const dark=0x392c25,oak=0x583929,iron=0x393435,ice=0xdfebf5
 const stone=[0x7d786d,0x76736b,0x635f59,0x706c67,0x6a6963]
 function frame(k){
   const a=h.p[k],b=h.p[(k+1)%4]
   const L=hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L
   return {L,P:(x,y,z)=>[a[0]+x*dx-y*dy,a[1]+x*dy+y*dx,floor+z]}
 }
 const {L,P}=frame(3),w=L/3
 const soil=(x,y)=>ground(...P(x,y,0))-floor
 const box=(key,c,...q)=>block(key,c,P,...q)
 const bar=(key,c,p,q,r,n=7,s=r)=>rod(key,c,P(...p),P(...q),r,low?min(n,7):n,s)
 const nail=(x,y,z,r=.009)=>bar(M,0x645147,[x,y-.006,z],[x,y+.006,z],r,6)
 function plank(l,r,z,t,y,c){
   box(W,c,l,r,y-.034,y,z,t)
   const count=full?8:low?1:4
   for(let j=0;j<count;j++){
     const x=l+.006+(r-l-.016)*random(),v=z+(t-z)*.64*random()
     const u=v+(t-z)*(.12+.21*random())
     tri(W,pick([0x442d22,0x513627,0x8e674a]),P(x,y+.0008,v),
       P(x+.003,y+.0008,u),P(x+.005,y+.0008,v+(u-v)*.32))
   }
 }
 // Keep the blind corner itself clear. The south eyebrow stops before
 // the road pinches against the old eave, without touching the sledge.
 {
   const {L,P}=frame(2),a=L*.407,b=L*.723
   block(W,0x593e2e,P,a,b,.012,.147,2.104,2.201)
   block(M,0x554843,P,a-.041,b+.041,.009,.176,2.199,2.234)
   for(let i=0;i<11;i++){
     const x=a+.027+i*(b-a-.054)/10
     block(W,pick(cedar),P,x-.023,x+.023,.055,.148,2.009,2.117)
   }
   const c=L*.625
   for(let i=-5;i<=5;i++){
     const x=c+i*L*.0159
     block(W,pick(cedar),P,x-.012,x+.012,.05,.083,.695,1.995)
   }
   for(const z of [.698,1.398,1.947])
     block(W,oak,P,c-.917,c+.917,.063,.099,z,z+.034)
 }
 // R1.33 gable equation. Continue both slopes to the new bargeboards.
 const angle=h.ridge_deg*PI/180
 const side=x=>{
   const [u,v]=P(x,0,0)
   return -(u-h.center[0])*sin(angle)+(v-h.center[1])*cos(angle)
 }
 const ridge=L*side(0)/(side(0)-side(L))
 const top=x=>3.15+.33*max(0,h.width/2-abs(side(x)))
 const roof=(x,y,z)=>P(x,y,top(x)+z)
 info.ridge=roof(ridge,.41,.42)
 for(let i=0;i<3;i++){
   const l=max(.783,i*w),r=(i+1)*w,c=(i+.5)*w
   // The existing procedural glass spans .114.. .886 of every bay.
   const n=ceil((r-l)/.121)
   for(let j=0;j<n;j++){
     const a=l+(r-l)*j/n,b=l+(r-l)*(j+1)/n
     plank(a,b-.003,.096,.568,.063,pick(cedar))
     plank(a,b-.003,2.035,min(top(a),top(b))-.143,.051,pick(cedar))
   }
   for(let j=0;j<5;j++){
     const a=l+j*(r-l)/5
     box(K,pick(stone),a,a+(r-l)/5-.006,.009,.142,soil(a,.071)-.162,.109)
   }
   for(const z of [.087,2.331,2.718])box(W,dark,l,r,.043,.144,z,z+.114)
   for(const z of [.561,2.001])
     box(W,pick(cedar),max(l,c-w*.411),c+w*.407,.041,.191,z,z+.074)
   for(const s of [-1,1]){
     const a=c+s*w*.386
     if(a<l)continue
     box(W,oak,a-.048,a+.048,.015,.119,.62,2.003)
   }
   for(let j=-4;j<=4;j++){
     const x=c+j*w*.0772
     if(x<l+.015)continue
     box(W,0x755039,x-.012,x+.012,.041,.086,.695,2.002)
   }
   for(const z of [.702,1.413,1.953])box(W,oak,max(l,c-.386*w),c+.386*w,.067,.109,z,z+.037)
   const x=r-.056
   box(W,dark,x-.056,x+.056,.009,.176,.015,top(x)-.096)
   for(const z of [.26,2.36]){
     box(M,iron,x-.06,x+.06,.167,.184,z,z+.064)
     nail(x,.184,z+.031)
   }
 }
 for(const [a,b] of [[.833,ridge],[ridge,L]]){
   block(W,oak,roof,a,b,.075,.436,-.139,.058)
   block(W,0x754f34,roof,a,b,.429,.48,-.115,.033)
   block(M,0x434347,roof,a,b,.074,.491,.024,.094)
   const n=ceil((b-a)/.276)
   for(let j=0;j<n;j++){
     const x=a+(j+.5)*(b-a)/n
     block(W,pick(cedar),roof,x-.04,x+.04,.023,.47,-.218,-.098)
     nail(x,.477,top(x)-.165)
   }
   // Cross-section starts at the old snow edge and closes below the lip.
   const nx=ceil((b-a)*(low?9:full?44:23))
   let prev
   for(let i=0;i<=nx;i++){
     const x=a+i*(b-a)/nx,t=.011*sin(24*x)+.024*cos(5.1*x)+.013*sin(9*x)
     const row=[[.088,.065],[.094,.413],[.158,.427],[.338,.456+t],
       [.465,.421+t],[.523+t,.353+t],[.542+t,.228+t],[.505,.139+t],[.457,.074]]
       .map(([y,z])=>roof(x,y,z))
     if(i)for(let k=1;k<row.length;k++){
       const c=k<5?ice:k<7?0xd4e1eb:0xaebfca
       quad(S,c,prev[k-1],row[k-1],row[k],prev[k])
     }
     if((!i||i===nx)&&abs(x-ridge)>.001)for(let k=1;k<row.length-1;k++)
       tri(S,ice,row[0],row[i?k+1:k],row[i?k:k+1])
     prev=row
   }
 }
 // Recessed loft louvres framed in dark timber, two half-lapped braces.
 const o=ridge
 box(W,0x251f1e,o-.816,o+.816,.047,.09,3.027,3.827)
 for(let i=-8;i<=8;i++){
   const x=o+i*.091
   box(W,pick(cedar),x-.017,x+.017,.088,.157,3.024,3.841)
 }
 for(const z of [3.016,3.781])box(W,oak,o-.894,o+.894,.085,.202,z,z+.081)
 box(W,dark,o-.046,o+.046,.113,.182,2.824,top(o)-.081)
 for(const s of [-1,1]){
   const x=o+s*.819
   box(W,dark,x-.043,x+.043,.067,.171,2.81,top(x)-.106)
   const F=(x,y,z)=>P(o+s*(2.37-1.153*(z-2.798))+x,y,z)
   block(W,oak,F,-.066,.066,.059,.141,2.799,3.926)
   for(const z of [3.057,3.82])nail(x,.205,z,.014)
 }
 // Segmented stone apron with an open, stone-lined drainage run.
 for(let i=0;i<23;i++){
   const x=1.458+i*.295,r=x+.29
   const base=soil(x,.375)
   const reach=x<2.7?.615:.741
   box(K,pick(stone),x,r,.077,reach,base-.162,base+.09+.016*random())
   box(K,0x41444a,x,r,reach,reach+.166,base-.058,base+.024)
   box(K,pick(stone),x,r,reach+.166,reach+.246,base-.128,base+.112)
 }
 // Small cast iron pump set on a stone plinth beside the wash basin.
 // A fixed winter scene. The spout is dry and a broken edge of ice
 // remains just below the rim.
 const x=2.744,y=.764
 const body=0x36554d,rim=0x45675a,patina=0x855d41
 info.pump=P(x,y,.522)
 box(K,0x676863,x-.209,x+.223,.489,1.006,soil(x,y)-.16,.037)
 const collar=(z,h,r,c,s=r)=>bar(M,c,[x,y,z],[x,y,z+h],r,low?9:full?24:16,s)
 collar(.032,.036,.189,iron)
 collar(.067,.093,.162,body,.094)
 collar(.145,.461,.089,body)
 collar(.577,.149,.111,body)
 collar(.718,.117,.086,rim,.058)
 for(const z of [.139,.173,.513,.575,.707,.729]){
   collar(z,.017,z<.55?.102:.121,z===.575?patina:rim)
 }
 for(let j=0;j<6;j++){
   const a=PI*j/3,b=x+.156*cos(a),d=y+.156*sin(a)
   bar(M,patina,[b,d,.062],[b,d,.086],.013)
 }
 // Arched discharge pipe with a thick rolled outlet and a dark recess.
 bar(M,body,[x,y,.638],[x+.366,y,.638],.042,12)
 bar(M,rim,[x+.092,y,.638],[x+.149,y,.638],.057,12)
 let end=[x+.357,y,.638]
 for(let i=1;i<=8;i++){
   const a=PI*.5*i/8,p=[x+.357+.077*sin(a),y,.561+.077*cos(a)]
   bar(M,body,end,p,.042,10);end=p
 }
 bar(M,rim,end,[end[0],y,.493],.043,12,.051)
 bar(M,iron,[end[0],y,.497],[end[0],y,.49],.036,12)
 bar(M,iron,[x,y,.824],[x-.048,y,.967],.018)
 for(const s of [-1,1])bar(M,body,[x-.071,y+.047*s,.654],[x-.218,y+.031*s,.846],.021)
 bar(M,rim,[x+.13,y,1.035],[x-.739,y,.607],.026,7)
 bar(W,0x876144,[x-.693,y,.628],[x-1.001,y,.477],.037,10,.041)
 for(const [a,b] of [[-.216,.866],[-.045,.95]]){
   bar(M,patina,[x+a,y-.057,b],[x+a,y+.057,b],.025,7)
   nail(x+a,y+.059,b,.013)
 }
 const l=2.964,r=4.273,b=.446,f=1.073
 box(K,0x656663,l,r,b,f,soil(l,y)-.154,.031)
 for(const a of [l,r-.103])box(K,0x797871,a,a+.103,b,f,.02,.327)
 for(const d of [b,f-.086])box(K,0x777770,l+.103,r-.103,d,d+.086,.015,.327)
 box(K,0x424e52,l+.102,r-.102,b+.084,f-.084,.026,.188)
 // Chamfered coping around the basin, with a damp band on the inside.
 const course=(t,z)=>{
   const a=l+t,c=r-t,u=b+t,v=f-t,q=.041
   return [[a+q,u],[c-q,u],[c,u+q],[c,v-q],[c-q,v],[a+q,v],[a,v-q],[a,u+q]].map(([x,y])=>P(x,y,z))
 }
 let prev
 for(const [t,z,c] of [[.016,.26,0],[-.016,.273,0x555756],[-.016,.32,0x71706a],
                        [.003,.348,0x878477],[.084,.348,0x969282],[.105,.328,0x77776d],[.105,.184,0x545851]]){
   const row=course(t,z)
   if(prev)for(let i=0;i<8;i++){
     const j=(i+1)%8
     quad(K,c,prev[i],prev[j],row[j],row[i])
   }
   prev=row
 }
 for(let i=0;i<(low?21:full?188:78);i++){
   const x=l+.125+random()*(r-l-.25),z=.045+random()*.216
   const w=.003+.007*random()
   tri(K,pick(stone),P(x-w,f+.0006,z),P(x,f+.0006,z+w*.77),P(x+w,f+.0006,z))
 }
 for(let i=0;i<=26;i++){
   const a=r-.105-.041*i,v=.039+.006*sin(9*i)
   const d=f-.106-.021*cos(i*1.83)-.218-.102*cos(i*.49)
   const row=[P(a,d,.189),P(a,d+v,.2),P(a,f-.102,.193)]
   if(i)for(let j=1;j<3;j++)
     quad(S,j===1?0x718992:0xb6cbd3,prev[j-1],prev[j],row[j],row[j-1])
   prev=row
 }
 // Snow survives on the far rim but has been brushed off below the spout.
 for(let i=0;i<=30;i++){
   const a=r-.028-i*.031,t=sin(i*PI/30)
   const m=.082*t+.009*cos(2*i)
   const row=[[.137,.323],[.116,.349+m*.54],[.055,.349+m],[-.004,.34+m*.54],[-.009,.311]]
     .map(([d,z])=>P(a,b+d,z))
   if(i)for(let j=1;j<5;j++)quad(S,ice,prev[j-1],row[j-1],row[j],prev[j])
   prev=row
 }
 info.thaw=thaw136(api,{L,P,soil})
 flush()
 return info
}

// R1.35. Open carpentry shelter in the gap between the field and the
// rear of 586010784. The whole structure and its use are interpretations.
// Coordinates in ENU metres. The road-facing side is local y=0.
export function shop135(api){
 const {D,ground,tri,quad,block,rod,lump,flush}=api
 const {sin,cos,sqrt,PI,abs,min,max,exp,ceil,hypot}=Math
 const W='shopWood135',M='shopMetal135',K='shopStone135',S='shopSnow135',R='shopRope135'
 const X=-35.23,Y=-531.94,Z=ground(X,Y)+.276,dx=.74,dy=-sqrt(1-dx*dx)
 const F=(x,y,z=0)=>[X+dx*x-dy*y,Y+dy*x+dx*y,Z+z]
 const base=(x,y)=>ground(...F(x,y))-Z
 const plan={classification:'interpretation',seed:1351512,near:586010784,origin:F(0,0),supports:[],trestles:[],shavings:0}
 const low=D.compact,full=D.master128
 let rng=plan.seed
 const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[Math.floor(random()*a.length)]
 const wood=[0x67432a,0x77523e,0x77503b,0x5c3c28,0x6e4532,0x694e37]
 const dark=[0x452a22,0x553826,0x453123,0x5a3825,0x503225,0x59402c]
 const cut=[0xa77546,0x98603f,0xbe915e,0xa8754a,0xc59865,0xac7744]
 const stone=[0x5d554d,0x62584f,0x776a5d,0x6a645e]
 const rust=0x6b4937,iron=0x372f2a,ice=0xe0e9f2
 const box=(key,c,...q)=>block(key,c,F,...q)
 const bar=(key,c,p,q,r,n=6,s=r)=>rod(key,c,F(...p),F(...q),r,low?min(5,n):n,s)
 const pin=(x,y,z,r=.011)=>bar(M,rust,[x,y-.005,z],[x,y+.012,z],r,6)
 const dab=(x,y,z,w,d,t)=>lump(S,ice,F(x,y,z),w,d,t,low?6:9)
 // Dry-laid pads follow the local slope. The timber frame is level.
 for(const x of [-2.207,0,2.207]){
   for(const y of [.153,1.303,2.453]){
     const g=base(x,y)
     plan.supports.push(F(x,y,g))
     box(K,pick(stone),x-.146,x+.146,y-.146,y+.146,g-.181,-.126)
     box(K,0x857867,x-.124,x+.124,y-.125,y+.125,-.132,-.095)
   }
   box(W,pick(dark),x-.084,x+.084,.052,2.553,-.102,-.043)
 }
 for(let i=0;i<17;i++){
   const y=.013+i*.151
   box(W,pick(wood),-2.332,2.332,y,y+.147,-.053,0)
   if(!low)for(const u of [-2.073,-.044,.044,2.073])bar(M,rust,[u,y+.081,-.008],[u,y+.081,.001],.006,5)
 }
 box(W,0x4c3021,-2.337,2.337,.007,.084,-.139,-.016)
 for(const x of [-2.207,2.207]){
   for(const y of [.153,1.303,2.453]){
     box(W,pick(dark),x-.081,x+.081,y-.084,y+.084,-.02,2.42)
     box(M,iron,x-.084,x+.084,y-.088,y+.088,.034,.098)
     pin(x,y-.092,.062)
     const P=(u,v,t)=>F(x-Math.sign(x)*u,y+v,1.722+u+t)
     block(W,0x754b2f,P,.054,.591,-.064,.064,-.074,.089)
   }
   for(const z of [.058,.948,1.9,2.301])box(W,pick(dark),x-.072,x+.072,.034,2.535,z,z+.104)
   for(let j=0;j<16;j++){
     const y=.046+j*.154
     box(W,pick(wood),x-.027,x+.027,y,y+.147,.123,j<5?.949:1.923)
   }
   for(let k=0;k<6;k++){
     const y=.283+k*.092
     box(W,0x573928,x-.024,x+.024,y,y+.034,1.049,1.913)
   }
 }
 for(let j=0;j<31;j++){
   const x=-2.24+j*.144
   box(W,pick(dark),x,x+.141,2.496,2.561,.032,2.213)
 }
 for(const v of [.061,.793,1.986,2.294])box(W,pick(wood),-2.254,2.254,2.411,2.514,v,v+.117)
 for(const y of [.146,1.298,2.464]){
   box(W,pick(dark),-2.393,2.393,y-.093,y+.093,2.244,2.427)
   for(const x of [-1.6,-.81,0,.81,1.6]){
     const t=!x?.091:.056
     box(W,pick(wood),x-t,x+t,y-.069,y+.069,2.413,3.389-abs(x)*.443)
   }
   for(const x of [-2.207,-1.6,-.81,0,.81,1.6,2.207])pin(x,y-.097,2.328,.018)
 }
 // Open front gable, paired rafters, purlins and folded dark metal roof.
 const roof=(x,y,t)=>F(x,y,3.515-.448*abs(x)+t)
 for(const side of [-1,1]){
   const P=(u,y,z)=>roof(side*u,y,z)
   for(const x of [.049,.825,1.635,2.24]){
     const z=3.354-.448*x
     box(W,pick(dark),side*x-.063,side*x+.063,-.536,2.838,z-.118,z+.031)
   }
   for(let i=0;i<=12;i++){
     const y=-.539+.277*i
     block(W,pick(wood),P,.012,2.661,y-.036,y+.036,-.129,-.034)
   }
   for(let k=0;k<16;k++)block(W,pick(dark),P,.019+.166*k,.182+.166*k,-.596,2.852,-.038,.017)
   block(M,0x423e38,P,0,2.713,-.624,2.889,.016,.047)
   for(let j=0;j<9;j++){
     const y=-.55+.415*j
     block(M,0x554d42,P,.041,2.732,y-.008,y+.008,.043,.081)
   }
   for(const y of [-.608,2.835])block(W,0x5a3520,P,0,2.736,y-.042,y+.042,-.205,.043)
   block(M,0x34302b,P,2.688,2.734,-.663,2.884,-.114,.061)
   const n=full?118:low?32:66,m=full?76:low?17:36
   let last
   for(let j=0;j<=n;j++){
     const t=j/n
     const row=[]
     for(let k=0;k<=m;k++){
       const u=k/m,x=u*(2.727+.042*sin(20*t)+.028*cos(13*t))
       const y=-.683+3.578*t+.027*sin(13*x+5*t)+.033*cos(16*t-5*x)
       const h=.266+.124*(1-u)+.043*sin(8*t+2*x)+.021*cos(5*x-13*t)
         +.052*cos(x*3.1)*sin(21*t)*u+.056*side*u
       const drop=.099*(u**11+(2*t-1)**14)
       row.push(P(x,y,h+.068-drop))
     }
     if(last){
       for(let k=1;k<=m;k++)quad(S,ice,last[k-1],last[k],row[k],row[k-1])
       const edge=p=>[p[0],p[1],Z+3.489-.448*abs((p[0]-X)*dx+(p[1]-Y)*dy)]
       quad(S,0xc2cfda,last[m],edge(last[m]),edge(row[m]),row[m])
       quad(S,0x95a6b0,edge(last[m]),P(2.643,-.62+3.487*(j-1)/n,.033),P(2.643,-.62+3.487*t,.033),edge(row[m]))
     }
     if(!j||j===n){
       const face=s=>row.map((p,k)=>{
         const x=abs((p[0]-X)*dx+(p[1]-Y)*dy),y=(p[1]-Y)*dx-(p[0]-X)*dy
         return P(x,y+(j?-1:1)*(.04*s*s-.017*sin(PI*s)),.037+(p[2]-Z-3.552+.448*x)*(1-s))
       })
       let edge=row
       for(const s of [.42,.78,1]){
         const next=face(s)
         for(let k=1;k<=m;k++)quad(S,s===1?0xc0cddd:0xd9e5ee,edge[k-1],edge[k],next[k],next[k-1])
         edge=next
       }
     }
     last=row
   }
 }
 box(W,0x573926,-.105,.105,-.675,2.88,3.166,3.392)

 // A pair of trestles, one live-edge plank and two wooden screw clamps.
 for(const x of [-.611,1.399]){
   plan.trestles.push(F(x,.962))
   for(const side of [-1,1]){
     const leg=(u,v,t)=>F(x+u,.962+v+side*(.372-.354*t),t)
     block(W,pick(wood),leg,-.053,.053,-.037,.037,0,.699)
     block(M,rust,leg,-.056,.056,-.04,.04,.021,.049)
     const stay=(u,v,t)=>F(x-Math.sign(x)*u,.962+v,.697-.947*u+t)
     block(W,pick(wood),stay,.044,.391,-.031,.031,-.04,.037)
   }
   box(W,pick(wood),x-.054,x+.054,.586,1.339,.243,.317)
   box(W,pick(cut),x-.082,x+.082,.554,1.382,.649,.753)
   pin(x,.551,.712)
 }
 box(W,0x684834,-.633,1.471,.919,1.019,.591,.657)
 const edge=(x,y,t)=>F(x,.92+y*(.319+.023*sin(7*x)+.011*cos(14*x)),.752+t)
 for(let j=0;j<39;j++){
   const x=-1.173+j*.078
   const c=0xb48257
   quad(W,c,edge(x,-1,.094),edge(x+.078,-1,.094),edge(x+.078,1,.094),edge(x,1,.094))
   quad(W,0x5f3b26,edge(x,-1,0),edge(x,-1,.094),edge(x+.078,-1,.094),edge(x+.078,-1,0))
   quad(W,0x533321,edge(x,1,0),edge(x,1,.094),edge(x+.078,1,.094),edge(x+.078,1,0))
 }
 box(W,0x97683c,-1.177,1.871,.643,1.196,.751,.838)
 for(const x of [-1.17,1.866])box(W,0x97683c,x-.008,x+.008,.594,1.243,.752,.845)
 for(const x of [-.924,1.697]){
   box(M,iron,x-.021,x+.021,.493,.539,.648,1.035)
   for(const z of [.685,.991])box(W,0x7d5031,x-.044,x+.044,.479,.729,z,z+.036)
   bar(M,0x78594b,[x,.687,.849],[x,.687,1.111],.019,9)
   bar(W,pick(cut),[x-.098,.687,1.092],[x+.098,.687,1.092],.017,7)
   bar(M,iron,[x,.687,.844],[x,.687,.869],.041,12)
   if(!low)for(let k=0;k<12;k++)bar(M,iron,[x,.687,.873+.009*k],[x,.687,.877+.009*k],.023,8)
 }
 // Japanese-style block plane, a marking gauge and curled shavings.
 const plane=(u,v,t)=>F(.262+u*.978-v*.207,.908+v*.978+u*.207,.846+t)
 block(W,0xb77237,plane,-.179,.179,-.055,.055,0,.076)
 block(W,0x793f21,plane,-.179,.179,-.055,.055,.001,.012)
 const ironBed=(u,v,t)=>plane(u+.56*t,v,t)
 block(M,0x352f28,ironBed,-.038,-.014,-.044,.044,.062,.157)
 block(W,0x66402a,ironBed,-.068,-.042,-.043,.043,.063,.133)
 rod(M,iron,plane(-.006,-.061,.063),plane(-.006,.061,.063),.008,6)
 box(W,0xd3a26d,.783,1.245,.99,1.021,.847,.883)
 box(W,0xa67649,1.052,1.109,.899,1.146,.848,.921)
 box(W,0x503225,1.063,1.087,.987,1.014,.917,.959)
 for(let i=0;i<(full?117:low?18:62);i++){
   const x=i<12?-.28+.353*random():-.34+1.549*random()
   const y=i<12?.875+.214*random():.124+.342*random()
   const z=i<12?.846:0,t=random()*2*PI,w=.004+.012*random(),r=.006+.013*random()
   const curl=(u,v)=>{
     const q=u*2.445*PI,d=.117*u+r*cos(q)
     return F(x+d*cos(t)-v*sin(t),y+d*sin(t)+v*cos(t),z+.001+r*(1+sin(q)))
   }
   const count=low?7:full?22:14,c=pick(cut)
   for(let j=0;j<count;j++)quad(W,c,curl(j/count,-w),curl(j/count,w),curl((j+1)/count,w),curl((j+1)/count,-w))
   plan.shavings++
 }
 // Long stock stands against the closed end. Individual short lengths
 // are sorted on cantilever brackets beside the two measuring squares.
 for(let k=0;k<9;k++){
   const x=-2.004+.161*k,y=.397+.599*random(),height=1.44+random()*.684
   const lean=(u,v,t)=>F(x+u+.06*t,y+v+(.521-.18*y)*t,t)
   block(W,pick(wood),lean,-.068,.068,-.027,.027,0,height)
   block(W,pick(cut),lean,-.066,.066,-.025,.025,height,height+.002)
 }
 box(W,pick(dark),-2.116,-.801,.331,.422,.024,.123)
 for(const x of [-.661,.402,1.376]){
   box(W,pick(wood),x-.059,x+.059,2.284,2.411,.025,2.062)
   for(const z of [.225,.753,1.38]){
     box(W,pick(wood),x-.041,x+.041,1.87,2.421,z,z+.064)
     bar(M,iron,[x,2.317,z-.156],[x,1.922,z+.013],.016)
   }
 }
 for(const z of [.287,.815,1.442]){
   for(let j=0;j<4;j++)for(let k=0;k<(j===3?2:3);k++){
     const y=1.952+k*.108
     box(W,pick(wood),-.84-random()*.293,1.5+random()*.356,y,y+.102,z+.061*j,z+.06+.061*j)
   }
 }
 for(const x of [-1.598,1.578]){
   box(M,rust,x-.047,x+.047,2.228,2.439,1.964,1.993)
   box(W,pick(cut),x-.049,x+.047,2.172,2.227,1.481,2.059)
   box(W,pick(cut),x-.049,x+.328,2.172,2.227,1.482,1.561)
   for(let i=0;i<19;i++)box(M,iron,x-.05,x-(i%4?.034:.011),2.17,2.173,1.591+i*.024,1.594+i*.024)
 }
 // Hanging laminated hoops with two lashings at the suspension point.
 for(let j=0;j<3;j++){
   const x=-1.701+.196*j,z=1.587-.072*j,y=.239+.029*j,r=.334-.017*j
   bar(R,0x956f49,[x,y,2.298],[x,y,z+r-.034],.009,5)
   const Q=(u,v,t)=>F(x+(r+v)*cos(u),y+t,z+(r+v)*sin(u))
   const count=low?26:full?69:44
   for(let k=0;k<count;k++)block(R,j===1?0x9c6a37:0xb48041,Q,k*PI*2/count,(k+1)*PI*2/count,-.012,.013,-.012,.012)
   for(const t of [1.54,4.474])for(let k=0;k<4;k++)
     block(R,0x4c3525,Q,t+.024*k,t+.024*k+.016,-.016,.018,-.015,.015)
 }

 // Coved drifts on the two outer walls. Leave the central approach for
 // the connected walkway and taper the far corner before the field ridge.
 const smooth=(a,b,t)=>{const u=max(0,min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
 const nx=full?164:low?52:98,ny=full?114:low?30:62
 let last
 for(let k=0;k<=ny;k++){
   const y=-.672+3.872*k/ny,row=[]
   for(let j=0;j<=nx;j++){
     const x=-3.193+6.386*j/nx
     const g=base(x,y)
     const edge=max(abs(x)-2.28,y-2.51)
     const d=max(edge,abs(y-1.26)-1.281)
     const profile=.459+.114*sin(2.27*x+1.159*y)+.058*cos(4.37*y+x)+.027*sin(17*x+13*y)
     const margin=smooth(3.193,2.77,abs(x))*smooth(3.196,2.756,y)*smooth(-.669,-.15,y)
     const mask=smooth(-.226,.095,edge)*smooth(-.137,.029,d)
     const cut=smooth(-2.324,-1.23,x)*smooth(2.271,1.64,x)*smooth(.13,-.292,y)
     const z=g-.116+margin*(1-cut)*mask*(profile+.231+.085*sin(7*x)*cos(y*8))
     row.push(F(x,y,z))
     if(k&&j&&!(abs(x)<1.952&&y<2.117))
       quad(S,ice,last[j-1],row[j-1],row[j],last[j])
   }
   last=row
 }
 for(const s of [-1,1])for(let i=0;i<27;i++){
   const x=s*(2.118-.024*i)
   dab(x,.033+.028*sin(2*x),.009,.068,.093,.019+.042*(1-i/27)+.013*sin(i*.46))
 }
 flush()
 return plan
}

// R1.35. Interpreted raised winter store and field hurdle, ENU metres.
// No footprint for this store was surveyed. The lane, DEM, field corner
// and nearby 236248625 are existing constraints in the R1.34 snapshot.
export function grain135(api){
 const {ground,D,block,rod,lump,quad,tri,flush}=api
 const {sin,cos,hypot,PI,min,max,abs,ceil}=Math
 const W='grainWood135',M='grainMetal135',K='grainStone135',R='grainRope135',S='grainSnow135'
 const full=D.master128,low=D.compact
 const report={classification:'interpretation',seed:1351412,origin:236248806,bales:0,treads:[],stakes:0}
 let state=report.seed
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[Math.floor(rand()*a.length)]
 const oak=[0x644733,0x563e32,0x674737,0x735441,0x5d4434,0x73513a]
 const cedar=[0x875d40,0x805a42,0x986e48,0x8e674a,0x795737]
 const rush=[0xb8975a,0xd4b880,0x996c3c,0xa98350,0xcca466]
 const dark=0x422f26,iron=0x423e3d,rope=0x796343,ice=0xe5eff6
 const axis=D.roads.find(o=>o.id===report.origin).p
 const [x,y]=axis[16],a=axis[19][0]-x,b=axis[19][1]-y,len=hypot(a,b)
 const dx=a/len,dy=b/len
 // s increases west along the lane and d increases left, into the plot.
 const F=(s,d,z)=>[x+dx*s-dy*d,y+dy*s+dx*d,z-5.11]
 const soil=(s,d)=>ground(...F(s,d,0))+5.11
 const box=(k,c,...p)=>block(k,c,F,...p)
 const bar=(k,c,p,q,r,n=6,s=r)=>rod(k,c,F(...p),F(...q),r,low?min(5,n):n,s)
 const snow=(s,d,z,u,v,h)=>lump(S,ice,F(s,d,z),u,v,h,low?6:9)
 const pin=(s,d,z)=>bar(M,iron,[s,d+.009,z],[s,d-.006,z],.014,7)
 report.approach=F(6.9,5.03,0)
 report.corners=[[5.1,6.75],[9.75,6.75],[9.75,10.97],[5.1,10.97]].map(([s,d])=>F(s,d,.68))
 // Granite pads and open ventilated undercroft. Fit each pier separately.
 for(const s of [5.21,6.41,7.63,8.74,9.64]){
   for(const d of [6.127,8.71,10.793]){
     const z=soil(s,d)
     box(K,pick([0x776b5c,0x776f64,0x696159]),s-.167,s+.167,d-.154,d+.154,z-.106,z+.218)
     box(W,dark,s-.091,s+.091,d-.107,d+.107,z+.179,.569)
     if(d<7||s===5.21||s===9.64)snow(s,d,z+.159,.243,.218,.14)
   }
   box(W,dark,s-.072,s+.072,5.924,11.027,.466,.611)
 }
 for(let i=0;i<32;i++){
   const s=5.01+i*.151
   box(W,pick(cedar),s,s+.146,5.898,11.05,.594,.68)
   for(const d of [6.081,6.638])bar(M,iron,[s+.08,d,.673],[s+.08,d,.683],.009)
 }
 for(let j=0;j<3;j++){
   const d=5.03+j*.29,z=.17*(j+1)
   box(W,pick(cedar),6.12,7.68,d,d+.288,z-.082,z)
   for(const s of [6.254,7.543]){
     box(K,0x756d62,s-.114,s+.114,d+.037,d+.264,soil(s,d)-.061,z-.082)
     bar(M,iron,[s,d+.107,z-.01],[s,d+.107,z+.002],.013)
     snow(s+Math.sign(s-6.9)*.103,d+.137,z+.018,.081,.139,.043)
   }
   report.treads.push(F(6.9,d,z))
 }
 report.treads.push(F(6.9,5.898,.68))
 // Tongue-and-groove side walls, open ventilation band and solid rear.
 for(const s of [5.1,9.75]){
   for(const d of [6.75,8.86,10.97]){
     box(W,dark,s-.094,s+.094,d-.099,d+.099,.66,3.546)
     box(M,iron,s-.099,s+.099,d-.105,d+.105,.755,.806)
   }
   for(let j=0;j<26;j++){
     const d=6.75+j*.1623
     box(W,pick(oak),s-.049,s+.049,d,d+.159,.673,2.573)
     box(W,pick(cedar),s-.061,s+.061,d,d+.032,2.56,3.388)
   }
   for(const z of [.728,2.515,3.31])box(W,dark,s-.081,s+.081,6.642,11.07,z,z+.104)
   for(const d of [6.75,10.97])bar(W,0x64452f,[s,d,2.37],[s,8.86,1.08],.066,5)
 }
 const center=7.425
 const roof=s=>5.474-.813*abs(s-center)
 for(let j=0;j<29;j++){
   const s=5.105+j*.16
   box(W,pick(oak),s,s+.162,10.917,11.019,.669,roof(s+.08))
   box(W,pick(cedar),s,s+.155,6.735,6.824,2.986,roof(s+.08))
   if(j===0||j>23)box(W,pick(oak),s,s+.159,6.763,6.819,.677,3.036)
 }
 for(const s of [5.332,8.954])box(W,dark,s-.089,s+.089,6.617,6.846,.656,3.421)
 box(W,dark,4.981,9.874,6.593,6.847,2.926,3.125)
 box(M,iron,4.979,9.837,6.549,6.621,2.855,2.918)
 // Two shutters run on the front rail. One is drawn back over the
 // stored bales, leaving an unobstructed line through the centre.
 for(const [l,w] of [[5.008,.879],[8.614,1.185]]){
   box(W,dark,l,l+w,6.574,6.644,.704,2.838)
   for(let j=0;j<8;j++){
     const s=l+j*w/8,c=pick(cedar)
     box(W,c,s,s+w/8-.005,6.543,6.588,.73,2.819)
     if(!low)for(let k=0;k<(full?8:3);k++){
       const x=s+.012+rand()*(w/8-.028),z=.763+rand()*1.41
       quad(W,k%2?0x624330:0xb78b64,F(x,6.542,z),F(x+.003,6.542,z),
           F(x+.006,6.542,z+.371),F(x+.004,6.542,z+.412))
     }
   }
   for(const z of [.84,1.416,2.594]){
     box(W,0x54382a,l,l+w,6.49,6.548,z,z+.098)
     for(const x of [l+.066,l+w-.066])pin(x,6.49,z+.047)
   }
   for(const x of [l+.108,l+w-.108]){
     box(M,iron,x-.038,x+.038,6.509,6.551,2.677,2.948)
     bar(M,0x72594d,[x,6.555,2.927],[x,6.477,2.927],.064,10)
     pin(x,6.477,2.927)
   }
   const x=l<7?l+w-.123:l+.123
   for(const z of [1.617,1.908])bar(M,iron,[x,6.56,z],[x,6.445,z],.016)
   bar(M,iron,[x,6.445,1.599],[x,6.445,1.926],.021)
 }
 // Slatted loft vent, tie beam and exposed rafter ends under the rake.
 box(W,dark,6.664,8.184,6.661,6.739,3.541,4.468)
 for(let j=0;j<14;j++){
   const s=6.683+.109*j
   box(W,pick(cedar),s,s+.042,6.593,6.668,3.592,4.423)
 }
 for(const z of [3.509,4.387])box(W,0x604230,6.58,8.28,6.57,6.68,z,z+.094)
 for(const s of [5.216,6.343,8.507,9.634]){
   box(W,0x583f30,s-.05,s+.05,6.64,6.736,3.122,roof(s))
   bar(W,dark,[s,6.717,2.993],[s,6.038,roof(s)-.15],.055)
 }
 for(let i=0;i<=12;i++){
   const s=4.816+i*.435
   box(W,pick(oak),s-.065,s+.065,5.978,11.581,roof(s)-.164,roof(s))
 }
 for(const s of [4.685,10.165]){
   for(const d of [6.011,11.497])
     bar(W,dark,[s,d,roof(s)-.097],[center,d,roof(center)-.097],.104,6)
   const row=[F(s,6,roof(s)),F(center,6,roof(center)),F(center,11.541,roof(center)),F(s,11.541,roof(s))]
   quad(W,0x4e3b2b,...(s<center?row:row.reverse()))
 }
 // Continuous snow sheet. Round the rake and eave edges separately,
 // returning the underside below the roof plane to avoid floating lips.
 const nx=full?95:low?30:58,ny=full?83:low?24:49
 const edge=[[-.115,.037],[-.139,.165],[-.119,.303],[-.053,.397]]
 const knots=n=>[...edge,...Array.from({length:n+1},(_,j)=>[j/n,.464]),...edge.slice().reverse()]
 const range=(k,n,w)=>k<4?edge[k][0]:k>n+4?w-edge[n+8-k][0]:(k-4)*w/n
 const tx=knots(nx),ty=knots(ny)
 let prev
 for(let j=0;j<ty.length;j++){
   const d=6+range(j,ny,5.541),row=[]
   for(let i=0;i<tx.length;i++){
     const s=4.685+range(i,nx,5.48)
     const f=min(tx[i][1],ty[j][1])
     const h=.98+.156*sin(2.91*s+.54*d)+.066*cos(5.41*d-s)+.053*sin(14*d+6*s)+.018*cos(27*s-16*d)
     const x=s+.024*sin(6.4*d+s)+.009*cos(16*d)
     const y=d+.018*cos(9.6*s+d)+.008*sin(19*s)
     const z=roof(max(4.685,min(10.165,x)))+h*f-.063
     row.push(F(x,y,z))
     if(i&&prev)quad(S,f<.20?0xb5c9d5:f<.36?0xd4e1eb:ice,prev[i-1],prev[i],row[i],row[i-1])
   }
   prev=row
 }
 // Cylindrical straw-wrapped bales laid on their sides. Staves and
 // tightened hoops follow the same bulging profile as the woven ends.
 function bale(x,d,z,r,t){
   const n=low?14:full?44:25
   const skin=(a,u,w=1)=>[x+r*w*cos(a),d+t*u,z+r*w*sin(a)]
   const section=[[0,.812],[.072,.937],[.25,.991],[.58,1],[.906,.94],[1,.849]]
   const col=pick(rush)
   let last
   for(let j=0;j<=n;j++){
     const a=j*PI*2/n
     const p=section.map(([u,w])=>F(...skin(a,u,w+.011*sin(8*a+x))))
     if(j){
       const tint=j%4===0?0x946d3b:j%3===0?0xb88945:col
       for(let i=1;i<p.length;i++)quad(R,tint,last[i-1],last[i],p[i],p[i-1])
       tri(R,tint,F(x,d,z),last[0],p[0])
       tri(R,col,F(x,d+t,z),p.at(-1),last.at(-1))
     }
     last=p
   }
   for(const [u,w] of [[.103,.956],[.51,1.012],[.882,.96],[-.011,.777]]){
     const num=low?13:full?26:19
     for(let j=0;j<num;j++)bar(R,rope,skin(j*2*PI/num,u,w),skin((j+1)*2*PI/num,u,w),.012,4)
   }
   for(let k=0;k<6;k++){
     const a=k*PI/3+.16
     bar(R,0xd2b074,[x,d-.014,z],skin(a,-.009,.798),.011,4)
   }
   report.bales++
 }
 for(let layer=0;layer<3;layer++)for(let j=0;j<4-layer;j++)
   bale(6.17+(j+.5*layer)*.649,7.376+.055*rand(),.999+.553*layer,.313,.829)
 for(let j=0;j<3;j++)bale(7.989+.608*j,5.977,.977,.289,.487)
 // Flat straw bands at the loading lip and snow pushed against its ends.
 for(const s of [5.296,9.49]){
   for(let j=0;j<5;j++)snow(s+.123*sin(j*4),5.978+j*.119,.716,.227,.159,.073+.056*rand())
   for(let j=0;j<10;j++){
     const x=s+.587*sin(j*.705),d=5.751+.337*cos(j*.705)
     snow(x,d,soil(x,d)+.233,.431,.384,.209+.143*rand())
   }
 }
 // Woven hurdle follows the northern bank up to the field corner at
 // [-47.49,-539.419]. Alternating willow rods weave around split stakes.
 const field=D.fields.find(o=>o.p.some(([u,v])=>hypot(u+47.49,v+539.419)<.01))
 const [corner,back]=[field.p[0],field.p.at(-1)]
 const local=([u,v])=>[(u-x)*dx+(v-y)*dy,(x-u)*dy+(v-y)*dx]
 const [s0,d0]=local(corner),[s1,d1]=local(back)
 const hedge=(s,t=0)=>d0+(s-s0)*(d1-d0)/(s1-s0)+t
 const width=.631
 for(let j=0;j<=8;j++){
   const s=s0-j*width,d=hedge(s),z=soil(s,d)
   bar(W,pick(oak),[s,d,z-.19],[s+.035*sin(7*j),d,z+1.15+.12*rand()],.051,7,.035)
   snow(s,d,z+.174,.294,.306,.237)
   report.stakes++
 }
 for(let k=0;k<17;k++){
   let last
   const n=low?24:full?72:40
   for(let j=0;j<=n;j++){
     const u=j/n*8,s=s0-width*u,d=hedge(s,.059*cos((u+k)*PI))
     const z=soil(s,d)+.267+k*.042+.023*sin(3*s)+.009*cos(s*13+k)
     const p=[s,d,z]
     if(last)bar(W,k%3?0x795740:0x9b7856,last,p,.021,4)
     if(k===16&&(j%ceil(n/30)===0))snow(s,d,z+.048,.153,.113,.09+.027*sin(s*4))
     last=p
   }
 }
 report.fieldCorner=corner
 flush()
 return report
}

// Cleared passage to the wash basin. Frozen drip line and loose snow are
// interpretation. No extra water source and no changes to the step kernel.
export function thaw136(api,frame){
 const {D,T,world,rod,tri,flush}=api
 const {L,P,soil}=frame
 const {exp,min,max,cos,sin,abs,sqrt,floor}=Math
 const clamp=t=>max(0,min(1,t)),ease=t=>clamp(t)**2*(3-2*clamp(t))
 const bell=x=>exp(-x*x)
 const hash=(i,j)=>{let h=Math.imul(i,23173)^Math.imul(j,43717)^1361215;h=Math.imul(h^h>>>15,0x85ebca6b);return ((h^h>>>13)>>>0)/4294967296}
 const noise=(x,y)=>{
   const i=floor(x),j=floor(y),u=ease(x-i),v=ease(y-j)
   return ((1-u)*hash(i,j)+u*hash(i+1,j))*(1-v)+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))-.5
 }
 const fine=D.master128,low=D.compact
 const n=fine?532:low?112:264,m=fine?103:low?23:52
 const pos=[],col=[],idx=[]
 // Rounded lobes wrapped around the basin ends. Taper the ground contact
 // into the existing snowfield instead of a band of discrete edge colours.
 for(let i=0;i<=n;i++){
   const a=1.451+(L-1.451)*i/n
   const edge=ease(min((a-1.451)*2.65,(L-a)*2.15))
   const reach=1.16+ease((a-2.7)*1.3)*.51+.21*noise(a*2,0)+.078*noise(a*7,1)
   for(let j=0;j<=m;j++){
     const v=j/m,d=.025+(reach-.025)*v
     const roll=noise(a*2.7,d*2.9),grain=noise(a*13,d*11),pearl=noise(a*34,d*35)
     const outer=abs(a-3.48)+.18*roll+.09*grain+.21*(1-v)
     const clear=ease((outer-.81)/.64)
     const wind=.494+.098*cos(4*a+v*3)+.133*roll+.042*grain+.014*pearl
     const rim=bell((a-4.45)/.398)*bell((d-.85)/.48)+.79*bell((a-2.345)/.31)*bell((d-.91)/.39)
     const toe=bell((d-1.09)/.17)*ease((abs(a-3.56)-.33)*2.35)
     const h=(.17+(wind-.17)*clear)*sqrt(1-v**3)+.16*rim+.106*toe-.067*bell((v-.207)/.108)
     const z=soil(a,d)-.067+edge*h
     pos.push(...P(a,d,z))
     const shadow=.19*bell((d-.13)/.24)+.17*bell((a-4.37)/.14)+.13*bell((a-2.45)/.17)
     const c=.702+.098*roll+.061*grain+.028*pearl+.075*clear-shadow-.212*ease((v-.62)/.37)
     col.push(c*.913,c*.984,c*1.075)
     if(i&&j){
       const k=i*(m+1)+j,l=k-m-1
       idx.push(l-1,k-1,k,l-1,k,l)
     }
   }
 }
 const g=new T.BufferGeometry()
 for(const [name,arr] of [['position',pos],['color',col]])g.setAttribute(name,new T.Float32BufferAttribute(arr,3))
 g.setIndex(idx);g.computeVertexNormals()
 const mesh=new T.Mesh(g.toNonIndexed(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 mesh.name='sillSnow136';mesh.castShadow=mesh.receiveShadow=true
 world.add(mesh);g.dispose()
 // Fresh fractures in the basin ice and a few thin drops on the cold rim.
 const ice='rimIce136',count=low?8:fine?31:18
 for(let k=0;k<count;k++){
   const a=3.35+.73*(k+.12+.68*hash(k,11))/count
   const b=1.075+.008*hash(k,93),r=.007+.011*hash(k,23)
   const z=.326-.04*hash(k,99)-.108*hash(k,26)**3
   rod(ice,0xaac6d0,P(a,b-.008,.334),P(a+.004,b,z),r,low?5:9,r*.075)
 }
 for(let i=0;i<6;i++){
   const a=3.15+.12*hash(i,6),b=.692+.144*hash(i,7)
   const x=3.29+.48*hash(i,8),y=.569+.32*hash(i,9)
   tri(ice,0x9aafb1,P(a,b,.19),P(x,y,.19),P(x-.016,y+.006,.19))
 }
 flush()
 return {seed:1361215,classification:'interpretation',drips:count,apron:n*m*2}
}

// 2026-12-15. OSM node shared by 236248806, 34320766 and 236248795.
// Local chainage starts at the node, positive offset is left in each direction.
// Snow, yard thresholds, grille and frosted mirror are winter interpretations.
export function junction136(api,lanes){
 const {D,T,world,unit,vec,ground,lump,flush,rod,block,quad}=api
 const {floor,ceil,hypot,sin,cos,min,max,abs,exp,sqrt,PI}=Math
 const clamp=t=>max(0,min(1,t)),ease=t=>clamp(t)**2*(3-2*clamp(t))
 const step=(a,b,x)=>ease((x-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t
 const seed=1361215,full=D.master128,low=D.compact
 let state=seed
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 function lattice(x,y){
   let a=Math.imul(x,321317)+Math.imul(y,2134219)+seed|0
   a=Math.imul(a^(a>>>13),0x7feb352d)
   a=Math.imul(a^(a>>>16),0x846ca68b)
   return ((a^(a>>>15))>>>0)/4294967296
 }
 function noise(x,y){
   const i=floor(x),j=floor(y),u=ease(x-i),v=ease(y-j)
   return mix(mix(lattice(i,j),lattice(i+1,j),u),mix(lattice(i,j+1),lattice(i+1,j+1),u),v)
 }
 const ids=[236248806,34320766,236248795]
 const [E,S,N]=ids.map(id=>D.roads.find(r=>r.id===id))
 const node=E.p.at(-1),start=lanes.walks.cedar135.path.at(-1)
 if([S.p.at(-1),N.p[0]].some(q=>hypot(...vec(node,q))>.001)||[E,S,N].some(r=>r.width!==3.7))
   throw Error('OSM fork changed')
 const U=unit(vec(node,S.p.at(-18))),V=unit(vec(node,N.p[14])),W=unit(vec(node,E.p[9]))
 const P=([a,b],s,d)=>[node[0]+s*a-d*b,node[1]+s*b+d*a]
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0]
 const info={classification:'interpretation',ids,node,seed,paths:{},clods:0,stakes:[],drains:[]}
 const bell=t=>exp(-t*t)
 const narrow=s=>step(12.1,17.4,s)
 const track=s=>.088*sin(s*.46)-.53*narrow(s)
 const shift=v=>-.067*sin(v*.41)
 const sMin=(a,b,k)=>min(a,b)-.25*k*clamp(1-abs(a-b)/k)**2
 // The path starts exactly on the previous station. A circular fillet keeps
 // the turn rate continuous to within a single sampling step at both joins.
 const w=unit(vec(node,start.slice(0,2))),tangent=hypot(...vec(node,start.slice(0,2)))
 function arc(axis){
   const theta=Math.acos(-dot(w,axis)),sign=Math.sign(-cross(w,axis))
   const r=tangent/Math.tan(theta*.5)
   const [cx,cy]=P(w,tangent,-sign*r)
   const a=start[0]-cx,b=start[1]-cy
   return {
     point:t=>[cx+a*cos(theta*t)-sign*b*sin(theta*t),cy+b*cos(theta*t)+sign*a*sin(theta*t)],
     cut:(x,y)=>abs(hypot(x-cx,y-cy)-r)
   }
 }
 const turn=arc(U),bend=arc(V)
 const edgeDist=(s,d)=>s>=0?abs(d):hypot(s,d)
 // Blend three signed widths and a swept turn in one mesh. The overlapping
 // street meshes below remain intact, including their original material IDs.
 function terrain(x,y){
   const rx=x-node[0],ry=y-node[1]
   const s=rx*U[0]+ry*U[1],d=ry*U[0]-rx*U[1]
   const n=rx*V[0]+ry*V[1],v=ry*V[0]-rx*V[1]
   const e=rx*W[0]+ry*W[1],u=ry*W[0]-rx*W[1]
   const along=n>s?n:s,lateral=n>s?-v:d
   const mass=noise(.38*x,.47*y),slab=noise(1.7*x,1.58*y)
   const chip=noise(6.6*x,8.2*y),grit=noise(19*x,22*y)
   const rake=noise(along*1.6,lateral*32.3)
   const rough=.41*mass+.34*slab+.18*chip+.07*grit
   const salt=.32*(mass-.5)+.158*(slab-.5)+.081*(chip-.5)+.044*(grit-.5)
   const house=narrow(s)
   const a=edgeDist(s,d-track(s)),b=edgeDist(n,v-shift(n)),c=edgeDist(e,u)
   const widthA=1.417-.215*house+.058*sin(.73*s)
   const corner=turn.cut(x,y)+max(0,s-tangent,e-tangent)
   const fork=sMin(a-widthA,b-1.42,.97)
   const snowLine=sMin(fork,c-1.38,1.08)
   const blade=sMin(snowLine,corner-1.281,.71)+salt
   const persimmon=max(abs(s-14.7)-1.04,-d+.47)
   const baskets=max(abs(s-21.3)-.925,d+.38)
   const hut=max(abs(n-3.44)-.935,.56-v,v-5.31)
   const opening=min(persimmon,baskets,hut)
   const edge=sMin(blade,opening+.63*salt,.54)
   const face=step(16.27,16.91,s)*step(.38,1.29,d)
   const lift=step(-.032,.379+.17*(slab-.51),edge)
   const toe=step(-.214,.074,edge)*step(.69,.055,edge)
   const shoulder=step(2.19,.67,edge)
   const approach=e-.83*max(0,s-2.85)
   const cutoff=step(32.16,28.96,s)*step(20.1,16.41,n)*step(4.09,2.52,approach)
   const onTurn=step(-.21,1.02,e)*step(4.27,2.92,e)*step(2.6,.64,abs(u))
   const high=lift*shoulder*(.237+.374*mass+.26*slab+.097*chip+.062*cos(.55*x+y))
   const plough=toe*(.057+.074*grit)
   const round=step(1.87,2.84,-d)*step(5.1,1.82,s)*step(-2,.815,s)
   const lip=bell((d+2.56)/.65)*bell((s-1.88)/.85)
   const hump=.253*lip+.168*round
   // A narrow shoulder along 236248625, a cut directly to either doorway.
   const bank=(high+plough+hump)*(1-.775*face)*cutoff
   const crosscut=max(step(.51,1.5,abs(d))*step(1.54,.99,min(persimmon,baskets)),
     step(.46,1.39,v)*step(1.38,.95,hut))
   const pace=min(a,b,c,corner)
   const worn=min(abs(a-.684),abs(b-.716),abs(c-.68),abs(corner-.683))
   const tyre=step(.245,.062,worn+.089*(rake-.51))*(1-.48*crosscut)
   const wear=step(.77,.094,pace)
   const powder=step(-.415,.057,blade+(.31*chip-.156))
   const cover=clamp(.17+.519*wear+.733*powder+.521*(rough-.5)+.227*(rake-.5)-.226*tyre)
   const trough=step(5.79,6.42,s)*step(11.13,10.36,s)*step(.445,.18,abs(d+1.685))
   const foot=mix(.18+.015*cover-.012*tyre,.17+.005*slab,crosscut)
   // The old coarse asphalt spans a dip in the DEM at the south threshold.
   // Carry the fill over the dip without lifting the footing by the doorway.
   const fill=.019*bell((s-13.91)/1.33)*step(1.86,.52,abs(d))
   const pack=foot+fill+.011*(slab-.5)+.004*(grit-.5)+.003*(chip-.5)
   // Continue the road across the last vertices of lane135. Both ends are
   // tucked beneath the previous surface and carry the same wheel spacing.
   const pad=step(33.31,31.25,s)*step(21.3,19.1,n)
   const gate=step(4.38,3.54,approach)
   const plot=max(step(2.43,.88,abs(s-14.7))*step(0,1.4,d),step(2.42,.84,abs(s-21.3))*step(0,1.4,-d))
   const span=min(a,b,c),side=max(step(3.88+1.145*plot,3.14+1.14*plot,span),step(2.07,.973,abs(n-3.44))*step(5.85,5.25,v)*step(2.14,3.04,v))
   const fade=min(pad,gate,side)
   const coverZ=mix(pack+bank,.146+.003*grit,trough)
   const z=ground(x,y)+mix(-.093,coverZ-.006*onTurn,fade)
   const slush=step(-.194,.076,edge)*step(.483,.094,edge)
   const dirty=.338*slush+.116*toe*grit+.15*trough
   const snow=.638+.125*mass+.096*slab+.061*chip-dirty
   const dark=.135+.216*cover-.048*tyre+.077*(rough-.5)+.025*(rake-.5)
   const bright=max(step(-.13,.321,edge+.17*(chip-.51)),crosscut*.89,step(1.25,2.17,span))
   const value=mix(dark,snow,bright)
   const color=[value*.925+.036*dirty,value*.98,value*1.039-.049*dirty]
   return {p:[x,y,z],color,edge,fade,trough,hard:blade<-.232&&cover<.52&&crosscut<.25}
 }
 function route(axis,curve,last){
   const path=[start.slice()]
   for(let j=1;j<=140;j++){
     const [x,y]=curve.point(j/140)
     path.push(terrain(x,y).p)
   }
   for(let j=76;j<=last*25;j++){
     const s=j/25,d=(axis===U?track(s):shift(s))*step(tangent,5.24,s)
     path.push(terrain(...P(axis,s,d)).p)
   }
   return path
 }
 const south=info.paths.south=route(U,turn,29.4)
 info.paths.north=route(V,bend,18)
 const entry137=info.paths.north[151]
 info.hutPath=[entry137.slice()]
 for(let j=1;j<=120;j++){
   const k=j/120
   info.hutPath.push(terrain(mix(entry137[0],-57.364,k),mix(entry137[1],-516.177,k)).p)
 }
 for(const [key,mark,end] of [['persimmon',14.7,3],['baskets',21.3,-3.05]]){
   const j=Math.round(mark*25),s=j/25,path=[south[140+j-75].slice()]
   for(let k=1;k<=90;k++)path.push(terrain(...P(U,mix(s,mark,k/90),mix(track(s),end,k/90))).p)
   info.paths[key]=path
 }
 const pitch=full?.035:low?.117:.073
 const rows=ceil(55.8/pitch),cols=ceil(20.64/pitch)
 const pos=[],rgb=[],idx=[],hard=[],dry=[]
 // A single continuous height field, cropped by row before tessellation.
 const row=new Int32Array(cols+1).fill(-1)
 for(let i=0;i<=rows;i++){
   const s=i*pitch-22.1
   let last=-1,diag=-1
   for(let j=0;j<=cols;j++){
     const d=j*pitch-12.65,q=P(U,s,d),x=q[0]-node[0],y=q[1]-node[1]
     const n=x*V[0]+y*V[1],v=y*V[0]-x*V[1]
     const e=x*W[0]+y*W[1],u=y*W[0]-x*W[1]
     const keep=min(edgeDist(s,d),edgeDist(n,v),edgeDist(e,u))<5.96&&e-.83*max(0,s-2.85)<4.69
     const prev=row[j]
     let k=-1
     if(keep){
       const sample=terrain(...q)
       if(sample.fade>0||min(edgeDist(s,d-track(s)),edgeDist(n,v-shift(n)),edgeDist(e,u))<5.43){
         k=pos.length/3
         pos.push(...sample.p);rgb.push(...sample.color);dry.push(+sample.hard)
         if(min(prev,last,diag)>=0){
           idx.push(diag,last,k,k,prev,diag)
           hard.push(+(dry[diag]+dry[last]+dry[k]>1),+(dry[k]+dry[prev]+dry[diag]>1))
         }
       }
     }
     row[j]=k;last=k;diag=prev
   }
 }
 function buffer(name,xyz,col,index,normals){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
   geo.setIndex(index)
   if(normals)geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
   else geo.computeVertexNormals()
   const obj=new T.Mesh(geo.toNonIndexed(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
   obj.name=name;obj.castShadow=obj.receiveShadow=true
   world.add(obj);geo.dispose()
   return obj.geometry
 }
 buffer('fork136',pos,rgb,idx).userData.hard29=Uint8Array.from(hard)
 const stones=[0x8a847a,0x93928a,0x757570,0x56514a,0xb7b9b5,0xd4dce0,0xdbdeda]
 for(let i=0;i<(full?3820:low?394:1340);i++){
   const south=rand()<.63,s=rand()*(south?29:17.3)
   const d=(south?track(s):shift(s))+(rand()>.5?1:-1)*(.883+rand()*.785)
   const q=terrain(...P(south?U:V,s,d)),r=.006+.036*rand()**2
   if(q.edge<-.248||q.edge>.18||q.fade<.98||q.trough>.13)continue
   q.p[2]-=.28*r
   lump('grit136',stones[floor(rand()*stones.length)],q.p,1.12*r,.743*r,.642*r,full?6:5)
   info.clods++
 }
 const stone='curbStone136',metal='curbMetal136',snow='curbSnow136'
 const iron=0x454541,frost=0xe6edf2,oxide=0x9d5429,orange=0xc56227
 const surface=(s,d,z)=>{const a=P(U,s,d);return [...a,ground(...a)+z]}
 // Precast drainage channel, two cast-iron gratings and set-in concrete slabs.
 // The recess straddles the toe of the snow. Ends vanish beneath the bank.
 for(let i=0;i<7;i++){
   const l=6.129+i*.665,r=l+.658,k=(l+r)/2
   const F=(x,y,z)=>surface(x,y-1.685,z)
   const box=(name,c,...a)=>block(name,c,F,...a)
   for(const side of [-.173,.173])box(stone,0x817f75,l,r,side-.043,side+.043,.098,.212)
   const bars=i===1||i===4
   info.drains.push({center:F(k,0,.209),bars})
   if(bars){
     box(stone,0x262826,l,r,-.131,.131,.171,.178)
     for(const side of [-.115,.115])box(metal,iron,l+.009,r-.009,side-.011,side+.011,.185,.217)
     for(const side of [-.027,.027])box(metal,0x393c3b,l+.009,r-.009,side-.006,side+.006,.181,.202)
     for(let j=0;j<=16;j++){
       const x=l+.024+.038*j
       box(metal,j%7===0?0x735740:0x51534d,x-.006,x+.006,-.119,.119,.201,.217)
     }
     for(const x of [l+.008,r-.008])box(metal,iron,x-.007,x+.007,-.131,.131,.18,.218)
   }else{
     box(stone,i%3?0x98978d:0x838579,l+.007,r-.007,-.129,.129,.143,.213)
     for(const x of [l+.086,r-.086]){
       box(metal,0x393c3b,x-.018,x+.018,-.048,.048,.213,.215)
       rod(metal,iron,F(x,-.045,.215),F(x,.045,.215),.005,6)
     }
   }
   for(let j=0;j<(full?17:low?3:7);j++){
     const x=mix(l,r,rand()),d=-.194+.079*rand()
     lump(snow,j%3?0xcbd1d3:0xa6a7a4,F(x,d,.213),.026+.056*rand(),.015+.025*rand(),.013+.018*rand(),6)
   }
 }
 // Matching timber survey wands with faded bands and snow caps.
 for(const [axis,s,d,h,rake] of [[U,10.94,1.94,1.51,.045],[U,26.61,-2.62,1.76,-.028],[V,5.9,1.99,1.71,.053],[V,13.4,-2.03,1.61,.011]]){
   const z0=ground(...P(axis,s,d))
   const pole=z=>[...P(axis,s+rake*z,d+.029*z),z0+z]
   info.stakes.push(pole(h))
   rod(metal,0x59493a,pole(0),pole(h-.82),.042,8,.033)
   for(let k=0;k<5;k++)rod(metal,k%2?0xdfdace:0xaa462d,pole(h-.164*(5-k)),pole(h-.164*(4-k)),.024,9)
   lump(snow,frost,pole(h+.013),.045,.043,.039,9)
 }
 // Convex roadside mirror. Physical spherical cap for Cycles and frosted
 // vertex colours for the derivative. The orange hood is a separate shell.
 const base=P(U,1.88,-2.56),z0=ground(...base)
 const pole=z=>[...base,z0+z]
 const h=2.721
 const dir=.169,tilt=-.201
 const right=[-sin(dir),cos(dir),0],out=[cos(dir)*cos(tilt),sin(dir)*cos(tilt),sin(tilt)]
 const top=[-cos(dir)*sin(tilt),-sin(dir)*sin(tilt),cos(tilt)]
 const centre=pole(h).map((v,i)=>v+.181*out[i])
 const frame=(x,y,z)=>centre.map((v,i)=>v+right[i]*x+top[i]*y+out[i]*z)
 const disc=(r,t,z)=>frame(r*cos(t),r*sin(t),z)
 info.mirror=centre
 rod(stone,0x78776c,pole(-.035),pole(.508),.181,12,.14)
 rod(metal,0x514839,pole(.44),pole(.636),.094,12,.078)
 rod(metal,orange,pole(.61),pole(h+.17),.058,full?20:12)
 for(const z of [.735,1.011,1.119,1.7])rod(metal,z<1?oxide:0xf1d8ae,pole(z-.021),pole(z+.021),.06,14)
 for(const z of [-.147,.147]){
   rod(metal,iron,pole(h+z-.029),pole(h+z+.029),.07,14)
   rod(metal,0x5e5751,pole(h+z),frame(0,z,-.052),.037,10)
   block(metal,0x645d54,frame,-.071,.071,z-.042,z+.042,-.13,-.054)
   rod(metal,0x999389,frame(-.087,z,-.096),frame(.087,z,-.096),.018,6)
 }
 const segments=full?112:low?36:72
 const rim=(c,r,z,t,w)=>{
   for(let j=0;j<segments;j++){
     const a=2*PI*j/segments,b=2*PI*(j+1)/segments
     quad(metal,c,disc(r,a,z),disc(r,b,z),disc(t,b,w),disc(t,a,w))
   }
 }
 rod(metal,0x515453,frame(0,0,-.076),frame(0,0,-.053),.315,segments,.333)
 rim(0x7d7770,.293,-.064,.42,-.038)
 rim(oxide,.42,-.038,.428,.016)
 rim(orange,.428,.016,.403,.023)
 rim(0x3e4543,.403,.023,.386,.011)
 rim(0x363739,.386,.011,.384,-.014)
 const mirrorPos=[],mirrorNorm=[],mirrorColor=[],mirrorIndex=[]
 const r=.387,R=1.285,sag=sqrt(R*R-r*r)
 const rings=full?26:low?7:14
 for(let k=0;k<=rings;k++){
   const radius=r*k/rings,z=sqrt(R*R-radius*radius)
   for(let j=0;j<(k===0?1:segments);j++){
     const a=2*PI*j/segments,b=radius*sin(a)
     const q=disc(radius,a,z-sag)
     mirrorPos.push(...q)
     mirrorNorm.push(...q.map((v,i)=>(v-centre[i]+out[i]*sag)/R))
     const rimIce=step(.277,.389,radius)*(.52+.3*noise(17*b,19*q[1]))
     const shade=.408+.19*b+.049*cos(9*b)+.036*noise(29*q[1],31*b)
     mirrorColor.push(mix(.713*shade,.701,rimIce),mix(.921*shade,.764,rimIce),mix(1.05*shade,.842,rimIce))
     if(!k)continue
     const m=1+(k-1)*segments,p=m+j,next=m+(j+1)%segments
     if(k===1)mirrorIndex.push(0,p,next)
     else mirrorIndex.push(p-segments,p,next,next,next-segments,p-segments)
   }
 }
 buffer('curbMirror136',mirrorPos,mirrorColor,mirrorIndex,mirrorNorm)
 const upper=(r,t,z)=>disc(r,t,z*(.3+.7*sin(t)))
 const hood=full?72:low?20:38,rowsIce=full?14:low?4:8
 const cap=(u,v)=>{
   const a=mix(.392,PI-.392,u)
   const f=step(0,.29,u)*step(1,.79,u)*step(-.09,.17,v)*step(1.06,.87,v)
   const z=.448+f*(.081+.031*sin(13*u+2*v)+.016*noise(10*u,3*v))
   return upper(z,a,mix(-.045,.173,v))
 }
 for(let i=0;i<hood;i++){
   const l=i/hood,r=(i+1)/hood,a=mix(.392,PI-.392,l),b=mix(.392,PI-.392,r)
   quad(metal,oxide,upper(.422,a,-.041),upper(.422,b,-.041),upper(.422,b,.161),upper(.422,a,.161))
   quad(metal,orange,upper(.434,a,.161),upper(.434,b,.161),upper(.434,b,-.041),upper(.434,a,-.041))
   quad(metal,orange,upper(.422,a,.161),upper(.422,b,.161),upper(.434,b,.161),upper(.434,a,.161))
   for(let j=0;j<rowsIce;j++){
     const t=j/rowsIce,v=(j+1)/rowsIce
     quad(snow,frost,cap(l,t),cap(r,t),cap(r,v),cap(l,v))
   }
   for(const v of [0,1]){
     const z=v?.163:-.041
     quad(snow,v?0xd4e1eb:0xcad3dc,cap(l,v),cap(r,v),upper(.426,b,z),upper(.426,a,z))
   }
 }
 for(const a of [.392,PI-.392]){
   quad(metal,orange,upper(.422,a,.161),upper(.434,a,.161),upper(.434,a,-.041),upper(.422,a,-.041))
   lump(snow,frost,upper(.438,a,.04),.048,.033,.031,7)
 }
 for(let i=0;i<(full?39:low?6:14);i++){
   const t=mix(.12,.88,rand())
   lump(snow,0xd4e1eb,cap(t,.98),.017,.026,.008+rand()*.019,7)
 }
 flush()
 return info
}

// R1.36, 15 Dec 2026. Preserve both OSM footprints, storeys and lit panes
// from R1.35. Shutters, winter eaves, produce and basketry are interpretation.
export function courts136(api){
 const {D,ground,tri,quad,block,rod,lump,flush}=api
 const {PI,sin,cos,hypot,min,max,ceil,abs,floor,sqrt}=Math
 const W='courtWood136',K='courtStone136',M='courtMetal136',S='courtSnow136',B='courtStraw136'
 const report={classification:'interpretation',seed:1361512,houses:[236248625,236248624],fruit:0,baskets:0,trays:0}
 const low=D.compact,full=D.master128
 let state
 const corners=new Map()
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[floor(rand()*a.length)]
 const snow=0xe5eff8,dark=0x43332a,cedar=0x654431,iron=0x454039
 const stone=[0x79716c,0x645e59,0x6e6c63,0x645b55],twig=[0x9b6941,0xa4764b,0xbb8b59,0x926540,0xc79962]
 const timbers=[0x79523a,0x865b41,0x73503b,0x7d583e,0x704835,0x674733]
 const worn=[0x635046,0x755b49,0x6d574a,0x715741,0x674d3d,0x7d6250]
 // Reverse each CCW edge. Local y points outwards. Height zero is the
 // original floor. Blind bays and window edges follow the old shells.
 function side(id,k,stories,gaps){
   const h=D.buildings.find(o=>o.id===id),[a,b]=h.p[(k+1)%4]
   const [u,v]=h.p[k],L=hypot(u-a,v-b),dx=(u-a)/L,dy=(v-b)/L
   const z0=ground(...h.center)+.3,H=2.7*stories+.45
   const P=(x,y,z)=>[a+x*dx-y*dy,b+x*dy+y*dx,z+z0]
   const soil=(x,y)=>ground(...P(x,y,0))-z0
   const box=(key,c,...q)=>block(key,c,P,...q)
   const bar=(key,c,p,q,r,n=6,s=r)=>rod(key,c,P(...p),P(...q),r,low?min(5,n):n,s)
   const flake=(x,y,z,r,d,t)=>lump(S,snow,P(x,y,z),r,d,t,full?11:low?6:8)
   const pin=(x,y,z,r=.008)=>bar(M,iron,[x,y-.009,z],[x,y+.006,z],r,6)
   const count=floor(L/2.1),w=L/count,wood=stories===1?worn:timbers
   const alpha=h.ridge_deg*PI/180
   const peak=x=>{
     const [j,l]=P(x,0,0)
     return H+.33*max(0,h.width/2-abs((l-h.center[1])*cos(alpha)-(j-h.center[0])*sin(alpha)))
   }
   function boards(l,r,b,t,d,width=.146){
     const n=ceil((r-l)/width)
     for(let i=0;i<n;i++){
       const x=l+i*(r-l)/n,p=x+(r-l)/n-.005
       const y=d+.0028*rand()
       box(W,pick(wood),x,p,y-.019,y,b,t)
       const streaks=low?0:full?6:2
       for(let j=0;j<streaks;j++){
         const q=x+(p-x-.007)*rand(),z=b+(t-b)*.51*rand()
         tri(W,j%2?0x593d2e:0x90684c,P(q,y+.0007,z),P(q+.001,y+.0007,z+(t-b)*(.13+.33*rand())),P(q+.005,y+.0007,z+(t-b)*.09))
       }
     }
   }
   // Granite sill. Only a narrow stone foot fits along road 34320766.
   state=(report.seed^id^k)>>>0
   const n=ceil(L/.48)
   for(let j=0;j<n;j++){
     const x=j*L/n,q=x+L/n
     box(K,pick(stone),x,q-.008,.005,.089,soil(x,.08)-.17,.094-.009*rand())
   }
   for(let i=0;i<=count;i++){
     const x=min(L-.052,max(.052,w*i))
     box(W,dark,x-.052,x+.052,.01,.131,.054,H-.22)
     if(!low)for(const z of [.163,2.38,H-.61])pin(x,.131,z,.012)
   }
   for(let f=0;f<stories;f++){
     const z=f*2.7
     box(W,0x493227,0,L,.025,.134,z+.084,z+.232)
     box(W,dark,0,L,.02,.143,z+2.331,z+2.522)
     for(let i=0;i<count;i++){
       const l=i*w+.059,r=(i+1)*w-.059
       const x=i*w+.114*w,p=(i+1)*w-.114*w
       if(gaps.includes(f*10+count-1-i)){
         boards(l,r,z+.233,z+2.33,.069)
         for(const t of [.4,2.12])box(W,dark,l,r,.065,.09,z+t,z+t+.07)
       }else{
         boards(l,r,z+.233,z+.567,.068)
         boards(l,r,z+2.041,z+2.33,.067)
         for(const [a,b] of [[l,x],[p,r]])box(W,pick(wood),a,b,.012,.098,z+.557,z+2.041)
         box(W,0x593727,x-.055,p+.055,.02,.167,z+.566,z+.72)
         box(W,dark,x-.029,p+.029,.023,.131,z+1.998,z+2.051)
         for(const a of [x,p])box(W,cedar,a-.032,a+.032,.046,.128,z+.716,z+2)
         // Vary the screen spacing between the taller house and the shed.
         const bars=stories===1?10:15
         for(let j=1;j<bars;j++){
           const a=x+(p-x)*j/bars
           box(W,j%3?cedar:dark,a-.014,a+.014,.067,.098,z+.711,z+2)
         }
         for(const y of [.943,1.426,1.846])box(W,cedar,x,p,.086,.117,z+y,z+y+.029)
         if(!low)for(const a of [x,p])pin(a,.128,z+1.11)
       }
     }
   }
   // Close the gable up to the exact clipped ridge. Fascia and soffit
   // continue the shallow pitch of these non-gassho roofs.
   const N=ceil(L/.154),d=stories===2&&k===0?.285:.47
   for(let i=0;i<N;i++){
     const x=L*i/N,p=L*(i+1)/N,t=peak(x),e=peak(p)
     quad(W,pick(wood),P(x,.06,H-.619),P(x,.06,t-.197),P(p-.004,.06,e-.197),P(p-.004,.06,H-.619))
     quad(W,0x4e382a,P(x,.125,t-.231),P(x,d,t-.25),P(p,d,e-.25),P(p,.125,e-.231))
     quad(W,0x543828,P(x,d,t-.25),P(x,d,t+.049),P(p,d,e+.049),P(p,d,e-.25))
     quad(M,0x423e38,P(x,d+.009,t-.018),P(x,d+.009,t+.094),P(p,d+.009,e+.094),P(p,d+.009,e-.018))
     quad(S,snow,P(x,.093,t+.43),P(p,.093,e+.43),P(p,d,e+.38),P(x,d,t+.38))
     quad(S,0xd1e0e9,P(x,d,t+.38),P(p,d,e+.38),P(p,d+.038,e+.09),P(x,d+.038,t+.09))
     if(i%4===0)box(W,cedar,x,x+.079,.05,d+.02,t-.331,t-.209)
     if(i===0||i===N-1)for(const q of i?[p]:[x]){
       const h=peak(q)
       quad(W,dark,P(q,.083,h-.23),P(q,d,h-.25),P(q,d,h+.092),P(q,.083,h+.092))
       quad(S,snow,P(q,.083,h+.092),P(q,d+.038,h+.092),P(q,d,h+.38),P(q,.083,h+.43))
     }
   }
   // Bridge the independently clipped eave returns across a footprint
   // corner. Keep different projections over the road and private yard.
   for(const [i,x] of [[k,L],[(k+1)%4,0]]){
     const key=id+'-'+i,t=peak(x),c={d,point:(depth,z)=>P(x,depth,t+z)}
     if(!corners.has(key)){corners.set(key,c);continue}
     const b=corners.get(key)
     const mid=(y,z)=>{
       const p=c.point(d+y,z),q=b.point(b.d+y,z),o=c.point(0,z)
       return [p[0]+q[0]-o[0],p[1]+q[1]-o[1],p[2]]
     }
     for(const edge of [b,c]){
       const p=(y,z)=>edge.point(edge.d+y,z)
       tri(W,dark,c.point(0,-.23),p(0,-.25),mid(0,-.25))
       quad(W,0x543828,p(0,-.25),p(0,.049),mid(0,.049),mid(0,-.25))
       quad(M,0x423e38,p(.009,-.018),p(.009,.094),mid(.009,.094),mid(.009,-.018))
       quad(S,0xd1e0e9,p(0,.38),p(.038,.09),mid(.038,.09),mid(0,.38))
       tri(S,snow,p(0,.38),c.point(0,.419),mid(0,.38))
     }
   }
   box(W,dark,0,L,.046,.156,H-.626,H-.51)
   if(peak(L/2)>H+.58){
     const c=L/2
     for(let i=-5;i<=5;i++){
       const x=c+i*.518
       box(W,cedar,x-.038,x+.038,.044,.146,H-.568,peak(x)-.21)
     }
     box(W,dark,c-.916,c+.916,.14,.164,H-.09,H+.683)
     for(let j=-9;j<=9;j++){
       const x=c+j*.094
       box(W,0x845d43,x-.019,x+.019,.157,.21,H-.117,H+.719)
     }
     for(const z of [H-.132,H+.678])box(W,cedar,c-.986,c+.986,.09,.241,z,z+.09)
   }
   return {P,L,box,bar,soil,flake,pin,boards}
 }
 // Eyebrow roof. Wavy ablation lip turns under the eave and shades the fascia.
 function canopy(f,x0,x1,d){
   const {box,bar,P}=f
   const h=y=>2.736-.235*y
   box(W,dark,x0,x1,d-.145,d-.031,h(d)-.179,h(d)-.04)
   const n=ceil((x1-x0)/.46)
   for(let i=0;i<=n;i++){
     const x=x0+(x1-x0)*i/n
     bar(W,pick(timbers),[x,.041,h(0)-.106],[x,d+.046,h(d)-.106],.063,4)
   }
   for(let i=0;i<8;i++){
     const y=i*d/8,p=(i+1)*d/8
     quad(W,pick(worn),P(x0,y,h(y)-.063),P(x1,y,h(y)-.063),P(x1,p,h(p)-.063),P(x0,p,h(p)-.063))
   }
   box(M,iron,x0,x1,d-.05,d+.023,h(d)-.11,h(d)+.03)
   const steps=ceil((x1-x0)*(full?29:low?6:13)),m=full?22:low?5:12
   let last
   for(let i=0;i<=steps;i++){
     const x=x0+(x1-x0)*i/steps,row=[]
     const a=.27+.022*sin(4*x)+.016*cos(8*x)
     for(let j=0;j<=m+4;j++){
       const q=max(0,j-m)*PI/8,y=min(j/m,1)*d+.094*sin(q)
       const z=h(y)+.024+(a-.018)*(.5+.5*cos(q))+.008*cos(x*8+y*15)
       row.push(P(x,y,z))
       if(i&&j)quad(S,j>m+2?0xc1d2df:snow,last[j-1],row[j-1],row[j],last[j])
     }
     if(i===0||i===steps)for(let j=1;j<=m+4;j++){
       const anchor=P(x,d*.57,h(.57*d)-.061)
       tri(S,0xcadbe7,anchor,row[j-1],row[j])
     }
     last=row
   }
   for(let i=0;i<n;i++){
     const x=x0+.08+(x1-x0-.16)*i/n
     if(i%4!==1)continue
     for(let j=0;j<3;j++){
       const q=x+j*.052
       bar(S,0xbdd1db,[q,d+.045,h(d)+.081],[q+.009,d+.049,h(d)-.096-.164*rand()],.022,7,.003)
     }
   }
 }

 function veranda(f,l,r,d){
   const {box,bar,pin,flake,soil}=f
   canopy(f,l-.06,r+.06,d+.172)
   for(const x of [l+.085,r-.085]){
     const z=soil(x,d)
     box(K,pick(stone),x-.16,x+.16,d-.166,d+.166,z-.156,z+.245)
     box(W,dark,x-.064,x+.064,d-.073,d+.073,z+.162,2.411)
     bar(W,cedar,[x,d,1.86],[x+(x<r-.5?.48:-.48),d,2.356],.06,4)
     for(const a of [.18,1.95])pin(x,d+.073,a,.013)
     flake(x,d,z+.198,.227,.268,.185)
   }
   for(const y of [.23,d-.056])box(W,dark,l,r,y-.058,y+.058,-.126,.012)
   const n=ceil((r-l)/.164)
   for(let j=0;j<n;j++){
     const x=l+j*(r-l)/n,p=x+(r-l)/n-.007
     box(W,pick(timbers),x,p,.081,d+.104,.008,.075)
     if(!low)bar(M,iron,[(x+p)/2,d-.037,.067],[(x+p)/2,d-.037,.08],.008)
   }
 }
 // One bay of strings sheltered by the low roof. Each calyx carries
 // a short cut stem, fibre knot and individual tapering fruit.
 function hanging(f){
   const {bar,P}=f
   const shade=[0xb85622,0xc45621,0xc97432,0xdd7330,0x9e451d,0xc1652c]
   bar(W,0x866340,[.23,.707,2.159],[4.4,.707,2.159],.038,10)
   for(const x of [.33,2.24,4.27])bar(M,iron,[x,.704,2.132],[x,.704,2.48],.012,7)
   for(let j=0;j<18;j++){
     const a=.483+j*.213+.016*sin(j*9),d=.706+.018*cos(7*j)
     const n=4+floor(rand()*3),drift=.078*sin(j*12.23)
     const point=u=>[a+drift*u,d+.04*u*sin(17*j),2.185-u*1.545]
     const pace=.146+.025*rand()
     let last=point(0)
     for(let i=0;i<n;i++){
       const t=.086+.045*rand()+pace*i
       const q=point(t)
       bar(B,0xaa8452,last,q,.004,5)
       const [x,y,z]=q,w=.043+.014*rand(),h=.085+.043*rand()
       bar(W,0x4f3427,[x-.02,y,z],[x+.024,y+.002,z+.002],.005,5)
       bar(B,0x704526,[x,y,z],[x,y,z-.02],.004,4,.013)
       const count=full?16:low?6:9,base=pick(shade)
       const sections=full?[[0,.25],[.1,.72],[.29,1],[.51,.94],[.72,.772],[.9,.55],[1,.188]]:[[0,.32],[.27,1],[.74,.77],[1,.17]]
       let prev
       for(const [u,r] of sections){
         const row=[]
         for(let k=0;k<count;k++){
           const p=k*PI*2/count,m=w*r*(1+.101*sin(5*p+i+u))
           row.push(P(x+m*cos(p)+.009*u,y+m*sin(p),z-.015-h*u))
         }
         for(let k=0;k<count;k++){
           const j=(k+1)%count
           if(prev)quad(B,base,prev[k],row[k],row[j],prev[j])
           else tri(B,0x765034,P(x,y,z-.011),row[k],row[j])
           if(u===1)tri(B,0x8a421f,P(x+.009,y,z-.017-h),row[j],row[k])
         }
         prev=row
       }
       report.fruit++
       last=q
     }
     bar(B,0x94613a,last,[last[0]+.027,last[1],last[2]-.182],.003,5)
   }
 }
 // Open woven vessels. Alternate over/under at each stake. A heavier
 // rim, a checkerboard base and paired handle shoes catch oblique light.
 function basket(f,x,y,z,r,h,handle){
   const {P,bar}=f
   if(handle)report.baskets++
   else report.trays++
   const n=low?14:full?32:22,m=ceil(h/(full?.021:low?.044:.027)),k=full?4:low?1:2
   const a=handle?.705:.87
   function point(u,v,w=0){
     const t=u*2*PI/n,q=r*(a+(1-a)*v)+w
     return [x+q*cos(t),y+q*sin(t),z+v*h]
   }
   for(let i=0;i<n;i++)bar(B,pick(twig),point(i,0),point(i,1),.008,4)
   for(let j=0;j<m;j++){
     const color=pick(twig)
     let prev
     for(let i=0;i<=n*k;i++){
       const u=i/k,w=.009*cos((u+j)*PI),l=P(...point(u,j/m,w)),p=P(...point(u,(j+.93)/m,w))
       if(i)quad(B,color,prev[0],l,p,prev[1])
       prev=[l,p]
     }
   }
   for(const v of [0,1]){
     for(let i=0;i<n;i++){
       bar(B,v?0x9c6e46:0x825c40,point(i,v),point(i+1,v),v?.014:.01,6)
       if(!v)tri(B,0x866143,P(x,y,z),P(...point(i,v)),P(...point(i+1,v)))
     }
   }
   for(let i=-6;i<=6;i++){
     const t=i*a*r/7,b=sqrt((r*a)**2-t*t)
     bar(B,0x926941,[x+t,y-b,z+.004],[x+t,y+b,z+.004],.011,4)
     bar(B,0xaf8057,[x-b,y+t,z+.013],[x+b,y+t,z+.013],.009,4)
   }
   if(!handle)return
   for(const t of [-1,1])bar(B,0x785036,[x+t*r*.913,y,z+.64*h],[x+t*r,y,z+h],.018)
   const N=full?29:low?9:17
   const arc=t=>[x+r*cos(t*PI),y,z+h+1.04*r*sin(t*PI)]
   for(let j=1;j<=N;j++)bar(B,0x885738,arc((j-1)/N),arc(j/N),.016,6)
 }
 // House 625. Drying under an east gable; no projecting furniture where
 // the road pinches to 1.27 m from the wall. A split shutter shelters the door.
 side(236248625,0,2,[1,15])
 side(236248625,2,2,[14])
 {
   const f=side(236248625,3,2,[2,13])
   const {P,box,bar,boards,soil,flake,pin}=f
   state=report.seed
   veranda(f,.161,4.479,.873)
   hanging(f)
   for(let j=0;j<2;j++){
     const x=2.614+j*1.134,y=.158+j*.055
     boards(x,x+1.101,.129,2.274,y)
     for(const t of [.165,.624,1.919,2.139]){
       box(W,dark,x,x+1.113,y,y+.03,t,t+.096)
       for(const i of [x+.075,x+1.04])pin(i,y+.03,t+.047)
     }
     const q=x+(j?.125:1.002)
     bar(M,iron,[q,y+.064,.94],[q,y+.064,1.19],.014)
     for(const v of [.94,1.19])bar(M,iron,[q,y-.016,v],[q,y+.064,v],.014)
   }
   for(let j=0;j<2;j++){
     const y=1.124+.272*j
     box(K,pick(stone),2.762,4.177,y-.163,y+.117,soil(3.2,y)-.075,-.104-.166*j)
   }
   // Drift under the sill and beside the projecting steps.
   for(let i=0;i<34;i++){
     const x=.141+.284*i,y=x<4.46?.991:.176,z=soil(x,y)
     if(x>2.42&&x<4.47)continue
     flake(x,y,z+.144,.32,.227+rand()*.198,.145+rand()*.115)
   }
   for(let i=0;i<7;i++)flake(2.56+.04*sin(i),.991+.086*i,soil(2.5,1.24)+.18,.207,.19,.176)
 }
 // House 624. A deeper bay faces the road. Stacked winnowing trays and
 // two handled baskets are kept above the ploughed ground on a drainable sill.
 side(236248624,3,1,[2])
 {
   const f=side(236248624,2,1,[])
   const {box,bar,pin,soil,flake}=f
   state=report.seed+1
   veranda(f,1.311,5.651,.967)
   for(const x of [1.579,2.767,4.29,5.448]){
     for(const y of [.314,.813]){
       box(W,cedar,x-.037,x+.037,y-.044,y+.044,.071,.633)
       pin(x,y+.044,.473)
     }
     box(W,dark,x-.04,x+.04,.247,.892,.513,.579)
   }
   for(const y of [.307,.856])box(W,dark,1.54,5.484,y-.04,y+.041,.436,.535)
   for(let i=0;i<6;i++)box(W,pick(worn),1.517,5.501,.211+i*.123,.328+i*.123,.58,.64)
   basket(f,3.575,.606,.646,.307,.426,true)
   basket(f,4.381,.584,.646,.275,.367,true)
   for(let i=0;i<3;i++)basket(f,2.368+i*.02,.605,.646+i*.158,.367,.169,false)
   basket(f,5.058,.602,.646,.311,.175,false)
   basket(f,3.226,.62,.086,.328,.144,false)
   for(let i=0;i<28;i++){
     const x=.17+.3*i,y=x>1.3&&x<5.68?1.06:.241,z=soil(x,y)
     flake(x,y,z+.126,.375,.235+rand()*.112,.114+rand()*.091)
   }
 }
 flush()
 return report
}

// R1.36 · Stand axes inherited from the procedural R1.35 valley. ENU metres.
// Neither the trees nor the four extra plantings at the junction are surveyed.
export function trees136(api){
 const {ground,D,world,rod,lump,flush,tri,quad,add,lerp,up}=api
 const {PI,hypot,sin,cos,min,max,round}=Math
 const W='firWood136',N='firNeedles136',S='firSnow136'
 const full=D.master128,low=D.compact
 const info={classification:'interpretation',seed:1361512,retired:0,trees:[]}
 // x, y, original height from pine(), reach, first whorl above ground,
 // wind bias, retained snow fraction. Give neighbouring trees distinct habits.
 const grove=[
   [-39.128867615,-562.232127901,5.232307,1.42,.84,.16,.68],
   [-50.274021897,-555.096718030,4.046898,.87,1.03,-.21,.46],
   [-46.344819482,-555.710787949,4.841849,1.51,.7,-.14,.86],
   [-49.403609756,-543.223429931,7.252915,1.87,1.49,.31,.76],
   [-101.855459448,-555.690846060,5.764417,1.29,.87,-.33,.81],
   [-50.255845524,-556.802646263,4.873160,1.08,1.44,.2,.7],
   [-51.753505774,-551.412069822,7.902471,1.58,1.11,-.11,.6],
   [12.745225329,-456.012221816,4.812834,1.27,1.07,.15,.57],
   [25.997716848,-456.984969032,4.177939,1.33,.81,-.21,.76]
 ]
 const verge=[
   [-66.3,-521.9,8.52,2.13,1.32,-.32,.82],
   [-66.4,-517.2,6.35,1.64,.96,.29,.61],
   [-61.8,-520.6,5.73,1.59,1.81,-.14,.54],
   [-46.8,-520.2,7.65,1.97,1.46,.32,.72]
 ]
 // The compact valley used a different RNG stream. Retire only old pine
 // triangles in these two plots, preserving the R1.34 index exclusions.
 // In both old triangle types the last point is the axis of the crown.
 const plot=(x,y)=>(x> -105&&x< -30&&y> -565&&y< -535)||
                    (x>8&&x<28&&y> -460&&y< -452)
 const axes=new Map()
 for(const mesh of world.children){
   if(mesh.name!=='forest')continue
   const g=mesh.geometry,p=g.attributes.position.array,idx=g.index?.array
   const count=idx?.length??p.length/3,skip=new Set()
   for(let j=0;j<count;j+=3){
     const k=3*(idx?idx[j+2]:j+2),x=p[k],y=p[k+1]
     if(!plot(x,y))continue
     if(!low&&!grove.some(([a,b])=>hypot(a-x,b-y)<.001))throw Error('Stand outside R1.35 manifest')
     axes.set(x+','+y,[x,y])
     skip.add(j)
   }
   if(!skip.size)continue
   const keep=[]
   for(let j=0;j<count;j+=3){
     if(skip.has(j))continue
     if(idx)keep.push(idx[j],idx[j+1],idx[j+2])
     else keep.push(j,j+1,j+2)
   }
   g.setIndex(keep)
   info.retired+=skip.size
 }
 info.replaced=Array.from(axes.values())
 if(axes.size!==(low?11:grove.length))throw Error('Changed R1.35 tree count '+axes.size)

 const bark=[0x453731,0x52423b,0x544238,0x694e3e,0x5c4436,0x483a35]
 const leaves=[0x1d342e,0x213b34,0x233d34,0x294338,0x334939,0x3a5345,0x406149]
 const frost=[0xa0b4c1,0xc0d3de,0xd4e2eb,0xe2ecf4,0xe9f0f7]
 for(const [id,[x,y,height,reach,first,lean,load]] of [...grove,...verge].entries()){
   const z=ground(x,y)-.32
   const tree={x,y,z,height,replace:id<grove.length,branches:0,sprays:0,patches:0}
   info.trees.push(tree)
   const near=id===3||id>=grove.length
   const tier=full?(near?3:2):low?0:near?2:1
   let state=(info.seed+id*173813)>>>0
   const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
   const phase=2*PI*rand(),g=z+.32,H=height-.32
   const axis=t=>[x+t*lean+.05*sin(6*t),y+t*.16*cos(phase)+.069*sin(t*4.8),g+t*H]
   const gauge=.027+.017*H
   const count=[8,10,14,20][tier]
   // Flared trunk, longitudinal bark strips and broken old limbs below crown.
   let prev
   for(let i=0;i<16;i++){
     const t=i===0?-.32/H:i===1?0:i===2?.2/H:(i-2)/13
     const r=gauge*(1-t)**.81*(i===0?1.89:i===1?1.47:1)+.012
     const row=[]
     for(let j=0;j<count;j++){
       const a=phase+2*PI*j/count+.37*t
       row.push(add(axis(t),[cos(a),sin(a),0],r*(1+.09*sin(7*a+.9*t)+.06*cos(3*a))))
     }
     if(prev)for(let j=0;j<count;j++){
       const k=(j+1)%count
       quad(W,bark[(id+j)%bark.length],prev[j],prev[k],row[k],row[j])
     }
     prev=row
   }
   for(let h=.43;h<first-.15;h+=.239){
     const a=phase+h*8.46,base=axis(h/H)
     const tip=add(base,[cos(a),sin(a),.31+.29*cos(h*23)],gauge*(1.9+.43*cos(h*34)))
     rod(W,bark[(id+3)%6],base,tip,gauge*.165,5,gauge*.102)
   }
   // Uneven snow lip around an open, shaded tree well. Sample the underlying
   // DEM on the outside as well, so the skirt disappears into sloping ground.
   prev=null
   const samples=[19,29,42,61][tier]
   for(let j=0;j<=samples;j++){
     const a=2*PI*j/samples,c=cos(a),s=sin(a)
     const w=1+.14*sin(3*a+phase)+.071*cos(a*7)
     const h=(.13+.014*H)*(.96+.32*cos(a-.38)+.126*sin(a*7+phase))
     const row=[[.96,-.065],[1.44,.036],[2.12,h*.8],[2.91,h],[4.51,h*.76],[6,h*.41],[8.6,-.059]].map(([r,v])=>{
       const X=x+c*r*gauge*w,Y=y+s*r*gauge*w
       return [X,Y,ground(X,Y)+v]
     })
     if(prev)for(let i=1;i<row.length;i++)
       quad(S,frost[min(3,i-1)],prev[i-1],prev[i],row[i],row[i-1])
     prev=row
   }

   // The branch fans consist of folded shoots that sag, twist and separate
   // towards the tip. Their substructure does not consume any random values.
   function spray(p,q,width,seed,colour,lod){
     const dx=q[0]-p[0],dy=q[1]-p[1],len=hypot(dx,dy)
     const across=[-dy/len,dx/len,.35*sin(seed)]
     const at=t=>add(lerp(p,q,t),up,-width*1.41*t*(1-t))
     const left=add(at(.48),across,width),right=add(at(.46),across,-width)
     const crest=add(at(.58),up,width*.38)
     const base=leaves[colour],edge=leaves[colour+1+(seed%2)]
     tri(N,base,p,right,crest);tri(N,base,p,crest,left)
     tri(N,edge,right,q,crest);tri(N,base,left,crest,q)
     const n=[0,3,6,9][lod]
     for(let j=0;j<n;j++){
       const t=.022+.76*j/n,hand=j%2?1:-1
       const extent=width*(1.33-.56*t+.263*sin(j*6.92+seed))
       const tip=add(add(at(t+.284),across,hand*extent),up,-extent*(.55+.41*cos(seed+2*j)))
       const wing=add(add(at(t+.09),across,hand*extent*.72),up,extent*.27)
       const tint=j%3?base:edge
       if(hand>0)quad(N,tint,at(t),at(t+.165),tip,wing)
       else quad(N,tint,wing,tip,at(t+.165),at(t))
       if(lod===3){
         const end=add(add(tip,across,hand*.021),up,-.027)
         tri(N,edge,wing,end,add(tip,up,.013))
         tri(N,base,at(t+.11),tip,add(end,across,-hand*.041))
       }
     }
     tree.sprays++
   }

   // Closed, tapered sleeves over supported lengths of wood. The crowns
   // receive more snow to windward and the lower skirts have broken runs.
   function cap(curve,v,start,end,width,seed,secondary){
     let previous
     const n=[3,4,7,10][tier]-(secondary&&tier>0?1:0)
     const sides=[5,6,8,11][tier]
     const side=.23*sin(seed*7)
     for(let i=0;i<=n;i++){
       const t=i/n,a=start+t*(end-start)
       const w=width*(.073+.951*sin(t*PI)**.54)*(.92+.127*cos(t*16+seed)+.098*sin(t*28))
       const c=add(add(curve(a),v,w*(side+.138*sin(t*8+seed))),up,.012+.27*w)
       const row=[]
       for(let j=0;j<sides;j++){
         const b=2*PI*j/sides
         const d=w*(1+.124*cos(9*t+seed+b*3)+.093*sin(19*t-2*b))
         const hang=.19*(1+sin(seed+17*t))*max(0,cos(b)*Math.sign(side))**3
         row.push(add(add(c,v,d*cos(b)),up,d*(sin(b)*.64-hang)))
       }
       for(let j=0;j<sides;j++){
         const k=(j+1)%sides
         const sun=sin(2*PI*(j+.5)/sides)
         if(previous)quad(S,frost[sun<-.45?1:sun<0?2:sun<.68?3:4],previous[j],previous[k],row[k],row[j])
         if(i===0)tri(S,frost[2],c,row[k],row[j])
         if(i===n)tri(S,frost[3],c,row[j],row[k])
       }
       previous=row
     }
     tree.patches++
   }
   const layers=round(7+1.12*H)
   for(let l=0;l<layers;l++){
     const f=l/(layers-1),n=round(7+reach-3.5*f)
     const origin=phase+2.4*l+.29*rand()
     for(let i=0;i<n;i++){
       const a=origin+2*PI*(i+.433*rand())/n,u=[cos(a),sin(a),0],v=[-u[1],u[0],0]
       const level=(first+(H-first)*f*.963+.116*(rand()-.5))/H
       const p=axis(level),sag=load+.19*cos(a-.38)+.35*(rand()-.5)
       const envelope=(1-.84*f**1.25)*(.86+.14*sin(f*PI*1.61))
       let span=reach*envelope*(.83+.34*rand()+.104*cos(a+phase))
       // Trim the lowest limbs of the two close neighbours rather than
       // letting the two crowns intersect at the stems.
       if(id===1||id===5)span*=1-.31*max(0,u[1]*(id===1?-1:1))**2
       const curl=.33*(rand()-.5),dip=span*(.17+.24*sag-.38*f)
       const scale=(.57+.53*span/reach)*(1-.32*f)
       const path=t=>add(add(add(p,u,t*span),v,curl*span*t*t),
                          up,.093*scale*sin(2*PI*t)+.139*t**5-dip*t)
       const r=gauge*(.228-.17*f)
       const links=[2,2,4,5][tier]
       for(let j=0;j<links;j++){
         const t=j/links,b=(j+1)/links
         rod(W,bark[(id+i)%6],path(t),path(b),r*(1-.83*t),tier>1?5:3,r*(1-.83*b))
       }
       tree.branches++
       const fans=round(6+3.46*span),hue=(id+l+i)%4
       const spread=.11+.198*span
       for(let j=0;j<fans;j++){
         const hand=j%2?1:-1,t=.071+.8*j/fans
         const w=spread*(1-.39*t)*(.78+.36*rand())
         const q=add(add(path(min(1.038,t+.302)),v,hand*w),up,-(.071+.186*rand())*scale)
         const seed=round(951*rand())
         if(low&&j%3===2)continue
         const width=scale*[.138,.102,.087,.078][tier]
         const base=path(t)
         spray(base,q,width,seed,hue,tier)
         if(tier>=2){
           const twig=add(add(add(q,v,-.329*hand*w),u,.292*w),up,.118*scale)
           spray(lerp(base,q,.39),twig,width*.84,seed+7,hue,tier-1)
         }
       }
       spray(path(.742),path(1.035),scale*.087,l*7+i,hue,tier)
       const weight=(.55+.52*rand())*sag
       const width=(.173+.086*span)*(.41+weight)
       const seed=rand()*6.28
       if(sag>.47||f>.84){
         const lo=.074+.15*rand(),hi=.828+.152*rand()
         if(span>1.17&&weight<.58){
           cap(path,v,lo,.487,width*.8,seed,false)
           cap(path,v,.566,hi,width*.66,seed+1,true)
         }else cap(path,v,lo,hi,width,seed,false)
         if(span>.85&&weight>.64){
           const hand=sin(seed)>0?1:-1
           const fork=t=>add(add(path(.24+.43*t),v,hand*t*spread*.94),up,-.164*t*scale)
           cap(fork,v,.075,.94,width*.68,seed+1.81,true)
         }
       }
     }
   }
   lump(S,frost[3],axis(.999),.091,.108,.174,low?5:8)
 }
 flush()
 // Smooth the snow only, including the tree wells. Packed 0.5 mm keys use
 // 19+18+16 bits in this local interval and retain the non-indexed layout.
 const snow=world.getObjectByName(S).geometry.attributes
 const p=snow.position.array,n=snow.normal.array,groups=new Map()
 const key=j=>(round((p[j]+128)*2000)*262144+round((p[j+1]+570)*2000))*65536+round((p[j+2]+12)*2000)
 for(let j=0;j<p.length;j+=3){
   const k=key(j),v=groups.get(k)??[0,0,0]
   v[0]+=n[j];v[1]+=n[j+1];v[2]+=n[j+2];groups.set(k,v)
 }
 for(let j=0;j<p.length;j+=3){
   const [a,b,c]=groups.get(key(j)),d=hypot(a,b,c)
   if(d>.001){n[j]=a/d;n[j+1]=b/d;n[j+2]=c/d}
 }
 return info
}

// R1.37. The lane follows OSM 236248795. In this part of the village
// y increases monotonically. d is the eastward offset, in metres.
export function north137(api,lanes,fork){
 const {D,T,world,ground,lump,flush,tri,quad,rod}=api
 const {floor,ceil,hypot,sin,cos,min,max,abs,exp}=Math
 const low=D.compact,full=D.master128,seed=1371215
 const clamp=t=>max(0,min(1,t)),ease=t=>clamp(t)**2*(3-2*clamp(t))
 const step=(a,b,x)=>ease((x-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t
 const soft=(a,b,k)=>min(a,b)-.25*k*clamp(1-abs(a-b)/k)**2
 const bell=x=>exp(-x*x)
 let state=seed
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 function cell(i,j){
   let a=Math.imul(i,35671)^Math.imul(j,837613)^seed
   a=Math.imul(a^(a>>>13),0x7feb352d)
   a=Math.imul(a^(a>>>16),0x846ca68b)
   return ((a^(a>>>15))>>>0)/4294967296
 }
 function noise(x,y){
   const i=floor(x),j=floor(y),u=ease(x-i),v=ease(y-j)
   return mix(mix(cell(i,j),cell(i+1,j),u),mix(cell(i,j+1),cell(i+1,j+1),u),v)
 }
 const id=236248795,road=D.roads.find(o=>o.id===id),field=D.fields.find(o=>o.id===1466679564)
 const [O,A,B,C]=[0,14,17,40].map(i=>road.p[i])
 if(road.width!==3.7||A[0]!==-46.24||B[1]!==-490.969||field.p.length!==9)throw Error('North anchors changed')
 const slope=([a,b],[x,y])=>(x-a)/(y-b)
 const t=slope(O,A),u=slope(A,B),v=slope(B,C)
 const ramp=q=>q< -1.32?0:q>1.32?q:(q+1.32)**2/5.28
 const axis=y=>O[0]+t*(y-O[1])+(u-t)*ramp(y-A[1])+(v-u)*ramp(y-B[1])
 const start=fork.paths.north.at(-1),lo=start[1],hi=-459.92
 const line=y=>{
   const n=(y-O[1])*Math.sqrt(1+t*t)
   return mix(-.067*sin(n*.41)*Math.sqrt(1+t*t),.091*sin(.38*y)+.142*bell((y+473)/4),step(lo,-497,y))
 }
 const info={classification:'interpretation',seed,id,field:field.id,paths:{},stakes:[],panels:[],clods:0}
 const yard=[['net137',-493.735,-48.547],['mochi137',-482.33,-46.65],['gate137',-477.4,axis(-477.4)+4.78]]
 const mouth=(y,d)=>min(max(abs(y+493.735)-.978,d+.52),max(abs(y+482.33)-1.04,d+.49),max(abs(y+477.4)-.879,.46-d))
 function sample(y,d){
   const x=axis(y)+d
   const drift=noise(x*.45,y*.47),slab=noise(x*1.83,y*2.08)
   const bit=noise(x*7.9,y*8.46),grit=noise(x*21.18,y*21.98)
   const scratch=noise(d*24,y*1.16)
   const salt=.29*(drift-.5)+.195*(slab-.5)+.085*(bit-.5)+.047*(grit-.5)
   const r=abs(d-line(y))
   const squeeze=step(-490,-481,y)*step(-466,-472,y)
   const blade=r-1.446+.19*squeeze+salt+.054*sin(1.46*y)
   const opening=mouth(y,d)
   const edge=soft(blade,opening+.63*salt,.54)
   const rim=step(-.153,.086,edge)*step(.772,.06,edge)
   const face=step(-.01,.359+.151*(bit-.5),edge)*step(2.42,.746,edge)
   const crosscut=step(.51,1.42,abs(d))*step(1.42,.94,opening)
   const nearside=d<0?max(squeeze,.48*bell((y+491)/3.3)):0
   const toe=step(1.81,2.4,-d)*nearside
   const fieldToe=step(-490,-488,y)*step(-469,-471,y)*bell((d-3.63)/.79)
   const blown=.23*fieldToe*(.83+.41*slab)*step(-.05,.89,opening)
   const rut=abs(r-.699+.045*(scratch-.5))
   const tread=step(.214,.035,rut)*(1-.59*crosscut)
   const churn=step(.063,.014,abs(rut-.064+.048*(bit-.5)))
   const crust=clamp(.24+.398*step(.74,.138,r)+.154*step(.8,1.21,r)+.34*(slab-.5)
        +.28*(bit-.5)+.195*(scratch-.5)-.227*tread)
   const fill=mix(.184+.014*crust-.013*tread-.003*churn,.177,crosscut)
   const banks=((.23+.355*drift+.252*slab+.092*bit+.046*cos(.58*y))*face+(.054+.074*grit)*rim)*(1-.92*toe)
   const cover=fill+.011*(slab-.5)+.005*(grit-.5)+.004*(bit-.5)
   const tie=step(lo-1.08,lo-.08,y)
   const mask=min(tie,step(hi+2.55,hi+.66,y),step(d>0?6.12:4.54,d>0?5.3:3.88,abs(d)))
   const weight=step(lo-2.7,lo+.92,y)*step(hi+1.34,hi-.65,y)
   const z=ground(x,y)+mix(-.082,cover+(banks+blown)*weight,mask)
   const stain=step(-.242,.064,edge)*step(.619,.067,edge)
   const snow=.669+.129*drift+.103*slab+.059*bit-.246*stain-.097*rim*grit
   const base=.134+.204*crust-.042*tread+.052*(slab-.5)+.031*(scratch-.5)+.034*churn
   const val=mix(base,snow,max(step(-.182,.313,edge+.17*(bit-.49)),crosscut*.89,step(1.29,2.11,r)))
   return {p:[x,y,z],color:[val*.922+.018*stain,val*.98,val*1.039-.04*stain],hard:blade<-.215&&crust<.475&&crosscut<.28,edge,mask}
 }
 const path=lanes.walks.north136.path=fork.paths.north.slice()
 const inherited=path.length,n=ceil((hi-lo)/.039)
 for(let i=1;i<=n;i++){
   const y=mix(lo,hi,i/n)
   const q=sample(y,line(y)).p
   // The inherited endpoint sits on the old road. Ease the first 40 cm
   // into the new surface even if the fine noise phases disagree there.
   q[2]=mix(ground(q[0],y)+start[2]-ground(...start),q[2],step(lo,lo+.41,y))
   path.push(q)
 }
 for(const [key,y,x] of yard){
   const i=Math.round((y-lo)*n/(hi-lo))
   const p=path[inherited+i-1],branch=info.paths[key]=[p.slice()]
   for(let j=1;j<=120;j++){
     const a=j/120,b=mix(p[1],y,a)
     branch.push(sample(b,mix(p[0],x,a)-axis(b)).p)
   }
 }
 info.paths.hut137=fork.hutPath
 for(const [k,path] of Object.entries(info.paths))lanes.walks[k]={station:lanes.walks.north136.station,path}
 const pitch=full?.035:low?.116:.072
 const ny=ceil((hi-lo+3.83)/pitch),nx=ceil(10.98/pitch)
 const pos=[],rgb=[],idx=[],hard=[],dry=[]
 for(let i=0;i<=ny;i++){
   const y=mix(lo-1.12,hi+2.71,i/ny)
   for(let j=0;j<=nx;j++){
     const d=mix(-4.68,6.3,j/nx),k=pos.length/3,q=sample(y,d)
     pos.push(...q.p);rgb.push(...q.color);dry.push(+q.hard)
     if(!i||!j)continue
     const m=k-nx-1
     idx.push(m-1,m,k,k,k-1,m-1)
     hard.push(+(dry[m-1]+dry[m]+dry[k]>1),+(dry[k]+dry[k-1]+dry[m-1]>1))
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.setIndex(idx);geo.computeVertexNormals()
 const mesh=new T.Mesh(geo.toNonIndexed(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 mesh.name='north137';mesh.castShadow=mesh.receiveShadow=true
 mesh.geometry.userData.hard29=Uint8Array.from(hard)
 world.add(mesh);geo.dispose()
 const pick=arr=>arr[floor(random()*arr.length)]
 for(let i=0;i<(full?3875:low?390:1371);i++){
   const y=mix(lo+1,hi-1,random()),d=line(y)+(random()>.5?1:-1)*(.957+random()*.673)
   const q=sample(y,d),r=.007+.037*random()**2
   if(q.edge<-.211||q.edge>.197||q.mask<.99)continue
   q.p[2]-=r*.23
   lump('grit137',pick([0x969892,0x8c8173,0x747676,0xb7b9b5,0xd4dce0,0xdbdeda]),q.p,r*1.18,r*.68,r*.61,full?6:5)
   info.clods++
 }
 // The western edge of field 1466679564. Two short screens follow
 // the cadastral direction instead of closing off the entire field.
 const a=field.p.at(-1),b=field.p[0]
 const hedge=y=>mix(a[0],b[0],(y-a[1])/(b[1]-a[1]))
 const W='windWood137',R='windRope137',S='windSnow137'
 const straw=[0xb69365,0xa98157,0x906949,0x927759,0x71583c]
 const reed=[0x675342,0x806344,0x866b50,0x937759,0xa4855d]
 // Hold the planting line at the field edge, clear of the wheel track.
 const F=(y,d,h)=>{const x=hedge(y)+d;return [x,y,ground(x,y)+h]}
 const twine=(p,q,r=.012)=>rod(R,0x92734f,p,q,r,low?4:6)
 for(const [first,last,n] of [[-488.23,-482.18,4],[-475.92,-471.41,3]]){
   const H=i=>1.129+.096*sin(2.4*i+first)+.028*cos(i*7)
   const Y=i=>mix(first,last,i/n)
   for(let i=0;i<=n;i++){
     const y=Y(i),h=H(i)+.176
     const foot=F(y,0,-.077),top=F(y,.098,h)
     rod(W,pick(reed),foot,top,.061,low?7:12,.046)
     info.stakes.push(top)
     lump(S,0xe3ecf4,top,.074,.069,.061,low?5:9)
     for(const z of [.61,H(i)-.109]){
       for(let j=0;j<3;j++){
         const l=z+.014*j
         twine(F(y-.062,.034,l),F(y,-.038,l+.012),.009)
         twine(F(y,-.038,l+.012),F(y+.062,.038,l),.009)
       }
     }
     if(i===n)continue
     const h0=H(i),h1=H(i+1)
     info.panels.push([y,Y(i+1)])
     for(let j=0;j<3;j++){
       const t=.22+.314*j
       rod(W,pick(reed),F(y-.058,.092,t*h0+.033),F(Y(i+1)+.038,.092,t*h1+.033),.025,7)
     }
     // Woven horizontal hazel rods pass alternately over upright splints.
     for(let k=0;k<8;k++){
       const Yk=Y(i+k/8)
       rod(W,pick(reed),F(Yk,.064,.125),F(Yk,.071,mix(h0,h1,k/8)-.006),.016,6)
     }
     for(let j=0;j<19;j++){
       const tone=pick(straw),thick=.017+random()*.007
       const steps=low?8:full?40:16
       let prior
       for(let k=0;k<=steps;k++){
         const t=k/steps,q=Y(i+t),h=mix(h0,h1,t)-.056-(18-j)*.046
         const p=F(q,.073+.035*cos(Math.PI*(t*8+j)),h+.009*sin(q*9+j))
         if(k)rod(W,tone,prior,p,thick,low?4:full?7:5)
         prior=p
       }
     }
     const size=full?72:low?16:36
     let prior
     for(let k=0;k<=size;k++){
       const t=k/size,q=Y(i+t),h=mix(h0,h1,t),r=.053+.064*noise(q*4,11)
       const row=[[-.014,-.078],[-.054,.02],[-.018,r],[.047,r+.026],[.146,r],[.184,.016],[.137,-.08]]
         .map(([d,z])=>F(q,d+.023*sin(q*7),h+z))
       if(k)for(let l=1;l<row.length;l++)quad(S,l===1?0xb7c7d4:0xe9f0f3,prior[l-1],row[l-1],row[l],prior[l])
       prior=row
     }
   }
 }
 // Sparse bent grass along the trench under the wicker, with exposed stems
 // where the slope falls away. Stable roots in every export profile.
 let grass=0
 for(let i=0;i<66;i++){
   const y=-488.9+19*cell(i,41),d=.171+1.12*cell(i,91)
   if(abs(y+477.4)<1.39)continue
   const c=F(y,d,.037)
   for(let j=0;j<(full?23:low?4:12);j++){
     const dx=.214*(random()-.5),dy=.28*(random()-.5),h=.22+.29*random()
     const p=[c[0]+.33*dx,c[1]+.31*dy,c[2]]
     const tip=[p[0]+dx,p[1]+dy,p[2]+h]
     const q=[p[0]+dx*.31,p[1]+dy*.31,p[2]+h*.72]
     rod(R,pick(straw),p,q,.004,4,.003)
     tri(R,pick(straw),[q[0]-.004,q[1],q[2]],[q[0]+.004,q[1],q[2]],tip)
     grass++
   }
 }
 info.grass=grass
 flush()
 return info
}

// R1.37 • 2026-12-15. OSM 974114344. Existing single-storey shell and
// window locations retained. Timberwork, drying rack and snow are interpretation.
export function hut137(api){
 const {D,ground,tri,quad,block,rod,lump,flush,world}=api
 const {PI,hypot,sin,cos,min,max,abs,exp,sqrt,floor,ceil}=Math
 const W='hutWood137',R='hutRope137',S='hutSnow137',M='hutMetal137',K='hutStone137'
 const report={classification:'interpretation',id:974114344,seed:1371512,shoes:0}
 const h=D.buildings.find(o=>o.id===report.id)
 if(h.p.length!==4||h.steep||h.area!==13.3)throw Error('Hut footprint changed')
 const base=ground(...h.center)+.3,low=D.compact,full=D.master128
 let seed=report.seed
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[floor(random()*a.length)]
 const timbers=[0x694633,0x71412d,0x654130,0x795335,0x613b29,0x70472e,0x835434]
 const boards=[0x715242,0x745a47,0x614738,0x624f44,0x755b49,0x665144,0x705646,0x74503a]
 const stones=[0x70685c,0x777069,0x786f62,0x595753,0x746e6a,0x7d766c]
 const iron=0x494240,dark=0x392722,snow=0xe6edf3,rust=0xb24924
 const rad=h.ridge_deg*PI/180,tx=cos(rad),ty=sin(rad)
 function frame(k){
   const [x,y]=h.p[k],[a,b]=h.p[(k+1)%4]
   const L=hypot(a-x,b-y),dx=(a-x)/L,dy=(b-y)/L
   const P=(u,v,z)=>[x+dx*u-dy*v,y+dy*u+dx*v,z+base]
   const soil=(u,v)=>ground(...P(u,v,0))-base
   const box=(key,c,...q)=>block(key,c,P,...q)
   const bar=(key,c,a,b,r,n=6,s=r)=>rod(key,c,P(...a),P(...b),r,low?min(5,n):n,s)
   const nail=(x,y,z)=>bar(M,iron,[x,y-.012,z],[x,y+.006,z],.009,6)
   function slats(l,r,b,t,d,width=.132){
     const n=ceil((r-l)/width)
     for(let i=0;i<n;i++){
       const p=l+(r-l)*i/n,q=l+(r-l)*(i+1)/n-.003
       const y=d+.0037*random()
       box(W,pick(boards),p,q,y-.027,y,b,t)
       // Raised lip and shallow splits in the sun-bleached face.
       if(!low)box(W,0x543b2b,p,p+.006,y-.002,y+.004,b,t)
       for(let j=0;j<(full?8:low?0:3);j++){
         const u=p+.011+random()*(q-p-.019),v=b+(t-b)*random()*.57
         tri(W,j%2?0x49382b:0x93705a,P(u,y+.0008,v),
             P(u+.002,y+.0008,v+(t-b)*(.13+.27*random())),P(u+.006,y+.0008,v+(t-b)*.089))
       }
       if(t-b>.224)nail((p+q)/2,y,b+.089)
     }
   }
   return {L,P,soil,bar,box,nail,slats}
 }
 const front=frame(0),{L,P,soil,bar,box,nail,slats}=front
 function peak(x){
   const [u,v]=P(x,0,0)
   return 3.15+.33*(h.width/2-abs((v-h.center[1])*tx-(u-h.center[0])*ty))
 }
 // Three openings in the source shell (gable and two long sides).
 for(let k=0;k<4;k++){
   const {L,P,soil,bar,box,nail,slats}=frame(k)
   seed=(report.seed+191*k)>>>0
   for(let j=0;j<9;j++){
     const x=j*L/9
     box(K,pick(stones),x,x+L/9-.008,.005,.112,soil(x,.06)-.187,.076+.014*random())
   }
   for(const x of [.067,L-.067]){
     box(W,dark,x-.062,x+.062,-.023,.151,.02,3.126)
     for(const z of [.11,2.214,2.75]){
       box(M,iron,x-.065,x+.065,.039,.159,z,z+.045)
       nail(x,.16,z+.023)
     }
   }
   for(const [b,t] of [[.076,.224],[2.217,2.384],[2.914,3.091]])
     box(W,dark,0,L,.05,.144,b,t)
   slats(.126,L-.126,2.383,2.914,.087)
   if(k===2){
     slats(.128,L-.128,.22,2.215,.084)
     for(const z of [.395,1.58])box(W,0x593e32,.06,L-.06,.083,.162,z,z+.091)
   }else{
     const l=k===0?1.442:.114*L,r=k===0?2.396:.886*L
     slats(.123,L-.122,.22,.609,.086)
     slats(.124,L-.124,2.008,2.22,.082)
     for(const [a,b] of [[.124,l],[r,L-.124]])slats(a,b,.608,2.01,.094)
     box(W,0x614431,l-.07,r+.07,.056,.182,.579,.728)
     box(W,dark,l-.044,r+.044,.048,.155,1.998,2.076)
     for(const x of [l,r])box(W,0x603e2b,x-.04,x+.04,.047,.155,.726,2.01)
     const n=k===0?7:15
     for(let i=1;i<n;i++){
       const x=l+i*(r-l)/n,w=i%5===0?.025:.014
       box(W,i%3?0x684930:0x513a2b,x-w,x+w,.079,.114,.723,2.003)
     }
     for(const z of [.9,1.324,1.725,1.877])box(W,0x644631,l,r,.113,.129,z,z+.026)
   }
   if(k%2===0){
     const N=ceil(L/.131),c=L*.5
     for(let i=0;i<N;i++){
       const a=L*i/N,b=L*(i+1)/N-.003
       // Follow the ridge of the existing clipped shell at the gables.
       quad(W,pick(boards),P(a,.075,3.082),P(a,.075,peak(a)+.045),
             P(b,.075,peak(b)+.045),P(b,.075,3.082))
     }
     box(W,0x241e1b,c-.419,c+.419,.08,.113,3.1,3.394)
     for(let i=-5;i<=5;i++){
       const x=c+i*.078
       box(W,0x64422f,x-.013,x+.013,.105,.156,3.085,3.42)
     }
     box(W,dark,c-.43,c+.43,.082,.177,3.39,3.44)
     for(const s of [-1,1]){
       const a=c+s*.426
       box(W,dark,a-.029,a+.029,.085,.179,3.07,3.42)
       bar(W,0x483125,[c+s*.606,.13,3.47],[c+s*1.013,.13,3.089],.046,4)
     }
   }
   // Deep return at the building corners and snow buttresses at the foot.
   box(W,dark,-.102,.109,-.096,.113,.051,3.1)
   const nx=full?118:low?27:59,ny=full?29:low?8:15
   let prior
   for(let i=0;i<=nx;i++){
     const u=-.128+(L+.256)*i/nx,layer=[]
     const clear=k===0?min(1,max(0,(abs(u-.79)-.54)*2.1)):1
     const rise=.409+.101*cos(3*u+k)+.062*cos(6.7*u-k)+.053*sin(14*u)
     const width=.546+.37*clear+.14*cos(3*u+1)+.059*sin(10*u-k)
     for(let j=0;j<=ny;j++){
       const v=j/ny,y=.022+width*v,f=sin(PI*v)
       const h=.053+clear*(k===0?.7:1)*(rise*sqrt(1-v*v)+f*(.041*cos(7*u+v*2)+.021*sin(14*u+9*v)+.012*sin(31*u+5*v)))
       layer.push(P(u,y,soil(u,y)+h))
       if(i&&j)quad(S,j/ny>.87?0xcedce6:snow,prior[j-1],prior[j],layer[j],layer[j-1])
     }
     prior=layer
   }
 }
 // Snow-capped overhang, sawn rafters and the fascia continuing around both
 // eaves. Extend the existing roof plane to preserve the original pitch.
 const rear=-frame(1).L-.369,lip=.865
 for(const sign of [-1,1]){
   const half=L*.5,edge=half+sign*(half+.402)
   const G=(x,y,z)=>P(x,y,z+peak(x))
   for(let j=0;j<14;j++){
     const a=rear+j*(lip-rear)/14
     block(W,pick(boards),G,min(half,edge),max(half,edge),a,a+(lip-rear)/14-.003,-.137,-.076)
   }
   for(const y of [lip,rear]){
     const lo=min(half,edge),hi=max(half,edge)
     block(W,0x4c3326,G,lo,hi,y-.061,y+.061,-.237,.084)
     block(M,0x514b47,G,lo,hi,y-.067,y+.067,.04,.143)
     for(let j=1;j<=6;j++)nail(lo+j*(hi-lo)/7,y+.06,-.148+peak(lo+j*(hi-lo)/7))
   }
   block(W,0x4a2d21,G,edge-.051,edge+.051,rear-.056,lip+.056,-.234,.09)
   block(M,0x45413c,G,edge-.064,edge+.064,rear-.068,lip+.068,.019,.142)
   for(let j=0;j<=5;j++){
     const a=half+sign*j*(half+.316)/5
     block(W,0x533627,G,a-.047,a+.047,rear,lip,-.271,-.129)
   }
   const n=full?93:low?25:47,m=full?128:low?33:70
   let last
   for(let i=0;i<=n+4;i++){
     const u=min(i/n,1),x=half+(edge-half)*u,row=[]
     const [w,z]=[[0,0],[.045,.027],[.082,.139],[.078,.257],[.058,.389]][max(0,i-n)]
     for(let j=-4;j<=m+4;j++){
       const v=min(1,max(0,j/m)),y=rear+(lip-rear)*v
       const [p,t]=[[0,0],[.056,.026],[.099,.098],[.102,.23],[.075,.357]][max(0,-j,j-m)]
       const sag=.487+.026*sin(2.6*x+2.7*y)+.014*cos(7.23*x-4.1*y)+.007*cos(18*x+19*y)
       row.push(P(x+sign*w,y+(v<.5?-p:p),peak(x)+sag-max(z,t)-.178*min(z,t)))
       const b=row.length-1
       if(i&&b)quad(S,max(z,t)<.08?snow:max(z,t)<.22?0xd4e1ea:0xb8cdda,
             last[b-1],last[b],row[b],row[b-1])
     }
     last=row
   }
 }
 // Front threshold. A closed framed sliding panel protects one side of the
 // old window. Finials and pegs stand proud of the boards.
 box(K,0x64615c,.132,1.42,.09,.63,-.44,-.051)
 for(let i=0;i<4;i++)box(W,pick(timbers),.154,1.442,.148+.128*i,.271+.128*i,-.063,.044)
 box(W,0x2d2320,.161,1.385,.106,.161,.044,2.214)
 slats(.249,1.286,.132,2.122,.182,.098)
 for(const x of [.21,1.329])box(W,0x503425,x-.048,x+.048,.152,.218,.048,2.204)
 for(const z of [.054,.475,1.493,2.128]){
   box(W,pick(timbers),.165,1.374,.18,.221,z,z+.08)
   for(const x of [.211,1.33])nail(x,.222,z+.043)
 }
 box(M,iron,1.146,1.228,.182,.202,.882,1.158)
 for(const z of [.923,1.118])bar(M,0x725743,[1.187,.202,z],[1.187,.238,z],.016)
 bar(M,0x564835,[1.187,.237,.919],[1.187,.237,1.12],.013,9)
 for(const x of [.181,L-.179]){
   box(W,dark,x-.064,x+.064,.125,.869,2.516,2.647)
   bar(W,pick(timbers),[x,.115,2.04],[x,.653,2.54],.079,4)
   bar(W,dark,[x,.74,2.61],[x,.74,peak(x)-.197],.091,4)
 }
 // A shovel with a worn orange scoop and a bent D grip.
 const shovel=(x,y,z)=>P(.281+x-.092*z,.519+y-.14*z,z)
 for(let i=0;i<12;i++){
   const a=-.194+.388*i/12,b=a+.388/12
   const sheet=(q,z)=>shovel(q,.68*q*q+.64*z*z,z)
   quad(M,i%3?rust:0xab4320,sheet(a,0),sheet(b,0),sheet(b,.394),sheet(a,.394))
   quad(M,0x615954,sheet(a,-.008),sheet(b,-.008),sheet(b,.031),sheet(a,.031))
 }
 for(const s of [-1,1]){
   const x=s*.194
   quad(M,rust,shovel(x,.026,0),shovel(x,.124,.394),shovel(x,.137,.396),shovel(x,.116,.156))
   rod(M,iron,shovel(0,.026,1.26),shovel(s*.096,.019,1.397),.014,7)
 }
 rod(W,0x976f46,shovel(-.101,.019,1.392),shovel(.101,.019,1.392),.023,8)
 rod(W,0x956b42,shovel(0,.023,.24),shovel(0,.023,1.273),.026,low?6:11)
 rod(M,0x464444,shovel(0,.023,.217),shovel(0,.023,.433),.037,8,.029)
 // Oval bentwood snowshoes. Two transverse slats, continuous alternating
 // lashings and high straps for a boot. Hung in opposed orientations.
 box(W,0x5d422e,2.407,3.452,.092,.146,1.824,1.937)
 for(const [x,sign] of [[2.675,1],[3.159,-1]]){
   const C=(u,v,z)=>P(x+u-.092*z*sign,.253+v+.058*z,1.369+z+.092*sign*u)
   const frame=(a,b,r,c,key=R,q=low?5:7)=>rod(key,c,C(...a),C(...b),r,q)
   const n=full?56:low?20:36
   const rim=t=>[.185*cos(t)*(.96+.12*sin(t)),.039*max(0,sin(t))**3,.355*sin(t)]
   for(let j=0;j<n;j++){
     const a=2*PI*j/n,b=2*PI*(j+1)/n
     frame(rim(a-.006),rim(b+.006),.017,0x996132,W,low?5:8)
     if(!low&&j%3===0)frame(rim(a),rim(a+.04),.019,0x714825)
   }
   for(const step of [-1,1]){
     frame([-.175,0,.123*step],[.175,0,.123*step],.016,0xb98954,W)
     frame([.149*step,0,.126],[.092*step,-.001,-.125],.009,0xb18a58)
     frame([.092*step,.026,-.121],[.063*step,.097,-.017],.012,0x99573a)
     frame([.063*step,.097,-.017],[.075*step,.084,.144],.012,0x99573a)
     frame([.075*step,.084,.144],[.148*step,.009,.121],.01,0x99573a)
     for(let q=-2;q<=2;q++){
       const t=q*.041
       frame([t,.006,.124*step],[t*1.41,.016,.264*step],.006,0xd1a370)
       frame([t*1.41,.016,.264*step],[(q+.85)*.041,.006,.124*step],.0055,0xb3824f)
     }
     for(const z of [.196,.258]){
       const t=.185*sqrt(1-(z/.355)**2)*(.96+.12*step*z/.355)
       frame([-t,.024,step*z],[t,.024,step*z],.005,0xa3754b)
     }
     frame([.092*step,.029,.306],[0,-.045,.543],.008,0xb58d62)
     frame([.079*step,.014,-.121],[.079*step,.014,.118],.008,0x9e734c)
     for(let i=-1;i<=1;i++)frame([.15*step+i*.011,.024,-.152],[.151*step+i*.012,-.01,-.096],.005,0xb18c56)
   }
   for(let i=-4;i<=4;i++)frame([-.141,.017,i*.027],[.14,.017,i*.027],.0045,0xaf814e)
   frame([-.063,.097,-.017],[.063,.097,-.017],.012,0x874329)
   frame([-.075,.084,.144],[.075,.084,.144],.01,0x975032)
   bar(W,0x9c6e47,[x-.052*sign,.112,1.898],[x-.052*sign,.264,1.934],.017,8)
   report.shoes++
 }
 // Rounded piles banked into the ends of the step and frost at the fascia.
 for(const x of [.068,1.61,1.92,2.57,2.79,3.32,3.63]){
   const d=.534+.149*random()
   lump(S,snow,P(x,d,soil(x,d)+.209),.26,.237,.127+.116*random(),full?13:low?6:9)
 }
 for(let i=0;i<19;i++){
   const x=.139+i*.18+.043*random(),z=peak(x)+.107
   bar(S,0xb5cbd6,[x,.938,z],[x+.007,.939,z-.082-.222*random()**3],.019,7,.003)
 }
 flush()
 // Smooth only welded snow vertices. The timber and hardware keep sharp edges.
 const {position,normal}=world.getObjectByName(S).geometry.attributes
 const bins=new Map(),key=i=>[position.getX(i),position.getY(i),position.getZ(i)].map(x=>Math.round(x*1600)).join(',')
 for(let i=0;i<normal.count;i++){
   const id=key(i),v=bins.get(id)??[0,0,0]
   v[0]+=normal.getX(i);v[1]+=normal.getY(i);v[2]+=normal.getZ(i)
   bins.set(id,v)
 }
 for(let i=0;i<normal.count;i++){
   const [x,y,z]=bins.get(key(i)),l=hypot(x,y,z)
   if(l>.001)normal.setXYZ(i,x/l,y/l,z/l)
 }
 report.threshold=P(.817,.678,.034)
 return report
}

// R1.37, 15 Dec 2026. Street-facing sides of two existing OSM footprints.
// The old shell determines floor, ridge and lit apertures. The winter
// cladding and activities in the yards are interpretations (not surveyed).
export function northYards137(api){
 const {D,ground,tri,quad,block,rod,lump,flush}=api
 const {PI,abs,sin,cos,min,max,hypot,sqrt,floor,ceil}=Math
 const W='yardWood137',M='yardMetal137',S='yardSnow137',B='yardStraw137',K='yardStone137'
 const low=D.compact,full=D.master128
 const report={classification:'interpretation',seed:1371512,houses:[1466646318,236248700],floats:0,sinkers:0,mallets:0}
 let state
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const pick=a=>a[floor(rand()*a.length)]
 const snow=0xe6f0f8,dark=0x422d25,beam=0x563a2b,iron=0x474340
 const weathered=[0x554539,0x6a594a,0x796457,0x66544a,0x685749,0x826957]
 const red=[0x72412c,0x824e35,0x794f35,0x764932,0x67412d,0x865334]
 const stone=[0x695e56,0x715f55,0x716c5f,0x7b7066,0x635754]
 const corners=new Map()
 function side(id,k,shutters=[]){
   const fishing=id===report.houses[0],h=D.buildings.find(o=>o.id===id)
   if(h.steep||h.p.length!==4)throw Error('North yard envelope changed')
   const a=fishing?(k+1)%4:k,b=fishing?k:(k+1)%4
   const [u,v]=h.p[a],L=hypot(h.p[b][0]-u,h.p[b][1]-v)
   const dx=(h.p[b][0]-u)/L,dy=(h.p[b][1]-v)/L,z0=ground(...h.center)+.3
   const P=(x,y,z)=>[u+dx*x-dy*y,v+dy*x+dx*y,z+z0]
   const soil=(x,y)=>ground(...P(x,y,0))-z0
   const box=(key,c,...q)=>block(key,c,P,...q)
   const bar=(key,c,p,q,r,n=6,s=r)=>rod(key,c,P(...p),P(...q),r,low?min(n,6):n,s)
   const flake=(x,y,z,w,d,t,c=snow)=>lump(S,c,P(x,y,z),w,d,t,full?12:low?6:8)
   const peg=(x,y,z,r=.011)=>bar(M,iron,[x,y-.008,z],[x,y+.006,z],r,6)
   const alpha=h.ridge_deg*PI/180
   const top=x=>{
     const [j,l]=P(x,0,0)
     return 3.15+.33*max(0,h.width*.5-abs((l-h.center[1])*cos(alpha)-(j-h.center[0])*sin(alpha)))
   }
   const palette=fishing?weathered:red
   const count=floor(L/2.1),w=L/count
   function boards(l,r,y,z,t,wide=.147){
     const n=ceil((r-l)/wide)
     for(let i=0;i<n;i++){
       const p=l+i*(r-l)/n,q=l+(i+1)*(r-l)/n-.005,d=y+.004*rand()
       box(W,pick(palette),p,q,d-.024,d,z,t)
       if(!low)for(let j=0;j<(full?6:2);j++){
         const x=p+.009+rand()*(q-p-.027),h=z+rand()*.45*(t-z)
         tri(W,j%2?0x5d4031:0x926b4b,P(x,d+.0008,h),P(x+.006,d+.0008,h+.1*(t-z)),P(x+.003,d+.0008,h+(.24+.27*rand())*(t-z)))
       }
       if(full&&t-z>.49)peg(p+.018,d,t-.04,.006)
     }
   }
   state=(report.seed^id^k)>>>0
   const n=ceil(L/.415)
   for(let i=0;i<n;i++)box(K,pick(stone),i*L/n,(i+1)*L/n-.007,.005,.107,soil(i*L/n,.1)-.14,.074+rand()*.013)
   for(const z of [.085,2.336,2.594])box(W,dark,0,L,.032,.144,z,z+.147)
   for(let i=0;i<=count;i++){
     const x=min(L-.057,max(.057,i*w))
     box(W,beam,x-.057,x+.057,.033,.146,.041,top(x)-.236)
     for(const z of [.177,2.39,2.67])peg(x,.147,z)
   }
   for(let i=0;i<count;i++){
     const l=i*w+.057,r=(i+1)*w-.057,x=(i+.114)*w,p=(i+.886)*w
     if(shutters.includes(i)){
       boards(l,r,.102,.232,2.336)
       for(const z of [.36,1.39,2.15])box(W,beam,l,r,.09,.13,z,z+.077)
       for(const z of [.59,1.92]){
         box(M,iron,r-.283,r-.006,.105,.148,z,z+.062)
         for(let j=0;j<3;j++)peg(r-.042-j*.091,.147,z+.03,.008)
       }
       box(M,iron,l+.079,l+.106,.107,.173,1.02,1.24)
       continue
     }
     boards(l,r,.071,.232,.566)
     boards(l,r,.069,2.046,2.336)
     for(const [a,b] of [[l,x],[p,r]])box(W,pick(palette),a,b,.015,.087,.566,2.046)
     box(W,beam,x-.049,p+.049,.032,.179,.566,.715)
     box(W,beam,x-.037,p+.037,.031,.13,2.003,2.051)
     for(const a of [x,p])box(W,beam,a-.031,a+.031,.062,.123,.715,2.003)
     const bars=fishing?10:15
     for(let j=1;j<bars;j++){
       const a=x+(p-x)*j/bars
       box(W,j%5?beam:dark,a-.014,a+.014,.075,.103,.715,2.003)
     }
     for(const z of fishing?[1.029,1.446,1.831]:[.839,1.432,1.86,1.93])box(W,dark,x,p,.087,.119,z,z+.031)
   }
   // The existing snow lies 0.42 m above the clipped roof, so the first
   // row runs inside that rim. The outer lip rolls under the steel flashing.
   const N=ceil(L/(full?.046:low?.134:.085)),d=fishing?.431:.357
   function eave(x){
     const t=top(x),wave=.015*sin(7*x)+.011*cos(24*x)+.027*sin(3*x)
     return [[.078,.422],[.166,.438],[d-.07,.42+wave],[d+.035,.388+wave],[d+.067+wave,.267],[d+.041,.132+wave],[d,.064]].map(([y,z])=>P(x,y,t+z))
   }
   for(let i=0;i<N;i++){
     const x=i*L/N,p=(i+1)*L/N,t=top(x),e=top(p)
     quad(W,pick(palette),P(x,.066,2.473),P(p-.002,.066,2.473),P(p-.002,.066,e-.195),P(x,.066,t-.195))
     quad(W,dark,P(x,.114,t-.236),P(p,.114,e-.236),P(p,d,e-.248),P(x,d,t-.248))
     quad(W,beam,P(x,d,t-.248),P(p,d,e-.248),P(p,d,e+.055),P(x,d,t+.055))
     quad(M,iron,P(x,d+.006,t-.031),P(p,d+.006,e-.031),P(p,d+.006,e+.113),P(x,d+.006,t+.113))
     const left=eave(x),right=eave(p)
     for(let j=1;j<left.length;j++)quad(S,j<4?snow:j<6?0xd4e2eb:0xabbccb,left[j-1],right[j-1],right[j],left[j])
     if(i===0||i===N-1){
       const end=i?right:left
       for(let j=2;j<end.length;j++)tri(S,0xd4e2eb,end[0],end[j-1],end[j])
       const a=i?p:x,h=top(a)
       quad(W,dark,P(a,.087,h-.233),P(a,d,h-.248),P(a,d,h+.068),P(a,.087,h+.068))
     }
   }
   for(let i=0;i<ceil(L/.47);i++){
     const x=.056+(L-.113)*i/ceil(L/.47)
     box(W,beam,x-.039,x+.039,.048,d+.009,top(x)-.354,top(x)-.23)
   }
   if(top(L*.5)>3.76){
     const c=L*.5
     box(W,dark,c-.732,c+.732,.135,.17,3.027,3.735)
     for(let i=-8;i<=8;i++)box(W,beam,c+i*.083-.019,c+i*.083+.019,.157,.211,3.012,3.764)
     for(const z of [2.979,3.714])box(W,beam,c-.76,c+.76,.139,.227,z,z+.088)
   }
   for(const [i,x] of [[a,0],[b,L]]){
     const key=id+'-'+i
     if(!corners.has(key)){corners.set(key,{P,x,d});continue}
     const other=corners.get(key),z=top(x)
     const q=(y,t)=>P(x,d+y,z+t)
     const r=(y,t)=>other.P(other.x,other.d+y,z+t)
     const mid=(y,t)=>q(y,t).map((a,i)=>a+r(y,t)[i]-P(x,0,z+t)[i])
     for(const f of [q,r]){
       tri(W,dark,P(x,0,z-.234),f(0,-.248),mid(0,-.248))
       quad(W,beam,f(0,-.248),mid(0,-.248),mid(0,.068),f(0,.068))
       quad(S,0xd1dfe8,f(.041,.094),mid(.041,.094),mid(.035,.388),f(.035,.388))
       tri(S,snow,P(x,0,z+.42),f(.035,.388),mid(.035,.388))
     }
   }
   return {P,soil,bar,box,flake,peg,L}
 }
 function hood(f,l,r,d){
   const {box,bar,P}=f
   const z=y=>2.79-.19*y
   box(W,dark,l,r,d-.11,d-.018,z(d)-.163,z(d)-.04)
   const m=ceil((r-l)/.452)
   for(let i=0;i<=m;i++){
     const x=l+.06+(r-l-.12)*i/m
     bar(W,beam,[x,.063,z(0)-.082],[x,d+.031,z(d)-.082],.057,4)
     if(i===0||i===m)bar(W,beam,[x,.085,1.88],[x,d-.079,z(d)-.146],.055,4)
   }
   let prev
   const n=ceil((r-l)/(full?.035:low?.113:.067))
   for(let i=0;i<=n;i++){
     const x=l+(r-l)*i/n,w=.026*sin(7*x)+.021*cos(15*x)+.014*sin(22*x)
     const row=[[.043,-.055],[d+.048,-.055],[d+.048,.024],[d+.119+w,.081],[d+.126,.159+w],[d+.067,.208+w],[d-.11,.256+w],[.043,.261]].map(([y,t])=>P(x,y,z(y)+t))
     if(i)for(let j=1;j<row.length;j++)quad(j<=2?M:S,j<=2?iron:j<=4?0xc2d3e2:snow,prev[j-1],prev[j],row[j],row[j-1])
     if(!i||i===n)for(let j=2;j<row.length;j++)tri(j===2?M:S,j===2?iron:0xd9e4ed,row[0],row[j-1],row[j])
     prev=row
   }
 }
 function foot(f,x0,x1){
   const {L,soil,flake}=f
   const n=ceil(L/.21)
   for(let i=0;i<n;i++){
     const x=L*(i+.5)/n
     if(x>x0&&x<x1)continue
     const d=.159+.144*rand()
     const wake=.077*sin(3.47*x)+.037*cos(x*8)
     flake(x,d,soil(x,d)+.127+wake,.294+.218*rand(),.286+.132*rand(),.183+.226*rand()+wake)
   }
 }
 // Fishing net hung across the sheltered gable. A staggered diamond
 // lattice drapes from a slack headrope. Floats and sinkers follow it.
 {
   side(report.houses[0],0);side(report.houses[0],2)
   const f=side(report.houses[0],3),{bar,box,P,soil,flake,peg}=f
   state=1373221
   hood(f,1.013,5.547,1.051)
   foot(f,1.84,4.981)
   for(const x of [1.32,5.224]){
     box(K,pick(stone),x-.135,x+.135,.693,.979,soil(x,.82)-.18,.107)
     box(W,beam,x-.063,x+.063,.766,.892,.093,2.528)
     box(M,iron,x-.071,x+.071,.757,.901,.113,.276)
     for(const z of [.209,2.078,2.358])peg(x,.895,z,.017)
     flake(x,.978,soil(x,.978)+.143,.297,.224,.174)
   }
   bar(W,0x966437,[1.09,.938,2.112],[5.415,.938,2.112],.039,12)
   const knots=(u,v)=>{
     const x=1.414+3.717*u+.11*v*sin(PI*u)*sin(11*u+v)
     const y=.937-.083*v+.079*v*sin(14*u+.64*v)+.043*v*cos(37*u)
     const z=2.103-.11*sin(PI*u)**2-v*(1.71-.093*sin(7*u)-.062*cos(15*u))
     return [x,y,z]
   }
   const nx=low?20:full?38:29,ny=low?16:full?36:24
   for(let j=1;j<=ny;j++)for(let i=0;i<nx;i++){
     const mid=(i+.5)/nx,t=j/ny,q=(j-1)/ny
     for(const u of [i/nx,(i+1)/nx]){
       const a=knots(j%2?mid:u,t),b=knots(j%2?u:mid,q)
       bar(B,j%2?0x97856b:0x665d48,a,b,low?.0053:full?.0033:.0042,full?5:3)
     }
   }
   for(let k=0;k<2;k++){
     for(let i=0;i<nx;i++)bar(B,0x634931,knots(i/nx,k),knots((i+1)/nx,k),.012,7)
     for(let j=0;j<ny;j++)bar(B,0x715741,knots(k,j/ny),knots(k,(j+1)/ny),.012,7)
   }
   for(let i=0;i<12;i++){
     const u=(i+.5)/12,[x,y,z]=knots(u,0)
     bar(B,0xba9561,[x,y,2.153],[x,y,z-.022],.008)
     const c=[0xb65329,0xcb8846,0xc96a30,0x99512e][i%4]
     bar(B,c,[x-.076,y+.023,z],[x+.076,y+.023,z],.05,full?18:10)
     for(const s of [-1,1]){
       bar(B,c,[x+s*.076,y+.023,z],[x+s*.092,y+.023,z],.05,10,.029)
       bar(B,0xf2cf94,[x+s*.041,y+.023,z],[x+s*.057,y+.023,z],.052,10)
     }
     report.floats++
   }
   for(let i=0;i<17;i++){
     const [x,y,z]=knots((i+.5)/17,1)
     bar(M,0x434342,[x-.034,y,z],[x+.034,y,z],.024,7)
     report.sinkers++
   }
   // Long dip net with bent rim leaning against the rack.
   const ring=t=>[.712+.355*cos(t),.824+.064*sin(t),1.344+.397*sin(t)]
   bar(W,0xa9744d,[.712,.557,soil(.712,.557)+.04],[.712,.781,.992],.03,9)
   for(let i=0;i<36;i++){
     const a=i*PI/18,b=(i+1)*PI/18
     bar(W,0x835b38,ring(a),ring(b),.016,6)
     if(i%2===0)bar(B,0x837254,ring(a),[.712,.552,1.255],.004,4)
   }
   report.net=P(...knots(.57,.48))
 }
 // A hollowed, taper-footed usu in a cleared bay and two kine on pegs.
 {
   side(report.houses[1],0,[2]);side(report.houses[1],2)
   const f=side(report.houses[1],1,[0,3,6]),{P,bar,box,peg,soil,flake}=f
   state=1373222
   hood(f,9.079,14.716,1.083)
   foot(f,9.168,14.5)
   for(const x of [9.25,14.53]){
     box(K,pick(stone),x-.142,x+.142,.679,.96,soil(x,.825)-.103,.046)
     box(W,dark,x-.064,x+.064,.763,.89,.037,2.553)
     box(M,iron,x-.071,x+.071,.755,.896,.056,.183)
     for(const z of [.131,1.892,2.369])peg(x,.893,z,.016)
     flake(x,.946,soil(x,.946)+.13,.263,.211,.174)
   }
   for(let i=0;i<16;i++){
     const x=9.364+i*.314
     box(K,pick(stone),x,x+.307,.091,x>10.9&&x<12.57?.886:1.008,soil(x,.9)-.111,.007+.003*rand())
   }
   for(let i=0;i<4;i++)box(K,pick(stone),11.084+.4*i,11.478+.4*i,.853,1.153,soil(11.9,1.2)-.086,-.167)
   const x=12.296,y=.572,n=full?108:low?30:56
   const wood=[0x865132,0x985e39,0x925839,0x825132,0x94613a]
   const profile=[[.002,.028],[.262,.027],[.279,.049],[.271,.191],[.246,.285],[.276,.363],[.313,.435],[.338,.676],[.329,.707],[.241,.71],[.226,.692],[.221,.604],[.201,.535],[.172,.481],[.128,.435],[.071,.41],[.003,.399]]
   const Q=(a,r,z)=>P(x+r*cos(a),y+r*sin(a),z)
   const C=(i,j,c,p,q)=>quad(W,c,Q(i,...p),Q(j,...p),Q(j,...q),Q(i,...q))
   for(let i=0;i<n;i++){
     const a=2*PI*i/n,b=2*PI*(i+1)/n,c=pick(wood)
     for(let j=1;j<profile.length;j++){
       const tint=j>9?0xaf7c4f:j===9?0xc8955c:c
       C(a,b,tint,profile[j-1],profile[j])
     }
     for(const [z,r] of [[.155,.275],[.503,.325],[.637,.339]])quad(M,iron,Q(a,r,z),Q(b,r,z),Q(b,r+.002,z+.024),Q(a,r+.002,z+.024))
     if(!low)for(let k=0;k<(full?4:2);k++){
       const z=.454+.089*rand(),r=.314+(z-.435)*.1038
       tri(W,0x734725,Q(a,r,z),Q(a+.012,r,z),Q(a+.021,r+.0104,z+.098))
     }
     if(!low)for(let k=0;k<6;k++){
       const r=.254+k*.011+.002*sin(a*3)
       C(a,b,k%2?0xa56f40:0xb6804c,[r,.7107-.0337*(r-.241)],[r+.002,.7106-.0337*(r-.241)])
     }
   }
   bar(W,0x6a462f,[x,y,.377],[x,y,.401],.016,10)
   bar(W,0x804d2d,[x,y,.003],[x,y,.029],.243,14)
   for(const [i,d] of [[0,10.96],[1,11.48]]){
     const u=.427+i*.032
     box(W,dark,d-.189,d+.189,.094,.291,1.16,1.31)
     for(const s of [-1,1])bar(W,beam,[d+s*.101,.202,1.198],[d+s*.101,u+.114,1.23],.021,8)
     bar(W,0xb7804c,[d,u,.102+i*.09],[d,u,1.338],.023,12,.029)
     bar(W,0xbc834b,[d-.217,u,1.32],[d+.231,u,1.32],.083,full?22:14,.087)
     for(const s of [-1,1]){
       const z=d+(s<0?-.218:.232)
       bar(W,0xd7ac73,[z,u,1.32],[z+s*.008,u,1.32],.078,12,.074)
       bar(M,iron,[z-s*.025,u,1.32],[z-s*.042,u,1.32],.088,12)
     }
     report.mallets++
   }
   report.mortar=P(x,y,.708)
 }
 flush()
 return report
}

// 2026-12-15. ENU metres. Plantings are interpretation, not survey points.
// F06 / F09: broken sleeves over forks, dark exposed bark below the snow.
export function grove137(api){
 const {D,world,ground,tri,quad,rod,lump,flush,lerp,add,up}=api
 const {cos,sin,PI,hypot,min,max,round}=Math
 const W='firWood137',S='firSnow137',N='firNeedles137'
 const full=D.master128,low=D.compact
 const info={classification:'interpretation',seed:1371512,retired:0,trees:[]}
 // Full and compact generate different stem sets. Recover the exact old XY
 // from the axial vertex of each pine triangle, respecting earlier cuts.
 const axes=new Map()
 for(const o of world.children){
   if(o.name!=='forest')continue
   const g=o.geometry,v=g.attributes.position.array,idx=g.index?.array
   const length=idx?idx.length:v.length/3,skip=new Set()
   for(let j=0;j<length;j+=3){
     const n=3*(idx?idx[j+2]:j+2),x=v[n],y=v[n+1]
     if(x<=-110||x>=-27||y<=-480||y>=-420)continue
     axes.set(x+','+y,[x,y]);skip.add(j)
   }
   if(!skip.size)continue
   const kept=[]
   for(let i=0;i<length;i+=3)if(!skip.has(i)){
     if(idx)kept.push(idx[i],idx[i+1],idx[i+2])
     else kept.push(i,i+1,i+2)
   }
   g.setIndex(kept)
   info.retired+=skip.size
 }
 info.replaced=Array.from(axes.values())
 if(axes.size!==(low?8:7))throw Error('Changed northern stand '+axes.size)
 // XY, original height including buried root, crown radius, bias, snow,
 // branch habit (1: open fan, 2: spreading, 3: compact orchard, 0: conifer).
 // First seven retain the heights of the old stand. Five were moved to
 // nearby field edges. Two isolated distant stems retain their original XY.
 const plan=[
   [-100.26,-429.2,5.34176,1.43,.2,.53,0],
   [-93.04,-422.44,8.34704,1.72,-.3,.52,0],
   [-100.0416,-446.82023,8.14855,1.95,.29,.71,0],
   [-84.4,-458.2,9.38402,2.1,-.28,.65,0],
   [-84,-428.4,5.31221,1.2,.19,.64,0],
   [-31.15,-435.72,7.29232,1.6,.33,.79,0],
   [-90.35745,-443.64747,9.71565,2.05,.26,.56,0],
   [-56.3,-509.4,6.42,2.41,.4,.87,2],
   [-60.5,-506.2,9.65,2.09,.38,.76,0],
   [-61.8,-501.9,6.84,1.53,-.42,.51,0],
   [-53.8,-501.6,4.52,1.73,-.24,.62,3],
   [-43.35,-509.63,7.97,2.11,-.23,.73,1],
   [-39.5,-502.4,5.3,1.48,.06,.55,0],
   [-39.7,-495.6,7.69,2.27,-.23,.91,2],
   [-36.2,-492.8,8.58,1.82,.31,.71,0],
   [-36.1,-468.66,6.3,2.03,-.21,.69,1]
 ]
 const woods=[0x302725,0x443832,0x53463f,0x695449,0x493a33,0x554036]
 const needles=[0x172d28,0x233d34,0x2d4439,0x304c40,0x38503f,0x456750]
 const snow=[0x9cadbd,0xb6cbd7,0xd1e0e9,0xe3edf6,0xeef4f9]
 const circle=a=>[cos(a),sin(a),0]
 for(const [id,[x,y,height,reach,lean,load,habit]] of plan.entries()){
   const h=ground(x,y),H=height-.32
   const tree={x,y,z:h-.32,height,replace:id<7,habit,branches:0,sprays:0,patches:0}
   info.trees.push(tree)
   let state=(info.seed+id*332111)>>>0
   const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
   const tier=full?(id<7?2:3):low?0:id<7?1:2
   const phase=rnd()*2*PI,R=(.071+H*.014)*(habit?1.12:1)
   const pos=(p,a,r,z)=>[p[0]+r*cos(a),p[1]+r*sin(a),p[2]+z]
   const foot=[x,y,h],fork=habit===2?.22:habit===3?.27:.345
   const axis=t=>[x+lean*t+.076*sin(t*9),y+.135*t+.041*cos(t*12),h+t*H]
   const r0=t=>R*(1-.82*t)**1.11+.012
   const top=habit?fork:1
   const sides=[7,10,14,22][tier]
   let prev
   for(let i=0;i<=18;i++){
     const t=i===0?-.32/H:top*(i-1)/17
     const r=r0(t)*(i===0?1.78:i<5?1+.6*(1-i/5)**2:1)
     const row=[]
     for(let j=0;j<sides;j++){
       const a=phase+j*2*PI/sides+.36*t
       row.push(pos(axis(t),a,r*(1+.11*sin(5*a+2*t)+.06*cos(9*a)),0))
     }
     if(prev)for(let j=0;j<sides;j++){
       const k=(j+1)%sides
       quad(W,woods[(j+id)%6],prev[j],prev[k],row[k],row[j])
     }
     if(i===18)for(let j=0;j<sides;j++)tri(W,woods[3],axis(t),row[j],row[(j+1)%sides])
     prev=row
   }
   // Scales of peeling bark follow the trunk outlines. Leave parts of the
   // trunk bare below the collar, especially on the young saplings.
   if(habit)for(let k=0;k<[15,32,93,252][tier];k++){
     const a=phase+2.4*k+.166*sin(k*17)
     const t=fork*(.17+.77*(.5+.5*sin(k*3.517+phase)))
     const r=r0(t)*(1+.11*sin(5*a+2*t)+.06*cos(9*a))
     const p=pos(axis(t),a,r*.962,0),b=circle(a+PI/2)
     const w=.009+.005*sin(4.3*k),l=.035+.02*cos(2.4*k)
     const mid=pos(p,a,.013,.008)
     const tip=add(pos(axis(t+l/H),a,r*.95,0),b,w*.21)
     const c=woods[(id+k)%6]
     tri(W,c,add(p,b,-w),mid,tip)
     tri(W,c,tip,mid,add(p,b,w))
   }
   const edge=[14,22,32,55][tier]
   prev=null
   for(let j=0;j<=edge;j++){
     const a=2*PI*j/edge,w=R*(1+.19*sin(4*a+phase)+.087*cos(7*a))
     const z=.254+.07*cos(a-phase)+.025*sin(9*a)
     const row=[[.88,-.073],[1.55,.064],[2.25,z*.78],[3.14,z],[4.75,.143],[6.62,-.064]].map(([r,v])=>{
       const [a1,a2]=pos(foot,a,r*w,0)
       return [a1,a2,ground(a1,a2)+v]
     })
     if(prev)for(let k=1;k<row.length;k++)quad(S,snow[min(3,k-1)],prev[k-1],prev[k],row[k],row[k-1])
     prev=row
   }
   // Cross sections follow the branch direction. Thickness varies along
   // the limb and snow can overhang the wood on its leeward side.
   function sleeve(path,a,start,end,w,phase1,small=false){
     const across=circle(a+PI/2)
     const sides=small?[4,5,6,8][tier]:[5,6,8,11][tier]
     const len=small?[2,3,4,6][tier]:[3,5,6,9][tier]
     let prev
     for(let i=0;i<=len;i++){
       const t=i/len,v=start+(end-start)*t
       const r=w*(.12+.91*sin(PI*t)**.54)*(1+.12*sin(14*t+phase1)+.064*cos(22*t))
       const p=add(add(path(v),across,r*.16*cos(phase1+9*t)),up,.43*r)
       const row=[]
       for(let j=0;j<sides;j++){
         const angle=j*2*PI/sides,q=r*(1+.093*sin(3*angle+16*t+phase1))
         row.push(add(add(p,across,q*cos(angle)),up,q*(.72*sin(angle)-.24*max(0,cos(angle))**4)))
       }
       for(let j=0;j<sides;j++){
         const k=(j+1)%sides,light=sin(2*PI*(j+.5)/sides)
         if(prev)quad(S,snow[light<-.2?1:light<0?2:light<.77?3:4],prev[j],prev[k],row[k],row[j])
         if(i===0)tri(S,snow[2],p,row[k],row[j])
         if(i===len)tri(S,snow[3],p,row[j],row[k])
       }
       prev=row
     }
     tree.patches++
   }
   function branch(path,colour,r1,r2,n,steps){
     let p=path(0)
     const points=[p]
     for(let i=1;i<=steps;i++){
       const q=path(i/steps)
       rod(W,colour,p,q,r1+(r2-r1)*(i-1)/steps,n,r1+(r2-r1)*i/steps)
       p=q;points.push(p)
     }
     tree.branches++
     // Sample children and snow on actual wood, even at the coarsest LOD.
     return t=>{
       const j=min(steps-1,Math.floor(t*steps))
       return lerp(points[j],points[j+1],t*steps-j)
     }
   }
   if(habit){
     // Branch segments leave the fork almost horizontally and turn up
     // towards the light. The short central leaders keep the crown open.
     const stems=habit===2?7:habit===3?5:6
     const root=axis(fork)
     lump(S,snow[3],add(root,up,R*.73),R*1.37,R*1.21,R*1.46,full?11:7)
     tree.patches++
     for(let i=0;i<stems;i++){
       const u=(i+.18)/stems,a=phase+2.4*i+rnd()*.48
       const base=axis(fork*(.62+.38*rnd())),sweep=(rnd()-.5)*.97
       const width=reach*(1-u*.61)*(.77+.21*rnd())*(habit===1?.87:1)
       const rise=H*(1-fork)*(.23+.53*u+.08*rnd())*(habit===2?.86:1)
       const scale=R*(.38+.15*rnd())
       const limb=branch(t=>pos(base,a+sweep*t+.061*sin(8*t),width*t**.8,rise*(.58*t+.42*t*t)),
          woods[(i+id)%5],scale,.019,[4,5,7,10][tier],[4,4,7,11][tier])
       const join=.47+.16*rnd()
       sleeve(limb,a,0,join,scale*(1.09+.92*load),phase+i)
       if(i%3!==1)sleeve(limb,a+sweep,join+.08,.89,scale*.86,phase-i,true)
       for(let j=0;j<5;j++){
         const level=j===4?.985:.148+.182*j+.085*rnd()
         const origin=limb(level),side=j%2?1:-1
         const angle=a+sweep*level+side*(.42+.91*rnd())
         const reach1=reach*(.21+.215*rnd())*(1-.28*level)
         const lift=H*(.094+.097*rnd())*(.78+.35*level)
         const curl=(rnd()-.5)*.74
         const r=scale*(.46-.18*level)
         const path=branch(t=>pos(origin,angle+curl*t,reach1*t**.78,lift*(.49*t+.51*t*t)),
           woods[(j+1)%5],r,.008,[3,4,5,6][tier],[2,3,4,6][tier])
         if(i+j!==3&&j!==4){
           sleeve(path,angle,.012,.75,r*(1.56+load),a+j,true)
           if(j<3)lump(S,snow[3],add(origin,up,1.3*r),r*3.16,r*2.85,r*2.9,low?5:9)
         }
         // Fine twigs do not carry the full snow load. Each division turns
         // out from a real parent branch and ends in thinner reddish shoots.
         for(let k=0;k<5;k++){
           const start=path(.22+.19*k),b=angle+(k%2?1:-1)*(.4+rnd()*1.14)
           const w=reach*(.059+.118*rnd()),z=H*(.041+.078*rnd()),bend=.56*(rnd()-.5)
           let twig
           if(!low||k%2===0){
             twig=branch(t=>pos(start,b+t*bend,w*(1.52*t-.52*t*t),z*t),
               woods[(i+k)%5],.012,.003,full?5:3,[1,1,2,3][tier])
             if(k%2===0&&j<4)sleeve(twig,b,.012,.68,.029,a+k,true)
           }
           for(let l=0;l<3;l++){
             const dir=b+(l%2?1:-1)*(.6+rnd()*1.56)
             const span=.082+.178*rnd(),lift=.121+.241*rnd()
             if(!low&&(full||l!==1)){
               const p=twig(.39+.281*l),tip=pos(p,dir,span,lift)
               rod(W,woods[(k+j)%5],p,tip,.0056,3,.0013)
               if(full){
                 const bud=pos(lerp(p,tip,.55),dir+1.98,.094,.145)
                 rod(W,woods[2],lerp(p,tip,.55),bud,.0036,3,.0009)
               }
             }
           }
         }
       }
     }
   }else{
     // Wind-scoured conifers with asymmetric shelves and hanging sprays.
     const whorls=round(H*.93+5),open=id%3===0?1.66:1.04
     for(let i=0;i<whorls;i++){
       const f=i/(whorls-1),count=round(8-3*f)
       const theta=phase+i*2.39
       for(let j=0;j<count;j++){
         const a=theta+2*PI*(j+.45*rnd())/count
         const across=circle(a+PI/2)
         const level=(open+(H-open)*.967*f+.15*(rnd()-.5))/H
         const base=axis(level)
         const length=reach*(1-.84*f**1.28)*(.78+.36*rnd()+.086*cos(phase-a))
         const sag=load+.16*cos(a+.61)+.14*(rnd()-.5)
         const twist=.39*(rnd()-.5)
         const scale=(1-.74*f)*(.81+.22*rnd())
         const path=branch(t=>pos(base,a+twist*t,length*t,length*((-.32-.22*sag+.53*f)*t+.26*t*t)+.041*sin(t*9)),
           woods[(i+j)%6],R*(.21-.11*f),.006,[3,3,4,6][tier],[2,2,3,5][tier])
         const density=round(5+3.26*length)
         for(let k=0;k<density;k++){
           const t=.054+.83*k/density,sign=k%2?1:-1
           const point=path(t),span=(.184+.2*length)*sign*(.88+.24*rnd())*(1-.6*t)
           const tip=add(add(path(min(t+.356,1.08)),across,span),up,-scale*(.14+.26*rnd()))
           const width=(.048+.073*scale)*(low?1.5:1)
           const fan=add(lerp(point,tip,.42),up,.077*scale)
           const hue=(i+j+k)%4
           if(low&&k%3===1)continue
           for(const hand of [-1,1]){
             const wing=add(fan,across,hand*width)
             tri(N,needles[hue],point,wing,tip)
             const depth=[0,1,3,7][tier]
             for(let l=0;l<depth;l++){
               const t1=(l+.19)/depth
               const p=lerp(point,tip,t1*.75)
               const end=add(add(lerp(point,tip,.29+.75*t1),across,hand*width*(1.63-.36*t1)),up,width*(.67*cos(l+13*k)-.89))
               const rise=add(lerp(p,end,.51),up,width*.67)
               quad(N,needles[hue+1],p,rise,end,lerp(point,tip,.27+t1*.65))
               if(full){
                 const q=add(add(end,up,-.045),across,hand*width*.34)
                 tri(N,needles[hue+2],rise,q,lerp(end,p,.23))
               }
             }
           }
           tree.sprays++
         }
         if(sag>.47||f>.77){
           const w=(.136+.13*length)*(.34+sag)*(.97-.19*f)
           const t=.81+.16*rnd()
           if(sag<.66&&length>.8){
             sleeve(path,a,.088,.47,w*.94,a)
             sleeve(path,a,.51,t,w*.71,a+1,true)
           }else sleeve(path,a,.069,t,w,a)
           if(length>1&&sag>.7){
             const flank=t=>add(add(path(.34+t*.37),across,(j%2?1:-1)*t*.37),up,-t*.149)
             sleeve(flank,a,.08,.92,w*.61,a+8,true)
           }
         }
       }
     }
     lump(S,snow[3],axis(.992),.097,.105,.17,low?5:9)
   }
 }
 flush()
 // Weld only snow normals. Wood and sprays retain their own edges.
 const attr=world.getObjectByName(S).geometry.attributes
 const p=attr.position.array,n=attr.normal.array,groups=new Map()
 const key=i=>(round((p[i]+124)*2000)*262144+round((p[i+1]+531)*2000))*65536+round((p[i+2]+13)*2000)
 for(let i=0;i<p.length;i+=3){
   const k=key(i),v=groups.get(k)??[0,0,0]
   v[0]+=n[i];v[1]+=n[i+1];v[2]+=n[i+2];groups.set(k,v)
 }
 for(let i=0;i<p.length;i+=3){
   const [a,b,c]=groups.get(key(i)),d=hypot(a,b,c)
   if(d>.001){n[i]=a/d;n[i+1]=b/d;n[i+2]=c/d}
 }
 return info
}

// Same 2 mm bins and accumulation order as the reference string Map.
// Keep sums in double precision until the final Float32 write.
export function average1371(g,drift){
 const {position,normal,color}=g.attributes
 const p=position.array,n=normal.array,c=color.array,count=position.count
 const size=2**Math.ceil(Math.log2(Math.max(2,count*1.35))),mask=size-1
 const slots=new Uint32Array(size),ids=new Uint32Array(count)
 const stride=drift?7:3
 const sums=new Float64Array(count*stride)
 let used=0
 for(let j=0;j<count;j++){
   const k=3*j,x=Math.round(p[k]*500),y=Math.round(p[k+1]*500),z=Math.round(p[k+2]*500)
   let h=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))&mask
   while(slots[h]){
     const i=3*(slots[h]-1)
     if(Math.round(p[i]*500)===x&&Math.round(p[i+1]*500)===y&&Math.round(p[i+2]*500)===z)break
     h=(h+1)&mask
   }
   if(!slots[h]){slots[h]=j+1;ids[j]=used;used+=stride}
   const a=ids[j]=ids[slots[h]-1]
   sums[a]+=n[k];sums[a+1]+=n[k+1];sums[a+2]+=n[k+2]
   if(drift){
     sums[a+3]+=c[k];sums[a+4]+=c[k+1];sums[a+5]+=c[k+2];sums[a+6]++
   }
 }
 for(let a=0;a<used;a+=stride){
   const d=Math.max(1e-8,Math.hypot(sums[a],sums[a+1],sums[a+2]))
   for(let q=0;q<3;q++){
     sums[a+q]/=d
     if(drift)sums[a+3+q]/=sums[a+6]
   }
 }
 for(let j=0;j<count;j++){
   const k=3*j,a=ids[j]
   n[k]=sums[a];n[k+1]=sums[a+1];n[k+2]=sums[a+2]
   if(drift){c[k]=sums[a+3];c[k+1]=sums[a+4];c[k+2]=sums[a+5]}
 }
}
