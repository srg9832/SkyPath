// Forecast months use a single civil offset, taken at noon UTC on the 15th.
const civil=(()=>{
 const pc=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'
 const zones=['America/Denver','America/New_York','UTC','America/Anchorage','Pacific/Honolulu','America/Puerto_Rico',pc,'America/Chicago','America/Los_Angeles','America/Phoenix']
 const cache=new Map()
 function clock(year,m,idx=6){
  let zone=zones[idx]||pc,key=[zone,year,m].join()
  if(cache.has(key))return cache.get(key)
  let d=new Date(Date.UTC(year,m,15,12))
  const v=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:zone,day:'numeric',hourCycle:'h23',hour:'2-digit',minute:'2-digit',timeZoneName:'short'}).formatToParts(d).map(p=>[p.type,p.value]))
  const delta=(+v.day-15)*24+Number(v.hour)-12,minutes=v.minute
  const utc=h=>(h-delta+24)%24,local=u=>(u+delta+24)%24
  const loc=h=>String(h).padStart(2,'0')+':'+minutes+' '+v.timeZoneName
  const zulu=h=>String(utc(h)).padStart(2,'0')+':00Z'+(h-delta>=24?' (+1 day)':h-delta<0?' (−1 day)':'')
  const both=h=>loc(h)+' / '+zulu(h)
  const relabel=(...ids)=>ids.forEach(id=>Array.from(document.getElementById(id).options).forEach((o,i)=>{if(o.text!==both(i))o.text=both(i)}))
  const x={zone,delta,utc,local,loc,zulu,both,relabel}
  cache.set(key,x);return x
 }
 // Use each chart's own forecast offset, even across seasonal clock changes.
 function refreshHour(hour=new Date().getUTCHours(),root=document){
  for(const row of root.querySelectorAll('tr[data-live-utc]')){
   if(Number(row.dataset.liveUtc)===hour)row.setAttribute('aria-current','time')
   else row.removeAttribute('aria-current')
  }
 }
 function markHours(container,tc){
  const rows=container.querySelectorAll('tbody tr')
  if(rows.length!==24)return
  rows.forEach((row,i)=>row.dataset.liveUtc=tc.utc(i))
  refreshHour(undefined,container)
 }
 window.addEventListener('pageshow',()=>refreshHour())
 window.addEventListener('focus',()=>refreshHour())
 return {pc,zones,clock,markHours,refreshHour}
})()
