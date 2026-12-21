
let selection=[],batchState=null,choosing=false,uploading=false
function clearSelection(){
 for(const item of selection)URL.revokeObjectURL(item.url)
 selection=[];batchState=null;choosing=false
}
function bindMedia(){
 sheet.addEventListener?.('close',()=>{
 if(sheet.open)return
 clearSelection()
 sheet.querySelectorAll?.('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load()})
 })
 sheet.addEventListener?.('cancel',e=>{if(uploading)e.preventDefault()})
}
function picker(kind){
 return `<div class="picker"><label class="pick-files">${icon('Images',22)}<span id="pick-label">Add photos &amp; videos</span><input type="file" id="media-input" accept="image/*,video/mp4,video/quicktime,video/webm,.mov,.m4v" multiple ${kind==='photo'?'required':''}></label>
 <small id="media-note">Up to 12 items · 60 MB each · 180 MB total</small>
 <div id="picked"></div><div role="status" aria-live="polite" id="transfer"></div></div>`
}
function drawSelection(){
 const input=$('media-input')
 if(!input)return
 const only=input.form.elements.kind.value==='photo'
 input.required=only&&!selection.length
 input.disabled=choosing||uploading||selection.length>=maxFiles
 $('pick-label').textContent=selection.length===maxFiles?'12 items selected':selection.length?'Add more photos & videos':'Add photos & videos'
 $('picked').innerHTML=selection.map((item,i)=>`<div class="picked-cell">${tileContent(item,item.url,'Selected photo '+(i+1))}${btn('discard:'+i,icon('X',17),'discard','Remove item '+(i+1),uploading||choosing)}</div>`).join('')
 input.form.querySelector('.primary.wide').disabled=choosing||uploading||only&&!selection.length
 if(!uploading)$('transfer').textContent=choosing?'Preparing files…':selection.length?`${selection.length} of 12 selected · ${(selection.reduce((sum,f)=>sum+f.size,0)/1048576).toFixed(1)} MB`:''
}
function discardItem(i){
 if(choosing||uploading||!selection[i])return
 URL.revokeObjectURL(selection.splice(i,1)[0].url)
 batchState=null;$('error').textContent='';drawSelection()
}
async function scaledPhoto(file){
 const url=URL.createObjectURL(file)
 try{
 const img=new Image()
 img.src=url;await img.decode()
 const c=document.createElement('canvas'),ratio=Math.min(1,1920/Math.max(img.width,img.height))
 c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio))
 const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height)
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.86))
 c.width=c.height=1
 if(!blob)throw Error()
 return blob
 }finally{URL.revokeObjectURL(url)}
}
async function chooseMedia(input){
 const files=Array.from(input.files||[])
 if(!files.length||choosing||uploading)return
 input.value=''
 choosing=true;drawSelection()
 const warnings=[]
 $('error').textContent=''
 for(const file of files){
 if(!input.isConnected||!sheet.open)return
 if(selection.length>=maxFiles){warnings.push('12 items selected. Remove one to add another.');break}
 try{
 const lower=file.name.toLowerCase(),photo=file.type.startsWith('image/')||/\.(jpg|jpeg|png|webp|heic|heif|avif|gif)$/.test(lower)
 const mime=photo?'image/jpeg':videoTypes.includes(file.type)?file.type:/\.mov$/.test(lower)?'video/quicktime':/\.(mp4|m4v)$/.test(lower)?'video/mp4':/\.webm$/.test(lower)?'video/webm':''
 if(!mime){warnings.push(file.name+' needs to be a photo or an MP4, MOV or WebM video.');continue}
 if(file.size>maxFileBytes){warnings.push(file.name+' exceeds 60 MB. Trim or resize it first.');continue}
 const blob=photo?await scaledPhoto(file):file
 if(!input.isConnected||!sheet.open)return
 if(blob.size<16)throw Error()
 if(selection.reduce((n,f)=>n+f.size,0)+blob.size>maxPostBytes){warnings.push(file.name+' would exceed 180 MB. Try a separate post.');continue}
 selection.push({blob,mime,size:blob.size,url:URL.createObjectURL(blob)})
 batchState=null
 }catch{warnings.push('Could not open '+file.name+'. Try another file.')}
 }
 if(input.isConnected&&sheet.open){choosing=false;drawSelection();$('error').textContent=warnings.join(' ')}
}
function extension(item){return ({'image/jpeg':'jpg','video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm'})[item.mime]}
function localURL(blob){
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Could not read file.'));reader.readAsDataURL(blob)})
}
async function sendPart(url,blob){
 for(let attempt=0;attempt<3;attempt++){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),90000)
 try{
 const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Trip':'1','X-Trip-Browser':tripBrowser()},body:blob,signal:controller.signal})
 if(res.ok&&res.headers.get('content-type')?.includes('application/json')&&(await res.json()).ok)return
 if(res.status>=400&&res.status<500&&res.status!==429){
 const msg=await res.json().catch(()=>({}))
 const err=Error(msg.error||'File rejected. Check your selection.')
 err.stop=true;throw err
 }
 }catch(e){if(e.stop)throw e}finally{clearTimeout(timer)}
 if(attempt<2)await new Promise(resolve=>setTimeout(resolve,600*(attempt+1)))
 }
 throw Error('Upload interrupted. Keep this window open and tap the post button again to resume.')
}
async function shareItems(a,f){
 insist(!choosing,'Wait for the previews to finish.')
 insist(a.kind!=='photo'||selection.length,'Choose a photo or video.')
 if(!selection.length){if(a.kind==='storytime')insist(a.text?.trim(),'Write a story or add photos and videos.');return update(a)}
 if(a.kind==='moment')insist(a.text?.trim(),'Write what happened first.')
 const submit=f.querySelector('.primary.wide'),label=submit.textContent
 uploading=true;drawSelection()
 f.querySelectorAll('textarea,select').forEach(el=>el.disabled=true)
 $('error').textContent=''
 submit.textContent='Uploading…'
 try{
 if(DEMO){
 a.attachments=[]
 for(const {blob,mime,size} of selection)a.attachments.push({mime,size,url:await localURL(blob)})
 }else{
 if(!batchState||Date.now()-batchState.time>5*3600000){
 const {batch}=await api('/media/start',{files:selection.map(({mime,size})=>({mime,size}))})
 batchState={batch,time:Date.now(),sent:0}
 }
 a.batch=batchState.batch
 const total=selection.reduce((n,f)=>n+f.size,0)
 let cursor=0
 for(const [i,item] of selection.entries()){
 for(let start=0,n=0;start<item.size;start+=chunkBytes,n++){
 const part=item.blob.slice(start,start+chunkBytes)
 cursor+=part.size
 if(cursor<=batchState.sent)continue
 const percent=Math.floor(100*batchState.sent/total)
 $('transfer').innerHTML=`Uploading ${i+1} of ${selection.length} · ${percent}%<progress max="${total}" value="${batchState.sent}"></progress>`
 await sendPart('/media/'+a.batch+'/'+i+'/'+n,part)
 batchState.sent=cursor
 }
 }
 }
 $('transfer').textContent='Posting to the crew…'
 await update(a)
 }finally{
 uploading=false
 submit.textContent=label
 f.querySelectorAll('textarea,select').forEach(el=>el.disabled=false)
 drawSelection()
 }
}
function postItems(p){return p.attachments?.length?p.attachments:p.photo?[{id:p.photo,mime:'image/jpeg',legacy:true,url:p.photo}]:[]}
function itemURL(item){return DEMO?item.url:(item.legacy?'/photo/':'/media/')+item.id}
function isVideo(item){return item.mime.startsWith('video/')}
function tileContent(item,url,alt){
 if(!isVideo(item))return `<img src="${esc(url)}" alt="${esc(alt)}" loading="lazy">`
 return `<video aria-hidden="true" playsinline muted preload="metadata" src="${esc(url)}#t=0.1"></video><span class="play-flag" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16"><path fill="currentColor" d="M3 1v14l12-7Z"/></svg></span>`
}
function mediaTile(p,item,i,extra=0){
 const label=(isVideo(item)?'Video':'Photo')+' by '+(user(p.by)?.name||'the crew')+', item '+(i+1)
 return btn('photo:'+p.id+':'+i,tileContent(item,itemURL(item),label)+(extra?`<span class="more-items">+${extra}</span>`:''),'media-tile',label+(extra?', '+extra+' more':''))
}
function collage(p){
 const items=postItems(p)
 if(!items.length)return ''
 return `<div class="collage count-${Math.min(items.length,4)}">${items.slice(0,4).map((item,i)=>mediaTile(p,item,i,i===3?items.length-4:0)).join('')}</div>`
}
function album(){
 const tiles=state.posts.flatMap(p=>postItems(p).map((item,i)=>mediaTile(p,item,i)))
 return `<div class="row media-bar"><strong>${tiles.length} ${tiles.length===1?'item':'items'}</strong>${btn('post:photo',icon('Plus',18)+' Photos & videos','sub')}</div>`+(tiles.length?`<div class="gallery media-roll">${tiles.join('')}</div>`:'<div class="panel empty">No photos or videos yet.</div>')
}
function viewer(p,index=0){
 if(!p)return
 const items=postItems(p),item=items[index]
 if(!item)return
 const video=isVideo(item),url=esc(itemURL(item)),many=items.length>1
 const jump=(delta,text)=>btn('photo:'+p.id+':'+((index+items.length+delta)%items.length),text,'sub')
 modal(user(p.by)?.name||'Crew media',`<div id="viewer">${video?`<video controls playsinline preload="metadata" class="full" src="${url}"></video>`:`<img class="full" src="${url}" alt="Crew photo ${index+1}">`}</div>
 ${many?`<div class="row viewer-steps">${jump(-1,'Previous')}<strong aria-live="polite">${index+1} / ${items.length}</strong>${jump(1,'Next')}</div>`:''}
 ${p.text?`<p>${esc(p.text)}</p>`:''}
 <div class="flex tail"><a class="sub route" download="Scout-${p.id}-${index+1}.${extension(item)}" href="${url}">${icon('Download',17)} Save ${video?'video':'photo'}</a>${p.mine||me().host?btn('delete:'+p.id,many?'Remove post':'Remove','sub'):''}</div>`)
 const el=$('viewer')
 if(!many||!el)return
 let x,y
 el.ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY}
 el.ontouchend=e=>{const t=e.changedTouches[0],dx=t.clientX-x;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(t.clientY-y)*1.5)viewer(p,(index+items.length+(dx<0?1:-1))%items.length)}
}
