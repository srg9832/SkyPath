const files=[
 "MAP-DATA.txt",
 "README.md",
 "credits.txt",
 "icon192.png",
 "icon512.png",
 "index.html",
 "manifest.webmanifest",
 "web/area.js?v=c1c2ee85cb22",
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
const home=new URL('index.html',self.registration.scope).href
const area=urls.find(url=>url.includes('/web/area.js?'))
const legacy=area.split('?')[0]
async function refreshControls(store){
 const [script,page]=await Promise.all([area,home].map(url=>fetch(url,{cache:'reload'})))
 if(!script.ok||!page.ok||script.redirected||page.redirected||
    !(await page.clone().text()).includes('src="'+area.slice(self.registration.scope.length)+'"'))throw Error('Incomplete update')
 // Keep the old page usable if the network drops during an update.
 await store.put(area,script)
 await store.put(home,page)
}
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const store=await caches.open(cacheName)
 if(await store.match(home))await refreshControls(store).catch(()=>{})
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||u.origin!==location.origin)return
 if(u.pathname===new URL(self.registration.scope).pathname)u.pathname+='index.html'
 if(u.pathname!==new URL(area).pathname)u.search=''
 if(allowed.has(u.href)||u.href===legacy)e.respondWith(fetch(e.request,{cache:u.href===home?'reload':e.request.cache}).then(r=>{
  if(r.status>=500)throw Error()
  return r
 }).catch(async()=>await (await caches.open(cacheName)).match(u.href)||Response.error()))
})
self.addEventListener('message',e=>{
 if(e.data!=='offline'||!e.ports[0])return
 const port=e.ports[0]
 e.waitUntil((async()=>{
  const store=await caches.open(cacheName)
  const assets=urls.filter(url=>url!==home&&url!==area)
  let next=0,done=0
  async function worker(){
   while(next<assets.length){
    const url=assets[next++],r=await fetch(url,{cache:'reload'})
    if(!r.ok||r.redirected)throw Error()
    await store.put(url,r)
    port.postMessage({step:++done,total:urls.length})
   }
  }
  await Promise.all(Array.from({length:4},worker))
  await refreshControls(store)
  port.postMessage({step:urls.length,total:urls.length})
  port.postMessage({done:true})
 })().catch(()=>port.postMessage({done:false})))
})
