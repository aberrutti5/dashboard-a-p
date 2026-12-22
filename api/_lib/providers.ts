// Proveedores de IA que ejecutan trabajos del estudio en el equipo de su dueño.
// Para sumar otro proveedor: agregarlo acá (y en src/providers.ts), vincular su equipo y
// hacer que su ejecutor hable el mismo protocolo de /api/me (poll, beat, read, finish…).
// La cola, las aprobaciones, la revisión cruzada y el registro son comunes a todos.
import {HttpError} from "./http.js";

export type ProviderId="codex"|"claude";
export type Provider={id:ProviderId;name:string;owner:string};

export const PROVIDERS:Record<ProviderId,Provider>={
 codex:{id:"codex",name:"ChatGPT Codex",owner:"pancho"},
 claude:{id:"claude",name:"Claude Code",owner:"agustin"},
};
export const PROVIDER_IDS=Object.keys(PROVIDERS) as ProviderId[];
// Predeterminado de cada persona si todavía no eligió otro en Ajustes.
export const DEFAULT_PROVIDER:Record<string,ProviderId>={pancho:"codex",agustin:"claude"};
// Equipo que cada persona puede vincular desde Trabajos (id, proveedor y prioridad dentro del proveedor).
export const LINKABLE:Record<string,{id:string;provider:ProviderId;label:string;priority:number}>={
 pancho:{id:"laptop",provider:"codex",label:"Laptop",priority:1},
 agustin:{id:"agus-pc",provider:"claude",label:"PC de Agustín",priority:0},
};

export function provider(value:unknown,fallback?:ProviderId):Provider{
 const id=value==null||value===""?fallback:value;
 if(typeof id!=="string"||!(id in PROVIDERS))throw new HttpError(400,"IA inválida");
 return PROVIDERS[id as ProviderId];
}

// Lo que el ejecutor declara que su equipo puede usar. Solo se guardan ids cortos y conocidos.
export type Caps={models:{id:string;label:string;efforts:string[]}[];defaults:Record<string,{model:string;effort:string}>};
const EFFORTS=["minimal","low","medium","high","xhigh","max","ultra","persistent"];
const word=(s:unknown,n=40)=>typeof s==="string"&&/^[\w.\- ]{1,40}$/.test(s)?s.slice(0,n):"";
export function cleanCaps(raw:unknown):Caps|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;
 if(!Array.isArray(r.models))return null;
 const models=r.models.slice(0,12).flatMap((m:Record<string,unknown>)=>{
  const id=word(m?.id),label=word(m?.label)||id;
  const efforts=Array.isArray(m?.efforts)?m.efforts.filter((e:unknown)=>typeof e==="string"&&EFFORTS.includes(e)):[];
  return id?[{id,label,efforts}]:[];
 });
 const defaults:Caps["defaults"]={};
 if(r.defaults&&typeof r.defaults==="object")for(const [k,v] of Object.entries(r.defaults as Record<string,{model?:unknown;effort?:unknown}>)){
  const m=models.find(x=>x.id===v?.model);
  if(m&&["Generar","Regenerar","Revisar","Guion","Ruta"].includes(k))defaults[k]={model:m.id,effort:m.efforts.includes(String(v.effort))?String(v.effort):""};
 }
 return models.length?{models,defaults}:null;
}

/** Valida modelo y razonamiento contra lo que declaró algún equipo del proveedor. Sin declaración, decide el equipo. */
export function pickModel(caps:Caps[],model:unknown,effort:unknown):{model:string|null;effort:string|null}{
 if(model==null||model==="")return {model:null,effort:null};
 const m=caps.flatMap(c=>c.models).find(x=>x.id===model);
 if(!m)throw new HttpError(400,"Ese modelo no está disponible en el equipo");
 if(effort==null||effort==="")return {model:m.id,effort:null};
 if(!m.efforts.includes(String(effort)))throw new HttpError(400,"Ese nivel de razonamiento no está disponible");
 return {model:m.id,effort:String(effort)};
}

// Catálogo de la torre hasta que el primer ejecutor Codex anuncie sus opciones.
const ids=["gpt-6.3-astra","gpt-6.2-astra","gpt-6.2-sol","gpt-6.1-terra","gpt-6.1-sol","gpt-6-astra","gpt-6-sol","gpt-6-luna","gpt-5.6-luna"];
const models=ids.map(id=>({
 id,label:id.replace(/^gpt-/, "GPT-").replace(/-([a-z])/,(_,c)=>" "+c.toUpperCase()),
 efforts:["low","medium","high","xhigh","max",...id.endsWith("-luna")?[]:["ultra"],...id==="gpt-6.3-astra"?["persistent"]:[]]
}));
export const initialCodex:Caps={models,defaults:Object.fromEntries(
 ["Generar","Regenerar","Revisar","Guion","Ruta"].map(action=>[action,{
  model:"gpt-6.3-astra",effort:["Generar","Regenerar"].includes(action)?"xhigh":"medium"
 }])
)};
