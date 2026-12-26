import {useState} from 'react'
export default function Request(){
 const [message,set]=useState('')
 const [busy,wait]=useState(false)
 async function send(e){
  e.preventDefault()
  const form=e.currentTarget
  const body=Object.fromEntries(new FormData(form))
  body.service=Number(body.service)
  wait(true)
  try{
   const data=await (await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json()
   if(data.error)return set(data.error)
   form.reset()
   set('Request #'+data.id+(data.reason?' saved. Waiting for available providers.':' sent to three providers.'))
  }catch{set('Connection interrupted. Please check your request.')}finally{wait(false)}
 }
 return <div className="hero"><section><small>01 / SERVICE REQUEST</small>
 <h1>Find your<br/>service team<span>.</span></h1>
 <p>Tell us what you need. We’ll share your request with three providers who offer your service.</p>
 <svg viewBox="0 0 360 160" aria-hidden="true"><g stroke="#16766b" fill="none" strokeWidth="2"><path d="M36 80H315M115 80C190 80 150 25 230 25H315M115 80C190 80 150 135 230 135H315" strokeDasharray="5 4"/>{[25,80,135].map(y=><g key={y}><circle cx="315" cy={y} r="20" fill="white"/><path d={'M307 '+y+' l6 6 10 -12'}/></g>)}</g><circle cx="43" cy="80" r="34" fill="#123c37"/><path fill="#c9f679" d="M24 79l38 -14 -14 34 -5 -14z"/></svg>
 </section><form onSubmit={send}><h2>Request details</h2>
 <label>Customer name<input name="name" placeholder="Full name" required maxLength="80"/></label>
 <div className="pair"><label>Mobile number<input name="mobile" inputMode="numeric" pattern="[0-9]{10}" maxLength="10" required placeholder="10 digits"/></label>
 <label>City<input name="city" required maxLength="80" placeholder="Your city"/></label></div>
 <label>Service type<select name="service" required defaultValue=""><option disabled value="">Choose a service</option>{[1,2,3].map(n=><option key={n} value={n}>Service {n}</option>)}</select></label>
 <label>What do you need?<textarea name="details" required maxLength="1200" rows="4" placeholder="Describe your requirements"/></label>
 <button disabled={busy}>{busy?'Sending…':'Submit request  →'}</button>
 <output>{message}</output><p>Demo environment · Use fictional contact details.</p></form></div>
}
