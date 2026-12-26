import {randomUUID,createHmac,timingSafeEqual} from 'node:crypto'
import {transaction,fail} from './db.mjs'
export function subscribe(provider){
 return transaction(async q=>(await q('INSERT INTO payment(id,provider) VALUES($1,$2) RETURNING *',[randomUUID(),provider]))[0])
}
export function sign(raw){
 if(!process.env.WEBHOOK_SECRET) fail('Missing webhook configuration',503)
 return createHmac('sha256',process.env.WEBHOOK_SECRET).update(raw).digest('hex')
}
export function webhook(raw,signature){
 const expected=sign(raw)
 if(!/^[a-f0-9]{64}$/.test(signature)||!timingSafeEqual(Buffer.from(expected),Buffer.from(signature))) fail('Invalid signature',401)
 let data
 try{data=JSON.parse(raw)}catch{fail('Invalid JSON')}
 const {id,payment,status}=data||{}
 if(!['success','failed'].includes(status)||![id,payment].every(v=>/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v))) fail('Invalid event')
 return transaction(async q=>{
  const [p]=await q('SELECT * FROM payment WHERE id=$1',[payment])
  if(!p) fail('Unknown payment',404)
  if(!(await q('INSERT INTO event VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[id,payment,status])).length)
   return {ignored:'Duplicate event'}
  if(p.status!=='pending') return {ignored:'Payment already finalized'}
  await q('UPDATE payment SET status=$2 WHERE id=$1',[payment,status])
  if(status==='success') await q('UPDATE provider SET active=true,used=0 WHERE id=$1',[p.provider])
  return {status}
 })
}
