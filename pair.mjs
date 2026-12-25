import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const [email,first,last,base]=process.argv.slice(2)
if(!/^[\w.+-]+@[\w.-]+$/.test(email)||!first||!last)throw Error('Supply email, first and last names')
const secret=name=>readFileSync('relay/.private/'+name+'.txt','utf8').trim()
const profile={email:email.toLowerCase(),first,last}
writeFileSync('extension/config.js','export const key='+JSON.stringify(secret('agent'))+',profile='+JSON.stringify(profile))
mkdirSync('local',{recursive:true})
for(const [label,url] of Object.entries({Local:'http://127.0.0.1:45172',Remote:base})){
 if(!url)continue
 if(label==='Remote'&&!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url))throw Error('Invalid tunnel address')
 writeFileSync('local/'+label+'.url','[InternetShortcut]\r\nURL='+url+'/#'+secret('owner')+'\r\n')
 writeFileSync('local/'+label+'-link.txt',url+'/#'+secret('owner'))
}
