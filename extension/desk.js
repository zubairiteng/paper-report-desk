import {wait,submit} from './flow.js'
import {collect} from './reports.js'
import {login,deliver} from './mail.js'
import {key,profile} from './config.js'
const el=id=>document.getElementById(id)
const show=text=>el('state').textContent=text
const gmail={origins:['https://mail.google.com/*']}
el('identity').textContent=profile.email
async function sync(){
 const enabled=await chrome.permissions.contains(gmail)
 el('mail').textContent=enabled?'Disable Gmail':'Enable Gmail'
 el('mailStatus').textContent=enabled?'Login code lookup and report email enabled for this address.':'Optional · Allow Gmail for login codes and report delivery to this address.'
 el('mail').onclick=async()=>{await (enabled?chrome.permissions.remove(gmail):chrome.permissions.request(gmail));sync()}
}
sync()
async function api(path,body){
 const r=await fetch('http://127.0.0.1:45172/'+path,{headers:{Authorization:'Bearer '+key},redirect:'error',method:body?'POST':'GET',body})
 if(!r.ok)throw Error('Desk request failed ('+r.status+')')
 return r
}
async function processJob({id,name}){
 const title='Desk-'+id.slice(0,12)
 let stop=false,files={},busy=false
 const progress=async msg=>{show(title+' · '+msg);await api('progress/'+id,title+' · '+msg)}
 const save=async(kind,file)=>{
   while(busy)await wait(250)
   if(stop||files[kind])return
   busy=true
   try{
     await api(kind+'/'+id,file)
     files[kind]=file
     el(kind).disabled=true
   }finally{busy=false}
 }
 el('finish').onclick=()=>{if(!busy)stop=true}
 for(const kind of ['similarity','ai']){
   const input=el(kind)
   input.disabled=false
   input.value=''
   input.onchange=()=>{if(input.files[0])save(kind,input.files[0]).catch(e=>show(e.message))}
 }
 let message
 try{
   await progress('Checking your signed-in Turnitin account. Complete any login prompt in Edge.')
   const bytes=new Uint8Array(await (await api('paper/'+id)).arrayBuffer())
   const inbox=await submit(profile,title,bytes.toBase64(),progress,tab=>login(tab,profile.email,gmail))
   el('manual').hidden=false
   const complete=()=>stop||!!(files.ai&&files.similarity)
   try{await collect(inbox,title,progress,save,complete)}
   catch(e){await progress(e.message)}
   if(!complete()){
     await progress('Use the Edge controller to import remaining PDFs within 20 minutes. Do not resubmit.')
     const end=Date.now()+1200000
     while(!complete()&&Date.now()<end)await wait(1500)
   }
   el('manual').hidden=true
   message='Check the available files. Missing reports must be retrieved in Turnitin. Do not resubmit.'
   if(files.similarity&&files.ai){
     message='Both reports ready.'
     if(await chrome.permissions.contains(gmail)){
       await progress('Both reports ready. Preparing Gmail delivery.')
       try{await deliver(profile.email,name,title,files);message+=' Gmail confirmed sending.'}
       catch{message+=' Email not confirmed. Check Gmail drafts and Sent.'}
     }
   }
 }catch(e){message=e.message}
 finally{el('manual').hidden=true}
 show(title+' · '+message)
 await api('finish/'+id,title+' · '+message)
}
navigator.locks.request('report-worker',{ifAvailable:true},async lock=>{
 if(!lock)return show('Another controller tab is already running.')
 let status=''
 while(true){
   try{
     const job=await (await api('claim')).json()
     if(!status)show('Connected · Waiting for your PDF')
     status='online'
     if(job.id)await processJob(job)
   }catch{status='';show('Connection interrupted. Check the local relay and your Turnitin inbox before retrying.')}
   await wait(4000)
 }
})
