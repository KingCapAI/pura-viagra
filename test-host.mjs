import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {makeHost} from './host.mjs'
const dir=mkdtempSync(join(tmpdir(),'ride-test-')),origin='https://trip.example',secret=randomBytes(32).toString('hex')
let service=makeHost({dir,origin,secret})
const send=async(path,cookie,body,status=200,headers={})=>{
 const r=await service.request(new Request(origin+path,{method:body?'POST':'GET',headers:{origin,cookie:cookie||'','x-trip':'1','content-type':'application/json',...headers},body:body?JSON.stringify(body):undefined}))
 if(r.status!==status)throw Error(path+' '+r.status+' vs '+status+' '+(await r.text()).slice(0,125))
 return r
}
const data=async(...a)=>(await send(...a)).json()
const login=async code=>{const value=(await send('/session',null,{code})).headers.get('set-cookie');assert.match(value,/HttpOnly; Secure; SameSite=Lax/);return value.split(';')[0]}
try{
 assert.match(await (await send('/')).text(),/Private crew access/)
 await send('/api',null,null,401,{'oai-authenticated-user-id':'organizer'})
 await send('/session',null,{code:'incorrect'},401)
 const host=await login(secret)
 assert((await data('/api',host)).needsName)
 assert((await data('/api',host,{type:'join',name:'Captain'})).members[0].host)
 const manifest=await data('/manifest.webmanifest',host)
 assert.equal(manifest.display,'standalone')
 for(const icon of manifest.icons){const png=await send(icon.src,host);assert.equal(png.headers.get('content-type'),'image/png');assert.equal(Buffer.from(await png.arrayBuffer()).readUInt32BE(16),parseInt(icon.sizes))}
 const invite=await data('/access',host,{type:'invite',name:'Scout'})
 const guest=await login(invite.code)
 assert((await data('/api',guest)).needsName)
 await send('/api',guest,{type:'beer',delta:1},400)
 const g=await data('/api',guest,{type:'join',name:'Scout'})
 await data('/api',guest,{type:'post',kind:'beer',photo:'data:image/jpeg;base64,'+readFileSync('scripts/fixtures/photo0.jpg').toString('base64')})
 assert.equal(g.members[1].name,'Scout')
 assert(!g.members[1].host)
 await send('/access',guest,null,403)
 await send('/api',guest,{type:'notice',text:'test'},400,{'oai-authenticated-user-id':'organizer'})
 await send('/api',host,{type:'notice',text:'test'},403,{origin:'https://different.example'})
 await send('/api',host,{type:'guide',stay:'House',driver:'Driver',memo:'Gate'})
 const plan={type:'event',id:'e2',day:16,time:'11:30',title:'Boat',place:'Pickup',alert:true}
 const v=await data('/api',host,plan)
 assert.match(v.notices[0].text,/Boat/)
 await send('/api',guest,{type:'ack',id:v.notices[0].id})
 const y=await data('/api',guest,{type:'rsvp',id:'e2',value:'in'})
 assert.equal(y.events.find(e=>e.id==='e2').replies[g.me],'in')
 assert.equal(y.notices[0].seenBy,undefined)
 const seen=await data('/api',host)
 assert(seen.notices[0].seenBy.includes(g.me))
 const later=await data('/api',host,{...plan,time:'12:00'})
 assert.equal(later.events.find(e=>e.id==='e2').replies,undefined)
 const pic=(await data('/api',guest,{type:'post',kind:'photo',photo:'data:image/jpeg;base64,/9j/2Q=='})).posts[0].photo
 await send('/photo/'+pic,null,null,401)
 service.close();service=makeHost({dir,origin,secret})
 const resumed=await data('/api',guest)
 assert.equal(resumed.guide.memo,'Gate')
 assert.equal(resumed.members[1].id,g.me)
 assert.equal(resumed.members[1].beers,1)
 assert.equal((await data('/api?me='+g.me+'&rev='+resumed.rev,guest)).unchanged,true)
 assert.equal((await (await send('/photo/'+pic,host)).arrayBuffer()).byteLength,4)
 const reissue=await data('/access',host,{type:'replace',id:invite.id})
 await send('/api',guest,null,401)
 await send('/session',null,{code:invite.code},401)
 const guest2=await login(reissue.code)
 assert.equal((await data('/api',guest2)).me,g.me)
 await send('/access',host,{type:'disable',id:invite.id})
 await send('/api',guest2,null,401)
 await send('/session',null,{code:reissue.code},401)
 await send('/logout',host,{})
 await send('/api',host,null,401)
 console.log('Private entry, device sessions, role checks, RSVPs, acknowledgments, image access, persistence across restarts, guest reissue/revocation and sign-out passed.')
}finally{service.close();rmSync(dir,{recursive:true,force:true})}
