const chunkBytes=3*1024*1024, maxFiles=12, maxFileBytes=60*1024*1024, maxPostBytes=180*1024*1024
const videoTypes=['video/mp4','video/quicktime','video/webm']
const days=['Thursday','Friday','Saturday','Sunday','Monday']

const theme={month:'2035-06',destination:'Sunset Bay',zone:'UTC−6',country:'',party:'Crew trip',icon:'sunset icon',book:'Crew',deadline:'Sun, Jun 3 at 11:59 PM PT',activity:'Trail walk or kayak race'}
const monthName=(format='short')=>new Date(theme.month+'-14T12:00:00Z').toLocaleString('en-US',{month:format,timeZone:'UTC'})
function setTheme(t){
 Object.assign(theme,t)
 signupURL=t.signupURL
 lockTime=t.lockTime
 lastMatch=Date.parse(t.month+'-18T23:59:00-06:00')
 lines.splice(0,lines.length,...t.lines)
}
let signupURL='https://example.org/activities'
let lockTime=Date.parse('2035-06-04T00:00:00-07:00')
const plan=[
 [14,'','Plane','Arrival day','Sunset Bay','Share your arrival plans with the group.','','Travel day','info'],
 [15,'','House','Meet the crew','Clubhouse','Drop bags at the front desk.','','Time TBD','info'],
 [15,'16:00','Waves','Beach volleyball','South Court','Bring water and a hat.','18:00','Court pending','group'],
 [16,'09:00','Mountain','Trail walk','Trailhead','Bring walking shoes.','12:00','Sign up','trail'],
 [16,'','Sunset','Photo walk','Boardwalk','Catch the afternoon light.','','All day','free'],
 [17,'10:00','Ship','Kayak race','Boat shed','Meet at the dock for a safety briefing.','12:30','Sign up','paddle'],
 [17,'','Camera','Town tour','Old Square','Explore at your own pace.','','All day','free'],
 [17,'19:00','Utensils','Group dinner','Clubhouse','Share any dietary restrictions.','21:00','Menu pending','dinner'],
 [18,'09:00','Car','Carpool','Main entrance','Meet the drivers before leaving.','','Time TBD','ride'],
 [18,'','House','Departures','Clubhouse','Check for forgotten items.','','Travel day','info']
]
function fresh(){
 return {guide:{stay:'Sample clubhouse',driver:'Add pickup information here.',memo:'Sample itinerary for a five-day trip.'},checks:[],members:[],events:plan.map(([day,time,icon,title,place,note,end,label,kind],i)=>({id:'e'+i,day,time,icon,title,place,note,end,label,kind,draft:!['Travel day','All day'].includes(label)})),posts:[],notices:[{id:'welcome',text:'Welcome to the sample trip. Check here for updates.',when:0}]}
}
function playerNameInput(rawName){
 insist(typeof rawName==='string','Enter your name.')
 const name=rawName.normalize('NFC').replace(/[\u200b-\u200f\ufeff]/g,'').trim().replace(/\s+/g,' ')
 insist(name.length&&name.length<=22,'Use a name or nickname up to 22 characters.')
 return name
}
function setMemberName(s,m,value){
 const name=playerNameInput(value)
 insist(!s.members.some(p=>p.id!==m.id&&p.name.toLowerCase()===name.toLowerCase()),'That name is taken. Try a nickname.')
 m.name=name;m.named=true
}
function insist(ok,message='That didn’t work. Try again.'){if(!ok)throw Error(message)}
function clean(v,n,optional=false){const t=String(v??'').trim();insist((optional||t.length)&&t.length<=n,'Enter '+(optional?'up to ':'1 to ')+n+' characters.');return t}
function upgradeTrip(s){
 for(const p of s.posts){
  if(p.kind!=='proof')continue
  p.kind='photo'
  delete p.target
  delete p.quest
 }
}
function result(p){return Object.values(p.votes).reduce((a,b)=>a+b,0)}
function points(s,p){
 return p.kind==='moment'?result(p):0
}
function project(s,me){
 upgradeTrip(s)
 const roster=s.members.map(({id,name,beers,host})=>({id,name,beers,host,score:s.posts.filter(p=>p.target===id).reduce((n,p)=>n+points(s,p),0)}))

 const isHost=roster.find(m=>m.id===me)?.host
 const notices=s.notices.map(({ack=[],...n})=>({...n,read:ack.includes(me),seenBy:isHost?ack:undefined}))
 return {me,lastBeer:s.posts.find(p=>p.by===me&&p.kind==='beer')?.when,book:ledger(s,Date.now()),organizer:isHost?{...operatorData,checks:s.checks||[],headcount:s.headcount||18,menu:s.menu??2}:undefined,guide:s.guide||{},events:s.events,notices,members:roster,posts:s.posts.map(p=>({...p,mediaKey:undefined,by:p.kind==='story'?null:p.by,mine:p.by===me,votes:undefined,vote:p.votes[me]||0,total:result(p)}))}
}
function change(s,me,a){
 upgradeTrip(s)
 const self=s.members.find(x=>x.id===me), admin=()=>insist(self.host,'Organizer access required.')
 insist(self,'Join the crew first.')
 const id=crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),when=Date.now(),person=uid=>s.members.some(m=>m.id===uid)
 const p=s.posts.find(p=>p.id===a.id)
 if(a.type==='book')return bookAction(s,me,a,admin,id,when)
 switch(a.type){
 case 'name':setMemberName(s,self,a.name);break
 case 'task':{
 admin();insist(Number.isInteger(a.index)&&operatorData.tasks[a.index]);s.checks??=[];s.checks=s.checks.filter(i=>i!==a.index);if(a.done===true)s.checks.push(a.index);break}
 case 'menu':{
 admin();insist(Number.isInteger(a.headcount)&&a.headcount>0&&a.headcount<=50&&Number.isInteger(a.menu)&&operatorData.menus[a.menu]);s.menu=a.menu;s.headcount=a.headcount;break}
 case 'importPlan':{
 admin()
 const data=a.plan
 insist(data?.trip==='scout-2035'&&Array.isArray(data.events)&&data.events.length>0&&data.events.length<=100,'Choose a sample trip plan.')
 const stage=fresh();stage.members=s.members;stage.events=[]
 change(stage,me,{type:'guide',stay:data.guide?.stay,driver:data.guide?.driver,memo:data.guide?.memo})
 for(const e of data.events){
 change(stage,me,{type:'event',day:e.day,time:e.time,title:e.title,place:e.place,note:e.note,kind:e.kind,end:e.end,label:e.label,draft:e.draft})
 const row=stage.events.at(-1)
 row.draft=e.draft===true
 if(plan.some(p=>p[2]===e.icon))row.icon=e.icon
 }
 s.events=stage.events;s.guide=stage.guide;break}
 case 'ack':{
 const n=s.notices.find(x=>x.id===a.id);insist(n,'Update removed.');n.ack??=[];if(!n.ack.includes(me))n.ack.push(me);break}
 case 'guide':admin();s.guide={stay:clean(a.stay,150,true),driver:clean(a.driver,100,true),memo:clean(a.memo,600,true)};break
 case 'rsvp':{
 const e=s.events.find(x=>x.id===a.id);insist(e&&!['info','free','paddle','trail'].includes(e.kind)&&['in','out','clear'].includes(a.value),'Plan no longer available.')
 e.replies??={};if(a.value==='clear')delete e.replies[me];else e.replies[me]=a.value;break}
 case 'notice':admin();s.notices.unshift({id,when,text:clean(a.text,360)});break
 case 'removeNotice':admin();s.notices=s.notices.filter(x=>x.id!==a.id);break
 case 'event':{
 admin();const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)
 insist(Number.isInteger(a.day)&&a.day>=14&&a.day<=18&&(validTime(a.time)||a.time===''&&(a.draft||['free','info'].includes(a.kind))),'Confirm a start time or keep this plan tentative.')
 insist(!a.end||(validTime(a.end)&&a.time&&a.end>a.time),'End time must follow the start time.')
 const old=s.events.find(x=>x.id===a.id);insist(!a.id||old,'This plan was removed.')
 const e={id:old?.id||id,day:a.day,time:a.time,icon:old?.icon||'CalendarDays',title:clean(a.title,60),place:clean(a.place,100),note:clean(a.note,450,true),end:a.end||'',label:clean(a.label,35,true),kind:old?.kind||(['info','free','paddle','trail','group','dinner','ride'].includes(a.kind)?a.kind:'group'),draft:a.draft===true}
 if(old&&old.day===e.day&&old.time===e.time)e.replies=old.replies||{}
 s.events=s.events.filter(x=>x!==old);s.events.push(e)
 if(a.alert===true)s.notices.unshift({id:'n'+id,when,text:'Plan update · '+e.title+' on '+monthName()+' '+e.day+(e.time?' at '+e.time:'')+' ('+theme.zone+')'+(e.draft?' · tentative':'')+'. Meet at '+e.place+'.',event:e.id})
 break}
 case 'removeEvent':{
 admin();const old=s.events.find(x=>x.id===a.id);insist(old,'Plan already removed.')
 s.events=s.events.filter(x=>x.id!==a.id);if(!old.draft)s.notices.unshift({id,when,text:'Canceled · '+old.title+' on '+monthName()+' '+old.day+(old.time?' at '+old.time:'')+' ('+theme.zone+').'});break}
 case 'post':{
 const {kind}=a;insist(['photo','beer','storytime','moment'].includes(kind))
 const photo=kind==='photo'||kind==='beer',items=a.attachments||[]
 insist(Array.isArray(items)&&items.length<=maxFiles)
 if(items.length)insist(kind!=='beer'&&!a.photo,'Use one empty beer photo.')
 if(photo&&!items.length)insist(typeof a.photo==='string'&&a.photo.length,'Choose a photo or video.')
 let entry={id,kind,when,by:me,text:clean(a.text,800,photo||kind==='storytime'&&items.length>0),votes:{}}
 if(items.length){entry.attachments=items;if(a.batch)entry.batch=a.batch}
 if(kind==='moment'){insist(person(a.target),'Pick someone in the crew.');entry.target=a.target}
 if(photo&&a.photo)entry.photo=a.photo
 if(kind==='beer'){
 insist(!s.posts.some(p=>p.kind==='beer'&&(p.photo===a.photo||a.mediaKey&&p.mediaKey===a.mediaKey)),'That photo is already in the tally. Choose a new one.')
 if(a.mediaKey)entry.mediaKey=a.mediaKey
 self.beers++
 }
 s.posts.unshift(entry);break}
 case 'vote':insist(p&&[-1,0,1].includes(a.value));insist(p.by!==me&&p.target!==me,'Leave this one to the rest of the crew.');if(a.value)p.votes[me]=a.value;else delete p.votes[me];break
 case 'removePost':insist(p&&(p.by===me||self.host),'Only the poster or organizer can remove this.');if(p.kind==='beer'){const owner=s.members.find(m=>m.id===p.by);owner.beers=Math.max(0,owner.beers-1)}
 s.posts=s.posts.filter(x=>p!==x);break

 default:throw Error('Unrecognized action.')
 }
}


const lines=[
 ['How many times will the ball land in the water?',5],
 ['How many rematches will the crew request?',2],
 ['How many people will wear the same shirt?',3],
 ['How many team photos will we retake?',4],
 ['How many people will sing karaoke?',3],
 ['How many times will we lose the scorecard?',4]
]
const opposite=side=>({yes:'no',no:'yes',over:'under',under:'over'})[side]
const possibleResults=b=>b.line==null?['yes','no','void']:['over','under','push','void']
// Stake values are always integer US cents. No deposit or payment is processed.
let lastMatch=Date.parse('2035-06-18T23:59:00-06:00')
function parseStake(value){
 const match=/^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(String(value??'').trim())
 insist(match,'Use a positive USD amount with up to two decimal places.')
 const cents=Number(match[1])*100+Number((match[2]||'').padEnd(2,'0'))
 insist(cents>0,'Stake must be at least $0.01.')
 return cents
}
function betStatus(b,now){
 if(b.result)return b.result==='void'?'Void':b.result==='push'?'Push':'Settled'
 if(b.taker)return b.reports.length===2?'Disputed':'Matched'
 if(b.canceled)return 'Canceled'
 return now>=b.until?'Expired':'Open'
}
function ledger(s,now){
 const bets=s.wagers||[]
 const totals=new Map(s.members.map(m=>[m.id,{id:m.id,net:0,risk:0,offered:0,wins:0,losses:0}]))
 let pending=0
 const rows=bets.map(b=>{
 const status=betStatus(b,now)
 const maker=totals.get(b.maker),taker=totals.get(b.taker)
 let winner
 if(status==='Open')maker.offered+=b.cents
 if(taker&&!b.result){maker.risk+=b.cents;taker.risk+=b.cents;pending++}
 if(status==='Settled'){
 const [won,lost]=b.side===b.result?[maker,taker]:[taker,maker]
 winner=won.id;won.net+=b.cents;lost.net-=b.cents;won.wins++;lost.losses++
 }
 return {...b,status,winner}
 })
 const players=[...totals.values()]
 const transfers=[]
 // Use stable member IDs and order. Nickname edits never change the payment plan.
 const amounts=sign=>players.filter(p=>p.net*sign>0).map(p=>({id:p.id,left:Math.abs(p.net)})).sort((a,b)=>b.left-a.left)
 const debtors=amounts(-1),creditors=amounts(1)
 let i=0,j=0
 while(i<debtors.length&&j<creditors.length){
 const d=debtors[i],c=creditors[j],cents=Math.min(d.left,c.left)
 transfers.push({from:d.id,to:c.id,cents})
 d.left-=cents;c.left-=cents
 if(!d.left)i++
 if(!c.left)j++
 }
 insist(i===debtors.length&&j===creditors.length,'Balance mismatch.')
 return {rows,players,pending,transfers:s.closeout?.transfers||transfers,closed:s.closeout?.when,version:s.wagerVersion||0}
}
function bookAction(s,me,a,admin,id,now){
 if(a.op==='received'){
 const t=s.closeout?.transfers?.[a.index]
 insist(Number.isInteger(a.index)&&t&&t.to===me&&!t.received&&t.cents===a.cents&&t.from===a.from,'Only the recipient can confirm an outstanding payment.')
 t.received=now
 return
 }
 insist(!s.closeout,'Trip ledger is final.')
 const bets=s.wagers??=[]
 if(a.op==='close'){
 admin()
 const l=ledger(s,now)
 insist(!l.pending&&l.rows.some(r=>r.taker),'Resolve every matched bet first.')
 insist(l.version===a.version,'The book changed. Review the balances again.')
 for(const b of bets)if(betStatus(b,now)==='Open')b.canceled=now
 s.closeout={when:now,transfers:l.transfers}
 return
 }
 if(a.op==='offer'){
 const question=clean(a.question,220)
 const cents=parseStake(a.amount)
 insist(['yes','no','over','under'].includes(a.side),'Choose your side.')
 const isTotal=['over','under'].includes(a.side)
 const line=isTotal?Number(a.line):undefined
 if(isTotal)insist(/^[1-9]\d{0,4}$/.test(String(a.line))&&Number.isInteger(line),'Enter a whole number from 1 to 99,999.')
 else insist(a.line==null||a.line==='','Select Over or Under to set a line.')
 insist(typeof a.deadline==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(a.deadline),'Choose a cutoff in '+theme.zone+'.')
 const until=Date.parse(a.deadline+':00-06:00')
 insist(Number.isFinite(until)&&until>now&&until<=lastMatch&&new Date(until-21600000).toISOString().slice(0,16)===a.deadline,'Choose a future time through '+monthName()+' 18 in '+theme.zone+'.')
 insist(!bets.some(b=>b.maker===me&&b.question===question&&b.line===line&&b.cents===cents&&b.side===a.side&&betStatus(b,now)==='Open'),'You already have this offer on the board.')
 bets.unshift({id,maker:me,question,line,side:a.side,cents,until,created:now,reports:[]})
 }else{
 const b=bets.find(b=>b.id===a.id)
 insist(b,'Bet not found.')
 if(a.op==='cancel'||a.op==='take'){
 insist(betStatus(b,now)==='Open','This offer is no longer open.')
 if(a.op==='cancel'){
 insist(b.maker===me,'Only the maker can withdraw an offer.');b.canceled=now
 }else{
 insist(b.maker!==me,'You cannot match your own bet.')
 insist(a.cents===b.cents&&a.side===opposite(b.side),'Match the exact amount on the opposite side.')
 b.taker=me;b.matched=now
 }
 }else{
 insist(b.taker&&!b.result,'Only an unresolved match can be scored.')
 insist(possibleResults(b).includes(a.value),'Choose an outcome.')
 const participant=me===b.maker||me===b.taker
 if(a.op==='rule'){
 admin()
 insist(!participant&&b.reports.length===2,'Only a neutral organizer can settle a dispute.')
 insist(b.reports[0].value===a.first&&b.reports[1].value===a.second,'Reports changed. Review again.')
 b.result=a.value;b.ruledBy=me
 }else{
 insist(a.op==='report'&&participant,'Only the two bettors can report results.')
 b.reports=b.reports.filter(r=>r.by!==me)
 b.reports.push({by:me,value:a.value,when:now})
 if(b.reports.length===2&&b.reports[0].value===b.reports[1].value)b.result=a.value
 }
 if(b.result)b.settled=now
 }
 }
 s.wagerVersion=(s.wagerVersion||0)+1
}
