import {spawn} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
const origin='http://127.0.0.1:45172'
const child=(exe,args)=>spawn(exe,args,{windowsHide:true,stdio:['ignore','inherit','pipe']})
mkdirSync('local',{recursive:true})
const server=child(process.execPath,['relay/server.mjs'])
server.stderr.pipe(process.stderr)
server.on('exit',()=>process.exit(1))
for(let i=0;i<40;i++){
 await wait(250)
 if(await fetch(origin).then(r=>r.ok).catch(()=>false))break
}
if(!existsSync('extension/config.js')){
 console.error('Run node pair.mjs email first last in another terminal, then load the extension.')
}
const tunnel=child('cloudflared',['tunnel','--no-autoupdate','--protocol','http2','--url',origin])
let saved=false
tunnel.stderr.on('data',chunk=>{
 const url=chunk.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0]
 if(!url||saved)return
 const link=url+'/#'+readFileSync('relay/.private/owner.txt','utf8').trim()
 writeFileSync('local/Remote-link.txt',link)
 writeFileSync('local/Remote.url','[InternetShortcut]\r\nURL='+link+'\r\n')
 saved=true
 console.log('Open local/Remote.url or copy the private link from local/Remote-link.txt. Keep this window open.')
})
tunnel.on('error',()=>console.error('Install cloudflared for remote use.'))
tunnel.on('exit',()=>console.error('Remote access stopped. Local access remains available.'))
process.on('exit',()=>{tunnel.kill();server.kill()})
process.on('SIGINT',()=>process.exit())
