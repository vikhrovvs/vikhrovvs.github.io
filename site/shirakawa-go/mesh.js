// Metric display mesh, +E +N +U. Build in material batches with a deterministic seed.
export function landscape(T,world,D){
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
 for(const p of D.ponds)fill('river',p.p,0x356475,(x,y)=>ground(x,y)+.24)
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
 function roadStrip(r,w,col,offset=0){
    const first=ground(...r.p[0]),last=ground(...r.p.at(-1)),n=r.p.length
    const point=(i,d)=>{
      const [x,y]=r.p[i],a=r.p[Math.max(i-1,0)],b=r.p[Math.min(i+1,n-1)]
      const k=d/Math.max(.001,Math.hypot(b[0]-a[0],b[1]-a[1]))
      const u=x+k*(b[1]-a[1]),v=y-k*(b[0]-a[0])
      return [u,v,(offset?.151:.116)+(r.bridge?mix(first,last,i/(n-1)):ground(u,v))]
    }
    const lanes=Math.ceil(w/1.26)
    for(let i=1;i<n;i++)for(let j=0;j<lanes;j++){
       let a=w*(j/lanes-.5)+offset,b=a+w/lanes
       quad('roads',col,point(i-1,a),point(i,a),point(i,b),point(i-1,b))
    }
 }
 for(const r of D.roads){
   let col=r.width>4?0x86919f:r.width>2?0x9caab5:0xb3c3cf
   if(r.id===26828141)continue
   roadStrip(r,r.width,col)
   if(r.width>3.5)for(let s of [-1,1])roadStrip(r,.28,0x74828d,s*.72)
 }
 strip('deck',bridge,3.26,0x90a1ac,(_,__,i)=>deck(i/(bridge.length-1)))
 const rail=(t,s,z)=>{let [x,y]=line(...ends,t);return [x,y+s*1.52,deck(t)+z]}
 for(const s of [-1,1]){
   for(let i=0;i<160;i++){
     const a=i/160,b=(i+1)/160
     for(const [z,d] of [[-.27,.27],[.28,.05],[.6,.044],[1.06,.08]])
       quad('deck',0x393e3e,rail(a,s,z),rail(b,s,z),rail(b,s,z+d),rail(a,s,z+d))
     quad('deck',0xf3f6fb,rail(a,s,1.14),rail(b,s,1.14),rail(b,s*.93,1.14),rail(a,s*.93,1.14))
     quad('deck',0x454947,rail(a,s,0),rail(a+.0007,s,0),rail(a+.0007,s,1.12),rail(a,s,1.12))
     const h=t=>1.5+4.4*(t*2-1)**2
     quad('deck',0x383432,rail(a,s,h(a)),rail(b,s,h(b)),rail(b,s,h(b)+.083),rail(a,s,h(a)+.083))
     if(i%5===0)quad('deck',0x625e55,rail(a,s,1),rail(a+.00042,s,1),rail(a+.00042,s,h(a)),rail(a,s,h(a)))
   }
 }
 flush()
 // Clip the actual footprint triangles against the ridge. No replacement bounding boxes.
 for(const h of D.buildings){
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
 function pine(x,y,z,h){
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
 for(let i=0;i<29500;i++){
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
 for(let i=0;i<8500;i++){
    const x=rnd()*1650-825,y=-900-rnd()*995,z=ground(x,y)
    if(z<4||bit(water,idx(x,y)))continue
    pine(x,y,z-1.6,8+rnd()*14)
    if(i%1800===0)flush()
 }
 flush()
 return {ground,deck,materials,valid:(x,y)=>bit(valid,idx(x,y))&&!bit(water,idx(x,y)),
         correction:(x,y)=>corrections.get(idx(x,y))}
}
