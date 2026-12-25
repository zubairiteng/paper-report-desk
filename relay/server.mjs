import {createServer} from 'node:http'
import {randomBytes, randomUUID, timingSafeEqual} from 'node:crypto'
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'

const assets = new Map([
  ['/', ['text/html', 'index.html']],
  ['/app.js', ['text/javascript', 'app.js']],
  ['/style.css', ['text/css', 'style.css']]
].map(([route,[type,file]])=>[route,[type,readFileSync(new URL(file,import.meta.url))]]))

function secret(role) {
  const dir = new URL('.private/',import.meta.url)
  mkdirSync(dir,{recursive:true,mode:0o700})
  const file = new URL(role+'.txt',dir)
  try { writeFileSync(file,randomBytes(32).toString('base64url'),{mode:0o600,flag:'wx'}) }
  catch(error){ if(error.code!=='EEXIST') throw error }
  const key = readFileSync(file,'utf8').trim()
  if(!/^[A-Za-z0-9_-]{43}$/.test(key)) throw Error('Invalid local pairing file')
  return key
}

const minute=60000
function fail(status,message){ throw Object.assign(new Error(message),{status}) }
function matches(auth,key){
  const value = Buffer.from(auth||''), target = Buffer.from('Bearer '+key)
  return value.length===target.length && timingSafeEqual(value,target)
}

async function read(req,limit,pdf=false){
  if(Number(req.headers['content-length'])>limit) fail(413,'File too large')
  let size=0
  const chunks=[]
  for await(const chunk of req.iterator({destroyOnReturn:false})){
    if((size+=chunk.length)>limit) fail(413,'File too large')
    chunks.push(chunk)
  }
  const data=Buffer.concat(chunks)
  if(!size) fail(400,'Empty request')
  if(!pdf) return data.toString().trim().replace(/[\x00-\x1f]/g,' ')
  if(!data.subarray(0,5).equals(Buffer.from('%PDF-')) || !data.subarray(-2048).includes('%%EOF'))
    fail(422,'Choose a complete PDF')
  return data
}

export function relay({agent,owner,now=Date.now}){
  if(!owner||!agent||agent===owner) throw Error('Distinct credentials required')
  let job, heartbeat=-Infinity, writing=false
  let starts=[]
  function expire(){ if(job && now()>=job.expires) job=undefined }
  const timer=setInterval(expire,10000).unref()
  const server=createServer({requestTimeout:120000,headersTimeout:15000},async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'")
    const send=(body,status=200,type='application/json')=>{
      res.writeHead(status,{'Content-Type':type})
      res.end(Buffer.isBuffer(body)?body:JSON.stringify(body))
    }
    const {method,url,headers}=req
    try{
      expire()
      if(method==='GET' && assets.has(url)){
        const [type,data]=assets.get(url)
        return send(data,200,type)
      }
      const local = headers.host==='127.0.0.1:'+server.address().port &&
        !['cf-ray','cf-connecting-ip','x-forwarded-for','forwarded'].some(k=>k in headers)
      const worker=local && matches(headers.authorization,agent)
      if(!worker && !matches(headers.authorization,owner)) fail(401,'Use your private link or access key.')
      const online=now()-heartbeat<90000
      if(!worker && method==='GET' && url==='/status'){
        const item = job && {
          id:job.id,name:job.name,message:job.message,expires:job.expires,
          claimed:job.claimed,done:job.done,similarity:!!job.similarity,ai:!!job.ai
        }
        return send({online,job:item||null})
      }
      if(worker && method==='GET' && url==='/claim'){
        heartbeat=now()
        if(!job || job.claimed) return send({})
        job.claimed=true
        job.message='Connected to Edge. Checking Turnitin settings…'
        return send({id:job.id,name:job.name})
      }
      if(!worker && method==='POST' && url==='/upload'){
        if(job||writing) fail(409,'A paper is already on the desk.')
        starts=starts.filter(t=>t>now()-24*60*minute)
        if(starts.length>=25) fail(429,'Daily upload limit reached.')
        if(!online) fail(503,'Open the agent in Edge first.')
        let name
        try { name=decodeURIComponent(headers['x-filename']||'') } catch {}
        if(!name || !/\.pdf$/i.test(name) || name.length>200 || /[/\\\x00-\x1f]/.test(name))
          fail(400,'Choose a PDF with a shorter, valid filename.')
        writing=true
        try{
          const paper=await read(req,25000000,true)
          job={id:randomUUID(),name,paper,claimed:false,done:false,message:'Waiting for Edge…',expires:now()+90*minute}
          starts.push(now())
          return send({id:job.id},201)
        }finally{writing=false}
      }
      const [,kind,id]=url.match(/^\/(paper|progress|similarity|ai|finish|job)\/([0-9a-f-]+)$/)||[]
      const current=job
      if(!current || id!==current.id) fail(404,'Paper unavailable or expired.')
      const report=kind==='similarity'||kind==='ai'
      if(!worker && method==='DELETE' && kind==='job'){
        if(current.claimed&&!current.done) fail(409,'A submission is in progress.')
        job=undefined
        return send({})
      }
      if(method==='GET' && ((worker && kind==='paper' && current.claimed && !current.done)||(!worker&&report)) && current[kind]){
        res.setHeader('Content-Disposition','attachment; filename="'+kind+'.pdf"')
        return send(current[kind],200,'application/pdf')
      }
      if(worker && method==='POST' && current.claimed && !current.done && (report||kind==='progress'||kind==='finish')){
        if(writing) fail(409,'Write in progress')
        writing=true
        try{
          const data=await read(req,report?60000000:2048,report)
          expire()
          if(job!==current) fail(404,'Paper expired.')
          heartbeat=now()
          if(report){
            if(current[kind]&&!current[kind].equals(data)) fail(409,'Report already stored.')
            if(current[kind==='ai'?'similarity':'ai']?.equals(data)) fail(409,'Duplicate report.')
            current[kind]=data
          }else{
            current.message=data
            if(kind==='finish'){
              current.done=true
              current.paper=undefined
              current.expires=now()+60*minute
            }
          }
          return send({})
        }finally{writing=false}
      }
      fail(404,'Unavailable')
    }catch(error){
      if(!req.complete){ res.setHeader('Connection','close'); req.resume() }
      send({error:error.status?error.message:'Request failed'},error.status||500)
    }
  })
  server.on('close',()=>clearInterval(timer))
  return server
}

if(import.meta.main){
  relay({agent:secret('agent'),owner:secret('owner')}).listen(45172,'127.0.0.1',()=>{
    console.log('Paper Report Desk listening on http://127.0.0.1:45172')
  })
}
