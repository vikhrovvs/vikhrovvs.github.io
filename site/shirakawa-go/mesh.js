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
 const materials={},batches={},colors=new Map()
 function rgb(c){if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c)}
 function tri(key,c,p,q,r){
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
 for(const p of D.ponds)if(!(p.id in D.detail.ponds))fill('river',p.p,0x356475,(x,y)=>ground(x,y)+.24)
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
 for(const f of D.streams)strip('river',f.p,3.8,0x2a5b74,(x,y)=>ground(x,y)+.18)
 const bridge=D.roads.find(f=>f.id===26828141).p,ends=[bridge[0],bridge.at(-1)]
 const za=ground(...ends[0])+.22,zb=ground(...ends[1])+.22
 function deck(t){return mix(za,zb,t)+1.15*Math.sin(t*Math.PI)}
 flush()
 const shells=[]
 // Clip the actual footprint triangles against the ridge. No replacement bounding boxes.
 for(const h of D.buildings){
   if(h.custom)continue
   const a=h.ridge_deg*Math.PI/180,nx=-Math.sin(a),ny=Math.cos(a),[cx,cy]=h.center
   const side=p=>(p[0]-cx)*nx+(p[1]-cy)*ny
   const z=ground(cx,cy),floor=z+.3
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
   if(h.distance<38)shells.push({h,top,winding,side,stories,high,floor,panel,windows})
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
 return {shells,ground,deck,trees,materials,valid:(x,y)=>bit(valid,idx(x,y))&&!bit(water,idx(x,y)),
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
 function tri(key,c,p,q,r){
   if(skipGarden)return
   if(!batches.has(key))batches.set(key,{v:[],c:[]})
   const b=batches.get(key)
   if(!colors.has(c))colors.set(c,new T.Color(c).toArray())
   const color=colors.get(c)
   b.v.push(...p,...q,...r);b.c.push(...color,...color,...color)
 }
 function quad(k,c,a,b,d,e){tri(k,c,a,b,d);tri(k,c,d,e,a)}
 function flush(){
   for(const [key,b] of batches){
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(b.v,3))
     g.setAttribute('color',new T.Float32BufferAttribute(b.c,3))
     g.computeVertexNormals()
     if(['powder','drift','mantle'].includes(key)){
       // Average duplicated triangle corners without joining neighbouring objects.
       const normals=new Map(),vv=g.attributes.position.array,nn=g.attributes.normal.array
       const hash=i=>Math.round(vv[i]*500)+','+Math.round(vv[i+1]*500)+','+Math.round(vv[i+2]*500)
       for(let i=0;i<vv.length;i+=3){
         const id=hash(i),v=normals.get(id)||[0,0,0]
         if(key==='drift'){
           if(v.length===3)v.push(0,0,0,0)
           for(let j=0;j<3;j++)v[3+j]+=g.attributes.color.array[i+j]
           v[6]++
         }
         for(let j=0;j<3;j++)v[j]+=nn[i+j]
         normals.set(id,v)
       }
       for(let i=0;i<vv.length;i+=3){
         const v=normals.get(hash(i))
         nn.set(unit(v.slice(0,3)),i)
         if(v.length>3)for(let j=0;j<3;j++)g.attributes.color.array[i+j]=v[3+j]/v[6]
       }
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
   const pts=road.p,n=pts.length,width=road.width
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
       return sample(j,w*width+(a===.5||!big?0:.026*sin(j*.36)),.022*(1-2*a)-((a>=.16&&a<=.23)?.012:0))
     }
     if(!road.bridge)for(const e of [0,edges.length-1]){
       const a=point(i-1,e),b=point(i,e)
       quad('paving',0x9aa3a7,a,b,add(b,up,-.42),add(a,up,-.42))
     }
     for(let k=1;k<edges.length;k++){
       const side=abs(edges[k]+edges[k-1])/2
       const color=side>.45?0xb7c0c5:big&&side>.16&&side<.23?0x515457:roadway
       quad('paving',color,point(i-1,k-1),point(i,k-1),point(i,k),point(i-1,k))
     }
   }
 }
 flush()
 const roofs=[],screens=[]
 // Individual gassho frames. Local x is across the ridge, y north along the ridge.
 for(const h of D.buildings){
   if(h.distance>46)continue
   seed=(h.id^cfg.seed)>>>0
   const [cx,cy]=h.center,z=ground(cx,cy),a=h.ridge_deg*PI/180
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
         quad('iron',0x474340,F(0,0,3.04),F(len,0,3.04),F(len,e,2.77),F(0,e,2.77))
         quad('snow',snow,F(0,0,3.16),F(len,0,3.16),F(len,e,2.89),F(0,e,2.89))
         rod('wood',cedar,F(0,e,2.8),F(len,e,2.8),.098)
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
     // Solid thatch, overhang, uneven snow and visible reeds at the eave.
     const roof=(u,v,b=0)=>P(s*u*R,v,peak-u*R*pitch+b)
     const cap=(u,v)=>{
       const melt=clamp(.24+.63*sin(v*1.14+u*3)+.36*cos(v*4+u*13)+.29*sin(v*7-u*34))
       const cut=clamp((u-.71)*3.45)*melt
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
       quad('snow',snow,roof(1,v,depth),roof(1,v1,depth),cap(1,v1),cap(1,v))
       for(let j=0;j<m;j++){
         const t=j/m,t1=(j+1)/m
         quad('mantle',snow,cap(t,v),cap(t1,v),cap(t1,v1),cap(t,v1))
         if(i===0||i===n-1){
           const u=i?v1:v
           quad('snow',snow,roof(t,u,depth),roof(t1,u,depth),cap(t1,u),cap(t,u))
         }
       }
       for(let k=0;k<(near?10:2);k++){
         const y=mix(v,v1,rand())
         rod('reed',pick(straw),roof(1,y,depth*rand()),roof(1+.009*rand(),y,-.065*rand()),.016)
       }
       if(near&&rand()<.49)rod('ice',ice,roof(1,v),roof(1,v,-.13-.45*rand()),.034,6,.002)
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
     tri('river',0x284e58,...face.map(i=>[...pts[i],z]))
   for(let i=0;i<pts.length;i++){
     const a=pts[i],b=pts[(i+1)%pts.length],n=ceil(hypot(...vec(a,b))/.44)
     for(let j=0;j<n;j++){
       const p=lerp(a,b,j/n),q=lerp(a,b,(j+1)/n)
       const h=max(z+.23,ground(...p)+.12)
       quad('stone',0x3e403d,[...p,z-.55],[...q,z-.55],[...q,h],[...p,h])
       for(let m=0;m<2;m++)lump('stone',pick([0x635c51,0x414143,0x514f48,0x716966]),[...p,h-.2-m*.27],.34,.34,.23+rand()*.07)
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
       lump('stone',pick([0x4c4947,0x645e53,0x5b5753,0x423e3d]),[u,v,z+.19],w,w*.82,w*.83,6)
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
            snow,ice,cedar,dark,metal,boards,straw,doors:[]}
 facades(api)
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
 flush()
 return {...env,deck,widthAt,bridgePoint:B,doorCount:api.doors.length}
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
   const [cx,cy]=h.center,z=ground(cx,cy)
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
     }else if(h.distance>3.5&&A>3.2){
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
     if(h.distance<16&&h.distance>1.3){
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
     const pos=porch?L-2.78:(Math.floor(n*.33)+.5)*2*L/n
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
           const h=(big?.79:.54)*k*(.94+.5*j+.52*swell(x,y)+grit*(1-smooth(r*1.7)))
           return [x,y,ground(x,y)-.12+fade*(.236+h)]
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
           lump('stone',pick(wet),lo,.167+.043*rand(),.22+.074*rand(),.104+.033*rand(),7)
           lump('stone',pick([...wet,...stones]),hi,.129+.059*rand(),.21+.068*rand(),h*(.32+.061*rand()),7)
           if(wall)quad('stone',0x2d302b,wall.lo,lo,hi,wall.hi)
           wall={lo,hi}
           if(edge>.7&&rand()<.49){
             const z=.06+.035*rand(),r=.062+.052*rand(),p=side(-.163,z)
             lump('stone',pick(wet),p,r,r*1.6,r*.92,6)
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
       quad('river',col,l[j],r[j],r[j+1],l[j+1])
     }
     if(rand()<.48){
       const j=rand()<.5?1:3,u=lerp(l[j],r[j],.09),v=lerp(l[j],r[j],.91)
       const k=p=>add(p,[0,0,.006])
       tri('river',pick([0x4c7981,0x719897,0x38666d]),k(u),k(v),k(lerp(v,r[j+1],.12)))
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
       lump('stone',pick(stones),rock,.202+.064*rand(),.247+.046*rand(),.58*h,6)
       if(wide&&i%2===0)
         lump('stone',pick(wet),side(-.168,.064),.178,.248,.082+.078*rand(),5)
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
         quad('stone',0x3f4039,prev.base,side(0,-.12),side(0,h*.86),prev.high)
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
     const color=shoulder?0xcbd6de:j===3||j===8?0xb7c0c5:0xa4b1b8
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
       const n=s<0?48:30
       for(let j=0;j<n;j++)
         quad('reed',pick(cord),ring(j/n,0),ring((j+1)/n,0),
           ring((j+1)/n,-.018),ring(j/n,-.018))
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
   if(id!==wada&&id!==kuri)continue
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
