import assert from 'node:assert/strict'
import {createHash,randomBytes} from 'node:crypto'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import vm from 'node:vm'
import {makeHost} from './host.mjs'

const key=()=>randomBytes(32).toString('base64url')
const dir=mkdtempSync(join(tmpdir(),'profile-'))
const origin='https://sample.example'
const crew=key(),secret=key(),init=key()
const importHash=createHash('sha256').update(init).digest('hex')
const open=()=>makeHost({dir,origin,secret,linkJoin:true,crew,importHash})
let host=open()
async function send(path,payload,extras={},status=200){
 const r=await host.request(new Request(origin+path,{method:payload?'POST':'GET',body:payload&&JSON.stringify(payload),
 headers:{origin,'x-trip':'1','content-type':'application/json',...extras}}))
 assert.equal(r.status,status,path)
 return r
}
const code=file=>readFileSync('src/'+file,'utf8')
const image=file=>readFileSync('src/'+file,'base64')
const trip=vm.runInNewContext(code('core.js')+';fresh()')
trip.events[0].title='Custom arrival'
const organizer=vm.runInNewContext(code('organizer.js')+';operatorData')
const profile={reserved:'Host',organizer,branding:{month:'2040-09',zone:'Local',country:'',destination:'Coast',party:'Team night',icon:'wave',book:'Games',activity:'Tours',deadline:'Sunday',signupURL:'https://example.org/',lockTime:1,lines:[['One more?',3]]},art:{cover:image('stickers.webp'),counter:image('stickers.webp')}}
for(const n of [180,192,512])profile.art[n]=image('app-'+n+'.png')
try{
 await send('/initialize',{trip,profile},{},401)
 await send('/initialize',{trip,profile},{'x-import-key':init})
 const door=await (await send('/')).text()
 assert(!door.includes('Team night')&&!door.includes('Custom arrival'))
 await send('/api',null,{},401)
 await send('/admit',{invite:key()},{},401)
 const admission=await send('/admit',{invite:crew})
 const cookie=admission.headers.get('set-cookie').split(';')[0]
 const guest={cookie,'x-trip-browser':randomBytes(32).toString('hex')}
 const shell=await (await send('/',null,guest)).text()
 assert(shell.includes('Team night')&&!shell.includes('DEMO-PRIVATE')&&!shell.includes(crew))
 const js=shell.split('<script>')[1].split('</script>')[0].split('start().catch')[0]
 const dom={}
 const ctx=vm.createContext({document:{getElementById:id=>dom[id]??={},addEventListener(){}},window:{},navigator:{userAgent:'iPhone'},console})
 vm.runInContext(js+';state={needsName:true};joinScreen()',ctx)
 assert.match(dom.app.innerHTML,/Sep 14–18, 2040/)
 assert.match(dom.app.innerHTML,/Add to Home Screen/)
 assert.equal(vm.runInContext('lines[0][0]',ctx),'One more?')
 assert.equal((await (await send('/manifest.webmanifest',null,guest)).json()).start_url,'/#crew='+crew)
 await send('/api',{type:'join',name:'Host'},guest,400)
 const member=await (await send('/api',{type:'join',name:'Guest'},guest)).json()
 assert.equal(member.organizer,undefined)
 assert.equal(member.events[0].title,'Custom arrival')
 host.close()
 host=open()
 const restored=await (await send('/api',null,guest)).json()
 assert.equal(restored.me,member.me)
 assert.equal(await (await send('/',null,guest)).text(),shell)
 await send('/initialize',{trip,profile},{'x-import-key':init},401)
 console.log('Private profile import, invitation, launch URL, date, artwork, member access and restart passed.')
}finally{host.close();rmSync(dir,{recursive:true,force:true})}
