import {createHash,randomUUID} from "node:crypto";
import type {VercelRequest,VercelResponse} from "@vercel/node";
import {bearer,requireMember,usesInitialPassword} from "./auth.js";
import {query} from "./db.js";
import {body,HttpError,intId,oneOf,str} from "./http.js";

const device="7db9b51ef62313e994c7a1a77e6bfc5b07d1ddfbc8a808ffb1f793a8cce2aa12";
const actions=["Generar","Regenerar","Revisar","Guion"] as const;
const active="('approval','queued','running')";
const expire=`update studio_jobs set state='error',stage='Conexión interrumpida. Verificá el resultado antes de reintentar.',finished=now()
 where state='running' and beat < now()-interval '3 minutes'`;
async function machine(b:Record<string,unknown>){
 if(b.op==="poll"){
  if(b.protocol!==2)throw new HttpError(426,"Actualizá el ejecutor");
  await query(expire);
  // Este dispositivo solo ejecuta Codex. Descartar revisiones incompatibles pendientes.
  await query(`update studio_jobs j set state='error',finished=now(),stage='La versión cambió o requiere otra IA'
    where j.action='Revisar' and j.state='queued' and not exists
      (select 1 from prospects p where p.id=j.prospect and p.boceto_url=j.original_url and p.boceto_engines->>j.original_url='claude')`);
  const [row]=await query(`with candidate as (
    select ticket from studio_jobs where state='queued' and (action<>'Revisar' or exists(select 1 from prospects p where p.id=studio_jobs.prospect and p.boceto_url=studio_jobs.original_url and p.boceto_engines->>p.boceto_url='claude')) and (notes='' or $2::boolean) and (pitch_offers is null or $3::boolean) and not exists(select 1 from studio_jobs where state='running')
    order by ticket limit 1 for update skip locked
  ), claim as (
    update studio_jobs j set state='running',stage='Preparando ficha',lease=$1,beat=now()
    from candidate c where j.ticket=c.ticket and j.state='queued' returning j.*
  ), pulse as (
    insert into studio_machine(id,seen,active) values(1,now(),exists(select 1 from claim) or exists(select 1 from studio_jobs where state='running'))
    on conflict(id) do update set seen=now(), active=excluded.active returning active
  ) select ticket,action,notes,pitch_offers as offers,requester,lease,prospect as id,active from pulse left join claim on true`,[randomUUID(),b.supportsNotes===true,b.supportsPitch===true]);
  return {job:row?.ticket?row:null,retry:!!row?.active&&!row?.ticket};
 }
 const key=[intId(b.ticket),str(b.lease,64,"Ejecución")];
 const owns="ticket=$1 and lease=$2 and state='running'";
 if(b.op==="beat"||b.op==="lock"){
  const [row]=await query(`with pulse as (update studio_machine set seen=now(),active=true where id=1)
   update studio_jobs set stage=$3,beat=now(),locked=locked or $4::boolean where ${owns} returning ticket`,
   [...key,str(b.stage,150,"Etapa"),b.op==="lock"]);
  return {active:!!row};
 }
 if(b.op==="read"){
  const [p]=await query(`select p.* from prospects p join studio_jobs j on p.id=j.prospect where ${owns} and (j.action<>'Revisar' or (p.boceto_url=j.original_url and p.boceto_engines->>p.boceto_url='claude'))`,key);
  return {p};
 }
 if(b.op==="error"){
  await query(`update studio_jobs set state='error',stage=$3,finished=now() where ${owns}`,[...key,str(b.stage,200,"Error")]);
  return {};
 }
 if(b.op!=="finish")throw new HttpError(400,"Operación inválida");
 const action=oneOf(b.action,actions,"Acción");
 const value=str(b.value,action==="Guion"?15000:action==="Revisar"?30000:500,"Resultado");
 if(!value)throw new HttpError(400,"Falta resultado");
 const page=action==="Generar"||action==="Regenerar";
 if(page&&!/^https:\/\/boceto-1d6\.pages\.dev\/[a-z0-9-]+\/(opcion-\d+\/)?$/.test(value))throw new HttpError(400,"Link inválido");
 const set=action==="Guion"?"offers=coalesce(j.pitch_offers,p.offers),details=jsonb_set(p.details,'{script}',to_jsonb($4::text))":
  action==="Revisar"?"review=$4,review_at=now()":
  `boceto_engines=p.boceto_engines||jsonb_build_object($4::text,'codex'),bocetos=case when p.bocetos ? $4::text then p.bocetos when p.bocetos='[]' and p.boceto_url<>'' then jsonb_build_array(p.boceto_url,$4::text) else p.bocetos||jsonb_build_array($4::text) end`+
  (action==="Generar"?",boceto_url=$4,boceto_at=now(),message=case when p.message='' then $5 else p.message end,message_ready_at=null":"");
 const [result]=await query(`with job as (select * from studio_jobs where ${owns} and action=$3 for update),
 saved as (update prospects p set ${set},updated_at=now() from job j where p.id=j.prospect and p.status<>'descartado'
  and p.boceto_url=j.original_url and (j.action<>'Revisar' or p.boceto_engines->>p.boceto_url='claude') and (j.action<>'Guion' or (p.details->>'script') is not distinct from j.original_script) returning p.id)
 update studio_jobs set state='done',stage='Listo',finished=now() where ticket=$1 and exists(select 1 from saved) returning ticket`,
 [...key,action,value,...(action==="Generar"?[str(b.message,5000,"Borrador")]:[])]);
 if(!result)throw new HttpError(409,"La ficha cambió o se canceló el trabajo");
 return {ok:true};
}

export async function jobs(req:VercelRequest,res:VercelResponse){
 res.setHeader("Cache-Control","no-store");
 const b=body(req);
 const token=bearer(req)??"";
 if(createHash("sha256").update(token).digest("hex")===device)return machine(b);
 const {id:user}=await requireMember(req);
 if(!token.startsWith("s_")||!["pancho","agustin"].includes(user))throw new HttpError(403,"Sesión no autorizada");
 if(b.op!=="status" && await usesInitialPassword(user))throw new HttpError(403,"Cambiá la contraseña inicial en Ajustes para solicitar trabajos.");
 if(b.op==="enqueue"||b.op==="retry"){
  let ids=b.ids,action=b.action,rawNotes=b.notes,offers=b.offers;
  let previous:number|null=null;
  if(b.op==="retry"){
    previous=intId(b.ticket);
    const [old]=await query("select prospect,action,notes,pitch_offers from studio_jobs where ticket=$1 and state in ('error','cancelled')",[previous]);
    if(!old)throw new HttpError(409,"No se puede reintentar");
    ids=[old.prospect]; action=old.action; rawNotes=old.notes; offers=old.pitch_offers;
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
  const inserted=await query(`insert into studio_jobs(prospect,name,requester,action,state,stage,previous,original_url,original_script,notes,pitch_offers)
   select id,name,$2,$3,$4,$5,$6,boceto_url,details->>'script',$7,$8::jsonb from prospects where id=any($1::int[]) and status<>'descartado'
   and ($3<>'Revisar' or boceto_engines->>boceto_url='claude') and ($3='Guion' or ($3='Generar')=(boceto_url='')) order by array_position($1::int[],id)
   on conflict do nothing returning ticket`,[ids.map(id=>intId(id)),user,a,user==="pancho"?"queued":"approval",user==="pancho"?"En cola":"Esperando aprobación de Pancho",previous,notes,choices]);
  if(a==="Revisar" && !inserted.length)throw new HttpError(409,"Codex solo puede revisar una versión de Claude Code disponible y sin trabajos activos.");
  return {count:inserted.length};
 }
 if(b.op==="approve"||b.op==="cancel"){
  const approve=b.op==="approve";
  if(approve&&user!=="pancho")throw new HttpError(403,"Solo Pancho puede aprobar");
  const changed=await query(`update studio_jobs set ${approve?"state='queued',stage='En cola'":"state='cancelled',stage='Cancelado',finished=now()"}
   where ticket=$1 and ${approve?"state='approval'":"state in "+active+" and not locked and (requester=$2 or $2='pancho')"} returning ticket`,
   approve?[intId(b.ticket)]:[intId(b.ticket),user]);
  if(!changed.length)throw new HttpError(409,"El trabajo cambió o está publicándose");
  return {};
 }
 if(b.op!=="status")throw new HttpError(400,"Operación inválida");
 await query(expire);
 const [pc]=await query("select seen>now()-case when active then interval '35 seconds' else interval '11 minutes' end as online,seen,active from studio_machine where id=1");
 const rows=await query(`select ticket,prospect as id,name,action,case when state='approval' then concat_ws(' · ', nullif(array_to_string(array(select jsonb_array_elements_text(pitch_offers)), ', '),''),nullif(notes,'')) end as notes,requester,state,stage,created,finished,locked,previous,state in ${active} as busy
 from studio_jobs where state in ${active} or ticket<$1 order by (state in ${active}) desc,ticket desc limit 2100`,[b.before?intId(b.before):2147483647]);
 return {active:pc?.active??false,online:pc?.online??false,seen:pc?.seen,jobs:rows};
}
