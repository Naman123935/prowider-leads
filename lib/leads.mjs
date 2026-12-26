import {transaction,fail} from './db.mjs'
async function allocate(q,{id,service}){
 const [{required,rotating,pos}] = await q('SELECT * FROM service WHERE id=$1',[service])
 const providers = await q('SELECT * FROM provider')
 const blocked = n=>{
  const p=providers.find(x=>x.id===n)
  return !p.active?'inactive':p.used>=10?'at quota':null
 }
 async function pending(reason){
  await q('UPDATE lead SET reason=$2 WHERE id=$1',[id,reason])
  return {id,reason}
 }
 for(const n of required) if(blocked(n)) return pending('Provider '+n+' is '+blocked(n))
 const selected=[...required]
 let cursor=pos
 for(let i=0;i<rotating.length && selected.length<3;i++){
  const n=rotating[cursor]
  cursor=(cursor+1)%rotating.length
  if(!blocked(n)) selected.push(n)
 }
 if(selected.length!==3) return pending('Insufficient rotating providers with capacity')
 await q('UPDATE service SET pos=$2 WHERE id=$1',[service,cursor])
 await q('UPDATE provider SET used=used+1 WHERE id=ANY($1)',[selected])
 await q('INSERT INTO assignment(provider,lead) SELECT unnest($1::int[]),$2',[selected,id])
 await q('UPDATE lead SET reason=NULL WHERE id=$1',[id])
 return {id,selected}
}

// Simulated email transport runs after commit. A failed transport leaves durable work.
export function deliver(id,simulate=false){
 return transaction(q=>q(`UPDATE assignment SET attempts=attempts+1,notification=$2
 WHERE (lead=$1 OR $1 IS NULL) AND notification!='sent' RETURNING lead`,
 [id,simulate?'failed: simulated email outage':'sent']))
}
export async function submit(body,simulate=false){
 const {name,mobile,city,details,service}=body
 if(![name,city,details,mobile].every(x=>typeof x==='string' && x.trim()) ||
 name.length>80 || city.length>80 || details.length>1200 || !/^\d{10}$/.test(mobile) ||
 ![1,2,3].includes(service)) fail('Enter all fields, a 10-digit mobile and a valid service.')
 const result=await transaction(async q=>{
  const [lead]=await q('INSERT INTO lead(name,mobile,city,details,service) VALUES($1,$2,$3,$4,$5) RETURNING *',
   [name.trim(),mobile,city.trim(),details.trim(),service])
  return allocate(q,lead)
 })
 if(result.selected) await deliver(result.id,simulate).catch(()=>{})
 return result
}
export async function retry(){
 const ids=await transaction(async q=>{
  const done=[]
  for(const lead of await q('SELECT * FROM lead WHERE reason IS NOT NULL ORDER BY id LIMIT 200')){
   if((await allocate(q,lead)).selected) done.push(lead.id)
  }
  return done
 })
 return {allocated:ids.length,notifications:(await deliver(null)).length}
}
