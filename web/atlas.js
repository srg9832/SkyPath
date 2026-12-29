// Coordinates in the bundled layers are Web Mercator scaled to 100,000 units per degree.
const Atlas=(()=>{
 const cache=new Map()
 function read(key){
  if(!cache.has(key))cache.set(key,atlasRequest('/web/'+key+'.gz').then(r=>{if(!r.ok)throw Error(key);return r.json()}).catch(e=>{cache.delete(key);throw e}))
  return cache.get(key)
 }
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f,\.]/g,'').trim()
 const geo=t=>[Math.atan(Math.sinh(-t[4]*Math.PI/18000000))*180/Math.PI,t[3]/1e5]
 function attach(map,id){
  const el=k=>document.getElementById(id+k),online=el('Online'),note=el('Note'),find=el('Find'),matches=el('Matches')
  const source='Natural Earth · US Census · <a href="https://www.geonames.org/">GeoNames</a>'
  map.attributionControl.addAttribution(source)
  const base=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxNativeZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'})
  const canvases=[245,id==='a'?415:355].map((level,i)=>{
   const pane=map.createPane('atlas'+i);pane.style.zIndex=level;pane.style.pointerEvents='none'
   return L.DomUtil.create('canvas','leaflet-zoom-hide',pane)
  })
  let frame=0,earth,towns,routes,loaded=new Map(),pending=new Set(),lookup=[],failed=false
  const queue=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
  function error(){failed=true;note.textContent='Offline layer unavailable. Check that the whole ZIP was extracted.'}
  read('earth').then(d=>{earth=d;queue()}).catch(error)
  read('towns').then(d=>{towns=d;lookup=d.map(t=>[norm(t[1]+' '+t[2]),t]);find.disabled=false;queue()}).catch(error)
  read('routes').then(d=>{routes=d;queue()}).catch(error)
  map.on('moveend resize viewreset stationpins',queue)
  map.on('mousemove',e=>{const p=e.latlng.wrap();el('Coord').textContent=p.lat.toFixed(4)+', '+p.lng.toFixed(4)})
  for(let k of ['Roads','Towns'])el(k).onchange=queue
  function switchMap(){
   const on=online.checked
   for(const c of canvases)c.style.display=on?'none':''
   for(const k of ['Roads','Towns'])el(k).disabled=on
   if(on){misses=0;online.title='';note.textContent='Online · OpenStreetMap';base.addTo(map)}
   else{base.remove();queue()}
  }
  online.onchange=switchMap
  let misses=0
  base.on('tileload',()=>misses=0)
  base.on('tileerror',()=>{if(online.checked&&++misses>=3){online.checked=false;switchMap();online.title='Street tiles unavailable. Offline map restored.'}})
  let results=[]
  function search(){
   const q=norm(find.value)
   matches.replaceChildren();matches.hidden=true;results=[]
   if(q.length<2)return
   let a=[],b=[]
   for(const [key,t] of lookup)if(key.startsWith(q)){
    if(norm(t[1])===q||key===q){if(!a.some(r=>r[1]===t[1]&&r[2]===t[2]&&Math.hypot(r[3]-t[3],r[4]-t[4])<80000))a.push(t)}else if(b.length<20)b.push(t)
   }
   results=a.concat(b).slice(0,20)
   if(!results.length){matches.add(new Option('No town found',''));matches.hidden=false;return}
   results.forEach((t,i)=>matches.add(new Option(t[1]+', '+t[2]+' · '+geo(t).map(v=>v.toFixed(2)).join(', '),i)))
   matches.selectedIndex=0;matches.size=Math.min(5,Math.max(results.length,2));matches.hidden=false
  }
  function jump(){let t=results[Math.max(0,matches.selectedIndex)];if(!t)return;map.setView(geo(t),10,{animate:false});find.value=t[1]+', '+t[2];matches.hidden=true}
  find.oninput=search
  find.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();jump()}if(e.key==='Escape')matches.hidden=true;if(e.key==='ArrowDown'){e.preventDefault();matches.focus()}}
  matches.onclick=jump;matches.onkeydown=e=>{if(e.key==='Enter')jump();if(e.key==='Escape')matches.hidden=true}
  el('Go').onclick=()=>{search();jump()}
  function draw(){
   if(online.checked||!earth)return
   const size=map.getSize(),z=map.getZoom(),scale=map.options.crs.scale(z),s=scale/36000000
   if(!size.x||!size.y)return
   const pad=100,W=size.x+pad*2,H=size.y+pad*2,dpr=Math.min(2,window.devicePixelRatio||1)
   const start=map.containerPointToLayerPoint([-pad,-pad]),corner=map.getPixelOrigin().add(start)
   const [g,l]=canvases.map(c=>{
    L.DomUtil.setPosition(c,start);c.width=W*dpr;c.height=H*dpr;c.style.width=W+'px';c.style.height=H+'px'
    const ctx=c.getContext('2d');ctx.scale(dpr,dpr);ctx.lineJoin=ctx.lineCap='round';return ctx
   })
   g.fillStyle='#d3e7ee';g.fillRect(0,0,W,H)
   const y0=scale/2-corner.y,boxes=[],used=new Map(),shields=[]
   for(const pos of map.hfPins||[]){
    const pt=map.latLngToContainerPoint(pos)
    boxes.push([pt.x+pad,pt.y+pad,24,25])
    if(id==='n')boxes.push([pt.x+pad,pt.y+pad-39,65,12])
   }
   function reserve(x,y,w,h){
    if(x<0||y<0||x>W||y>H||boxes.some(b=>Math.abs(b[0]-x)<w+b[2]&&Math.abs(b[1]-y)<h+b[3]))return false
    boxes.push([x,y,w,h]);return true
   }
   for(let wrap=Math.floor(corner.x/scale);wrap<=Math.floor((corner.x+W)/scale);wrap++){
    const x0=scale*(wrap+.5)-corner.x,minX=-x0/s,minY=-y0/s,maxX=(W-x0)/s,maxY=(H-y0)/s
    const visible=(a,i=0)=>a[i]<=maxX&&a[i+1]<=maxY&&a[i+2]>=minX&&a[i+3]>=minY
    function path(ctx,a){
     const p=a[6];let x=p[0]*s+x0,y=p[1]*s+y0
     ctx.moveTo(x,y)
     for(let i=2;i<p.length;i+=2){
      let u=p[i]*s+x0,v=p[i+1]*s+y0
      if(i+2<p.length&&Math.abs(x-u)<.7&&Math.abs(y-v)<.7)continue
      ctx.lineTo(u,v);x=u;y=v
     }
    }
    function shapes(k,ctx,fill,stroke,w){
     ctx.beginPath()
     for(let a of earth[k])if(visible(a)&&Math.max(a[2]-a[0],a[3]-a[1])*s>1)path(ctx,a)
     if(fill){ctx.fillStyle=fill;ctx.fill('evenodd')}
     ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke()
    }
    shapes('land',g,'#f8f6ec','#7ba5b5',.85)
    shapes('lakes',g,'#d3e7ee','#a4c4cf',.6)
    if(routes&&el('Roads').checked&&z>=4){
     let roads=[[],[],[],[]],ready=true
     const scan=set=>{for(let a of set)if(a[4]<=(z<5?0:z<7?1:z<8?2:3)&&visible(a))roads[a[4]].push(a)}
     if(z>=7){
      for(let b of routes[0])if(visible(b,1)){
       const key=b[0]
       if(loaded.has(key)){scan(loaded.get(key));continue}
       ready=false
       if(!pending.has(key)){
        pending.add(key)
        read('hwy'+key).then(r=>{loaded.set(key,r);pending.delete(key);queue()}).catch(error)
       }
      }
     }
     if(z<7)scan(routes[1])
     if(!ready&&!failed)note.textContent='Loading regional roads…'
     for(let k=3;k>=0;k--){
      g.beginPath()
      for(const a of roads[k]){
       path(g,a)
       if(z>=5.5+k*1.2&&a[5]&&Math.max(a[2]-a[0],a[3]-a[1])*s>32){
        const p=a[6]
        for(let j=2*Math.floor(p.length/4),i=0;i<p.length;i+=2,j=(j+2)%p.length){
         let x=x0+s*p[j],y=y0+s*p[j+1]
         if(x>pad+18&&x<W-pad-18&&y>pad+10&&y<H-pad-10){shields.push([k,a[5],x,y]);break}
        }
       }
      }
      g.strokeStyle=['#d68e4c','#e3b574','#c9b68e','#cfc9b5'][k]
      g.lineWidth=Math.max(.6,Math.min(5,(z-3)*.27+(1-k)*.45));g.stroke()
     }
    }
    if(z>=3)shapes('states',l,null,'#84959c',.9)
    shapes('borders',l,null,'#526c79',1.2)
    if(towns&&el('Towns').checked){
     l.textBaseline='middle';l.textAlign='left'
     const cutoff=[5000000,3000000,1200000,450000,120000,35000,8000,1800,500,1,0][Math.min(10,Math.floor(z))]
     for(const [pop,n,code,u,v] of towns){
      if(pop<cutoff)break
      if(u<minX||u>maxX||v<minY||v>maxY)continue
      const x=x0+s*u,y=y0+s*v,fs=pop>=100000?14:pop>=10000?13:12
      l.font=(pop>=10000?'bold ':'')+fs+'px system-ui'
      const w=l.measureText(n).width
      if(!reserve(x+w/2+5,y,w/2+10,10))continue
      l.beginPath();l.arc(x,y,pop>50000?3:2,0,Math.PI*2)
      l.lineWidth=3;l.strokeStyle='#fffdf6';l.stroke();l.fillStyle='#30495c';l.fill()
      l.strokeText(n,x+5,y);l.fillText(n,x+5,y)
     }
    }
   }
   l.font='bold 10px system-ui';l.textBaseline='middle';l.textAlign='center'
   for(let [k,n,x,y] of shields.sort((a,b)=>a[0]-b[0])){
    if(n.length>18||used.has(n)&&used.get(n).some(p=>Math.hypot(x-p[0],y-p[1])<220))continue
    const w=l.measureText(n).width/2+4
    if(!reserve(x,y,w+11,14))continue
    if(!used.has(n))used.set(n,[]);used.get(n).push([x,y])
    l.fillStyle=k===0?'#456788':'#fffffc';l.strokeStyle='#9b998b';l.lineWidth=.7
    l.beginPath();l.roundRect(x-w,y-7,w*2,14,3);l.fill();l.stroke()
    l.fillStyle=k===0?'white':'#665637';l.fillText(n,x,y)
   }
   if(!failed&&!pending.size)note.textContent=z<7?'Offline · Zoom in for local detail':'Offline · Regional reference'
  }
 }
 return {attach}
})()
