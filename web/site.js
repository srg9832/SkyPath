(()=>{
 const el=id=>document.getElementById(id),state=el('offlineState'),btn=el('offline')
 el('infoToggle').onclick=()=>{
  el('about').hidden=!el('about').hidden
  el('infoToggle').setAttribute('aria-expanded',!el('about').hidden)
 }
 if(location.protocol==='file:'){
  el('portable').hidden=btn.hidden=true
  state.textContent='Portable copy · Keep the extracted folder together. Local maps work offline.'
  return
 }
 const link=document.createElement('link')
 link.rel='manifest';link.href='./manifest.webmanifest';document.head.append(link)
 if(!('serviceWorker' in navigator)||!window.isSecureContext){
  btn.hidden=true;state.textContent='Use the downloadable ZIP to run offline.'
  return
 }
 const reg=navigator.serviceWorker.register('./sw.js',{scope:'./'})
 reg.catch(()=>{state.textContent='Offline service unavailable. Use the ZIP or try reloading.'})
 const key='SkyPath:'+location.pathname.replace(/index\.html$/,'')+':offline'
 async function store(){
  btn.disabled=true
  state.textContent='Downloading local maps and prediction engine…'
  try{
   await reg
   const r=await Promise.race([navigator.serviceWorker.ready,new Promise((_,no)=>setTimeout(no,20000))])
   const pipe=new MessageChannel()
   pipe.port1.onmessage=({data})=>{
    if(data.step){state.textContent='Saving '+data.step+' of '+data.total;return}
    btn.disabled=false
    if(data.done){
     state.textContent='Available offline in this browser. Test by reloading with your connection off.'
     btn.textContent='Refresh offline copy'
     try{localStorage.setItem(key,'yes')}catch{}
    }else state.textContent='Could not save all assets. Check connection and storage, then retry.'
    pipe.port1.close()
   }
   r.active.postMessage('offline',[pipe.port2])
  }catch{btn.disabled=false;state.textContent='Offline service unavailable. Use the ZIP or try reloading.'}
 }
 btn.onclick=store
 try{if(localStorage.getItem(key)==='yes'){btn.textContent='Refresh offline copy';state.textContent='Offline storage requested previously. Refresh after site updates.'}}catch{}
})()
