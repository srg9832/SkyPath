(()=>{
let sites=[],index=0,map,markers,lines,plan,job,pair,started=false
const value=id=>$(id).value,num=id=>+value(id),msg=s=>$('noteN').textContent=s
const opt=(el,list,i=0)=>{el.replaceChildren(...list.map((s,j)=>new Option(s,j)));el.value=i}
const freq=f=>f.toFixed(3),pct=x=>x.toFixed(1)+'%',target=()=>Math.max(1,Math.min(100,num('nt')||70))
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const name=i=>sites[i].name,display=i=>esc(name(i)),scoreSort=(x,y)=>compareLinks(x,y)
const button=(id,fn)=>$(id).onclick=()=>{try{fn()}catch(e){msg(e.message)}}
const nc=(m=num('nm'))=>civil.clock(plan?.year||num('nyear')||+Object.keys(sun)[0],m)
const utcN=()=>nc().utc(num('nh'))
function labelTimes(){nc().relabel('nh','fromN','toN')}
function selectSlot(h,k){
 $('nh').value=h;$('nchannel').value=k;refresh()
 $('nh').closest('section').scrollIntoView({block:'start'})
}
let grid=[]
const within=h=>(h-num('fromN')+24)%24<=(num('toN')-num('fromN')+24)%24
function compareLinks(x,y){
 for(let i=0;i<x.vector.length;i++){let d=y.vector[i]-x.vector[i];if(d)return d}
 return 0
}
const scope=()=>value('scopeN'),hubMode=()=>scope()!=='all'
const scopeTitle=()=>$('scopeN').selectedOptions[0].text
function fixedOptions(i=num('fixedN')){
 opt($('fixedN'),sites.map(s=>s.name),sites[i]?i:0)
 $('fixedLabel').hidden=scope()!=='fixed'
}
function schedule(){
 const m=num('nm'),tc=nc(),hubOnly=hubMode(),n=sites.length,count=hubOnly?n-1:n*(n-1)/2
 $('agenda').hidden=$('jumpN').hidden=false
 $('schedMonth').textContent=months[m]+' '+plan.year+' · '+tc.zone
 $('scoreNote').textContent=scopeTitle()+' · Maximize the weakest required link, then each successive weakest link. One channel per hour is shortlisted. Target counts are for reference.'
 grid=hours.map(h=>plan.mhz.map((f,k)=>{
 const a=analyse(m,tc.utc(h),k),s=a
 return {h,k,f,vector:s.vector,pass:s.pass,avg:s.avg,min:s.min,control:a.hub.i}
 }))
 const candidates=grid.filter(row=>within(row[0].h)).map(row=>[...row].sort(scoreSort)[0]).sort(scoreSort).filter(r=>r.avg>0)
 const top=candidates.slice(0,5),winner=top[0]
 const report=winner?(winner.pass===count?'Every evaluated link meets the target in '+candidates.filter(r=>r.pass===count).length+' eligible hour(s).':'No eligible hour reaches every link at the target. The top choice reaches '+winner.pass+' of '+count+'.'):'No positive link scores in this window.'
 $('advice').textContent=report
 $('quickN').textContent=winner?'Best in window · '+tc.both(winner.h)+' · '+freq(winner.f)+' MHz · '+winner.pass+'/'+count+' links at target':report
 $('topTimes').innerHTML=top.map((r,i)=>'<button type=button><b>#'+(i+1)+' · '+tc.loc(r.h)+'</b><span>'+tc.zulu(r.h)+'</span><strong>'+freq(r.f)+' MHz</strong><span>'+display(r.control)+'</span><span>'+r.pass+'/'+count+' at target</span><span>Mean '+pct(r.avg)+' · Low '+r.min+'%</span></button>').join('')
 $('topTimes').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>selectSlot(top[i].h,top[i].k))
 const h=num('nh'),k=num('nchannel')>=0?num('nchannel'):[...grid[h]].sort(scoreSort)[0].k
 const cell=r=>{
 let hint=tc.both(r.h)+' · '+freq(r.f)+' MHz · '+display(r.control)+' · '+r.pass+'/'+count+' at target · Weakest '+r.min+'%'
 return '<td><button class="'+(h===r.h&&k===r.k?'chosenTime':'')+'" title="'+hint.replaceAll('"','&quot;')+'" style="'+reliabilityScale.style(r.min)+'">'+pct(r.min)+(r.pass===count?' ★':'')+'</button></td>'
 }
 $('heatN').innerHTML='<table><thead><tr><th>Local / Zulu</th>'+plan.mhz.map(f=>'<th>'+freq(f)+' MHz</th>').join('')+'</tr></thead><tbody>'+grid.map((row,i)=>'<tr class="'+(within(i)?'':'outside')+'"><th>'+tc.both(i)+'</th>'+row.map(cell).join('')+'</tr>').join('')+'</tbody></table>'
 civil.markHours($('heatN'),tc)
 civil.markHours($('hoursN'),tc)
 $('heatN').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>selectSlot(Math.floor(i/plan.mhz.length),i%plan.mhz.length))
}
button('seeN',()=>$('agenda').scrollIntoView({block:'start'}))
button('dayN',()=>{$('fromN').value=0;$('toN').value=23;schedule()})
for(const id of ['fromN','toN'])$(id).onchange=schedule
for(const id of ['scopeN','fixedN'])$(id).onchange=()=>{fixedOptions();$('nchannel').value=-1;refresh()}
button('exportTimes',()=>{
 const t=nc(),m=num('nm'),total=hubMode()?sites.length-1:sites.length*(sites.length-1)/2
 let rows=[['Year','Month','Local time','Time zone','Zulu','In window','MHz','Mode','dB-Hz','Scope','Control station','Target %','Links meeting target','Total links','Mean %','Weakest %']]
 for(const r of grid.flat())rows.push([plan.year,months[m],t.loc(r.h),t.zone,t.zulu(r.h),within(r.h)?'Yes':'No',freq(r.f),plan.mode,plan.snr,scopeTitle(),r.avg?name(r.control):'None',target(),r.pass,total,r.avg.toFixed(2),r.min])
 function quote(v){return '"'+(typeof v==='string'&&/^[=+@\s-]/.test(v)?"'":'')+String(v).replaceAll('"','""')+'"'}
 save('Net-schedule-'+months[m]+'-'+plan.year+'.csv',rows.map(row=>row.map(quote).join(',')).join('\r\n'))
})

const now=()=>{const t=new Date();$('nm').value=t.getUTCMonth();$('nh').value=nc().local(t.getUTCHours());labelTimes()}
opt($('nm'),months);opt($('nh'),hours.map(fmt));opt($('fromN'),hours.map(fmt));opt($('toN'),hours.map(fmt),23);now()
for(const y of Object.keys(sun))$('nyear').add(new Option(y,y))
function setupMap(){
 map=L.map('netMap',{minZoom:1,maxZoom:18,zoomSnap:.25,doubleClickZoom:false}).setView([43,-98],4)
 Atlas.attach(map,'n')
 L.control.scale({metric:false}).addTo(map)
 lines=L.layerGroup().addTo(map);markers=L.layerGroup().addTo(map)
 map.on('click',e=>addSite(e.latlng))
}
function fit(){if(sites.length)map.fitBounds(sites.map(s=>s.tx),{padding:[45,65],maxZoom:9,animate:false})}
function position(p){p=p.wrap();return [+p.lat.toFixed(6),+p.lng.toFixed(6)]}
function addSite(p){
 const tx=position(p)
 if(sites.some(s=>s.tx.every((v,i)=>v.toFixed(2)===tx[i].toFixed(2))))return msg('A station already occupies that location. Zoom in or enter coordinates.')
 let n=sites.length+1;while(sites.some(s=>s.name==='Station '+n))n++
 sites.push({name:'Station '+n,tx,watts:100,send:{kind:'dipole',feet:30,manual:true,heading:0}})
 index=sites.length-1;editor();invalidate()
}
function invalidate(){
 fixedOptions();$('routesN').replaceChildren()
 job?.abort();plan=null;pair=null;grid=[];$('agenda').hidden=$('jumpN').hidden=true;labelTimes();lines.clearLayers();$('resN').hidden=true;$('csvN').disabled=true
 for(let k of ['linkN','cardsN','captionN'])$(k).replaceChildren()
 $('nchannel').replaceChildren(new Option('Recommended',-1))
 msg('Settings changed. Calculate network to refresh all links.')
 pins();netClock()
}
let lastHub,reference=1
function iconFor(i,hub){
 const s=sites[i],a=s.send,beam=a.kind.startsWith('yagi'),manual=a.manual
 const peer=i===index?reference:index,other=sites[peer],automatic=!manual&&other&&peer!==i
 const angle=manual?a.heading:automatic?(bearing(s.tx,other.tx)+(beam?0:90))%360:null
 const color=hub===i?'#006959':index===i?'#075a97':'#18394e'
 const title=types[a.kind]+' · '+(manual?'Fixed':automatic?'Auto toward '+other.name:'Auto · no path')+(angle===null?'':' · '+(beam?'forward':a.kind==='tilt'?'high end':a.kind==='wire'?'end B':'wire')+' '+deg(angle)+' true')
 const shaft=beam?'M0 16V-19 M-14 14H14 M-11 2H11 M-9 -9H9'+(a.kind==='yagi5'?' M-10 -4H10 M-8 -14H8':''):a.kind==='flat'||a.kind==='tilt'||a.kind==='vee'?'M-3 -17H3V17H-3Z':'M0 -18V18 M-4 -18H4 M-4 18H4'
 const directional=beam||a.kind==='tilt'||a.kind==='wire'
 const drawing=angle===null?'<path d="M0 11V-5M-8 11L0 -6L8 11M-7 -3Q-10 -6 -7 -10M7 -3Q10 -6 7 -10" fill="none" stroke="'+color+'" stroke-width="2"/>':'<g transform="rotate('+angle+')"><path d="'+shaft+'" stroke="'+color+'" stroke-width="2.6" stroke-linecap="round" fill="none"/>'+(directional?'<path d="M0 -23L-6 -14H6Z" stroke="white" fill="#d36317"/>':'')+'</g>'
 const svg='<svg width="52" height="52" viewBox="-26 -26 52 52"><circle r="22" fill="#fff" fill-opacity=".96" stroke="'+color+'" stroke-width="'+(index===i?3:2)+'" '+(manual?'':'stroke-dasharray="4 3"')+'/>'+drawing+'<circle r="6.8" fill="'+color+'" stroke="white"/><text x="0" y="3.2" font-size="9" text-anchor="middle" fill="white" font-weight="bold">'+(i+1)+'</text>'+(hub===i?'<path d="M16 -25L19 -19L26 -18L21 -13L22 -6L16 -9L10 -6L11 -13L6 -18L13 -19Z" stroke="#73520d" fill="#ffd15b"/>':'')+'</svg>'
 return {title,svg,angle}
}
function pins(hub){
 lastHub=hub
 if(!sites[reference]||reference===index)reference=sites.findIndex((s,i)=>i!==index)
 const ref=$('aimPeer')
 ref.replaceChildren(...sites.flatMap((s,i)=>i===index?[]:[new Option(s.name,i)]))
 ref.value=reference;ref.disabled=reference<0
 $('aimInfo').textContent=sites[index].name+' · '+iconFor(index,hub).title
 ref.onchange=()=>{reference=Number(ref.value);pins(lastHub)}

 map.hfPins=sites.map(s=>s.tx);map.fire('stationpins')
 markers.clearLayers()
 $('countN').textContent=sites.length+' stations · '+sites.length*(sites.length-1)+' directional paths'
 sites.forEach((s,i)=>{
 let lab=document.createElement('span');lab.textContent=s.name
 const {title,svg,angle}=iconFor(i,hub)
 lab.textContent=s.name+(angle===null?'':(s.send.manual?' · ':' · Auto ')+deg(angle))
 let marker=L.marker(s.tx,{title,alt:s.name,draggable:true,icon:L.divIcon({className:'antPin',iconSize:[52,52],iconAnchor:[26,26],html:svg})}).addTo(markers)
 marker.bindTooltip(lab,{permanent:sites.length<=12||index===i,className:'antLabel',direction:'top',offset:[0,-23]})
 marker.on('click',()=>select(i))
 marker.on('dragend',()=>{s.tx=position(marker.getLatLng());index=i;editor();invalidate()})
 })
}
function select(i){if(i!==index)reference=index;index=i;editor();refresh()}
function editor(){
 fixedOptions()
 opt($('nsite'),sites.map((s,i)=>(i+1)+' · '+s.name),index)
 $('removeN').disabled=sites.length<2
 let s=sites[index],a=s.send,form=$('stationForm')
 form.replaceChildren()
 function field(key,label,val,fn,opts,full=false){
  let l=document.createElement('label'),x=document.createElement(opts?'select':'input');l.append(label,x);form.append(l)
  if(full)l.className='full'
  if(opts)for(let [k,v] of Object.entries(opts))x.add(new Option(v,k))
  else if(typeof val==='number'){x.type='number';x.step='any'}else x.maxLength=60
  x.value=val;x.id='ns_'+key
  x.onchange=()=>{fn(x.type==='number'?Number(x.value):x.value);invalidate()
 if(opts)editor()
 else{
 opt($('nsite'),sites.map((s,i)=>(i+1)+' · '+s.name),index)
 try{$('ngeom').textContent=geom(a)}catch(e){$('ngeom').textContent=e.message}
 }}
  return x
 }
 field('name','Station name',s.name,v=>s.name=v.trim()||'Station '+(index+1),null,true)
 for(let i of [0,1])field('coord'+i,i?'Longitude':'Latitude',s.tx[i],v=>{if(Math.abs(v)<=(i?180:90))s.tx[i]=v;else alert('Coordinates outside range')})
 field('watts','Power (W)',s.watts,v=>s.watts=v)
 field('feet',hLabel(a.kind),a.feet,v=>a.feet=v)
 field('kind','Antenna model',a.kind,v=>{a.kind=v;if(isT(v))for(let k in extra)a[k]??=extra[k]},types,true)
 if(isT(a.kind)){
 for(const [k,t] of Object.entries({length:'Length (ft)',low:a.kind==='wire'?'End A (ft)':a.kind==='vee'?'Both ends (ft)':'Low end (ft)',end:'End B (ft)',gap:'Spacing (in)',ohm:'Termination (Ω)'})){
 if(k==='end'&&a.kind!=='wire'||a.kind==='wire'&&['gap','ohm'].includes(k)||k==='low'&&a.kind==='flat')continue
 field(k,t,a[k],v=>a[k]=v)
 }}
 field('aim','Orientation',a.manual?'fixed':'auto',v=>a.manual=v==='fixed',{fixed:'Fixed',auto:'Auto'})
 field('heading',(a.kind==='tilt'?'High end':a.kind==='wire'?'End B':a.kind.startsWith('yagi')?'Forward':'Wire')+' ° true',a.heading,v=>a.heading=v).disabled=!a.manual
 try{$('ngeom').textContent=geom(a)}catch(e){$('ngeom').textContent=e.message}
}
function validate(p){
 checkMode(p)
 if(!Number.isInteger(p.year)||!Object.hasOwn(sun,p.year)||!Array.isArray(p.mhz)||!p.mhz.length||!p.mhz.every(x=>Number.isFinite(x)&&valid(x))||new Set(p.mhz).size!==p.mhz.length)throw Error('Use unique frequencies from 2 to 30 MHz in 1 kHz steps.')
 if(!Array.isArray(p.sites)||!p.sites.length)throw Error('Add a station.')
 for(const s of p.sites){
 let a=s.send
 if(typeof s.name!=='string'||!s.name.trim()||s.name.length>60||!Array.isArray(s.tx)||s.tx.length!==2||!s.tx.every(Number.isFinite)||Math.abs(s.tx[0])>90||Math.abs(s.tx[1])>180)throw Error('Check station names and coordinates.')
 if(typeof a.kind!=='string'||!Number.isInteger(s.watts)||s.watts<1||s.watts>99999||!Object.hasOwn(types,a.kind)||!Number.isInteger(a.feet)||a.feet<1||a.feet>300||typeof a.manual!=='boolean'||!Number.isFinite(a.heading)||a.heading<0||a.heading>359.9)throw Error('Check power, height and bearing at '+s.name)
 if(isT(a.kind)&&![a.length,a.low??15,a.end??15,a.gap,a.ohm].every(Number.isFinite))throw Error('Invalid antenna dimensions')
 geom(a)
 }
 return p
}
window.networkSnapshot=()=>started?current():null
function current(){return validate({...readMode('net'),year:num('nyear'),mhz:value('nfreq').trim().split(/[,;\s]+/).map(Number),sites:structuredClone(sites)})}
function load(p){
 validate(p);sites=structuredClone(p.sites);index=0
 putMode('net',p);$('nyear').value=p.year;$('nfreq').value=p.mhz.join(', ')
 $('scopeN').value=['fixed','relay','all'].includes(p.view?.scope)?p.view.scope:'hub'
 fixedOptions(p.view?.fixed??0)
 for(const [id,key,d] of [['fromN','from',0],['toN','to',23]]){let t=p.view?.[key];$(id).value=hours.includes(t)?t:d}
 if(p.view){$('nm').value=p.view.m;$('nh').value=civil.clock(p.year,p.view.m).local(p.view.h);$('nt').value=p.view.target}
 else now()
 editor();invalidate();fit()
}
function importPlan(fn){let p=fn();if(!started||confirm('Replace this network setup with the copied stations and settings?'))load(p)}
button('netTab',()=>{
 let src=$('area').hidden?pointPlan:areaPlan
 showNetwork()
 if(!map)setupMap()
 map.invalidateSize()
 if(!started){
  try{
   const p=src()
   if(src===pointPlan&&isExamplePair(p))p.sites.push(exampleStation(montanaCities[2]))
   load(p)
  }catch(e){
   load({...defaults,mode:'SSB',sites:montanaCities.map(exampleStation)})
   msg('Started with example stations. '+e.message)
  }
  started=true
 }
})
button('importP',()=>importPlan(pointPlan));button('importA',()=>importPlan(areaPlan))
button('fitN',fit);button('addN',()=>addSite(map.getCenter()))
button('removeN',()=>{const chosen=sites[num('fixedN')];sites.splice(index,1);fixedOptions(sites.indexOf(chosen));if(!sites.includes(chosen)&&scope()==='fixed'){$('scopeN').value='hub'}index=Math.min(index,sites.length-1);editor();invalidate()})
$('nsite').onchange=()=>select(num('nsite'))
for(let id of ['netMode','netSnr','nyear','nfreq'])$(id).addEventListener('input',invalidate)
function save(file,text){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
window.netDefaults={read:()=>({...current(),view:{m:num('nm'),h:utcN(),target:target(),from:num('fromN'),to:num('toN'),scope:scope(),fixed:num('fixedN')}}),write:p=>{if(job)throw Error('Pause the network calculation first.');load(p)}}
button('saveN',()=>save('Network.json',JSON.stringify(netDefaults.read(),null,2)))
button('loadN',()=>$('fileN').click())
$('fileN').onchange=async()=>{try{const p=JSON.parse(await $('fileN').files[0].text());if(p.view&&(!Number.isInteger(p.view.m)||p.view.m<0||p.view.m>11||!Number.isInteger(p.view.h)||p.view.h<0||p.view.h>23))throw Error('Invalid time');load(p)}catch(e){msg('Could not load network. '+e.message)}finally{$('fileN').value=''}}
$('calcN').onclick=async()=>{
 try{
 const p=current(),n=p.sites.length
 if(n<2)throw Error('Add a second station.')
 if(new Set(sites.map(s=>s.tx.map(x=>x.toFixed(2)).join())).size!==n)throw Error('Stations must be distinct at 0.01° precision.')
 if(new Set(sites.map(s=>s.name.toLowerCase())).size!==n)throw Error('Each station needs a distinct name.')
 if(n*(n-1)*288*p.mhz.length>300000000)throw Error('Reduce the number of stations or channels to fit memory.')
 invalidate()
 job=new AbortController();const signal=job.signal
 $('calcN').disabled=true;$('cancelN').hidden=$('progN').hidden=false
 const tasks=[];p.paths=Array.from({length:n},()=>[])
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(i!==j)tasks.push([i,j])
 let next=0,done=0
 $('progN').max=tasks.length;$('progN').value=0;msg('Calculating both directions for every pair…')
 async function worker(){
 while(next<tasks.length){
 const [i,j]=tasks[next++],a=p.sites[i],b=p.sites[j]
 let r=await atlasRequest('/cell',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({tx:a.tx,rx:b.tx,send:a.send,receive:b.send,watts:a.watts,year:p.year,mhz:p.mhz,snr:p.snr})})
 if(!r.ok)throw Error(a.name+' → '+b.name+' · '+(await r.text()).slice(0,180))
 let raw=new Int16Array(await r.arrayBuffer()),w=1+3*p.mhz.length
 if(raw.length!==288*w)throw Error('Incomplete link result')
 p.paths[i][j]=Uint8Array.from({length:288*p.mhz.length},(_,t)=>raw[Math.floor(t/p.mhz.length)*w+1+3*(t%p.mhz.length)])
 $('progN').value=++done;msg(done+' / '+tasks.length+' directional paths complete')
 }}
 await Promise.all(Array.from({length:Math.min(6,tasks.length)},worker))
 if(signal.aborted)return
 plan=p
 p.mhz.forEach((x,i)=>$('nchannel').add(new Option(freq(x)+' MHz',i)))
 $('resN').hidden=false;$('csvN').disabled=false;msg('All 12 months and 24 UTC hours ready · '+modeText(p)+' · '+p.year)
 refresh()
 }catch(e){job?.abort();msg(e.name==='AbortError'?'Calculation stopped. Completed paths are cached in this tab.':e.message)}
 finally{job=null;$('calcN').disabled=false;$('cancelN').hidden=$('progN').hidden=true}
}
button('cancelN',()=>job?.abort())
function analyse(m,h,k){
 const t=(24*m+h)*plan.mhz.length+k,links=[],bySite=sites.map(()=>[])
 for(let i=0;i<sites.length;i++)for(let j=i+1;j<sites.length;j++){
 const a=plan.paths[i][j][t],b=plan.paths[j][i][t],s=Math.min(a,b)
 links.push({i,j,a,b,s});bySite[i].push(s);bySite[j].push(s)
 }
 const min=target()
 function stats(v){return {vector:[...v].sort((a,b)=>a-b),pass:v.filter(x=>x>=min).length,avg:v.reduce((a,b)=>a+b,0)/v.length,min:v.reduce((a,b)=>Math.min(a,b),100)}}
 let rank=bySite.map((v,i)=>({i,...stats(v)})).sort(scoreSort)
 const hub=scope()==='fixed'?rank.find(r=>r.i===num('fixedN'))||rank[0]:rank[0]
 let required=links
 if(scope()==='relay'){
  const parent=sites.map((_,i)=>i)
  function root(i){while(parent[i]!==i)i=parent[i];return i}
  required=[]
  for(const edge of [...links].sort((a,b)=>b.s-a.s)){
   const a=root(edge.i),b=root(edge.j)
   if(a===b)continue
   parent[a]=b;required.push(edge)
   if(required.length===sites.length-1)break
  }
 }else if(hubMode())required=links.filter(e=>e.i===hub.i||e.j===hub.i)
 return {links,required,k,rank,hub,...stats(required.map(l=>l.s))}
}
const order=(m,h)=>plan.mhz.map((_,k)=>analyse(m,h,k)).sort(scoreSort)
window.netLive=(m,h)=>plan?{freq:plan.mhz,score:[],ranked:order(m,h).map(x=>[plan.mhz[x.k],x.min]),scope:scopeTitle()+' · weakest required link',year:plan.year,mod:plan.mode}:null
function table(id,labels,values,fn){
 const el=$(id)
 el.innerHTML='<table><thead><tr>'+labels.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+values.map(r=>'<tr>'+r.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 if(fn)el.querySelectorAll('tbody tr').forEach((r,i)=>{r.style.cursor='pointer';r.onclick=()=>fn(i)})
}
const color=reliabilityScale.color
$('netScale').innerHTML=reliabilityScale.legend
const metric=s=>'<b style="'+reliabilityScale.style(s)+';display:inline-block;padding:2px 6px;border-radius:4px">'+s+'%</b>'
function details(i,j){
 pair=[i,j]
 if(index===i||index===j){reference=index===i?j:i;pins(lastHub)}
 let rows=plan.mhz.map((f,k)=>{
 const t=(num('nm')*24+utcN())*plan.mhz.length+k,a=plan.paths[i][j][t],b=plan.paths[j][i][t]
 return [freq(f),metric(a),metric(b),metric(Math.min(a,b))]
 })
 const a=sites[i].tx,b=sites[j].tx
 $('linkN').innerHTML='<h2 style="margin-top:15px">'+display(i)+' ↔ '+display(j)+' · '+Math.round(map.distance(a,b)/1609.344)+' mi · '+deg(bearing(a,b))+' / '+deg(bearing(b,a))+'</h2><div class=scrollN id=compareN></div>'
 table('compareN',['MHz',display(i)+' → '+display(j),display(j)+' → '+display(i),'Lower REL'],rows,k=>{$('nchannel').value=k;refresh()})
}
function refresh(){
 labelTimes()
 if(!plan){pins();return}
 const m=num('nm'),h=utcN(),all=order(m,h),best=all[0],view=all.find(a=>a.k===num('nchannel'))||best
 const F=k=>freq(plan.mhz[k]),hub=x=>x.hub.avg>0?display(x.hub.i):'None',recommend=x=>x.avg>0?F(x.k):'None'
 const card=(label,val,sub)=>'<div>'+label+'<b>'+val+'</b>'+sub+'</div>'
 const pairName=e=>display(e.i)+' ↔ '+display(e.j)
 const limit=x=>pairName(x.required.find(e=>e.s===x.min))
 const backups=view.rank.filter(r=>r.i!==view.hub.i&&r.avg>0).slice(0,3)
 $('cardsN').innerHTML=card('Recommended channel',best.avg?F(best.k)+' MHz':'No usable channel',best.pass+' / '+best.required.length+' links at target')+card('Net control · '+F(view.k)+' MHz',hub(view),view.hub.pass+' / '+(sites.length-1)+' direct contacts at target')+card('Weakest link · '+F(view.k)+' MHz',view.min+'%',limit(view))
 $('routesN').innerHTML='<b>Alternate net controls · '+F(view.k)+' MHz</b> &nbsp; '+(backups.map((r,i)=>(i+1)+'. '+display(r.i)+' (weakest direct link '+r.min+'%)').join(' &nbsp; · &nbsp; ')||'None available')+(scope()==='relay'?'<br><b>Relay links</b> '+view.required.map(e=>pairName(e)+' '+e.s+'%').join(' · '):'')+(view.min===0?'<br><b>Incomplete network.</b> At least one required link scores zero.':'')
 $('captionN').textContent=months[m]+' '+plan.year+' · '+nc().both(num('nh'))+' · Showing '+F(view.k)+' MHz · Click a line for both directions.'+(view.k!==best.k?' Manual channel selected.':'')+(sites.some(s=>!s.send.manual)?' Auto antennas realign per path.':'')
 lines.clearLayers();pins(view.hub.avg?view.hub.i:-1)
 const bestPair=(idx)=>all.reduce((a,b)=>b.links[idx].s>a.links[idx].s?b:a)
 let list=view.links.map(({i,j,a,b,s},idx)=>{
 const peak=bestPair(idx),score=peak.links[idx].s
 if((scope()!=='relay'||view.required.includes(view.links[idx]))&&(!$('focusN').checked||i===index||j===index)){
 const line=L.polyline([sites[i].tx,sites[j].tx],{color:color(s),weight:s>=target()?4:3,opacity:.86,dashArray:s>=target()?null:'6 5',bubblingMouseEvents:false}).addTo(lines)
 line.bindTooltip(display(i)+' → '+display(j)+' '+a+'% · Return '+b+'%').on('click',()=>{details(i,j);$('linkN').scrollIntoView({block:'nearest'})})
 }
 return [display(i),display(j),metric(a),metric(b),metric(s),score?F(peak.k):'—',metric(score)]
 })
 table('pairsN',['A','B','A → B','B → A','Score','Best MHz','Best score'],list,t=>{let l=view.links[t];details(l.i,l.j);$('linkN').scrollIntoView({block:'center'})})
 table('ranksN',['Station','At target','Mean','Weakest'],view.rank.map(r=>[display(r.i),r.pass,pct(r.avg),r.min+'%']),i=>select(view.rank[i].i))
 table('freqsN',['Rank','MHz','Weakest','Limiting link','At target','Mean','Control'],all.map((r,i)=>[i+1,F(r.k),r.min+'%',limit(r),r.pass,pct(r.avg),hub(r)]),i=>{$('nchannel').value=all[i].k;refresh()})
 for(let hour of [true,false]){
 let seq=hour?hours:months
 table(hour?'hoursN':'monthsN',[hour?'Local / Zulu':'Month · Local / Zulu','Best MHz','Control','Weakest','At target','Mean'],seq.map((v,i)=>{
 const t=nc(hour?m:i),lh=hour?i:num('nh'),r=order(hour?m:i,t.utc(lh))[0]
 return [(hour?'':v+' · ')+t.both(lh),recommend(r),hub(r),r.min+'%',r.pass,pct(r.avg)]
 }),i=>{$(hour?'nh':'nm').value=i;$('nchannel').value=-1;refresh()})
 }
 schedule();if(pair)details(...pair)
 netClock()
}
for(let id of ['nm','nh','nt','nchannel','focusN'])$(id).onchange=refresh
button('nowN',()=>{now();refresh()})
button('csvN',()=>{
 let data=['Year,Month,Local time,Zulu,Hour UTC,Mode,dB-Hz,MHz,Station A,Station B,A watts,B watts,A to B REL %,B to A REL %,Lower REL %,Target %']
 const quote=s=>'"'+(/^[=+@\s-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'
 plan.mhz.forEach((f,k)=>{for(let {i,j,a,b,s} of analyse(num('nm'),utcN(),k).links)data.push([plan.year,num('nm')+1,nc().loc(num('nh')),nc().zulu(num('nh')),utcN(),plan.mode,plan.snr,f,quote(name(i)),quote(name(j)),sites[i].watts,sites[j].watts,a,b,s,target()].join(','))})
 save('Network-links.csv',data.join('\r\n'))
})
})()
