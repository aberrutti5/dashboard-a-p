import { CloseIcon } from "../components/CloseIcon";
import {salesOffers} from "../salesOffers";
import { useJobs } from "../components/Jobs";
import { AiPicker, useAiChoice } from "../components/AiPicker";
import { otherProvider, providerName, type AiChoice } from "../providers";
import { Loading } from "../components/Loading";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMe } from "../App";
import { useApi, useResource } from "../api";
import { ago, shortDate } from "../format";
import { renderMarkdown } from "../markdown";
import {
  bocetoOptions, buildMessage, contactMeans, deliveryChecks, goodTimeToWrite, hasBoceto, readyByHand, instagramLink, mockupUrl, nextStep,
  optionUrl, PHASES, phase, reviewOk, reviewVerdict, score, scoreDetail, todayYmd, waLink, waNumber, type Phase,
} from "../prospects";
import {
  CHANNELS, personName, PROSPECT_STATUS, SOURCE_LABEL, WEB_STATUS,
  type Channel, type MessageTemplate, type Prospect, type TemplateKind, type WebStatus,
} from "../types";

type View = Phase | "descartado";

// El mapa (Leaflet) se carga recién cuando se abre la ruta.
const Planner = lazy(() => import("../components/Planner"));
const RouteMap = lazy(() => import("../components/RouteMap"));

function MapIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Z" />
      <path d="M9 4v13.5M15 6.5V20" />
    </svg>
  );
}

type RunAction = (action: "Generar" | "Regenerar" | "Revisar" | "Guion") => void;
type SketchRequest = { action: "Generar" | "Regenerar" | "Guion" | "Revisar"; p?: Prospect; ids: number[]; name: string };

function SketchDialog({ request, onClose, onGenerate }: {
  request: SketchRequest;
  onClose: () => void;
  onGenerate: (notes: string, offers?: string[], atReset?: boolean, pitchBase?: number, ai?: AiChoice, batch?: boolean) => Promise<boolean>;
}) {
  const { me } = useMe();
  const [ai, setAi] = useAiChoice(request.action);
  const dialog = useRef<HTMLDialogElement>(null);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const many = request.ids.length > 1;
  const review = request.action === "Revisar";
  const pitch = request.action === "Guion";
  const replacing = pitch && !!request.p?.details?.script;
  const group = salesOffers(request.p?.category || "", request.p?.details?.type);
  const [schedule, setSchedule] = useState("normal");
  const batch = schedule === "batch" && ai.provider === "codex";
  const atReset = schedule === "reset" || batch;
  const regen = request.action === "Regenerar";
  const [choosing, choose] = useState(regen);
  const modes = [
    ["Generar desde cero", "Diseñá sin consultar los bocetos anteriores."],
    ["Mejorar boceto", "Partí de la versión elegida y conservá lo que funciona."],
    ["Explorar otra propuesta", "Buscá una composición distinta con la misma identidad."]
  ] as const;
  const [mode, setMode] = useState<number | null>(null);
  const materials = ["Internet","Instagram","Fotografías"];
  const [reuse, setReuse] = useState<string[]>(materials);
  const prefix = regen && mode !== null
    ? (reuse.length ? "[Reutilizar: " + reuse.join(", ") + "]\n" : "") + "[Modo: " + modes[mode][0] + "]\n"
    : "";
  const [discount, setDiscount] = useState(false);
  const [amount, setAmount] = useState("150");
  const base = discount ? Number(amount) : 250;
  const validBase = Number.isInteger(base) && base > 0 && (!discount || base < 250);
  const [selected, select] = useState(() => group.options.filter(o => request.p?.offers?.includes(o)));
  const title = review ? "Revisar boceto" : pitch ? (replacing ? "Regenerar guion de venta" : "Generar guion de venta") : regen ? (mode === null ? "Nueva versión" : modes[mode][0]) : many ? "Generar bocetos" : "Generar boceto";
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  async function confirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (choosing) { if (mode !== null) choose(false); return; }
    if (sending || (pitch && !validBase)) return;
    const notes = String(new FormData(e.currentTarget).get("notes") ?? "").trim();
    setSending(true);
    setFailed(false);
    if (await onGenerate(prefix + notes, pitch ? selected : undefined, atReset, pitch ? base : undefined, ai, batch)) onClose();
    else {
      setSending(false);
      setFailed(true);
    }
  }
  return (
    <dialog ref={dialog} className="sketch-dialog" aria-labelledby="sketch-title" aria-describedby="sketch-name"
      onCancel={e => { e.preventDefault(); if (!sending) onClose(); }}
      onClick={e => { if (e.target === e.currentTarget && !sending) onClose(); }}>
      <form onSubmit={confirm}>
        <div className="row">
          <div>
            <h2 id="sketch-title">{pitch ? "Qué ofrecerle" : title}</h2>
            <p className="muted" id="sketch-name">{request.name}{pitch && " · " + group.name}</p>
          </div>
          <button type="button" className="icon-btn" aria-label="Cerrar" disabled={sending} onClick={onClose}><CloseIcon /></button>
        </div>
        {regen && choosing && mode === null && <div className="pitch-choices">
          <strong>¿Cómo querés crear la nueva versión?</strong>
          {modes.map(([label, hint], index) => <button key={label} type="button" className="btn"
            style={{display:"grid", justifyItems:"start", textAlign:"left", gap:4, padding:14, whiteSpace:"normal", height:"auto"}}
            onClick={()=>setMode(index)}>
            <strong>{label}</strong>
            <small style={{fontWeight:400}}>{hint}</small>
          </button>)}
          <small>La nueva versión se guarda aparte. La elegida sigue activa.</small>
        </div>}
        {regen && choosing && mode !== null && <div className="pitch-choices">
          <strong>¿Qué querés reutilizar?</strong>
          <small>{modes[mode][1]} Estas casillas solo controlan el material del negocio. Desmarcá todas para volver a investigar.</small>
          {materials.map(key => <label key={key}>
            <input type="checkbox" checked={reuse.includes(key)} onChange={e=>setReuse(e.target.checked?[...reuse,key]:reuse.filter(k=>k!==key))}/>
            {key === "Internet" ? "Internet · investigación y fuentes" : key === "Instagram" ? "Instagram · perfil y publicaciones" : "Fotografías · galería guardada"}
          </label>)}
          <small>Si falta material, se vuelve a buscar y se avisa en Trabajos. Las fotos nuevas de Instagram dependen de la consulta al perfil.</small>
          <div className="row-gap"><button type="button" className="btn" onClick={()=>setMode(null)}>Volver</button>
          <button type="button" className="btn primary" onClick={()=>choose(false)}>Continuar</button></div>
        </div>}
        <div style={{display:choosing?"none":"contents"}}>
        {regen && <div className="row"><small>{reuse.length?"Reutilizar · "+reuse.join(", "):"Investigar de cero"}</small>
          <button type="button" className="btn" disabled={sending} onClick={()=>choose(true)}>Cambiar</button></div>}
        <AiPicker action={request.action} value={ai} onChange={choice => {
          if (choice.provider !== "codex" && batch) setSchedule("reset");
          setAi(choice);
        }} disabled={sending} me={me.id} />
        {(request.action === "Generar" || request.action === "Regenerar") && <div className="pitch-choices">
          <strong>Cuándo generar</strong>
          <label><input type="radio" name="schedule" checked={!atReset} disabled={sending} onChange={() => setSchedule("normal")} /> Cola normal</label>
          <label><input type="radio" name="schedule" checked={schedule === "reset"} disabled={sending} onChange={() => setSchedule("reset")} /> Esperar al 100 % de {providerName(ai.provider)} · un pedido por reinicio</label>
          {ai.provider === "codex" && <label><input type="radio" name="schedule" checked={batch} disabled={sending} onChange={() => setSchedule("batch")} /> Unirse a la próxima tanda al 100 % de Codex</label>}
          {ai.provider === "codex" && <small>El primer pedido en espera abre la tanda. Los que sumes a esa tanda se generan uno tras otro sin esperar otro reinicio.</small>}
        </div>}
        {pitch && <div className="pitch-choices">
          <strong>Web base · USD 250</strong>
          <label><input type="checkbox" checked={discount} disabled={sending}
            onChange={e => setDiscount(e.target.checked)} /> Añadir descuento</label>
          {discount && <>
            <label style={{flexWrap:"wrap", gap:8}}>Precio con descuento (USD)
              <input type="number" min={1} max={249} step={1} required value={amount}
                style={{width:88,height:36,padding:"4px 8px",marginLeft:"auto"}}
                disabled={sending} onChange={e => setAmount(e.target.value)} />
            </label>
            <small aria-live="polite">{validBase
              ? `${((250-base)*0.4).toLocaleString("es-UY",{maximumFractionDigits:1})}% de descuento · Ahorro de USD ${250-base}`
              : "Ingresá un precio entero de USD 1 a 249."}</small>
          </>}
          <p className="small muted">Extras opcionales · Se cotizan aparte, sin descuento.</p>
          {group.options.map(o => <label key={o}>
            <input type="checkbox" checked={selected.includes(o)} disabled={sending}
              onChange={e => select(e.target.checked ? [...selected, o] : selected.filter(x => x !== o))} />
            {o}{o === 'Menú con código QR' && ' · +USD 30'}
          </label>)}
          {validBase && <strong aria-live="polite">{selected.includes("Menú con código QR")
            ? `Web con menú QR · USD ${base+30}` : `Web sin extras · USD ${base}`}</strong>}
          {replacing && <small>Al terminar, el nuevo guion reemplazará al actual.</small>}
        </div>}
        {review ? <small className="muted">No se registró qué IA creó esta versión. Elegí con cuál revisarla.</small> : <label>
          <span>{many ? "Aclaraciones para todos" : "Aclaraciones"} <span className="muted">(opcional)</span></span>
          <textarea name="notes" rows={pitch ? 2 : 4} maxLength={regen ? 30000-prefix.length : 2000} readOnly={sending}
            placeholder={pitch ? "¿Qué más querés destacar en la visita?" : "Por ejemplo, destacá la terraza y usá tonos cálidos."} />
        </label>}
        {failed && <p role="alert">No se pudo confirmar el pedido. Revisá Trabajos antes de reintentar.</p>}
        <div className="row-gap">
          <button type="button" className="btn" disabled={sending} onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn primary" disabled={sending}>{sending ? "Enviando…" : batch ? "Sumar a la próxima tanda" : atReset ? "Agregar a la cola de 5 h" : title}</button>
        </div>
        </div>
      </form>
    </dialog>
  );
}

/** Motivos de descarte: quedan en las notas. Un descartado no se vuelve a cargar (se detecta como repetido). */
const DISCARD_REASONS = [
  "No le interesa",
  "Pidió que no le escribamos",
  "Es una cadena o franquicia",
  "Cerró o no existe",
  "Ya tiene web o agencia",
  "No se lo puede contactar",
];

type Save = (changes: Record<string, unknown>) => Promise<void>;

const columns = { name: "Negocio", category: "Rubro", zone: "Zona", web: "Web", action: "Qué toca", score: "Puntaje" };
type Column = keyof typeof columns;
const columnKeys = Object.keys(columns) as Column[];
const collator = new Intl.Collator("es-UY", { sensitivity: "base", numeric: true });
const facet = (value?: string | null) => value?.trim().replace(/\s+/g, " ").toLocaleLowerCase("es-UY") || "";
const trades = ["Restaurante", "Belleza y peluquería", "Salud y consultorios", "Tiendas y comercios",
  "Servicios profesionales", "Gimnasios y bienestar", "Educación", "Servicios a domicilio", "Otro rubro"] as const;
const food = /\b(resto|restoran|restaur\w*|gastronom\w*|pizza\w*|pizzer\w*|parrill\w*|asado\w*|bar(?:es)?|restobar|pubs?|caf[eé]\w*|bistro\w*|cervec\w*|chivit\w*|hamburg\w*|burger\w*|sushi\w*|pasta[s]?|panader\w*|pastel\w*|helad\w*|confiter\w*|rotis\w*|rostis\w*|comida\w*|aliment\w*|food\w*|catering|vianda\w*|empanada\w*|churras\w*|minuta\w*|cantina\w*|cocina|reposter\w*|marisquer\w*|tacos?|taquer\w*|bodegon\w*|sandwich\w*|bakery|grill|diner|ramen|delivery|brunch|chocolater\w*|wok|milanesa\w*|donas?|gelater\w*|pescader\w*|carnicer\w*|verduler\w*)\b/;
function tradeFor(category: string, type?: string): string {
  for (const raw of [category, type]) {
    const text = facet(raw).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[_-]/g, " ");
    if (!text) continue;
    const exact = trades.find(label => collator.compare(label, text) === 0);
    if (exact) return exact;
    if (food.test(text)) return "Restaurante";
    if (/\b(hair|beauty|nail|spa|salon de unas|depilacion|pestanas|cosmetica)\b/.test(text)) return "Belleza y peluquería";
    if (/\b(doctor|dentist|hospital|therapist)\b/.test(text)) return "Salud y consultorios";
    if (/\b(gym|club deportivo)\b/.test(text)) return "Gimnasios y bienestar";
    if (/\b(school|university|liceo|universidad)\b/.test(text)) return "Educación";
    if (/\b(store|retail|kiosco|bazar|indumentaria)\b/.test(text)) return "Tiendas y comercios";
    if (/\b(lawyer|accountant|inmobiliaria)\b/.test(text)) return "Servicios profesionales";
    const group = salesOffers(text).name;
    if (group === "Gastronomía") return "Restaurante";
    if (trades.some(label => label === group)) return group;
  }
  return "Otro rubro";
}
const prospectTrade = (p: Prospect) => tradeFor(p.category, p.details?.type);
function tradeOptions() {
  return trades.map(label => <option key={label} value={label}>{label}</option>);
}

function zoneOptions(rows: Prospect[]) {
  const labels = new Map<string, string>();
  for (const p of rows) {
    const label = p.zone?.trim() || "Sin zona";
    labels.set(facet(p.zone), label);
  }
  return [...labels].sort((a, b) => collator.compare(a[1], b[1]));
}

export default function Prospects() {
  const api = useApi();
  const prospects = useResource<Prospect[]>("prospects");
  const templates = useResource<MessageTemplate[]>("prospects?templates=1");
  const [view, setView] = useState<View>("preparar");
  const [panel, setPanel] = useState<"none" | "add">("none");
  const [openId, setOpenId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planner, plan] = useState<"new" | "saved" | null>(null);
  const [showRoute, setShowRoute] = useState(false);
  const { me } = useMe();

  const {jobs,enabled,pending,panel:workPanel,submit}=useJobs()
  const [picked, pick] = useState<number[]>([]);
  const busy = (id:number) => jobs.some(j => j.id === id && j.busy);
  const completed=jobs.filter(j=>!j.busy).map(j=>j.ticket).join(",");
  useEffect(()=>{if(completed) void prospects.reload()},[completed]);
  const [request, setRequest] = useState<SketchRequest | null>(null);
  async function run(action:string,ids:number[]){
    if(!ids.length||pending)return
    const target = all.find(x=>x.id===ids[0]);
    if ((action === "Revisar" && !target?.boceto_engines?.[target.boceto_url]) || action === "Generar" || action === "Regenerar" || action === "Guion") {
      const p = ids.length === 1 ? all.find(p => p.id === ids[0]) : undefined;
      setRequest({ action, ids, name: p?.name || ids.length + " negocios seleccionados", p });
      return;
    }
    // Revisión cruzada: la revisa la IA que no creó esa versión.
    await submit({op:"enqueue",action,ids,provider:otherProvider(target?.boceto_engines?.[target.boceto_url])});
  }
  const all = prospects.data ?? [];
  const today = todayYmd();

  const [category, setCategory] = useState("*");
  const [zone, setZone] = useState("*");
  const [sort, setSort] = useState<{ key: Column; desc: boolean } | null>(null);
  const filtering = category !== "*" || zone !== "*";
  function clearFilters() { setCategory("*"); setZone("*"); }
  const filtered = useMemo(() => all.filter(p =>
    (category === "*" || prospectTrade(p) === category) &&
    (zone === "*" || facet(p.zone) === zone)
  ), [all, category, zone]);
  const list = useMemo(() => {
    const rows = filtered.filter(p => view === "descartado" ? p.status === "descartado" : phase(p) === view);
    const hot = (p: Prospect) => (["hot", "warn", "danger"].includes(nextStep(p, today).tone) ? 0 : 1);
    if (!sort) return rows.sort((a, b) => hot(a) - hot(b) || score(b) - score(a));
    const value = (p: Prospect) => {
      switch (sort.key) {
        case "category": return prospectTrade(p);
        case "score": return score(p);
        case "web": return WEB_STATUS.find(w => w.id === p.web_status)?.label ?? "";
        case "action": {
          const job = enabled && jobs.find(j => j.id === p.id);
          return job && job.busy ? job.stage : nextStep(p, today).text;
        }
        default: return p[sort.key]?.trim() ?? "";
      }
    };
    return rows.map(p => ({ p, key: value(p) })).sort((a, b) => {
      if ((a.key === "") !== (b.key === "")) return a.key === "" ? 1 : -1;
      const diff = typeof a.key === "number" && typeof b.key === "number"
        ? a.key - b.key : collator.compare(String(a.key), String(b.key));
      return (sort.desc ? -diff : diff) || collator.compare(a.p.name, b.p.name);
    }).map(row => row.p);
  }, [filtered, view, today, sort, enabled, jobs]);
  const eligible = (p:Prospect)=> p.status!=="descartado";
  const available = list.filter(eligible).map(p=>p.id);
  const selected = available.filter(id=>picked.includes(id));
  const routePicks = all.filter(p=>eligible(p) && picked.includes(p.id));
  const batch = list.filter(p=>selected.includes(p.id) && !hasBoceto(p) && !busy(p.id)).map(p=>p.id);
  const count = (v: View) => filtered.filter((p) => (v === "descartado" ? p.status === "descartado" : phase(p) === v)).length;
  const open = all.find((p) => p.id === openId) ?? null;

  async function save(id: number, changes: Record<string, unknown>) {
    try {
      const updated = await api<Prospect>("prospects", { method: "PATCH", body: { id, ...changes } });
      prospects.setData((xs) => xs?.map((p) => (p.id === id ? updated : p)) ?? null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function remove(p: Prospect) {
    if (!confirm(`¿Borrar a «${p.name}» de los prospectos? No se puede deshacer.`)) return;
    try {
      await api(`prospects?id=${p.id}`, { method: "DELETE" });
      prospects.setData((xs) => xs?.filter((x) => x.id !== p.id) ?? null);
      setOpenId(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="page wide">
      <header className="page-head row">
        <h1>Prospectos</h1>
        <div className="head-side">
          <div className="row-gap">
            {view === "lista" && (
              <button className="btn icon-btn" onClick={() => setShowRoute(true)} title="Ruta para entregar" aria-label="Ruta para entregar" disabled={!list.length}>
                <MapIcon />
              </button>
            )}
            <button className="btn" onClick={()=>plan("saved")}>Mis rutas</button>
            {enabled && <button className="btn primary" disabled={!routePicks.length} onClick={()=>plan("new")}>Generar ruta{routePicks.length ? " ("+routePicks.length+")" : ""}</button>}
            {enabled && <button className="btn batch-generate" disabled={!batch.length || pending}
              onClick={() => run("Generar", batch)}>Generar bocetos seleccionados{batch.length ? " ("+batch.length+")" : ""}</button>}
            <button className={`btn ${panel === "add" ? "primary" : ""}`} onClick={() => setPanel(panel === "add" ? "none" : "add")}>Agregar</button>
          </div>
        </div>
      </header>

      {request && <SketchDialog request={request} onClose={() => setRequest(null)}
        onGenerate={async (notes, offers, atReset, pitchBase, ai, batch) => {
          const ok = await submit({op:"enqueue", action:request.action, ids:request.ids, notes, offers, atReset, batch, pitchBase, ...ai, legacyUrl:request.action==="Revisar"?request.p?.boceto_url:undefined});
          if (ok) pick(old => old.filter(id => !request.ids.includes(id)));
          return ok;
        }} />}
      {planner && <Suspense fallback={<Loading />}><Planner all={all} selected={routePicks} me={me.id} saved={planner==="saved"} close={()=>plan(null)} /></Suspense>}
      {routePicks.length>0 && <div className="row-gap small muted">{routePicks.length} seleccionados entre todas las fases · {batch.length} sin boceto disponibles en esta fase <button className="link" onClick={()=>pick([])}>Limpiar selección</button></div>}
      {workPanel}

      {showRoute && (
        <Suspense fallback={null}>
          <RouteMap prospects={list} me={me.id} onOpen={setOpenId} onClose={() => setShowRoute(false)} />
        </Suspense>
      )}

      {panel === "add" && (
        <AddProspect onCreated={(p) => { prospects.setData((xs) => [p, ...(xs ?? [])]); setOpenId(p.id); setPanel("none"); clearFilters(); setView("preparar"); }} />
      )}

      <datalist id="prospect-trades">{tradeOptions()}</datalist>
      <div className="filters row-gap" style={{ marginBlock: 14 }}>
        <select aria-label="Rubro" value={category} onChange={e => setCategory(e.target.value)} style={{ maxWidth: "100%" }}>
          <option value="*">Todos los rubros</option>
          {tradeOptions()}
        </select>
        <select aria-label="Zona" value={zone} onChange={e => setZone(e.target.value)} style={{ maxWidth: "100%" }}>
          <option value="*">Todas las zonas</option>
          {zoneOptions(all).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        {filtering && <button className="link" onClick={clearFilters}>Limpiar filtros</button>}
        {sort && <button className="link" onClick={() => setSort(null)}>Restaurar orden inicial</button>}
      </div>
      <nav className="phases" aria-label="Fases">
        {PHASES.map((ph) => (
          <button key={ph.id} className={`phase-step ${view === ph.id ? "on" : ""}`} onClick={() => setView(ph.id)}>
            <small>Fase {ph.n}</small>
            <span>{ph.label}</span>
            <strong>{count(ph.id)}</strong>
          </button>
        ))}
      </nav>
      {(view === "descartado" || count("descartado") > 0) && (
        <p className="small phases-extra">
          <button className="link" onClick={() => setView(view === "descartado" ? "preparar" : "descartado")}>
            {view === "descartado" ? "Volver a las fases" : `Ver descartados (${count("descartado")})`}
          </button>
        </p>
      )}

      {(error || prospects.error) && <p className="alert">{error || prospects.error}</p>}
      {prospects.loading && !prospects.data && <Loading />}
      {prospects.data && list.length === 0 && (
        <div className="card empty-state">
          <h2>No hay prospectos acá</h2>
          <p className="muted">{filtering ? "No hay coincidencias en esta fase. Probá con otro rubro o zona." : !all.length ? "Agregá el primero con «Agregar»." : view === "lista" ? "Cuando un negocio tenga boceto revisado y guion de venta, o lo pases a mano desde Preparar entrega, aparece acá." : "Probá con otra fase."}</p>
        </div>
      )}

      <div className={`split prospect-split ${open ? "has-detail" : ""}`}>
        {list.length > 0 && (
          <div className="table-wrap"><table className="table">
            <thead>
              <tr>
                {enabled && <th className="pick-cell">
                  <input className="pick-box" type="checkbox" aria-label="Seleccionar todos los disponibles de esta fase"
                    title="Seleccionar todos los disponibles de esta fase" disabled={!available.length}
                    ref={el => { if (el) el.indeterminate = selected.length > 0 && selected.length < available.length }}
                    checked={!!available.length && selected.length === available.length}
                    onChange={e => pick([...picked.filter(id=>!available.includes(id)), ...(e.target.checked ? available : [])])} />
                </th>}
                {columnKeys.map(key => (
                  <th key={key} scope="col" aria-sort={sort?.key === key ? (sort.desc ? "descending" : "ascending") : undefined}>
                    <button type="button" title={"Ordenar por " + columns[key]}
                      style={{ background: "none", border: 0, padding: 0, font: "inherit", textTransform: "inherit", whiteSpace: "nowrap", cursor: "pointer", color: sort?.key === key ? "var(--accent)" : "inherit" }}
                      onClick={() => setSort(prev => ({ key, desc: prev?.key === key ? !prev.desc : key === "score" }))}>
                      {columns[key]} <span aria-hidden>{sort?.key === key ? (sort.desc ? "↓" : "↑") : "↕"}</span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const step = nextStep(p, today);
                const job = enabled && jobs.find(j => j.id === p.id);
                const reason = p.status === "descartado" ? "Descartado" : "Seleccionar " + p.name;
                return (
                  <tr key={p.id} className={p.id === openId ? "selected" : ""} onClick={() => setOpenId(p.id)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpenId(p.id)}>
                    {enabled && <td className="pick-cell" title={reason} onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
                      <input type="checkbox" className="pick-box" aria-label={"Seleccionar " + p.name}
                        disabled={!eligible(p)} checked={selected.includes(p.id)}
                        onChange={e => pick(e.target.checked ? [...picked, p.id] : picked.filter(id => id !== p.id))} />
                    </td>}
                    <td><div className="name-cell">
                      {p.details?.photos?.[0] ? <img className="thumb" src={p.details.photos[0]} alt="" loading="lazy" /> : <span className="thumb empty" aria-hidden>{p.name.charAt(0)}</span>}
                      <div><strong>{p.name}</strong>
                      {p.rating !== null && <span className="muted small"> · ★ {Number(p.rating).toLocaleString("es-UY")}{p.reviews !== null && ` (${p.reviews})`}</span>}
                      {(view === "lista" || view === "contactado") && p.notes && <span className="note-peek muted small" title={p.notes}>{p.notes.split("\n")[0]}</span>}
                      </div>
                    </div></td>
                    <td title={p.category}>{prospectTrade(p)}</td>
                    <td>{p.zone?.trim() || "—"}</td>
                    <td><WebPill status={p.web_status} /></td>
                    <td className="next-action">
                      {job && job.busy ? <span role="status" className="small">{job.stage}</span> : phase(p) === "preparar" ? <Progress p={p} /> : <span className={`step ${step.tone}`}>{step.text}</span>}
                    </td>
                    <td><span className="score" title={scoreDetail(p).reasons.map((r) => `${r.points > 0 ? "+" : ""}${r.points} ${r.text}`).join("\n")}>{score(p)}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}

        {open && (
          <Detail
            key={open.id}
            onRun={action => void run(action, [open.id])}
            p={open}
            templates={templates.data ?? []}
            onSave={(changes) => save(open.id, changes)}
            onUpdated={(u) => prospects.setData((xs) => xs?.map((x) => (x.id === u.id ? u : x)) ?? null)}
            onClose={() => setOpenId(null)}
            onDelete={() => remove(open)}
          />
        )}
      </div>
    </div>
  );
}

/** Los tres pasos de la entrega como puntitos, con lo que falta. */
function Progress({ p }: { p: Prospect }) {
  const checks = deliveryChecks(p);
  return (
    <span className="progress" title={checks.map((c) => `${c.done ? "✓" : "○"} ${c.label}`).join("\n")}>
      {checks.map((c) => <i key={c.id} className={c.done ? "done" : ""} aria-hidden />)}
      <span className="muted small">{nextStep(p).text}</span>
    </span>
  );
}

/** "IA / API · Claude en Chrome · peluquerías en Pocitos · cargado por Agustín el 13 dic." */
function sourceText(p: Prospect) {
  return [SOURCE_LABEL[p.source] ?? p.source, p.source_detail, p.created_by && `cargado por ${personName(p.created_by)}`, shortDate(p.created_at)]
    .filter(Boolean)
    .join(" · ");
}

function WebPill({ status }: { status: WebStatus }) {
  const label = WEB_STATUS.find((w) => w.id === status)?.label ?? "";
  const tone = status === "tiene_web" ? "" : status === "" ? "" : status === "web_floja" ? "warn" : "danger";
  return <span className={`pill ${tone}`}>{label}</span>;
}

function PitchDownload({name, script}: {name:string; script:string}) {
  const [error,setError] = useState(false);
  async function download() {
    setError(false);
    try {
      const {pitchPdf} = await import("../pitchPdf");
      await pitchPdf(name, script).save("Guion de venta - "+name.replace(/[\\/:*?"<>|]/g,"-")+".pdf",{returnPromise:true});
    } catch { setError(true); }
  }
  return <div><button type="button" className="btn primary small-btn" onClick={download}>Descargar guion de venta (PDF)</button>
    {error && <p role="alert">No se pudo descargar el PDF. Volvé a intentarlo.</p>}</div>;
}

function Detail({ onRun, p, templates, onUpdated, onSave, onClose, onDelete }: {
  onRun: RunAction;
  p: Prospect;
  templates: MessageTemplate[];
  onSave: Save;
  onUpdated: (p: Prospect) => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  const [settings, setSettings] = useState(false);
  const ph = phase(p);
  const step = nextStep(p);

  return (
    <aside className="card detail">
      <div className="card-head">
        <h2>{p.name}</h2>
        <div className="row-gap">
          <button className={`icon-btn ${settings ? "on" : ""}`} onClick={() => setSettings(!settings)} title="Editar datos del negocio" aria-label="Editar datos del negocio" aria-pressed={settings}>⚙</button>
          <button className="icon-btn" onClick={onClose} title="Cerrar" aria-label="Cerrar"><CloseIcon /></button>
        </div>
      </div>
      {!settings && <BusinessInfo p={p} onUpdated={onUpdated} />}
      {settings ? (
        <Settings p={p} onSave={onSave} onDelete={onDelete} />
      ) : (
        <>
          {ph === "contactado" && <AfterContact p={p} templates={templates} onSave={onSave} step={step} />}
          {ph !== null
            ? <Delivery p={p} onRun={onRun} onSave={onSave} />
            : p.details?.script && <SalesScript p={p} />}
          {ph === "lista" && <Deliver p={p} onSent={() => onSave({ action: "contactado", channel: "en_persona" })} />}
          {ph === "lista" && <Notes p={p} onSave={onSave} />}
        </>
      )}
    </aside>
  );
}

function SalesScript({ p }: { p: Prospect }) {
  const script = p.details?.script?.trim();
  return script
    ? <PitchDownload name={p.name} script={script} />
    : <p className="muted small">Cuando generes el guion, vas a poder descargar el PDF acá.</p>;
}

function Delivery({ p, onRun, onSave }: {
  p: Prospect; onRun: RunAction; onSave: Save;
}) {
  const { jobs, pending, enabled } = useJobs();
  const job = jobs.find(j => j.id === p.id && j.busy);
  const disabled = pending || !!job;
  const exists = hasBoceto(p);
  const creator = p.boceto_engines?.[p.boceto_url];
  const reviewer = creator ? providerName(otherProvider(creator)) : "";
  const canReview = exists;
  const script = !!p.details?.script?.trim();
  const checks = deliveryChecks(p);
  const current = checks.find((c) => !c.done)?.id ?? null;
  const missing = checks.filter((c) => !c.done && c.id !== "boceto").map((c) => c.label.toLowerCase());
  const byHand = readyByHand(p);
  const setByHand = (on: boolean) => onSave({ details: { ...p.details, ready_by_hand: on } });
  const verdict = reviewVerdict(p.review);
  const summary: Record<string, string> = {
    boceto: hasBoceto(p) ? (bocetoOptions(p).length > 1 ? `${bocetoOptions(p).length} opciones` : "Hecho") : "Falta hacerlo",
    revision: !exists ? "Falta el boceto" : p.review ? `${verdict || "Revisado"}${p.review_at ? ` · ${shortDate(p.review_at)}` : ""}` : "Sin revisar",
    guion: p.details?.script?.trim() ? "PDF disponible" : "Falta generar",
  };

  const body: Record<string, JSX.Element> = {
    boceto: (
      <>
        <div className="row-gap">
          {exists && <a className="btn primary small-btn" href={p.boceto_url.startsWith("http://127.0.0.1:") ? p.boceto_url : mockupUrl(p) + "?preview=1"} target="_blank" rel="noreferrer">Ver boceto</a>}
          {enabled && <button className={exists ? "btn small-btn" : "btn primary small-btn"} disabled={disabled}
            onClick={() => onRun(exists ? "Regenerar" : "Generar")}>
            {exists ? "Nueva versión" : "Generar boceto"}
          </button>}
        </div>
        {bocetoOptions(p).length > 1 && phase(p) !== "contactado" && <BocetoOptions p={p} onSave={onSave} />}
        {exists && <label className="conocenos-toggle">
          <input type="checkbox" checked={!!p.details?.conocenos}
            onChange={(e) => void onSave({ details: { ...p.details, conocenos: e.target.checked } })} />
          <span>Barra y cierre de Onda estudio<small className="muted"> · Prendelo para mandarlo por WhatsApp. El link no cambia.</small></span>
        </label>}
        {exists && <CierrePrice p={p} onSave={onSave} />}
      </>
    ),
    revision: (
      <>
        {p.review && <ReviewLine p={p} />}
        {p.review && !reviewOk(p) && <p className="muted small">Regenerá el boceto y revisá la nueva opción.</p>}
        {enabled && <div className="row-gap">
          <button className="btn small-btn" disabled={disabled || !canReview} onClick={() => onRun("Revisar")}>
            {p.review ? "Volver a revisar" : "Revisar boceto"}
          </button>
        </div>}
        {enabled && exists && <small className="muted">
          {!reviewer ? "IA de origen desconocida · Elegí quién revisa." : `Creada con ${providerName(creator)} · Revisión con ${reviewer}`}
        </small>}
      </>
    ),
    guion: (
      <div className="row-gap">
        {script && <SalesScript p={p} />}
        {enabled && <button className={script ? "btn small-btn" : "btn primary small-btn"} disabled={disabled}
          onClick={() => { onRun("Guion"); }}>
          {script ? "Regenerar guion de venta" : "Generar guion de venta"}
        </button>}
      </div>
    ),
  };

  return (
    <section className="delivery">
      <h3>Preparar la entrega</h3>
      {job && <small role="status">{job.stage}</small>}
      <ol className="dsteps">
        {checks.map((c, i) => (
          <li key={c.id} className={["dstep", c.done && "done", current === c.id && "current"].filter(Boolean).join(" ")}>
            <div className="dstep-head">
              <span className="tick" aria-hidden>{c.done ? "✓" : i + 1}</span>
              <strong>{c.label}</strong>
              <span className="dstep-summary">{summary[c.id]}</span>
            </div>
            <div className="dstep-body">{body[c.id]}</div>
          </li>
        ))}
      </ol>
      {exists && missing.length > 0 && !byHand && (
        <div className="row-gap">
          <button className="btn small-btn" onClick={() => {
            if (confirm(`¿Pasar ${p.name} a «Lista para entregar» sin ${missing.join(" ni ")}? Podés generarlos después igual.`)) void setByHand(true);
          }}>Pasar a Lista para entregar</button>
          <small className="muted">Sin esperar {missing.join(" ni ")}.</small>
        </div>
      )}
      {byHand && missing.length > 0 && (
        <div className="row-gap">
          <small className="muted">Pasada a mano a Lista para entregar, sin {missing.join(" ni ")}.</small>
          <button className="btn small-btn" onClick={() => void setByHand(false)}>Volver a Preparar entrega</button>
        </div>
      )}
    </section>
  );
}

/** Precio final que muestra el cierre del boceto, al lado del botón de WhatsApp, sin cotizador. Vacío = sin precio. */
function CierrePrice({ p, onSave }: { p: Prospect; onSave: Save }) {
  const saved = p.details?.precio ? String(p.details.precio) : "";
  const [value, setValue] = useState(saved);
  const [currency, setCurrency] = useState<"USD" | "UYU">(p.details?.moneda ?? "USD");
  useEffect(() => setValue(saved), [saved]);
  const store = (amount: string, cur: "USD" | "UYU") => {
    const details = { ...p.details };
    delete details.precio;
    delete details.moneda;
    return onSave({ details: amount ? { ...details, precio: Number(amount), moneda: cur } : details });
  };
  const commit = () => {
    const amount = value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 7);
    setValue(amount);
    if (amount !== saved) void store(amount, currency);
  };
  return (
    <div className="cierre-price">
      <label htmlFor={`precio-${p.id}`}>Precio final en el cierre</label>
      <div className="row-gap">
        <select value={currency} aria-label="Moneda" onChange={(e) => {
          const cur = e.target.value as "USD" | "UYU";
          setCurrency(cur);
          if (saved) void store(saved, cur);
        }}>
          <option value="USD">USD</option>
          <option value="UYU">$ (pesos)</option>
        </select>
        <input id={`precio-${p.id}`} inputMode="numeric" placeholder="Sin precio" value={value}
          onChange={(e) => setValue(e.target.value)} onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
      </div>
      <small className="muted">{p.details?.conocenos
        ? "Lo ve abajo del cuadro de Onda estudio, sin cotizar nada. Vacío = sin precio."
        : "Se ve cuando prendés la barra y el cierre."}</small>
    </div>
  );
}

/** Notas del negocio a la vista (Lista para entregar y Contactado, con el seguimiento). Cada nota nueva va arriba, con fecha y quién. */
function Notes({ p, onSave }: { p: Prospect; onSave: Save }) {
  const { me } = useMe();
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tooLong, setTooLong] = useState(false);
  async function add(e: FormEvent) {
    e.preventDefault();
    const note = text.trim();
    if (!note) return;
    const notes = [`${shortDate(todayYmd())} · ${personName(me.id)}: ${note}`, p.notes].filter(Boolean).join("\n");
    if (notes.length > 4000) { setTooLong(true); return; }
    setTooLong(false);
    setBusy(true);
    try { await onSave({ notes }); setText(""); }
    finally { setBusy(false); }
  }
  return (
    <section className="notes">
      <h3>Notas</h3>
      <form className="note-add" onSubmit={add}>
        <textarea rows={2} maxLength={1000} value={text} aria-label="Nota nueva" readOnly={busy}
          placeholder="Ej.: habló con la encargada, volver a pasar el lunes."
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && e.currentTarget.form?.requestSubmit()} />
        <button className="btn small-btn" disabled={busy || !text.trim()}>{busy ? "Guardando…" : "Agregar nota"}</button>
      </form>
      {tooLong && <p className="alert small">Las notas llegan al máximo de 4000 letras. Editalas y borrá algo viejo.</p>}
      {editing
        ? <Field label="Editar notas" value={p.notes} onSave={(v) => onSave({ notes: v })} multiline rows={6} />
        : p.notes && <p className="notes-text small">{p.notes}</p>}
      {p.notes && <p className="small"><button className="link" onClick={() => setEditing(!editing)}>{editing ? "Listo" : "Editar notas"}</button></p>}
    </section>
  );
}

function Deliver({ p, onSent }: { p: Prospect; onSent: () => Promise<void> }) {
  const [opened, setOpened] = useState(false);
  const mapsUrl = p.maps_url || `https://www.google.com/maps/search/${encodeURIComponent([p.name, p.address || p.zone, "Uruguay"].filter(Boolean).join(", "))}`;

  return (
    <section className="contact ready">
      <h3>Entregar en persona</h3>
      {opened ? (
        <div className="callout">
          ¿Fuiste y se lo mostraste?
          <div className="row-gap">
            <button className="btn primary" onClick={async () => { await onSent(); setOpened(false); }}>Sí, listo</button>
            <button className="btn" onClick={() => setOpened(false)}>Todavía no</button>
          </div>
        </div>
      ) : (
        <>
          <p className="small">{[p.address, p.zone].filter(Boolean).join(" · ")}</p>
          <div className="row-gap">
            <a className="btn small-btn" href={mapsUrl} target="_blank" rel="noreferrer">Cómo llegar</a>
            <a className="btn small-btn" href={mockupUrl(p)} target="_blank" rel="noreferrer">Abrir el boceto</a>
            <button className="btn primary" onClick={() => setOpened(true)}>Ya fui</button>
          </div>
        </>
      )}
      {!goodTimeToWrite() && <p className="muted small">Fuera del horario comercial: mejor de lunes a viernes, de 9 a 19.</p>}
    </section>
  );
}

/** La revisión de /revisar, en una línea discreta debajo del boceto; un clic la abre en un panel. */
function ReviewLine({ p }: { p: Prospect }) {
  const [copy, setCopy] = useState<"idle" | "ok" | "manual">("idle");
  useEffect(() => {
    if (copy !== "ok") return;
    const timer = setTimeout(() => setCopy("idle"), 2000);
    return () => clearTimeout(timer);
  }, [copy]);
  const [open, setOpen] = useState(false);
  const verdict = reviewVerdict(p.review);
  const html = useMemo(() => (open ? renderMarkdown(p.review) : ""), [open, p.review]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);
  return (
    <>
      <p className="review-line muted small">
        Revisado{p.review_at && ` ${shortDate(p.review_at)}`}{verdict && <> · {verdict}</>} ·{" "}
        <button className="link" onClick={() => setOpen(true)}>Ver revisión</button>{" · "}
        <button className="link" onClick={async () => {
          try { await navigator.clipboard.writeText(p.review); setCopy("ok"); }
          catch { setCopy("manual"); }
        }}>{copy === "ok" ? "Revisión copiada" : "Copiar revisión"}</button>
        {copy === "manual" && <textarea aria-label="Copiar revisión manualmente" readOnly autoFocus onFocus={e => e.target.select()} value={p.review} />}
      </p>
      {open && (
        <div className="overlay" onClick={() => setOpen(false)}>
          <div className="panel review-panel" role="dialog" aria-label={`Revisión de ${p.name}`} onClick={(e) => e.stopPropagation()}>
            <div className="card-head">
              <h2>Revisión</h2>
              <button className="link" onClick={() => setOpen(false)} autoFocus>Cerrar</button>
            </div>
            <article className="doc" dangerouslySetInnerHTML={{ __html: html }} />
          </div>
        </div>
      )}
    </>
  );
}

/** Varias opciones de boceto: verlas y elegir cuál va en el mensaje (el link /m/ lleva a la elegida). */
function BocetoOptions({ p, onSave }: { p: Prospect; onSave: Save }) {
  return (
    <ul className="boceto-options">
      {bocetoOptions(p).map((url, i) => {
        const chosen = url === p.boceto_url;
        return (
          <li key={url} className={chosen ? "chosen" : ""}>
            <span>Opción {i + 1}</span>
            <a href={url} target="_blank" rel="noreferrer">Ver</a>
            {chosen
              ? <span className="pill">Elegido para mostrar</span>
              : <button className="link" onClick={() => void onSave({ boceto_url: url })}>Elegir esta</button>}
          </li>
        );
      })}
    </ul>
  );
}

/** En Contactado: mandar el link del boceto. Todas las opciones a mano para copiar o mandar, y cuál es la principal. */
function SendLink({ p, onSave }: { p: Prospect; onSave: Save }) {
  const options = bocetoOptions(p);
  const many = options.length > 1;
  const wa = waNumber(p.phone);
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState("");
  const [saving, setSaving] = useState("");
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy(link: string) {
    try { await navigator.clipboard.writeText(link); setCopied(link); setManual(""); }
    catch { setManual(link); }
  }
  async function choose(url: string) {
    setSaving(url);
    try { await onSave({ boceto_url: url }); }
    finally { setSaving(""); }
  }

  return (
    <section className="send-link">
      <h3>Mandar el boceto</h3>
      <ul>
        {options.map((url, i) => {
          const main = url === p.boceto_url;
          // La principal va con el link corto de siempre; las otras, con su número.
          const link = main ? mockupUrl(p) : optionUrl(p, i + 1);
          const name = many ? `Opción ${i + 1}` : "Boceto";
          return (
            <li key={url} className={main ? "main" : ""}>
              {many ? (
                <label title={main ? undefined : "Hacerla la principal"}>
                  <input type="radio" name={`principal-${p.id}`} checked={saving ? saving === url : main} disabled={!!saving} onChange={() => void choose(url)} />
                  <span>{name}{main && <small className="muted">Principal</small>}</span>
                </label>
              ) : <span className="send-name">{name}</span>}
              <span className="send-actions">
                <a href={`${link}?preview=1`} target="_blank" rel="noreferrer" aria-label={`Ver ${name}`}>Ver</a>
                <button className="btn small-btn" onClick={() => void copy(link)} aria-label={`Copiar link de ${name}`}>{copied === link ? "Copiado" : "Copiar link"}</button>
                <a className="btn small-btn" href={waLink(wa ?? "", link)} target="_blank" rel="noreferrer" aria-label={`Mandar ${name} por WhatsApp`}
                  title={wa ? "Abre su chat con el link escrito" : "No tiene celular cargado: elegís el contacto en WhatsApp"}>WhatsApp</a>
              </span>
              {manual === link && <input className="send-manual" aria-label={`Link de ${name}`} readOnly autoFocus onFocus={(e) => e.target.select()} value={link} />}
            </li>
          );
        })}
      </ul>
      {many && <p className="muted small">Si cambiás la principal, el link que ya mandaste pasa a abrir la nueva.</p>}
    </section>
  );
}

/** Por dónde contactarlo. Abre el chat con el mensaje escrito; el envío lo hace la persona. */
function Contact({ p, templates, kind, ready, onSent, onSave }: {
  p: Prospect; templates: MessageTemplate[]; kind: TemplateKind; ready: boolean; onSent: () => Promise<void>; onSave: Save;
}) {
  const { me } = useMe();
  const [opened, setOpened] = useState(false);
  const means = contactMeans(p);
  const text = buildMessage(p, kind, templates, personName(me.id));
  const wa = waNumber(p.phone);

  const go = async (id: string) => {
    if (p.channel !== id && CHANNELS.some((c) => c.id === id)) void onSave({ channel: id });
    if (id === "whatsapp" && wa) window.open(waLink(wa, text), "_blank", "noopener");
    if (id === "instagram") { await navigator.clipboard.writeText(text); window.open(instagramLink(p.instagram), "_blank", "noopener"); }
    if (id === "email") location.href = `mailto:${p.email}?body=${encodeURIComponent(text)}`;
    if (id === "telefono") location.href = `tel:${p.phone.replace(/[^\d+]/g, "")}`;
    setOpened(true);
  };

  return (
    <section className={`contact ${ready ? "ready" : ""}`}>
      <h3>{kind === "primero" ? "Contactar por" : "Seguimiento por"}</h3>
      {!means.length && <p className="muted small">No hay forma de contacto cargada. Agregala con ⚙.</p>}
      {opened ? (
        <div className="callout">
          ¿Lo enviaste?
          <div className="row-gap">
            <button className="btn primary" onClick={async () => { await onSent(); setOpened(false); }}>Sí, listo</button>
            <button className="btn" onClick={() => setOpened(false)}>Todavía no</button>
          </div>
        </div>
      ) : (
        <div className="row-gap">
          {means.map((m) => (
            <button key={m.id} className={`btn ${ready && p.channel === m.id ? "primary" : ""}`} disabled={!ready} onClick={() => void go(m.id)}
              title={m.id === "instagram" ? "Copia el mensaje y abre su Instagram" : m.id === "en_persona" ? p.address || p.zone : undefined}>
              {m.label}
            </button>
          ))}
        </div>
      )}
      {!ready && means.length > 0 && <p className="muted small">Se habilita cuando la entrega está lista.</p>}
      {ready && !goodTimeToWrite() && <p className="muted small">Fuera del horario comercial: mejor de lunes a viernes, de 9 a 19.</p>}
    </section>
  );
}

/** Ya contactado: qué toca ahora y en qué quedó. */
function AfterContact({ p, templates, onSave, step }: { p: Prospect; templates: MessageTemplate[]; onSave: Save; step: ReturnType<typeof nextStep> }) {
  return (
    <section className="delivery">
      <h3>Qué toca</h3>
      <p><span className={`step ${step.tone}`}>{step.text}</span></p>
      {p.status === "contactado" && !p.followed_up_at && (
        <Contact p={p} templates={templates} kind="seguimiento" ready onSent={() => onSave({ action: "seguimiento" })} onSave={onSave} />
      )}
      {p.status === "contactado" && p.followed_up_at && step.tone === "danger" && (
        <button className="btn" onClick={() => void onSave({ status: "descartado", next_followup: null, notes: [`Descartado (${shortDate(todayYmd())}): no respondió.`, p.notes].filter(Boolean).join("\n") })}>Descartar</button>
      )}
      <div className="chips">
        {PROSPECT_STATUS.filter((s) => ["contactado", "respondio", "interesado", "cliente"].includes(s.id)).map((s) => (
          <button key={s.id} className={`chip ${p.status === s.id ? "on" : ""}`} onClick={() => p.status !== s.id && void onSave({ status: s.id })}>{s.label}</button>
        ))}
      </div>
      {hasBoceto(p) && <SendLink p={p} onSave={onSave} />}
      <Notes p={p} onSave={onSave} />
      {p.review && <ReviewLine p={p} />}
      <p className="small">
        <button className="link" onClick={() => void onSave({ status: "por_contactar", next_followup: null })} title="Por si se marcó como contactado sin querer. Vuelve a la fase 1 o 2, según lo que tenga listo.">
          Deshacer «contactado»
        </button>
      </p>
    </section>
  );
}

/** ⚙: todos los datos del negocio para editar, el link del boceto, descartar y borrar. */
function GoogleRating({ p, onSave }: { p: Prospect; onSave: Save }) {
  const [rating, setRating] = useState(String(p.rating ?? ""));
  const [reviews, setReviews] = useState(String(p.reviews ?? ""));
  const [busy, setBusy] = useState(false);
  const changed = rating !== String(p.rating ?? "") || reviews !== String(p.reviews ?? "");
  return (
    <>
      <label>Estrellas de Google<input inputMode="decimal" value={rating} onChange={e => setRating(e.target.value)} /></label>
      <label>Cantidad de reseñas<input inputMode="numeric" value={reviews} onChange={e => setReviews(e.target.value)} /></label>
      <button type="button" className="btn" disabled={!changed || busy} onClick={async () => {
        setBusy(true);
        try { await onSave({ rating: rating.trim(), reviews: reviews.trim() }); }
        finally { setBusy(false); }
      }}>Guardar valoración</button>
    </>
  );
}

function Settings({ p, onSave, onDelete }: { p: Prospect; onSave: Save; onDelete: () => void }) {
  const { team } = useMe();
  return (
    <section className="settings">
      <div className="fields">
        <Field label="Teléfono" value={p.phone} onSave={(v) => onSave({ phone: v })} hint={p.phone && !waNumber(p.phone) ? "Fijo o sin WhatsApp" : undefined} />
        <Field label="Instagram" value={p.instagram} onSave={(v) => onSave({ instagram: v })} />
        <Field label="Email" value={p.email} onSave={(v) => onSave({ email: v })} />
        <Field label="Rubro" suggestions="prospect-trades" hint={"Categoría: " + prospectTrade(p)} value={p.category} onSave={(v) => onSave({ category: v })} />
        <Field label="Zona" value={p.zone} onSave={(v) => onSave({ zone: v })} />
        <GoogleRating key={p.id} p={p} onSave={onSave} />
        <Field label="Dirección" value={p.address} onSave={(v) => onSave({ address: v })} />
        <label>Web
          <select value={p.web_status} onChange={(e) => onSave({ web_status: e.target.value })}>
            {WEB_STATUS.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
          </select>
        </label>
        <label>Responsable
          <select value={p.assignee ?? ""} onChange={(e) => onSave({ assignee: e.target.value || null })}>
            <option value="">Sin asignar</option>
            {team.map((m) => <option key={m.id} value={m.id}>{personName(m.id)}</option>)}
          </select>
        </label>
        <label>Estado
          <select value={p.status} onChange={(e) => onSave({ status: e.target.value })}>
            {PROSPECT_STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        <label>Próximo contacto
          <input type="date" value={p.next_followup?.slice(0, 10) ?? ""} onChange={(e) => onSave({ next_followup: e.target.value || null })} />
        </label>
        <label>Idioma
          <select value={p.lang} onChange={(e) => onSave({ lang: e.target.value })}>
            <option value="es">Español</option>
            <option value="en">Inglés</option>
          </select>
        </label>
      </div>
      <Field label="Link del boceto (https://…)" value={p.boceto_url ?? ""} onSave={(v) => onSave({ boceto_url: v.trim() })} hint={hasBoceto(p) ? undefined : "Se guarda al generar el boceto."} />
      <Field label="Ángulo (qué le falta, va en {angulo})" value={p.angle} onSave={(v) => onSave({ angle: v })} multiline />
      <ListField label="Servicios para el boceto (uno por línea)" values={p.details?.services ?? []} onSave={(v) => onSave({ details: { ...p.details, services: v } })} />
      <ListField label="Fotos (links https, una por línea)" values={p.details?.photos ?? []} onSave={(v) => onSave({ details: { ...p.details, photos: v } })} />
      <Field label="Notas" value={p.notes} onSave={(v) => onSave({ notes: v })} multiline rows={3} />
      <div className="row-gap">
        {p.status !== "descartado" && (
          <select className="discard" value="" aria-label="Descartar" onChange={(e) => e.target.value && onSave({
            status: "descartado", next_followup: null,
            notes: [`Descartado (${shortDate(todayYmd())}): ${e.target.value}.`, p.notes].filter(Boolean).join("\n"),
          })}>
            <option value="">Descartar…</option>
            {DISCARD_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        )}
        <button className="btn danger-text" onClick={onDelete}>Borrar</button>
      </div>
    </section>
  );
}

function Field({ label, value, onSave, suggestions, multiline, rows = 2, hint }: {
  label: string; value: string; onSave: (v: string) => Promise<void> | void; suggestions?: string; multiline?: boolean; rows?: number; hint?: string;
}) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => { if (v.trim() !== value) void onSave(v); };
  return (
    <label>{label}
      {multiline
        ? <textarea rows={rows} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} />
        : <input list={suggestions} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />}
      {hint && <span className="small muted">{hint}</span>}
    </label>
  );
}

function AddProspect({ onCreated }: { onCreated: (p: Prospect) => void }) {
  const api = useApi();
  const empty = { name: "", category: "", zone: "", phone: "", instagram: "", channel: "en_persona" as Channel, web_status: "sin_web" as WebStatus, angle: "", rating: "", reviews: "", maps_url: "" };
  const [f, setF] = useState(empty);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const p = await api<Prospect>("prospects", { method: "POST", body: f });
      onCreated(p);
      setF(empty);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card add-form" onSubmit={submit}>
      <h2>Agregar prospecto</h2>
      <div className="fields">
        <label>Nombre del negocio<input required value={f.name} onChange={set("name")} /></label>
        <label>Rubro<input list="prospect-trades" value={f.category} onChange={set("category")} placeholder="Elegí o escribí el rubro" />
          {f.category.trim() && <span className="small muted">Categoría: {tradeFor(f.category)}</span>}
        </label>
        <label>Zona<input value={f.zone} onChange={set("zone")} placeholder="Pocitos" /></label>
        <label>Teléfono<input value={f.phone} onChange={set("phone")} placeholder="098 123 456" /></label>
        <label>Instagram<input value={f.instagram} onChange={set("instagram")} placeholder="@negocio" /></label>
        <label>Web
          <select value={f.web_status} onChange={set("web_status")}>{WEB_STATUS.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}</select>
        </label>
        <label>Estrellas de Google<input inputMode="decimal" value={f.rating} onChange={set("rating")} /></label>
        <label>Cantidad de reseñas<input inputMode="numeric" value={f.reviews} onChange={set("reviews")} /></label>
        <label>Link de Google Maps<input value={f.maps_url} onChange={set("maps_url")} /></label>
      </div>
      <label>Ángulo: qué le falta, en una frase
        <input value={f.angle} onChange={set("angle")} placeholder="Vi que tienen 4,9 estrellas en Google, pero no tienen página web." />
      </label>
      {error && <p className="alert">{error}</p>}
      <button className="btn primary" disabled={busy || !f.name.trim()}>{busy ? "Guardando…" : "Agregar"}</button>
    </form>
  );
}

function Photos({ photos }: { photos: string[] }) {
  if (!photos.length) return null;
  return (
    <div className="photos">
      {photos.slice(0, 6).map((u, i) => (
        <a key={u} href={u} target="_blank" rel="noreferrer" className={i === 0 ? "main" : ""}><img src={u} alt="" loading="lazy" /></a>
      ))}
    </div>
  );
}

/** Trae nota, reseñas, fotos, horarios, teléfono, web y link de Maps desde Google Places. */
function GoogleBox({ p, onUpdated }: { p: Prospect; onUpdated: (p: Prospect) => void }) {
  const api = useApi();
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const hasGoogle = !!p.place_id;

  async function run() {
    setState("busy");
    setError(null);
    try {
      onUpdated(await api<Prospect>("prospects", { method: "PATCH", body: { id: p.id, action: "google" } }));
      setState("done");
    } catch (e) {
      setError((e as Error).message);
      setState("idle");
    }
  }

  return (
    <div className="google-box">
      <button className="btn" disabled={state === "busy"} onClick={() => void run()}>
        {state === "busy" ? "Buscando en Google…" : hasGoogle ? "Actualizar desde Google" : "Completar desde Google"}
      </button>
      <span className="muted small">{state === "done" ? "Listo: datos, fotos y reseñas actualizados." : "Trae fotos, reseñas, horarios, teléfono y el link de Maps."}</span>
      {error && <p className="alert small">{error}</p>}
    </div>
  );
}

/** Lo que se sabe del negocio, para personalizar a mano el mensaje. */
function BusinessInfo({ p, onUpdated }: { p: Prospect; onUpdated: (p: Prospect) => void }) {
  const d = p.details ?? {};
  const reviews = (d.reviews ?? []).filter((r) => r.text).slice(0, 4);
  return (
    <details className="business">
      <summary>Sobre el negocio</summary>
      <p className="muted small">
        {p.rating !== null && <>★ {Number(p.rating).toLocaleString("es-UY")}{p.reviews !== null && ` · ${p.reviews} reseñas`} · </>}
        Puntaje {score(p)}
        {p.contacted_at && <> · contactado {ago(p.contacted_at)}</>}
        <br />Origen: {sourceText(p)}
      </p>
      <Photos photos={p.details?.photos ?? []} />
      <p className="links small">
        <a className="btn small-btn" href={p.maps_url || `https://www.google.com/maps/search/${encodeURIComponent([p.name, p.address || p.zone, "Uruguay"].filter(Boolean).join(", "))}`} target="_blank" rel="noreferrer">
          {p.maps_url ? "Abrir en Google Maps" : "Buscar en Google Maps"}
        </a>
        {p.website && <a href={/^https?:/.test(p.website) ? p.website : `https://${p.website}`} target="_blank" rel="noreferrer">Su web</a>}
        {p.instagram && <a href={instagramLink(p.instagram)} target="_blank" rel="noreferrer">@{p.instagram}</a>}
      </p>
      <GoogleBox p={p} onUpdated={onUpdated} />
      {d.type && <p className="small">{d.type}</p>}
      {d.hours?.length ? <p className="small muted">{d.hours.join(" · ")}</p> : null}
      {reviews.length > 0 && (
        <>
          <h3>Lo que dicen sus clientes</h3>
          {reviews.map((r, i) => (
            <blockquote key={i} className="small">
              «{r.text.length > 220 ? `${r.text.slice(0, 217)}…` : r.text}»
              <footer className="muted">{r.rating ? `${r.rating}★ · ` : ""}{r.author || "Cliente"}{r.when ? ` · ${r.when}` : ""}</footer>
            </blockquote>
          ))}
        </>
      )}
    </details>
  );
}

function ListField({ label, values, onSave }: { label: string; values: string[]; onSave: (v: string[]) => Promise<void> | void }) {
  const joined = values.join("\n");
  const [v, setV] = useState(joined);
  useEffect(() => setV(joined), [joined]);
  const commit = () => {
    const list = v.split("\n").map((x) => x.trim()).filter(Boolean);
    if (list.join("\n") !== joined) void onSave(list);
  };
  return (
    <label>{label}
      <textarea rows={3} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} />
    </label>
  );
}
