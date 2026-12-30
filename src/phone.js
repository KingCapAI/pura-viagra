let installEvent=null

function installGuide(){
 const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const added=window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone
 if(COMMITTEE)return modal('On your phone',`<p>${added?'Already added to your home screen.':apple?'In Safari, tap Share → Add to Home Screen, enable Open as Web App if shown, then tap Add.':'In Chrome, open the menu and select Install app or Add to Home screen.'}</p>${installEvent&&!added?btn('installNow','Install on this phone','primary wide'):''}<p>Each committee member has a separate preview. Changes stay on this device.</p>`)
 if(!added)return modal('Phone setup','<div id="install-panel">'+installPanel()+'</div>')
 modal('On your phone',`<div class="setup"><img src="/app-192.png" alt=""><div><strong>Pura Viagra</strong><small>Added to this phone</small></div></div>
 <p>Keep this icon for the trip. Updates load automatically when you reopen the app online.</p>${btn('notify',icon('BellRing')+' Phone alerts','sub')}`)
}
function mapLink(place){
 return `<a class="sub route" rel="noreferrer" target="_blank" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent([place,theme.country].filter(Boolean).join(', '))}">${icon('MapPin',16)} Open map</a>`
}
function guide(){
 const g=state.guide||{}
 modal('Trip essentials',`<div class="poll"><h3>Where we’re staying</h3><p>${esc(g.stay)||'Address to come'}</p>${g.stay&&!g.stay.startsWith('Sample clubhouse')?mapLink(g.stay):''}</div><div class="poll"><h3>Rides & pickup</h3><p>${esc(g.driver)||'Details to come'}</p></div>
 <div class="poll"><h3>Good to know</h3><p>${esc(g.memo)||'No notes yet.'}</p></div>${me().host?btn('editGuide','Edit details','primary'):''}`)
}
function nextUp(){
 const next=state.events.filter(e=>e.time&&!e.draft&&new Date(theme.month+'-'+e.day+'T'+e.time+':00-06:00').getTime()>=Date.now()-900000).sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time))[0]
 const notice=state.notices.find(n=>n.when&&!n.read)
 return `<div class="now">${notice?btn('notices',icon('Megaphone')+`<span><b>Crew update</b><span>${esc(notice.text)}</span></span>`+icon('ChevronRight',17),'noticebar'):''}
 ${next?btn('open:'+next.id,icon('Clock')+`<span><b>Up next · ${monthName()} ${next.day} · ${time(next.time)}</b><span>${esc(next.title)} · ${esc(next.place)}</span></span>`+icon('ChevronRight',17),'nextbar'):''}</div>`
}
function detail(e){
 insist(e,'This event is no longer on the schedule.')
 const replies=e.replies||{},yes=state.members.filter(m=>replies[m.id]==='in'),no=state.members.filter(m=>replies[m.id]==='out')
 const vote=(v,t)=>btn('rsvp:'+e.id+':'+(replies[state.me]===v?'clear':v),t,replies[state.me]===v?'on':'')
 modal(e.title,`<p>${days[e.day-14]}, ${monthName()} ${e.day} · ${slot(e)}<small>${esc(theme.zone)} · ${esc(statusOf(e))}</small></p><strong class="flex">${icon('MapPin')} ${esc(e.place)}</strong><p>${esc(e.note)}</p>${!e.draft&&e.time&&!e.place.includes('TBD')?mapLink(e.place):''}
 ${isSignup(e)?signupPanel(e):['free','info'].includes(e.kind)?'':`<div class="poll"><h3>Who’s in?</h3><div class="switch tail">${vote('in','Count me in')}${vote('out','Sitting out')}</div>
 <p>${yes.length} going · ${no.length} out · ${state.members.length-yes.length-no.length} pending</p>
 ${yes.length?`<p><b>In</b> · ${yes.map(m=>esc(m.name)).join(', ')}</p>`:''}
 ${no.length?`<p><b>Out</b> · ${no.map(m=>esc(m.name)).join(', ')}</p>`:''}</div>`}
 ${me().host?`<div class="flex tail">${btn('event:'+e.id,'Edit plan','primary')}${btn('delEvent:'+e.id,'Remove','sub')}</div>`:''}`)
}
function receipt(n){
 const unseen=me().host&&state.members.filter(m=>!n.seenBy?.includes(m.id))
 return `<div class="flex tail">${n.read?`<strong class="flex">${icon('Check',17)} Got it</strong>`:btn('ack:'+n.id,icon('Check',17)+' Got it','primary')}${n.event&&state.events.some(e=>e.id===n.event)?btn('open:'+n.event,'View plan','sub'):''}</div>
 ${unseen?`<small class="receipts">${unseen.length?'Waiting for '+unseen.map(m=>esc(m.name)).join(', '):'Everyone confirmed'}</small>`:''}`
}
async function manage(){
 const {links}=await api('/access')
 modal('Invite the crew',`<p>Create a private pass for each person. Share it directly with them. Each pass works on their devices until you revoke it.</p>
 ${btn('invite',icon('Plus')+' New guest pass','primary')}
 ${links.map(t=>`<div class="row poll"><div><strong>${esc(t.name)}</strong><small>${t.active?'Active':t.enabled?'Waiting to join':'Revoked'}</small></div><div class="flex">${btn('replace:'+t.id,'Reissue','sub')}${t.enabled?btn('disable:'+t.id,'Revoke','link'):''}</div></div>`).join('')}`)
}
async function pass(action){
 const data=await api('/access',action)
 if(!data.code)return manage()
 const link=location.origin+'/enter#join='+data.code
 modal('Pass for '+data.name,`<p>Copy this link now. Reissuing invalidates previous links and signs out this member.</p><input id="passlink" readonly value="${esc(link)}" aria-label="Guest link"><div class="flex tail">${btn('copyPass','Copy link','primary')}${navigator.share?btn('sharePass',icon('Share2')+' Share','sub'):''}</div>`)
}
async function mobileAction(k,x,y){
 if(k==='guide')guide()
 if(k==='editGuide'){
 const g=state.guide||{}
 form('Trip essentials','guide',field('Lodging address','stay',150,g.stay)+field('Pickup or driver contact','driver',100,g.driver)+field('Crew notes','memo',600,g.memo,true),'Save for everyone')
 }
 if(k==='rsvp'){await update({type:'rsvp',id:x,value:y});detail(state.events.find(e=>e.id===x))}
 if(k==='ack'){await update({type:'ack',id:x});alerts()}
 if(k==='install')installGuide()
 if(k==='installNow'&&installEvent){const i=installEvent;installEvent=null;await i.prompt();sheet.close()}
 if(k==='testPush'){
 const sub=await registration.pushManager.getSubscription()
 insist(sub,'Enable alerts first.');await api('/devices',{endpoint:sub.endpoint,test:true});sheet.close();toast('Test accepted by your phone’s push service.')
 }
 if(k==='manage')await manage()
 if(k==='invite')form('New guest pass','invite',field('Crew nickname','name',22),'Create private link')
 if(k==='disable'||k==='replace')modal(k==='disable'?'Revoke this pass?':'Replace this pass?',`<p>${k==='disable'?'This guest loses access.':'Send them the new link to sign in again.'} Existing posts and scores will stay.</p>${btn('doPass:'+x+':'+k,'Continue','primary')}`)
 if(k==='doPass')await pass({type:y,id:x})
 if(k==='copyPass'){const el=$('passlink');el.select();if(navigator.clipboard){await navigator.clipboard.writeText(el.value);el.insertAdjacentHTML('afterend','<small>Copied</small>')}}
 if(k==='sharePass')await navigator.share({title:'Pura Viagra',url:$('passlink').value})
 if(k==='signout'){
 const sub=await registration?.pushManager?.getSubscription().catch(()=>null)
 if(sub)await sub.unsubscribe().catch(()=>{})
 await api('/logout',{endpoint:sub?.endpoint});save('itinerary','');location.replace('/enter')
 }
}


let pendingPlan
function transfer(){
 modal('Transfer plans','<p>Move your schedule and trip essentials to another device or the shared app. Guest names, posts, votes, photos and RSVPs stay here.</p>'+btn('exportPlan',icon('Download')+' Export plans','primary')+'<div class="poll"><label>Import a saved plan<input type="file" id="importPlan" accept=".json,application/json"></label></div>')
}
function exportPlan(){
 const events=state.events.map(({day,time,title,place,note,icon,draft,kind,end,label})=>({day,time,title,place,note,icon,draft,kind,end,label}))
 const blob=new Blob([JSON.stringify({trip:'scout-2035',events,guide:state.guide},null,2)],{type:'application/json'})
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Crew-Plans.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000)
}

const isSignup=e=>['trail','paddle'].includes(e.kind)
const slot=e=>e.time?(isSignup(e)&&e.draft?'~':'')+time(e.time)+(e.end?' – '+time(e.end):''):esc(e.label||'TBD')
const statusOf=e=>!e.time&&e.draft?'Tentative':e.draft?e.label||'Tentative':e.kind==='free'?'Optional':e.time?'Confirmed':'Flexible'
function signupPanel(e){
 const open=Date.now()<lockTime
 const label=e?esc(e.title):esc(theme.activity)
 return `<section class="signup"><div>${icon('CalendarCheck',24)}<div><b>${open?'Choose your excursions':'Excursion signups closed'}</b><small>${open?'Locks':'Locked'} ${esc(theme.deadline)}</small><small>${label}</small></div></div><a href="${esc(signupURL)}" target="_blank" rel="noreferrer" class="primary route">${open?'Sign up':'View official list'}</a></section>`
}
function hostHub(){
 const o=state.organizer;insist(o,'Organizer access required.')
 modal('Organizer desk',`<div class="options">${btn('flights',icon('Plane')+' My flights & connections','sub')}${btn('chef',icon('Utensils')+' Dinner budget · '+o.headcount+' guests','sub')}${btn('backup',icon('Download')+' Transfer plans','sub')}${state.standalone?btn('manage',icon('Users')+' Invite the crew','primary'):''}</div>
 <div class="poll"><h3>Bookings · ${o.checks.length}/${o.tasks.length} done</h3><p>Activity minimum is about 5–6. Check the official list before booking.</p>${o.tasks.map((t,i)=>`<label class="todo"><input type="checkbox" data-task="${i}" ${o.checks.includes(i)?'checked':''}><span>${esc(t)}</span></label>`).join('')}</div>
 <div class="poll"><h3>Lodging notes</h3><p>${esc(o.villa)}</p><small>Checking off a task doesn’t change a reservation or notify the group. Edit the schedule separately.</small></div>`)
}
function flightView(){
 modal('Travel details',`<p>All departures and arrivals use the airport’s local time. Only the organizer sees these in the shared app.</p>`+state.organizer.flights.map(([date,flight,route,times,note])=>`<div class="poll"><small>${esc(date)} · ${esc(flight)}</small><h3>${esc(route)}</h3><strong>${esc(times)}</strong><p>${esc(note)}</p></div>`).join('')+btn('desk','Organizer desk','sub'))
}
function chef(){
 const o=state.organizer
 form('Sunday dinner','menu',`<p>${monthName()} 17 · Tentative. Use this to compare costs before tip. Nothing gets booked or sent.</p><label>Menu<select id="menu" name="menu">${o.menus.map(([t,p],i)=>`<option value="${i}" ${o.menu===i?'selected':''}>${esc(t)} · $${p}</option>`).join('')}</select></label><label>Guests<input name="headcount" id="headcount" type="number" min="1" max="50" value="${o.headcount}" required></label>
 <div id="pricing" class="poll"></div><p>${esc(o.chef)}</p>`,'Save estimate')
 price()
}
function price(){
 const n=+$('headcount').value,o=state.organizer
 const total=n*o.menus[+$('menu').value][1],money=v=>v.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2})
 $('pricing').innerHTML=n>=1&&n<=50&&Number.isInteger(n)?`<h3>${money(total)} before tip</h3><p>50% deposit · ${money(total/2)}<br>Due at dinner · ${money(total/2)}</p>`:'Enter a guest count from 1 to 50.'
}
document.addEventListener('input',e=>{if(['headcount','menu'].includes(e.target.id))price()})
