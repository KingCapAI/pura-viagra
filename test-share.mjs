import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'
import {makeHost} from './host.mjs'
const dir=mkdtempSync(join(tmpdir(),'pura-'))
const origin='https://crew.example.org',secret=randomBytes(32).toString('hex')
const start=()=>makeHost({dir,origin,secret,linkJoin:true})
let server=start()
const key=randomBytes(32).toString('hex')
async function request(path,body,opts={}){
 const binary=Buffer.isBuffer(body)
 const headers={'x-trip':'1','content-type':binary?'application/octet-stream':'application/json',origin,
 'oai-authenticated-user-id':'organizer','oai-authenticated-user-email':'fake@example.org',...opts.headers}
 if(!opts.anon&&!headers['x-trip-browser'])headers['x-trip-browser']=key
 const r=await server.request(new Request(origin+path,{method:body?'POST':'GET',headers,body:binary?body:body&&JSON.stringify(body)}))
 assert.equal(r.status,opts.status||200,path+' '+r.status)
 return r
}
const data=async(...args)=>(await request(...args)).json()
try{
 assert.equal((await request('/health')).status,200)
 assert.match(await (await request('/')).text(),/Install the app to join the crew/)
 assert.equal((await data('/manifest.webmanifest')).short_name,'Pura Viagra')
 assert.equal((await data('/api',null,{anon:true})).needsName,true)
 await request('/api',{type:'join',name:'Captain'},{status:400})
 const me=await data('/api',{type:'join',name:'Guest',host:true})
 assert.equal(me.organizer,undefined)
 assert.equal(me.members[0].host,false)
 assert.equal(me.signedIn,false)
 await request('/access',null,{status:403})
 const media=[readFileSync('scripts/fixtures/photo3.jpg'),Buffer.from('000000186674797069736f6d0000020069736f6d69736f32','hex')]
 const {batch}=await data('/media/start',{files:media.map((m,i)=>({size:m.length,mime:i?'video/mp4':'image/jpeg'}))})
 for(const [i,part] of media.entries())await request('/media/'+batch+'/'+i+'/0',part)
 const feed=await data('/api',{type:'post',kind:'storytime',text:'Test story',batch})
 const files=feed.posts.find(p=>p.text==='Test story').attachments
 server.close()
 server=start()
 assert.equal((await data('/api')).me,me.me)
 assert.equal((await data('/api',null,{headers:{'x-trip-browser':'a'.repeat(64)}})).needsName,true)
 const photo='/media/'+files[0].id
 await request(photo,null,{anon:true,status:401})
 const photoResult=await request(photo,null,{anon:true,headers:{cookie:'__Host-tripdemo='+key}})
 assert.deepEqual(Buffer.from(await photoResult.arrayBuffer()),media[0])
 const video=await request('/media/'+files[1].id,null,{headers:{range:'bytes=4-7'},status:206})
 assert.equal(await video.text(),'ftyp')
 const cookie=(await request('/session',{code:secret})).headers.get('set-cookie').split(';')[0]
 const organizer=await data('/api',{type:'join',name:'Captain'},{headers:{cookie}})
 assert.ok(organizer.organizer)
 assert.notEqual(organizer.me,me.me)
 console.log('Shared link, identity isolation, persistent story, photo, video range and organizer sign-in passed.')
}finally{server.close();rmSync(dir,{recursive:true,force:true})}
