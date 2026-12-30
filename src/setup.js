
const currentRelease='__PURA_RELEASE__'
let chosenGuide='',installDone=false,updatePending=false,checkingBuild=false
function installedMode(){
 return !!(navigator.standalone||window.matchMedia?.('(display-mode: standalone)')?.matches)
}
function phonePlatform(){
 const ua=navigator.userAgent
 if(/Android/i.test(ua))return 'android'
 if(/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))return /CriOS/.test(ua)?'chrome':'safari'
 return ''
}
function mustInstall(){
 return !DEMO&&!!phonePlatform()&&!installedMode()
}
function installPanel(){
 const target=chosenGuide||phonePlatform()||'safari',android=target==='android'
 const art=(paths)=>`<svg width="27" height="27" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" fill="none">${paths}</svg>`
 const share=art('<path d="M8 5.5 12 1.5l4 4M12 2v12M7.5 9H5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1h-2.5"/>')
 const plus=art('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 12h9M12 7.5v9"/>')
 const dots=art('<path d="M12 5v.1M12 12v.1M12 19v.1" stroke-width="3.8"/>')
 const choices=[['safari','iPhone','Safari'],['chrome','iPhone','Chrome'],['android','Android','Chrome']]
 const step=(image,title,detail)=>`<li><div><strong>${title}</strong><p>${detail}</p></div><span class="step-art" aria-hidden="true">${image}</span></li>`
 const cta=android&&installEvent?btn('setup:prompt',icon('Download',20)+' Install Pura Viagra','primary wide install-cta'):''
 const steps=android?
 step(dots,'Open the Chrome menu','In Chrome, tap the three dots next to the address bar.')+
 step(icon('Download',25),'Choose Install app','Look under <b>Add to Home screen</b> or <b>Install and create shortcut</b> if needed. Confirm <b>Install</b>.'):
 step(share,'Tap Share',target==='chrome'?'In Chrome, tap the square with the up arrow beside the address bar.':'In Safari, look for the square with the up arrow. If it’s hidden, tap <b>•••</b> first.')+
 step(plus,'Add to Home Screen','Scroll down the Share menu and tap <b>Add to Home Screen</b>.')+
 step('<span class="add-label">Add</span>','Save it as an app','Keep <b>Open as Web App</b> on if shown, then tap <b>Add</b>.')
 const registered=state&&!state.needsName
 const finish=`<div class="pv-finish"><span class="logo" aria-hidden="true"></span><div><strong>Open Pura Viagra</strong><p>Tap the ${esc(theme.icon)} on your Home Screen${registered?' to return to the trip.':', then enter your name once to save your profile on this phone.'}</p></div></div>`
 if(installDone)return `<section class="pv-setup"><h2>One last step</h2>${finish}</section>`
 return `<section class="pv-setup" aria-labelledby="setup-title">
 <div class="pv-eyebrow">${esc(theme.party)}</div>
 <h2 id="setup-title">Add to Home Screen</h2>
 <p>${registered?'Save the trip to your phone.':'Install the app to join the crew.'}</p>
 <div class="pv-platform" role="group" aria-label="Choose your phone and browser">${choices.map(([id,os,browser])=>`<button type="button" data-act="setup:${id}" aria-pressed="${target===id}">${os}<span>${browser}</span></button>`).join('')}</div>
 ${cta}${cta?'<p class="manual-label">Or install from the Chrome menu</p>':''}
 <ol>${steps}</ol>${finish}
 <details><summary>Can’t find the install option?</summary>
 <p>Open this link directly in ${android?'Chrome on Android':'Safari or Chrome on iPhone'}. A preview inside a chat may hide the menu. ${android?'Choose Install instead of a browser shortcut.':'In Safari, check Edit Actions at the bottom of the Share menu.'}</p>
 ${btn('setup:copy','Copy trip link','sub')}</details></section>`
}
function refreshGuide(){
 const panel=$('install-panel')
 if(panel)panel.innerHTML=installPanel()
}
async function setupAction(name){
 if(name==='copy'){
 try{await navigator.clipboard.writeText(location.origin+'/'+(location.hash.startsWith('#crew=')?location.hash:''));toast('Trip link copied')}
 catch{window.prompt('Copy this trip link',location.origin+'/'+(location.hash.startsWith('#crew=')?location.hash:''))}
 return
 }
 if(name==='prompt'){
 const event=installEvent
 if(!event)return
 installEvent=null
 try{await event.prompt();installDone=(await event.userChoice)?.outcome==='accepted'||installDone}
 finally{refreshGuide()}
 return
 }
 if(['safari','chrome','android'].includes(name)){
 chosenGuide=name
 refreshGuide()
 document.querySelector?.('.pv-platform [aria-pressed="true"]')?.focus({preventScroll:true})
 }
}
if(typeof window.addEventListener==='function'){
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;refreshGuide()})
 window.addEventListener('appinstalled',()=>{installDone=true;installEvent=null;refreshGuide()})
}
function applyRelease(){
 if(!updatePending||document.hidden||busy||sheet.open||uploading||choosing||selection.length||navigator.onLine===false)return
 if(state?.needsName&&($('crew-name')?.value||document.activeElement?.id==='crew-name'))return
 if(Array.from(document.querySelectorAll?.('video')||[]).some(v=>!v.paused))return
 updatePending=false
 location.reload()
}
async function resumeTrip(){
 if(document.hidden||busy||checkingBuild)return
 checkingBuild=true
 const controller=new AbortController(),deadline=setTimeout(()=>controller.abort(),4500)
 try{
 const r=await fetch('/release',{cache:'no-store',signal:controller.signal})
 const version=r.ok&&(await r.json()).release
 if(/^[a-f0-9]{16}$/.test(version)&&version!==currentRelease)updatePending=true
 }catch{}finally{clearTimeout(deadline);checkingBuild=false}
 if(updatePending)return applyRelease()
 if(!busy&&!document.hidden)sync().catch(()=>{})
}
