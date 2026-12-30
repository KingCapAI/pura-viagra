const $=id=>document.getElementById(id), app=$('app'), sheet=$('sheet')
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(k,w=19)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">${ICONS[k]||ICONS.Users}</svg>`
const storeGet=k=>{try{return localStorage.getItem((COMMITTEE?'committee27-':'crew-demo-')+k)}catch{}}
function save(k,v){try{localStorage.setItem((COMMITTEE?'committee27-':'crew-demo-')+k,v)}catch{}}
const date=()=>new Date(Date.now()-21600000),tripday=()=>date().toISOString().slice(0,10)
let tab='Home',day=tripday().startsWith(theme.month+'-')?Math.min(18,Math.max(14,date().getUTCDate())):15
let temporary=false,state,raw,db,filter='All',rankTab='Standings',member=storeGet('player')||'m0',busy=false,offline=false,timer,seen=storeGet('seen'),fileData='',lastNotice='',registration
const user=id=>state.members.find(x=>x.id===id), me=()=>user(state.me)
const tabs=['Home','Schedule','Feed','Sportsbook','Rankings']
const btn=(act,inside,cls='',label='',disabled=false)=>`<button type="button" class="${cls}" data-act="${esc(act)}" ${label?`aria-label="${esc(label)}"`:''} ${disabled?'disabled':''}>${inside}</button>`
const avatar=id=>`<span class="avatar c${state.members.findIndex(x=>x.id===id)%6}">${esc(user(id)?.name[0]?.toUpperCase()||'?')}</span>`
const sticker=i=>`<span aria-hidden="true" class="art i${i}"></span>`
const names=(current,omit=false)=>state.members.filter(m=>!omit||m.id!==state.me).map(m=>`<option value="${m.id}" ${current===m.id?'selected':''}>${esc(m.name)}</option>`).join('')
const time=t=>(+t.slice(0,2)%12||12)+t.slice(2)+(+t.slice(0,2)<12?' AM':' PM')
const relative=t=>!t?'Trip kickoff':new Date(t).toLocaleString('en-US',{timeZone:'Etc/GMT+6',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
function toast(t){clearTimeout(timer);$('toast').textContent=t;$('toast').classList.add('show');timer=setTimeout(()=>$('toast').classList.remove('show'),3600)}
function modal(title,body){sheet.innerHTML=`<div class="row"><h2>${esc(title)}</h2>${btn('close',icon('X',23),'round','Close')}</div>${body}`;if(!sheet.open)sheet.showModal();sheet.scrollTop=0}
function count(){
 const n=(Date.parse(theme.month+'-14T06:00:00Z')-Date.now())/86400000
 return n>0?Math.ceil(n)+(n<=1?' day':' days')+' to go':n>-5?'Day '+(1+Math.floor(-n))+' of 5':'Trip recap'
}
function nav(){
 const links=tabs.map((t,i)=>btn('tab:'+t,icon(['House','CalendarDays','Radio','Dices','Trophy'][i])+t,tab===t?'active':'')).join('')
 $('bar').innerHTML=btn('tab:Home',`<span class="logo" aria-hidden="true"></span>PURA VIAGRA`,'brand')+`<nav>${links}</nav><div class="tools">${btn('notices',icon('Bell',23)+(state.notices.length&&seen!==state.notices[0].id?'<b></b>':''),'bell','Announcements')}${btn('profile',avatar(state.me)+(DEMO?'<small>'+'Local'+'</small>':'')+icon('ChevronDown',16),'profile','My profile and trip settings')}</div>`
 $('mobile').innerHTML=links
}
function hero(){
 return `<section class="hero"><div class="mast"><div class="count">${icon('Clock',16)} ${count()}</div>
 <h1><svg viewBox="0 0 600 112" aria-label="Pura Viagra" role="img"><text x="3" y="94" textLength="587" lengthAdjust="spacingAndGlyphs">PURA VIAGRA</text></svg></h1>
 <div class="where"><i class="flag"></i>${esc(theme.destination)} <span></span> ${monthName()} 14–18, ${theme.month.slice(0,4)}</div></div></section>`
}
function quick(){
 return `<section class="quick">${[['beer','Beer counter','Log a beer'],['post:photo','Photos & videos','Add to the roll'],['post:storytime','Story Time','Write a moment'],['tab:Sportsbook','Sportsbook',state.book?(state.book.closed?'Final balances':state.book.rows.filter(r=>r.status==='Open').length+' open bets'):'View bets']].map(([a,k,v],i)=>btn(a,`${i===2?'<span class="story-icon">'+icon('NotebookPen',32)+'</span>':sticker(i)}<span><strong>${k}</strong><small>${i===0?me().beers+' logged · '+totalBeer()+' total':v}</small></span>${icon(i<3?'Plus':'ChevronRight',18)}`,'quickbtn q'+i)).join('')}</section>`
}
function schedule(full=false){
 const events=state.events.filter(e=>e.day===day).sort((a,b)=>(a.time||(a.kind==='dinner'?'23:59':'00:00')).localeCompare(b.time||(b.kind==='dinner'?'23:59':'00:00')))
 return `<section class="panel agenda"><div class="row"><h2>${icon('CalendarDays',24)}${full?'Schedule':'Trip schedule'}</h2>${full?(me().host?btn('event:new',icon('Plus',17)+' Add plan','sub'):''):btn('tab:Schedule','Full schedule '+icon('ChevronRight',16),'link')}</div>
 <div class="trip-tools">${btn('guide',icon('MapPin',16)+' Trip essentials','link')}${!COMMITTEE&&me().host?btn('desk',icon('ClipboardList',16)+' Organizer desk','link'):btn('notices',icon('Bell',16)+' Updates','link')}</div>
 <div class="dates">${days.map((d,i)=>btn('day:'+(14+i),`<small>${d.slice(0,3)}</small><b>${14+i}</b>`,day===14+i?'on':'',d+', '+monthName()+' '+(14+i))).join('')}</div>
 <div class="row hint"><span>${days[day-14]}, ${monthName('long')} ${day}</span><small>${esc(theme.zone)}</small></div>
 ${events.map((e,i)=>btn('open:'+e.id,`<time>${e.time?time(e.time):esc(e.label||'TBD')}</time><span class="spot c${i%6}">${icon(e.icon,21)}</span><span class="desc"><strong>${esc(e.title)}</strong><small>${icon('MapPin',14)} ${esc(e.place)}${e.replies?.[state.me]==='in'?' · Going':''}${e.time||e.draft?' · '+esc(statusOf(e)):''}</small></span>${icon('ChevronRight',18)}`,'activity')).join('')||'<p class="empty">No plans yet. Pool day?</p>'}
 ${full?`<div class="row tail">${btn('ics',icon('Download')+' Save calendar','sub')}${btn('all',icon('ClipboardList')+' All five days','sub')}</div>`:''}</section>`
}
function notices(){
 const n=state.notices[0]
 return `<section class="panel announce"><div class="row"><h2>${icon('Megaphone',24)}Announcements</h2>${btn('notices','View all '+icon('ChevronRight',16),'link')}</div>
 ${n?btn('notices',`<span class="meta">${icon('Pin',14)} Latest update</span><span>${esc(n.text)}</span>`,'note'):'<p>No updates yet.</p>'}
 ${me().host?btn('announce',icon('Plus',16)+' New announcement','link'):''}</section>`
}
function standings(short=false){
 const list=[...state.members].sort((a,b)=>b.score-a.score)
 return `<section class="panel board"><div class="row"><h2>${icon('Trophy',24)}Power rankings</h2>${short?btn('tab:Rankings','View all '+icon('ChevronRight',16),'link'):btn('rules',icon('CircleHelp')+' Scoring','link')}</div>
 ${list.slice(0,short?4:list.length).map(m=>`<div class="rank"><b>${list.findIndex(x=>x.score===m.score)+1}</b>${avatar(m.id)}<strong>${esc(m.name)}${m.id===state.me?' <small>you</small>':''}</strong><span>${m.score} pts</span></div>`).join('')}
 ${!short?btn('post:moment',icon('Plus')+' Nominate a moment','primary wide'):''}</section>`
}

function rankings(){
 return `<div class="switch rank-tabs">${['Standings','Beers'].map(t=>btn('rank:'+t,icon(t==='Beers'?'Beer':'Trophy')+(t==='Beers'?' Beer counter':' Power rankings'),t===rankTab?'on':'')).join('')}</div>`+(rankTab==='Beers'?beerBoard():standings())
}
const totalBeer=()=>state.members.reduce((n,x)=>n+x.beers,0)
function beerBoard(){
 const self=me(),crew=[...state.members].sort((a,b)=>b.beers-a.beers||a.name.localeCompare(b.name))
 const photos=state.posts.filter(p=>p.kind==='beer'),last=photos.find(p=>p.mine)
 const high=Math.max(1,...crew.map(p=>p.beers))
 const total=totalBeer()
 return `<section class="taproom"><div class="beer-self">
 <div class="your-count"><div class="beer-owner">${avatar(self.id)}<span>${esc(self.name)}</span></div>
 <div class="beer-number" aria-live="polite"><b>${self.beers}</b> ${self.beers===1?'beer':'beers'}</div>
 <div class="last-pour">${state.lastBeer?'Last logged · '+relative(state.lastBeer)+' CR':'Your trip total'}</div></div>
 </div>
 <div class="pour-buttons">${btn('post:beer',icon('Camera',24)+' Log a beer','pour','Log a beer for '+self.name,offline)}${btn(last?'delete:'+last.id:'close',icon('Minus',20)+' Undo','unpour','Remove my last beer',offline||!last)}</div></section>
 <section class="panel beer-chart"><div class="row"><h2>${icon('Beer',24)}Crew tally</h2><strong class="crew-total">${total} ${total===1?'beer':'beers'}</strong></div>
 <ol aria-label="Beers logged by each person">${crew.map(p=>`<li${p.id===self.id?' class="my-tally"':''}>${avatar(p.id)}<div class="bar-info"><div class="row"><strong>${esc(p.name)}${p.id===self.id?' <span>you</span>':''}</strong><b>${p.beers}</b></div><div class="beer-track" aria-hidden="true"><div class="beer-fill" style="width:${(100*p.beers/high).toFixed(3)}%"></div></div></div></li>`).join('')}</ol>
 ${DEMO?`<div class="row crew-actions">${btn('crew',icon('Plus')+' Add players','sub')}${btn('profile','Switch player','link')}</div>`:''}</section>
 ${photos.length?`<section class="panel"><h2>${icon('Camera',22)}Empty beer roll</h2><div class="gallery beer-gallery">${photos.map(p=>btn('photo:'+p.id,`<img loading="lazy" alt="Empty beer photo" src="${esc(DEMO?p.photo:'/photo/'+p.photo)}"><strong>${esc(user(p.by).name)}</strong><small>${relative(p.when)}</small>`,'proof')).join('')}</div></section>`:''}`
}
function ownerLink(){
 return !DEMO&&!state?.standalone&&!state?.signedIn?'<a class="owner-login" href="/enter">Organizer sign-in</a>':''
}
function joinScreen(){
 $('bar').innerHTML='';$('mobile').innerHTML=''
 app.className='wrap welcome'
 if(mustInstall()){
 app.className+=' installing'
 app.innerHTML=hero()+'<div id="install-panel">'+installPanel()+'</div>'
 return
 }
 app.innerHTML=hero()+`<section class="panel welcome-card"><span class="logo" aria-hidden="true"></span><h2>Join the crew</h2>${!DEMO&&installedMode()?'<p class="remember-me">Enter your name once. Open Pura Viagra from this icon to come back to your profile.</p>':''}<form id="join-form"><label for="crew-name">Your name or nickname</label>
 <input id="crew-name" name="name" type="text" placeholder="Enter your name" required maxlength="22" autocomplete="nickname" autocapitalize="words" enterkeyhint="go">
 <p class="join-hint">${DEMO||state?.standalone?'This is the name the crew will see.':'Anyone with the link can join and see crew photos, posts and bets.'}</p>
 <div id="join-error" role="alert"></div><button class="primary wide">Join the trip ${icon('ChevronRight')}</button></form>
 ${!DEMO&&!installedMode()?btn('install',icon('Download')+' Phone setup instructions','sub wide install-cta'):''}
 ${DEMO?`<small>${temporary?'Temporary session · Changes disappear when you close this file.':'Local copy · Saved in this browser only.'}</small>`:ownerLink()}</section>`
}
async function joinTrip(input){
 if(mustInstall())return joinScreen()
 const name=playerNameInput(input)
 if(DEMO){
 const next=structuredClone(raw)
 let player=next.members.find(p=>p.name.toLowerCase()===name.toLowerCase())
 if(!player){
 player={id:'m'+next.members.length,name,host:next.members.length===0,beers:0}
 next.members.push(player)
 }
 player.named=true
 next.current=player.id
 await saveDemo(next)
 member=player.id;save('player',member);accept(project(raw,member))
 }else{
 if(!state?.signedIn&&!state?.standalone){
 const key=tripBrowser()
 let stored=storeGet('browser')===key
 try{stored=stored||document.cookie.split(/;\s*/).includes('__Host-tripdemo='+key)}catch{}
 insist(stored,'This device can’t save your profile. Allow site storage and reopen Pura Viagra before joining.')
 }
 await update({type:'join',name})
 if(location.hash==='#schedule')goto('Schedule')
 if(location.hash==='#alerts')alerts()
 }
}
app.onsubmit=e=>{
 if(e.target.id!=='join-form')return
 e.preventDefault()
 run(async()=>{
 try{await joinTrip(new FormData(e.target).get('name'))}
 catch(err){if($('join-error'))$('join-error').textContent=err.message;else throw err}
 })
}
function showLocal(){
 if(!raw.members.some(p=>p.id===member&&p.named))return accept({needsName:true})
 accept(project(raw,member))
}
function render(){
 if(state?.needsName)return joinScreen()
 nav()
 app.className='wrap '+(tab==='Home'?'':'inner')
 app.innerHTML=(temporary?'<div class="fp-note"><b>Temporary session</b> · Device storage is unavailable. Your changes will be lost when you close this file.</div>':'')+(offline?'<p class="warn">Offline · Last saved schedule. Reconnect to make changes.</p>':'')+({
 Home:()=>hero()+(Date.now()<lockTime?signupPanel():'')+nextUp()+quick()+`<div class="grid">${schedule()}<aside>${notices()}${standings(true)}</aside></div>`,
 Schedule:()=>signupPanel()+schedule(true),Feed:feed,Sportsbook:sportsbook,Rankings:rankings
 })[tab]()+`<footer>${COMMITTEE?'Committee preview · This device only. ':DEMO?'Organizer copy · Single device. ':''}${btn('profile',esc(me().name)+' · Trip settings','link')}</footer>`
}
function card(p){
 const mine=p.mine||p.target===state.me
 return `<article class="panel post"><div class="row"><div class="flex">${p.by?avatar(p.by):icon('Ghost',28)}<div><strong>${p.by?esc(user(p.by).name):'Anonymous'}</strong><small>${p.kind==='storytime'?'Story Time · ':p.kind==='beer'?'Beer log · ':''}${relative(p.when)}</small></div></div>${p.mine||me().host?btn('delete:'+p.id,icon('Trash2',17),'round','Remove post'):''}</div>
 ${p.target?`<h3>On the record · ${esc(user(p.target).name)}</h3>`:''}
 ${p.text?`<p>${esc(p.text)}</p>`:''}
 ${collage(p)}
 <div class="flex votes">${btn('up:'+p.id,icon('ThumbsUp'),p.vote===1?'on':'','Upvote',mine)}<b>${p.total>0?'+':''}${p.total}</b>${btn('down:'+p.id,icon('ThumbsDown'),p.vote===-1?'on':'','Downvote',mine)}<small>${mine?'Crew votes only':p.target?'Votes count toward rank':'Vote on this post'}</small></div></article>`
}
function feed(){
 const list=state.posts.filter(p=>filter==='All'||({Media:postItems(p).length,Stories:['story','storytime'].includes(p.kind),Moments:p.kind==='moment'})[filter])
 return `<div class="row page feed-heading"><h2>Crew feed</h2>${btn('compose',icon('Plus')+' New post','primary')}</div><div class="switch feed-filters">${['All','Moments','Media','Stories'].map(x=>btn('filter:'+x,x,filter===x?'on':'')).join('')}</div>`+(filter==='Media'?album():list.map(card).join('')||`<div class="panel empty">No posts here yet.<br>${btn('compose','Make the first one','link')}</div>`)
}

function form(title,action,body,cta='Save'){
 modal(title,`<form id="task" data-action="${action}">${body}<div id="error" role="alert"></div><button class="primary wide">${cta}</button></form>`)
}
const field=(label,n,max=60,v='',area=false)=>`<label>${label}${area?`<textarea rows="4" name="${n}" maxlength="${max}" ${['note','caption','memo'].includes(n)?'':'required'}>${esc(v)}</textarea>`:`<input ${['driver','stay'].includes(n)?'':'required'} name="${n}" maxlength="${max}" value="${esc(v)}">`}</label>`
bindMedia()
function post(kind){
 clearSelection();fileData=''
 const beer=kind==='beer',photo=kind==='photo'||beer
 const title={beer:'Log a beer',photo:'Photos & videos',storytime:'Story Time',moment:'Nominate a moment'}[kind]
 form(title,'post',`<input type="hidden" name="kind" value="${kind}">
 ${kind==='storytime'?`<div class="story-author">${avatar(state.me)} <strong>${esc(me().name)}</strong></div>`:''}
 ${kind==='moment'?`<label>Who pulled it off?<select name="target">${names()}</select></label><p>Clutch move or absolute disaster? Their score changes with every vote.</p>`:''}
 ${beer?`<p>Add a photo of yourself with the empty beer. The crew will see it in the feed and beer gallery.</p>`:''}
 ${beer?`<label>Take or choose a photo<input type="file" id="upload" accept="image/*" required></label><img id="preview" hidden alt="Photo preview">`:''}
 ${kind==='photo'?picker(kind):''}
 ${field(photo?'Caption (optional)':kind==='storytime'?'Write down a moment from the trip':'What happened?',photo?'caption':'text',800,'',true)}
 ${!photo?picker(kind):''}`,beer?'Log beer':kind==='storytime'?'Post story':'Share with crew')
 if(kind==='storytime'){const text=$('task').querySelector?.('textarea');if(text)text.required=false}
 if(photo){const submit=$('task').querySelector?.('.primary.wide');if(submit)submit.disabled=true}
}
function alerts(){
 seen=state.notices[0]?.id;save('seen',seen);nav()
 modal('Announcements',`<div class="flex tail">${me().host?btn('announce',icon('Plus')+' New update','primary'):''}${DEMO?'':btn('notify',icon('BellRing')+' Phone alerts','sub')}</div>${DEMO?'<p>This local copy cannot send alerts. In the shared app, open the bell and choose Phone alerts. On iPhone, first open the app from the Home Screen.</p>':''}`+(state.notices.map(n=>`<div class="poll"><div class="row"><small>${relative(n.when)}</small>${me().host?btn('unpin:'+n.id,icon('Trash2',17),'round','Remove update'):''}</div><p>${esc(n.text)}</p>${receipt(n)}</div>`).join('')||'<p>No announcements.</p>'))
}
function settings(){
 modal('Trip settings',`<p>${esc(me().name)} · ${me().host?'Trip organizer':'Crew member'} · ${state.members.length} in the crew</p>`+
 btn('name',icon('Pencil')+' Change nickname','sub')+
 (!COMMITTEE&&me().host?btn('desk',icon('ClipboardList')+' Organizer desk','sub transfer'):'')+
 (INSTALLABLE?btn('install',icon('Download')+' App setup','sub transfer'):'')+
 (DEMO?`<label>Switch player<select id="switcher">${names(state.me)}</select></label><p>Pass the phone to vote as another player. Anyone with this file on this device can switch profiles. Changes stay in this browser. Phone alerts and syncing need the hosted app.</p>${btn('crew','Add players','primary')} ${btn('reset','Restore original plans','link')}`:`<div class="options">${state.standalone&&me().host?btn('manage',icon('Users')+' Invite the crew','primary'):''}${btn('install',icon('Download')+' App setup','sub')}${btn('notify',icon('Bell')+' Phone alerts','sub')}${state.standalone?btn('signout','Sign out','link'):ownerLink()}</div>`)+`<div class="poll"><h3>Crew</h3>${state.members.map(m=>`<p class="flex">${avatar(m.id)}${esc(m.name)} ${m.host?'· Organizer':''}</p>`).join('')}</div>`)
}
function goto(t){sheet.close();tab=t;render();window.scrollTo(0,0)}
const confirmAction=(title,act)=>modal(title,`<p>This can’t be undone.</p><div class="flex">${btn('close','Cancel','sub')}${btn('confirm:'+act,'Confirm','primary')}</div>`)
function calendar(){
 const quote=s=>s.replace(/([\\,;])/g,'\\$1').replace(/\r?\n/g,'\\n')
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Scout//Pura Viagra//EN']
 for(const e of state.events.filter(e=>e.time))lines.push('BEGIN:VEVENT','UID:'+e.id+'@scout.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART:'+new Date(theme.month+'-'+e.day+'T'+e.time+':00-06:00').toISOString().replace(/[-:]/g,'').split('.')[0]+'Z',...(e.end?['DTEND:'+new Date(theme.month+'-'+e.day+'T'+e.end+':00-06:00').toISOString().replace(/[-:]/g,'').split('.')[0]+'Z']:[]),'STATUS:'+(e.draft?'TENTATIVE':'CONFIRMED'),'SUMMARY:'+(e.draft?'[Draft] ':'')+quote(e.title),'LOCATION:'+quote(e.place),'DESCRIPTION:'+quote(e.note),'END:VEVENT')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.concat('END:VCALENDAR','').join('\r\n')],{type:'text/calendar'}));a.download='Crew-Trip.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
async function act(action){
 const [k,x,y]=action.split(':')
 if(k==='book'||k==='commit')return bookControl(k,x,y,action.split(':')[3])
 if(k==='setup')return setupAction(x)
 if(k==='reload')return location.reload()
 if(COMMITTEE&&['desk','chef','flights'].includes(k))return
 if(k==='desk'){insist(state.organizer,'Reconnect to view private organizer details.');return hostHub()}
 if(k==='chef')return chef()
 if(k==='flights')return flightView()
 if(k==='backup')return transfer()
 if(k==='exportPlan')return exportPlan()
 if(k==='loadPlan'){await update({type:'importPlan',plan:pendingPlan});pendingPlan=null;goto('Schedule');toast('Schedule imported');return}
 const e=state.events?.find(t=>t.id===x),p=state.posts?.find(t=>t.id===x)
 if(['guide','editGuide','rsvp','ack','install','installNow','testPush','manage','invite','disable','replace','doPass','copyPass','sharePass','signout'].includes(k))return mobileAction(k,x,y)
 if(k==='subscribe'||k==='unsubscribe')return subscription(k==='subscribe')
 if(k==='close')sheet.close()
 if(k==='tab'){if(x==='Sportsbook')bookTab=state.book?.closed?'Settle':'Board';filter='All';rankTab='Standings';goto(x)}
 if(k==='rank'){rankTab=x;render()}
 if(k==='filter'){filter=x==='Photos'?'Media':x;goto('Feed')}
 if(k==='day'){day=+x;render()}
 if(k==='beer'){rankTab='Beers';goto('Rankings')}
 if(k==='profile')settings()
 if(k==='crew'&&DEMO)form('Add players','crew',field('Names, one per line','roster',650,'',true),'Add players')
 if(k==='name')form('Your nickname','name',field('Crew name','name',22,me().name))
 if(k==='notices')alerts()
 if(k==='announce')form('New announcement','notice',field('Message to the crew','text',360,'',true)+(DEMO?'<p>Local only. No alerts will be sent.</p>':'<p>Posts to everyone and alerts subscribed devices.</p>'),'Post update')
 if(k==='notify')await notify()
 if(k==='rules')modal('How scoring works','<p>Nominate a moment and name the guy responsible. Each upvote gives him one point. Each downvote takes one away.</p><p>Sportsbook balances are separate.</p><p>Authors and nominees sit out their own votes. Tied scores share the same rank.</p>')
 if(k==='compose')modal('New post',`<div class="options">${btn('post:moment',icon('Trophy')+' Nominate a moment','sub')}${btn('post:photo',icon('Images')+' Photos & videos','sub')}${btn('post:storytime',icon('NotebookPen')+' Story Time','sub')}</div>`)
 if(k==='post')post(x)
 if(k==='discard')discardItem(+x)
 if(k==='photo')viewer(p,Number(y||0))
 if(k==='down'||k==='up'){let v=k==='up'?1:-1;await update({type:'vote',id:x,value:p.vote===v?0:v})}
 if(k==='delete')confirmAction(p?.kind==='beer'?'Remove this photo and subtract one beer?':p?.attachments?.length>1?'Remove this post and all '+p.attachments.length+' items?':'Remove this post?','removePost:'+x)
 if(k==='unpin')confirmAction('Remove this update?','removeNotice:'+x)
 if(k==='reset')confirmAction('Reset trip and clear local activity?','reset')
 if(k==='confirm'){
 if(x==='reset'){await saveDemo(fresh());save('player','');member='';sheet.close();showLocal();return}
 await update({type:x,id:y});if(x==='removeNotice')alerts();else sheet.close()}
 if(k==='ics')calendar()
 if(k==='all')modal(monthName('long')+' 14–18',days.map((d,i)=>`<h3 class="poll">${d}, ${monthName()} ${14+i}</h3>`+state.events.filter(e=>e.day===14+i).sort((a,b)=>(a.time||(a.kind==='dinner'?'23:59':'00:00')).localeCompare(b.time||(b.kind==='dinner'?'23:59':'00:00'))).map(e=>`<p>${slot(e)} · ${esc(e.title)}${e.draft?' (tentative)':''}<small>${esc(e.place)}</small></p>`).join('')).join(''))
 if(k==='open')detail(e)
 if(k==='delEvent')confirmAction(e.draft?'Remove this draft?':'Cancel and alert the crew?','removeEvent:'+x)
 if(k==='event')form(e?'Edit plan':'Add plan','event',`<input type="hidden" name="id" value="${e?.id||''}">${field('Activity','title',60,e?.title)}<div class="two"><label>${monthName('long')}<select name="day">${days.map((d,i)=>`<option value="${14+i}" ${14+i===(e?.day||day)?'selected':''}>${d.slice(0,3)} ${14+i}</option>`).join('')}</select></label><label>Start<input name="time" type="time" value="${e?.time??'12:00'}"></label></div><input type="hidden" name="kind" value="${e?.kind||'group'}"><label>End (optional)<input type="time" name="end" value="${e?.end||''}"></label><label class="flex"><input name="draft" type="checkbox" ${e?.draft?'checked':''}>Tentative</label><label>Status or time if unknown<input name="label" maxlength="35" value="${esc(e?.label||'')}"></label>${field('Meeting point','place',100,e?.place)}${field('Notes','note',450,e?.note,true)}<label class="flex"><input name="alert" type="checkbox" checked>Post an announcement about this plan</label><small>Changing the time resets RSVPs.</small>`,'Save plan')
}

function error(e){const msg=e.message||'Please try again.';if(sheet.open){let el=$('error');if(!el){el=document.createElement('p');el.id='error';sheet.append(el)}el.textContent=msg}else toast(msg)}
async function run(f){if(busy)return;busy=true;try{await f()}catch(e){error(e)}finally{busy=false}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)run(()=>act(b.dataset.act))})
document.addEventListener('change',async e=>{
 const el=e.target
 if(el.id==='bet-side'){
 const total=['over','under'].includes(el.value)
 $('line-field').hidden=!total
 el.form.elements.line.disabled=!total
 el.form.elements.line.required=total
 return
 }
 if(el.dataset.task!==undefined)return run(async()=>{await update({type:'task',index:+el.dataset.task,done:el.checked});hostHub()})
 if(el.id==='importPlan'&&el.files.length)return run(async()=>{
 const file=el.files[0]
 insist(file.size<300000,'Choose a smaller JSON plan.')
 const data=JSON.parse(await file.text())
 insist(data?.trip==='scout-2035'&&Array.isArray(data.events),'Choose a sample trip plan.')
 pendingPlan=data
 modal('Import '+data.events.length+' plans?','<p>This replaces your schedule, meeting details and RSVPs. Your crew, scores, photos and posts stay here. No alerts will be sent.</p>'+btn('loadPlan','Replace schedule','primary'))
 })
 if(el.id==='switcher')return run(async()=>{const id=el.value;const next=structuredClone(raw);next.current=id;next.members.find(m=>m.id===id).named=true;await saveDemo(next);member=id;save('player',member);state=project(raw,member);goto(tab);toast('Now playing as '+me().name)})

 if(el.id==='media-input')return chooseMedia(el)
 if(el.id==='upload'){
 const file=el.files[0];fileData='';$('preview').hidden=true;$('error').textContent=''
 const submit=el.form.querySelector('button');submit.disabled=true
 if(!file)return
 try{
 const img=new Image(),url=URL.createObjectURL(file);img.src=url;try{await img.decode()}finally{URL.revokeObjectURL(url)}
 const c=document.createElement('canvas'),ratio=Math.min(1,1440/Math.max(img.width,img.height));c.width=img.width*ratio;c.height=img.height*ratio
 c.getContext('2d').drawImage(img,0,0,c.width,c.height);if(!el.isConnected||file!==el.files[0])return
 const encoded=c.toDataURL('image/jpeg',.82);if(!encoded.startsWith('data:image/jpeg;base64,/9j/'))throw Error()
 fileData=encoded;submit.disabled=false;$('preview').src=fileData;$('preview').hidden=false
 }catch{if(el.isConnected&&el.files[0]===file){el.value='';error(Error('Choose a readable JPG, PNG or WebP file.'))}}
 }
})
sheet.onsubmit=e=>{
 e.preventDefault();const f=e.target
 run(async()=>{
 const a={type:f.dataset.action,...Object.fromEntries(new FormData(f))}
 for(const k of ['day','headcount','menu'])if(k in a)a[k]=+a[k]
 if(a.type==='crew'&&DEMO){
 const next=structuredClone(raw)
 const list=a.roster.split(/[,\n]+/).map(t=>t.trim()).filter(Boolean)
 insist(list.length>0,'Add at least one player.')
 for(const v of list){
 const name=playerNameInput(v);insist(!next.members.some(m=>m.name.toLowerCase()===name.toLowerCase()),'Give everyone a distinct nickname.')
 next.members.push({name,id:'m'+next.members.length,beers:0,host:!next.members.length})
 }
 await saveDemo(next);sheet.close();showLocal();toast('Crew saved on this device');return
 }
 if(a.type==='book'){parseStake(a.amount);bookTab='Board'}
 if(a.type==='event'){a.alert=a.alert==='on';a.draft=a.draft==='on'}
 if(a.type==='invite')return pass(a)
 if('caption'in a){a.text=a.caption;delete a.caption;if(a.kind==='beer'){insist(fileData,'Choose a photo and wait for the preview.');a.photo=fileData}}
 if(a.day)day=a.day
 if(a.type==='post'&&a.kind!=='beer')await shareItems(a,f)
 else await update(a)
 sheet.close();fileData=''
 if(a.type==='post'&&a.kind==='beer'){rankTab='Beers';goto('Rankings');return toast('Beer logged for '+me().name)}
 if(a.type==='post'){filter='All';goto('Feed')}
 if(a.type==='book')return toast('Offer posted')
 if(a.type==='notice')toast(DEMO?'Local update posted':'Announcement posted')
 else toast('Saved')
 })
}
function openDb(){return new Promise((resolve,reject)=>{
 const r=indexedDB.open(COMMITTEE?'scout-committee-2035':'scout-sunsetbay-2035',1);r.onblocked=()=>reject(Error('Storage blocked.'));r.onupgradeneeded=()=>r.result.createObjectStore('trip');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
})}
function data(write,connection=db){return new Promise((resolve,reject)=>{
 const tx=connection.transaction('trip',write?'readwrite':'readonly'),store=tx.objectStore('trip'),r=write?store.put(write,1):store.get(1)
 tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(Error('Storage is full. Try removing a photo.'))
})}
async function saveDemo(v){if(db)await data(v);raw=v}
async function restoreLocal(){
 let timer,expired=false,handle
 try{
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error('Storage timed out.'))},1500)})
   const load=async()=>{
    handle=await openDb()
    if(expired){handle.close();return}
    const value=await data(null,handle)
    if(expired)return
    if(value&&(!Array.isArray(value.events)||!Array.isArray(value.members)))throw Error('Unreadable saved trip.')
    db=handle
    raw=value||fresh()
   }
   await Promise.race([load(),timeout])
 }catch{
   expired=true;handle?.close?.();db=null;temporary=true;raw=fresh()
 }finally{clearTimeout(timer)}
}
// A browser key is independent of the public player ID and nickname.
let browserKey
function tripBrowser(){
 if(browserKey)return browserKey
 const valid=k=>/^[a-f0-9]{64}$/.test(k)
 let key=storeGet('browser')
 if(!valid(key))try{key=document.cookie.match(/(?:^|;\s*)__Host-tripdemo=([a-f0-9]{64})(?:;|$)/)?.[1]}catch{}
 if(!valid(key))key=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
 save('browser',key)
 try{document.cookie='__Host-tripdemo='+key+'; Max-Age=7776000; Path=/; Secure; SameSite=Lax'}catch{}
 browserKey=key
 return key
}
async function api(url,a){
 const controller=new AbortController(),deadline=setTimeout(()=>controller.abort(),a?45000:10000)
 let r
 try{r=await fetch(url,{signal:controller.signal,cache:'no-store',headers:{'X-Trip-Browser':tripBrowser(),...(a?{'Content-Type':'application/json','X-Trip':'1'}:{})},...(a?{method:'POST',body:JSON.stringify(a)}:{})})}finally{clearTimeout(deadline)}
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Could not reach the trip. Reload and try again.')
 if(r.status===401||r.status===403){save('itinerary','');if(state?.standalone)location.replace('/')}
 const v=await r.json();if(!r.ok)throw Error(v.error||'Could not sync.');return v
}
function accept(v){
 if(v.needsName){if(!state?.needsName||state?.signedIn!==v.signedIn){state=v;offline=false;sheet.close?.();joinScreen()}return}
 const n=v.notices[0]
 if(n&&lastNotice&&n.id!==lastNotice&&!busy)toast('New update · '+n.text)
 lastNotice=n?.id||'empty'
 const same=state&&state.me===v.me&&state.rev===v.rev&&v.rev!==undefined&&!offline
 state=v;offline=false;if(!same)render()
 if(!DEMO)save('itinerary',JSON.stringify({me:v.me,members:v.members,events:v.events,guide:v.guide,standalone:v.standalone,notices:v.notices.slice(0,4),posts:[]}))
}
let seq=0
async function sync(){
 const current=++seq
 if(DEMO){raw=(db&&await data())||raw||fresh();showLocal();return}
 try{const v=await api(state?.rev&&!offline?'/api?rev='+state.rev+'&me='+state.me:'/api');if(current===seq&&!v.unchanged)accept(v)}catch(e){
 if(current!==seq)return
 if(!state&&(e instanceof TypeError||e.name==='AbortError'||!navigator.onLine)&&storeGet('itinerary'))state=JSON.parse(storeGet('itinerary'))
 if(!state)throw e
 if(!offline){offline=true;render()}
 }
}
async function update(a){
 ++seq
 if(DEMO){const next=typeof structuredClone==='function'?structuredClone(raw):JSON.parse(JSON.stringify(raw));change(next,member,a);await saveDemo(next);accept(project(raw,member))}
 else {insist(navigator.onLine!==false,'You’re offline. Reconnect to save changes.');accept(await api('/api',a))}
}
async function notify(){
 if(DEMO)return alerts()
 const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 if(apple&&!navigator.standalone&&!window.matchMedia?.('(display-mode: standalone)').matches)return installGuide()
 if(!('Notification'in window)||!('serviceWorker'in navigator))return modal('Phone alerts','<p>Open the shared trip in a browser that supports Web Push. On iPhone, use the Home Screen icon on iOS 16.4 or later.</p>')
 if(!registration)registration=await Promise.race([navigator.serviceWorker.ready,new Promise(resolve=>setTimeout(resolve,3500))])
 if(!registration?.pushManager)return modal('Phone alerts','<p>Phone alerts aren’t ready yet. Check your connection and try again.</p>'+btn('notify','Try again','primary'))
 if(Notification.permission==='denied')return modal('Phone alerts are blocked','<p>Allow notifications for this app in your device or browser settings, then return here to enable alerts.</p>'+btn('notify','Check again','primary'))
 const existing=await registration.pushManager.getSubscription()
 if(existing){await api('/devices',{endpoint:existing.endpoint,on:true});return modal('Phone alerts',`<p>This phone is subscribed to announcements.</p><div class="flex">${btn('testPush','Test alert','primary')}${btn('unsubscribe','Turn off alerts','sub')}</div>`)}
 modal('Phone alerts',`<p>Get an alert whenever the organizer posts an update. Open the app to read the message.</p>${btn('subscribe','Enable alerts','primary')}`)
}
async function subscription(on){
 if(on){
 const result=await Notification.requestPermission();insist(result==='granted','Allow notifications in your device settings.')
 const {key}=await api('/key')
 const sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
 try{await api('/devices',{endpoint:sub.endpoint,on:true})}catch(e){await sub.unsubscribe();throw e}
 }else{
 const sub=await registration.pushManager.getSubscription();if(sub){await api('/devices',{endpoint:sub.endpoint,on:false});await sub.unsubscribe()}
 }
 if(on)return modal('Phone alerts enabled',`<p>Send a test to this device. Tap the notification to open announcements.</p>${btn('testPush','Test alert','primary')} ${btn('close','Done','sub')}`)
 sheet.close();toast('Phone alerts off')
}
async function start(){
 try{sessionStorage.removeItem('opening-crew')}catch{}
 if(DEMO){
 if(INSTALLABLE&&'serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
 await restoreLocal()
 member=raw.current||member
 showLocal()
 return
 }
 else if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(r=>registration=r).catch(()=>{})
 await sync()
 if(!DEMO){
 if(!state.needsName&&location.hash==='#schedule')goto('Schedule')
 else if(!state.needsName&&location.hash==='#alerts')alerts()
 setInterval(()=>{if(!state.needsName&&!document.hidden&&!busy&&!sheet.open&&!document.activeElement.matches('select'))sync().catch(()=>{})},12000)
 window.addEventListener('online',resumeTrip)
 window.addEventListener('offline',()=>{offline=true;render()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeTrip()})
 window.addEventListener('pageshow',event=>{if(event.persisted)resumeTrip()})
 setInterval(()=>{if(updatePending)applyRelease()},5000)
 navigator.serviceWorker?.addEventListener('message',async event=>{if(event.data==='alerts'&&!state.needsName){await sync();if(!sheet.open)alerts();else toast('Check the bell for updates.')}})
 }
}
start().catch(e=>{
 if(DEMO&&$('preview-note')){$('preview-note').textContent='File preview · The full app couldn’t start. The original itinerary is available below.';return}
 app.innerHTML=`<div class="empty"><p>${esc(e.message)}</p>${btn('reload','Reload','primary')}</div>`})
