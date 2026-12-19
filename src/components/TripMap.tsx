import {useEffect,useRef,useState} from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type {Plan} from "../itinerary";

export default function TripMap({plan}:{plan:Plan}){
 const ref=useRef<HTMLDivElement>(null);
 const [loaded,setLoaded]=useState(false);
 const coords=[plan.start,...plan.stops.map(s=>s.at),...(plan.finish?[plan.finish]:[])];
 const points=coords.map(p=>[p.lng,p.lat] as [number,number]);
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 const flat=points.map(([x,y])=>[30+340*(x-Math.min(...xs))/(Math.max(...xs)-Math.min(...xs)||1),180-150*(y-Math.min(...ys))/(Math.max(...ys)-Math.min(...ys)||1)]);
 useEffect(()=>{
  let map:maplibregl.Map|undefined,off=false;
  try{
   const bounds=new maplibregl.LngLatBounds();
   points.forEach(pt=>bounds.extend(pt));
   const m=new maplibregl.Map({container:ref.current!,style:"https://tiles.openfreemap.org/styles/positron",bounds,fitBoundsOptions:{padding:45,maxZoom:16},scrollZoom:false});
   map=m;
   m.addControl(new maplibregl.NavigationControl({showCompass:false}));
   m.on("load",()=>{
    if(off)return;
    m.addSource("trip",{type:"geojson",data:{type:"Feature",properties:{},geometry:{type:"LineString",coordinates:plan.line.length?plan.line.map(p=>[p.lng,p.lat]):points}}});
    m.addLayer({id:"trip",type:"line",source:"trip",paint:{"line-color":"#006eac","line-width":4,"line-dasharray":plan.line.length?[1,0]:[2,2]}});
    points.forEach((pt,i)=>{
     if(i===points.length-1&&pt.join()===points[0].join())return;
     const el=document.createElement("div");el.className="trip-pin";el.textContent=i===0?"S":i>plan.stops.length?"F":String(i);
     new maplibregl.Marker({element:el}).setLngLat(pt).addTo(m);
    });
    setLoaded(true);
   });
  }catch{setLoaded(false)}
  return ()=>{off=true;map?.remove()};
 },[plan]);
 return <div className="trip-map"><div ref={ref} style={{height:"100%"}}/>
 {!loaded&&<div className="trip-sketch"><svg viewBox="0 0 400 210" width="100%" height="85%"><polyline points={flat.map(a=>a.join(",")).join(" ")} fill="none" stroke="var(--accent)" strokeDasharray="5 4" strokeWidth="3"/>{flat.map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="13" fill="#00789f"/><text x={x} y={y+5} fill="white" textAnchor="middle">{i===0?"S":i>plan.stops.length?"F":i}</text></g>)}</svg>Esquema de paradas · Sin mapa de calles</div>}
 </div>
}