import {useState,useEffect} from 'react'
export default function Workspace({tools=false}){
 const [key,login]=useState(''),[data,set]=useState(),[msg,say]=useState(''),[error,warn]=useState('')
 const [provider,pick]=useState(1),[service,choose]=useState(tools?1:0),[search,find]=useState(''),[page,go]=useState(1)
 const [outage,simulate]=useState(false),[busy,wait]=useState(false),[revision,refresh]=useState(0)
 useEffect(()=>login(sessionStorage.access||''),[])
 async function api(url,body){
  const res=await fetch('/api/'+url,{method:body?'POST':'GET',headers:{authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)})
  const json=await res.json()
  if(json.error)throw Error(json.error)
  return json
 }
 useEffect(()=>{
  if(!key)return
  let stop=false,timer
  async function load(){
   try{
    const result=await api('dashboard?'+new URLSearchParams({provider,service,search,page}))
    if(!stop){set(result);warn('');sessionStorage.access=key}
   }catch(e){if(!stop){warn(e.message);if(!data)login('')}}
   if(!stop)timer=setTimeout(load,3000)
  }
  load()
  return ()=>{stop=true;clearTimeout(timer)}
 },[key,provider,service,search,page,revision])
 async function run(action,count){
  wait(true)
  try{
   const result=await api(action==='subscribe'?'subscribe':'tools',{action,count,service,provider,outage})
   say(Object.entries(result).map(([k,v])=>k+' = '+v).join(' · '))
   refresh(x=>x+1)
  }catch(e){say(e.message)}finally{wait(false)}
 }
 if(!data)return <form className="login" onSubmit={e=>{e.preventDefault();login(e.target.access.value.trim())}}>
 <small>PRIVATE WORKSPACE</small><h2>{tools?'Test tools':'Provider dashboard'}</h2>
 <label>Reviewer access key<input type="password" name="access" required/></label><button>Unlock →</button><output>{error}</output></form>
 return <><div className="row"><div><small>● LIVE · UPDATES EVERY 3 SECONDS</small><h2>{tools?'Test tools':'Provider dashboard'}</h2></div>
 <button className="light" onClick={()=>{sessionStorage.removeItem('access');location.reload()}}>Sign out</button></div>
 {error}<div className="grid">{data.providers.map(p=><button key={p.id} className={provider===p.id?'chosen':'tile'} onClick={()=>{pick(p.id);go(1)}}>
 <strong>Provider {p.id}</strong> {!p.active&&' · Paused'}<div>Services {p.services.join(' & ')} · {p.total} received</div>
 <progress value={p.used} max="10"/>{p.used}/10 used · {10-p.used} left</button>)}</div>
 <article><div className="row"><h3>Provider {provider} / {tools?'Simulations':'Inbox'}</h3>
 {!tools&&<input placeholder="Search leads" aria-label="Search leads" value={search} onChange={e=>{find(e.target.value);go(1)}}/>}
 <select aria-label="Service" value={service} onChange={e=>{choose(+e.target.value);go(1)}}>{!tools&&<option value="0">All services</option>}{[1,2,3].map(n=><option value={n} key={n}>Service {n}</option>)}</select></div>
 {tools?<><fieldset disabled={busy}>
 <label><input type="checkbox" checked={outage} onChange={e=>simulate(e.target.checked)}/> Simulate email outage</label>
 {[1,10,20].map(n=><button key={n} onClick={()=>run('generate',n)}>Generate {n} lead{n>1?'s':''}</button>)}
 <h3>Subscription & payments</h3>
 {Object.entries({subscribe:'Create pending payment',success:'Successful payment',failed:'Failed payment',duplicate:'Duplicate callback',invalid:'Invalid signature',toggle:'Toggle provider activity',retry:'Retry allocations & emails'}).map(([action,label])=><button className="light" key={action} onClick={()=>run(action)}>{label}</button>)}
 </fieldset><output>{busy?'Processing…':msg}</output>
 <h3>{data.waiting} pending leads · {data.unsent} unsent emails</h3>
 {data.pending.map(l=><p key={l.id}>#{l.id} · Service {l.service} · {l.reason}</p>)}
 <h3>Latest payments</h3>{data.payments.map((p,i)=><p key={i}>Provider {p.provider} · {p.status} · {new Date(p.created).toLocaleString()}</p>)}</>:
 <>{!data.leads.length&&<p>No leads match this view.</p>}
 {data.leads.map(l=><section key={l.id}><strong>{l.name} · {l.mobile}</strong><p>{l.city} / Service {l.service} · {new Date(l.received).toLocaleString()}</p>{l.details}</section>)}
 <div className="row"><button disabled={page===1} onClick={()=>go(page-1)}>Previous</button>Page {page}<button disabled={!(data.leads[0]?.matches>page*5)} onClick={()=>go(page+1)}>Next</button></div></>}
 </article></>
}
