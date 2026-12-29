const files=[
 "MAP-DATA.txt",
 "README.md",
 "credits.txt",
 "icon192.png",
 "icon512.png",
 "index.html",
 "manifest.webmanifest",
 "web/area.js",
 "web/atlas.js",
 "web/defaults.js",
 "web/earth.gz.js",
 "web/engines.js",
 "web/hwy01.gz.js",
 "web/hwy02.gz.js",
 "web/hwy04.gz.js",
 "web/hwy05.gz.js",
 "web/hwy06.gz.js",
 "web/hwy08.gz.js",
 "web/hwy09.gz.js",
 "web/hwy10.gz.js",
 "web/hwy11.gz.js",
 "web/hwy12.gz.js",
 "web/hwy13.gz.js",
 "web/hwy15.gz.js",
 "web/hwy16.gz.js",
 "web/hwy17.gz.js",
 "web/hwy18.gz.js",
 "web/hwy19.gz.js",
 "web/hwy20.gz.js",
 "web/hwy21.gz.js",
 "web/hwy22.gz.js",
 "web/hwy23.gz.js",
 "web/hwy24.gz.js",
 "web/hwy25.gz.js",
 "web/hwy26.gz.js",
 "web/hwy27.gz.js",
 "web/hwy28.gz.js",
 "web/hwy29.gz.js",
 "web/hwy30.gz.js",
 "web/hwy31.gz.js",
 "web/hwy32.gz.js",
 "web/hwy33.gz.js",
 "web/hwy34.gz.js",
 "web/hwy35.gz.js",
 "web/hwy36.gz.js",
 "web/hwy37.gz.js",
 "web/hwy38.gz.js",
 "web/hwy39.gz.js",
 "web/hwy40.gz.js",
 "web/hwy41.gz.js",
 "web/hwy42.gz.js",
 "web/hwy44.gz.js",
 "web/hwy45.gz.js",
 "web/hwy46.gz.js",
 "web/hwy47.gz.js",
 "web/hwy48.gz.js",
 "web/hwy49.gz.js",
 "web/hwy50.gz.js",
 "web/hwy51.gz.js",
 "web/hwy53.gz.js",
 "web/hwy54.gz.js",
 "web/hwy55.gz.js",
 "web/hwy56.gz.js",
 "web/hwy72.gz.js",
 "web/leaflet.css",
 "web/leaflet.js",
 "web/net.js",
 "web/overlay.js",
 "web/routes.gz.js",
 "web/runtime.js",
 "web/site.js",
 "web/time.js",
 "web/topo.js",
 "web/towns.gz.js",
 "web/us.bin.js"
]
const cacheName='SkyPath:'+self.registration.scope+':2.0.0'
const urls=files.map(f=>new URL(f,self.registration.scope).href)
const allowed=new Set(urls)
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||u.origin!==location.origin)return
 if(u.pathname===new URL(self.registration.scope).pathname)u.pathname+='index.html'
 u.search=''
 if(allowed.has(u.href))e.respondWith(fetch(e.request).then(r=>{
  if(r.status>=500)throw Error()
  return r
 }).catch(async()=>await (await caches.open(cacheName)).match(u.href)||Response.error()))
})
self.addEventListener('message',e=>{
 if(e.data!=='offline'||!e.ports[0])return
 const port=e.ports[0]
 e.waitUntil((async()=>{
  const store=await caches.open(cacheName)
  let next=0,done=0
  async function worker(){
   while(next<urls.length){
    const url=urls[next++],r=await fetch(url,{cache:'reload'})
    if(!r.ok||r.redirected)throw Error()
    await store.put(url,r)
    port.postMessage({step:++done,total:urls.length})
   }
  }
  await Promise.all(Array.from({length:4},worker))
  port.postMessage({done:true})
 })().catch(()=>port.postMessage({done:false})))
})
