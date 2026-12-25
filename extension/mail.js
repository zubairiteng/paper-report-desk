import {run,wait,until} from './flow.js'
const inbox=email=>'https://mail.google.com/mail/u/?authuser='+encodeURIComponent(email)
export async function login(tab,email,permission){
 const start=Math.floor(Date.now()/1000)
 const state=await until(()=>run(tab,email=>{
   if(location.origin!=='https://www.turnitin.com')return
   if(document.querySelector('a[href*="user_info.asp"]'))return 'home'
   const user=document.querySelector('input[type=email],input[name=email]')
   if(user?.value.toLowerCase()===email&&document.querySelector('input[type=password]:autofill')){
     const submit=user.form?.querySelector('[type=submit]')
     if(submit){submit.click();return 'login'}
   }
   if(/passcode|verification code/i.test(document.body.innerText))return 'otp'
 },email),120000,'Sign in to Turnitin in Edge.').catch(()=>null)
 if(!['login','otp'].includes(state)||!await chrome.permissions.contains(permission))return
 const challenge=await until(()=>run(tab,()=>{
   if(document.querySelector('a[href*="user_info.asp"]'))return 'done'
   if(location.origin==='https://www.turnitin.com'&&/passcode|verification code/i.test(document.body.innerText))return 'otp'
 }),45000,'').catch(()=>null)
 if(challenge!=='otp')return
 const url=inbox(email)+'#search/'+encodeURIComponent('from:(turnitin.com) subject:"Your login passcode" after:'+start)
 const mail=await chrome.tabs.create({url})
 for(let i=0;i<12;i++){
   await wait(3500)
   const value=await run(mail.id,email=>{
     if(location.origin!=='https://mail.google.com'||!document.title.toLowerCase().includes(email))return
     const rows=[...document.querySelectorAll('tr')].filter(r=>r.offsetWidth&&r.innerText.includes('Your login passcode')&&
       [...r.querySelectorAll('[email]')].some(x=>/@turnitin\.com$/i.test(x.getAttribute('email'))))
     if(rows.length!==1)return
     const codes=rows[0].innerText.match(/\b\d{6}\b/g)
     return codes?.length===1?codes[0]:null
   },email)
   if(!value){if(i%3===2)await chrome.tabs.reload(mail.id);continue}
   await run(tab,(value,email)=>{
     if(location.origin!=='https://www.turnitin.com'||!document.body.innerText.toLowerCase().includes(email)||
       !/passcode|verification code/i.test(document.body.innerText))return
     const field=document.querySelector('input[autocomplete=one-time-code],input[name*=passcode],input[name=code]')
     if(!field)return
     field.value=value
     field.dispatchEvent(new Event('input',{bubbles:true}))
     field.form?.querySelector('[type=submit]')?.click()
   },value,email)
   break
 }
}
export async function deliver(email,name,title,files){
 if(files.ai.size+files.similarity.size>23500000)throw Error('Attachments too large')
 const subject='Paper reports • '+title
 const body='Document: '+name+'\nSubmission: '+title+'\nAttached are your Similarity and AI writing reports.'
 const url=inbox(email)+'&view=cm&fs=1&'+new URLSearchParams({to:email,su:subject,body})
 const {id}=await chrome.tabs.create({url})
 function compose(email,subject,action,data){
   if(location.origin!=='https://mail.google.com'||!document.title.toLowerCase().includes(email))return
   if(action==='sent')return /Message sent/i.test(document.querySelector('[role=alert]')?.innerText||'')
   if(document.querySelector('input[name=subjectbox]')?.value!==subject)return
   const editor=document.querySelector('[contenteditable=true][role=textbox]')
   if(!editor)return
   if(action==='attach'){
     const transfer=new DataTransfer()
     for(const [k,v] of Object.entries(data))transfer.items.add(new File([Uint8Array.fromBase64(v)],k+'.pdf',{type:'application/pdf'}))
     editor.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}))
     return true
   }
   const recipients=[...document.querySelectorAll('[data-hovercard-id],input[name=to],input[name=cc],input[name=bcc]')]
     .map(x=>x.getAttribute('data-hovercard-id')||x.value).filter(x=>x?.includes('@'))
   if(!recipients.length||!recipients.every(x=>x.toLowerCase()===email))return
   if(document.querySelector('[role=progressbar]')||!['ai.pdf','similarity.pdf'].every(f=>document.body.innerText.includes(f)))return
   const send=[...document.querySelectorAll('[role=button]')].filter(x=>x.innerText.trim()==='Send'&&x.offsetWidth)
   if(send.length!==1)return
   send[0].click()
   return true
 }
 const data={}
 for(const [k,v] of Object.entries(files))data[k]=new Uint8Array(await v.arrayBuffer()).toBase64()
 await until(()=>run(id,compose,email,subject,'attach',data),20000,'Draft unavailable')
 await wait(6000)
 await until(()=>run(id,compose,email,subject,'send'),45000,'Review draft')
 await until(()=>run(id,compose,email,subject,'sent'),10000,'Check sent mail')
}
