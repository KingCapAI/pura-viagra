
// One Node process serves one trip. Only the allowlisted theme and artwork
// are embedded in the guest page. The organizer data stays server-side.
let tripHtml,tripRelease,reservedName='captain'
export function configureTrip(profile,version){
 const {branding,organizer,art,reserved}=profile
 const client={}
 for(const field of ['month','destination','zone','country','party','icon','book','deadline','activity','signupURL']){
  insist(typeof branding[field]==='string'&&branding[field].length<=512)
  client[field]=branding[field]
 }
 insist(/^\d{4}-(0[1-9]|1[012])$/.test(client.month)&&new URL(client.signupURL).protocol==='https:')
 insist(Number.isFinite(branding.lockTime)&&branding.lines.length>0&&branding.lines.every(([q,n])=>typeof q==='string'&&Number.isInteger(n)))
 client.lockTime=branding.lockTime
 client.lines=branding.lines
 insist(Array.isArray(organizer.tasks)&&Array.isArray(organizer.menus)&&Array.isArray(organizer.flights))
 insist(typeof reserved==='string'&&reserved.length>0)
 for(const key of ['cover','counter','180','192','512']){
  const v=art[key]
  insist(typeof v==='string'&&v.length>40&&/^[a-zA-Z0-9+/]+=*$/.test(v))
  insist(v.startsWith(/^\d/.test(key)?'iVBORw0KGgo':'UklGR'))
 }
 const css=`.hero{background:#ffb712 url(data:image/webp;base64,${art.cover}) center 43%/cover no-repeat}
 .logo{background-image:url(data:image/png;base64,${art[180]})}
 .beer-self{--counter:url(data:image/webp;base64,${art.counter});background:linear-gradient(90deg,#063435 0%,#063435ee 36%,transparent 53%),var(--counter) right center/cover no-repeat}
 @media(max-width:700px){.hero{background-size:100% 100%}}
 @media(max-width:540px){.beer-self{background-size:100% 100%,auto 100%;background-position:center,78% center;background-image:linear-gradient(90deg,#063435 8%,#063435 39%,transparent 58%),var(--counter)}}`
 const safe=JSON.stringify(client).replace(/</g,'\\u003c')
 tripRelease=version
 tripHtml=html.replace('/*TRIP_THEME*/',()=>`setTheme(${safe})`)
  .replace('</style>',()=>css+'</style>').replace("const currentRelease='"+release+"'",()=>`const currentRelease='${version}'`)
  .replace('Pura Viagra • UTC−6','Pura Viagra')
 for(const n of [180,192,512])images['/app-'+n+'.png']=art[n]
 reservedName=reserved.toLowerCase()
 Object.assign(operatorData,organizer)
 setTheme(client)
}

export { release as codeVersion }
