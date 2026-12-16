import "maplibre-gl/dist/maplibre-gl.css";
import maplibregl, { type StyleSpecification } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useApi } from "../api";
import { ROUTE_START } from "../config";
import { CHANNELS, type Prospect } from "../types";
import { Loading } from "./Loading";

// Ruta para entregar en persona los de la fase 2.
// Coordenadas: Google Places (desde el servidor, se guardan en el prospecto).
// Orden y recorrido: OSRM (ruteo libre sobre OpenStreetMap).
// Mapa: MapLibre con el estilo de OpenFreeMap (sin clave), repintado con los colores del dashboard.

type Point = { lat: number; lng: number };
type Stop = { p: Prospect; at: Point; leg?: { km: number; min: number } };
type Route = { stops: Stop[]; line: [number, number][]; km: number; min: number; straight: boolean };

const OSRM = "https://router.project-osrm.org/trip/v1/driving";

async function trip(start: Point, located: { p: Prospect; at: Point }[]): Promise<Route> {
  const coords = [start, ...located.map((x) => x.at)].map((c) => `${c.lng.toFixed(6)},${c.lat.toFixed(6)}`).join(";");
  const r = await fetch(`${OSRM}/${coords}?source=first&roundtrip=false&geometries=geojson&overview=full`);
  const data = (await r.json()) as {
    code: string;
    waypoints: { waypoint_index: number }[];
    trips: { distance: number; duration: number; geometry: { coordinates: [number, number][] }; legs: { distance: number; duration: number }[] }[];
  };
  if (data.code !== "Ok" || !data.trips?.[0]) throw new Error(data.code);
  const t = data.trips[0];
  const order = located
    .map((x, i) => ({ ...x, n: data.waypoints[i + 1].waypoint_index }))
    .sort((a, b) => a.n - b.n);
  return {
    stops: order.map((x, i) => ({ p: x.p, at: x.at, leg: t.legs[i] && { km: t.legs[i].distance / 1000, min: t.legs[i].duration / 60 } })),
    line: t.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    km: t.distance / 1000,
    min: t.duration / 60,
    straight: false,
  };
}

/** Si el ruteo no responde: el más cercano primero, en línea recta. */
function nearest(start: Point, located: { p: Prospect; at: Point }[]): Route {
  const dist = (a: Point, b: Point) => {
    const rad = Math.PI / 180;
    const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
    const y = (b.lat - a.lat) * rad;
    return Math.hypot(x, y) * 6371;
  };
  const left = [...located];
  const stops: Stop[] = [];
  let here = start;
  let km = 0;
  while (left.length) {
    left.sort((a, b) => dist(here, a.at) - dist(here, b.at));
    const next = left.shift()!;
    const d = dist(here, next.at);
    km += d;
    stops.push({ ...next, leg: { km: d, min: NaN } });
    here = next.at;
  }
  return { stops, line: [start, ...stops.map((s) => s.at)].map((c) => [c.lat, c.lng]), km, min: NaN, straight: true };
}

const fmtKm = (km: number) => `${km < 10 ? km.toLocaleString("es-UY", { maximumFractionDigits: 1 }) : Math.round(km)} km`;
const fmtMin = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${Math.round(min % 60)} min` : `${Math.max(1, Math.round(min))} min`);

/** Link a Google Maps con el recorrido en ese orden (Maps acepta hasta 9 paradas intermedias). */
function mapsLink(start: Point, stops: Stop[]) {
  const s = stops.slice(0, 10);
  const c = (x: Point) => `${x.lat},${x.lng}`;
  const q = new URLSearchParams({ api: "1", origin: c(start), destination: c(s[s.length - 1].at), travelmode: "driving" });
  if (s.length > 1) q.set("waypoints", s.slice(0, -1).map((x) => c(x.at)).join("|"));
  return `https://www.google.com/maps/dir/?${q}`;
}

function isDark() {
  const t = document.documentElement.dataset.theme;
  return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
}

/** Marcador: MapLibre mueve el elemento con transform, así que el círculo va adentro (para poder agrandarlo). */
function pin(text: string, cls = "") {
  const el = document.createElement("span");
  const dot = document.createElement("span");
  dot.className = `rm-pin ${cls}`;
  dot.textContent = text;
  el.appendChild(dot);
  return el;
}

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Estilo de OpenFreeMap con los colores de la página: fondo, agua en cian, verdes y calles suaves. */
async function mapStyle(): Promise<StyleSpecification> {
  const dark = isDark();
  const style = (await (await fetch(`https://tiles.openfreemap.org/styles/${dark ? "dark" : "positron"}`)).json()) as StyleSpecification;
  const bg = css("--bg"), surface = css("--surface"), line = css("--line"), muted = css("--muted"), ink = css("--ink");
  const mix = (a: string, b: string, pct: number) => `color-mix(in srgb, ${a} ${pct}%, ${b})`;
  // MapLibre no entiende color-mix ni color(srgb …): se pinta un pixel y se lee como rgb.
  const probe = document.createElement("span");
  document.body.appendChild(probe);
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const solid = (c: string) => {
    probe.style.color = c;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = getComputedStyle(probe).color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  };
  const paint: Record<string, Record<string, string>> = {
    background: { "background-color": solid(bg) },
    water: { "fill-color": solid(mix("#00aeef", bg, dark ? 22 : 16)) },
    waterway: { "line-color": solid(mix("#00aeef", bg, dark ? 30 : 24)) },
    park: { "fill-color": solid(mix("#1e7a3c", bg, dark ? 10 : 7)) },
    landuse_park: { "fill-color": solid(mix("#1e7a3c", bg, dark ? 10 : 7)) },
    landcover_wood: { "fill-color": solid(mix("#1e7a3c", bg, dark ? 10 : 7)) },
    landuse_residential: { "fill-color": solid(mix(ink, bg, 3)) },
    building: { "fill-color": solid(mix(ink, bg, dark ? 8 : 6)) },
  };
  for (const l of style.layers) {
    const p = paint[l.id];
    if (p) Object.assign((l as { paint?: object }).paint ?? ((l as { paint?: object }).paint = {}), p);
    else if (/^aeroway/.test(l.id)) Object.assign((l as { paint: object }).paint ?? {}, { [`${l.type}-color`]: solid(mix(ink, bg, dark ? 12 : 9)) });
    else if (l.type === "line" && /^railway/.test(l.id)) Object.assign((l as { paint: object }).paint ?? {}, { "line-color": solid(line) });
    else if (l.type === "line" && /highway|road/.test(l.id) && !/casing/.test(l.id)) Object.assign((l as { paint: object }).paint ?? {}, { "line-color": solid(dark ? mix(surface, line, 60) : surface) });
    else if (l.type === "line" && /casing/.test(l.id)) Object.assign((l as { paint: object }).paint ?? {}, { "line-color": solid(line) });
    else if (l.type === "symbol" && (l as { paint?: Record<string, unknown> }).paint?.["text-color"]) Object.assign((l as { paint: object }).paint, { "text-color": solid(muted), "text-halo-color": solid(bg) });
  }
  colors.surface = solid(surface);
  colors.pop = solid(css("--pop"));
  probe.remove();
  return style;
}
const colors = { surface: "#fff", pop: "#ec008c" };

export default function RouteMap({ prospects, me, onOpen, onClose }: { prospects: Prospect[]; me: string; onOpen: (id: number) => void; onClose: () => void }) {
  const api = useApi();
  const start = ROUTE_START[me] ?? ROUTE_START.agustin;
  const [route, setRoute] = useState<Route | null>(null);
  const [missing, setMissing] = useState<Prospect[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef(new Map<number, maplibregl.Marker>());
  const ids = useMemo(() => prospects.map((p) => p.id).join(","), [prospects]);
  // La lista se refresca sola cada tanto: la ruta se rehace solo si cambian los negocios.
  const latest = useRef(prospects);
  latest.current = prospects;

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);

  // Ubicar a cada uno y armar el recorrido.
  useEffect(() => {
    let off = false;
    (async () => {
      const prospects = latest.current;
      try {
        const locs = ids ? await api<{ id: number; location: Point | null }[]>(`prospects?locate=${ids}`) : [];
        const byId = new Map(locs.map((l) => [l.id, l.location]));
        const located = prospects.filter((p) => byId.get(p.id)).map((p) => ({ p, at: byId.get(p.id)! }));
        if (off) return;
        setMissing(prospects.filter((p) => !byId.get(p.id)));
        if (!located.length) return setRoute({ stops: [], line: [], km: 0, min: 0, straight: true });
        const r = await trip(start, located).catch(() => nearest(start, located));
        if (!off) setRoute(r);
      } catch (e) {
        if (!off) setError((e as Error).message);
      }
    })();
    return () => { off = true; };
  }, [api, ids, start]);

  // Dibujar el mapa.
  useEffect(() => {
    if (!route || !mapEl.current) return;
    let m: maplibregl.Map | null = null;
    let off = false;
    mapStyle().then((style) => {
      if (off || !mapEl.current) return;
      m = new maplibregl.Map({ container: mapEl.current, style, center: [start.lng, start.lat], zoom: 12, attributionControl: false });
      map.current = m;
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
      m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'Ruta <a href="https://project-osrm.org" target="_blank">OSRM</a>' }), "bottom-left");
      m.on("load", () => {
        if (route.line.length > 1) {
          m!.addSource("ruta", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route.line.map(([lat, lng]) => [lng, lat]) } } });
          m!.addLayer({ id: "ruta-borde", type: "line", source: "ruta", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": colors.surface, "line-width": 8 } });
          m!.addLayer({ id: "ruta", type: "line", source: "ruta", layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": colors.pop, "line-width": 4, ...(route.straight ? { "line-dasharray": [1.5, 2] } : {}) } });
        }
      });
      new maplibregl.Marker({ element: pin("", "start") }).setLngLat([start.lng, start.lat]).addTo(m);
      route.stops.forEach((s, i) => {
        const el = pin(String(i + 1));
        el.title = s.p.name;
        el.addEventListener("click", () => setActive(s.p.id));
        markers.current.set(s.p.id, new maplibregl.Marker({ element: el }).setLngLat([s.at.lng, s.at.lat]).addTo(m!));
      });
      if (route.stops.length) {
        const b = new maplibregl.LngLatBounds([start.lng, start.lat], [start.lng, start.lat]);
        route.stops.forEach((s) => b.extend([s.at.lng, s.at.lat]));
        m.fitBounds(b, { padding: 60, duration: 0, maxZoom: 15 });
      }
    }).catch((e: Error) => !off && setError(`No se pudo cargar el mapa: ${e.message}`));
    return () => { off = true; m?.remove(); map.current = null; markers.current.clear(); };
  }, [route, start]);

  // Marcar la parada elegida.
  useEffect(() => {
    markers.current.forEach((mk, id) => mk.getElement().firstElementChild?.classList.toggle("on", id === active));
    const mk = active !== null ? markers.current.get(active) : undefined;
    if (mk && map.current) map.current.easeTo({ center: mk.getLngLat(), duration: 500 });
    if (active !== null) document.getElementById(`rm-stop-${active}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [active]);

  const channel = (p: Prospect) => CHANNELS.find((c) => c.id === p.channel)?.label ?? "";

  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel route-panel" role="dialog" aria-label="Ruta para entregar" onClick={(e) => e.stopPropagation()}>
        <div className="route-map">
          {route ? <div ref={mapEl} className="route-canvas" /> : !error && <Loading />}
          {error && <p className="alert route-error">{error}</p>}
        </div>
        <aside className="route-side">
          <div className="route-head">
            <div>
              <h2>Ruta para entregar</h2>
              <p className="muted small">
                {route && route.stops.length > 0
                  ? <>{route.stops.length} {route.stops.length === 1 ? "parada" : "paradas"} · {fmtKm(route.km)}{!route.straight && <> · {fmtMin(route.min)} en auto</>}</>
                  : "Lista para entregar · fase 2"}
              </p>
            </div>
            <button className="link" onClick={onClose}>Cerrar</button>
          </div>

          <ol className="route-stops">
            <li className="route-stop start">
              <span className="rm-pin start" aria-hidden />
              <div><strong>{start.label}</strong><span className="muted small">Salida</span></div>
            </li>
            {route?.stops.map((s, i) => (
              <li key={s.p.id} id={`rm-stop-${s.p.id}`} className={`route-stop ${active === s.p.id ? "on" : ""}`}>
                {s.leg && (
                  <span className="route-leg muted small">{fmtKm(s.leg.km)}{Number.isFinite(s.leg.min) && ` · ${fmtMin(s.leg.min)}`}</span>
                )}
                <button className="route-stop-main" onClick={() => setActive(s.p.id)}>
                  <span className="rm-pin" aria-hidden>{i + 1}</span>
                  <div>
                    <strong>{s.p.name}</strong>
                    <span className="muted small">{[s.p.address || s.p.zone, channel(s.p)].filter(Boolean).join(" · ")}</span>
                  </div>
                </button>
                <button className="link small" onClick={() => { onOpen(s.p.id); onClose(); }}>Ver</button>
              </li>
            ))}
          </ol>

          {route?.straight && route.stops.length > 1 && (
            <p className="muted small">No respondió el servicio de rutas: el orden es por cercanía y las distancias, en línea recta.</p>
          )}
          {missing.length > 0 && (
            <p className="muted small">
              Sin ubicar ({missing.length}): {missing.map((p) => p.name).join(", ")}. Revisá la dirección o completalos desde Google.
            </p>
          )}
          {route && route.stops.length === 0 && !missing.length && <p className="muted small">No hay negocios listos para entregar.</p>}

          {route && route.stops.length > 0 && (
            <a className="btn primary route-go" href={mapsLink(start, route.stops)} target="_blank" rel="noreferrer">
              Abrir en Google Maps{route.stops.length > 10 && " (primeras 10)"}
            </a>
          )}
        </aside>
      </div>
    </div>
  );
}
