import {createHash} from 'node:crypto'
import {preview} from './preview.mjs'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
const txt=n=>read('src/'+n,'utf8')
const style=txt('style.css').replace(/stickers\.webp|app-180\.png/g,n=>'data:image/'+(n.endsWith('.png')?'png':'webp')+';base64,'+read('src/'+n).toString('base64'))
const icons=Object.fromEntries([180,192,512].map(n=>['/app-'+n+'.png',read('src/app-'+n+'.png').toString('base64')]))
function page(demo,committee=false,installable=false){
 const desk=committee?'const operatorData={tasks:[],flights:[],menus:[]};':txt('organizer.js')
 const phone=committee?txt('phone.js').split('function hostHub(')[0]:txt('phone.js')
 const js='const DEMO='+demo+', COMMITTEE='+committee+', INSTALLABLE='+installable+', ICONS='+txt('icons.json')+';\n'+(demo?desk+'\n':'')+txt('core.js')+'\n/*TRIP_THEME*/\n'+txt('setup.js')+'\n'+phone+'\n'+txt('gallery.js')+'\n'+txt('play.js')+'\n'+txt('ui.js')
 return txt('frame.html').replace('__INITIAL__',()=>demo?preview(committee):'<div class="empty" id="preview-note">Connecting to the shared trip…</div>').replace('<!--manifest-->',installable?'<link rel="manifest" href="./manifest.webmanifest"><link rel="icon" href="./app-192.png"><link rel="apple-touch-icon" href="./app-180.png"><meta name="apple-mobile-web-app-capable" content="yes">':demo?'':'<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials"><link rel="icon" href="/app-192.png"><link rel="apple-touch-icon" href="/app-180.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Pura Viagra">').replace('__STYLE__',()=>style).replace('__JS__',()=>js)
}
mkdirSync('worker',{recursive:true})
mkdirSync('outputs',{recursive:true})
write('outputs/Pura-Viagra.html',page(true))
const template=page(false)
const release=createHash('sha256').update(template).update(txt('sw.js')).digest('hex').slice(0,16)
write('worker/index.js','const release='+JSON.stringify(release)+';\n'+txt('organizer.js')+'\n'+txt('core.js')+'\nconst images='+JSON.stringify(icons)+', html='+JSON.stringify(template.replace('__PURA_RELEASE__',release))+', sw='+JSON.stringify(txt('sw.js'))+';\n'+txt('uploads.js')+'\n'+txt('profile.js')+'\n'+txt('server.js'))
import('./crew.mjs').catch(e=>{console.error(e);process.exitCode=1})

write('outputs/Pura-Committee.html',page(true,true))
const folder='outputs/committee/'
mkdirSync(folder,{recursive:true})
write(folder+'index.html',page(true,true,true))
for(const [file,data] of Object.entries(icons))write(folder+file.slice(1),Buffer.from(data,'base64'))
write(folder+'manifest.webmanifest',JSON.stringify({name:'Pura Viagra',short_name:'Pura Viagra',display:'standalone',scope:'./',start_url:'./',theme_color:'#082f30',background_color:'#faf8f1',icons:[192,512].map(n=>({src:'./app-'+n+'.png',sizes:n+'x'+n,type:'image/png'}))}))
write(folder+'sw.js',txt('committee-sw.js'))
