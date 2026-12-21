import {readFileSync} from 'node:fs'
import vm from 'node:vm'
export function preview(committee=false){
const operator=vm.runInNewContext(readFileSync('src/organizer.js','utf8')+';operatorData')

const source=readFileSync('src/core.js','utf8')
const {days,plan,signupURL,lines}=vm.runInNewContext(source+';({days,plan,signupURL,lines})')
const icons=JSON.parse(readFileSync('src/icons.json','utf8'))
const icon=(key,size=21)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${icons[key]||''}</svg>`
const esc=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const fmt=t=>(+t.slice(0,2)%12||12)+t.slice(2)+(+t.slice(0,2)<12?' AM':' PM')
const timeline=days.map((name,i)=>`<section id="trip-${i+14}" class="fp-day">
  <h3>${name}, June ${i+14}</h3>
  ${plan.filter(row=>row[0]===i+14).map(([,start,glyph,title,place,note,end,label,kind],j)=>`<article>
  <div class="fp-slot"><span class="spot c${(j+i)%6}">${icon(glyph)}</span>
  <div><b>${esc(title)}</b><small>${start?(['trail','paddle','ride'].includes(kind)?'Around ':'')+fmt(start)+(end?' – '+fmt(end):''):esc(label)} · ${esc(place)}</small></div></div>
  <p>${esc(note)}</p></article>`).join('')}
</section>`).join('')
const flights=operator.flights.map(([day,carrier,route,times,note])=>`<article><small>${esc(day)} · ${esc(carrier)}</small><h3>${esc(route)}</h3><strong>${esc(times)}</strong><p>${esc(note)}</p></article>`).join('')
const html=`<div class="fp" id="trip-preview">
<section class="hero"><div class="mast"><div class="count">UTC−6</div>
<h1><svg viewBox="0 0 600 112" aria-label="Pura Viagra" role="img"><text x="3" y="94" textLength="587" lengthAdjust="spacingAndGlyphs">PURA VIAGRA</text></svg></h1>
<div class="where"><i class="flag"></i>Sunset Bay <span></span> Jun 14–18, 2035</div></div></section>
<div class="fp-note" id="preview-note"><b>File preview</b> · Scroll for all five days and the sportsbook. Changes here won’t be saved. For uploads and voting, download this file and open it in Chrome on a computer.</div>
<div class="fp-links">
<a href="#trip-plan" class="q1">${icon('CalendarDays')}Schedule</a>
<a href="#trip-book" class="q3">${icon('Dices')}Sportsbook</a>
<a href="#trip-beers" class="q0">${icon('Beer')}Beer tally</a>
<a href="#trip-host" class="q2">${icon('ClipboardList')}Organizer</a>
</div>
<div class="panel" id="trip-plan"><div class="row"><h2>Trip schedule</h2><small>UTC−6</small></div>
<div class="dates">${days.map((d,i)=>`<a href="#trip-${14+i}"><small>${d.slice(0,3)}</small><b>${14+i}</b></a>`).join('')}</div>
<div class="fp-sign"><b>Trail walk, kayak race or both?</b><small>Signup deadline · Jun 3 at 11:59 PM PT</small><a href="${signupURL}" rel="noreferrer">Official activity list</a></div>
${timeline}</div>
<section id="trip-book" class="panel"><h2>Crew Sportsbook</h2><p>One opponent · Equal stakes · USD</p>
<article><h3>How a match works</h3><p>Example only. Captain offers $20 on Yes. Scout takes No for $20. If Yes wins, Captain is up $20 and Scout is down $20. An offer nobody accepts costs $0.</p></article>
<h3>Trip lines</h3>
${lines.map(([title,line])=>`<article><b>${esc(title)}</b><p>Over / Under · ${line} times</p></article>`).join('')}
<p>If the count lands exactly on the line, neither side owes anything.</p></section>
<section id="trip-beers" class="panel"><div class="fp-slot"><span class="art i0"></span><h2>Beer counter</h2></div>
<p>Enter your name in the interactive app. To log a beer, add a photo of yourself with the empty beer. See everyone’s totals and photos in the crew tally.</p></section>
<section id="trip-host" class="panel"><h2>${icon('ClipboardList')}Organizer desk</h2><p>Private copy for Captain. Use the separate crew guide to share the schedule.</p>
<details><summary>Booking checklist</summary>${operator.tasks.map(t=>`<label class="todo"><input type="checkbox"><span>${esc(t)}</span></label>`).join('')}</details>
<details><summary>Flights & connections</summary>${flights}</details>
<details><summary>Chef estimates for 18</summary><p>Sunday dinner is tentative. Prices below exclude tip.</p>${operator.menus.map(([n,p])=>`<article><b>${esc(n)}</b><p>$${p} per person · $${(p*18).toLocaleString('en-US')} total · $${p*9} deposit</p></article>`).join('')}</details>
</section>
<footer><a href="#trip-preview">Back to top</a> · Jun 1 planning copy</footer>
</div>`

 return committee?html.replace('class="fp-links"','class="fp-links fp-three"').replace(/<a href="#trip-host"[^\n]+/,'').replace(/<section id="trip-host"[\s\S]*?<\/section>/,''):html
}
