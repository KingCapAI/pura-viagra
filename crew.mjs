import {readFileSync,writeFileSync} from 'node:fs'
import vm from 'node:vm'
const txt=f=>readFileSync('src/'+f,'utf8')
const {plan,signupURL,days}=vm.runInNewContext(txt('core.js')+';({plan,signupURL,days})')
const style=txt('style.css').replace('stickers.webp','').replace('app-180.png','')
const fmt=t=>(+t.slice(0,2)%12||12)+t.slice(2)+(+t.slice(0,2)<12?' AM':' PM')
const esc=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;')
const schedule=days.map((name,i)=>`<section id="day${i}"><h2>${name}, June ${14+i}</h2>`+plan.filter(row=>row[0]===14+i).map(([,t,,title,place,note,end,label,kind])=>`<div class="entry"><b>${t?((['trail','paddle','ride'].includes(kind)?'~':'')+fmt(t)+(end?' – '+fmt(end):'')):label}</b><div><h3>${esc(title)}</h3><small>${esc(place)}${t?' · '+label:''}</small><p>${esc(note)}</p></div></div>`).join('')+'</section>').join('')
writeFileSync('outputs/Crew-Guide.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="only light"><title>Pura Viagra · Crew guide</title><style>${style}
body{padding:0 0 32px}.wrap{max-width:920px}.hero{aspect-ratio:3.25}.mast{gap:9px}.where{font-size:16px!important}.signup{margin:18px 0}.panel{padding:0 28px}section[id]{padding:22px 0;break-inside:avoid;scroll-margin-top:65px}section[id]+section{border-top:1px solid var(--rule)}.entry{display:grid;grid-template-columns:180px 1fr;gap:16px;margin-top:19px}.entry p{margin:4px 0}.entry small{display:block;margin:4px 0;font-weight:650;color:#27675e}.entry b{font-size:.93rem}.jump{display:flex;gap:5px;background:var(--bg);position:sticky;top:0;padding:12px 0;z-index:2;justify-content:space-between}.jump a{text-decoration:none;color:white;background:var(--ink);font-weight:bold;border-radius:10px;flex:1;text-align:center;padding:12px 3px}.jump a:focus,.jump a:hover{background:#155755}.summary{line-height:1.6}
@media(max-width:670px){.entry{display:block}.entry b{font-size:.85rem;color:#854108;display:block;margin-bottom:4px}.signup{flex-wrap:wrap}.panel{padding:0 17px}.jump a{font-size:.82rem}.where{font-size:2.74vw!important}.hero{aspect-ratio:2.38}.mast{gap:5px}.signup a{width:100%;justify-content:center}}
@media print{.jump{display:none}body{background:white}.panel{border:0;box-shadow:none}.hero{margin:0}*{print-color-adjust:exact}section[id]{padding:10px 0}}
</style></head><body><main class="wrap">
<section class="hero"><div class="mast"><div class="count">Crew guide</div><h1><svg viewBox="0 0 600 112" role="img" aria-label="Pura Viagra"><text x="3" y="94" textLength="587" lengthAdjust="spacingAndGlyphs">PURA VIAGRA</text></svg></h1><div class="where"><i class="flag"></i>Sunset Bay <span></span> Jun 14–18, 2035</div></div></section>
<div class="signup"><div><div><b>Trail walk, kayak race or both?</b><small>Signup deadline · Sunday, Jun 3 at 11:59 PM Pacific</small><small>Sample activities for the weekend.</small></div></div><a class="primary route" href="${signupURL}" rel="noreferrer">Official signup page</a></div>
<p class="summary"><strong>Home base</strong> · Sample clubhouse. Confirm details with your organizer before traveling.</p>
<div class="jump">${days.map((d,i)=>`<a href="#day${i}">${d.slice(0,3)} ${14+i}</a>`).join('')}</div>
<div class="panel">${schedule}</div><footer>Plans as of June 1, 2035 · This guide does not refresh automatically.</footer></main></body></html>`)
