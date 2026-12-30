const json=(o,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'private,no-store'}})
const mime=(v,type)=>new Response(v,{headers:{'Content-Type':type,'Cache-Control':'private,no-cache','X-Content-Type-Options':'nosniff'}})
const encode=t=>new TextEncoder().encode(t)
const base=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
const alg={name:'ECDSA',namedCurve:'P-256'}
async function keys(db){
 const read=async()=>JSON.parse((await db.prepare("SELECT data FROM settings WHERE id='push'").first())?.data||'null')
 const old=await read();if(old)return old
 const k=await crypto.subtle.generateKey(alg,true,['sign','verify'])
 const value={priv:await crypto.subtle.exportKey('jwk',k.privateKey),pub:base(await crypto.subtle.exportKey('raw',k.publicKey))}
 await db.prepare("INSERT OR IGNORE INTO settings(id,data) VALUES('push',?)").bind(JSON.stringify(value)).run()
 return read()
}
async function push(db,origin,only){
 const {results}=await db.prepare('SELECT endpoint FROM devices').all()
 if(!results.length)return 0
 let sent=0
 const {priv,pub}=await keys(db),key=await crypto.subtle.importKey('jwk',priv,alg,false,['sign'])
 await Promise.allSettled(results.map(async({endpoint})=>{
 if(only&&only!==endpoint)return
 const jwt=[{typ:'JWT',alg:'ES256'},{aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+3600,sub:origin+'/'}].map(v=>base(encode(JSON.stringify(v)))).join('.')
 const sig=base(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,encode(jwt)))
 const res=await fetch(endpoint,{method:'POST',redirect:'error',headers:{Authorization:'vapid t='+jwt+'.'+sig+', k='+pub,TTL:'3600',Urgency:'high'}})
 if([404,410].includes(res.status))await db.prepare('DELETE FROM devices WHERE endpoint=?').bind(endpoint).run()
 else if(!res.ok)console.warn('Notification declined',res.status)
 else sent++
 }))
 return sent
}
async function handle(req,env,ctx){
 const url=new URL(req.url),path=url.pathname,account=req.headers.get('oai-authenticated-user-id')
 if(path==='/')return mime(tripHtml||html,'text/html; charset=utf-8')
 if(path==='/release')return json({release:tripRelease||release})
 if(path==='/sw.js')return mime(sw,'application/javascript')
 if(Object.hasOwn(images,path))return new Response(Uint8Array.from(atob(images[path]),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/png','Cache-Control':'private,max-age=86400'}})
 if(path==='/manifest.webmanifest')return mime(JSON.stringify({id:'/',name:'Pura Viagra',short_name:'Pura Viagra',description:'Plans, alerts and straight bets for the crew.',scope:'/',start_url:env.launchURL||'/',display:'standalone',background_color:'#f8f7ef',theme_color:'#082f30',icons:[192,512].map(n=>({src:'/app-'+n+'.png',sizes:n+'x'+n,type:'image/png'})),shortcuts:[{name:'Schedule',url:'/#schedule'},{name:'Announcements',url:'/#alerts'}]}),'application/manifest+json')
 const db=env.DB
 let uid=account
 if(!uid&&!env.standalone){
 const token=req.headers.get('x-trip-browser')||req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-tripdemo=([a-f0-9]{64})(?:;|$)/)?.[1]
 if(token&&/^[a-f0-9]{64}$/.test(token))uid='guest:'+base(await crypto.subtle.digest('SHA-256',encode(token)))
 }
 if(!uid)return path==='/api'&&req.method==='GET'?json({needsName:true,standalone:false}):json({error:'Enter your name to join the crew.'},401)
 if(path==='/key'||path==='/devices'){
 const row=await db.prepare('SELECT revision,data FROM trip WHERE id=1').first()
 if(!row||!JSON.parse(row.data).members.some(m=>m.uid===uid&&m.named))return json({error:'Join before enabling phone alerts.'},401)
 if(path==='/key')return json({key:(await keys(db)).pub})
 }
 if(path.startsWith('/media/'))return mediaRequest(req,path,uid,env,ctx)
 const write=req.method==='POST'
 if(write&&(req.headers.get('x-trip')!=='1'||!req.headers.get('content-type')?.startsWith('application/json')||req.headers.get('sec-fetch-site')==='cross-site'))return json({error:'Invalid request.'},403)
 if(!write&&req.method!=='GET')return json({},405)
 if(Number(req.headers.get('content-length'))>4000000)return json({error:'Choose a smaller photo.'},413)
 const a=write?await req.json():null
 if(a){
 insist(!('attachments' in a),'Attach files using the uploader.')
 if('batch' in a)insist(a.type==='post'&&['storytime','photo','moment'].includes(a.kind)&&!a.photo&&validBatch(a.batch),'Invalid media post.')
 }
 if(path==='/devices'&&write){
 const dest=new URL(a.endpoint)
 insist(dest.protocol==='https:'&&!dest.port&&!dest.username&&!dest.password&&/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(dest.hostname)&&dest.href.length<3000,'Unsupported notification provider.')
 if(a.test===true){
 const owned=await db.prepare('SELECT member FROM devices WHERE endpoint=?').bind(dest.href).first()
 insist(owned?.member===uid,'Enable alerts on this phone first.')
 insist(await push(db,url.origin,dest.href),'The push service declined the test. Try enabling alerts again.')
 return json({ok:true})
 }
 await (a.on?db.prepare('INSERT OR REPLACE INTO devices(endpoint,member) VALUES(?,?)'):db.prepare('DELETE FROM devices WHERE endpoint=? AND member=?')).bind(dest.href,uid).run()
 return json({ok:true})}
 if(path!=='/api'&&!path.startsWith('/photo/'))return new Response('Not found',{status:404})
 let media
 if(a?.photo){
 insist(a.type==='post'&&['beer','photo'].includes(a.kind)&&typeof a.photo==='string'&&a.photo.length<3900000&&a.photo.startsWith('data:image/jpeg;base64,/9j/'),'Use a smaller photo.')
 media=Uint8Array.from(atob(a.photo.split(',')[1]),c=>c.charCodeAt(0))
 if(a.kind==='beer'){
 insist(media.length>150&&media.at(-2)===255&&media.at(-1)===217,'Choose a readable photo.')
 a.mediaKey=base(await crypto.subtle.digest('SHA-256',media))
 }
 a.photo=crypto.randomUUID()
 }
 for(let i=0;i<8;i++){
 const row=await db.prepare('SELECT revision,data FROM trip WHERE id=1').first()
 const s=row?JSON.parse(row.data):fresh()
 let m=s.members.find(x=>x.uid===uid),newbie=!m
 if(path.startsWith('/photo/')){
 const photo=path.slice(7)
 if(!m||!s.posts.some(p=>p.photo===photo))return new Response(null,{status:404})
 const obj=await env.BUCKET.get(photo)
 return obj?new Response(obj.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff'}}):new Response(null,{status:404})
 }
 if(!m?.named){
 if(!write)return json({needsName:true,standalone:!!env.standalone,signedIn:!!account})
 insist(a?.type==='join','Enter your name to join the crew.')
 if(!m){
 // Only the configured, authenticated owner can claim organizer access.
 const email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
 const ownerEmail=env.TRIP_OWNER_EMAIL?.trim().toLowerCase()
 const host=env.standalone?uid==='organizer':Boolean(account&&ownerEmail&&email===ownerEmail&&!s.members.some(x=>x.host))
 m={id:crypto.randomUUID(),uid,host,beers:0}
 s.members.push(m)
 }
 if(!m.host&&!env.standalone&&playerNameInput(a.name).toLowerCase()===reservedName)throw Error('That name is reserved for the organizer. Choose another nickname or use Organizer sign-in.')
 setMemberName(s,m,a.name)
 }else if(a?.type==='join'){
 insist(playerNameInput(a.name).toLowerCase()===m.name.toLowerCase(),'This account already joined. Reload to continue.')
 }
 let rev=row?.revision||0
 if(write||newbie){
 const previous=s.notices[0]?.id
 const removed=a?.type==='removePost'&&s.posts.find(p=>p.id===a.id)
 if(a?.batch){
 if(s.posts.some(p=>p.batch===a.batch&&p.by===m.id))return json({...project(s,m.id),rev:String(rev)+'-done',signedIn:!!account,standalone:!!env.standalone})
 const draft=await readDraft(db,a.batch,m.id)
 insist(draft.index===draft.files.length,'Wait for all uploads to finish.')
 a.attachments=draft.files
 }
 if(write&&a.type==='name'&&!m.host&&!env.standalone&&playerNameInput(a.name).toLowerCase()===reservedName)throw Error('That name is reserved for the organizer.')
 if(write&&a.type!=='join')change(s,m.id,a)
 const data=JSON.stringify(s)
 insist(encode(data).length<1800000,'Trip storage is full. Remove some old posts.')
 if(media&&i===0)await env.BUCKET.put(a.photo,media)
 const res=await (row?db.prepare('UPDATE trip SET revision=revision+1,data=? WHERE id=1 AND revision=?').bind(data,rev):db.prepare('INSERT OR IGNORE INTO trip(id,revision,data) VALUES(1,1,?)').bind(data)).run()
 if(!res.meta.changes)continue
 rev++
 if(a?.batch)ctx.waitUntil(dropDraft(db,a.batch))
 if(removed?.photo)ctx.waitUntil(env.BUCKET.delete(removed.photo))
 if(removed?.attachments)ctx.waitUntil(deleteMedia(env,removed.attachments))
 if(write&&s.notices[0]?.id!==previous&&a.type!=='removeNotice')ctx.waitUntil(push(db,url.origin))
 }
 rev=String(rev)+'-'+(s.wagers||[]).filter(b=>betStatus(b,Date.now())==='Expired').length
 if(!write&&!newbie&&url.searchParams.get('rev')===String(rev)&&url.searchParams.get('me')===m.id)return json({unchanged:true})
 return json({...project(s,m.id),rev,standalone:!!env.standalone,signedIn:!!account})
 }
 if(media)await env.BUCKET.delete(a.photo)
 return json({error:'The crew is busy. Try again.'},409)
}
export default {async fetch(req,env,ctx){try{const response=await handle(req,env,ctx)
 if(!env.standalone){
 response.headers.set('X-Robots-Tag','noindex, nofollow, noarchive')
 response.headers.set('Referrer-Policy','no-referrer')
 response.headers.set('X-Content-Type-Options','nosniff')
 }
 return response}catch(e){return json({error:/^(D1|R2|SQL|Cannot|Unexpected|Failed)/i.test(e.message)?'Could not save. Reconnect and try again.':e.message},400)}}}
