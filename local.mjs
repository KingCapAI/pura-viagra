import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker from './worker/index.js'
export function localEnv(){
 const db=new DatabaseSync(':memory:'),photos=new Map()
 db.exec(readFileSync('drizzle/0000_trip.sql','utf8'))
 return {TRIP_OWNER_EMAIL:'owner@example.org',DB:{prepare(sql){const st=db.prepare(sql);let params=[];return {bind(...a){params=a;return this},first(){return st.get(...params)},all(){return {results:st.all(...params)}},run(){return {meta:st.run(...params)}}}}},BUCKET:{get:key=>photos.get(key),put:(k,body)=>photos.set(k,{body}),delete:key=>{for(const k of [key].flat())photos.delete(k)}}}
}
if(process.argv[1]?.endsWith('local.mjs')){
 const env=localEnv()
 createServer(async(req,res)=>{
 const chunks=[];for await(const part of req)chunks.push(part)
 const headers=new Headers(req.headers);headers.set('oai-authenticated-user-id','preview');headers.set('oai-authenticated-user-email','owner@example.org')
 if(req.url==='/demo'){res.setHeader('content-type','text/html');res.end(readFileSync('outputs/Pura-Viagra.html'));return}
 const r=await worker.fetch(new Request('http://127.0.0.1:5173'+req.url,{method:req.method,headers,body:chunks.length?Buffer.concat(chunks):undefined}),env,{waitUntil:p=>p.catch(console.error)})
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
 }).listen(5173,'127.0.0.1',()=>console.log('Local http://127.0.0.1:5173/'))
}
