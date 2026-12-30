(()=>{
const el=$,v=k=>el(k).value,num=k=>Number(v(k)),set=(k,t)=>el(k).textContent=t,sel=(k,a,i=0)=>{el(k).replaceChildren(...a.map((t,j)=>new Option(t,j)));el(k).selectedIndex=i},on=(k,f)=>el(k).onclick=f
const coords=a=>a.map(n=>n.toFixed(4)).join(', '),nice=x=>Math.round(x*10)/10
const db=x=>x<=-999?'—':x
const bounds=['westBound','south','east','north'], controls=['areaRank','layer','amonth','channel','which','zone','timeline','first','last','target','floor','opacity','lost','shading']
let map,marks,grid,rect,overlay,pin,street,labels,cities,mode='inspect',corner,sites=[],rx,pack,working,controller,timer,selected,valuesNow=[],tool,pending=false,cache={},loadId=0
const outline=[-188,17,-64,72],mt=[-116.1,44.3,-104,49.1]
const {colors,breaks}=reliabilityScale, palette=['#1477af','#dd7824','#00795c','#bd4383','#694fb2','#9f492d','#219fa0','#94a82c','#d2a124','#445473','#7f352d','#1c4f30']
const hue=i=>palette[i]||'hsl('+((i*137)%360)+' 70% 41%)'
const getB=()=>bounds.map(num),latlon=s=>s.trim().split(/[,\s]+/).map(Number)
const wrapLon=x=>x < -180?x+360:x
const displayLon=x=>x>=172&&pack?.b[0]<-180?x-360:x
const center=(p,i)=>[p.b[3]-(Math.floor(i/p.nx)+.5)*(p.b[3]-p.b[1])/p.ny,wrapLon(p.b[0]+(i%p.nx+.5)*(p.b[2]-p.b[0])/p.nx)]
const box=b=>[[b[1],b[0]],[b[3],b[2]]]
const stride=p=>288*(1+3*p.mhz.length)
const areaClock=m=>civil.clock(pack?.year||num('mapYear'),m,el('zone').selectedIndex)
const offset=m=>areaClock(m).delta
const hh=(m,h)=>m*24+(h-offset(m)+24)%24
function toast(t){set('msg',t)}
function stop(){el('play').classList.remove('playing');clearInterval(timer);timer=null;set('play','Play')}
const zoneFmt=new Intl.DateTimeFormat('en-US',{timeZoneName:'short',hour:'2-digit'})
let prevTick=''
function updateClock(force=false,now=new Date()){
 const two=n=>String(n).padStart(2,'0'),m=now.getUTCMonth(),h=now.getUTCHours()
 set('localLabel','LOCAL · '+(zoneFmt.formatToParts(now).find(x=>x.type==='timeZoneName')?.value||'PC'))
 set('localNow',[now.getHours(),now.getMinutes(),now.getSeconds()].map(two).join(':'))
 set('zuluNow',now.toISOString().slice(11,19)+'Z')
 const key=now.toISOString().slice(0,13)
 if(!force&&prevTick===key)return
 prevTick=key
 civil.refreshHour(h)
 let freq,score,scope,year,mod,networkOrder
 if(!el('netPage').hidden){
 let x=window.netLive?.(m,h)
 if(!x){for(let i=0;i<3;i++){set('f'+i,'—');set('r'+i,'')}set('liveContext','Calculate the network for current UTC-hour rankings.');return}
 ;({freq,score,scope,year,mod}=x);networkOrder=x.ranked
 }else if(!el('area').hidden&&!pack){
 for(let i=0;i<3;i++){set('f'+i,'—');set('r'+i,'')}
 set('liveContext','Calculate area to rank channels for the shared setup.');return
 }else if(el('area').hidden){
 if(!pointReady||JSON.stringify(values())!==JSON.stringify(c.mhz)){
  for(let i=0;i<3;i++){set('f'+i,'—');set('r'+i,'')}
  set('liveContext',el('status').textContent||'Updating channel list…');return
 }
 freq=c.mhz;score=sets[active][m][h];scope=pointOrigin+' · '+c.tx[0]+' → '+c.rx[0];year=c.year;mod=c.mode
 }else{
 let p=pack;year=p.year;freq=p.mhz;mod=p.mode
 const w=1+3*freq.length,start=(24*m+h)*w+1
 if(selected){
 const a=selected.data[selected.j]
 score=freq.map((_,i)=>a[start+3*i]);scope='TX '+(selected.j+1)+' → '+coords(selected.pt)
 }else{
 const method=v('areaRank'),multi=method==='multi',j=multi?-1:num('which')-1,n=p.nx*p.ny,goal=Math.min(100,Math.max(1,num('target')))
 score=freq.map(()=>0);let count=0
 const hi=new Int16Array(freq.length),hits=new Int32Array(freq.length),bins=freq.map(()=>new Uint32Array(101))
 for(let i=0;i<n;i++){
 hi.fill(-1);hits.fill(0)
 for(let a=0;a<p.sites.length;a++){
 if(j>=0&&j!==a)continue
 const r=row(p,i,a)
 if(r[0]===-32768)continue
 for(let k=0;k<freq.length;k++){
 const val=r[start+3*k];hi[k]=Math.max(hi[k],val);if(val>=goal)hits[k]++
 }
 }
 if(hi[0]<0)continue
 for(let k=0;k<freq.length;k++){
 bins[k][hi[k]]++
 score[k]+=method==='mean'?hi[k]:hits[k]>=(multi?2:1)?100:0
 }
 count++
 }
 score=score.map((x,k)=>{
 if(!count)return -1
 if(method!=='low')return x/count
 let sum=0;return bins[k].findIndex(v=>(sum+=v)>=Math.ceil(count/10))
 })
 scope=({mean:'Mean REL',low:'10th percentile REL',multi:'Cells with 2+ TX ≥ '+goal+'%',reach:'Cells ≥ '+goal+'%'})[method]+' · incl. water · '+(j>=0?'TX '+(j+1):multi?'all transmitters':'best TX per cell')
 }}
 const sorted=networkOrder||freq.map((f,i)=>[f,score[i]]).filter(a=>a[1]>=0).sort((a,b)=>b[1]-a[1])
 for(let i=0;i<3;i++){
 let pair=sorted[i]
 set('f'+i,pair?pair[0].toFixed(3)+' MHz':'—')
 set('r'+i,pair?(pair[1]>0&&pair[1]<.1?'<0.1':nice(pair[1]))+'%':'')
 }
 set('liveContext',scope+'   •   '+mod+'   •   '+months[m]+' '+year+' forecast at '+two(h)+'00Z   •   '+(sorted.length&&sorted[0][1]===0?'All ranking scores zero':'Current UTC hour')+'   •   Last calculated settings')
}
setInterval(()=>updateClock(),1000)
document.addEventListener('visibilitychange',()=>updateClock(true))
window.addEventListener('hf-result',()=>updateClock(true))
updateClock(true)

const resultBtns=['anonKMZ','anonPNG','play','saveMap','mapcsv','tiff','exact']
let lastPoint='',lastArea=''
function draftMode(id){return {mode:v(id+'Mode'),snr:v(id+'Snr')===''?null:num(id+'Snr')}}
function fromPoint(){
 if(el('paste').value.trim())add()
 return {...draftMode('point'),year:num('pointYear'),mhz:values(),sites:sides.map((k,i)=>({name:v(k+'name').trim()||'Station '+(i+1),tx:site(k),send:antenna(k),watts:num(i?'reverse':'watts')}))}
}
function fromArea(){
 return {...draftMode('map'),year:num('mapYear'),mhz:v('mapfreq').trim().split(/[,;\s]+/).map(Number),sites:structuredClone(sites)}
}
let previousView=null
const activeSites=()=>sites.filter(s=>s.enabled!==false)
const replica=({name,tx,send,watts})=>structuredClone({name,tx,send,watts})
const generic=()=>defaultAntenna()
// Keep one-based values so saved station choices still refer to the same pins.
function transmitterOptions(list){
 const input=el('which'),previous=input.selectedOptions[0]?.site
 input.replaceChildren(...list.map((site,i)=>{
  const option=new Option(site.name,String(i+1))
  option.site=site
  return option
 }))
 if(list.length)input.selectedIndex=Math.max(0,list.indexOf(previous))
 input.disabled=!list.length||stats.includes(v('layer'))
}
function pairList(){
 const a=activeSites()
 set('activeCount',a.length+' of '+sites.length+' selected')
 sel('copyRxSource',sites.map(s=>s.name),Math.min(num('copyRxSource'),sites.length-1))
 if(!pack){
  const k=num('channel'),freq=v('mapfreq').split(/[,;\s]+/).filter(Boolean)
  transmitterOptions(a)
  sel('lost',a.map(s=>s.name),num('lost')<a.length?num('lost'):0)
  sel('channel',freq.map(x=>x+' MHz'),k<freq.length?k:0)
 }
}
on('allTx',()=>{sites.forEach(s=>s.enabled=true);edit();changed()})
on('copyRx',()=>{rx=structuredClone(sites[num('copyRxSource')].send);edit();changed();toast('Antenna copied. Edit the receiver independently below.')})
on('resetRx',()=>{rx=generic();edit();changed()})
on('copyNet',()=>{try{
 let p=window.networkSnapshot()
 if(!p)return toast('Open Network Planner first to create or load a network.')
 if(!confirm('Replace the area transmitter list with a copy of all network stations? Your grid and receiver will stay the same.'))return
 sites=p.sites.map((s,i)=>({...replica(s),enabled:i===0}));edit();changed()
}catch(e){toast(e.message)}})
function syncPoint(force=false){
 const p=fromPoint(),key=JSON.stringify(p)
 if(!force&&lastPoint===key)return
 if(controller)throw Error('Pause area calculation before changing shared settings.')
 ++loadId
 const initial=!sites.length,starter=initial&&isExamplePair(p)
 p.sites.forEach((s,i)=>{
 let j=sites.findIndex(t=>t.pointSlot===i)
 if(j<0&&!initial&&!force)return
 sites[j<0?sites.length:j]={...s,pointSlot:i,enabled:j<0?i===0:sites[j].enabled}
 })
 if(starter){
  sites.push({...exampleStation(montanaCities[2]),enabled:false})
  el('spacing').value=50
  bounds.forEach((k,i)=>el(k).value=mt[i])
  map.fitBounds(box(mt),{animate:false,padding:[12,12]})
 }
 rx??=generic()
 displayMode('map',p);el('mapYear').value=p.year;el('mapfreq').value=p.mhz.join(', ')
 pack=null;selected=null;stop();pin?.remove();overlay?.remove();overlay=null;el('detail').hidden=true
 for(const id of resultBtns)el(id).disabled=true
 for(const id of ['which','channel'])el(id).disabled=false
 for(const id of ['network','legend','explain','timeText','hover'])set(id,'')
 el('layer').value='rel';render();set('mapname','Area coverage');set('ayear',p.year);set('viewinfo','Choose transmitters and a receiver setup below.')
 el('setup').open=true;edit();changed();toast('Point settings loaded. Calculate area to build a new coverage map.')
 lastPoint=key;lastArea=JSON.stringify(fromArea())
 updateClock(true)
}
function syncArea(){
 if(!sites.length)return
 const p=fromArea()
 if(lastArea===JSON.stringify(p))return
 displayMode('point',p);el('pointYear').value=p.year;fill(p.mhz);el('paste').value=''
 sides.forEach((k,i)=>{
 let s=p.sites.find(t=>t.pointSlot===i)
 if(!s)return
 el(k+'name').value=s.name;el(k).value=s.tx.join(', ');el(i?'reverse':'watts').value=s.watts
 setAnt(k,s.send)
 })
 el('watts').oninput();preview();dirty('Shared area setup')
 lastPoint=JSON.stringify(fromPoint());lastArea=JSON.stringify(p)
}
window.areaDefaults={
 read(){
  const p={...fromArea(),...dims(),spacing:num('spacing'),rx:config(rx),view:Object.fromEntries(controls.map(k=>[k,v(k)]))}
  check(p,true)
  return p
 },
 write(p){
  if(controller)throw Error('Pause the area calculation first.')
  check(p,true)
  const pointKey=JSON.stringify(fromPoint())
  ++loadId;stop();useTool('inspect')
  sites=p.sites;rx=p.rx;putMode('map',p)
  el('mapYear').value=p.year;set('ayear',p.year);el('mapfreq').value=p.mhz.join(', ');el('spacing').value=p.spacing
  el('setup').open=true;edit();setBounds(p.b)
  sel('lost',activeSites().map(s=>s.name))
  previousView=p.view
  for(const k of controls)if(p.view[k]!==''&&k!=='which')el(k).value=p.view[k]
  const index=Number(p.view.which)-1
  if(el('which').options.length)el('which').selectedIndex=el('which').options[index]?index:0
  render();lastPoint=pointKey;lastArea=JSON.stringify(fromArea())
  toast('Default loaded. Calculate area to see predictions.')
 }
}
window.pointPlan=fromPoint
window.areaPlan=()=>{
 let p=sites.length?fromArea():fromPoint()
 if(!el('point').hidden&&JSON.stringify(fromPoint())!==lastPoint){p=fromPoint();p.sites.push(...sites.filter(s=>s.pointSlot==null))}
 p.sites=p.sites.map(replica);return p
}
window.showNetwork=()=>{
 stop();el('netPage').hidden=false;el('point').hidden=el('area').hidden=true
 for(let k of ['pointTab','areaTab','netTab'])el(k).classList.toggle('on',k==='netTab')
 updateClock(true)
}
window.netClock=()=>updateClock(true)

function tab(a){
 el('netPage').hidden=true;el('netTab').classList.remove('on')
 el('area').hidden=!a;el('point').hidden=a;el('pointTab').classList.toggle('on',!a);el('areaTab').classList.toggle('on',a)
 updateClock(true);if(!a){stop();return}
 if(!map){init();el('spacing').value=75;map.fitBounds(box(outline),{animate:false,padding:[12,12]});bounds.forEach((k,i)=>el(k).value=outline[i])}else map.invalidateSize()
}
on('areaTab',()=>{
 if(!el('area').hidden)return
 try{tab(true);syncPoint()}catch(e){tab(false);set('status',e.message);el('status').scrollIntoView()}
})
on('pointTab',()=>{
 if(!el('point').hidden)return
 try{if(!el('area').hidden||JSON.stringify(fromPoint())===lastPoint)syncArea();tab(false)}catch(e){toast(e.message);tab(true)}
})

function init(){
 map=L.map('map',{minZoom:2,maxZoom:15,zoomSnap:.25,worldCopyJump:false,maxBounds:[[-85,-320],[85,320]],preferCanvas:true}).setView([40,-97],4)
 map.createPane('heat');map.getPane('heat').style.zIndex=410;map.getPane('heat').style.pointerEvents='none'
 map.createPane('border');map.getPane('border').style.zIndex=415;map.getPane('border').style.pointerEvents='none'
 Atlas.attach(map,'a');map.on('moveend resize',paint);map.on('movestart',()=>{for(const id of Object.keys(regions))el(id).classList.remove('on')})
 L.control.scale({metric:false}).addTo(map)
 marks=L.layerGroup().addTo(map)
 map.on('click',clickMap);map.on('mousemove',e=>{let a=e.latlng;if(mode==='box'&&corner){rect.setBounds([corner,a]);return}let i=cell(a);if(i>=0)set('hover',coords(center(pack,i))+'  •  '+description(valuesNow[i]))})
 
 sel('amonth',months,0);sel('first',hours.map(fmt),6);sel('last',hours.map(fmt),18);areaClock(0).relabel('first','last');set('timeText',areaClock(0).both(num('timeline')))
 useTool('inspect')
}
function useTool(k){
 mode=k;corner=null
 if(k!=='place')tool=null
 const adding=k==='add',placing=k==='place'
 el('mapAdd').classList.toggle('on',adding)
 el('mapAdd').setAttribute('aria-pressed',String(adding))
 el('finishPins').hidden=!(adding||placing)
 set('mapPrompt',adding?'Click to add stations. New rows start with Model set to No.':placing?'Click to move '+tool.name+'.':'')
 for(let x of ['inspect','exact','box'])el(x).classList.toggle('on',k===x)
 el('map').style.cursor=k==='inspect'?'grab':'crosshair'
 if(k==='box')toast('Click two opposite corners on the map.')
 else if(k==='exact')toast('Click anywhere for a fresh point calculation using the selected transmitter, or all sites in network mode.')
 else if(k==='inspect')toast(pending?'Setup changed. Calculate area to update the displayed map.':'')
}
on('box',()=>useTool('box'));on('exact',()=>useTool('exact'));on('inspect',()=>useTool('inspect'))
function cell(a){
 if(!pack)return -1
 const {nx,ny,b}=pack,x=Math.floor(nx*(displayLon(a.lng)-b[0])/(b[2]-b[0])),y=Math.floor(ny*(b[3]-a.lat)/(b[3]-b[1]))
 return x>=0&&x<nx&&y>=0&&y<ny?y*nx+x:-1
}
function clickMap(e){
 if(controller)return
 const a=e.latlng.wrap()
 if(mode==='add'){appendStation(a,true);return}
 if(mode==='place'){
  if(sites.includes(tool)){tool.tx=[+a.lat.toFixed(6),+a.lng.toFixed(6)];edit();if(tool.enabled!==false)changed()}
  useTool('inspect');return
 }
 if(mode==='box'){
 if(e.latlng.lng < -188||e.latlng.lng>180){toast('Choose a rectangle within −188° to 180°.');return} a.lng=e.latlng.lng
 if(!corner){corner=a;toast('Click the opposite corner.');if(rect)rect.remove();rect=L.rectangle([a,a],rectStyle).addTo(map);return}
 let b=L.latLngBounds(corner,a);setBounds([b.getWest(),b.getSouth(),b.getEast(),b.getNorth()],false);useTool('inspect');return
 }
 if(!pack)return
 if(mode==='exact'){inspect([a.lat,a.lng],-1);return}
 let i=cell(a);if(i<0){toast('Outside this grid. Use Exact point to calculate here.');return}
 inspect(center(pack,i),i)
}
function config(a){return {...a}}
function stationIcon(index){
 return {className:index<0?'pin excluded':'pin',html:index<0?'–':String(index+1),iconSize:[24,24]}
}
function edit(){
 if(mode==='place'&&!sites.includes(tool))useTool('inspect')
 el('stations').replaceChildren();el('rxModel').replaceChildren()
 function field(row,label,val,cb,opts){
 let l=document.createElement('label'),x=document.createElement(opts?'select':'input');l.append(label+' ',x);row.append(l)
 if(opts)for(let [a,b] of Object.entries(opts))x.add(new Option(b,a))
 else x.type=typeof val==='number'?'number':'text'
 x.value=val;x.onchange=()=>{cb(x.type==='number'?+x.value:x.value);changed()};return x
 }
 function ant(row,a){
 field(row,'Antenna',a.kind,n=>{a.kind=n;if(isT(n))for(let key in extra)a[key]??=extra[key];edit()},types)
 field(row,hLabel(a.kind),a.feet,n=>a.feet=n)
 if(isT(a.kind)){
 for(let [key,label] of Object.entries({low:a.kind==='vee'?'Ends ft':'Low ft',length:'Length ft',gap:'Gap in',ohm:'Load Ω'})){
 if(key==='low'&&a.kind==='flat'||a.kind==='wire'&&['gap','ohm'].includes(key))continue
 field(row,a.kind==='wire'&&key==='low'?'End A ft':label,a[key]??extra[key],n=>a[key]=n).step='any'
 }
 }
 if(a.kind==='wire')field(row,'End B ft',a.end,n=>a.end=n)
 const m=field(row,'Aim',a.manual?'fixed':'auto',n=>{a.manual=n==='fixed';h.disabled=!a.manual},{auto:'Auto',fixed:'Fixed'})
 const h=field(row,a.kind==='tilt'?'High end °':'True °',a.heading,n=>a.heading=n);h.disabled=!a.manual;h.step=.1
 }
 function btn(r,t,fn){let b=document.createElement('button');b.textContent=t;b.onclick=fn;r.append(b)}
 function refreshRows(){
  const active=activeSites()
  sites.forEach((s,i)=>{
   const row=el('stations').rows[i],yes=s.enabled!==false
   row.dataset.model=yes?'yes':'no'
   const badge=row.querySelector('[role=img]'),icon=stationIcon(active.indexOf(s))
   badge.className=icon.className
   badge.textContent=icon.html
   badge.title=(yes?'Map pin '+icon.html:'Excluded from model')+(s.pointSlot!=null?' · Linked to Point-to-Point':'')
   badge.setAttribute('aria-label',badge.title)
  })
 }
 sites.forEach((s,i)=>{
  const row=el('stations').insertRow(),a=s.send,inputs={}
  function control(key,value,change,choices){
   const cell=row.insertCell(),x=document.createElement(choices?'select':'input')
   if(choices)for(const [id,text] of Object.entries(choices))x.add(new Option(text,id))
   else if(typeof value==='number'){x.type='number';x.step='any'}
   else x.type='text'
   x.dataset.field=key;inputs[key]=x
   const title=el('txTable').tHead.rows[0].cells[cell.cellIndex].textContent
   x.title=title;x.setAttribute('aria-label','Station '+(i+1)+' '+title)
   x.value=value
   x.onchange=()=>{if(x.disabled)return;change(x.type==='number'?Number(x.value):x.value)
    if(key==='model'||s.enabled!==false)changed()
    else{pairList();markers()}
   }
   cell.append(x)
   return x
  }
  const name=control('name',s.name,v=>{s.name=v.trim()||'TX '+(i+1);name.value=s.name})
  name.maxLength=60
  const badge=document.createElement('span');badge.setAttribute('role','img');name.before(badge)
  control('model',s.enabled===false?'no':'yes',v=>{s.enabled=v==='yes';refreshRows()},{yes:'Yes',no:'No'})
  const pos=control('tx',s.tx.join(', '),v=>{
   const pt=latlon(v)
   if(validCoord(pt))s.tx=pt
   else alert('Enter latitude and longitude, separated by a comma.')
   pos.value=s.tx.join(', ')
  })
  control('watts',s.watts,v=>s.watts=v)
  control('kind',a.kind,v=>{a.kind=v;updateFields()},types)
  for(const key of ['feet','low','end','length','gap','ohm'])control(key,a[key]??extra[key],v=>a[key]=v)
  control('aim',a.manual?'fixed':'auto',v=>{a.manual=v==='fixed';updateFields()},{auto:'Auto',fixed:'Fixed'})
  control('heading',a.heading,v=>a.heading=v)
  function updateFields(){
   const wire=a.kind==='wire',folded=isT(a.kind)&&!wire
   if(isT(a.kind))for(const key in extra)a[key]??=extra[key]
   for(const [key,used] of Object.entries({low:wire||folded&&a.kind!=='flat',end:wire,length:wire||folded,gap:folded,ohm:folded,heading:a.manual})){
    const x=inputs[key]
    x.disabled=!used;x.value=used?a[key]:''
   }
   inputs.feet.title=hLabel(a.kind)
   inputs.low.title=wire?'End A (ft)':a.kind==='vee'?'Both ends (ft)':'Low end (ft)'
   inputs.heading.title=a.manual?'True bearing in degrees':'Auto aims separately for each cell'
  }
  updateFields()
  const actions=row.insertCell()
  btn(actions,'Place',()=>{tool=s;startPlacement('place')})
  btn(actions,'Remove',()=>{
   if(tool===s)useTool('inspect')
   sites.splice(i,1);edit();if(s.enabled!==false)changed()
  })
  actions.lastChild.disabled=sites.length===1
 })
 refreshRows()
 ant(el('rxModel'),rx);pairList();markers()
}
function markers(){
 const a=activeSites()
 map.hfPins=a.filter(s=>validCoord(s.tx)).map(s=>s.tx);map.fire('stationpins')
 marks.clearLayers();sites.forEach(s=>{
 const i=a.indexOf(s),off=i<0
 if(!validCoord(s.tx))return
 const label=document.createElement('span');label.textContent=s.name+' · '+s.watts+' W'+(off?' · Model No':'')
 L.marker([s.tx[0],displayLon(s.tx[1])],{icon:L.divIcon(stationIcon(i)),draggable:!el('buildMap').disabled,title:s.name})
 .bindTooltip(label).on('dragend',e=>{
 if(controller)return
 const pt=e.target.getLatLng().wrap()
 s.tx=[+pt.lat.toFixed(6),+pt.lng.toFixed(6)]
 useTool('inspect');edit();if(!off)changed();toast(s.name+' moved to '+coords(s.tx)+(off?'. Model is No.':'. Calculate area to update coverage.'))
 }).addTo(marks)
 })
}
const validCoord=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&Math.abs(a[0])<=90&&Math.abs(a[1])<=180
const validAnt=a=>a&&Object.hasOwn(types,a.kind)&&Number.isInteger(a.feet)&&a.feet>=1&&a.feet<=300&&typeof a.manual==='boolean'&&Number.isFinite(a.heading)&&a.heading>=0&&a.heading<360
const rectStyle={color:'#103e53',weight:2,dashArray:'6 5',fill:false,interactive:false,pane:'border'}
function dims(){
 let b=getB(),s=num('spacing')
 if(!(b[0]>=-188&&b[2]-b[0]<=360&&b[0]<b[2]&&b[2]<=180&&b[1]>=-85&&b[1]<b[3]&&b[3]<=85&&s>=1))throw Error('Check bounds and spacing. West must be less than east, latitude within ±85°.')
 return {b,nx:Math.ceil(69.093*(b[2]-b[0])*Math.cos((b[1]+b[3])*Math.PI/360)/s),ny:Math.ceil(69.093*(b[3]-b[1])/s)}
}
function changed(){
 if(pack){
 previousView=Object.fromEntries(controls.map(k=>[k,v(k)]));previousView.lost='0'
 ++loadId;pack=null;selected=null;stop();pin?.remove();overlay?.remove();overlay=null;el('detail').hidden=true
 for(const id of resultBtns)el(id).disabled=true
 for(const id of ['which','channel'])el(id).disabled=false
 for(const id of ['network','legend','explain','hover'])set(id,'')
 set('mapname','Area coverage');updateClock(true)
 }
 set('viewinfo',activeSites().length+' TX · hypothetical RX '+desc(rx)+' · calculation pending')
 pairList();sunClock()
 pending=true;markers();if(rect)rect.remove()
 try{let p=dims();rect=L.rectangle(box(p.b),rectStyle).addTo(map);set('size',p.nx+' × '+p.ny+' • '+(p.nx*p.ny*activeSites().length).toLocaleString()+' paths');toast('Calculate area to update coverage.')}catch(e){toast(e.message)}
}
function setBounds(b,zoom=true){bounds.forEach((k,i)=>el(k).value=+b[i].toFixed(6));changed();if(zoom)map.fitBounds(box(b),{padding:[16,16]})}
for(let k of [...bounds,'spacing','mapYear'])el(k).onchange=changed
el('mapfreq').oninput=changed
const regions={us:outline,demo:[-125,24,-66,50],montana:mt,hawaii:[-161,18.7,-154.6,22.6],ak:[-180,50.7,-129,71.8],west:[-188,50.8,-180,53.5],pr:[-68.1,17.75,-65.1,18.65]}
for(const [key,b] of Object.entries(regions))on(key,()=>{
 let view=key==='west'&&pack?.b[0]>=0?[172,50.8,180,53.5]:b
 map.fitBounds(box(view),{padding:[14,14],animate:false})
 for(const id of Object.keys(regions))el(id).classList.toggle('on',key===id)
 if(pack&&!L.latLngBounds(box(pack.b)).intersects(L.latLngBounds(box(view))))toast('Outside the calculated grid. Fit results returns to your coverage.')
 else if(!pending)toast('')
})
on('gridus',()=>setBounds(outline))
on('exampleUS',()=>demo())
on('nowBtn',()=>{stop();const t=new Date(),m=t.getUTCMonth();el('amonth').value=m;el('timeline').value=(24+t.getUTCHours()+offset(m))%24;render()})

on('extent',()=>{let b=map.getBounds();setBounds([Math.max(-188,b.getWest()),Math.max(-85,b.getSouth()),Math.min(180,b.getEast()),Math.min(85,b.getNorth())],false)})
function startPlacement(k){
 if(controller)return
 el('setup').open=true
 useTool(k)
 map.invalidateSize({pan:false})
 el('pinTools').scrollIntoView({block:'start'})
}
function appendStation(a,fromMap){
 let n=sites.length+1
 while(sites.some(s=>s.name==='TX '+n))n++
 const name='TX '+n
 sites.push({watts:sites[0].watts,send:defaultAntenna(),tx:[+a.lat.toFixed(6),+a.lng.toFixed(6)],name,enabled:false})
 edit()
 if(!pack)changed()
 const scroller=el('stationScroll')
 scroller.scrollTop=scroller.scrollHeight
 if(fromMap){
  el('pinTools').scrollIntoView({block:'start'})
  set('mapPrompt',name+' added · Model No. Click again to add another station or choose Done.')
 }else{
  scroller.scrollLeft=0
  el('stations').lastChild.querySelector('input').select()
 }
}
on('addSite',()=>{useTool('inspect');appendStation(map.getCenter().wrap(),false)})
on('addSiteMap',()=>startPlacement('add'))
on('mapAdd',()=>mode==='add'?useTool('inspect'):startPlacement('add'))
on('finishPins',()=>{useTool('inspect');el('stationScroll').scrollIntoView({block:'center'})})
document.addEventListener('keydown',e=>{if(!el('area').hidden&&e.key==='Escape'&&['place','add'].includes(mode))useTool('inspect')})
on('copyPoint',()=>{try{syncPoint(true)}catch(e){toast(e.message)}})
on('mtNet',()=>{sites=[...montanaCities,['Billings',45.78,-108.50],['Helena',46.59,-112.04]].map(([name,...tx],i)=>({name,tx,watts:100,send:defaultAntenna(true),enabled:i===0}));edit();el('spacing').value=50;setBounds(mt)})
function check(p,setupOnly=false){
 for(let a of [p.rx,...p.sites.map(s=>s.send)])if(isT(a.kind)){
 if(![a.length,...(a.kind==='wire'?[a.end]:[a.gap,a.ohm]),...(a.kind==='flat'?[]:[a.low])].every(Number.isFinite))throw Error('Check T2FD dimensions.')
 geom(a)
 }
 checkMode(p)
 if(!Number.isInteger(p.year)||!sun[p.year])throw Error('Invalid year.')
 if(!Array.isArray(p.sites)||!p.sites.length||!p.sites.every(s=>typeof s.name==='string'&&validCoord(s.tx)&&validAnt(s.send)&&Number.isInteger(s.watts)&&s.watts>=1&&s.watts<=99999)||!validAnt(p.rx))throw Error('Check transmitter positions, power (1–99,999 W), antenna heights (1–300 ft) and headings (0–359.9°).')
 if(!Array.isArray(p.mhz)||!p.mhz.length||!p.mhz.every(x=>Number.isFinite(x)&&valid(x))||new Set(p.mhz).size!==p.mhz.length)throw Error('Enter unique channels between 2 and 30 MHz, in 1 kHz steps.')
 let n=p.nx*p.ny*p.sites.length
 if(!Number.isInteger(p.nx)||!Number.isInteger(p.ny)||p.nx<1||p.ny<1||!setupOnly&&n*stride(p)*2>384*1024**2)throw Error('This grid needs more than 384 MiB of prediction data. Increase spacing, split the region or reduce channels.')
 if(!Array.isArray(p.b)||p.b.length!==4||!p.b.every(Number.isFinite)||!(p.b[0]>=-188&&p.b[2]-p.b[0]<=360&&p.b[2]<=180&&p.b[0]<p.b[2]&&p.b[1]>=-85&&p.b[3]<=85&&p.b[1]<p.b[3]))throw Error('Invalid extent.')
}
async function request(p,s,pt,signal){
 if(s.tx.every((a,i)=>a.toFixed(2)===pt[i].toFixed(2)))return new Int16Array(stride(p)).fill(-32768)
 const resp=await atlasRequest('/cell',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({snr:p.snr,year:p.year,tx:s.tx,rx:pt,mhz:p.mhz,send:s.send,receive:p.rx,watts:s.watts})})
 if(!resp.ok)throw Error((await resp.text()).slice(0,240))
 const a=new Int16Array(await resp.arrayBuffer());if(a.length!==stride(p))throw Error('Incomplete data.');return a
}
function row(p,i,j){const w=stride(p),k=(j*p.nx*p.ny+i)*w;return p.data.subarray(k,k+w)}
on('cancelMap',()=>controller?.abort())
function lock(on){
 el('mapAdd').disabled=on
 el('mapMode').disabled=el('mapSnr').disabled=el('mapApply').disabled=on
 el('setup').querySelectorAll('input,button,select').forEach(o=>{if(on){o.dataset.prev=o.disabled;o.disabled=true}else if(o.dataset.prev!==undefined)o.disabled=o.dataset.prev==='true'})
 for(let k of ['exampleUS','openMap','buildMap'])el(k).disabled=on
 el('cancelMap').hidden=el('progress').hidden=!on;markers()
}
on('buildMap',async()=>{
 let p
 try{
 p={...readMode('map'),...dims(),year:num("mapYear"),spacing:num('spacing'),sites:activeSites().map(replica),rx:config(rx),mhz:v('mapfreq').trim().split(/[,;\s]+/).map(Number)}
 if(!p.sites.length)throw Error('Select at least one transmitter.')
 check(p);useTool('inspect');stop();lock(true);controller=new AbortController()
 let count=p.nx*p.ny,total=count*p.sites.length,next=0,done=0,t=Date.now()
 p.data=new Int16Array(stride(p)*total)
 el('progress').max=total;el('progress').value=0;set('progressText','Starting…');toast('Calculating in the background. Completed paths are kept temporarily in this tab.')
 async function worker(){
 while(next<total&&!controller.signal.aborted){
 let id=next++,i=id%count,j=Math.floor(id/count)
 let a=await request(p,p.sites[j],center(p,i),controller.signal)
 row(p,i,j).set(a);done++;el('progress').value=done
 set('progressText',done+' / '+total+' paths · '+Math.round((Date.now()-t)/1000)+' s')
 }}
 await Promise.all(Array.from({length:Math.min(6,total,navigator.hardwareConcurrency||4)},worker))
 if(done!==total)throw new DOMException('Paused','AbortError')
 p.view={...previousView,...Object.fromEntries(['amonth','zone','timeline','which'].map(k=>[k,v(k)]))}
 for(const k of controls)if(!previousView||!(k in previousView))p.view[k]=v(k)
 install(p,true);toast('Calculation complete. All 12 months and 24 hours are available.')
 }catch(e){controller?.abort();toast(e.name==='AbortError'?'Paused. Click Calculate area to reuse finished paths.':e.message)}
 finally{lock(false);controller=null}
})
async function demo(){
 const k='us',o={name:'US overview',b:outline,nx:62,ny:39,spacing:100}
 if(pack?.region==='us'&&pack.sample&&pack.nx===62&&!pending){el('us').click();return}
 el('exampleUS').disabled=el('buildMap').disabled=true
 toast('Opening '+o.name+'…')
 let id=++loadId
 try{
 let a={kind:'dipole',feet:30,heading:0,manual:false}
 const packed=new Int16Array(await (await atlasRequest('/web/us.bin')).arrayBuffer())
 const data=new Int16Array(packed.length),n=o.nx,w=2880
 for(let offset=0;offset<packed.length;offset+=w*n){
  for(let j=0;j<w;j++){
   let sum=0
   for(let x=0;x<n;x++)data[offset+x*w+j]=(sum+=packed[offset+j*n+x])
  }
 }
 if(id!==loadId||controller)return
 install({mode:'SSB',snr:45,b:o.b,nx:o.nx,ny:o.ny,spacing:o.spacing,region:k,year:2027,sites:[{name:'Denver',tx:[39.74,-104.99],watts:100,send:a}],rx:a,mhz:[3.9,7.2,14.2],data,sample:true})
 }catch(e){toast(e.message)}finally{el('exampleUS').disabled=el('buildMap').disabled=false}
}

function install(p,keep=false){
 check(p);if(p.data.length!==p.nx*p.ny*p.sites.length*stride(p))throw Error('Invalid map size.')
 ++loadId;stop();for(const id of resultBtns)el(id).disabled=false;pack=p;previousView=null;selected=null;if(pin)pin.remove();el('detail').hidden=true
 putMode('map',p);set('ayear',p.year);el('mapYear').value=p.year;if(!keep)sites=p.sites.map(replica);rx=config(p.rx);edit();el('mapfreq').value=p.mhz.join(', ');el('spacing').value=p.spacing
 bounds.forEach((k,i)=>el(k).value=p.b[i]);if(rect)rect.remove()
 set('size',p.nx+' × '+p.ny+' • '+p.nx*p.ny*p.sites.length+' paths')
 set('mapname',(p.sample?(p.region==='us'?'US overview':'Saved example'):p.sites.length===1?p.sites[0].name:'Network')+' · '+(p.nx*p.ny).toLocaleString()+' cells')
 set('viewinfo',modeText(p)+'  /  '+(p.sites.length===1?p.sites[0].watts+' W · '+desc(p.sites[0].send):p.sites.length+' TX')+'  /  '+p.mhz.length+' ch  /  Hypothetical RX at every cell · '+desc(rx)+'  /  12 months × 24 hours')
 sel('channel',p.mhz.map(x=>x+' MHz'),0)
 const names=p.sites.map((s,i)=>(i+1)+' · '+s.name)
 transmitterOptions(p.sites);sel('lost',names)
 el('layer').value='rel'
 if(!p.view){el('target').value=70;el('floor').value=0;el('opacity').value=64;el('timeline').value=12;el('amonth').value=0;el('zone').selectedIndex=6;if(p.sample){let d=new Date(),m=d.getUTCMonth();el('amonth').value=m;el('timeline').value=(24+d.getUTCHours()+offset(m))%24}}
 if(p.view)for(let k of controls)if(typeof p.view[k]==='string'){let prev=v(k);el(k).value=p.view[k];if(v(k)==='')el(k).value=prev}
 el('setup').open=false;set('progressText','');pending=false;useTool('inspect')
 set('network',p.sites.map((s,i)=>(i+1)+' · '+s.name+' · '+coords(s.tx)+' · '+s.watts+' W · '+desc(s.send)).join('   |   '))
 if(!keep)lastArea=JSON.stringify(fromArea())
 set('hover','Click any cell for its monthly and hourly breakdown.');el('fitMap').click();render();updateClock(true)
}
on('fitMap',()=>{if(pack)map.fitBounds(box(pack.b),{padding:[18,18],animate:false})})
const txt={rel:'Hourly REL for the selected frequency.',avg:'Average across all 24 hours of the selected month.',win:'Mean across the inclusive hour range. A later first hour spans midnight.',min:'Lowest hourly reliability in the selected window.',hours:'Number of hours out of 24 meeting the target.',bestf:'Frequency with the highest REL for this hour. Color identifies the channel.',best:'Highest single-channel REL at this hour.',month:'Month with the highest all-day mean for this frequency.',signal:'Median received power in dBW for this hour.',snr:'Median signal-to-noise ratio in dB-Hz for this hour.',station:'Highest REL by site on this frequency at this hour.',count:'How many transmitters meet the target on this frequency at this hour.',loss:'Orange cells meet the target only through the site selected for the outage.'}
const timed=['rel','bestf','best','signal','snr','station','count','loss']
const stats=['station','count','loss']
const keys=['bestf','month','station']
const unit={signal:' dBW',snr:' dB-Hz',hours:' h',count:' sites',loss:''}
for(const k of ['mapMode','mapSnr'])el(k).addEventListener('input',()=>{if(map&&sites.length)changed()})
function state(){
 let l=v('layer'),m=num('amonth'),h=num('timeline'),k=num('channel'),j=num('which')-1
 const range=hours.filter(x=>(x-num('first')+24)%24<=(num('last')-num('first')+24)%24)
 return {l,m,h,k,j:stats.includes(l)?-1:j,t:hh(m,h),range,target:Math.min(100,Math.max(0,num('target'))),lost:num('lost'),floor:num('floor')}
}
let st
function metric(i){
 const {l,m,k,j,t,range,target,lost}=st,p=pack,F=p.mhz.length,W=1+F*3
 let win=-Infinity,value=null,who=-1,hits=0,out=false,score=null,fb=k
 for(let a=0;a<p.sites.length;a++){
 if(j>=0&&a!==j)continue
 let r=row(p,i,a);if(r[0]===-32768)continue
 const rel=(time,f=k)=>r[W*time+1+3*f]
 let x=rel(t),result=x,freq=k
 if(l==='bestf'||l==='best'){for(let f=0;f<F;f++)if(rel(t,f)>x){x=rel(t,f);freq=f}result=l==='bestf'?freq:x}
 if(l==='signal'||l==='snr'){x=r[W*t+3*k+(l==='signal'?2:3)];if(x<=-999)continue;result=x}
 if(l==='avg'||l==='month'||l==='hours'){
 x=-1
 for(let mo=l==='month'?0:m;mo<=(l==='month'?11:m);mo++){
 let sum=0;for(let h=0;h<24;h++){let y=rel(mo*24+h);sum+=l==='hours'?+(y>=target):y}
 let mean=l==='hours'?sum:sum/24
 if(mean>x){x=mean;result=l==='month'?mo:mean}
 }}
 if(l==='win'||l==='min'){let b=range.map(h=>rel(hh(m,h)));x=result=l==='min'?Math.min(...b):b.reduce((n,v)=>n+v,0)/b.length}
 if(stats.includes(l)&&x>=target){hits++;if(a===lost)out=true}
 if(x>win){win=x;who=a;value=result;fb=freq}
 }
 if(who<0)return null
 if(l==='station')value=who
 if(l==='count')value=hits
 if(l==='loss')value=+(out&&hits===1)
 if(keys.includes(l)&&win===0)return null
 return {x:value,who,score:win,fb}
}
const ramps=['#723e94','#c94458','#ec7f46','#f4bd4c','#91cb60','#32a487','#00604d']
function cuts(l){return l==='signal'?[-180,-160,-150,-140,-130,-120,-110]:l==='snr'?[-10,10,20,30,40,45,60]:l==='hours'?[0,1,5,9,13,17,21]:breaks}
function name(l,i){return l==='month'?months[i]:l==='bestf'?pack.mhz[i]+' MHz':l==='station'?'TX '+(i+1):''}
function color(a){
 if(!a)return 'transparent'
 let l=st.l,x=a.x
 if(l==='loss')return x?'#dc570c':'transparent'
 if(l==='count')return x===0?'#c23345':x===1?'#eeb138':'#008461'
 if(!unit[l]&&(a.score<st.floor))return 'transparent'
 if(keys.includes(l))return hue(x)
 const b=cuts(l);let idx=0;while(idx<6&&x>=b[idx+1])idx++
 return (unit[l]?ramps:colors)[idx]
}
function description(a){
 if(!a)return 'No usable result'
 const l=st.l
 return (keys.includes(l)?name(l,a.x)+' · '+nice(a.score)+'%':l==='loss'?(a.x?'Coverage lost':'No loss'):nice(a.x)+(unit[l]??'%'))+(l==='station'||l==='count'||l==='loss'?'':' · TX '+(a.who+1))+(l==='best'?' · '+pack.mhz[a.fb]+' MHz':'')
}
// Paint only the visible portion at screen resolution, in geographic grid coordinates.
function paint(output=false,west,east){
 const full=output===true
 if(!pack||!overlay||!st||el('area').hidden)return
 const p=pack,{nx,ny,b}=p,sz=map.getSize(),pad=72
 const ratio=(b[2]-b[0])*Math.cos((b[1]+b[3])*Math.PI/360)/(b[3]-b[1])
 const fraction=full?(east-west)/(b[2]-b[0]):1
 const W=full?Math.max(1,Math.round(2400*Math.min(1,ratio)*fraction)):sz.x+pad*2,H=full?Math.max(1,Math.round(2400*Math.min(1,1/ratio))):sz.y+pad*2,start=map.containerPointToLayerPoint([-pad,-pad])
 const canvas=full?document.createElement("canvas"):overlay.canvas
 if(!full)L.DomUtil.setPosition(canvas,start);canvas.width=W;canvas.height=H
 const ctx=canvas.getContext('2d'),im=ctx.createImageData(W,H),out=im.data
 const smooth=interpolate(),l=st.l,scalar=unit[l],stops=cuts(l),paletteNow=scalar?ramps:colors
 const memo=new Map()
 function rgb(c){
  if(!memo.has(c)){
   ctx.fillStyle=c
   const hex=ctx.fillStyle
   memo.set(c,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)))
  }
  return memo.get(c)
 }
 const indexColors=paletteNow.map(rgb)
 const table=new Uint8ClampedArray(4001*4)
 if(smooth){
  let k=0
  for(let n=0;n<=4000;n++){
   const val=n/10-220
   while(k<6&&val>=stops[k+1])k++
   const f=!scalar||k===6?0:Math.max(0,(val-stops[k])/(stops[k+1]-stops[k]))
   for(let c=0;c<3;c++)table[4*n+c]=indexColors[k][c]*(1-f)+indexColors[Math.min(k+1,6)][c]*f
   table[4*n+3]=255
  }
 }
 const xs=new Float64Array(W),ids=new Int32Array(W)
 for(let x=0;x<W;x++){
  const lng=full?west+(x+.5)*(east-west)/W:map.containerPointToLatLng([x+.5-pad,0]).lng
  xs[x]=nx*(lng-b[0])/(b[2]-b[0])
  ids[x]=Math.floor(xs[x])
 }
 const vals=Float32Array.from(valuesNow,v=>v?v.x:NaN)
 // A light separable filter reduces stair steps at sharp propagation boundaries.
 // Keep missing cells blank and leave small user grids and raw data untouched.
 if(smooth&&nx>=8&&ny>=8){
  for(const step of [1,nx]){
   const a=vals.slice()
   for(let i=0;i<a.length;i++){
    const j=step===1?i%nx:Math.floor(i/nx)
    if(!j||j===(step===1?nx:ny)-1)continue
    if(Number.isFinite(a[i-step])&&Number.isFinite(a[i+step]))vals[i]=.16*a[i-step]+.68*a[i]+.16*a[i+step]
   }
  }
 }
 const rawColors=smooth?null:valuesNow.map(a=>{let s=color(a);return s==='transparent'?null:rgb(s)})
 for(let y=0;y<H;y++){
  const lat=full?b[3]-(y+.5)*(b[3]-b[1])/H:map.containerPointToLatLng([0,y+.5-pad]).lat,gy=ny*(b[3]-lat)/(b[3]-b[1])
  if(gy<0||gy>=ny)continue
  const nearest=Math.floor(gy)*nx,v=Math.max(0,gy-.5),j=Math.floor(v),fy=v-j,r0=j*nx,r1=Math.min(j+1,ny-1)*nx
  for(let x=0;x<W;x++){
   if(ids[x]<0||ids[x]>=nx)continue
   const idx=nearest+ids[x],dest=(y*W+x)*4
   if(!smooth){
    let c=rawColors[idx];if(c){out[dest]=c[0];out[dest+1]=c[1];out[dest+2]=c[2];out[dest+3]=255}
    continue
   }
   if(!Number.isFinite(vals[idx])||(!scalar&&st.floor>0&&valuesNow[idx].score<st.floor))continue
   const u=Math.max(0,xs[x]-.5),i=Math.floor(u),right=Math.min(i+1,nx-1),fx=u-i
   let val=(vals[r0+i]*(1-fx)+vals[r0+right]*fx)*(1-fy)+(vals[r1+i]*(1-fx)+vals[r1+right]*fx)*fy
   if(!Number.isFinite(val))val=vals[idx]
   const t=4*Math.max(0,Math.min(4000,Math.round((val+220)*10)))
   out[dest]=table[t];out[dest+1]=table[t+1];out[dest+2]=table[t+2];out[dest+3]=table[t+3]
  }
 }
 if(full){
  const opacity=num('opacity')/100
  for(let i=3;i<out.length;i+=4)out[i]*=opacity
 }
 ctx.putImageData(im,0,0)
 return canvas
}
for(const kind of ['KMZ','PNG'])on('anon'+kind,async()=>{
 try{
 if(!pack)return
 stop()
 if(['bestf','station','loss'].includes(st.l))throw Error('This layer encodes a station or channel. Choose reliability or coverage gaps for a private export.')
 const [left,south,right,north]=pack.b
 // Split on the date line. Render both pieces from the same grid, before encoding.
 const spans=kind==='KMZ'&&left< -180&&right> -180?[[left,-180],[-180,right]]:[[left,right]]
 const tiles=spans.map(([a,b])=>{
  const offset=b<=-180?360:0
  return {west:a+offset,east:b+offset,north,south,canvas:paint(true,a,b)}
 })
 const images=await Promise.all(tiles.map(async({west,east,north,south,canvas})=>{
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob)throw Error('Could not render overlay.')
  return {west,east,north,south,png:new Uint8Array(await blob.arrayBuffer())}
 }))
 download('Coverage.'+kind.toLowerCase(),kind==='PNG'?images[0].png:makeOverlay(images))
 toast(kind==='PNG'?'Exported coverage colors only.':'Exported geographic coverage bounds and colors. No transmitter records or frequencies included.')
 }catch(e){toast(e.message)}
})
function interpolate(){return v('shading')==='smooth'&&!keys.includes(st.l)&&!stats.includes(st.l)&&st.l!=='hours'}
function shade(){
 if(!overlay){
  const canvas=L.DomUtil.create('canvas','heat leaflet-zoom-hide',map.getPane('heat'))
  overlay={canvas,remove:()=>canvas.remove(),setOpacity:n=>canvas.style.opacity=n}
 }
 overlay.setOpacity(num('opacity')/100)
 paint()
}
function legend(){
 if(!unit[st.l]&&!keys.includes(st.l)&&!stats.includes(st.l)){
  el('legend').innerHTML=reliabilityScale.legend
  return
 }
 if(interpolate()){
  const stops=cuts(st.l),pal=unit[st.l]?ramps:colors,lo=stops[0],hi=unit[st.l]?stops[6]:100
  const pos=x=>100*(x-lo)/(hi-lo)+'%'
  el('legend').innerHTML='<div style="display:block;width:min(100%,560px);margin:4px 0 9px"><div style="height:10px;border-radius:6px;background:linear-gradient(to right,'+pal.map((c,i)=>c+' '+pos(stops[i])).join(',')+')"></div><div style="position:relative;height:18px;margin:0 9px">'+[...stops,...(hi===100?[100]:[])].map(x=>'<b style="position:absolute;left:'+pos(x)+';transform:translateX(-50%);font-size:12px">'+x+(hi===100?'%':'')+'</b>').join('')+'</div></div>'
  return
 }

 let l=st.l,entries=[]
 if(keys.includes(l))entries=Array.from({length:l==='month'?12:l==='station'?pack.sites.length:pack.mhz.length},(_,i)=>[hue(i),name(l,i)])
 else if(l==='count')entries=[['#c23345','No sites'],['#eeb138','One site'],['#008461','Two or more']]
 else if(l==='loss')entries=[['#dc570c','Lost coverage']]
 else entries=cuts(l).map((n,i)=>[(unit[l]?ramps:colors)[i],(i===0?(unit[l]?'< '+cuts(l)[1]:'> 0'):n+'+')+(unit[l]??'%')])
 el('legend').innerHTML=entries.map(([c,t])=>'<span><i style="background:'+c+'"></i>'+String(t).replaceAll('&','&amp;').replaceAll('<','&lt;')+'</span>').join('')
}
// Representative civil day for the monthly forecast. NOAA fractional-year approximation.
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF and https://aa.usno.navy.mil/faq/RST_defs
function solarDay(year,m,delta,[lat,lon]){
 const rad=Math.PI/180,day=(Date.UTC(year,m,15)-Date.UTC(year,0,1))/86400000
 const days=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000
 const {sin,cos}=Math
 function elevation(minute){
  const utc=minute-60*delta,g=2*Math.PI*(day+utc/1440-.5)/days
  const eq=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g))
  const dec=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g)
  const angle=((utc+eq)/4+lon-180)*rad
  return Math.asin(Math.max(-1,Math.min(1,sin(lat*rad)*sin(dec)+cos(lat*rad)*cos(dec)*cos(angle))))/rad
 }
 const heights=Array.from({length:1441},(_,i)=>elevation(i))
 const events={Dawn:null,Sunrise:null,Sunset:null,Dusk:null}
 for(let i=1;i<=1440;i++){
  const a=heights[i-1],b=heights[i]
  for(const [level,rise,fall] of [[-6,'Dawn','Dusk'],[-.833,'Sunrise','Sunset']]){
   if((a<level)!==(b<level))events[b>a?rise:fall]=Math.round(i-1+(level-a)/(b-a))
  }
 }
 return {heights,events}
}
let sunKey,sky
function drawSky(){
 const canvas=el('skyArt'),w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h||!sky)return
 const dpr=Math.min(devicePixelRatio||1,3)
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr)
 const X=hour=>10+(w-20)*hour/23
 const {heights,events}=sky,at=t=>heights[Math.max(0,Math.min(1440,Math.round(t*60)))]
 const colors=[[-18,'#101a40'],[-9,'#273968'],[-6,'#625997'],[-3,'#cb758c'],[-.833,'#ff9e60'],[3,'#ffe09a'],[12,'#88cfee'],[35,'#4fa9de'],[90,'#318ecb']]
 const grad=ctx.createLinearGradient(0,0,w,0)
 for(let t=0;t<=1380;t+=5){
  const e=heights[t],idx=colors.findIndex(c=>c[0]>=e)
  const [b,hi]=colors[idx],[a,lo]=colors[Math.max(0,idx-1)],f=idx?(e-a)/(b-a):0
  const rgb=[1,3,5].map(i=>Math.round((1-f)*parseInt(lo.slice(i,i+2),16)+f*parseInt(hi.slice(i,i+2),16)))
  grad.addColorStop(X(t/60)/w,'rgb('+rgb.join(',')+')')
 }
 ctx.save();ctx.beginPath();ctx.roundRect(0,0,w,40,7);ctx.clip()
 ctx.fillStyle=sky.empty?'#35556b':grad;ctx.fillRect(0,0,w,40)
 if(!sky.empty){
 ctx.fillStyle='#ffffffaf'
 for(let i=0;i<w/10;i++){
  const t=(i*.618034%1)*23
  if(at(t)<-6){ctx.beginPath();ctx.arc(X(t),4+(i*17)%31,i%4?.65:1.15,0,Math.PI*2);ctx.fill()}
 }
 const y=t=>30-22*Math.sin(Math.max(0,at(t)+.833)*Math.PI/180)
 ctx.strokeStyle='#ffffffaa';ctx.lineWidth=1.5;ctx.beginPath()
 for(let i=0;i<=276;i++)ctx.lineTo(X(i/12),y(i/12))
 ctx.stroke()
 for(const minute of Object.values(events))if(minute!==null&&minute<=1380){
  ctx.fillStyle='#ffffffaa';ctx.fillRect(X(minute/60),30,1,10)
 }
 const high=heights.indexOf(Math.max(...heights))/60
 if(at(high)>0&&high<=23){
  const x=X(high),cy=Math.max(10,y(high))
  ctx.shadowBlur=10;ctx.shadowColor='#fff1a9';ctx.fillStyle='#fff7bb';ctx.beginPath();ctx.arc(x,cy,6,0,Math.PI*2);ctx.fill()
  ctx.shadowBlur=0
 }
 }
 ctx.restore()
 positionMarker()
 ctx.textAlign='center';ctx.font='12px system-ui'
 for(let i=0;i<24;i++){
  ctx.fillStyle='#d4e6f0';ctx.fillRect(X(i),40,1,i%3?2:4)
  if(i%3===0||i===23)ctx.fillText(String(i).padStart(2,'0'),X(i),57)
 }
}
// Use the canvas tick bounds for pointer input and the visual thumb.
// The bar follows the cursor continuously, while forecasts use whole hours.
const timeline=el('timeline'),track=el('skyTrack')
let dragging=null,dragHour=null
function positionMarker(){
 const hour=dragHour??num('timeline')
 el('skyPointer').style.left=(10+(track.clientWidth-20)*hour/23)+'px'
}
function scrub(e){
 if(e.pointerId!==dragging)return
 const box=track.getBoundingClientRect()
 const x=(e.clientX-box.left)*track.clientWidth/box.width
 dragHour=Math.min(23,Math.max(0,(x-10)*23/Math.max(1,track.clientWidth-20)))
 positionMarker()
 const hour=Math.round(dragHour)
 if(hour!==num('timeline')){
  timeline.value=hour
  timeline.dispatchEvent(new Event('input',{bubbles:true}))
 }
}
timeline.addEventListener('pointerdown',e=>{
 if(dragging!==null||e.button!==0)return
 e.preventDefault();stop();timeline.focus({preventScroll:true})
 dragging=e.pointerId;timeline.setPointerCapture(dragging);scrub(e)
})
timeline.addEventListener('pointermove',scrub)
function finishScrub(e){
 if(e.pointerId!==dragging)return
 if(e.type==='pointerup')scrub(e)
 dragging=dragHour=null
 positionMarker()
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])timeline.addEventListener(type,finishScrub)
function sunClock(){
 const m=num('amonth'),h=num('timeline'),tc=areaClock(m),year=pack?.year||num('mapYear')
 const list=pack?.sites||activeSites(),all=stats.includes(v('layer'))
 const s=list[all?0:num('which')-1],time=tc.both(h)
 const timedView=timed.includes(v('layer'))
 el('times').hidden=el('skyButtons').hidden=el('skyReadout').hidden=!timedView
 el('skyClock').classList.toggle('compact',!timedView)
 if(!timedView)return
 set('timeText',time)
 const minuteOffset=Number(tc.loc(0).slice(3,5))
 const valid=s&&validCoord(s.tx),key=[year,m,tc.delta,minuteOffset,valid?s.tx:''].join('|')
 if(key!==sunKey){
  sunKey=key
  sky=valid?solarDay(year,m,tc.delta,s.tx):{empty:true,heights:Array(1441).fill(-18),events:{}}
  const fmt=n=>String(n).padStart(2,'0')
  el('skyEvents').innerHTML=Object.entries(sky.events).map(([event,t])=>{
   const n=t===null?null:(t+minuteOffset)%1440
   return '<span>'+event+'<b>'+(n===null?'—':fmt(Math.floor(n/60))+':'+fmt(n%60))+'</b></span>'
  }).join('')
 }
 const t=h*60,e=sky.heights[t]
 const phase=!valid?'':e>=-.833?'Daylight':e< -6?'Night':sky.heights[t+1]>e?'Dawn':'Dusk'
 set('skyPhase',phase);el('skyPhase').dataset.light=phase
 set('skyPlace',valid?'Solar estimate · '+s.name+(all&&list.length>1?' (TX 1)':'')+' · '+months[m]+' 15, '+year:'Select a transmitter to show sunlight')
 el('timeline').setAttribute('aria-valuetext',time+' '+phase)
 drawSky()
}
new ResizeObserver(drawSky).observe(el('skyArt'))
function render(){
 st=state();let l=st.l,p=pack
 el('windowRow').hidden=!['win','min'].includes(l)
 el('amonth').disabled=l==='month';el('channel').disabled=['bestf','best'].includes(l);el('which').disabled=!el('which').options.length||stats.includes(l)
 el('lostLabel').hidden=l!=='loss';el('target').disabled=false;el('floor').disabled=Object.hasOwn(unit,l)
 sunClock();areaClock(st.m).relabel('first','last');if(!pack)return
 legend()
 valuesNow=Array.from({length:p.nx*p.ny},(_,i)=>metric(i))
 shade()
 let extra=l==='loss'?' '+valuesNow.filter(a=>a?.x).length+' cells lost.':l==='count'?' '+valuesNow.filter(a=>a?.x===0).length+' uncovered cells.':''
 set('explain',txt[l]+(interpolate()?' Smooth display between grid centers. Inspect and export use calculated values.':' Actual grid cells.')+(st.j<0&&p.sites.length>1&&!stats.includes(l)?' Shows the best single site per cell.':'')+extra)
 if(selected)showDetail()
}
for(let k of controls)el(k).oninput=()=>{if(!pack&&previousView)previousView[k]=v(k);if(k==='layer'||k==='timeline')stop();if(['target','areaRank'].includes(k))updateClock(true);if(k==='which'){if(selected&&num('which'))selected.j=num('which')-1;updateClock(true)}if(k==='opacity')overlay?.setOpacity(num(k)/100);else render()}
on('play',()=>{if(timer)return stop();el('play').classList.add('playing');set('play','Pause');timer=setInterval(()=>{el('timeline').value=(num('timeline')+1)%24;render()},900)})
let inspectId=0
async function inspect(pt,i){
 stop();let id=++inspectId,p=pack
 if(pin)pin.remove()
 pin=L.circleMarker([pt[0],displayLon(pt[1])],{radius:7,color:'white',weight:3,fillColor:'#0a263d',fillOpacity:1,pane:'border',interactive:false}).addTo(map)
 try{
 set('hover','Reading predictions…')
 const data=i<0?await Promise.all(p.sites.map(s=>request(p,s,pt))):p.sites.map((s,j)=>row(p,i,j))
 if(id!==inspectId||p!==pack)return
 const best=st.j>=0?st.j:i>=0?valuesNow[i]?.who??0:0
 selected={pt,i,data,j:best};updateClock(true)
 el('detail').hidden=false;showDetail();set('hover',(i<0?'Exact request • ':'Grid center • ')+coords(pt)+' • Details below the map')
 el('detail').scrollIntoView({behavior:'smooth',block:'nearest'})
 }catch(e){set('hover',e.message)}
}
function showDetail(){
 let {pt,i,data,j}=selected,p=pack,s=p.sites[j],d=data[j],m=st.m,h=st.h,W=1+p.mhz.length*3,k=st.k
 const wrap=el('detail')
 wrap.innerHTML='<div class=bar><h2>'+(i<0?'Exact point':'Grid center')+' · '+coords(pt)+'</h2><div><select id=siteChoice></select><button id=toPoint>Copy to point-to-point</button><button id=closeDetail>Close</button></div></div><div id=figures></div>'
 sel('siteChoice',p.sites.map((a,x)=>(x+1)+' · '+a.name),j)
 el('siteChoice').onchange=()=>{selected.j=num('siteChoice');showDetail();updateClock(true)}
 on('closeDetail',()=>{selected=null;wrap.hidden=true;pin?.remove();updateClock(true)})
 on('toPoint',()=>{
 el('txname').value=s.name;el('rxname').value=coords(pt);putMode('point',p);el('pointYear').value=p.year;el('tx').value=s.tx.join(', ');el('rx').value=pt.join(', ');el('watts').value=s.watts;el('watts').oninput()
 setAnt('tx',s.send);setAnt('rx',p.rx);preview();fill(p.mhz);el('paste').value='';tab(false);el('editor').open=true;el('run').click();scrollTo(0,0)
 })
 if(d[0]===-32768){set('figures','Receiver and transmitter coincide at model precision.');return}
 const rel=(mo,hr,f)=>d[hh(mo,hr)*W+1+f*3]
 function table(labels,rows,extra){
 let markup='<div class=scroller><table><thead><tr><th>'+p.year+'</th>'+p.mhz.map(x=>'<th>'+x+' MHz</th>').join('')+'<th>Best MHz</th>'+(extra?'<th>MUF MHz</th><th>dBW</th><th>dB-Hz</th>':'')+'</tr></thead><tbody>'
 rows.forEach((r,u)=>{
 let top=Math.max(...r),t=hh(m,u)*W
 markup+='<tr><th>'+labels[u]+'</th>'+r.map(x=>'<td style="'+reliabilityScale.style(nice(x))+';font-weight:'+(x===top?750:400)+'">'+nice(x)+'%</td>').join('')+'<td>'+(top?p.mhz.filter((f,j)=>r[j]===top).join(' / '):'—')+'</td>'+(extra?'<td>'+(d[t]>0?d[t]/10:'—')+'</td><td>'+db(d[t+2+3*k])+'</td><td>'+db(d[t+3+3*k])+'</td>':'')+'</tr>'
 });return markup+'</tbody></table></div>'
 }
 const t=hh(m,h)*W
 el('figures').innerHTML='<p class=tip>'+Math.round(map.distance(s.tx,pt)/1609.344)+' mi · '+modeText(p)+' · TX bearing '+deg(bearing(s.tx,pt))+' · Return '+deg(bearing(pt,s.tx))+' · '+s.watts+' W · '+desc(s.send)+'</p><p>'+months[m]+' '+areaClock(m).both(h)+' • '+p.mhz[k]+' MHz • '+rel(m,h,k)+'% REL • MUF '+(d[t]>0?d[t]/10:'—')+' MHz • '+db(d[t+2+3*k])+' dBW • '+db(d[t+3+3*k])+' dB-Hz</p><h3>Monthly reliability · 24-hour averages</h3>'+table(months,months.map((_,mo)=>p.mhz.map((f,a)=>hours.reduce((n,u)=>n+rel(mo,u,a),0)/24)))+'<h3>'+months[m]+' · '+el('zone').selectedOptions[0].text+' · Power and SNR at '+p.mhz[k]+' MHz</h3>'+table(hours.map(areaClock(m).both),hours.map(u=>p.mhz.map((f,a)=>rel(m,u,a))),true)
 civil.markHours(el('figures').lastElementChild,areaClock(m))
}
function download(name,data){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
on('saveMap',()=>{
 if(!pack)return
 const {data,...meta}=pack
 meta.version=7;meta.view=Object.fromEntries(controls.map(k=>[k,v(k)]))
 let b=new TextEncoder().encode(JSON.stringify(meta)+'\n')
 download('Coverage-'+pack.mode+'-'+pack.snr+'dBHz-'+pack.year+'.hfmap',new Blob([b,data]))
})
on('openMap',()=>el('loadMap').click())
el('loadMap').onchange=async()=>{
 try{let file=el('loadMap').files[0];if(!file)return
 if(file.size>386*1024**2)throw Error('Map too large.')
 let head=new Uint8Array(await file.slice(0,2097152).arrayBuffer()),n=head.indexOf(10)
 if(n<0)throw Error('Invalid header')
 let p=JSON.parse(new TextDecoder().decode(head.slice(0,n)))
 if(p.version===6){p.mode='SSB';p.snr=45}else if(p.version!==7)throw Error('Expected a compatible HF Planner coverage map.')
 check(p);p.data=new Int16Array(await file.slice(n+1).arrayBuffer());install(p)
 }catch(e){toast('Unable to read map. '+e.message)}finally{el('loadMap').value=''}
}
function exportName(){
 return 'HF-'+pack.mode+'-'+pack.snr+'dBHz-'+pack.year+'-'+st.l+'-'+months[st.m]+'-'+st.h+'h-'+el('zone').selectedOptions[0].text+'-'+pack.mhz[st.k]+'MHz'
}
function raw(a){
 if(!a)return -9999
 if(st.l==='bestf')return pack.mhz[a.x]
 if(['station','month'].includes(st.l))return a.x+1
 return a.x
}
on('mapcsv',()=>{
 if(!pack)return
 let rows=['latitude,longitude,mode,required_snr_dbhz,layer,value,score,tx_id,frequency_mhz,year,month,hour,clock,first_hour,last_hour,target_pct,offline_tx']
 valuesNow.forEach((a,i)=>rows.push([...center(pack,i),pack.mode,pack.snr,st.l,raw(a),a?.score??'',a?a.who+1:'',a?pack.mhz[a.fb]:'',pack.year,st.m+1,st.h,el('zone').selectedOptions[0].text,num('first'),num('last'),st.target,st.lost+1].join(',')))
 download(exportName()+'.csv',rows.join('\r\n'))
})
on('tiff',()=>{
 if(!pack)return
 const {nx,ny,b}=pack,entries=[],keys=[1,1,0,3,1024,0,1,2,1025,0,1,1,2048,0,1,4326]
 const add=(tag,type,items)=>entries.push([tag,type,Array.isArray(items)?items:[items]])
 add(256,4,nx);add(257,4,ny);add(258,3,32);add(259,3,1);add(262,3,1)
 add(270,2,Array.from(new TextEncoder().encode(exportName()+' target '+st.target+' window '+num('first')+'-'+num('last')+' site '+(st.j+1)+' offline '+(st.lost+1)+'\0')))
 add(273,4,0);add(277,3,1);add(278,4,ny);add(279,4,4*nx*ny);add(284,3,1);add(339,3,3)
 add(33550,12,[(b[2]-b[0])/nx,(b[3]-b[1])/ny,0]);add(33922,12,[0,0,0,b[0],b[3],0]);add(34735,3,keys);add(42113,2,[45,57,57,57,57,0])
 const buf=new ArrayBuffer(1024+nx*ny*4),g=new DataView(buf)
 g.setUint16(0,0x4949,true);g.setUint16(2,42,true);g.setUint32(4,8,true);g.setUint16(8,entries.length,true)
 let off=256
 entries.forEach(([tag,type,arr],i)=>{
 let q=10+i*12,w=({2:1,3:2,4:4,12:8})[type],pos=q+8
 g.setUint16(q,tag,true);g.setUint16(q+2,type,true);g.setUint32(q+4,arr.length,true)
 if(tag===273)arr=[1024]
 if(w*arr.length>4){pos=off;g.setUint32(q+8,pos,true);off+=8*Math.ceil(w*arr.length/8)}
 arr.forEach((x,j)=>g[({2:'setUint8',3:'setUint16',4:'setUint32',12:'setFloat64'})[type]](pos+j*w,x,true))
 })
 valuesNow.forEach((a,i)=>g.setFloat32(1024+i*4,raw(a),true))
 download(exportName()+'.tif',buf)
})
})()
