// Portable single-instance host. Run behind a TLS-terminating reverse proxy.
import {createServer} from 'node:http'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,randomUUID,createHash,timingSafeEqual} from 'node:crypto'
import {mkdirSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import worker,{configureTrip,codeVersion} from './worker/index.js'

const token=()=>randomBytes(32).toString('base64url')
const hash=t=>createHash('sha256').update(t).digest('hex')
const getFile=name=>readFileSync(new URL(name,import.meta.url))
const door=getFile('src/door.html')
const baseHeaders={'cache-control':'private,no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-frame-options':'DENY','x-robots-tag':'noindex,nofollow','content-security-policy':"default-src 'self'; base-uri 'none'; object-src 'none'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; connect-src 'self'"}
const reply=(v,status=200,headers={})=>Response.json(v,{status,headers})
const denied=()=>reply({error:'A current guest pass is required.'},401)
function storage(db){
 return {standalone:true,DB:{prepare(sql){
 const st=db.prepare(sql);let params=[]
 return {bind(...a){params=a;return this},first(){return st.get(...params)},all(){return {results:st.all(...params)}},run(){return {meta:st.run(...params)}}}
 }},BUCKET:{
 get:key=>db.prepare('SELECT body FROM images WHERE id=?').get(key),
 put:(key,buf)=>db.prepare('INSERT OR IGNORE INTO images(id,body) VALUES(?,?)').run(key,new Uint8Array(buf)),
 delete:key=>{for(const k of [key].flat())db.prepare('DELETE FROM images WHERE id=?').run(k)}
 }}
}
export function makeHost({dir,secret,origin,linkJoin=false,crew='',importHash=''}){
 if(typeof secret!=='string'||secret.length<32)throw Error('Set ORGANIZER_KEY to a long random value.')
 if(!/^https:\/\//.test(origin)||new URL(origin).origin!==origin)throw Error('Set PUBLIC_ORIGIN to your HTTPS origin without a trailing slash.')
 mkdirSync(dir,{recursive:true,mode:0o700})
 const db=new DatabaseSync(join(dir,'trip.sqlite'))
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;')
 if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='trip'").get()){
 db.exec('BEGIN;'+getFile('drizzle/0000_trip.sql').toString()+'COMMIT;')
 }
 db.exec("CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY, body BLOB NOT NULL); CREATE TABLE IF NOT EXISTS passes(id TEXT PRIMARY KEY, name TEXT NOT NULL, digest TEXT UNIQUE, used INTEGER DEFAULT 0); CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,uid TEXT NOT NULL,expires INTEGER NOT NULL);")
 const env=storage(db)
 if(crew&&!/^[a-zA-Z0-9_-]{32,80}$/.test(crew))throw Error('Invalid crew link configuration')
 if(importHash&&(!crew||!linkJoin||!/^[a-f0-9]{64}$/.test(importHash)))throw Error('Private trip requires a crew link')
 const loadProfile=payload=>configureTrip(JSON.parse(payload),hash(codeVersion+payload).slice(0,16))
 const saved=db.prepare("SELECT data FROM settings WHERE id='profile'").get()
 if(saved)loadProfile(saved.data)
 if(saved&&!crew)throw Error('A crew link is required for private trip data')
 let ready=!!saved||!importHash
 const ctx={waitUntil:p=>Promise.resolve(p).catch(()=>console.warn('A background action could not complete.'))}
 const setCookie=(v,lifetime=7776000)=>({'Set-Cookie':'__Host-ride='+v+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+lifetime})
 const prior=db.prepare("SELECT data FROM settings WHERE id='hostHash'").get()
 if(prior?.data!==hash(secret)){
 db.exec("DELETE FROM sessions WHERE uid='organizer'")
 db.prepare("INSERT OR REPLACE INTO settings(id,data) VALUES('hostHash',?)").run(hash(secret))
 }
 async function dispatch(req){
 const url=new URL(req.url),path=url.pathname,post=req.method==='POST'
 if(url.origin!==origin||(!post&&req.method!=='GET'&&req.method!=='HEAD'))return reply({},400)
 if(post&&(req.headers.get('origin')!==origin||req.headers.get('x-trip')!=='1'||(!req.headers.get('content-type')?.startsWith('application/json')&&!path.startsWith('/media/'))))return reply({error:'Open the original trip link.'},403)
 const cookie=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-ride=([a-zA-Z0-9_-]{43})(?:;|$)/)?.[1]
 const digest=hash(cookie||'')
 const uid=db.prepare('SELECT uid FROM sessions WHERE digest=? AND expires>?').get(digest,Date.now())?.uid
 const gate=()=>new Response(door,{headers:{'content-type':'text/html;charset=utf-8','x-ride-gate':'1'}})
 if(path==='/health')return reply({ok:true})
 if(path==='/initialize'&&post&&importHash&&!ready){
  if(!timingSafeEqual(Buffer.from(hash(req.headers.get('x-import-key')||'')),Buffer.from(importHash)))return denied()
  const {profile,trip}=await req.json()
  if(ready||db.prepare('SELECT 1 FROM trip WHERE id=1').get())return reply({error:'Already initialized'},409)
  if(!trip?.events?.length||trip.members?.length!==0||trip.posts?.length!==0||!Array.isArray(trip.notices))return reply({error:'Invalid starting state'},400)
  const payload=JSON.stringify(profile)
  db.exec('BEGIN IMMEDIATE')
  try{
   db.prepare("INSERT INTO settings(id,data) VALUES('profile',?)").run(payload)
   db.prepare('INSERT INTO trip(id,revision,data) VALUES(1,1,?)').run(JSON.stringify(trip))
   loadProfile(payload)
   db.exec('COMMIT')
   ready=true
   return reply({ok:true,events:trip.events.length})
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 if(!ready)return reply({error:'Waiting for trip setup.'},503)
 if(path==='/enter')return gate()
 if(crew&&path==='/admit'&&post){
  const {invite}=await req.json()
  if(typeof invite!=='string'||!timingSafeEqual(Buffer.from(hash(invite)),Buffer.from(hash(crew))))return denied()
  return reply({ok:true},200,{'Set-Cookie':'__Host-crew='+crew+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=7776000'})
 }
 if(path==='/session'&&post){
 const {code}=await req.json()
 if(typeof code!=='string'||code.length>1024)return denied()
 const h=hash(code)
 const who=timingSafeEqual(Buffer.from(h),Buffer.from(hash(secret)))?'organizer':db.prepare('SELECT id FROM passes WHERE digest=?').get(h)?.id
 if(!who)return denied()
 db.prepare('UPDATE passes SET used=1 WHERE id=?').run(who)
 db.prepare('DELETE FROM sessions WHERE expires<=? OR digest=?').run(Date.now(),digest)
 const auth=token()
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(auth),who,Date.now()+7776000000)
 return reply({ok:true},200,setCookie(auth))
 }
 if(path==='/logout'&&post){
 const {endpoint}=await req.json()
 if(uid&&typeof endpoint==='string')db.prepare('DELETE FROM devices WHERE endpoint=? AND member=?').run(endpoint,uid)
 db.prepare('DELETE FROM sessions WHERE digest=?').run(digest)
 return reply({ok:true},200,{...setCookie('',0),'Clear-Site-Data':'"cache", "storage"'})
 }
 const appIcon=/^\/app-(180|192|512)\.png$/.test(path)
 const invited=crew&&req.headers.get('cookie')?.split(/;\s*/).includes('__Host-crew='+crew)
 if(crew&&!uid&&!invited&&path!=='/sw.js')return path==='/'?gate():denied()
 if(!uid&&!appIcon&&!linkJoin)return path==='/'?gate():denied()
 if(path==='/access'){
 if(uid!=='organizer')return reply({error:'Organizer only.'},403)
 if(!post)return reply({links:db.prepare('SELECT id,name,used AS active,digest IS NOT NULL AS enabled FROM passes ORDER BY name').all()})
 const a=await req.json()
 const code=token()
 if(a.type==='invite'){
 const id=randomUUID(),name=String(a.name||'').trim()
 const people=JSON.parse(db.prepare('SELECT data FROM trip WHERE id=1').get()?.data||'{}').members||[]
 if(!name||name.length>22||db.prepare('SELECT id FROM passes WHERE name=? COLLATE NOCASE').get(name)||people.some(m=>m.name.toLowerCase()===name.toLowerCase())||name.toLowerCase()==='captain')return reply({error:'Use a unique nickname, up to 22 characters.'},400)
 db.prepare('INSERT INTO passes(id,name,digest) VALUES(?,?,?)').run(id,name,hash(code))
 return reply({code,id,name})
 }
 const g=db.prepare('SELECT * FROM passes WHERE id=?').get(a.id)
 if(!g||!['disable','replace'].includes(a.type))return reply({error:'Unknown pass.'},400)
 db.exec('BEGIN')
 try{
 db.prepare('UPDATE passes SET digest=?,used=0 WHERE id=?').run(a.type==='replace'?hash(code):null,g.id)
 db.prepare('DELETE FROM sessions WHERE uid=?').run(g.id)
 db.prepare('DELETE FROM devices WHERE member=?').run(g.id)
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 return reply(a.type==='replace'?{name:g.name,code}:{ok:true})
 }
 const headers=new Headers(req.headers)
 // Identity headers from the public internet are never trusted.
 headers.delete('oai-authenticated-user-email')
 headers.delete('oai-authenticated-user-id')
 if(uid)headers.set('oai-authenticated-user-id',uid)
 else if(linkJoin)return worker.fetch(new Request(req,{headers}),{...env,standalone:false,launchURL:invited?'/#crew='+crew:'/'},ctx)
 const guestName=uid?db.prepare('SELECT name FROM passes WHERE id=?').get(uid)?.name:''
 return worker.fetch(new Request(req,{headers}),{...env,guestName},ctx)
 }
 return {close:()=>db.close(),request:async req=>{
 try{const r=await dispatch(req);return new Response(r.body,{status:r.status,headers:{...baseHeaders,...Object.fromEntries(r.headers)}})}
 catch{return reply({error:'Unable to handle request.'},400,baseHeaders)}
 }}
}
export function serve({dir,secret,origin,port,linkJoin=false}){
 const h=makeHost({dir,secret,origin,linkJoin,crew:process.env.CREW_LINK,importHash:process.env.TRIP_IMPORT_HASH})
 const server=createServer(async(req,res)=>{
 try{
 const chunks=[];let size=0
 for await(const c of req){size+=c.length;if(size>4000000){res.writeHead(413);res.end();return}chunks.push(c)}
 const r=await h.request(new Request(origin+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined}))
 res.writeHead(r.status,Object.fromEntries(r.headers))
 if(r.body&&req.method!=='HEAD')await pipeline(Readable.fromWeb(r.body),res)
 else res.end()
 }catch{if(!res.headersSent)res.writeHead(400);res.end()}
 })
 server.listen(port,'0.0.0.0',()=>console.log('Trip service ready'))
 return server
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 process.umask(0o077)
 if(process.getuid?.()===0){process.setgroups([]);process.setgid('node');process.setuid('node')}
 if(process.env.RAILWAY_PROJECT_ID && process.env.PREVIEW_MODE!=='1' && process.env.RAILWAY_VOLUME_MOUNT_PATH!=='/data')throw Error('Mount the persistent Railway volume at /data before starting.')
 const publicURL=process.env.PUBLIC_ORIGIN||(process.env.RAILWAY_PUBLIC_DOMAIN?'https://'+process.env.RAILWAY_PUBLIC_DOMAIN:'')
 serve({dir:process.env.DATA_DIR||'./data',secret:process.env.ORGANIZER_KEY,origin:publicURL,linkJoin:process.env.JOIN_MODE==='link',port:Number(process.env.PORT||8080)})
}
