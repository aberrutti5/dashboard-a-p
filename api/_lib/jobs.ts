import {driveGet} from "./google.js";
import {createHash,randomUUID} from "node:crypto";
import type {VercelRequest,VercelResponse} from "@vercel/node";
import {bearer,requireMember,usesInitialPassword} from "./auth.js";
import {query} from "./db.js";
import {body,HttpError,intId,oneOf,str} from "./http.js";
import {initialCodex,cleanCaps,DEFAULT_PROVIDER,LINKABLE,pickModel,provider,PROVIDER_IDS,PROVIDERS,type Caps,type Provider,type ProviderId} from "./providers.js";

const device="7db9b51ef62313e994c7a1a77e6bfc5b07d1ddfbc8a808ffb1f793a8cce2aa12";
const actions=["Generar","Regenerar","Revisar","Guion"] as const;
const waiting=(p:Provider)=>"Esperando al 100 % de "+p.name+" · 5 h";
const waitingApproval=(p:Provider)=>"Esperando aprobación de "+(p.owner==="pancho"?"Pancho":"Agustín");
// Los dos integrantes comparten Codex y Claude. Otros proveedores conservan la aprobación.
const initial=(user:string,p:Provider,scheduled:boolean)=>user===p.owner ||
 (user==="pancho" && p.id==="claude") || (user==="agustin" && p.id==="codex")
 ?{state:"queued",stage:scheduled?waiting(p):"En cola"}
 :{state:"approval",stage:waitingApproval(p)+(scheduled?" · Cola de 5 h":"")};
async function prefsOf(user:string){
 const [row]=await query<{prefs:Record<string,unknown>}>("select prefs from member_prefs where member=$1",[user]);
 const prefs=row?.prefs??{};
 return {...prefs,provider:typeof prefs.provider==="string"&&prefs.provider in PROVIDERS?prefs.provider:DEFAULT_PROVIDER[user]??"codex"} as Record<string,unknown>&{provider:ProviderId};
}
async function capsOf(p:ProviderId){
 const reported=(await query<{caps:Caps|null}>("select caps from studio_devices where provider=$1 and caps is not null",[p])).flatMap(r=>r.caps?[r.caps]:[]);
 return p==="codex"&&!reported.length?[initialCodex]:reported;
}
// Proveedor, modelo y razonamiento elegidos para un pedido nuevo (o los del predeterminado de la persona).
async function choice(user:string,b:Record<string,unknown>){
 const p=provider(b.provider,(await prefsOf(user)).provider);
 return {p,...pickModel(await capsOf(p.id),b.model,b.effort)};
}
const active="('approval','queued','running')";
// Liberar una sola vez los pedidos cruzados anteriores, incluso si el equipo estaba apagado.
const maintainQueue=`with shared_pending as (
 update studio_jobs set state='queued',stage=case
   when action in ('Generar','Regenerar') and route_input->>'schedule'='reset'
   then 'Esperando al 100 % de ' || (case provider when 'codex' then 'ChatGPT Codex' else 'Claude Code' end) || ' · 5 h'
   else 'En cola' end
 where state='approval' and ((requester='pancho' and provider='claude') or (requester='agustin' and provider='codex'))
 returning ticket
)
update studio_jobs set state='error',stage='Conexión interrumpida. Verificá el resultado antes de reintentar.',finished=now()
 where state='running' and beat < now()-interval '3 minutes'`;
const hhmm=/^([01]\d|2[0-3]):[0-5]\d$/;
async function routeInput(b:Record<string,unknown>){
 const invalid=new HttpError(400,"Revisá los datos de la ruta (hasta 40 comercios).");
 if(!Array.isArray(b.ids)||!b.ids.length||b.ids.length>40)throw invalid;
 const ids=b.ids.map(x=>intId(x));
 const date=str(b.date,10,"Fecha"),time=str(b.time,5,"Salida"),limit=str(b.limit,5,"Límite");
 const {duration,buffer,minutes,history,traffic}=b;
 const n=ids.length+1+(b.back===true?1:0);
 if(new Set(ids).size!==ids.length||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||!hhmm.test(time)||(limit&&(!hhmm.test(limit)||limit<=time))
    ||[duration,buffer,traffic].some(x=>typeof x!=="number"||!Number.isInteger(x)||x<0||x>180)||duration===0
    ||!Array.isArray(minutes)||minutes.length!==n||minutes.some(row=>!Array.isArray(row)||row.length!==n||row.some(v=>!Number.isFinite(v)||v<0||v>100000))
    ||!Array.isArray(history)||history.length!==ids.length||JSON.stringify(history).length>40000)throw invalid;
 const mode=oneOf(b.mode,["balanced","short","count","opportunity"],"Modo");
 const shops=await query(`select id,name,category,zone,details->'hours' as hours,left((details->'reviews')::text,1200) as reviews
 from prospects where id=any($1::int[]) and status<>'descartado' order by array_position($1::int[],id)`,[ids]);
 if(shops.length!==ids.length)throw invalid;
 return {ids,date,time,limit,duration,buffer,traffic,back:b.back===true,mode,minutes,history,shops,notes:str(b.notes,1000,"Aclaraciones")};
}

async function enqueueRoute(user:string,input:Awaited<ReturnType<typeof routeInput>>,previous:number|null,pick:{p:Provider;model:string|null;effort:string|null}){
 // Las claves negativas reservan un único trabajo de ruta activo por persona, sin bloquear fichas.
 const start=initial(user,pick.p,false);
 const [row]=await query(`insert into studio_jobs(prospect,name,requester,action,state,stage,previous,notes,route_input,provider,model,effort)
 values($1,$2,$3,'Ruta',$4,$5,$6,$7,$8::jsonb,$9,$10,$11) on conflict do nothing returning ticket,state`,
 [user==="pancho"?-1:-2,input.date+" · "+input.shops.map(s=>s.name).join(", ").slice(0,150),user,start.state,
 start.stage,previous,input.notes,JSON.stringify(input),pick.p.id,pick.model,pick.effort]);
 if(!row)throw new HttpError(409,"Ya hay una ruta en curso o un reintento. Consultá Mis rutas.");
 return {...row,count:1};
}

// Only structured, public-facing facts may leave the runner. Never persist raw CLI events.
export function safeTrace(rows:unknown){
 if(!Array.isArray(rows)||rows.length>350)throw new HttpError(400,"Eventos inválidos")
 const clean=(s:unknown,n:number)=>typeof s==="string"?s.replace(/https?:\/\/\S+|\b(?:bearer|token|key|password|secret|authorization|cookie)\s*[:= ]+\S+|[\w.+-]+@[\w.-]+|[\w-]{36,}/gi,"[…]").replace(/[\u0000-\u0008]/g,"").slice(0,n):""
 const link=(s:unknown)=>{
  try{
   const u=new URL(String(s))
   if(u.protocol!=="https:"||u.port||u.username||u.password||!/[.][a-z]{2,}$/i.test(u.hostname)||/localhost|\.local$|\.internal$/.test(u.hostname)||/token|auth|secret|[\w-]{36,}/i.test(u.pathname))return ""
   return (u.origin+u.pathname).slice(0,800)
  }catch{return ""}
 }
 const photo=(x:unknown)=>typeof x==="string"&&/^\d{1,6}\.jpg$/.test(x)
 return rows.flatMap(x=>{
  if(!x||!Number.isSafeInteger(x.at)||x.at<=0||x.at>Date.now()+300000||
    !["prep","web","ig","photos","design","checks","fix","publish","system"].includes(x.step)||
    !["start","done","info","warn","error","skip"].includes(x.status))return []
  const v:Record<string,unknown>={at:x.at,step:x.step,status:x.status,text:clean(x.text,210)}
  for(const k of ["before","after","posts","input","output","cached","searches","frames","boards","issues"])
    if(Number.isSafeInteger(x[k])&&x[k]>=0)v[k]=x[k]
  for(const k of ["model","effort","query","summary"])if(x[k])v[k]=clean(x[k],k==="summary"?8500:220)
  for(const k of ["originals","instagram","used","delivered","available"])if(Array.isArray(x[k]))v[k]=x[k].filter(photo).slice(0,300)
  if(x.step==="photos"&&Array.isArray(x.previews))v.previews=x.previews.slice(0,12).flatMap((p:Record<string,unknown>)=>p&&photo(p.name)&&typeof p.jpeg==="string"&&p.jpeg.length<19000&&/^\/9j\/[a-zA-Z0-9+/=]+$/.test(p.jpeg)?[{name:p.name,jpeg:p.jpeg}]:[])
  if(photo(x.photo))v.photo=x.photo
  if(x.source)v.source=link(x.source)
  if(Array.isArray(x.sources))v.sources=x.sources.map(link).filter(Boolean).slice(0,20)
  return [v]
 })
}
// Revisión cruzada: solo se revisa con una IA distinta de la que creó esa versión (o de origen desconocido si se eligió así).
const crossReview=(j:string)=>`(p.boceto_engines->>p.boceto_url<>${j}.provider or (${j}.legacy_review and p.boceto_engines->>p.boceto_url is null))`;
async function machine(b:Record<string,unknown>,pc:string){
 const [device]=await query<{provider:ProviderId}>("select provider from studio_devices where id=$1",[pc]);
 const prov=device?.provider??"codex";
 if(b.op==="poll"){
  if(b.protocol!==2)throw new HttpError(426,"Actualizá el ejecutor");
  await query(maintainQueue);
  const caps=cleanCaps(b.caps);
  if(caps)await query("update studio_devices set caps=$2::jsonb where id=$1",[pc,JSON.stringify(caps)]);
  // Cada equipo solo ejecuta su proveedor. Descartar revisiones incompatibles pendientes.
  await query(`update studio_jobs j set state='error',finished=now(),stage='La versión cambió o requiere otra IA'
    where j.provider=$1 and j.action='Revisar' and j.state='queued' and not exists
      (select 1 from prospects p where p.id=j.prospect and p.boceto_url=j.original_url and ${crossReview("j")})`,[prov]);
  // Para Generar y Regenerar, route_input guarda la programación y el reinicio ya consumido.
  let reset=typeof b.fullReset==="number" && Number.isSafeInteger(b.fullReset) && b.fullReset>0 && b.fullReset<=Date.now()/1000 ? b.fullReset : null;
  if(typeof b.next==="number" && Number.isSafeInteger(b.next) && b.next>Date.now()/1000 && b.next<Date.now()/1000+18100){
    await query("update studio_devices set next_reset=$2 where id=$1",[pc,b.next]);
  }
  if(b.full===true){
    const [last]=await query("select max(next_reset) as epoch from studio_devices where provider=$1",[prov]);
    if(last?.epoch)reset=Number(last.epoch)<=Date.now()/1000?Number(last.epoch):null;
  }
  const [row]=await query(`with scheduled_head as (
    select ticket from studio_jobs
    where provider=$7 and state='queued' and action in ('Generar','Regenerar')
      and route_input->>'schedule' in ('reset','ready')
    order by (route_input->>'schedule'='ready') desc, ticket limit 1
  ), candidate as (
    select ticket from studio_jobs where state='queued' and provider=$7
    and ($7<>'codex' or model is null or
      ($8::jsonb is null and model='gpt-6.3-astra' and (effort is null or effort=case when action in ('Generar','Regenerar') then 'xhigh' else 'medium' end))
      or exists(select 1 from jsonb_array_elements($8::jsonb) m where m->>'id'=studio_jobs.model
        and (studio_jobs.effort is null or (m->'efforts') ? studio_jobs.effort)))
    and not exists(select 1 from studio_devices d where d.provider=$7 and d.id<>$6 and d.priority<(select priority from studio_devices where id=$6)
      and d.seen>now()-case when d.active then interval '35 seconds' else interval '150 seconds' end)
    and (action not in ('Generar','Regenerar') or coalesce(route_input->>'schedule','') not in ('reset','ready') or (
      ticket=(select ticket from scheduled_head) and (route_input->>'schedule'='ready' or (
      $5::bigint is not null and created<=to_timestamp($5::bigint)
      and not exists(select 1 from studio_jobs used where used.provider=$7 and used.action in ('Generar','Regenerar') and used.route_input->>'consumed'=($5::bigint)::text)
    )))) and (action<>'Ruta' or $4::boolean) and (action<>'Revisar' or exists(select 1 from prospects p where p.id=studio_jobs.prospect and p.boceto_url=studio_jobs.original_url and ${crossReview("studio_jobs")})) and (notes='' or $2::boolean) and (pitch_offers is null or $3::boolean) and not exists(select 1 from studio_jobs where state='running' and provider=$7)
    order by (action in ('Generar','Regenerar') and route_input->>'schedule' in ('reset','ready')) desc nulls last, ticket limit 1 for update skip locked
  ), claim as (
    update studio_jobs j set state='running',stage='Preparando ficha',lease=$1,beat=now(),device=$6,
      route_input=case when j.action in ('Generar','Regenerar') and j.route_input->>'schedule'='reset'
        then j.route_input || jsonb_build_object('consumed',$5::bigint) else j.route_input end
    from candidate c where j.ticket=c.ticket and j.state='queued' returning j.*
  ), release_batch as (
    -- Only the first claim consumes the reset. Persist the rest in ticket order.
    update studio_jobs follower set stage='Tanda en curso · En cola',
      route_input=follower.route_input || jsonb_build_object('schedule','ready','batchStart',leader.ticket)
    from claim leader
    where leader.provider='codex' and leader.route_input->>'schedule'='reset'
      and follower.provider=leader.provider and follower.state='queued' and follower.ticket<>leader.ticket
      and follower.action in ('Generar','Regenerar') and follower.created<=to_timestamp($5::bigint)
      and follower.route_input @> '{"schedule":"reset","batch":true}'::jsonb
  ), pulse as (
    update studio_devices set seen=now(), active=exists(select 1 from claim) where id=$6 returning active
  ) select ticket,previous,exists(select 1 from studio_jobs prior where prior.ticket=claim.previous and prior.stage like 'Borrador guardado.%') as has_draft,action,route_input,notes,legacy_review,original_url,pitch_offers as offers,requester,lease,prospect as id,provider,model,effort,active from pulse left join claim on true`,[randomUUID(),b.supportsNotes===true,b.supportsPitch===true,b.supportsRoute===true,reset,pc,prov,caps?JSON.stringify(caps.models):null]);
  return {job:row?.ticket?row:null,retry:!!row?.active&&!row?.ticket};
 }
 const key=[intId(b.ticket),str(b.lease,64,"Ejecución")];
 const owns="ticket=$1 and lease=$2 and state='running'";
 if(b.op==="usage"){
  const usage:Record<string,number>={}
  for(const field of ["fiveStart","fiveEnd","weekStart","weekEnd","started","ended","fiveReset","weekReset","fiveNext","weekNext","input","output","cached","turns","searches"]){
   const n=b[field]
   if(typeof n==="number"&&Number.isSafeInteger(n)&&n>=0&&n<=(/Start$|End$/.test(field)?100:9999999999))usage[field]=n
  }
  await query(`update studio_jobs set route_result=coalesce(route_result,'{}'::jsonb)||jsonb_build_object('usage',$3::jsonb)
   where ticket=$1 and lease=$2 and state not in ${active}`,[...key,JSON.stringify(usage)])
  return {}
 }
 if(b.op==="trace"){
  const events=JSON.stringify(safeTrace(b.events))
  if(events.length>1600000)throw new HttpError(400,"Registro demasiado extenso")
  await query(`update studio_jobs set route_result=coalesce(route_result,'{}'::jsonb)||jsonb_build_object('events',$3::jsonb,'received',now())
    where ${owns} and action in ('Generar','Regenerar') and jsonb_array_length(coalesce(route_result->'events','[]'::jsonb))<=jsonb_array_length($3::jsonb)`,[...key,events])
  return {ok:true}
 }
 if(b.op==="context"){
  const [job]=await query(`select action,(select category from prospects where id=studio_jobs.prospect) as category from studio_jobs where ${owns}`,key);
  if(!job)throw new HttpError(409,"Ejecución inactiva");
  const modules:Record<string,string>={Generar:"BOCETOS",Regenerar:"BOCETOS",Revisar:"REVISION",Guion:"VENTAS",Ruta:"PROSPECCION"};
  const name=modules[String(job.action)];
  if(typeof name!=="string")throw new HttpError(400,"Acción sin contexto");
  const params=new URLSearchParams({
   q:"'1LTEOhLEE_Ju78jINkPxXWW6dcyaQ-_JA' in parents and trashed = false and name = '"+name+".md'",
   fields:"files(id)",orderBy:"modifiedTime desc",pageSize:"1"
  });
  const list=await driveGet("files?"+params) as {files:{id:string}[]};
  const id=list.files[0]?.id;
  if(!id)throw new HttpError(404,"Falta el módulo de Drive");
  const doc=await driveGet("files/"+id+"?alt=media","text") as string;
  if(!doc.startsWith("# "+name)||doc.length>50000)throw new HttpError(409,"Revisá el módulo de Drive");
  if(name==="BOCETOS"){
   const category=String(job.category||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
   const rubros:[RegExp,string][]=[
    [/restaur|bar\b|pizz|gastron|cafe|comida|panader|helad|cervec|parrill|sushi|pasteler/,"Restaurante o café"],
    [/peluquer|belleza|estetic|barber|manicur/,"Belleza o peluquería"],
    [/salud|consultorio|clinic|medic|odont|veterin|psicolog/,"Salud o consultorio"],
    [/gimnas|fitness|bienestar|pilates|yoga/,"Gimnasio o bienestar"],
    [/escuela|academia|clases|curso/,"Academia, cursos o clases"],
    [/hotel|alojamiento|turis|hostal/,"Alojamiento o turismo"],
    [/domicilio|plomer|sanitari|electricista|limpieza/,"Servicios a domicilio"],
    [/profesional|estudio|abogad|arquitect|contad/,"Servicios profesionales"],
    [/tienda|comercio|ferreter|indumentaria|libreria|ropa/,"Tienda o comercio"]
   ];
   const heading=rubros.find(([re])=>re.test(category))?.[1];
   if(heading)try{
    const refs=await driveGet("files/1Pr5_ILmMLCw6BHqP91zELkxEpZ3OMCTt?alt=media","text") as string;
    const section=refs.replace(/\r/g,"").split(/^## /m).find(x=>x.startsWith(heading+"\n"));
    if(section)return {doc:doc+"\n\n## Referencias del rubro · "+section};
   }catch{ /* Conservar el brief incluso si Drive no devuelve referencias. */ }
  }
  return {doc};
 }
 if(b.op==="beat"||b.op==="lock"){
  const [row]=await query(`with pulse as (update studio_devices set seen=now(),active=true where id=$5)
   update studio_jobs set stage=$3,beat=now(),locked=locked or $4::boolean where ${owns} returning ticket`,
   [...key,str(b.stage,150,"Etapa"),b.op==="lock",pc]);
  return {active:!!row};
 }
 if(b.op==="read"){
  const [p]=await query(`select p.* from prospects p join studio_jobs j on p.id=j.prospect where ${owns} and (j.action<>'Revisar' or (p.boceto_url=j.original_url and ${crossReview("j")}))`,key);
  return {p};
 }
 if(b.op==="error"){
  await query(`update studio_jobs set state='error',stage=$3,finished=now() where ${owns}`,[...key,str(b.stage,200,"Error")]);
  return {};
 }
 if(b.op!=="finish")throw new HttpError(400,"Operación inválida");
 if(b.action==="Ruta"){
  const [job]=await query<{ids:number[]}>(`select route_input->'ids' as ids from studio_jobs where ${owns} and action='Ruta'`,key);
  if(!job)throw new HttpError(409,"Ruta cancelada");
  const result=Object.fromEntries(job.ids.map(id=>{
   const item=(b.value as Record<number,Record<string,unknown>>)?.[id];
   const ideal=str(item?.ideal,5,"Hora"),why=str(item?.why,250,"Motivo");
   if(!hhmm.test(ideal)||!why)throw new HttpError(400,"Recomendación inválida");
   return [id,{ideal,why}];
  }));
  const saved=await query(`update studio_jobs set route_result=$3::jsonb,state='done',stage='Listo',finished=now() where ${owns} and action='Ruta' returning ticket`,[...key,JSON.stringify(result)]);
  if(!saved.length)throw new HttpError(409,"Ruta cancelada");
  return {ok:true};
 }
 const action=oneOf(b.action,actions,"Acción");
 let value=str(b.value,action==="Guion"?15000:action==="Revisar"?30000:500,"Resultado");
 if(!value)throw new HttpError(400,"Falta resultado");
 if(action==="Guion"){
  const [job]=await query<{base:number|null,qr:boolean}>(`select (route_input->>'pitchBase')::int as base,pitch_offers ? 'Menú con código QR' as qr from studio_jobs where ${owns} and action='Guion'`,key);
  if(job?.base!=null) value=applyPitchPrice(value,job.base,job.qr);
 }
 const page=action==="Generar"||action==="Regenerar";
 if(page&&!/^https:\/\/boceto-1d6\.pages\.dev\/[a-z0-9-]+\/(opcion-\d+\/)?$/.test(value))throw new HttpError(400,"Link inválido");
 const set=action==="Guion"?"offers=coalesce(j.pitch_offers,p.offers),details=jsonb_set(p.details,'{script}',to_jsonb($4::text))":
  action==="Revisar"?"review=$4,review_at=now()":
  `boceto_engines=p.boceto_engines||jsonb_build_object($4::text,j.provider),bocetos=case when p.bocetos ? $4::text then p.bocetos when p.bocetos='[]' and p.boceto_url<>'' then jsonb_build_array(p.boceto_url,$4::text) else p.bocetos||jsonb_build_array($4::text) end`+
  (action==="Generar"?",boceto_url=$4,boceto_at=now(),message=case when p.message='' then $5 else p.message end,message_ready_at=null":"");
 const [result]=await query(`with job as (select * from studio_jobs where ${owns} and action=$3 for update),
 saved as (update prospects p set ${set},updated_at=now() from job j where p.id=j.prospect and p.status<>'descartado'
  and p.boceto_url=j.original_url and (j.action<>'Revisar' or ${crossReview("j")}) and (j.action<>'Guion' or (p.details->>'script') is not distinct from j.original_script) returning p.id)
 update studio_jobs set state='done',stage='Listo',finished=now(),route_result=case when action in ('Generar','Regenerar') then coalesce(route_result,'{}'::jsonb)||jsonb_build_object('url',$4::text) else route_result end where ticket=$1 and exists(select 1 from saved) returning ticket`,
 [...key,action,value,...(action==="Generar"?[str(b.message,5000,"Borrador")]:[])]);
 if(!result)throw new HttpError(409,"La ficha cambió o se canceló el trabajo");
 return {ok:true};
}

export async function jobs(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");
 const b=body(req);
 const token=bearer(req)??"";
 const digest=createHash("sha256").update(token).digest("hex");
 if(digest===device)return machine(b,"tower");
 if(token.length===44 && !token.startsWith("s_")){
  const [linked]=await query<{id:string}>("select id from studio_devices where digest=$1 and id<>'tower'",[digest]);
  if(linked)return machine(b,linked.id);
 }
 const {id:user}=await requireMember(req);
 if(!token.startsWith("s_")||!["pancho","agustin"].includes(user))throw new HttpError(403,"Sesión no autorizada");
 if(b.op!=="status" && await usesInitialPassword(user))throw new HttpError(403,"Cambiá la contraseña inicial en Ajustes para solicitar trabajos.");
 // Cada persona vincula o desvincula solo su propio equipo (Pancho: laptop de Codex; Agustín: su PC con Claude Code).
 if((b.op==="laptop"&&user==="pancho")||(b.op==="device"&&LINKABLE[user])){
  const d=LINKABLE[user];
  if(b.remove===true)await query("delete from studio_devices where id=$1",[d.id]);
  else {
   if(typeof b.code!=="string"||!/^[a-f0-9]{64}$/.test(b.code))throw new HttpError(400,"Código de equipo inválido");
   await query(`insert into studio_devices(id,digest,provider,owner,label,priority) values($1,$2,$3,$4,$5,$6) on conflict(id) do update
    set digest=excluded.digest,provider=excluded.provider,owner=excluded.owner,label=excluded.label,priority=excluded.priority,seen=null,active=false,next_reset=null,caps=null`,
    [d.id,b.code,d.provider,user,d.label,d.priority]);
  }
  return {};
 }
 if(b.op==="prefs"){
  const current=await prefsOf(user);
  if(b.set&&typeof b.set==="object"){
   const raw=b.set as Record<string,unknown>;
   const next:Record<string,unknown>={provider:provider(raw.provider,current.provider).id};
   // Modelo y razonamiento predeterminados por proveedor y tipo de trabajo (página o texto).
   for(const id of PROVIDER_IDS){
    const src=raw[id] as Record<string,{model?:unknown;effort?:unknown}>|undefined;
    if(!src||typeof src!=="object")continue;
    const caps=await capsOf(id),kept:Record<string,unknown>={};
    for(const kind of ["page","text"])if(src[kind]?.model)kept[kind]=pickModel(caps,src[kind].model,src[kind].effort);
    next[id]=kept;
   }
   await query(`insert into member_prefs(member,prefs) values($1,$2::jsonb) on conflict(member) do update set prefs=excluded.prefs,updated_at=now()`,[user,JSON.stringify(next)]);
   return next;
  }
  return current;
 }
 if(b.op==="pause"){
  // Detiene el trabajo y conserva lo hecho: el ejecutor guarda el borrador y «Reanudar» lo retoma.
  const mine=await query(`update studio_jobs set state='paused',stage='Pausado · Reanudá para continuar',finished=now()
   where ticket=$1 and state in ('queued','running') and not locked and (requester=$2 or provider=any($3::text[])) returning ticket`,
   [intId(b.ticket),user,PROVIDER_IDS.filter(id=>PROVIDERS[id].owner===user)]);
  if(!mine.length)throw new HttpError(409,"El trabajo cambió o está publicándose");
  return {};
 }
 if(b.op==="archive"){
  const tickets=Array.isArray(b.tickets)?b.tickets.slice(0,2100).map((id:unknown)=>intId(id)):[intId(b.ticket)]
  await query(`update studio_jobs set route_result=coalesce(route_result,'{}'::jsonb)||jsonb_build_object('hidden_'||$1::text,true)
    where ticket=any($2::int[]) and state not in ${active}`,[user,tickets])
  return {}
 }
 if(b.op==="monitor"){
  const [entry]=await query(`select ticket,prospect,route_result as report,beat,state,finished from studio_jobs
   where ticket=$1 and action in ('Generar','Regenerar')`,[intId(b.ticket)])
  if(!entry)throw new HttpError(404,"Boceto no encontrado")
  return entry
 }
 if(b.op==="rating"){
  const stars=intId(b.stars)
  if(stars<1||stars>5)throw new HttpError(400,"Valoración inválida")
  const saved=await query(`update studio_jobs set route_result=coalesce(route_result,'{}'::jsonb)||jsonb_build_object('rating',jsonb_build_object('stars',$2::int,'comment',$3::text,'by',$4::text))
    where ticket=$1 and state='done' and action in ('Generar','Regenerar') returning ticket`,[intId(b.ticket),stars,str(b.comment,1000,"Comentario"),user])
  if(!saved.length)throw new HttpError(409,"Solo se pueden valorar versiones completadas")
  return {ok:true}
 }
 if(b.op==="route")return enqueueRoute(user,await routeInput(b),null,await choice(user,b));
 if(b.op==="routeResult"){
  const [row]=await query(`select ticket,state,stage,route_input - 'shops' - 'history' - 'minutes' as config,route_result as advice
    from studio_jobs where action='Ruta' and requester=$1 and ticket=$2`,[user,intId(b.ticket)]);
  if(!row)throw new HttpError(404,"Ruta no encontrada");
  return row;
 }
 if(b.op==="enqueue"||b.op==="retry"){
  let batch=b.batch===true;
  let atReset=b.atReset===true;
  let pitchBase=b.pitchBase;
  let ids=b.ids,action=b.action,rawNotes=b.notes,offers=b.offers;
  let legacy=str(b.legacyUrl,500,"Versión");
  let previous:number|null=null;
  let pick=b.op==="retry"?null:await choice(user,b);
  if(b.op==="retry"){
    previous=intId(b.ticket);
    const [old]=await query("select prospect,action,route_input,requester,notes,pitch_offers,legacy_review,original_url,provider,model,effort from studio_jobs where ticket=$1 and state in ('error','cancelled','paused')",[previous]);
    if(!old)throw new HttpError(409,"No se puede reintentar");
    // Un reintento o reanudación sigue con la misma IA: nunca se cambia de proveedor sin pedirlo.
    pick={p:provider(old.provider),model:old.model as string|null,effort:old.effort as string|null};
    if(old.action==="Ruta"){
      if(old.requester!==user)throw new HttpError(403,"Solo puede reintentar quien pidió la ruta");
      return enqueueRoute(user,await routeInput(old.route_input as Record<string,unknown>),previous,pick);
    }
    pitchBase=(old.route_input as {pitchBase?:number}|null)?.pitchBase;
    batch=(old.route_input as {batch?:boolean}|null)?.batch===true;
    atReset=batch || (old.route_input as {schedule?:string}|null)?.schedule==="reset";
    legacy=old.legacy_review?String(old.original_url):''; ids=[old.prospect]; action=old.action; rawNotes=old.notes; offers=old.pitch_offers;
  }
  const a=oneOf(action,actions,"Acción");
  if(!Array.isArray(ids)||!ids.length||ids.length>2000||(ids.length>1&&a!=="Generar"))throw new HttpError(400,"Selección inválida");
  const notes=str(rawNotes,a==="Regenerar"?30000:2000,"Aclaraciones");
  if(notes && (a==="Revisar" || (a==="Guion" && offers==null)))throw new HttpError(400,"Aclaraciones inválidas");
  let choices:string|null=null;
  if(offers!=null){
    if(a!=="Guion" || !Array.isArray(offers) || offers.length>8)throw new HttpError(400,"Selección inválida");
    const items=offers.map(o=>str(o,60,"Oferta"));
    if(items.some(o=>!o || /[^\p{L} ,.-]/u.test(o)))throw new HttpError(400,"Oferta inválida");
    choices=JSON.stringify([...new Set(items)]);
  }
  if(pitchBase!=null && (a!=="Guion" || offers==null || typeof pitchBase!=="number" || !Number.isInteger(pitchBase) || pitchBase<1 || pitchBase>250))
    throw new HttpError(400,"Precio de guion inválido");
  const scheduled=(a==="Generar" || a==="Regenerar") && atReset;
  const {p:ai,model,effort}=pick!;
  batch=scheduled && ai.id==="codex" && batch;
  const start=initial(user,ai,scheduled);
  const inserted=await query(`insert into studio_jobs(prospect,name,requester,action,state,stage,previous,original_url,original_script,notes,pitch_offers,legacy_review,route_input,provider,model,effort)
   select id,name,$2,$3,$4,$5,$6,boceto_url,details->>'script',$7,$8::jsonb,($3='Revisar' and $9<>'' and boceto_url=$9 and boceto_engines->>boceto_url is null),$10::jsonb,$11,$12,$13 from prospects where id=any($1::int[]) and status<>'descartado'
   and ($3<>'Revisar' or boceto_engines->>boceto_url<>$11 or (boceto_engines->>boceto_url is null and $9=boceto_url and $9<>'')) and ($3='Guion' or ($3='Generar')=(boceto_url='')) order by array_position($1::int[],id)
   on conflict do nothing returning ticket`,[ids.map(id=>intId(id)),user,a,start.state,start.stage,previous,notes,choices,legacy,scheduled?JSON.stringify({schedule:"reset",...(batch?{batch:true}:{})}):pitchBase!=null?JSON.stringify({pitchBase}):null,ai.id,model,effort]);
  if(a==="Revisar" && !inserted.length)throw new HttpError(409,"Revisá la versión, la IA de origen y los trabajos activos.");
  return {count:inserted.length,state:start.state};
 }
 if(b.op==="approve"||b.op==="cancel"){
  const approve=b.op==="approve";
  const [job]=await query<{provider:ProviderId}>("select provider from studio_jobs where ticket=$1",[intId(b.ticket)]);
  if(!job)throw new HttpError(404,"Trabajo no encontrado");
  const ai=provider(job.provider);
  // Aprueba el dueño del equipo que va a ejecutarlo. Cancela quien lo pidió o el dueño del equipo.
  if(approve&&user!==ai.owner)throw new HttpError(403,"Solo "+(ai.owner==="pancho"?"Pancho":"Agustín")+" puede aprobar trabajos de "+ai.name);
  const changed=await query(`update studio_jobs set ${approve?"state='queued',stage=case when action in ('Generar','Regenerar') and route_input->>'schedule'='reset' then $2 else 'En cola' end":"state='cancelled',stage='Cancelado',finished=now()"}
   where ticket=$1 and ${approve?"state='approval'":"state in "+active+" and not locked and (requester=$2 or $3::boolean)"} returning ticket`,
   approve?[intId(b.ticket),waiting(ai)]:[intId(b.ticket),user,user===ai.owner]);
  if(!changed.length)throw new HttpError(409,"El trabajo cambió o está publicándose");
  return {};
 }
 if(b.op!=="status")throw new HttpError(400,"Operación inválida");
 await query(maintainQueue);
 const devices=await query("select id,provider,owner,label,priority,caps,seen,active,next_reset,seen>now()-case when active then interval '35 seconds' else interval '150 seconds' end as online from studio_devices order by provider,priority,seen desc nulls last");
 if(!devices.some(d=>d.provider==="codex"&&d.caps))for(const d of devices)if(d.provider==="codex")d.caps=initialCodex;
 const rows=await query(`select ticket,prospect as id,name,action,provider,model,effort,device,route_result->'usage' as usage,coalesce(route_result ? ('hidden_'||$2::text),false) as hidden,(action in ('Generar','Regenerar') and route_input->>'schedule'='reset') as at_reset,
   route_input->>'batch'='true' as batch,route_input->>'schedule'='ready' as released,case when state='approval' then concat_ws(' · ', 'Base USD ' || (route_input->>'pitchBase'), nullif(array_to_string(array(select jsonb_array_elements_text(pitch_offers)), ', '),''),nullif(notes,'')) end as notes,requester,state,stage,created,finished,locked,previous,beat,
 case when action in ('Generar','Regenerar') then route_result->>'url' end as published,
 case when action in ('Generar','Regenerar') then route_result->'rating'->>'stars' end as stars,state in ${active} as busy
 from studio_jobs where state in ${active} or ticket<$1 order by (state in ${active}) desc,ticket desc limit 2100`,[b.before?intId(b.before):2147483647,user]);
 const providers=PROVIDER_IDS.map(id=>({...PROVIDERS[id],online:devices.some(d=>d.provider===id&&d.online),linked:devices.some(d=>d.provider===id&&(d.id==="tower"||d.seen))}));
 return {devices,providers,prefs:await prefsOf(user),linkable:LINKABLE[user]?.id??null,active:devices.some(d=>d.active&&d.online),online:devices.some(d=>d.online),seen:devices[0]?.seen,jobs:rows};
}

function applyPitchPrice(script:string,base:number,qr:boolean){
 const section=/^Para una web como esta, el precio base [^\r\n]*/m;
 const menu=/Si quieren sumar una carta con código QR, serían 30 dólares más\. En ese caso, la web les quedaría en \d+ dólares\./;
 if(!section.test(script) || qr!==menu.test(script)) throw new HttpError(409,"Revisá la plantilla de precios del guion");
 const percent=((250-base)*0.4).toLocaleString("es-UY",{maximumFractionDigits:1});
 const offer=base<250 ? ` Como estamos ampliando nuestro portfolio con negocios de la zona, les ofrecemos un ${percent}% de descuento sobre la base. Les queda en ${base} dólares.` : "";
 return script.replace(section,`La página web base cuesta 250 dólares.${offer} Es un pago único, sin mensualidad.`)
  .replace(menu,`El menú con código QR es opcional y se cobra aparte. Son 30 dólares más, así que la web con el menú les quedaría en ${base+30} dólares.`);
}
