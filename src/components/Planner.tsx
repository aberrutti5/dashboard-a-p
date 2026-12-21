import { CloseIcon } from "./CloseIcon";
import {useEffect,useRef,useState,type FormEvent} from "react";
import type {Prospect} from "../types";
import {ROUTE_START} from "../config";
import {clock,minutes,geometry,matrix,solve,gps,type Point,type Config,type Advice,type Visit,type Plan} from "../itinerary";
import {useApi} from "../api";
import {useJobs} from "./Jobs";
import {AiPicker,useAiChoice} from "./AiPicker";
import {providerName} from "../providers";
import TripMap from "./TripMap";
import "./planner.css";

type Trip={key:string;ids:number[];plan:Plan;log:Record<number,Visit>;home:Point;advice:Record<number,Advice>};
const zone="America/Montevideo";
const today=()=>new Date().toLocaleDateString("sv-SE",{timeZone:zone});
const now=()=>new Date().toLocaleTimeString("es-UY",{timeZone:zone,hourCycle:"h23",hour:"2-digit",minute:"2-digit"});
const fmt=(d:string)=>new Date(d+"T12:00Z").toLocaleDateString("es-UY",{timeZone:zone,weekday:"long",day:"numeric",month:"long"});
const km=(n:number)=>n.toLocaleString("es-UY",{maximumFractionDigits:1})+" km";
const outcome=["Hablamos con el responsable","No estaba el responsable","Estaban ocupados","Nos atendieron bien","Pidieron volver","Visita realizada"];
const modes={balanced:"Equilibrada",opportunity:"Oportunidad comercial",short:"Ruta más corta",count:"Más visitas"};
const navigation=(at:Point)=>"https://www.google.com/maps/dir/?api=1&travelmode=driving&destination="+gps(at);
function routes(t:Trip){
 const path=[Object.entries(t.log).sort((a,b)=>b[1].stamp-a[1].stamp).map(([id,v])=>v.status!=="Omitido"?t.plan.stops.find(s=>s.id===+id)?.at:null).find(Boolean)||t.plan.start,...t.plan.stops.filter(s=>!t.log[s.id]).map(s=>s.at),...(t.plan.finish?[t.plan.finish]:[])];
 const links=[];
 for(let i=0;i<path.length-1;i+=4){
  const segment=path.slice(i,i+5);
  const dest=segment.pop()!;
  const origin=segment.shift()!;
  links.push(navigation(dest)+"&origin="+gps(origin)+(segment.length?"&waypoints="+encodeURIComponent(segment.map(gps).join("|")):""));
 }
 return links;
}
async function locate(c:Config,last?:Point):Promise<Point>{
 if(c.origin==="last"&&last)return last;
 if(c.origin==="gps")return new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(pos=>resolve({lat:pos.coords.latitude,lng:pos.coords.longitude}),()=>reject(Error("No se pudo obtener tu ubicación. Elegí otro punto de partida.")),{timeout:10000}));
 if(c.origin!=="custom")return ROUTE_START[c.origin];
 const pair=c.address.split(",").map(Number);
 if(pair.length===2&&Math.abs(pair[0])<=90&&Math.abs(pair[1])<=180&&pair.every(Boolean))return {lat:pair[0],lng:pair[1]};
 const res=await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=uy&limit=1&q="+encodeURIComponent(c.address),{signal:AbortSignal.timeout(9000)});
 const row=(await res.json())[0];if(!row)throw Error("No encontré esa dirección. Probá con calle, número y ciudad o coordenadas.");
 return {lat:+row.lat,lng:+row.lon};
}
const read=(key:string):Trip[]=>{try{return JSON.parse(localStorage.getItem(key)||"[]")}catch{return []}};
export default function Planner({all,selected,me,close,saved}:{all:Prospect[];selected:Prospect[];me:string;close:()=>void;saved:boolean}){
 const api=useApi();
 const {jobs,refresh}=useJobs();
 const [ai,setAi]=useAiChoice("Ruta");
 const who=providerName(ai.provider);
 const requests=jobs.filter(j=>j.action==="Ruta"&&j.requester===me&&(j.busy||j.state==="done")).slice(0,20);
 type Reply={state:string;stage:string;config:Config&{ids:number[]};advice:Trip["advice"]};
 const resultFor=(ticket:number)=>api<Reply>("me",{method:"POST",body:{op:"routeResult",ticket}});
 const storage="onda.trips.v1."+me;
 const [library,setLibrary]=useState(()=>read(storage));
 const [trip,setTrip]=useState<Trip|null>(null);
 const [screen,setScreen]=useState(saved?"library":"form");
 const [config,setConfig]=useState<Config>({date:today(),time:"10:00",limit:"",duration:15,buffer:5,traffic:10,origin:me in ROUTE_START?me:"pancho",address:"",back:false,mode:"balanced",notes:"",ai:true});
 const [err,error]=useState(""),[loading,busy]=useState(""),[notice,tell]=useState("");
 const [note,write]=useState(""),[preferred,prefer]=useState(""),[status,choose]=useState(outcome[0]),[next,reschedule]=useState("");
 const ref=useRef<HTMLDialogElement>(null);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>{request.current?.abort();el.close()}},[]);
 useEffect(()=>{ref.current?.scrollTo(0,0);error("");tell("")},[screen]);
 const byId=(id:number)=>all.find(p=>p.id===id);
 const name=(id:number)=>byId(id)?.name||"Comercio "+id;
 const ids=trip?.ids??selected.map(p=>p.id);
 const pending=ids.filter(id=>!trip?.log[id]);
 const lastId=trip?Object.entries(trip.log).sort((a,b)=>b[1].stamp-a[1].stamp).find(([,v])=>v.status!=="Omitido")?.[0]:null;
 const last=lastId?byId(+lastId)?.details.location||trip?.plan.stops.find(s=>s.id===+lastId)?.at||trip?.plan.start:undefined;
 const history:Record<number,Visit>={};
 for(const item of [...library].reverse())for(const [key,value] of Object.entries(item.log))if(value.status!=="Omitido" && (!history[+key]||history[+key].stamp<value.stamp))history[+key]=value;
 const update=(v:Partial<Config>)=>setConfig(c=>({...c,...v}));
 function save(item:Trip){
  const list=[item,...read(storage).filter(x=>x.key!==item.key)];
  try{localStorage.setItem(storage,JSON.stringify(list));setLibrary(list);tell("Ruta guardada en este navegador.")}
  catch{error("No hay espacio para guardar. Eliminá una ruta anterior.")}
 }
 function recalc(edit=false){
  if(!trip||loading)return;
  const c=trip.plan.config;
  const next={...c,date:c.date<today()?today():c.date,time:c.date<=today()?now():c.time,origin:last?"last":c.origin,ai:false};
  setConfig(next);
  if(edit||(next.limit&&next.limit<=next.time))setScreen("form");
  else void generate(next);
 }
 async function resume(ticket:number){
  busy("Recuperando ruta…");
  try{
   const row=await resultFor(ticket);
   const {ids,...options}=row.config;
   const start=JSON.parse(localStorage.getItem(storage+".start."+ticket)||"null");
   const c={...options,origin:start?"custom":me,address:start?gps(start):"",ai:false};
   setConfig(c);
   await generate(c,ids,row.advice);
  }catch(e){error((e as Error).message);busy("")}
 }
 async function generate(config:Config,targets=pending,prior?:Trip["advice"]){
  error("");tell("");
  if(config.limit&&minutes(config.limit)<=minutes(config.time))return error("El límite debe ser posterior a la salida.");
  if(config.ai&&targets.length>40)return error("Elegí hasta 40 comercios para consultar a "+who+".");
  const controller=new AbortController();request.current=controller;
  const signal=controller.signal;
  try{
   busy("Ubicando las paradas…");
   const start=await locate(config,last);
   const home=trip&&Object.keys(trip.log).length?trip.home:start;
   const finish=config.back?home:undefined;
   const candidates=targets.map(byId).filter((p):p is Prospect=>!!p);
   let unresolved=candidates.filter(p=>!p.details.location).map(p=>p.id);
   while(unresolved.length){
    signal.throwIfAborted();
    const batch=unresolved.slice(0,60);
    const rows=await api<{id:number;location:Prospect["details"]["location"]|null;later?:boolean}[]>("prospects?locate="+batch.join(","));
    for(const row of rows){
     const i=candidates.findIndex(p=>p.id===row.id);
     if(i>=0&&row.location)candidates[i]={...candidates[i],details:{...candidates[i].details,location:row.location}};
    }
    const later=rows.filter(r=>r.later).map(r=>r.id);
    unresolved=[...(later.length<batch.length?later:[]),...unresolved.slice(60)];
   }
   const ps=candidates.filter(p=>p.details.location&&p.details.location.by!=="zona");
   const missing=targets.filter(id=>!ps.some(p=>p.id===id));
   if(!ps.length)throw Error("No hay paradas pendientes con ubicación precisa.");
   signal.throwIfAborted();
   busy("Calculando distancias y horarios…");
   const points=[start,...ps.map(p=>p.details.location!),...(finish?[finish]:[])];
   const {legs,approx}=await matrix(points);
   signal.throwIfAborted();
   let advice=prior??trip?.advice??{};
   if(config.ai){
    busy("Solicitando recomendaciones a "+who+"…");
    const {date,time,limit,mode,notes,duration,buffer,traffic,back}=config;
    const {ticket}=await api<{ticket:number}>("me",{method:"POST",body:{
     op:"route",...ai,ids:ps.map(p=>p.id),date,time,limit,mode,notes,duration,buffer,traffic,back,
     history:ps.map(p=>history[p.id]?{...history[p.id],note:history[p.id].note.slice(0,400)}:null),
     minutes:legs.map(row=>row.map(x=>x.min))
    }});
    try{localStorage.setItem(storage+".start."+ticket,JSON.stringify(start))}catch{}
    void refresh();
    while(true){
     signal.throwIfAborted();
     const row=await resultFor(ticket);
     signal.throwIfAborted();
     if(row.state==="done"){advice=row.advice;void refresh();break}
     if(["cancelled","error"].includes(row.state))throw Error(row.stage);
     busy(row.stage+" · Podés cerrar y volver desde Mis rutas.");
     await new Promise(resolve=>setTimeout(resolve,row.state==="running"?4000:12000));
    }
   }
   const result=solve(ps,config,start,finish,legs,approx,advice,history);
   result.excluded.push(...missing.map(id=>({id,why:"Faltan coordenadas precisas. Confirmá la ubicación."})));
   busy("Trazando el recorrido…");
   if(!approx&&result.stops.length)result.line=await geometry([start,...result.stops.map(s=>s.at),...(finish?[finish]:[])]);
   signal.throwIfAborted();
   const item={key:trip?.key||crypto.randomUUID(),ids:trip?.ids||targets,plan:result,home,log:trip?.log||{},advice};
   setTrip(item);setScreen("result");
   if(trip&&library.some(t=>t.key===trip.key))save(item);
  }catch(ex){if(!signal.aborted)error((ex as Error).message)}
  finally{busy("")}
 }
 const plan=trip?.plan;
 const remaining=plan?.stops.filter(s=>!trip?.log[s.id])||[];
 const current=remaining[0];
 function record(action:string){
  if(!trip||!current)return;
  if(action==="Reprogramado"&&(!next||next<today()))return error("Elegí una fecha para volver.");
  const entry={stamp:Date.now(),status:action,note,date:today(),time:now(),preferred,next:action==="Reprogramado"?next:""};
  const item={...trip,log:{...trip.log,[current.id]:entry}};
  setTrip(item);save(item);write("");prefer("");choose(outcome[0]);reschedule("");error("");
  ref.current?.scrollTo(0,0);
 }
 function open(item:Trip){setTrip(item);setConfig(item.plan.config);setScreen("result")}
 const count=Object.keys(trip?.log||{}).length;
 const form=screen==="form";
 return <dialog ref={ref} className={"planner "+(screen==="result"?"wide-plan":"")} aria-label="Rutas comerciales" onCancel={close}>
  <header><div><small>VISITAS COMERCIALES</small><h2>{form?trip?"Recalcular ruta":"Generar ruta":screen==="library"?"Mis rutas":screen==="visit"?"Modo visita":"Tu recorrido"}</h2></div>
   <button className="icon-btn" aria-label="Cerrar ruta" onClick={close}><CloseIcon /></button></header>
  {form&&<form onSubmit={(e:FormEvent)=>{e.preventDefault();if(!loading)void generate(config)}}>
   <div className="it-chosen">{pending.map(id=><span key={id}>{name(id)}</span>)}</div>
   <fieldset disabled={!!loading}>
    {!trip&&<>{config.ai&&<AiPicker action="Ruta" value={ai} onChange={setAi} me={me}/>}
    <label className="it-check"><input type="checkbox" checked={!config.ai} onChange={e=>update({ai:!e.target.checked})}/>Cálculo rápido local sin consultar a la IA</label></>}
    <div className="it-grid">
     <label>Fecha<input required type="date" min={today()} value={config.date} onChange={e=>update({date:e.target.value})}/></label>
     <label>Salida desde<input type="time" required value={config.time} onChange={e=>update({time:e.target.value})}/></label>
     <label>Punto de partida<select value={config.origin} onChange={e=>update({origin:e.target.value})}>
     {last&&<option value="last">Última visita</option>}<option value="pancho">Casa de Pancho</option><option value="agustin">Casa de Agus</option><option value="gps">Ubicación actual</option><option value="custom">Otra dirección</option></select></label>
     <label>Hora límite (opcional)<input type="time" value={config.limit} onChange={e=>update({limit:e.target.value})}/></label>
    </div>
    {config.origin==="custom"&&<label>Dirección o latitud, longitud<input required value={config.address} onChange={e=>update({address:e.target.value})} placeholder="Calle, número y ciudad"/></label>}
    <label>Optimizar por<select value={config.mode} onChange={e=>update({mode:e.target.value})}>{Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <div className="it-grid thirds">{([["duration","Visita (min)"],["buffer","Margen (min)"],["traffic","Tránsito (+%)"]] as const).map(([k,v])=><label key={k}>{v}<input type="number" required min={k==="duration"?1:0} max={180} defaultValue={config[k]} onChange={e=>update({[k]:Number(e.target.value)})}/></label>)}</div>
    <label className="it-check"><input type="checkbox" checked={config.back} onChange={e=>update({back:e.target.checked})}/>Volver al punto de partida original</label>
    {config.ai&&<label>Aclaraciones para {who} (opcional)<textarea rows={2} maxLength={1000} value={config.notes} onChange={e=>update({notes:e.target.value})} placeholder="Por ejemplo, evitar el horario de almuerzo."/></label>}
    <small className="muted">Hora de Uruguay · Auto. OSRM recibe las coordenadas para calcular tramos. {config.ai?who+" recomienda horarios de visita.":"El recálculo conserva las recomendaciones disponibles."}</small>
   </fieldset>
   {!loading&&<footer><button type="button" className="btn" onClick={()=>trip?setScreen("result"):close()}>Cancelar</button><button className="btn primary" disabled={!pending.length}>{trip?"Recalcular ruta":"Generar ruta"}</button></footer>}
  </form>}
  {loading&&<p role="status">{loading}</p>}
  {screen==="library"&&<>
    {requests.map(j=><div className="it-card" key={j.ticket}><strong>{providerName(j.provider)} · {j.name}</strong><p>#{j.ticket} · {j.stage}</p>
    {j.state==="done"&&<><button disabled={!!loading} className="btn" onClick={()=>resume(j.ticket)}>Ver recorrido</button>
    {!localStorage.getItem(storage+".start."+j.ticket)&&<small> Se usará tu casa como punto de partida.</small>}</>}</div>)}
    {!requests.length&&!library.length&&<p>Seleccioná los comercios en Prospectos y tocá «Generar ruta». Las rutas guardadas aparecerán acá.</p>}
    {library.map(t=><div className="it-card" key={t.key}><strong>{fmt(t.plan.config.date)} · {clock(t.plan.departure)}</strong>
    <p>{t.plan.stops.map(s=>name(s.id)).join(" → ")||"Sin paradas disponibles"}</p>
    <div className="row-gap"><button className="btn primary" onClick={()=>open(t)}>Abrir ruta</button><button className="link" onClick={()=>{if(confirm("¿Eliminar esta ruta y su registro local?")){const list=library.filter(x=>x.key!==t.key);localStorage.setItem(storage,JSON.stringify(list));setLibrary(list)}}}>Eliminar</button></div></div>)}</>}
  {!loading&&trip&&plan&&screen==="result"&&<>
   <div className="it-tools"><strong>{fmt(plan.config.date)} · {clock(plan.departure)} – {clock(plan.end)}</strong>
   <button className="btn" onClick={()=>save(trip)}>Guardar ruta</button>
   <button className="btn" disabled={!pending.length} onClick={()=>recalc()}>Recalcular ruta</button> <button className="link" disabled={!pending.length} onClick={()=>recalc(true)}>Ajustar salida</button>
   <button className="btn primary" disabled={!current} onClick={()=>{save(trip);setScreen("visit")}}>Modo visita</button></div>
   <div className="it-stats">{[["Paradas",plan.stops.length],["Recorrido",km(plan.km)],["En auto",plan.drive+" min"],["Visitas",plan.stops.length*plan.config.duration+" min"],["Espera y margen",plan.end-plan.departure-plan.drive-plan.stops.length*plan.config.duration+" min"]].map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
   <div className="it-layout"><div>
    {plan.stops.length>0&&<TripMap plan={plan}/>}
    <div className="row-gap">{routes(trip).map((url,i,a)=><a key={i} className="btn" href={url} target="_blank" rel="noreferrer">Google Maps{a.length>1?" · Tramo "+(i+1):""} ↗</a>)}</div>
    <p className="muted small">{plan.approx?"Sin conexión a OSRM. Distancia estimada en línea recta × 1,3 y velocidad de 30 km/h.":"Tramos de OSRM."} {plan.line.length?"":"Trazado orientativo."} Tránsito estimado +{plan.config.traffic}%. Sin afluencia en vivo. Confirmá feriados y horarios especiales.</p>
    <small>{plan.ai?"Consejos de la IA":"Cálculo local"} · {modes[plan.config.mode as keyof typeof modes]}</small>
    {plan.stops[0]?.wait>10&&<p>Podés salir a las {clock(plan.departure+plan.stops[0].wait)} y evitar la espera inicial.</p>}
    {!!plan.excluded.length&&<div className="it-card it-later"><strong>Para otro momento · {plan.excluded.length}</strong>{plan.excluded.map(x=><p key={x.id}><b>{name(x.id)}</b> · {x.why}</p>)}</div>}
    {count>0&&<section className="it-card"><b>Registro de visitas</b>{Object.entries(trip.log).map(([id,v])=><p key={id}>{name(+id)} · {v.status} · {v.time} {v.next&&" · Volver el "+fmt(v.next)} {v.preferred&&" · "+v.preferred}<br/>{v.note}</p>)}</section>}
   </div><div className="it-list">
    {plan.stops.map((s,i)=><div className="it-card" key={s.id}>
      <div className="it-title"><b>{i+1}</b><strong>{name(s.id)}</strong><span>{clock(s.arrival)} – {clock(s.end)}</span></div>
      <small>{byId(s.id)?.address||byId(s.id)?.zone} · {km(s.km)} · {s.min} min en auto{ s.wait?" · Espera "+s.wait+" min":""}</small>
      <p><span className={"it-grade q"+s.quality}>{trip.log[s.id]?.status|| (s.unknown?"Sin confirmar":["Oportunidad baja","Oportunidad media","Oportunidad alta"][s.quality])}</span> {s.reason}</p>
      <details><summary>Horario y navegación</summary><p>{s.hours}</p><p>Confianza {s.unknown?"baja":"media"} · Afluencia {s.unknown?"desconocida":s.quality===0?"posiblemente alta":"posiblemente moderada o baja"}</p>
      {trip.advice[s.id]&&trip.advice[s.id].ideal!=="00:00"&&<p>Sugerencia de la IA: {trip.advice[s.id].ideal} · {trip.advice[s.id].why}</p>}
      {history[s.id]?.preferred&&<p>Horario anotado en la visita anterior · {history[s.id].preferred}</p>}
      {s.walk&&<p>Paradas cercanas. Evaluá estacionar una sola vez y caminar.</p>}
      <a href={navigation(s.at)} target="_blank" rel="noreferrer">Cómo llegar ↗</a></details>
    </div>)}
    {plan.returnLeg&&<p>Regreso · {km(plan.returnLeg.km)} · {plan.returnLeg.min} min · {clock(plan.end)}</p>}
   </div></div></>}
  {!loading&&trip&&screen==="visit"&&<>
   <div className="it-tools"><button className="link" onClick={()=>setScreen("result")}>← Recorrido</button><button className="btn" disabled={!pending.length} onClick={()=>recalc()}>Recalcular ruta</button></div>
   <progress max={ids.length} value={count}/><small>{count} de {ids.length} paradas registradas</small>
   {current?<><div className="it-card"><small>PRÓXIMA VISITA · {clock(current.arrival)} – {clock(current.end)}</small><h2>{name(current.id)}</h2><p>{byId(current.id)?.address} · {current.hours}</p>
    <p>{current.reason}</p>
    <div className="row-gap">
     <a className="btn primary" href={navigation(current.at)} target="_blank" rel="noreferrer">Navegar ↗</a>
     {byId(current.id)?.boceto_url?<a className="btn" href={byId(current.id)?.boceto_url} target="_blank" rel="noreferrer">Ver boceto</a>:<small>Sin boceto</small>}
     {byId(current.id)?.details.script?<button className="btn" onClick={async()=>{const {pitchPdf}=await import("../pitchPdf");pitchPdf(name(current.id),byId(current.id)!.details.script!).save("Guion - "+name(current.id)+".pdf")}}>Descargar guion</button>:<small>Sin guion</small>}
    </div></div>
    <label>Resultado<select value={status} onChange={e=>choose(e.target.value)}>{outcome.map(o=><option key={o}>{o}</option>)}</select></label>
    <label>Notas de la visita<textarea rows={2} value={note} onChange={e=>write(e.target.value)}/></label>
    <div className="it-grid"><label>Mejor hora para volver<input type="time" value={preferred} onChange={e=>prefer(e.target.value)}/></label><label>Fecha para volver<input type="date" min={today()} value={next} onChange={e=>reschedule(e.target.value)}/></label></div>
    <footer><button className="link" onClick={()=>record("Omitido")}>Saltar</button><button className="btn" onClick={()=>record("Reprogramado")}>Reprogramar</button><button className="btn primary" onClick={()=>record(status)}>Marcar visitado</button></footer></>:<><h2>Recorrido terminado</h2><p>{count} paradas registradas. {plan?.excluded.length} fuera del horario previsto.</p>{plan?.finish&&<a href={navigation(plan.finish)} target="_blank" rel="noreferrer">Navegar de regreso ↗</a>}</>}
  </>}
  {notice&&<p role="status">{notice}</p>}{err&&<p role="alert" className="alert">{err}</p>}
 </dialog>
}
