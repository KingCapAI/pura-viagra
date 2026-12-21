import assert from 'node:assert/strict'
import {localEnv} from './local.mjs'
import worker from './worker/index.js'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const env=localEnv(), pending=[]
async function send(user,data,path='/api',ok=200){
 const r=await worker.fetch(new Request('https://example.org'+path,{method:data?'POST':'GET',headers:{...(user?{'oai-authenticated-user-id':user,'oai-authenticated-user-email':user==='aaa'?'Owner@example.org':user+'@example.org'}:{}),'content-type':'application/json','x-trip':'1'},body:data&&JSON.stringify(data)}),env,{waitUntil:p=>pending.push(p)})
 assert.equal(r.status,ok,ok===r.status?'':await r.text())
 if(r.headers.get('Content-Type')?.includes('json'))return await r.json()
 return r
}
{
 const isolated=localEnv()
 const signup=async(name,email)=>{
 const headers={'oai-authenticated-user-id':name,'x-trip':'1','content-type':'application/json'}
 if(email)headers['oai-authenticated-user-email']=email
 const res=await worker.fetch(new Request('https://example.org/api',{method:'POST',headers,body:JSON.stringify({type:'join',name})}),isolated,{waitUntil(){}})
 assert.equal(res.status,200)
 return res.json()
 }
 assert.equal((await signup('Guest','guest@example.org')).organizer,undefined)
 assert.equal((await signup('FirstNameOnly')).organizer,undefined)
 const owner=await signup('Organizer','owner@example.org')
 assert.equal(owner.organizer.flights.length,1)
 assert.equal(owner.members.filter(m=>m.host).length,1)
}
assert.equal((await send(null,null,'/api')).needsName,true)
const join=name=>({type:'join',name})
{
 const env=localEnv()
 const guest=async(key,path='/api',body,extra={})=>{
 const headers={'X-Trip':'1','Content-Type':'application/json',...(key?{'X-Trip-Browser':key}:{}),...extra}
 return worker.fetch(new Request('https://example.org'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}})
 }
 const a='1'.repeat(64),b='2'.repeat(64)
 const shell=await guest(null,'/')
 assert.equal(shell.status,200)
 assert.equal(shell.headers.get('location'),null)
 assert.doesNotMatch(await shell.text(),/SAMPLE-LEG|DEMO-PRIVATE/)
 for(const path of ['/sw.js','/manifest.webmanifest','/app-180.png','/app-192.png','/app-512.png'])assert.equal((await guest(null,path)).status,200)
 const appManifest=await (await guest(null,'/manifest.webmanifest')).json()
assert.equal(appManifest.name,'Pura Viagra')
assert.equal(appManifest.short_name,'Pura Viagra')
assert.equal(appManifest.id,'/')
const buildInfo=await (await guest(null,'/release')).json()
assert.match(buildInfo.release,/^[a-f0-9]{16}$/)
assert.ok((await (await guest(null,'/')).text()).includes(buildInfo.release))
assert.equal((await guest(null,'/api',join('Guest'))).status,401)
 assert.equal((await guest(a,'/key')).status,401)
 assert.equal((await guest(a,'/api',join('Captain'))).status,400)
 const first=await (await guest(a,'/api',{...join('Scout'),host:true},{'oai-authenticated-user-email':'owner@example.org'})).json()
 assert.equal(first.organizer,undefined)
 assert.equal(first.members[0].host,false)
 assert.equal(first.signedIn,false)
 assert.equal((await (await guest(a)).json()).me,first.me)
 assert.equal((await (await guest(b)).json()).needsName,true)
 assert.equal((await guest(b,'/api',join(' scout  '))).status,400)
 const other=await (await guest(b,'/api',join('River'))).json()
 assert.notEqual(other.me,first.me)
 assert.equal((await guest(a,'/api',{type:'notice',text:'Not the host'})).status,400)
 const posting=await (await guest(a,'/api',{type:'post',kind:'beer',photo:'data:image/jpeg;base64,'+readFileSync('scripts/fixtures/photo0.jpg').toString('base64')})).json()
 const roll=await (await guest(b)).json()
 assert.equal(roll.members[0].beers,1)
 assert.equal(roll.posts[0].by,first.me)
 assert.equal((await guest(b,'/api',{type:'removePost',id:posting.posts[0].id})).status,400)
 const cookie={cookie:'__Host-tripdemo='+b}
 assert.equal((await (await guest(null,'/api',null,cookie)).json()).me,other.me)
 assert.equal((await guest(null,'/photo/'+posting.posts[0].photo,null,cookie)).status,200)
 assert.equal((await guest(null,'/photo/'+posting.posts[0].photo)).status,401)
 console.log('Public shell and two guest browsers, cookie continuity, shared photos, unique names and organizer-only actions passed')
}
assert.equal((await send('aaa')).needsName,true)
await send('aaa',{type:'beer',delta:1},'/api',400)
await send('aaa',join('  '),'/api',400)
const a=await send('aaa',join('Captain')),b=await send('bbb',join('Scout')),c=await send('ccc',join('River'))
await send('ddd',join(' sCoUt '),'/api',400)
assert.equal((await send('aaa')).me,a.me)
assert.equal((await send('ccc')).members.length,3)
assert(!a.polls)
assert.equal(a.members[0].host,true)
assert.equal(c.members.length,3)
assert(!JSON.stringify(c).includes('"uid"'))
assert.equal(c.events.length,10)
await send('bbb',{type:'notice',text:'No'},'/api',400)
await send('bbb',{type:'removeEvent',id:'e0'},'/api',400)
await send('aaa',{type:'notice',text:'Bus leaves in 10'})
assert.equal((await send('bbb')).notices[0].text,'Bus leaves in 10')
await send('aaa',{type:'event',id:'e0',time:'13:30',place:'Arrivals',day:14,title:'Pickup'})
assert.equal((await send('bbb')).events.find(e=>e.id==='e0').time,'13:30')
const secret=(await send('bbb',{type:'post',kind:'storytime',text:'A moment'})).posts[0]
const post=(await send('aaa')).posts[0]
assert.equal(post.by,b.me);assert(!post.mine);assert.equal(secret.mine,true)
await send('ccc',{type:'removePost',id:post.id},'/api',400)
await send('bbb',{type:'removePost',id:post.id})
const photoPost={type:'post',kind:'photo',photo:'data:image/jpeg;base64,/9j/2Q=='}
const p=(await send('bbb',photoPost)).posts[0]
await send('bbb',{...photoPost,kind:'proof',quest:1},'/api',400)
assert.equal((await send('aaa',null,'/photo/'+p.photo)).status,200)
const vote={type:'vote',id:p.id,value:1}
await send('bbb',vote,'/api',400)
await send('aaa',vote);await send('aaa',vote)
const score=async()=> (await send('bbb')).members.find(m=>m.id===b.me).score
assert.equal(await score(),0)
await send('ccc',vote);assert.equal(await score(),0)
await send('ccc',{...vote,value:-1});assert.equal(await score(),0)
await send('aaa',{type:'removePost',id:p.id});await send('aaa',null,'/photo/'+p.photo,404)
const m=(await send('aaa',{type:'post',kind:'moment',target:b.me,text:'Test'})).posts[0]
await send('ccc',{...vote,id:m.id,value:-1});assert.equal(await score(),-1)
await send('bbb',{...vote,id:m.id},'/api',400)
const beer=i=>({type:'post',kind:'beer',photo:'data:image/jpeg;base64,'+readFileSync('scripts/fixtures/photo'+i+'.jpg').toString('base64')})
await send('aaa',{type:'beer',delta:1},'/api',400)
await send('aaa',{type:'post',kind:'beer'},'/api',400)
await send('aaa',{...photoPost,kind:'beer'},'/api',400)
await Promise.all([0,1,2,3].map(i=>send('aaa',beer(i))))
await send('aaa',beer(0),'/api',400)
await send('bbb',beer(0),'/api',400)
assert.equal((await send('aaa')).members[0].beers,4)
assert.equal((await send('aaa')).members[0].score,0)
await send('bbb',{type:'beer',delta:1,target:a.me},'/api',400)
const empty=(await send('bbb',beer(4))).posts[0]
assert.equal(empty.kind,'beer')
assert.equal(empty.by,b.me)
assert.equal(empty.mediaKey,undefined)
await send('ccc',{type:'removePost',id:empty.id},'/api',400)
const fromOther=(await send('aaa'))
assert.equal(fromOther.members.find(m=>m.id===b.me).beers,1)
const renamed=await send('bbb',{type:'name',name:'Scout Jr'})
assert.equal(renamed.me,b.me)
assert.equal(renamed.members[1].beers,1)
await send('bbb',{type:'removePost',id:empty.id})
await send('bbb',{type:'removePost',id:empty.id},'/api',400)
await send('aaa',null,'/photo/'+empty.photo,404)
assert.equal((await send('aaa')).members[1].beers,0)
assert.equal((await send('aaa')).members[0].beers,4)
await send('aaa',{type:'award',index:0,target:c.me},'/api',400)
const key=await send('aaa',null,'/key')
assert.equal(key.key.length,87)
assert.equal(key.key,(await send('aaa',null,'/key')).key)
await send('bbb',{endpoint:'https://example.org/test',on:true},'/devices',400)
const deliveries=[]
const orig=global.fetch
global.fetch=async(endpoint,opts)=>{deliveries.push({endpoint,opts});return new Response(null,{status:201})}
await send('bbb',{endpoint:'https://fcm.googleapis.com/test',on:true},'/devices')
await send('aaa',{type:'notice',text:'Test alert'})
await Promise.all(pending)
assert.equal(deliveries.length,1)
assert.match(deliveries[0].opts.headers.Authorization,/^vapid t=/)
global.fetch=orig
console.log('Shared data, permissions, stories, photo lifecycle, scores, concurrent personal counts, named profiles and simulated push passed')
const demo=readFileSync('outputs/Pura-Viagra.html','utf8')
const script=demo.split('<script>')[1].split('</script>')[0]
const els={}
const getElementById=id=>els[id]??={innerHTML:'',classList:{add(){},remove(){}},showModal(){this.open=true},close(){this.open=false}}
const context=vm.createContext({document:{getElementById,addEventListener(){}},window:{scrollTo(){}},crypto,structuredClone,console,setTimeout:()=>0,clearTimeout(){}})
await vm.runInContext(script,context)
assert.match(els.app.innerHTML,/Join the crew/)
assert.equal(els.mobile.innerHTML,'')
await assert.rejects(vm.runInContext("joinTrip('  ')",context))
await vm.runInContext("joinTrip('Captain')",context)
await vm.runInContext("joinTrip('Scout')",context)
await vm.runInContext("joinTrip('CAPTAIN')",context)
assert.equal(vm.runInContext('state.members.length',context),2)
assert.equal(vm.runInContext('state.me',context),'m0')
assert.match(els.app.innerHTML,/Beach volleyball/)
for(const action of ['tab:Schedule','event:new','day:17','all','tab:Sportsbook','tab:Feed','post:storytime','post:photo','post:moment','filter:Stories','tab:Rankings','rank:Beers','beer','post:beer','profile','tab:Home','notices','announce','open:e2']){
 await vm.runInContext('act('+JSON.stringify(action)+')',context)
 assert.doesNotMatch(els.app.innerHTML,/undefined|NaN/)
}
console.log('Demo startup and navigation passed in a DOM test double')
for(const type of ['round','guess','removeRound','quest','agent'])await send('aaa',{type},'/api',400)
for(const removed of ['rounds','extra','agents'])assert.equal(removed in a,false)
const planData={trip:'scout-2035',events:a.events,guide:{stay:'Lodge'},extra:[['Test','Description',15]]}
await send('ccc',{type:'importPlan',plan:planData},'/api',400)
const imported=await send('aaa',{type:'importPlan',plan:planData})
assert.equal(imported.events.length,10);assert.equal(imported.guide.stay,'Lodge');assert.equal(imported.extra,undefined)
assert.equal(imported.members[0].beers,4)
for(const action of ['tab:Schedule','guide','editGuide','open:e1','rsvp:e2:in','notices','ack:welcome','profile','backup','crew','tab:Feed','filter:Photos','desk','flights']){
 await vm.runInContext('act('+JSON.stringify(action)+')',context)
}
console.log('Organizer-only import and new mobile controls passed')
const crew=readFileSync('outputs/Crew-Guide.html','utf8')
assert.match(crew,/South Court/)
assert.match(crew,/11:59 PM Pacific/)
assert.doesNotMatch(crew,/operatorData|SAMPLE-LEG|DEMO-PRIVATE/)
assert.equal(a.organizer.flights.length,1)
assert.equal(b.organizer,undefined)
assert.equal(b.events.find(e=>e.id==='e2').end,'18:00')
await send('bbb',{type:'task',index:1,done:true},'/api',400)
await send('bbb',{type:'menu',menu:0,headcount:18},'/api',400)
await send('bbb',{type:'rsvp',id:imported.events.find(e=>e.kind==='trail').id,value:'in'},'/api',400)
const priced=await send('aaa',{type:'menu',menu:0,headcount:18})
assert.equal(priced.organizer.headcount*priced.organizer.menus[priced.organizer.menu][1],1080)
assert.doesNotMatch(await (await send('bbb',null,'/')).text(),/SAMPLE-LEG|DEMO-PRIVATE/)
assert.equal((await send('bbb')).organizer,undefined)
await vm.runInContext("act('open:e3')",context)
assert.match(els.sheet.innerHTML,/example\.org\/activities/)
assert.doesNotMatch(els.sheet.innerHTML,/Count me in/)
getElementById('menu').value='2';getElementById('headcount').value='18'
await vm.runInContext("act('chef')",context)
console.log('Sunset Bay data, crew guide isolation, chef estimates and external-only excursion signups passed.')
assert.match(els.pricing.innerHTML,/1,440/)

// A file viewer can render the markup while declining to execute the script.
const fileView=demo.split('<script>')[0].split('<body>')[1]
assert.doesNotMatch(fileView,/Loading the crew|__INITIAL__|undefined/)
for(const day of [14,15,16,17,18])assert.match(fileView,new RegExp('June '+day))
assert.match(fileView,/Beach volleyball/)
assert.match(fileView,/Official activity list/)
assert.doesNotMatch(demo,/scavenger hunt|assassins|Removed game|tab:Hunt|Submit challenge proof|Review proof|game:Agents|fp-quest/i)
assert.match(fileView,/Crew Sportsbook/)
assert.match(fileView,/href="#trip-book"/)
assert.doesNotMatch(fileView,/aria-label="Beer /)
assert.match(fileView,/yourself with the empty beer/)
assert.doesNotMatch(demo,/Everyone pictured|intimate photos|type:'beer',delta/)
for(const failure of ['open','blocked','read','ok']){
 const dom={}
 const getElementById=id=>dom[id]??={innerHTML:'',classList:{add(){},remove(){}}}
 const indexedDB={open(){
  const r={result:{close(){},transaction(){
   const tx={objectStore(){return {put(){return {result:1}},get(){return {result:undefined}}}}}
   if(failure==='ok')queueMicrotask(()=>tx.oncomplete())
   return tx
  }}}
  if(failure==='blocked')queueMicrotask(()=>r.onblocked())
  if(failure!=='open'&&failure!=='blocked')queueMicrotask(()=>r.onsuccess())
  return r
 }}
 const harness=vm.createContext({document:{getElementById,addEventListener(){}},window:{scrollTo(){}},crypto,structuredClone,console,indexedDB,setTimeout:(fn,ms)=>setTimeout(fn,ms===1500?15:ms),clearTimeout})
 await vm.runInContext(script,harness)
 assert.match(dom.app.innerHTML,/Join the crew/)
 await vm.runInContext("joinTrip('Captain')",harness)
 assert.match(dom.app.innerHTML,/Beach volleyball/)
 assert.equal(dom.app.innerHTML.includes('Temporary session'),failure!=='ok')
 assert.match(dom.mobile.innerHTML,/Rankings/)
}
console.log('No-script itinerary, unavailable storage, blocked open, stalled read, storage success and interactive startup passed.')

for(const index of ['outputs/Pura-Committee.html','outputs/committee/index.html']){
 const appPage=readFileSync(index,'utf8')
 const visible=appPage.replace(/<style>[\s\S]*?<\/style>/g,'')
 assert.doesNotMatch(visible,/SAMPLE-LEG|DEMO-PRIVATE|trip-host|Everyone pictured|intimate photos/)
 assert.match(visible,/id="trip-beers"/)
 const dom={},getElementById=id=>dom[id]??={innerHTML:'',classList:{add(){},remove(){}},showModal(){this.open=true},close(){this.open=false}}
 const ctx=vm.createContext({document:{getElementById,addEventListener(){}},navigator:{},window:{scrollTo(){}},crypto,structuredClone,console,setTimeout:()=>0,clearTimeout(){}})
 const runJs=script=>vm.runInContext(script,ctx)
 await runJs(appPage.split('<script>')[1].split('</script>')[0])
 await runJs("joinTrip('Tester')")
 await runJs("act('tab:Schedule')")
 assert.doesNotMatch(dom.app.innerHTML,/Organizer desk/)
 for(const mode of ['photo','storytime','moment','beer']){
 await runJs("act('post:"+mode+"')")
 if(mode==='beer'||mode==='photo')assert.match(dom.sheet.innerHTML,/type="file"[^>]*required/)
 if(mode==='beer')assert.doesNotMatch(dom.sheet.innerHTML,/multiple/)
 else assert.match(dom.sheet.innerHTML,/type="file"[^>]*video\/mp4[^>]*multiple/)
 assert.doesNotMatch(dom.sheet.innerHTML,/type="checkbox"/)
 }
 await assert.rejects(runJs("update({type:'post',kind:'beer'})"))
 ctx.imageData=beer(0).photo
 await runJs("update({type:'post',kind:'beer',photo:imageData})")
 await runJs("act('beer')")
 assert.match(dom.app.innerHTML,/Empty beer roll/)
 assert.equal(runJs("me().beers"),1)
 await assert.rejects(runJs("update({type:'post',kind:'beer',photo:imageData})"))
 await runJs("act('delete:'+state.posts[0].id)")
 assert.match(dom.sheet.innerHTML,/subtract one beer/)
 await runJs("act('confirm:removePost:'+state.posts[0].id)")
 assert.equal(runJs("me().beers"),0)
}
console.log('Committee app privacy, name gate, both upload forms, required beer photo, duplicate rejection, roll and removal passed')
const realClock=Date.now
const offer=(question,amount='20.25',side='yes')=>({type:'book',op:'offer',amount,side,question,deadline:'2035-06-15T13:00'})
const action=(op,id,params={})=>({type:'book',op,id,...params})
const take=(id,cents=2025,side='no')=>action('take',id,{cents,side})
const report=(id,value)=>action('report',id,{value})
const invalid=(who,a)=>send(who,a,'/api',400)
try{
 Date.now=()=>Date.parse('2035-06-01T18:00:00Z')
 const totalOffer={...offer('Trip total?','20.25','over'),line:5}
 await invalid('aaa',{...totalOffer,line:5.5})
 const totalId=(await send('aaa',totalOffer)).book.rows[0].id
 await invalid('bbb',take(totalId))
 await send('bbb',take(totalId,2025,'under'))
 await send('aaa',report(totalId,'push'))
 const pushed=await send('bbb',report(totalId,'push'))
 assert.equal(pushed.book.rows[0].status,'Push')
 assert.deepEqual(pushed.book.transfers,[])
 await invalid('aaa',{type:'prize',cents:10001})
 for(const amount of [0,'-4','1.009','0.00','abc','1e2'])await invalid('bbb',offer('Test',amount))
 await invalid('bbb',{...offer('Test'),deadline:'2035-02-01T12:00'})
 const opened=await send('bbb',offer('Matching shirts?'))
 const id=opened.book.rows[0].id
 assert.equal(opened.book.players.find(p=>p.id===b.me).offered,2025)
 assert.equal(opened.book.transfers.length,0)
 await invalid('bbb',offer('Matching shirts?'))
 await invalid('bbb',take(id))
 await invalid('aaa',take(id,2000))
 await invalid('aaa',take(id,2025,'yes'))
 await invalid('aaa',action('cancel',id))
 await invalid('bbb',report(id,'yes'))
 const pair=await send('ccc',take(id))
 assert.equal(pair.book.pending,1)
 assert.equal(pair.book.players.find(p=>p.id===b.me).risk,2025)
 await invalid('aaa',action('close',null,{version:pair.book.version}))
 await invalid('bbb',action('cancel',id))
 await invalid('aaa',take(id))
 await invalid('aaa',report(id,'yes'))
 await send('bbb',report(id,'yes'))
 const dispute=await send('ccc',report(id,'no'))
 assert.equal(dispute.book.rows[0].status,'Disputed')
 assert.equal(dispute.book.transfers.length,0)
 const rule=action('rule',id,{value:'yes',first:'yes',second:'no'})
 await invalid('bbb',rule)
 const resolved=await send('aaa',rule)
 assert.deepEqual(resolved.book.transfers,[{from:c.me,to:b.me,cents:2025}])
 await invalid('bbb',report(id,'no'))
 const second=(await send('aaa',offer('Second?','8.10','no'))).book.rows[0].id
 await send('bbb',take(second,810,'yes'))
 await send('aaa',report(second,'yes'))
 await send('bbb',report(second,'no'))
 await invalid('aaa',{...rule,id:second})
 const combined=await send('aaa',report(second,'no'))
 assert.deepEqual(combined.book.transfers,[{from:c.me,to:b.me,cents:1215},{from:c.me,to:a.me,cents:810}])
 const third=(await send('aaa',offer('Third?'))).book.rows[0].id
 const race=await Promise.all(['bbb','ccc'].map(user=>worker.fetch(new Request('https://example.org/api',{method:'POST',headers:{'oai-authenticated-user-id':user,'content-type':'application/json','x-trip':'1'},body:JSON.stringify(take(third))}),env,{waitUntil(){}})))
 assert.deepEqual(race.map(r=>r.status).sort(),[200,400])
 await send('aaa',report(third,'void'))
 const v=await send(race[0].status===200?'bbb':'ccc',report(third,'void'))
 assert.equal(v.book.rows[0].status,'Void')
 assert.deepEqual(v.book.transfers,combined.book.transfers)
 const withdraw=(await send('bbb',offer('Withdraw?'))).book.rows[0].id
 await send('bbb',action('cancel',withdraw))
 await invalid('aaa',take(withdraw))
 const expires=await send('aaa',offer('Expired?'))
 Date.now=()=>Date.parse('2035-06-15T19:00:00Z')
 const expired=await send('aaa',null,'/api?me='+a.me+'&rev='+expires.rev)
 assert.equal(expired.book.rows[0].status,'Expired')
 await invalid('bbb',take(expired.book.rows[0].id))
 const last=await send('aaa',{...offer('Unmatched at close?'),deadline:'2035-06-17T15:00'})
 const close=action('close',null,{version:last.book.version})
 await invalid('ccc',close)
 await invalid('aaa',{...close,version:close.version-1})
 const end=await send('aaa',close)
 assert.equal(end.book.rows[0].status,'Canceled')
 assert.deepEqual(end.book.transfers,combined.book.transfers)
 const receipt=action('received',null,{index:0,cents:1215,from:c.me})
 await invalid('ccc',receipt)
 await invalid('aaa',receipt)
 const received=await send('bbb',receipt)
 assert.ok(received.book.transfers[0].received)
 await invalid('bbb',receipt)
 await invalid('ccc',{...offer('Late?'),deadline:'2035-06-17T16:00'})
}finally{Date.now=realClock}
console.log('Even stakes, simultaneous acceptance, disputes, voids, deadlines, withdrawals, trip netting, finality and payment confirmations passed')
const tryUI=code=>vm.runInContext(code,context)
await tryUI("Date.now=()=>Date.parse('2035-06-01T00:00:00Z')")
const clickBook=async a=>{await tryUI('act('+JSON.stringify(a)+')');assert.doesNotMatch(els.app.innerHTML,/undefined|NaN|scavenger|assassins|bullshit/i)}
for(const act of ['tab:Home','tab:Sportsbook','book:new:0','close','book:new'])await clickBook(act)
assert.match(els.sheet.innerHTML,/name="deadline"/)
assert.match(els.sheet.innerHTML,/name="amount"/)
assert.match(els.mobile.innerHTML,/tab:Sportsbook/)
await tryUI('update('+JSON.stringify(offer('Scout wears <shades>?'))+')')
assert.match(els.app.innerHTML,/&lt;shades&gt;/)
const betId=tryUI('state.book.rows[0].id')
const switchTo=async id=>await tryUI("member='"+id+"';accept(project(raw,member));sheet.close()")
await switchTo('m1')
await clickBook('book:take:'+betId)
assert.match(els.sheet.innerHTML,/Confirm \$20.25 bet/)
await clickBook('commit:take:'+betId)
await clickBook('book:tab:Mine')
await clickBook('book:report:'+betId)
await clickBook('commit:report:'+betId+':yes')
await switchTo('m0')
await clickBook('commit:report:'+betId+':yes')
await clickBook('book:tab:Settle')
assert.match(els.app.innerHTML,/Scout → Captain/)
await clickBook('book:close')
await clickBook('commit:close:'+tryUI('state.book.version'))
await clickBook('book:received:0')
await clickBook('commit:received:0')
assert.match(els.app.innerHTML,/Received/)
for(const a of ['book:tab:All','book:details:'+betId,'tab:Feed','compose','tab:Rankings','rules'])await clickBook(a)
assert.doesNotMatch(demo,/host-funded prize|pick standings|one point per correct/i)
assert.equal(tryUI("(()=>{const s=structuredClone(raw);s.posts=[{kind:'proof',quest:2,by:'m0',target:'m0',photo:'pic',votes:{a:1,b:1}}];const v=project(s,'m0');return v.posts[0].kind==='photo'&&v.posts[0].photo==='pic'&&!v.posts[0].target&&v.members[0].score===0})()"),true)
console.log('Demo ticket, matching, scoring, final payment flow and legacy photo retention passed')

const simulate=tryUI("s=>ledger(s,Date.now())")
const testMembers=Array.from({length:18},(_,i)=>({id:'u'+i}))
const expected=Array(18).fill(0),wagers=[]
for(let i=0;i<350;i++){
 const x=i%18,y=(x+1+i%17)%18,cents=(i*121)%9500+1
 const result=i%7===0?'void':i%3?'yes':'no'
 wagers.push({maker:'u'+x,taker:'u'+y,cents,side:'yes',result})
 if(result!=='void'){
 const delta=result==='yes'?cents:-cents
 expected[x]+=delta;expected[y]-=delta
 }
}
const sim=simulate({members:testMembers,wagers})
assert.equal(sim.players.reduce((n,p)=>n+p.net,0),0)
assert.deepEqual(Array.from(sim.players,p=>p.net),expected)
for(const t of sim.transfers){
 assert(t.cents>0&&Number.isSafeInteger(t.cents))
 expected[Number(t.from.slice(1))]+=t.cents
 expected[Number(t.to.slice(1))]-=t.cents
}
assert(expected.every(n=>n===0))
console.log('18 simulated players, 350 bets. All balances reconciled with '+sim.transfers.length+' transfers.')

/* Contrast checks for the opaque surfaces used in the built app. */
const appCSS=demo.split('<style>')[1].split('</style>')[0]
const colors=Object.fromEntries([...appCSS.matchAll(/--([\w-]+):#([a-f0-9]{6})\b/gi)].map(m=>[m[1],m[2]]))
function luminance(hex){
 const rgb=(colors[hex]||hex).match(/../g).map(s=>parseInt(s,16)/255).map(f=>f<=.04045?f/12.92:((f+.055)/1.055)**2.4)
 return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]
}
const contrast=(fg,bg)=>{
 const a=luminance(fg),b=luminance(bg)
 return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
}
assert.match(appCSS,/\.feed-heading\{background:var\(--night\);color:#fff;/)
assert.match(appCSS,/\.stat-open,\.total-open\{background:var\(--open\);color:var\(--ink\)/)
assert.match(appCSS,/\.stat-matched,\.total-matched\{background:var\(--matched\);color:var\(--ink\)/)
assert.match(appCSS,/\.stat b\{[^}]*color:var\(--ink\)/)
assert.match(appCSS,/\.stat span\{[^}]*color:var\(--ink\)/)
assert.match(appCSS,/color-scheme:only light/)
const contrasts=[
 ['Feed heading','ffffff','night'],['Open','ink','open'],['Matched','ink','matched'],['Net','ink','paper'],
 ['Selected tab','ink','gold'],['Book metadata','e2f7ef','night'],['Subhead','muted','paper'],
 ['Page text','ink','bg'],['Time','muted','bg'],['Announcement date','624006','fff1c9'],
 ['Sign-up details','31504a','d5efe6'],['Field hints','495e5a','ffffff'],['Links','08584f','bg'],
 ['Disabled controls','435451','e3e8e4'],['Negative balance','ab3a27','paper'],['Sign in','082f30','fffdf4'],
 ['Mobile tabs','ecf6f0','ink'],['Date','ink','ffe399'],['Updates','ink','ffdd87'],['Activity dates','muted','f6f6f0']
]
for(const [label,fg,bg] of contrasts){
 const ratio=contrast(fg,bg)
 assert.ok(ratio>=4.5,label+' contrast '+ratio)
}
console.log(contrasts.length+' text/background samples passed. '+contrasts.slice(0,4).map(([label,fg,bg])=>label+' '+contrast(fg,bg).toFixed(2)+':1').join(', '))
await tryUI("act('tab:Feed')")
assert.match(els.app.innerHTML,/feed-heading.*Crew feed/)
await tryUI("act('tab:Sportsbook')")
assert.match(els.app.innerHTML,/stat-open.*Open offers.*stat-matched.*Matched risk/)
await tryUI("act('book:tab:Board')")
assert.match(els.app.innerHTML,/total-open.*open.*total-matched.*matched/)
assert.match(demo,/url\(data:image\/png;base64,/)
assert.doesNotMatch(demo,/url\(app-180.png\)/)

// Simulate a hosted page without contacting users or a real push service.
const hostedHTML=await (await send('aaa',null,'/')).text()
const hostedScript=hostedHTML.split('<script>')[1].split('</script>')[0].split('start().catch')[0]
const mobileDOM={}
const mobileDocument={getElementById:id=>mobileDOM[id]??={innerHTML:'',classList:{add(){},remove(){}},showModal(){this.open=true},close(){this.open=false}},addEventListener(){}}
const mobileNav={userAgent:'iPhone',platform:'iPhone',standalone:false,serviceWorker:{}}
const notifications={permission:'default',async requestPermission(){return 'granted'}}
let subscriptionData=null
const calls=[]
const handlers={},stored=new Map()
let standaloneDisplay=false,reloaded=0
const phone=vm.createContext({window:{Notification:notifications,matchMedia:()=>({matches:standaloneDisplay}),addEventListener:(name,fn)=>handlers[name]=fn},localStorage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)},location:{reload(){reloaded++}},AbortController,fetch:async()=>({ok:true,json:async()=>({release:'aaaaabbbbbccccc1'})}),document:mobileDocument,Notification:notifications,navigator:mobileNav,crypto,clearTimeout,setTimeout:()=>0,console,
 fakeReg:{pushManager:{async getSubscription(){return subscriptionData},async subscribe(){return subscriptionData={endpoint:'https://web.push.apple.com/demo'}}}},
 fakeApi:async(path,payload)=>{calls.push({path,payload});return {key:'example'}}})
vm.runInContext(hostedScript+'\nregistration=fakeReg;api=fakeApi;state={events:[],posts:[]};',phone)
const phoneAction=async code=>await vm.runInContext(code,phone)
await phoneAction("accept({needsName:true,signedIn:false})")
assert.match(mobileDOM.app.innerHTML,/Add to Home Screen/)
assert.match(mobileDOM.app.innerHTML,/PURA VIAGRA/)
assert.match(mobileDOM.app.innerHTML,/In Safari/)
assert.doesNotMatch(mobileDOM.app.innerHTML,/crew-name|join-form/)
await phoneAction("joinTrip('Guest')")
assert.equal(calls.length,0)
await phoneAction("act('setup:chrome')")
assert.match(mobileDOM['install-panel'].innerHTML,/In Chrome, tap the square/)
mobileNav.userAgent='iPhone CriOS/118'
await phoneAction("chosenGuide='';joinScreen()")
assert.match(mobileDOM.app.innerHTML,/In Chrome, tap the square/)
mobileNav.standalone=true
await phoneAction('joinScreen()')
assert.match(mobileDOM.app.innerHTML,/Organizer sign-in/)
assert.match(mobileDOM.app.innerHTML,/Anyone with the link/)
assert.equal((mobileDOM.app.innerHTML.match(/<input /g)||[]).length,1)
assert.match(mobileDOM.app.innerHTML,/id="crew-name"/)
const savedKey=await phoneAction('tripBrowser()')
assert.equal(savedKey.length,64)
mobileDocument.cookie=''
assert.equal(await phoneAction('browserKey=null;tripBrowser()'),savedKey)
stored.clear()
mobileDocument.cookie=''
await assert.rejects(phoneAction("joinTrip('Guest')"),/save your profile/)
assert.equal(calls.length,0)
stored.set('crew-demo-browser',savedKey)
assert.doesNotMatch(mobileDOM.app.innerHTML,/Add to Home Screen/)
mobileNav.standalone=false
mobileNav.userAgent='Android'
await phoneAction('joinScreen()')
assert.match(mobileDOM.app.innerHTML,/In Chrome/)
assert.doesNotMatch(mobileDOM.app.innerHTML,/crew-name/)
let prompted=false
handlers.beforeinstallprompt({preventDefault(){},async prompt(){prompted=true},userChoice:Promise.resolve({outcome:'accepted'})})
assert.match(mobileDOM['install-panel'].innerHTML,/Install Pura Viagra/)
await phoneAction("act('setup:prompt')")
assert.ok(prompted)
assert.match(mobileDOM['install-panel'].innerHTML,/One last step/)
standaloneDisplay=true
await phoneAction('joinScreen()')
assert.match(mobileDOM.app.innerHTML,/crew-name/)
mobileDOM['crew-name']={value:'Draft'}
await phoneAction('resumeTrip()')
assert.equal(reloaded,0)
mobileDOM['crew-name'].value=''
await phoneAction('uploading=true;applyRelease()')
assert.equal(reloaded,0)
await phoneAction('uploading=false;sheet.open=true;applyRelease()')
assert.equal(reloaded,0)
await phoneAction('sheet.open=false;applyRelease()')
assert.equal(reloaded,1)
standaloneDisplay=false
mobileNav.userAgent='Macintosh'
await phoneAction('installDone=false;joinScreen()')
assert.match(mobileDOM.app.innerHTML,/crew-name/)
mobileNav.userAgent='iPhone'
await phoneAction('state={events:[],posts:[]};notify()')
assert.match(mobileDOM.sheet.innerHTML,/Add to Home Screen/)
assert.doesNotMatch(mobileDOM.sheet.innerHTML,/data-act="subscribe"/)
mobileNav.standalone=true
notifications.permission='denied'
await phoneAction('notify()')
assert.match(mobileDOM.sheet.innerHTML,/alerts are blocked/)
notifications.permission='default'
await phoneAction('notify()')
assert.match(mobileDOM.sheet.innerHTML,/Enable alerts/)
await phoneAction('subscription(true)')
assert.match(mobileDOM.sheet.innerHTML,/Test alert/)
await phoneAction("act('testPush')")
assert.equal(calls.at(-1).payload.test,true)
mobileNav.standalone=false
mobileNav.userAgent='Android'
subscriptionData=null
await phoneAction('notify()')
assert.match(mobileDOM.sheet.innerHTML,/Enable alerts/)
console.log('iPhone Home Screen guidance, blocked permission, subscription, test control and Android browser paths passed with mocks.')
