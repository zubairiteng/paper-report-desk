import test from 'node:test'
import assert from 'node:assert/strict'
import {relay} from './server.mjs'

test('Owner permissions, one-shot claims, expiry and PDF isolation',async t=>{
  let time=1000
  const owner='sample-owner',agent='sample-agent'
  const server=relay({agent,owner,now:()=>time})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const get=async(token,path,expected=200,body,extra={})=>{
    const result=await fetch('http://127.0.0.1:'+server.address().port+'/'+path,{
      method:body===null?'DELETE':body?'POST':'GET',body,
      headers:{Authorization:'Bearer '+token,'X-Filename':'sample.pdf',...extra}
    })
    assert.equal(result.status,expected,path)
    return result.headers.get('content-type').includes('json')?result.json():result.text()
  }
  const pdf='%PDF-1.5\nsample\n%%EOF'
  await get('wrong','status',401)
  await get(owner,'claim',404)
  await get(agent,'claim',401,undefined,{'CF-Ray':'public'})
  await get(owner,'upload',503,pdf)
  assert.deepEqual(await get(agent,'claim'),{})
  await get(owner,'upload',422,'fake')
  const {id}=await get(owner,'upload',201,pdf)
  await get(owner,'upload',409,pdf)
  await get(agent,'paper/'+id,404)
  assert.deepEqual(await get(agent,'claim'),{id,name:'sample.pdf'})
  assert.deepEqual(await get(agent,'claim'),{})
  assert.equal(await get(agent,'paper/'+id),pdf)
  await get(owner,'paper/'+id,404)
  await get(owner,'job/'+id,409,null)
  await get(owner,'progress/'+id,404,'fake')
  await get(agent,'progress/'+id,200,'busy')
  await get(agent,'similarity/'+id,200,pdf+'1')
  await get(agent,'ai/'+id,409,pdf+'1')
  await get(agent,'ai/'+id,200,pdf+'2')
  await get(agent,'finish/'+id,200,'complete')
  assert.equal((await get(owner,'status')).job.done,true)
  await get(agent,'paper/'+id,404)
  assert.equal(await get(owner,'ai/'+id),pdf+'2')
  assert.equal(await get(owner,'similarity/'+id),pdf+'1')
  time+=3600001
  assert.equal((await get(owner,'status')).job,null)
  await get(owner,'ai/'+id,404)
  await get(agent,'claim')
  const next=await get(owner,'upload',201,pdf)
  await get(owner,'job/'+next.id,200,null)
  assert.deepEqual(await get(agent,'claim'),{})
})
