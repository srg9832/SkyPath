(()=>{
'use strict'
const doc=document,enc=new TextEncoder(),subtle=globalThis.crypto?.subtle
const pointView=['clock','month','start','end','units','compareSet']
const views={
 point:{title:'Point-to-point',read(){
  const q=pointInput()
  return {...pointPlan(),view:Object.fromEntries(pointView.map(k=>[k,$(k).value]))}
 },async write(p){

  putMode('point',p);$('pointYear').value=p.year
  sides.forEach((k,i)=>{
   const s=p.sites[i]
   $(k+'name').value=s.name;$(k).value=s.tx.join(', ');setAnt(k,s.send)
   $(i?'reverse':'watts').value=s.watts
  })
  $('watts').oninput();$('paste').value='';fill(p.mhz);preview()
  for(const k of pointView)$(k).value=p.view[k]
  $('editor').open=true;dirty('Local default')
  if(!await apply())throw Error('Settings loaded. '+$('status').textContent)
 }},
 area:{title:'Area coverage',...areaDefaults},
 net:{title:'Network planner',...netDefaults}
}
const prefix='SkyPath.defaults.v1.'
function storage(){
 if(!subtle)throw Error('Web Crypto unavailable. Use a current browser locally or over HTTPS. Saving is disabled.')
 try{return window.localStorage}catch{throw Error('Local browser storage is blocked. No default saved.')}
}
function get(id){return storage().getItem(prefix+id)}
const encode=a=>{let s='';for(const byte of new Uint8Array(a))s+=String.fromCharCode(byte);return btoa(s)}
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
async function derive(pass,salt){
 const key=await subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey'])
 return subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
function params(id,iv){return {name:'AES-GCM',iv,additionalData:enc.encode(prefix+id)}}
async function seal(id,p,pass){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await subtle.encrypt(params(id,iv),await derive(pass,salt),enc.encode(JSON.stringify(p)))
 return JSON.stringify({salt:encode(salt),iv:encode(iv),data:encode(data)})
}
async function openData(id,raw,pass){
 try{
  const {salt,iv,data}=JSON.parse(raw)
  const plain=await subtle.decrypt(params(id,decode(iv)),await derive(pass,decode(salt)),decode(data))
  return JSON.parse(new TextDecoder().decode(plain))
 }catch{throw Error('Could not unlock. Check the passphrase. The saved data may also be damaged.')}
}
doc.body.insertAdjacentHTML('beforeend',`<style>
.hfDefaults{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 14px;background:#e9f4f3;border-radius:8px;margin:10px auto;color:#164e50;font:14px system-ui}
.hfDefaults small{flex:1 1 230px;font-size:12px}
.hfDefaults button[hidden],#hfVault [hidden]{display:none!important}
#hfVault{width:min(420px,82vw);border:0;border-radius:14px;box-shadow:0 14px 60px #001d3344;padding:24px;color:#143444;font:15px/1.5 system-ui}
#hfVault::backdrop{background:#102a3cc2}
#hfVault input{display:block;box-sizing:border-box;width:100%;padding:10px;margin:4px 0 12px}
#hfVault h2{font-size:20px;margin:0}#hfVault label{display:block}
#hfError{color:#9b331c}#hfGo{background:#106c64;color:white;padding:9px 14px}
</style>
<dialog id=hfVault aria-labelledby=hfHeading><form id=hfForm autocomplete=off>
<h2 id=hfHeading></h2><p id=hfIntro></p>
<label>Passphrase<input type=password id=hfPass required autocomplete=off autofocus></label>
<label id=hfSecond>Repeat passphrase<input type=password id=hfRepeat autocomplete=off></label>
<small>Only the saved setup is encrypted. Open settings remain visible. SkyPath cannot recover your passphrase.</small>
<p id=hfError role=alert></p><button type=submit id=hfGo></button> <button type=button id=hfCancel>Cancel</button>
</form></dialog>`)
const dlg=$('hfVault'),form=$('hfForm'),pass=$('hfPass'),repeat=$('hfRepeat')
let task,busy=false
function promptFor(id,save,auto=false){
 const v=views[id]
 try{
  const raw=get(id)
  if(!raw&&!save){v.refresh();return}
  const fresh=save&&!raw
  task={id,save,raw,fresh}
  form.reset();$('hfError').textContent=''
  $('hfHeading').textContent=v.title+' · '+(save?'Save local default':'Unlock local default')
  $('hfIntro').textContent=fresh?'Choose a unique passphrase of at least 12 characters. Use several unrelated words. This saves settings in this browser profile on this device.':save?'Enter the existing passphrase to replace this planner’s saved settings.':'Enter your passphrase to replace the current settings with your saved setup.'+(id==='point'?' The path will recalculate.':'')
  $('hfSecond').hidden=repeat.disabled=!fresh;repeat.required=fresh
  $('hfGo').textContent=save?(fresh?'Save encrypted default':'Replace default'):'Unlock & load'
  $('hfCancel').textContent=auto?'Skip':'Cancel'
  dlg.showModal();pass.focus()
 }catch(e){v.note.textContent=e.message}
}
$('hfCancel').onclick=()=>dlg.close()
dlg.oncancel=e=>{if(busy)e.preventDefault()}
dlg.onclose=()=>{form.reset();task=null}
form.onsubmit=async e=>{
 e.preventDefault();if(busy)return
 const {id,save,raw,fresh}=task,v=views[id]
 busy=true;$('hfGo').disabled=$('hfCancel').disabled=true
 $('hfError').textContent='Working…'
 try{
  const pw=pass.value
  if(fresh&&pw.trim().length<12)throw Error('Use at least 12 characters.')
  if(fresh&&pw!==repeat.value)throw Error('Passphrases do not match.')
  const prior=raw?await openData(id,raw,pw):null
  const text=save?await seal(id,v.read(),pw):null
  if(get(id)!==raw)throw Error('The saved default changed in another tab. Close and try again.')
  if(save)storage().setItem(prefix+id,text)
  else await v.write(prior)
  v.refresh(save?'Encrypted default saved locally.':'Default loaded.')
  dlg.close()
 }catch(err){$('hfError').textContent=err.name==='QuotaExceededError'?'Browser storage is full. No default saved.':err.message;pass.select()}
 finally{busy=false;$('hfGo').disabled=$('hfCancel').disabled=false}
}
for(const [id,v] of Object.entries(views)){
 const bar=doc.createElement('div');bar.className='hfDefaults'
 bar.innerHTML='<button>Save local default</button><button>Unlock default</button><button>Forget</button><small role=status></small>'
 $(id==='net'?'netPage':id).querySelector('header').after(bar)
 const [save,unlock,forget,note]=bar.children
 v.note=note
 v.refresh=(msg='')=>{
  try{
   const has=!!get(id)
   unlock.hidden=forget.hidden=!has
   note.textContent=(msg||(has?'Encrypted default available.':'Encrypted on this device.'))+' File exports are unencrypted.'
  }catch(e){note.textContent=e.message;unlock.hidden=forget.hidden=save.disabled=true}
 }
 save.onclick=()=>promptFor(id,true)
 unlock.onclick=()=>promptFor(id,false)
 forget.onclick=()=>{
  if(confirm('Permanently remove the encrypted '+v.title+' default from this browser? Current settings will remain open.')){
   try{storage().removeItem(prefix+id);v.refresh('Default removed.')}catch(e){note.textContent=e.message}
  }
 }
 v.refresh()
 let seen=false
 function first(){
  if(seen||$(id==='net'?'netPage':id).hidden)return
  seen=true;if(!unlock.hidden){if(id==='point')awaitLocalPoint();promptFor(id,false,true)}
 }
 $(id+'Tab').addEventListener('click',first)
 if(id==='point')first()
 window.addEventListener('storage',e=>{if(e.key===null||e.key===prefix+id)v.refresh()})
}
})()
