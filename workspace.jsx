import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'

const roots=new Map()
function render(id,node){
 if(!roots.has(id))roots.set(id,createRoot(document.getElementById(id)))
 flushSync(()=>roots.get(id).render(node))
}
function Navigation({active,multiple,go,pair}){
 return <>{['garage','editor','compare'].slice(0,multiple?3:2).map((name,i)=>
 <button key={name} aria-current={name===active?'page':undefined} className={name===active?'on':''}
 onClick={()=>i===2?pair():go(name)}>{['My garage','Inspection form','Compare cars'][i]}</button>)}</>
}
function Garage({reports,local,count,more,open,start,older,money}){
 const [term,search]=useState(''),[filter,select]=useState(0)
 const [offset,move]=useState(0)
 const [size,resize]=useState(capacity)
 function capacity(){return innerWidth<640?1:innerWidth<980?2:innerHeight>860?6:3}
 React.useEffect(()=>{const update=()=>resize(capacity());window.addEventListener("resize",update);return ()=>window.removeEventListener("resize",update)},[])
 const rows=reports.map((a,i)=>({...a,i})).filter(a=>
 (a.car+' '+(a.notes||'')).toLowerCase().includes(term.trim().toLowerCase())&&[true,a.margin<0,a.review.length>0,!a.rows.length][filter]).sort((a,b)=>a.total-b.total)
 const last=Math.max(0,Math.ceil(rows.length/size)-1),page=Math.min(offset,last)
 const stats=[['Reports loaded',reports.length],['Over budget',reports.filter(a=>a.margin<0).length],['Panels to recheck',reports.reduce((n,a)=>n+a.review.length,0)]]
 return <section><div className="row"><h2>My garage</h2><button onClick={start}>＋ New inspection</button></div>
 <p>{local?'Guest reports disappear when you refresh or leave.':'Reports are ordered by total estimated cost.'}</p>
 {count!=null&&<p>Admin · {count} reports across accounts</p>}
 {!reports.length?<p>Create your first inspection to compare cars here.</p>:<>
 <div className="grid" id="stats">{stats.map(([label,value])=><div className="tile" key={label}>{label}<strong>{value}</strong></div>)}</div>
 <div id="filters"><input type="search" id="query" aria-label="Search loaded reports" placeholder="Search vehicles or notes" value={term} onChange={e=>{search(e.target.value);move(0)}}/>
 <select aria-label="Filter inspections" id="statusFilter" value={filter} onChange={e=>{select(+e.target.value);move(0)}}>
 {['All inspections','Over budget','Paint review','No measurements'].map((label,i)=><option key={label} value={i}>{label}</option>)}</select></div>
 <p id="noMatch" hidden={!!rows.length}>No matching inspections. Try another name or filter.</p>
 <div className="grid" id="cards">{rows.slice(page*size,(page+1)*size).map(a=><div className="tile" key={a.id}><small>{a.sample?'SAMPLE · ':''}{new Date(a.created).toLocaleDateString()}</small><h3>{a.car}</h3>
 <strong>{money(a.total)}</strong><p>{a.base==null?'No paint measurements':a.review.length+' panels to recheck'} · {a.todo.length} pending checks</p>
 <button onClick={()=>open(a.i)}>View report →</button></div>)}</div>
 {last>0&&<div className="row pager"><button className="soft" disabled={!page} onClick={()=>move(page-1)}>Previous</button><span>{page+1} / {last+1}</span><button disabled={page===last} onClick={()=>move(page+1)}>Next</button></div>}{more&&<button className="soft" onClick={older}>Load older reports</button>}</>}
 </section>
}
function Scan({data,src}){
 if(!data)return null
 return <figure style={{margin:'14px 0'}}><div style={{position:'relative'}}>
 <img style={{width:'100%',display:'block'}} src={src} alt="Selected panel with texture review areas"/>
 {data.regions.map(({x,y})=><span key={x+'-'+y} style={{position:'absolute',left:x*12.5+'%',top:y*12.5+'%',width:'12.5%',height:'12.5%',border:'2px solid #ffce65',background:'#ffad2525'}}/>)}</div>
 <figcaption>{data.engine} · {data.regions.length} highlighted areas</figcaption></figure>
}
function Account({name,settings,logout,local}){
 return <><span title={name}>{name}</span><button onClick={settings}>Settings</button><button onClick={logout}>{local?'Exit guest':'Sign out'}</button></>
}
window.ui={
 navigation:props=>render('tabs',<Navigation {...props}/>),
 garage:props=>render('garage',<Garage {...props}/>),
 account:props=>render('account',<Account {...props}/>),
 scan:(data,src)=>render('resultImage',<Scan data={data} src={src}/>)
}
function ReviewPlan({a,parts,money}){
 const marks=a.marks||{}
 const missing=parts.filter(k=>!marks[k]||marks[k]==='Unclear')
 const visual=parts.filter(k=>marks[k]&&!['No visible issue','Unclear'].includes(marks[k]))
 const repeat=a.rows.filter(r=>r.action.startsWith('Repeat')).map(r=>r.name)
 const diff=a.rows.filter(r=>r.action.startsWith('Investigate'))
 const priorities=[]
 const borderline=a.rows.filter(r=>r.nearLimit).map(r=>r.name)
 if(borderline.length)priorities.push(['Near the review threshold',borderline.join(', ')+'. Repeat these measurements before relying on the result.'])
 if(a.margin<0)priorities.push(['Budget gap','Reduce the asking price by '+money(-a.margin)+' or revise your budget.'])
 if(!a.budget)priorities.push(['Budget missing','Set a spending limit including fees and repairs.'])
 if(repeat.length)priorities.push(['Repeat inconsistent readings',repeat.join(', ')+'. Check calibration and repeat at the same points.'])
 if(diff.length)priorities.push(['Verify unusual readings',diff.map(r=>r.name+' '+(r.um>a.base?'+':'')+Math.round((r.um-a.base)*100/a.base)+'%').join(', ')+' against the vehicle median. Request repair records.'])
 if(!a.rows.length)priorities.push(['Paint unmeasured','Measure at least four comparable metal panels before assessing paint.'])
 if(visual.length)priorities.push(['Get repair quotes',visual.map(k=>k+' ('+marks[k]+')').join(', ')+'. Include quotes in your repair allowance.'])
 if(missing.length)priorities.push(['Finish the walkaround',missing.length+' panels still unchecked or unclear. Start with '+missing.slice(0,2).join(' and ')+'.'])
 if(a.todo.length)priorities.push(['Verify before paying',a.todo.slice(0,2).join(' / ')+'. See Checklist for all outstanding items.'])
 if(!priorities.length)priorities.push(['Review the evidence','No outstanding checks recorded. Confirm the seller documents and condition independently.'])
 return <div className="sheet" data-title="Next actions"><h3>Before you make an offer</h3>
 <div className="plan">{priorities.map(([k,v],i)=><div key={k}><b>{i+1}. {k}</b><p>{v}</p></div>)}</div>
 <p>Based on the information entered. This is not a safety certificate or an appraisal.</p></div>
}
function InspectionReport({a,others,parts,money,edit,revise,remove}){
 const marks=Object.entries(a.marks||{})
 const overlap=marks.filter(([name,v])=>a.review.includes(name)&&!['Unclear','No visible issue'].includes(v))
 const costs=others.filter(b=>b.id!==a.id&&b.market?.key&&b.market.key===a.market?.key&&!b.sample&&!a.sample).map(b=>b.total).sort((x,y)=>x-y)
 const mid=costs.length>>1
 const stats=[['Total estimated cost',money(a.total)],[a.margin<0?'Over budget':'Budget remaining',a.margin==null?'No budget':money(Math.abs(a.margin))],['Paint rechecks',a.rows.length?a.review.length+' / '+a.rows.length:'Unmeasured'],['Panels reviewed',marks.length+' / '+parts.length],['Checks left',a.todo.length]]
 return <article><div className="row"><b>{a.sample?'SAMPLE · ':''}INSPECTION REPORT</b><button onClick={()=>window.print()}>Print / PDF</button></div>
 <h2>{a.car}</h2><p>{new Date(a.created).toLocaleString()} {a.mileage&&' · '+Number(a.mileage).toLocaleString()+' km'}</p>
 <div className="sheet" data-title="Overview"><div className="grid">{stats.slice(0,2).map(([k,v])=><div key={k} className="tile">{k}<strong>{v}</strong></div>)}</div>
 <p>Price {money(a.price)} · Repairs {money(a.repairs)} · Other costs {money(a.fees)}</p>
 <div className="grid">{stats.slice(2).map(([k,v])=><div key={k} className="tile">{k}<strong>{v}</strong></div>)}</div>
 <button className="soft noprint" style={{marginTop:10}} onClick={e=>{const pick=e.currentTarget.closest("article").querySelector(".pager select");pick.selectedIndex=Array.from(pick.options).findIndex(o=>o.text.includes("Next actions"));pick.dispatchEvent(new Event("change"))}}>View next actions →</button></div><div className="sheet" data-title="Paint">
 {!!overlap.length&&<p className="warn">Recheck in daylight · {overlap.map(([k,v])=>k+' ('+v+')').join(', ')}. Both the readings and the visual inspection raised questions.</p>}
 {a.rows.length?<><h3>Paint survey · {a.base} µm median</h3>
 <p>K-means groups panels by thickness. Separate rules flag variation within a panel or a large difference from the vehicle median.</p>
 <table><thead><tr><th>Panel</th><th>Median µm</th><th>Group</th><th>Action</th></tr></thead><tbody>
 {a.rows.map(r=><tr key={r.name} className={a.review.includes(r.name)?'flag':''}><td>{r.name}<div className="bar"><i style={{width:100*r.um/Math.max(...a.rows.map(t=>t.um))+'%'}}/></div></td><td>{r.um}</td><td>{r.group}</td><td>{r.nearLimit?"Near limit, repeat":r.action}</td></tr>)}</tbody></table>
 <details><summary>Measurements and decision rules</summary>{a.rows.map(r=><p key={r.name}>{r.name} · {r.samples?.join(', ')}</p>)}Readings within 10% below the review threshold get a precautionary repeat reminder. Repeat if the range exceeds 30% of the vehicle median. Investigate deviations larger than both 25% of that median and three median absolute deviations.</details></>:<p className="warn">No paint measurements. Paint condition was not assessed.</p>}
 </div><ReviewPlan a={a} parts={parts} money={money}/><div className="sheet" data-title="Body & price"><h3>Body observations</h3><p>{marks.map(([k,v])=>k+' — '+v).join(' · ')||'No observations recorded'}</p>
 {a.market&&<><h3>Lahore price reference</h3><p>{a.market.n} asking prices · {money(a.market.median)} median. Mileage and condition can change the comparison. View listing links in the editor.</p></>}
 {a.marketCheck&&<div className="tile">Mean absolute error on {a.marketCheck.n} held-out listings <strong>{money(a.marketCheck.mae)}</strong>
 {a.marketCheck.outside?'Your mileage falls outside the sample. ':''}Each listing was compared with the median of the others. Actual sale prices are unknown.</div>}
 {!!costs.length&&<p>Median total for {costs.length} other loaded reports of this trim · {money((costs[mid]+costs[costs.length-1-mid])/2)}. Revisions can include the same car.</p>}
 </div><div className="sheet" data-title="Checklist"><h3>Follow-up tasks</h3>{a.todo.length?<ul>{a.todo.map((v,i)=><li key={i}>{v}</li>)}</ul>:<p>All checklist items marked complete.</p>}
 </div>{(a.notes||"No notes recorded").match(/[\s\S]{1,280}/g).map((text,i)=><div key={i} className="sheet" data-title={"Notes "+(i+1)}><p style={{whiteSpace:"pre-wrap"}}>{text}</p></div>)}<div className="actions">
 <p className="warn">A uniform repaint may escape detection. Ask an independent inspector to verify concerns.</p>
 <div className="row"><button onClick={edit}>Edit report</button><button className="soft" onClick={revise}>Revise as new inspection</button><button className="soft" onClick={remove}>Delete report</button></div>
 </div></article>
}
window.ui.report=props=>render('reportRoot',<InspectionReport {...props}/>)

