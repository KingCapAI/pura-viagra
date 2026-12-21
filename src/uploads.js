
const validBatch=v=>typeof v==='string'&&/^[0-9a-f-]{36}$/.test(v)
const draftKey=id=>'upload:'+id
const partKey=(item,n)=>'crew/'+item.id+'/'+n
const countParts=item=>Math.ceil(item.size/chunkBytes)
const draftTTL=6*60*60*1000
async function readDraft(db,id,member){
 const row=await db.prepare('SELECT data FROM settings WHERE id=?').bind(draftKey(id)).first()
 const d=row&&JSON.parse(row.data)
 insist(d&&d.member===member&&d.started>Date.now()-draftTTL,'Upload expired. Select the files again.')
 return d
}
async function dropDraft(db,id){await db.prepare('DELETE FROM settings WHERE id=?').bind(draftKey(id)).run()}
async function deleteMedia(env,files){
 const keys=files.flatMap(f=>Array.from({length:countParts(f)},(_,i)=>partKey(f,i)))
 if(keys.length)await env.BUCKET.delete(keys)
}
async function sweepUploads(env){
 const db=env.DB
 const {results}=await db.prepare("SELECT id,data FROM settings WHERE id LIKE 'upload:%' AND json_extract(data,'$.started')<? LIMIT 4").bind(Date.now()-draftTTL-600000).all()
 if(!results.length)return
 const row=await db.prepare('SELECT revision,data FROM trip WHERE id=1').first()
 if(!row)return
 const posts=JSON.parse(row.data).posts
 for(const row of results){
 const batch=row.id.slice(7)
 if(!posts.some(p=>p.batch===batch))await deleteMedia(env,JSON.parse(row.data).files)
 await dropDraft(db,batch)
 }
}
function validStart(buf,mime){
 const bytes=new Uint8Array(buf),tag=String.fromCharCode(...bytes.subarray(4,8))
 if(mime==='image/jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255
 if(mime==='video/webm')return bytes[0]===26&&bytes[1]===69&&bytes[2]===223&&bytes[3]===163
 return ['ftyp','moov','wide','mdat','free'].includes(tag)&&!['heic','heix','avif','mif1'].includes(String.fromCharCode(...bytes.subarray(8,12)))
}
async function mediaRequest(req,path,uid,env,ctx){
 const db=env.DB
 const row=await db.prepare('SELECT revision,data FROM trip WHERE id=1').first()
 const trip=row&&JSON.parse(row.data),member=trip?.members.find(m=>m.named&&m.uid===uid)
 if(!member)return json({error:'Join the crew before adding media.'},401)
 const parts=path.split('/').slice(2)
 if(['GET','HEAD'].includes(req.method)){
 const item=parts.length===1&&trip.posts.flatMap(p=>p.attachments||[]).find(f=>f.id===parts[0])
 if(!item)return new Response(null,{status:404})
 return readMedia(req,env.BUCKET,item)
 }
 if(req.method!=='POST'||req.headers.get('x-trip')!=='1'||req.headers.get('sec-fetch-site')==='cross-site')return json({error:'Invalid upload request.'},403)
 const length=Number(req.headers.get('content-length')||0)
 if(path==='/media/start'){
 insist(length<8192&&req.headers.get('content-type')?.startsWith('application/json'),'Check the files you selected.')
 const {files}=await req.json()
 insist(Array.isArray(files)&&files.length&&files.length<=maxFiles,'Select up to 12 items.')
 const draft={member:member.id,started:Date.now(),index:0,part:0,files:files.map(({mime,size})=>{
 insist(['image/jpeg',...videoTypes].includes(mime)&&Number.isInteger(size)&&size>=16&&size<=maxFileBytes,'Choose a supported photo or video up to 60 MB.')
 return {id:crypto.randomUUID(),mime,size}
 })}
 insist(draft.files.reduce((n,f)=>n+f.size,0)<=maxPostBytes,'Keep the post under 180 MB.')
 const batch=crypto.randomUUID()
 await db.prepare('INSERT INTO settings(id,data) VALUES(?,?)').bind(draftKey(batch),JSON.stringify(draft)).run()
 ctx.waitUntil(sweepUploads(env))
 return json({batch})
 }
 const [batch,fileIndex,partIndex]=parts
 insist(parts.length===3&&validBatch(batch)&&/^\d{1,2}$/.test(fileIndex)&&/^\d{1,2}$/.test(partIndex))
 const d=await readDraft(db,batch,member.id),i=+fileIndex,n=+partIndex,f=d.files[i]
 insist(f&&n<countParts(f),'Unknown file.')
 if(i<d.index||i===d.index&&n<d.part)return json({ok:true})
 insist(i===d.index&&n===d.part,'Finish the previous upload first.')
 const size=Math.min(chunkBytes,f.size-n*chunkBytes)
 insist(!length||length===size,'Upload size changed.')
 const bytes=await req.arrayBuffer()
 insist(bytes.byteLength===size,'Incomplete upload. Retry the post.')
 if(!n)insist(validStart(bytes,f.mime),'Unsupported file. Choose a photo, MP4, MOV or WebM video.')
 const old=JSON.stringify(d)
 await env.BUCKET.put(partKey(f,n),bytes)
 if(++d.part===countParts(f)){d.part=0;d.index++}
 await db.prepare('UPDATE settings SET data=? WHERE id=? AND data=?').bind(JSON.stringify(d),draftKey(batch),old).run()
 return json({ok:true})
}
function readMedia(req,bucket,item){
 const size=item.size,range=req.headers.get('range')
 let start=0,end=size-1
 const headers={'Content-Type':item.mime,'Accept-Ranges':'bytes','Cache-Control':'private, max-age=600','X-Content-Type-Options':'nosniff'}
 if(range){
 const m=/^bytes=(\d*)-(\d*)$/.exec(range)
 if(m&&m[1]){start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]))}
 else if(m&&m[2])start=Math.max(0,size-Number(m[2]))
 else start=size
 if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
 headers['Content-Range']=`bytes ${start}-${end}/${size}`
 }
 headers['Content-Length']=String(end-start+1)
 let pos=start
 const body=req.method==='HEAD'?null:new ReadableStream({
 async pull(controller){
 const n=Math.floor(pos/chunkBytes),obj=await bucket.get(partKey(item,n))
 if(!obj)throw Error('Media part unavailable.')
 const data=obj.arrayBuffer?new Uint8Array(await obj.arrayBuffer()):new Uint8Array(obj.body)
 const chunk=data.subarray(pos%chunkBytes,Math.min(data.length,end+1-n*chunkBytes))
 if(!chunk.length)throw Error('Incomplete media.')
 pos+=chunk.length
 controller.enqueue(chunk)
 if(pos>end)controller.close()
 }
 })
 return new Response(body,{status:range?206:200,headers})
}
