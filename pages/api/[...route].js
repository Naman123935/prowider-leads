import {randomUUID,randomInt} from 'node:crypto'
import {query,transaction,fail} from '../../lib/db.mjs'
import {submit,retry} from '../../lib/leads.mjs'
import {subscribe,webhook,sign} from '../../lib/payment.mjs'
export const config={api:{bodyParser:false}}

async function overview({search='',service=0,page=1,provider=1}){
 const providers=await query(`SELECT p.id,active,CASE WHEN month_key=to_char(now() at time zone 'UTC','YYYY-MM') THEN used ELSE 0 END used,
 ARRAY(SELECT id FROM service WHERE p.id=ANY(required||rotating) ORDER BY id) services,
 (SELECT count(*)::int FROM assignment WHERE provider=p.id) total FROM provider p ORDER BY id`)
 const leads=await query(`SELECT l.*,a.received,count(*) over() AS matches FROM assignment a JOIN lead l ON a.lead=l.id
 WHERE provider=$1 AND ($2::int=0 OR service=$2) AND concat_ws(' ',name,mobile,city,details) ILIKE $3
 ORDER BY received DESC,l.id DESC LIMIT 5 OFFSET $4`,[provider,service,'%'+search+'%',(page-1)*5])
 const pending=await query('SELECT id,service,reason FROM lead WHERE reason IS NOT NULL ORDER BY id LIMIT 200')
 const [stats]=await query(`SELECT (SELECT count(*) FROM assignment WHERE notification!='sent') unsent,
 (SELECT count(*) FROM lead WHERE reason IS NOT NULL) waiting`)
 const payments=await query('SELECT provider,status,created FROM payment ORDER BY created DESC LIMIT 5')
 return {providers,leads,pending,payments,...stats}
}
async function handle(req){
 const path=req.query.route.join('/')
 let raw=''
 req.setEncoding('utf8')
 for await(const chunk of req){raw+=chunk;if(raw.length>16000) fail('Too large',413)}
 if(req.method==='POST'&&path==='webhook/payment-success') return webhook(raw,req.headers['x-signature'])
 let body
 try{body=JSON.parse(raw||'{}')||{}}catch{fail('Invalid JSON')}
 if(req.method==='POST'&&path==='leads') return submit(body)
 if(!process.env.ADMIN_TOKEN||req.headers.authorization!=='Bearer '+process.env.ADMIN_TOKEN) fail('Enter a valid access key',401)
 if(req.method==='GET'&&path==='dashboard') return overview(req.query)
 if(req.method!=='POST') fail('Unsupported method',405)
 const {provider,action,service,count}=body
 if(path==='tools'&&action==='retry') return retry()
 if(path==='tools'&&action==='generate'){
  if(![1,10,20].includes(count)) fail('Invalid batch')
  const results=await Promise.allSettled(Array.from({length:count},(_,i)=>submit({
   name:'Test customer '+(i+1),mobile:String(randomInt(6000000000,10000000000)),city:'Delhi',details:'Demo enquiry',service
  },body.outage===true)))
  return {assigned:results.filter(r=>r.value?.selected).length,pending:results.filter(r=>r.value?.reason).length,errors:results.filter(r=>r.status==='rejected').length}
 }
 if(!Number.isInteger(provider)||provider<1||provider>8) fail('Invalid provider')
 if(path==='subscribe') return subscribe(provider)
 if(path!=='tools') fail('Unknown path',404)
 if(action==='toggle') return transaction(async q=>(await q('UPDATE provider SET active=NOT active WHERE id=$1 RETURNING active',[provider]))[0])
 if(!['success','failed','duplicate','invalid'].includes(action)) fail('Unknown operation')
 const payment=await subscribe(provider)
 const event=JSON.stringify({id:randomUUID(),payment:payment.id,status:action==='failed'?'failed':'success'})
 if(action==='invalid'){
  try{await webhook(event,'invalid')}catch(e){if(e.status===401)return {rejected:e.message};throw e}
 }
 const result=await webhook(event,sign(event))
 if(action==='duplicate') return {...result,...await webhook(event,sign(event))}
 return result
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 try{res.json(await handle(req))}
 catch(e){if(!e.status)console.error(e.code||e.name);res.status(e.status||500).json({error:e.status?e.message:'Database request failed'})}
}
