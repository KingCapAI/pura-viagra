
let bookTab='Board'
const playerName=id=>esc(user(id)?.name||'Crew member')
const usd=n=>'$'+(n/100).toLocaleString('en-US',{minimumFractionDigits:n%100?2:0,maximumFractionDigits:2})
const signed=n=>(n>0?'+':n<0?'−':'')+usd(Math.abs(n))
const otherSide=opposite
const involved=b=>b.maker===state.me||b.taker===state.me
const outcome=v=>({yes:'Yes',no:'No',over:'Over',under:'Under',push:'Push',void:'Void'})[v]
const showSide=(b,v)=>outcome(v)+(b.line==null?'':' '+b.line)
const bookTime=ms=>new Date(ms-21600000).toISOString().slice(0,16)
function sportsbook(){
 if(offline||!state.book)return '<p class="panel">Reconnect to view the sportsbook.</p>'
 const l=state.book,meRow=l.players.find(p=>p.id===state.me)
 const open=l.rows.filter(r=>r.status==='Open'),mine=l.rows.filter(involved)
 const active=l.rows.filter(b=>b.taker&&!b.result)
 const list=bookTab==='Board'?[...open,...active]:bookTab==='Mine'?mine:l.rows
 const canPost=!l.closed&&Date.now()<lastMatch
 return `<section class="book-head"><div class="row"><small>${esc(theme.book.toUpperCase())} SPORTSBOOK &nbsp; / &nbsp; EVEN MONEY</small>${btn('book:rules',icon('CircleHelp',21),'bookhelp','Rules')}</div>
 <div class="row"><h2>${playerName(state.me)}’s book</h2>${canPost?btn('book:new',icon('Plus',18)+' Post a bet','sub'):''}</div>
 <div class="betstats">${[['net',signed(meRow.net),'Net won / lost'],['open',usd(meRow.offered),'Open offers'],['matched',usd(meRow.risk),'Matched risk']].map(([kind,n,t])=>`<div class="stat stat-${kind}"><span>${t}</span><b>${n}</b></div>`).join('')}</div>
 <div class="fineprint">${l.closed?'Final balances · See Settle up':DEMO?'Local practice · Switch players via the avatar. No money moves here.':'USD · One opponent per bet. Pay each other after the trip.'}</div></section>
 <div class="switch booktabs">${[['Board','Board'],['Mine','My bets'],['All','History'],['Settle','Settle up']].map(([v,t])=>btn('book:tab:'+v,t,bookTab===v?'on':'')).join('')}</div>
 ${bookTab==='Settle'?settlement(l):`<div class="row betheading"><h3>${bookTab==='Board'?`<span class="total-open">${open.length} open</span><span class="total-matched">${active.length} matched</span>`:bookTab==='Mine'?meRow.wins+' wins · '+meRow.losses+' losses':'All bets · '+list.length}</h3><small>Times in ${esc(theme.zone)}</small></div>
 <div class="picks">${list.map(ticket).join('')}</div>
 ${!list.length?`<section class="panel betempty"><h3>${l.closed?'The book is closed':bookTab==='Board'?'No open bets':'Nothing here yet'}</h3><p>${l.closed?'Check the payment list under Settle up.':'Post an over/under or yes/no bet and set your stake. Someone else takes the opposite side for the same amount.'}</p>${l.closed?btn('book:tab:Settle','See final balances','primary'):canPost?btn('book:new','Write a bet','primary'):''}</section>`:''}
 ${canPost&&bookTab==='Board'?`<section class="panel ideas"><h3>Trip lines</h3><p>Pick a side, edit the line and set your stake.</p>${lines.map(([q,n],i)=>btn('book:new:'+i,`<span><small>Over / Under · ${n} times</small>${esc(q)}</span>${icon('Plus')}`,'idea')).join('')}</section>`:''}`}`
}
function ticket(b){
 const mine=involved(b),status=b.status,taker=b.taker,other=otherSide(b.side),live=taker&&!b.result
 const risk=b.cents,won=b.winner===state.me
 const sideLine=(id,side)=>`<div class="row"><span>${id?playerName(id):'Available'}${id===state.me?' · You':''}</span><b>${showSide(b,side)} · ${usd(risk)}</b></div>`
 const reports=b.reports.map(r=>playerName(r.by)+' called '+outcome(r.value)).join(' · ')
 return `<section class="panel slip"><div class="row"><small>${status.toUpperCase()} · 1:1</small><b class="pts">${mine&&b.winner?signed(won?risk:-risk):usd(risk)+' each'}</b></div>
 <h3>${esc(b.question)}</h3><div class="betpair">${sideLine(b.maker,b.side)}${sideLine(taker,other)}</div>
 <small>${b.result?`${b.winner?playerName(b.winner)+' won '+usd(risk)+' · '+outcome(b.result):b.result==='push'?'Push · $0':'Voided · $0'}${b.ruledBy?' · Ruled by '+playerName(b.ruledBy):''}`:live?'Matched '+relative(b.matched):status==='Canceled'?'Withdrawn · $0':status==='Expired'?'No match · $0':'Match by '+relative(b.until)}</small>
 ${reports?`<small>${reports}</small>`:''}
 ${status==='Open'?(mine?btn('book:cancel:'+b.id,'Withdraw offer','sub wide'):btn('book:take:'+b.id,'Take '+showSide(b,other)+' for '+usd(risk),'primary wide')):live&&mine?btn('book:report:'+b.id,b.reports.some(r=>r.by===state.me)?'Review your result':'Report result','primary wide'):status==='Disputed'&&me().host?btn('book:rule:'+b.id,'Resolve dispute','primary wide'):''}
 ${btn('book:details:'+b.id,'Bet details','link')}</section>`
}
function settlement(l){
 const closed=!!l.closed
 return `<section class="panel standings-book"><h3>${closed?'Who pays whom':'Projected payments'}</h3>
 <p>${closed?'Finalized '+relative(l.closed)+'. Pay outside the app. Only the recipient can mark a payment received.':l.pending?l.pending+' matched bet(s) still need results. Only settled bets are included below. Wait to pay until the organizer closes the book.':'The organizer can finalize balances after all matched bets have results. Wait until then to pay.'}</p>
 <p>Winnings offset losses across the crew, so the person you pay may differ from your opponent.</p>
 ${l.transfers.map((t,i)=>`<div class="payment"><div class="row"><strong>${playerName(t.from)} → ${playerName(t.to)}</strong><b>${usd(t.cents)}</b></div>
 ${t.received?`<small>Received ${relative(t.received)}</small>`:closed&&t.to===state.me?btn('book:received:'+i,'Mark received','sub'):closed?'<small>Awaiting payment</small>':''}</div>`).join('')||'<p>No outstanding net balances.</p>'}
 ${!closed&&me().host&&l.rows.some(b=>b.taker)?btn('book:close','Finalize trip balances','primary wide','',!!l.pending):''}
 </section><section class="panel standings-book"><h3>Crew balances</h3><p>Net winnings before payments · USD</p>
 ${[...l.players].sort((a,b)=>b.net-a.net).map(p=>`<div class="row"><strong>${playerName(p.id)}${p.id===state.me?' · You':''}<small>${p.wins} W · ${p.losses} L · ${usd(p.risk)} in play</small></strong><b class="${p.net<0?'loss':''}">${signed(p.net)}</b></div>`).join('')}</section>`
}
function wagerForm(index){
 const sample=lines[index]
 const end=Math.min(Math.max(sample?Date.parse(theme.month+'-14T00:00:00-06:00'):0,Date.now()+3600000),lastMatch)
 form('Post a straight bet','book',`<input type="hidden" name="op" value="offer">
 <label>What’s the bet?<textarea name="question" required maxlength="220" rows="3" placeholder="What do you think will happen?">${esc(sample?.[0]||'')}</textarea></label>
 <label>Your side<select name="side" id="bet-side"><option value="over">Over</option><option value="under">Under</option><option value="yes" ${sample?'':'selected'}>Yes</option><option value="no">No</option></select></label>
 <div id="line-field" ${sample?'':'hidden'}><label>Over / under line<input type="number" name="line" min="1" max="99999" step="1" inputmode="numeric" value="${sample?.[1]||''}" ${sample?'required':'disabled'}></label><small>Exactly on the line is a push. Neither side pays.</small></div>
 <label>Your stake · USD<input name="amount" required type="text" inputmode="decimal" maxlength="10" placeholder="20.00"></label>
 <label>Match by · ${esc(theme.zone)}<input type="datetime-local" name="deadline" required value="${bookTime(end)}" max="${bookTime(lastMatch)}"></label>
 <p>Choose a cutoff before the outcome is known. If matched, you can win or lose your stake. Only open offers can be withdrawn. No deposit is taken.</p>`,'Post offer')
}
function betDialog(op,id){
 const l=state.book,b=l.rows.find(r=>r.id===id)
 if(op==='rules')return modal('Straight bets',`<p>Choose an over/under or yes/no question, choose your side, and post a USD stake. The first other player to accept takes the opposite side at 1:1. An unmatched offer costs nothing.</p><p>On a $20 bet the winner gains $20 and the loser owes $20. No fee or deposit. Bets and results are visible to the crew.</p><p>Both players report the outcome. On an over/under, an exact tie is a push and neither side pays. Matching reports settle the bet. Void means $0. A neutral organizer may decide a dispute. If the organizer is playing, the two bettors must agree.</p><p>The organizer closes the book at the end of the trip. Pay outside the app and have the recipient confirm. Only participate where permitted.</p>`)
 if(op==='close')return modal('Finalize the book?',`<p>This cancels ${l.rows.filter(r=>r.status==='Open').length} open offer(s), freezes all balances and stops new bets. This is permanent.</p>${btn('commit:close:'+l.version,'Finalize balances','primary wide')}`)
 if(op==='received'){
 const t=l.transfers[id]
 return modal('Confirm receipt?',`<p>Confirm only after ${playerName(t.from)} has actually paid you ${usd(t.cents)}. This records receipt and cannot be undone.</p>${btn('commit:received:'+id,'I received '+usd(t.cents),'primary wide')}`)
 }
 insist(b,'Refresh the board.')
 const summary=`<p><b>${esc(b.question)}</b></p><p>${playerName(b.maker)} has ${showSide(b,b.side)} for ${usd(b.cents)}${b.taker?' against '+playerName(b.taker):''}.</p>`
 if(op==='details')return modal('Bet details',summary+`<p>Offer posted ${relative(b.created)}<br>Cutoff ${relative(b.until)}${b.matched?'<br>Matched '+relative(b.matched):''}${b.canceled?'<br>Withdrawn '+relative(b.canceled):''}${b.settled?'<br>Settled '+relative(b.settled)+' · '+outcome(b.result):''}</p>${b.reports.map(r=>`<p>${playerName(r.by)} reported ${outcome(r.value)} · ${relative(r.when)}</p>`).join('')}<small>All times in ${esc(theme.zone)}</small>`)
 if(op==='cancel')return modal('Withdraw this offer?',summary+btn('commit:cancel:'+id,'Withdraw offer','primary wide'))
 if(op==='take')return modal('Match this bet?',summary+`<p>You’re taking <b>${showSide(b,otherSide(b.side))}</b>. You’ll win or lose ${usd(b.cents)}. You can’t withdraw once matched. No money is collected now.</p>${btn('commit:take:'+id,'Confirm '+usd(b.cents)+' bet','primary wide')}`)
 return modal(op==='rule'?'Decide this dispute':'What happened?',summary+`<p>${b.reports.map(r=>playerName(r.by)+' reported '+outcome(r.value)).join(' · ')}</p><p>${op==='rule'?'Your ruling is final.':'Report what happened, regardless of your side. When both reports agree the result is final. You can change a disputed report.'} ${b.line==null?'':'If the final count is exactly '+b.line+', choose Push. '}Void cancels both stakes.</p><div class="switch">${possibleResults(b).map(v=>btn('commit:'+op+':'+id+':'+v,outcome(v),'sub')).join('')}</div>`)
}
async function bookControl(k,op,id,value){
 if(k==='book'){
 if(op==='tab'){bookTab=id;render();return}
 if(op==='new')return wagerForm(id)
 return betDialog(op,id)
 }
 const b=state.book.rows.find(r=>r.id===id)
 const a={type:'book',op,id,value}
 if(op==='close')a.version=+id
 if(op==='received'){const t=state.book.transfers[id];Object.assign(a,{index:+id,cents:t.cents,from:t.from})}
 if(op==='take')Object.assign(a,{side:otherSide(b.side),cents:b.cents})
 if(op==='rule')Object.assign(a,{first:b.reports[0].value,second:b.reports[1].value})
 try{await update(a)}catch(e){sheet.close();await sync();throw e}
 sheet.close()
 toast(({take:'Bet matched',cancel:'Offer withdrawn',close:'Balances finalized',received:'Receipt recorded'})[op]||'Result saved')
}
