export const wait=ms=>new Promise(r=>setTimeout(r,ms))
export async function until(fn,ms,error){
  const end=Date.now()+ms
  do{
    const result=await fn()
    if(result)return result
    await wait(950)
  }while(Date.now()<end)
  throw Error(error)
}
export async function run(tabId,func,...args){
  try{
    return (await chrome.scripting.executeScript({target:{tabId},func,args}))[0]?.result
  }catch{return null}
}
export function settings(){
  if(location.origin!=='https://www.turnitin.com'||location.pathname!=='/t_custom_search.asp')return false
  const all=[...document.querySelectorAll('input[type=checkbox]')]
  const sel=document.querySelector('#submit_papers_to')
  const option=[...(sel?.options||[])].find(o=>o.text.trim().toLowerCase()==='no repository')
  const ready=()=>all.length===4&&all.every(x=>x.name==='compare_to_database'&&!x.disabled)&&
    ['Search the internet','Search student papers','Search periodicals','Search the Higher Education Commission Pakistan'].every(x=>document.body.innerText.includes(x))
  if(!ready()||!option||option.disabled||sel.disabled)return false
  all.forEach(x=>{if(!x.checked)x.click()})
  sel.value=option.value
  sel.dispatchEvent(new Event('change',{bubbles:true}))
  const button=[...document.querySelectorAll('button,input[type=submit]')].find(x=>
    (x.innerText||x.value||'').trim().toLowerCase()==='submit'&&x.offsetWidth)
  if(!button||button.disabled||!ready()||!all.every(x=>x.checked&&x.isConnected)||
    !sel.isConnected||sel.selectedOptions[0]!==option||option.text.trim().toLowerCase()!=='no repository')return false
  button.click()
  return true
}
function step(action,arg){
  if(location.origin!=='https://www.turnitin.com')return
  const find=s=>document.querySelector(s)
  const link=name=>[...document.links].find(x=>x.innerText.trim()===name)
  const click=x=>{if(x&&x.offsetWidth&&!x.disabled){x.click();return true}}
  if(action==='home')return click(link('User Info'))
  if(action==='account'&&location.pathname==='/user_info.asp'){
    if(!document.body.innerText.toLowerCase().split(/\s+/).includes(arg.toLowerCase()))return 'wrong'
    return click(link('Quick Submit'))
  }
  if(action==='begin'&&location.pathname==='/t_inbox.asp'&&location.search.includes('aid=quicksubmit'))return click(link('Submit'))
  if(action==='settings')return !!find('#submit_papers_to')
  if(action==='form')return location.pathname==='/t_submit.asp'&&!!find('#selected-file')&&!!find('#author_first')
  if(location.pathname!=='/t_submit.asp')return
  if(action==='fill'){
    for(const [id,value] of Object.entries({author_first:arg.first,author_last:arg.last,title:arg.title})){
      const el=find('#'+id)
      el.value=value
      el.dispatchEvent(new Event('input',{bubbles:true}))
      el.dispatchEvent(new Event('change',{bubbles:true}))
      if(el.value!==value)return false
    }
    const file=new DataTransfer()
    file.items.add(new File([Uint8Array.fromBase64(arg.pdf)],arg.title+'.pdf',{type:'application/pdf'}))
    const input=find('#selected-file')
    input.files=file.files
    input.dispatchEvent(new Event('change',{bubbles:true}))
    return input.files.length===1
  }
  if(action==='upload'&&find('#title')?.value===arg)return click(find('#upload-btn'))
  if(action==='confirm'&&(find('#title')?.value===arg||document.body.innerText.includes(arg)))return click(find('#confirm-btn'))
  if(action==='return')return click(find('#close-btn'))
}
export async function submit(profile,title,pdf,progress,login){
  const {id}=await chrome.tabs.create({url:'https://www.turnitin.com/t_home.asp?lang=en_us'})
  const act=(a,arg)=>run(id,step,a,arg)
  const trigger=(a,arg,ms=30000)=>until(()=>act(a,arg),ms,'Check Turnitin in Edge ('+a+'). Check the inbox before retrying.')
  await login(id)
  await trigger('home',null,300000)
  if(await trigger('account',profile.email)==='wrong')throw Error('Account mismatch. Check User Info in Edge.')
  await trigger('begin')
  await trigger('settings')
  if(!await run(id,settings))throw Error('Stopped before upload. Could not verify all four sources and No Repository.')
  await trigger('form')
  await progress('Four sources selected · No Repository verified · Uploading '+title)
  if(!await act('fill',{...profile,title,pdf}))throw Error('Could not attach the PDF. Inspect Edge.')
  await trigger('upload',title)
  await trigger('confirm',title,120000)
  await progress('Confirmation clicked for '+title+'. Waiting for Turnitin receipt.')
  await trigger('return',null,90000)
  await until(async()=>new URL((await chrome.tabs.get(id)).url).pathname==='/t_inbox.asp',30000,'Check the receipt in Edge.')
  return id
}
