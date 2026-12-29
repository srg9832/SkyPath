const atlasRequest=(()=>{
 const decode=s=>Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const resources={},wait=new Map(),cache=new Map(),slots=[],queue=[]
 let bytes=0,ready,source
 window.atlasAsset=(key,s)=>resources[key]=s
 async function asset(key){
  if(!/^[\w-]+\.(gz|bin)$/.test(key))throw Error('Unexpected map asset')
  if(!wait.has(key))wait.set(key,new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='web/'+key+'.js'
   script.onload=()=>{resolve(decode(resources[key]));delete resources[key];script.remove()}
   script.onerror=()=>reject(Error('Missing '+key+'. Extract the entire ZIP before opening SkyPath.'))
   document.head.append(script)
  }))
  return new Response(new Blob([await wait.get(key)]).stream().pipeThrough(new DecompressionStream('gzip')))
 }
 async function init(){
  const [voa,nec]=await Promise.all(['voa','nec'].map(key=>WebAssembly.compile(decode(resources[key]))))
  source=URL.createObjectURL(new Blob([resources.worker],{type:'text/javascript'}))
  return {voa,nec,data:JSON.parse(resources.data)}
 }
 const limit=Math.min(5,Math.max(1,(navigator.hardwareConcurrency||4)-1))
 function pump(){
  while(queue.length){
   let slot=slots.find(s=>!s.task)
   if(!slot&&slots.length>=limit)return
   const task=queue.shift()
   if(task.signal?.aborted){task.reject(new DOMException('Stopped','AbortError'));continue}
   if(!slot){
    let worker
    try{worker=new Worker(source)}catch(e){task.reject(e);continue}
    slot={worker};slots.push(slot)
    const finish=(error,value)=>{
     const t=slot.task
     if(!t)return
     t.signal?.removeEventListener('abort',slot.abort)
     slot.task=null
     if(error){worker.terminate();slots.splice(slots.indexOf(slot),1);t.reject(error)}
     else t.resolve(value)
     pump()
    }
    slot.abort=()=>finish(new DOMException('Stopped','AbortError'))
    worker.onmessage=({data})=>finish(data.error?Error(data.error):null,data.output)
    worker.onerror=e=>finish(Error(e.message||'Could not start browser calculation worker.'))
    worker.postMessage({init:task.init})
   }
   slot.task=task;task.signal?.addEventListener('abort',slot.abort,{once:true})
   slot.worker.postMessage({url:task.url,q:task.q})
  }
 }
 return async function(url,{body,signal}={}){
  if(url.startsWith('/web/'))return asset(url.slice(5))
  try{
   const cell=url==='/cell'
   if(cell&&cache.has(body))return new Response(cache.get(body))
   let app=await (ready??=init())
   const output=await new Promise((resolve,reject)=>{queue.push({resolve,reject,signal,init:app,q:JSON.parse(body),url});pump()})
   if(cell){
    while(bytes+output.byteLength>96*1024**2&&cache.size){const key=cache.keys().next().value;bytes-=cache.get(key).byteLength;cache.delete(key)}
    if(!cache.has(body)){cache.set(body,output);bytes+=output.byteLength}
   }
   return new Response(cell?output:JSON.stringify(output))
  }catch(e){if(e.name==='AbortError')throw e;return new Response(e.message,{status:400})}
 }
})()
