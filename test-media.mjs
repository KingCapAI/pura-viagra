import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {localEnv} from './local.mjs'
import worker from './worker/index.js'

const env=localEnv(),pending=[],ctx={waitUntil:p=>pending.push(p)}
const request=async(id,path,body,status=200,opts={})=>{
 const binary=Buffer.isBuffer(body)
 const headers={'oai-authenticated-user-id':id,'x-trip':'1','content-type':binary?'application/octet-stream':'application/json',...opts.headers}
 const r=await worker.fetch(new Request('https://example.org'+path,{method:opts.method||(body?'POST':'GET'),headers,body:binary?body:body&&JSON.stringify(body)}),env,ctx)
 if(r.status!==status)throw Error(path+' expected '+status+', got '+r.status+' '+(await r.text()).slice(0,150))
 if(r.headers.get('content-type')?.startsWith('application/json'))return r.json()
 return r
}
const a='sender',b='reader',size=3*1024*1024
const api=(id,payload,status)=>request(id,'/api',payload,status)
const photo=readFileSync('scripts/fixtures/photo1.jpg')
// Synthetic MP4 boxes for byte-accurate range and retry tests.
const video=Buffer.from('000000186674797069736f6d0000020069736f6d69736f32','hex')
const box=Buffer.alloc(size+203);box.writeUInt32BE(box.length);box.write('free',4)
const long=Buffer.concat([video,box])
const files=[photo,video,readFileSync('scripts/fixtures/photo4.jpg'),long]
const spec=files.map((data,i)=>({mime:i%2?'video/mp4':'image/jpeg',size:data.length}))
const start=async()=> (await request(a,'/media/start',{files:spec})).batch
await request('stranger','/media/start',{files:spec},401)
await api(a,{type:'join',name:'Scout'})
await api(b,{type:'join',name:'River'})
for(const files of [[],Array(13).fill(spec[0]),[{mime:'video/mp4',size:61*1024*1024}],[{mime:'text/html',size:50}]])await request(a,'/media/start',{files},400)
for(const kind of ['storytime','photo','moment']){
 const batch=await start()
 const payload={type:'post',kind,batch,text:kind==='photo'?'':'Two pictures and two videos',target:(await api(b)).me}
 const url='/media/'+batch+'/'
 await request(b,url+'0/0',photo,400)
 await request(a,url+'1/0',video,400)
 await request(a,url+'0/0',Buffer.alloc(photo.length),400)
 await api(a,payload,400)
 for(let i=0;i<files.length;i++){
 for(let j=0;j*size<files[i].length;j++){
 const piece=files[i].subarray(j*size,(j+1)*size)
 await request(a,url+i+'/'+j,piece)
 await request(a,url+i+'/'+j,piece)
 }
 }
 await api(b,payload,400)
 await api(a,{...payload,kind:'beer'},400)
 const entry=(await api(a,payload)).posts[0]
 assert.equal(entry.kind,kind)
 assert.equal(entry.attachments.length,4)
 assert.equal((await api(a,payload)).posts.length,1)
 await api(a,{...payload,batch:undefined,attachments:entry.attachments},400)
 assert.equal((await api(b)).posts[0].attachments.length,4)
 for(const [i,item] of entry.attachments.entries()){
 const response=await request(b,'/media/'+item.id)
 assert.equal(response.headers.get('content-type'),spec[i].mime)
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),files[i])
 }
 const path='/media/'+entry.attachments[3].id
 for(const [range,from,to] of [['bytes=0-1',0,2],['bytes=-10',long.length-10,long.length],['bytes='+(size-7)+'-'+(size+5),size-7,size+6],['bytes='+size+'-',size,long.length]]){
 const r=await request(b,path,null,206,{headers:{range}})
 assert.equal(r.headers.get('content-range'),'bytes '+from+'-'+(to-1)+'/'+long.length)
 assert.deepEqual(Buffer.from(await r.arrayBuffer()),long.subarray(from,to))
 }
 await request(a,path,null,416,{headers:{range:'bytes=99999999-'}})
 const head=await request(b,path,null,200,{method:'HEAD'})
 assert.equal(Number(head.headers.get('content-length')),long.length)
 await api(b,{type:'removePost',id:entry.id},400)
 await api(a,{type:'removePost',id:entry.id})
 await Promise.all(pending)
 await request(a,path,null,404)
 assert.equal(env.BUCKET.get('crew/'+entry.attachments[3].id+'/1'),undefined)
}
console.log('Mixed media stories, uploads and moments passed. Verified permissions, ordered parts, retries, video ranges and removal.')
