import {createContext,useContext,type ReactNode,useCallback,useEffect,useRef,useState} from "react";
import {useApi} from "../api";
import {personName} from "../types";
import {DEMO} from "../config";
type Job={at_reset?:boolean;id:number;ticket:number;notes?:string|null;name:string;action:string;requester:string;state:string;stage:string;created:string;finished:string|null;busy:boolean;locked:boolean;previous:number|null}
type State={devices?:{id:string;seen:string|null;online:boolean;active:boolean}[];active?:boolean;online:boolean;seen:string|null;jobs:Job[]}
const labels:Record<string,string>={approval:"Por aprobar",queued:"Pendientes",running:"En ejecución",done:"Completados",error:"Errores",cancelled:"Cancelados"}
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
 const [limit,more]=useState(12)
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
    previous.current=next.jobs
    set(next);fail(false)
   }catch{if(seq===last.current)fail(true)}
 },[post,user])
 const fast=offline||data.jobs.some(j=>j.state==="running"||j.state==="queued")
 useEffect(()=>{
   if(!enabled)return
   const update=()=>{if(!document.hidden) void refresh()}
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
    const result=await post<{count?:number}>(body)
    notify(result.count===0?"Ya existe un trabajo activo o la ficha cambió.":result.count?
      (user==="pancho"?(body.atReset?"En cola de 5 h":"En cola"):"Esperando aprobación de Pancho")+" · "+result.count:"")
    await refresh()
    return true
   }catch(e){notify(e instanceof Error?e.message:"No se pudo actualizar la cola.");return false}
   finally{wait(false)}
 }
 const jobs=data.jobs
 const queued=jobs.filter(j=>j.state==="queued").sort((a,b)=>a.ticket-b.ticket)
 const rows=jobs.filter(j=>!filter||filter===j.state).sort((a,b)=>Number(b.busy)-Number(a.busy)||(a.busy?a.ticket-b.ticket:b.ticket-a.ticket))
 const panel=enabled&&<>
  <details className="card work-list" onToggle={event=>{if(event.currentTarget.open)void refresh()}}>
   <summary><strong>Trabajos</strong> <span className={data.online&&!offline?"machine-on":"muted"}>{offline?"Sin conexión al servidor":!previous.current?"Consultando…":data.online?data.devices?.filter(d=>d.online).map(d=>d.id==="tower"?"Torre conectada":"Laptop conectada").join(" · ")||"PC conectada":"Sin equipos conectados"}</span>
    <span className="muted small">{jobs.filter(j=>j.busy).length} activos · {jobs.filter(j=>j.state==="approval").length} por aprobar</span></summary>
   <div className="row-gap">
    {Object.entries({"":"Todos",...labels}).map(([key,label])=><button key={key} className={"btn small-btn "+(key===filter?"primary":"")} onClick={()=>{select(key);more(12)}}>{label} · {key?jobs.filter(j=>j.state===key).length:jobs.length}</button>)}
   </div>
   <div className="row-gap">
    {["tower","laptop"].map(id=>{
      const d=data.devices?.find(x=>x.id===id)
      return <small key={id} className={d?.online&&!offline?"machine-on":"muted"}>
       <strong>{id==="tower"?"Torre":"Laptop"}</strong> · {offline?"Sin señal del servidor":!d?"Sin vincular":d.online?d.active?"En ejecución":"Conectada":d.seen?"Desconectada":"Esperando conexión"}
       {d?.seen && " · "+date(d.seen)}
      </small>
    })}
    {user==="pancho" && <button className="btn small-btn" disabled={pending} onClick={()=>{
      if(data.devices?.some(d=>d.id==="laptop")){
       if(confirm("¿Desvincular la laptop? Puede interrumpir un trabajo en curso."))void submit({op:"laptop",remove:true})
      }else{
       const code=prompt("Pegá el código del instalador de tu laptop. Solo vinculá tu propio equipo.")
       if(code?.trim())void submit({op:"laptop",code:code.trim()})
      }
    }}>{data.devices?.some(d=>d.id==="laptop")?"Desvincular laptop":"Vincular laptop"}</button>}
   </div>
   {!rows.length&&<p className="muted">Sin trabajos en esta vista.</p>}
   {rows.slice(0,limit).map(j=><article key={j.ticket}>
    <div><strong>{j.name} · {action(j.action)}</strong>
    <div className="small muted">#{j.ticket} · {personName(j.requester)} · {date(j.created)}{j.finished&&" → "+date(j.finished)}{j.previous&&" · Reintento de #"+j.previous}</div>
    {j.notes && <p className="small" style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>Aclaraciones · {j.notes}</p>}</div>
    <span className={j.state==="error"?"danger":""}>{j.state==="queued"?"Puesto "+(queued.filter(q=>!!q.at_reset===!!j.at_reset).indexOf(j)+1)+" · ":""}{j.stage}</span>
    <div className="row-gap">
     {user==="pancho"&&j.state==="approval"&&<button className="btn primary small-btn" disabled={pending} onClick={()=>submit({op:"approve",ticket:j.ticket})}>Aprobar</button>}
     {j.busy&&!j.locked&&(user==="pancho"||user===j.requester)&&<button className="btn small-btn" disabled={pending} onClick={()=>submit({op:"cancel",ticket:j.ticket})}>Cancelar</button>}
     {(j.action!=="Ruta"||user===j.requester)&&["error","cancelled"].includes(j.state)&&!jobs.some(x=>x.previous===j.ticket||x.id===j.id&&x.busy)&&<button className="btn small-btn" disabled={pending} onClick={()=>submit({op:"retry",ticket:j.ticket})}>Reintentar</button>}
    </div>
   </article>)}
   {limit<rows.length&&<button className="btn" onClick={()=>more(limit+25)}>Ver más</button>}
  </details>
 </>
 const alert=notice&&<div className="job-note" role="status">{notice}<button className="link" onClick={()=>notify("")}>Cerrar</button></div>
 return {jobs,enabled,pending,panel,submit,alert,refresh}
}

const Context=createContext<ReturnType<typeof useQueue>|null>(null)
export const useJobs=()=>useContext(Context)!
export function JobProvider({user,children}:{user:string;children:ReactNode}){
 const queue=useQueue(user)
 return <Context.Provider value={queue}>{children}{queue.alert}</Context.Provider>
}
