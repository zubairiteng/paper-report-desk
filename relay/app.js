const el=id=>document.getElementById(id)
let token=location.hash.slice(1)||sessionStorage.getItem('owner')
if(location.hash) history.replaceState(null,'','/')
let file, job, online=false, busy=false, polling=false
function lock(){
  token=''
  sessionStorage.removeItem('owner')
  location.replace('/')
}
el('lock').onclick=lock
async function api(url,options={}){
  const response=await fetch(url,{...options,headers:{...options.headers,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(120000)})
  if(!response.ok){
    if(response.status===401){ token='';sessionStorage.removeItem('owner');show(false) }
    const detail=await response.json().catch(()=>({}))
    throw Error(detail.error||'Relay unavailable. Reconnect to the PC.')
  }
  return response
}
function show(open){
  el('auth').hidden=open
  el('desk').hidden=el('lock').hidden=!open
  el('signal').textContent=open?(online?'Edge connected':'Edge offline'):'Locked'
  el('signal').classList.toggle('live',open&&online)
}
function controls(){
  el('submit').disabled=busy||!file||!online
  el('file').disabled=busy
  el('filename').textContent=file?.name||'Choose a PDF or drop it here'
  el('help').textContent=busy?'Working…':online?'':'Keep the PC awake and open the agent in Edge.'
}
function render(data){
  if(job&&!data.job) el('error').textContent='The paper expired or the relay restarted. Check Quick Submit before sending again.'
  ;({job,online}=data)
  show(true)
  controls()
  el('choose').hidden=!!job
  el('results').hidden=!job
  el('title').textContent=job?(job.done?'Report summary':'Checking your paper'):'Check a paper'
  if(!job)return
  el('paper').textContent=job.name
  el('progress').textContent=job.message
  for(const kind of ['similarity','ai']){
    el(kind).disabled=!job[kind]
    el(kind).textContent=job[kind]?'Download PDF':job.done?'Unavailable':'Waiting'
  }
  el('expires').textContent='Available until '+new Date(job.expires).toLocaleTimeString()+'.'
  el('clear').hidden=job.claimed&&!job.done
  el('clear').textContent=job.done?'Clear reports and start again':'Cancel queued upload'
}
async function poll(){
  if(polling||busy)return
  if(!token)return show(false)
  polling=true
  try{
    const data=await (await api('/status',{signal:AbortSignal.timeout(9000)})).json()
    if(!busy){
      sessionStorage.setItem('owner',token)
      render(data)
    }
  }catch(e){
    online=false
    controls()
    if(token)el('signal').textContent='Reconnecting…'
    else el('error').textContent=e.message
  }finally{polling=false}
}
el('unlock').onsubmit=e=>{
  e.preventDefault()
  token=el('key').value.trim()
  el('key').value=''
  el('error').textContent=''
  poll()
}
function select(files){
  if(busy)return
  file=files.length===1 && /\.pdf$/i.test(files[0].name) && files[0].size<=25000000?files[0]:null
  el('error').textContent=file?'':'Select one PDF up to 25 MB.'
  controls()
}
el('file').onchange=e=>select(e.target.files)
for(const event of ['dragover','dragleave','drop'])el('drop').addEventListener(event,e=>{
  e.preventDefault()
  el('drop').classList.toggle('drag',event==='dragover')
  if(event==='drop')select(e.dataTransfer.files)
})
async function act(fn){
  if(busy)return
  busy=true
  controls()
  el('error').textContent=''
  try{await fn()}
  catch(e){el('error').textContent=e.message}
  finally{busy=false;controls();poll()}
}
el('submit').onclick=()=>act(async()=>{
  const pending=file
  file=null
  el('file').value=''
  await api('/upload',{method:'POST',headers:{'X-Filename':encodeURIComponent(pending.name)},body:pending})
})
el('clear').onclick=()=>act(async()=>{
  if(!confirm('Remove this paper and any reports from the relay?'))return
  await api('/job/'+job.id,{method:'DELETE'})
  job=null
})
for(const kind of ['similarity','ai'])el(kind).onclick=()=>act(async()=>{
  const response=await api('/'+kind+'/'+job.id)
  const a=document.createElement('a')
  a.download=job.name.slice(0,-4)+'-'+kind+'.pdf'
  a.href=URL.createObjectURL(await response.blob())
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
})
poll()
setInterval(()=>{if(token)poll()},5000)
