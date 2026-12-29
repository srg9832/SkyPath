// Explicit allowlist. Only grid edge numbers and fresh raster bytes enter the archive.
function makeOverlay(tiles){
 const text=s=>new TextEncoder().encode(s)
 const images=[]
 const layers=tiles.map(({west,south,east,north,png},i)=>{
  if(![west,south,east,north].every(Number.isFinite)||west< -180||east>180||east<=west||south< -90||north>90||north<=south)throw Error('Invalid overlay bounds.')
  const file='coverage'+i+'.png'
  images.push([file,png])
  return `<GroundOverlay><name>Coverage</name><Icon><href>${file}</href></Icon>
<LatLonBox><north>${north}</north><south>${south}</south><east>${east}</east><west>${west}</west></LatLonBox></GroundOverlay>`
 })
 const xml=text(`<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Coverage</name>
${layers.join('\n')}
</Document></kml>`)
 const entries=[['doc.kml',xml],...images]
 // Stored ZIP entries with fixed date, no comments and no extra fields.
 const table=Uint32Array.from({length:256},(_,x)=>{
  for(let j=0;j<8;j++)x=(x>>>1)^((x&1)?0xedb88320:0)
  return x
 })
 function fields(...words){
  const bytes=[]
  for(const w of words)bytes.push(w&255,(w>>>8)&255)
  return Uint8Array.from(bytes)
 }
 const files=[],directory=[]
 let offset=0,length=0
 for(const [name,data] of entries){
  let crc=-1
  for(const byte of data)crc=(crc>>>8)^table[(crc^byte)&255]
  crc=~crc
  const n=data.length,path=text(name)
  const common=[20,0,0,0,33,crc,crc>>>16,n,n>>>16,n,n>>>16,path.length,0]
  const header=fields(0x4b50,0x0403,...common)
  const record=fields(0x4b50,0x0201,20,...common,0,0,0,0,0,offset,offset>>>16)
  files.push(header,path,data);directory.push(record,path)
  offset+=header.length+path.length+n;length+=record.length+path.length
 }
 return new Blob([...files,...directory,fields(0x4b50,0x0605,0,0,entries.length,entries.length,length,length>>>16,offset,offset>>>16,0)],{type:'application/vnd.google-earth.kmz'})
}
