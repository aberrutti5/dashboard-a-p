import {createContext,useContext,type ReactNode,useCallback,useEffect,useRef,useState} from "react";
import {useApi} from "../api";
import {personName} from "../types";
import {DEMO} from "../config";
import {effortName,PROVIDER_OWNERS,providerName,type ProviderId,type Caps,type Prefs,type ProviderInfo} from "../providers";
type Usage=Partial<Record<string,number>>
function Consumption({usage:reading,before,after,provider}:{usage?:Usage|null;before?:number;after?:number;provider?:string}){
 const usage=reading??{}
 function row(key:string,label:string){
  const start=usage[key+"Start"]??(key==="five"?before:undefined)
  const end=usage[key+"End"]??(key==="five"?after:undefined)
  const reset=usage[key+"Reset"],next=usage[key+"Next"]
  const crossed=reset!=null&&((next!=null&&next!==reset)||(usage.ended!=null&&reset<=usage.ended))
  const result=start==null||end==null?"Sin datos":crossed||end>start?"Medición incompleta":(start-end)+"%"
  return <div><small>{label}</small><strong>{result}</strong>
   {start!=null&&end!=null&&<small>Disponible · {start}% → {end}%</small>}</div>
 }
 const reset=(key:string,label:string)=>usage[key]?<small>{label} · {new Date(usage[key]!*1000).toLocaleString("es-UY",{dateStyle:"short",timeStyle:"short"})}</small>:null
 const tokens=usage.input!=null||usage.output!=null
 return <section><strong>Consumo de {providerName(provider)}</strong>
  <div className="om-stats">{row("five","Límite de 5 horas")}{row("week","Límite semanal")}
   {tokens&&<div><small>Tokens · entrada</small><strong>{(usage.input??0).toLocaleString("es-UY")}</strong>{usage.cached!=null&&<small>Caché · {usage.cached.toLocaleString("es-UY")}</small>}</div>}
   {tokens&&<div><small>Tokens · salida</small><strong>{(usage.output??0).toLocaleString("es-UY")}</strong>{usage.searches!=null&&<small>Búsquedas web · {usage.searches}</small>}</div>}</div>
  <div className="row-gap">{reset("fiveNext","Próximo reinicio de 5 h")}{reset("weekNext","Próximo reinicio semanal")}</div>
  <p className="small muted">Uso de la cuenta informado por la IA al empezar y al terminar; incluye otra actividad de la cuenta. El redondeo puede mostrar 0%. Si la cuota se reinicia, la medición queda incompleta. {!tokens&&"Tokens no disponibles para este trabajo."}</p>
 </section>
}
type Job={provider?:string;model?:string|null;effort?:string|null;device?:string|null;hidden?:boolean;usage?:Usage;published?:string;stars?:string;beat?:string;at_reset?:boolean;batch?:boolean;released?:boolean;id:number;ticket:number;notes?:string|null;name:string;action:string;requester:string;state:string;stage:string;created:string;finished:string|null;busy:boolean;locked:boolean;previous:number|null}
type Device={next_reset?:string;id:string;provider?:string;owner?:string;label?:string;caps?:Caps|null;seen:string|null;online:boolean;active:boolean}
type State={devices?:Device[];providers?:ProviderInfo[];prefs?:Prefs;linkable?:string|null;active?:boolean;online:boolean;seen:string|null;jobs:Job[]}
const labels:Record<string,string>={approval:"Por aprobar",queued:"Pendientes",running:"En ejecución",done:"Completados",error:"Errores",cancelled:"Cancelados",paused:"Pausados"}
const deviceName=(d?:Device|null,id?:string|null)=>d?.label||(id==="tower"?"Torre":id==="laptop"?"Laptop":id==="agus-pc"?"PC de Agustín":id||"")
const action=(a:string)=>a==="Ruta"?"Generar ruta":a==="Guion"?"Guion de venta":a+" boceto"
const date=(s:string)=>new Date(s).toLocaleString("es-UY",{dateStyle:"short",timeStyle:"short"})
function useQueue(user:string){
 const api=useApi()
 const enabled=!DEMO && ["agustin","pancho"].includes(user)
 const [data,set]=useState<State>({online:false,seen:null,jobs:[]})
 const [pending,wait]=useState(false)
 const [notice,notify]=useState("")
 const [offline,fail]=useState(false)
 const [filter,select]=useState("")
 const [expanded,expand]=useState(false)
 const last=useRef(0)
 const previous=useRef<Job[]|null>(null)
 const post=useCallback(<T,>(body:Record<string,unknown>)=>api<T>("me",{method:"POST",body}),[api])
 const refresh=useCallback(async()=>{
   const seq=++last.current
   try{
    const next=await post<State>({op:"status"})
    if(seq!==last.current)return
    const storage="onda-jobs-seen-"+user
    const seen=localStorage.getItem(storage)
    const finished=next.jobs.filter(j=>j.finished&&(previous.current?.some(old=>old.ticket===j.ticket&&old.busy)||(seen&&Date.parse(j.finished)>Number(seen))))
    localStorage.setItem(storage,String(Math.max(Number(seen)||0,...next.jobs.map(j=>j.finished?Date.parse(j.finished):0))))
    if(finished.length)notify(finished.map(j=>j.name+" · "+action(j.action)+" · "+j.stage).join(" / "))
    if(previous.current&&"Notification" in window&&Notification.permission==="granted"&&localStorage.getItem("onda-alerts")==="on"){
     for(const j of finished.filter(v=>isPage(v)&&["done","error"].includes(v.state)))try{
      new Notification(j.state==="done"?"Boceto listo":"Error en el boceto",{body:j.name,tag:"onda-"+j.ticket})
     }catch{}
    }
    previous.current=next.jobs
    set(next);fail(false)
   }catch{if(seq===last.current)fail(true)}
 },[post,user])
 const fast=offline||data.jobs.some(j=>j.state==="running"||j.state==="queued")
 useEffect(()=>{
   if(!enabled)return
   const update=()=>{if(!document.hidden||localStorage.getItem("onda-alerts")==="on") void refresh()}
   update()
   const timer=setInterval(update,fast?10000:60000)
   document.addEventListener("visibilitychange",update)
   window.addEventListener("online",update)
   return ()=>{
     clearInterval(timer);last.current++
     document.removeEventListener("visibilitychange",update)
     window.removeEventListener("online",update)
   }
 },[enabled,refresh,fast])
 useEffect(()=>{
   if(!enabled||!data.online||!data.seen||offline)return
   const until=Date.parse(data.seen)+(data.active?35000:150000)
   const timer=setTimeout(()=>{if(!document.hidden)void refresh()},Math.max(10000,until-Date.now()+1000))
   return ()=>clearTimeout(timer)
 },[enabled,data,refresh,offline])
 async function submit(body:Record<string,unknown>){
   if(pending)return false
   wait(true)
   try{
    const result=await post<{count?:number;state?:string}>(body)
    const ai=providerName(String(body.provider||data.prefs?.provider||""))
    const owner=data.providers?.find(p=>p.name===ai)?.owner
    notify(result.count===0?"Ya existe un trabajo activo o la ficha cambió.":result.count?
      ai+" · "+(result.state==="approval"?"Esperando aprobación de "+personName(owner):body.batch?"En la próxima tanda":body.atReset?"En cola de 5 h":"En cola")+" · "+result.count:"")
    await refresh()
    return true
   }catch(e){notify(e instanceof Error?e.message:"No se pudo actualizar la cola.");return false}
   finally{wait(false)}
 }
 const jobs=data.jobs
 const queued=jobs.filter(j=>j.state==="queued").sort((a,b)=>a.ticket-b.ticket)
 const sameProvider=(a:Job,b:Job)=>(a.provider||"codex")===(b.provider||"codex")
 const opens=(j:Job)=>queued.find(q=>q.at_reset&&sameProvider(q,j))===j
 const group=(j:Job)=>j.released?"active":!j.at_reset?"normal":j.batch||opens(j)?"next":"later"
 const position=(j:Job)=>queued.filter(q=>sameProvider(q,j)&&group(q)===group(j)).indexOf(j)+1
 const activeJobs=jobs.filter(j=>j.busy).sort((a,b)=>a.ticket-b.ticket)
 const history=jobs.filter(j=>!j.busy&&!j.hidden).sort((a,b)=>Date.parse(b.finished||b.created)-Date.parse(a.finished||a.created)||b.ticket-a.ticket)
 const rows=history.filter(j=>!filter||filter===j.state)
 function archive(job?:Job){
  if(!confirm((job?"¿Quitar el trabajo #"+job.ticket:"¿Quitar los "+history.length+" trabajos finalizados")+" de tu historial? Se conservarán los resultados y las estadísticas."))return
  void submit({op:"archive",tickets:(job?[job]:history).map(j=>j.ticket)})
 }
 const panel=enabled&&<>
  <style>{`
.onda-monitor{flex:1 0 100%;min-width:0;max-width:100%;font-size:.88rem;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.onda-monitor details{border-top:1px solid var(--line);padding:10px 0 4px}
.onda-monitor summary{font-weight:600;padding:3px 0}
.onda-monitor details[open]>summary{margin-bottom:10px}
.onda-monitor .om-line,.om-step{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:12px;align-items:center;padding:7px 0}
.onda-monitor .om-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:12px;margin:12px 0}
.om-stats>div,.om-wait{background:rgba(80,130,145,.09);padding:10px;border-radius:10px}
.om-stats strong{display:block;font-size:1.06rem}
.om-step b{font-size:.78rem;font-weight:600;opacity:.7}
.om-step b[data-status="En curso"]{color:#2363c3;opacity:1}
.om-step b[data-status="Completada"]{color:#16815a;opacity:1}
.om-step b[data-status="Error"]{color:#cb4526;opacity:1}
.om-step span:last-child{min-width:70px;text-align:right}
.om-log{max-height:300px;overflow:auto}
.om-log>div{padding:6px 0}
.om-log time{opacity:.7;margin-right:6px}
.om-table{overflow:auto}
.om-table table{width:100%;font-size:inherit;min-width:0}
.om-table td,.om-table th{text-align:right;padding:6px}
.om-table :is(td,th):first-child{text-align:left}
.om-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:12px}
.om-grid img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:9px}
.onda-monitor select,.onda-monitor textarea{width:100%;max-width:100%;margin-bottom:8px}
.om-star{background:transparent;border:0;cursor:pointer;color:#bf7a0a;font-size:1.6rem;padding:5px}
@media(max-width:520px){.om-step{gap:5px;font-size:.8rem}.om-step span:last-child{min-width:58px}.om-stats{grid-template-columns:repeat(2,1fr)}}
`}</style>
  <details className="card work-list" onToggle={event=>{if(event.currentTarget.open)void refresh()}}>
   <summary><strong>Trabajos</strong> <span className={data.online&&!offline?"machine-on":"muted"}>{offline?"Sin conexión al servidor":!previous.current?"Consultando…":data.online?(data.providers??[]).filter(p=>p.online).map(p=>p.name+" conectado").join(" · ")||"Equipo conectado":"Sin equipos conectados"}</span>
    <span className="muted small">{jobs.filter(j=>j.busy).length} activos · {jobs.filter(j=>j.state==="approval").length} por aprobar</span></summary>
   <div className="ai-devices">
    {(data.providers??[]).map(p=>{
      const ds=(data.devices??[]).filter(d=>(d.provider||"codex")===p.id)
      const queue=jobs.filter(j=>(j.provider||"codex")===p.id)
      return <div key={p.id} className="ai-device">
       <strong>{p.name}</strong> <small className="muted">· equipo de {personName(p.owner)} · {queue.filter(j=>j.state==="running").length} en ejecución · {queue.filter(j=>j.state==="queued").length} en cola · {queue.filter(j=>j.state==="approval").length} por aprobar</small>
       <div className="row-gap">{ds.length?ds.map(d=><small key={d.id} className={d.online&&!offline?"machine-on":"muted"}>
        <strong>{deviceName(d,d.id)}</strong> · {offline?"Sin señal del servidor":d.online?d.active?"En ejecución":"Conectado":d.seen?"Desconectado":"Esperando conexión"}{d.seen&&" · "+date(d.seen)}
       </small>):<small className="muted">Sin equipos vinculados</small>}</div>
      </div>
    })}
    {data.linkable && <button className="btn small-btn" disabled={pending} onClick={()=>{
      const mine=data.devices?.find(d=>d.id===data.linkable)
      if(mine){
       if(confirm("¿Desvincular "+deviceName(mine,mine.id)+"? Puede interrumpir un trabajo en curso."))void submit({op:"device",remove:true})
      }else{
       const code=prompt("Pegá el código del instalador de tu equipo. Solo vinculá tu propio equipo.")
       if(code?.trim())void submit({op:"device",code:code.trim()})
      }
    }}>{data.devices?.some(d=>d.id===data.linkable)?"Desvincular mi equipo":"Vincular mi equipo"}</button>}
   </div>
   <Alerts/>
   {[activeJobs,expanded?rows:rows.slice(0,5)].map((group,index)=><section key={index}>
    {index===0?<h4>Activos · {activeJobs.length}</h4>:<>
     <div className="row-gap"><h4>{expanded?"Historial completo":"Historial reciente"}</h4>
      {history.length>0&&<button className="btn small-btn" disabled={pending} onClick={()=>archive()}>Limpiar historial</button>}</div>
     <div className="row-gap">{["","done","error","cancelled","paused"].map(key=><button key={key} className={"btn small-btn "+(key===filter?"primary":"")} onClick={()=>{select(key);expand(false)}}>{labels[key]||"Todos"} · {key?history.filter(j=>j.state===key).length:history.length}</button>)}</div>
    </>}
    {!group.length&&<p className="muted">{index?"Sin trabajos en esta vista.":"Sin trabajos activos."}</p>}
    {group.map(j=><article key={j.ticket}>
    <div><strong>{j.name} · {action(j.action)}</strong>
    <div className="small muted">#{j.ticket} · {personName(j.requester)} · {date(j.created)}{j.finished&&" → "+date(j.finished)}{j.previous&&" · Reintento de #"+j.previous}</div>
    <div className="small ai-tag"><b data-ai={j.provider||"codex"}>{providerName(j.provider)}</b>{j.model?" · "+(data.devices?.flatMap(d=>d.caps?.models??[]).find(m=>m.id===j.model)?.label||j.model):" · Modelo del equipo"}{j.effort&&" · "+effortName(j.effort)}{j.device&&" · "+deviceName(data.devices?.find(d=>d.id===j.device),j.device)}{j.finished&&" · "+duration(Date.parse(j.finished)-Date.parse(j.created))}</div>
    {j.notes && <p className="small" style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>Aclaraciones · {j.notes}</p>}</div>
    <span className={j.state==="error"?"danger":""}>{j.state==="queued"?"Puesto "+(position(j))+" · ":""}{j.stage}</span>
    <div className="row-gap">
     {user===ownerOf(j)&&j.state==="approval"&&<button className="btn primary small-btn" disabled={pending} onClick={()=>submit({op:"approve",ticket:j.ticket})}>Aprobar</button>}
     {["queued","running"].includes(j.state)&&!j.locked&&(user===ownerOf(j)||user===j.requester)&&<button className="btn small-btn" disabled={pending} onClick={()=>submit({op:"pause",ticket:j.ticket})}>Pausar</button>}
     {j.busy&&!j.locked&&(user===ownerOf(j)||user===j.requester)&&<button className="btn small-btn" disabled={pending} onClick={()=>submit({op:"cancel",ticket:j.ticket})}>Cancelar</button>}
     {(j.action!=="Ruta"||user===j.requester)&&["error","cancelled","paused"].includes(j.state)&&!jobs.some(x=>x.previous===j.ticket||x.id===j.id&&x.busy)&&<button className="btn small-btn" disabled={pending} onClick={()=>{if(j.state==="paused"||!isPage(j)||confirm("Se comprobará si hay una publicación pendiente recuperable. Si no existe, el pedido se repetirá con "+providerName(j.provider)+" y puede consumir cuota. ¿Continuar?"))void submit({op:"retry",ticket:j.ticket})}}>{j.state==="paused"?"Reanudar":j.locked&&isPage(j)?"Recuperar o reintentar":"Reintentar"}</button>}
    </div>
    {!j.busy&&<button className="btn small-btn" disabled={pending} onClick={()=>archive(j)}>Quitar del historial</button>}
    {!isPage(j)&&!j.busy&&<div className="onda-monitor"><details><summary>Ver detalles</summary><Consumption usage={j.usage} provider={j.provider}/></details></div>}
    {isPage(j)&&<Monitor job={j} jobs={jobs} user={user} next={Math.max(0,...(data.devices||[]).filter(d=>d.online&&(d.provider||"codex")===(j.provider||"codex")).map(d=>Number(d.next_reset)||0))*1000} first={opens(j)||!!j.batch}/>}
   </article>)}
   </section>)}
   {rows.length>5&&<button className="btn" onClick={()=>expand(!expanded)}>{expanded?"Mostrar últimos cinco":"Ver historial completo"}</button>}
  </details>
 </>
 const alert=notice&&<div className="job-note" role="status">{notice}<button className="link" onClick={()=>notify("")}>Cerrar</button></div>
 const savePrefs=useCallback(async(set:Prefs)=>{const prefs=await post<Prefs>({op:"prefs",set});set&&setData(prefs);return prefs},[post])
 function setData(prefs:Prefs){set(d=>({...d,prefs}))}
 return {jobs,enabled,pending,panel,submit,alert,refresh,info:data,savePrefs}
}

const Context=createContext<ReturnType<typeof useQueue>|null>(null)
export const useJobs=()=>useContext(Context)!
export function JobProvider({user,children}:{user:string;children:ReactNode}){
 const queue=useQueue(user)
 return <Context.Provider value={queue}>{children}{queue.alert}</Context.Provider>
}

const isPage=(j:Job)=>j.action==="Generar"||j.action==="Regenerar"
const ownerOf=(j:Job)=>PROVIDER_OWNERS[(j.provider||"codex") as ProviderId]
const steps={prep:"Preparación",web:"Internet",ig:"Instagram",photos:"Fotografías",design:"Diseño y programación",checks:"Verificaciones",fix:"Correcciones",publish:"Publicación"}
type EventRow={previews?:{name:string;jpeg:string}[];step:string;at:number;text:string;status:string;input?:number;output?:number;cached?:number;model?:string;effort?:string;before?:number;after?:number;source?:string;sources?:string[];summary?:string;query?:string;photo?:string;posts?:number;searches?:number;frames?:number;boards?:number;issues?:number;available?:string[];instagram?:string[];originals?:string[];used?:string[];delivered?:string[]}
type Report={url?:string;received?:string;events?:EventRow[];rating?:{stars:number;comment:string;by:string}}
const duration=(ms:number)=>{const n=Math.floor(Math.max(ms,0)/1000);return (n>=3600?Math.floor(n/3600)+"h ":"")+Math.floor(n/60)%60+"m "+String(n%60).padStart(2,"0")+"s"}
const clock=(at:number)=>new Date(at).toLocaleTimeString("es-UY",{hour12:false})
const num=(n?:number)=>n==null?"—":n.toLocaleString("es-UY")
function sum(rows:EventRow[],key:"input"|"output"|"cached"){
 const values=rows.flatMap(e=>e[key]===undefined?[]:[e[key]!])
 return values.length?values.reduce((a,b)=>a+b,0):undefined
}
function stats(report:Report,job:Job,now:number){
 const events=report.events||[],first=events[0],last=events[events.length-1]
 const end=job.finished?Date.parse(job.finished):job.busy?now:last?.at
 const timing=Object.entries(steps).map(([key,label])=>{
  const rows=events.filter(e=>e.step===key)
  let start=0,elapsed=0,status="Pendiente"
  for(const e of rows){
   if(e.status==="start"){start=e.at;status="En curso"}
   if(["done","skip","error"].includes(e.status)){
    if(start)elapsed+=Math.max(0,e.at-start)
    start=0;status=e.status==="skip"?"Omitida":e.status==="error"?"Error":"Completada"
   }
  }
  if(start){elapsed+=Math.max(0,end-start);if(!job.busy)status=job.state==="cancelled"?"Cancelada":"Error"}
  return {label,status,elapsed,rows}
 })
 return {events,timing,first,last,total:first?duration(end-first.at):"—",input:sum(events,"input"),output:sum(events,"output"),cached:sum(events,"cached"),searches:events.find(e=>e.searches!=null)?.searches,posts:events.find(e=>e.posts!=null)?.posts,photos:events.find(e=>e.available)?.available,used:events.find(e=>e.used)?.used,corrections:first?events.filter(e=>e.step==="fix"&&e.status==="start").length:undefined}
}
function Alerts(){
 const [on,setOn]=useState(localStorage.getItem("onda-alerts")==="on")
 const [feedback,setFeedback]=useState("")
 if(!("Notification" in window))return null
 return <div className="row-gap small"><button className="btn small-btn" onClick={async()=>{
  try{
   if(!on&&await Notification.requestPermission()!=="granted"){setFeedback("Permiso bloqueado en el navegador");return}
   localStorage.setItem("onda-alerts",on?"off":"on");setOn(!on);setFeedback("")
  }catch{setFeedback("Avisos no disponibles en este navegador")}
 }}>{on?"Desactivar avisos":"Avisarme al terminar"}</button><small className="muted">{feedback||"Con el dashboard abierto"}</small></div>
}
function Monitor({job:j,jobs,next,first,user}:{job:Job;jobs:Job[];next:number;first:boolean;user:string}){
 const api=useApi()
 const [open,toggle]=useState(false),[now,tick]=useState(Date.now)
 const [report,show]=useState<Report>({}),[compare,pick]=useState(0),[other,setOther]=useState<Report>({})
 const [error,warn]=useState(""),[saving,save]=useState(false),[draft,edit]=useState<{stars:number;comment:string}|null>(null)
 const [ready,setReady]=useState(false)
 const waiting=j.state==="queued"&&j.at_reset
 const running=j.state==="running"
 useEffect(()=>{
  if(!running&&!waiting)return
  const id=setInterval(()=>tick(Date.now()),1000)
  return ()=>clearInterval(id)
 },[running,waiting])
 const read=useCallback(async(ticket:number)=>(await api<{report:Report|null}>("me",{method:"POST",body:{op:"monitor",ticket}})).report||{},[api])
 useEffect(()=>{
  if(!open&&!running)return
  let live=true,busy=false
  const load=async()=>{
   if(busy)return
   busy=true
   try{const r=await read(j.ticket);if(live){show(r);warn("");setReady(true)}}catch{if(live)warn("Sin actualización. Se mantienen los últimos datos.")}finally{busy=false}
  }
  void load()
  const timer=running?setInterval(load,6000):undefined
  return ()=>{live=false;clearInterval(timer)}
 },[open,running,j.ticket,read])
 useEffect(()=>{
  let live=true;setOther({})
  if(compare)void read(compare).then(v=>{if(live)setOther(v)}).catch(()=>{if(live)warn("No se pudo cargar la versión")})
  return ()=>{live=false}
 },[compare,read])
 const a=stats(report,j,now),es=a.events
 const old=jobs.find(x=>x.ticket===compare),b=old?stats(other,old,now):null
 const versions=jobs.filter(x=>isPage(x)&&x.id===j.id&&x.ticket!==j.ticket&&x.state==="done")
 const previews=es.flatMap(e=>e.previews||[])
 const material=es.find(e=>e.available),sent=es.find(e=>e.delivered),web=es.find(e=>e.summary)
 const before=es.find(e=>e.before!=null)?.before,after=es.find(e=>e.after!=null)?.after
 const rating=draft||report.rating||{stars:0,comment:""}
 const url=report.url||j.published
 const lag=j.beat?now-Date.parse(j.beat):0
 const current=a.timing.filter(x=>x.status==="En curso").map(x=>x.label)
 return <section className="onda-monitor">
  {waiting&&<div className="om-wait">{j.batch?"Próxima tanda · ":""}{!first?"En cola para un reinicio posterior":!next?"Esperando confirmación del próximo reinicio":next>now?"Reinicio previsto "+clock(next)+" · faltan "+duration(next-now):"Verificando que la cuota esté al 100 %"}</div>}
  {running&&<div className="om-line"><strong>{current.join(" · ")||j.stage}</strong><span>{a.total}</span></div>}
  {running&&<small className={lag>45000?"danger":"muted"}>{lag>45000?"Señal demorada. Posible desconexión":"Señal del ejecutor"} {j.beat&&clock(Date.parse(j.beat))}{a.last&&" · Último evento "+clock(a.last.at)}{report.received&&" · Recibido "+clock(Date.parse(report.received))}</small>}
  <details onToggle={e=>toggle(e.currentTarget.open)}>
   <summary>{j.busy?"Seguimiento":"Ver detalles"}{j.stars?" · "+"★".repeat(Number(j.stars)):""}</summary>
   {open&&<>
    {!j.busy&&<Consumption usage={j.usage} before={before} after={after} provider={j.provider}/>}
    {error&&<p role="status" className="danger">{error}</p>}
    {url&&<a href={url} target="_blank" rel="noreferrer">Abrir boceto publicado ↗</a>}
    {!a.first?<p className="muted">{!ready?"Consultando…":j.busy?"Sin eventos todavía.":"Sin registro detallado para este trabajo."}</p>:<>
     <div className="om-stats">{[["Duración",a.total],["Búsquedas",num(a.searches)],["Publicaciones",num(a.posts)],["Fotos",num(a.photos?.length)],["Correcciones",num(a.corrections)]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
     {a.timing.map(t=><div className="om-step" key={t.label}><span>{t.label}</span><b data-status={t.status}>{t.status}</b><span>{t.elapsed?duration(t.elapsed):"—"}</span></div>)}
     <details><summary>Actividad · {es.length}</summary><div className="om-log">{[...es].reverse().map((e,i)=><div key={i}><time>{clock(e.at)}</time> <span className={["error","warn"].includes(e.status)?"danger":""}>{e.text} {e.query||e.photo||""}{e.frames!=null?" · "+e.frames+" capturas":""}{e.issues?" · "+e.issues+" incidencias":""}</span> {e.source&&<a href={e.source} target="_blank" rel="noreferrer">Publicación ↗</a>}</div>)}</div></details>
     <details><summary>Investigación y fotos</summary>
      {web?.summary&&<p style={{whiteSpace:"pre-wrap"}}>{web.summary}</p>}
      {web?.sources?.map(u=><div key={u}><a href={u} target="_blank" rel="noreferrer">{u}</a></div>)}
      <p>Disponibles {num(a.photos?.length)} · Entregadas {num(sent?.delivered?.length)} {sent?.boards?"en mosaicos":""} · Referenciadas en HTML {num(a.used?.length)}</p>
      <div className="om-grid">{a.photos?.map(n=>{
       const preview=previews.find(x=>x.name===n)
       const src=url?new URL("/"+new URL(url).pathname.split("/")[1]+"/fotos/"+n,url).href:preview?"data:image/jpeg;base64,"+preview.jpeg:""
       return <div key={n}>{src&&<a href={src} target="_blank" rel="noreferrer"><img src={src} loading="lazy" alt={n}/></a>}<small>{n} · {material?.instagram?.includes(n)?"Instagram":material?.originals?.includes(n)?"Original":"Anterior"}{sent?.delivered?.includes(n)?" · Entregada":""}{a.used?.includes(n)?" · HTML":""}</small></div>
      })}</div>{!url&&<small>Fotos completas al publicar.</small>}
     </details>
     <details><summary>Consumo por etapa</summary>
      <p>{providerName(j.provider)} · {a.first.model} · {effortName(a.first.effort)}</p>
      <div className="om-table"><table><thead><tr><th>Etapa</th><th>Entrada</th><th>Salida</th><th>Caché</th></tr></thead><tbody>
      {[...a.timing,{label:"Total registrado",rows:es}].filter(t=>sum(t.rows,"input")!=null).map(t=><tr key={t.label}><td>{t.label}</td><td>{num(sum(t.rows,"input"))}</td><td>{num(sum(t.rows,"output"))}</td><td>{num(sum(t.rows,"cached"))}</td></tr>)}
      </tbody></table></div><small>La caché está incluida en la entrada. Solo se suman mediciones disponibles.</small>
     </details>
    </>}
    {versions.length>0&&<details><summary>Comparar versiones</summary><select value={compare} onChange={e=>pick(Number(e.target.value))}><option value={0}>Elegí una versión</option>{versions.map(v=><option key={v.ticket} value={v.ticket}>#{v.ticket} · {date(v.created)}</option>)}</select>
    {b&&<><div className="om-table"><table><thead><tr><th>Métrica</th><th>#{j.ticket}</th><th>#{compare}</th></tr></thead><tbody>
     {[["Tiempo",a.total,b.total],["Entrada",num(a.input),num(b.input)],["Salida",num(a.output),num(b.output)],["Caché",num(a.cached),num(b.cached)],["Fotos",num(a.photos?.length),num(b.photos?.length)],["Correcciones",num(a.corrections),num(b.corrections)],["Valoración",num(report.rating?.stars),num(other.rating?.stars)]].map(([k,x,y])=><tr key={k}><td>{k}</td><td>{x}</td><td>{y}</td></tr>)}
    </tbody></table></div>{other.url&&<a href={other.url} target="_blank" rel="noreferrer">Ver versión #{compare} ↗</a>}<p>{other.rating?.comment}</p></>}
    </details>}
    {j.state==="done"&&ready&&<details><summary>Valoración del equipo</summary>
     {report.rating&&<small>Última valoración de {personName(report.rating.by)}</small>}
     <div>{[1,2,3,4,5].map(n=><button className="om-star" key={n} aria-label={n+" estrellas"} aria-pressed={rating.stars>=n} onClick={()=>edit({...rating,stars:n})}>{rating.stars>=n?"★":"☆"}</button>)}</div>
     <textarea rows={2} maxLength={1000} placeholder="Comentario opcional" value={rating.comment} onChange={e=>edit({...rating,comment:e.target.value})}/>
     <button className="btn small-btn" disabled={saving||!draft?.stars} onClick={async()=>{save(true);try{await api("me",{method:"POST",body:{op:"rating",ticket:j.ticket,stars:rating.stars,comment:rating.comment}});show({...report,rating:{...rating,by:user}});edit(null);warn("")}catch{warn("No se pudo guardar la valoración")}finally{save(false)}}}>{saving?"Guardando…":draft||!report.rating?"Guardar":"Guardado"}</button>
    </details>}
   </>}
  </details>
 </section>
}
