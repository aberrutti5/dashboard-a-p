import type {Prospect} from "./types";
import {score} from "./prospects";

export type Point={lat:number;lng:number};
export type Config={date:string;time:string;limit:string;duration:number;buffer:number;origin:string;address:string;back:boolean;mode:string;notes:string;ai:boolean;traffic:number};
export type Visit={stamp:number;status:string;note:string;date:string;time:string;preferred:string;next:string};
export type Advice={ideal:string;why:string};
type Leg={km:number;min:number};
type Stop=Leg & {id:number;at:Point;arrival:number;end:number;wait:number;hours:string;reason:string;quality:number;walk:boolean;unknown:boolean};
export type Plan={config:Config;start:Point;finish?:Point;stops:Stop[];excluded:{id:number;why:string}[];end:number;km:number;drive:number;approx:boolean;line:Point[];ai:boolean;returnLeg?:Leg;departure:number};
export const minutes=(t:string)=>Number(t.split(":")[0])*60+Number(t.split(":")[1]);
export const clock=(t:number)=>String(Math.floor(t/60)%24).padStart(2,"0")+":"+String(t%60).padStart(2,"0")+(t>=1440?" (+1)":"");
export const xy=(c:Point)=>c.lng.toFixed(6)+","+c.lat.toFixed(6);
export const gps=(c:Point)=>c.lat+","+c.lng;
const days=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
const normalize=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const dow=(date:string)=>new Date(date+"T12:00:00Z").getUTCDay();
export function windows(p:Prospect,date:string){
  const lines=p.details?.hours||[];
  const day=dow(date);
  const spans:number[][]=[];
  let label="",known=false;
  for(const shift of [-1,0]){
    const dayIndex=(day+shift+7)%7;
    const d=new Date(date+"T12:00Z"); d.setUTCDate(d.getUTCDate()+shift);
    const exact=lines.find(l=>l.startsWith(d.toISOString().slice(0,10)));
    const line=exact||lines.find(l=>{
      const names=normalize(l).match(/domingo|lunes|martes|miercoles|jueves|viernes|sabado/g)||[];
      const nums=names.map(n=>days.map(normalize).indexOf(n));
      if(nums.length===2&&/\s+a\s+|\s+al\s+|[-–]/.test(l.split(/\d/)[0]))return (dayIndex-nums[0]+7)%7<=(nums[1]-nums[0]+7)%7;
      return nums.includes(dayIndex)||/todos los d[ií]as|diario/i.test(l);
    });
    if(!line)continue;
    if(!shift)label=line;
    const text=line.replace(/^\d{4}-\d\d-\d\d/,"").replace(/[\u202f\u00a0]/g," ");
    if(/cerrado/i.test(text)){if(!shift)known=true;continue}
    if(/24 horas/i.test(text)){if(!shift){known=true;spans.push([0,1460])}continue}
    const times=[...text.matchAll(/(\d{1,2})(?::(\d\d))?\s*([ap]\.?\s*m\.?)?/gi)].map(m=>{
      let h=Number(m[1]); if(m[3])h=h%12+(/^p/i.test(m[3])?12:0);
      return h*60+Number(m[2]||0);
    });
    for(let i=0;i+1<times.length;i+=2){
      const a=times[i]+1440*shift,b=times[i+1]+1440*shift+(times[i+1]<=times[i]?1440:0);
      if(!shift)known=true;
      if(b>0)spans.push([a,b]);
    }
  }
  if(!known&&!spans.length)spans.push([0,1460]);
  return {spans,unknown:!known,label:label||"Horario sin confirmar"};
}
const distance=(a:Point,b:Point)=>111.2*Math.hypot(a.lat-b.lat,(a.lng-b.lng)*Math.cos(a.lat*Math.PI/180));
const base="https://router.project-osrm.org/";
async function road(url:string){
  const r=await fetch(base+url,{signal:AbortSignal.timeout(6500)});
  const data=await r.json(); if(data.code!=="Ok")throw Error();return data;
}
export async function matrix(points:Point[]){
  try{
    const data=await road("table/v1/driving/"+points.map(xy).join(";")+"?annotations=duration,distance");
    const legs=points.map((_,i)=>points.map((_,j)=>{
      const km=data.distances[i][j],sec=data.durations[i][j];
      if(!Number.isFinite(km)||!Number.isFinite(sec))throw Error();
      return {km:km/1000,min:Math.ceil(sec/60)};
    }));
    return {legs,approx:false};
  }catch{
    return {approx:true,legs:points.map(a=>points.map(b=>{
      const km=distance(a,b)*1.3;return {km,min:Math.ceil(km*60/30)};
    }))};
  }
}
export async function geometry(points:Point[]){
  if(points.length<2)return [];
  try{
    const data=await road("route/v1/driving/"+points.map(xy).join(";")+"?overview=simplified&geometries=geojson");
    return data.routes[0].geometry.coordinates.map(([lng,lat]:number[])=>({lat,lng})) as Point[];
  }catch{return []}
}

function busy(p:Prospect,t:number,day:number){
  const cat=normalize(p.category),h=t/60;
  if(/cafe|panader/.test(cat))return h<10||h>=16&&h<19;
  if(/gimnas|fitness/.test(cat))return h<10||h>=18&&h<21;
  if(/peluquer|barber/.test(cat))return day===5||day===6;
  if(/cervec|bar\b/.test(cat))return h>=20;
  if(/restaur|pizza|parrill|gastron|comida/.test(cat))return h>=12&&h<15||h>=20;
  return h>=12&&h<14;
}
export function solve(ps:Prospect[],config:Config,start:Point,finish:Point|undefined,legs:Leg[][],approx:boolean,advice:Record<number,Advice>,history:Record<number,Visit>):Plan{
  const day=dow(config.date),departure=minutes(config.time),limit=config.limit?minutes(config.limit):1440;
  const slots=ps.map(p=>windows(p,config.date));
  const ride=(i:number,j:number)=>({...legs[i][j],min:Math.ceil(legs[i][j].min*(1+config.traffic/100))});
  const mode=config.mode;
  type State={last:number;end:number;stops:Stop[];cost:number;km:number;drive:number;seen:Set<number>};
  let beam:State[]=[{last:0,end:departure,stops:[],cost:0,km:0,drive:0,seen:new Set()}];
  const rank=(s:State)=>s.cost+(finish?ride(s.last,ps.length+1).min:0);
  let best=beam[0];
  for(let n=0;n<ps.length;n++){
    const next:State[]=[];
    for(const state of beam)ps.forEach((p,index)=>{
      if(state.seen.has(index))return;
      const slot=slots[index],leg=ride(state.last,index+1),prior=history[p.id],hint=advice[p.id];
      const ready=state.end+leg.min+config.buffer;
      const preferred=prior?.preferred||hint?.ideal||"";
      const ideal=preferred?minutes(preferred):NaN;
      const times=new Set<number>();
      for(const [a,b] of slot.spans){
        const first=Math.max(ready,a+5),last=Math.min(limit-config.duration,b-Math.max(20,config.duration+5));
        for(const t of [first,ideal,first+15,first+30,first+60]){
          if(t>=first&&t<=last&&t<1440)times.add(t);
        }
      }
      let pick:Stop|undefined,price=Infinity;
      for(const t of times){
        const end=t+config.duration;
        if(finish&&end+ride(index+1,ps.length+1).min>limit)continue;
        const rush=busy(p,t,day)||busy(p,end-1,day);
        const near=Math.abs(t-ideal)<=30;
        const quality=slot.unknown?0:near&&prior?.preferred?2:rush?0:near||!preferred?2:1;
        const penalty=(2-quality)*(mode==="opportunity"?42:mode==="short"?1:mode==="count"?3:13);
        const wait=t-ready;
        const timing=preferred&&Number.isFinite(ideal)?Math.min(150,Math.abs(t-ideal))*(prior?.preferred?1.6:mode==="opportunity"?0.85:0.32):0;
        const cost=penalty+timing+wait*(mode==="opportunity"?0.45:1)+leg.min+(mode==="short"?leg.km*6:leg.km*0.8)-score(p)*0.035;
        if(cost>=price)continue;
        price=cost;
        const reason=slot.unknown?"Confirmá el horario antes de ir.":near&&prior?.preferred?"Cerca de la hora recomendada en la visita anterior.":rush?"Posible hora pico. Consultá si pueden atenderte.":near&&hint?hint.why:"Fuera de las horas pico estimadas del rubro.";
        pick={...leg,at:p.details.location!,id:p.id,arrival:t,end,quality,reason,wait,hours:slot.label,walk:state.last!==0&&leg.km<=.4,unknown:slot.unknown};
      }
      if(!pick)return;
      next.push({last:index+1,end:pick.end,seen:new Set([...state.seen,index]),stops:[...state.stops,pick],cost:state.cost+price,km:state.km+leg.km,drive:state.drive+leg.min});
    });
    if(!next.length)break;
    next.sort((a,b)=>rank(a)-rank(b));
    beam=next.slice(0,120);
    if(mode==="count" || !best.stops.length || rank(beam[0])-rank(best)<(beam[0].stops.length-best.stops.length)*(mode==="opportunity"?75:105))best=beam[0];
  }
  const excluded=ps.flatMap((p,i)=>{
    if(best.seen.has(i))return [];
    const available=slots[i].spans.filter(([,b])=>b>=departure+20);
    const opening=available.length?Math.min(...available.map(([a])=>a)):null;
    if(opening!==null&&opening>departure&&opening+config.duration+5>limit)return [{id:p.id,why:"Abre a las "+clock(opening)+", sin tiempo para visitar antes del límite. Probá desde las "+clock(opening+10)+"."}];
    if(opening!==null&&opening>best.end+90)return [{id:p.id,why:"Abre a las "+clock(opening)+". Evitá una espera larga y organizá otra salida desde las "+clock(opening+10)+"."}];
    let suggestion="";
    for(let k=1;k<=7;k++){
      const d=new Date(config.date+"T12:00Z");d.setUTCDate(d.getUTCDate()+k);
      const slot=windows(p,d.toISOString().slice(0,10));
      const interval=slot.spans.find(([a,b])=>a>=0&&b-a>config.duration+25);
      if(!slot.unknown&&interval){suggestion=" Probá el "+days[d.getUTCDay()]+" desde las "+clock(interval[0]+15)+".";break}
    }
    return [{id:p.id,why:(slots[i].spans.length?"No hay margen para otra visita en esta ruta.":"Cerrado ese día.")+suggestion}];
  });
  const back=best.stops.length&&finish?ride(best.last,ps.length+1):undefined;
  return {config,start,finish,stops:best.stops,excluded,departure,end:best.end+(back?.min||0),km:best.km+(back?.km||0),drive:best.drive+(back?.min||0),returnLeg:back,approx,line:[],ai:!!Object.keys(advice).length};
}
