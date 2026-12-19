import { useJobs } from "../components/Jobs";
import { Loading } from "../components/Loading";
import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { useMe } from "../App";
import { useApi, useResource } from "../api";
import { ago, shortDate } from "../format";
import { renderMarkdown } from "../markdown";
import {
  bocetoCommand, bocetoOptions, buildMessage, buildPitch, contactMeans, deliveryChecks, emailSubject, goodTimeToWrite, hasBoceto, instagramLink, mockupUrl, nextStep,
  PHASES, phase, reviewOk, reviewVerdict, revisarCommand, score, scoreDetail, spoken, todayYmd, waLink, waNumber, type Phase,
} from "../prospects";
import {
  CHANNELS, personName, PROSPECT_STATUS, SOURCE_LABEL, WEB_STATUS,
  type Channel, type MessageTemplate, type Prospect, type TemplateKind, type WebStatus,
} from "../types";

type View = Phase | "descartado";

// El mapa (Leaflet) se carga recién cuando se abre la ruta.
const RouteMap = lazy(() => import("../components/RouteMap"));

function MapIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Z" />
      <path d="M9 4v13.5M15 6.5V20" />
    </svg>
  );
}

// Recordatorio de los comandos de Claude Code (carpeta bocetos). Un clic copia el comando.
const COMMANDS = [
  { cmd: "/boceto", what: "hace el boceto de un negocio" },
  { cmd: "/revisar", what: "lo revisa antes de mandarlo" },
];

function Commands() {
  const [copied, setCopied] = useState<string | null>(null);
  return (
    <div className="cmds" aria-label="Comandos de Claude Code">
      {COMMANDS.map((c) => (
        <button
          key={c.cmd}
          className="cmd"
          title={`Copiar ${c.cmd} para pegarlo en Claude Code, en la carpeta bocetos`}
          onClick={async () => { await navigator.clipboard.writeText(c.cmd); setCopied(c.cmd); setTimeout(() => setCopied(null), 1500); }}
        >
          <code>{c.cmd}</code>
          <span className="muted">{copied === c.cmd ? "copiado" : c.what}</span>
        </button>
      ))}
    </div>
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

export default function Prospects() {
  const api = useApi();
  const prospects = useResource<Prospect[]>("prospects");
  const templates = useResource<MessageTemplate[]>("prospects?templates=1");
  const offers = useResource<string[]>("prospects?offers=1");
  const [view, setView] = useState<View>("preparar");
  const [panel, setPanel] = useState<"none" | "add" | "templates">("none");
  const [openId, setOpenId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showRoute, setShowRoute] = useState(false);
  const { me } = useMe();

  const {jobs,enabled,pending,panel:workPanel,submit}=useJobs()
  const [picked, pick] = useState<number[]>([]);
  const busy = (id:number) => jobs.some(j => j.id === id && j.busy);
  const completed=jobs.filter(j=>!j.busy).map(j=>j.ticket).join(",");
  useEffect(()=>{if(completed) void prospects.reload()},[completed]);
  async function run(action:string,ids:number[]){
    if(!ids.length||pending)return
    if(ids.length>1&&!confirm("¿Solicitar "+ids.length+" bocetos en orden?"))return
    if(await submit({op:"enqueue",action,ids}))pick(old=>old.filter(id=>!ids.includes(id)))
  }
  const all = prospects.data ?? [];
  const today = todayYmd();

  // Primero lo que toca hoy, después por puntaje.
  const list = useMemo(() => {
    const hot = (p: Prospect) => (["hot", "warn", "danger"].includes(nextStep(p, today).tone) ? 0 : 1);
    return all
      .filter((p) => (view === "descartado" ? p.status === "descartado" : phase(p) === view))
      .sort((a, b) => hot(a) - hot(b) || score(b) - score(a));
  }, [all, view, today]);
  const eligible = (p:Prospect)=> !hasBoceto(p) && !busy(p.id) && p.status!=="descartado";
  const available = list.filter(eligible).map(p=>p.id);
  const selected = available.filter(id=>picked.includes(id));
  const count = (v: View) => all.filter((p) => (v === "descartado" ? p.status === "descartado" : phase(p) === v)).length;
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

  async function saveOffers(next: string[]) {
    try {
      offers.setData(await api<string[]>("prospects", { method: "PUT", body: { offers: next } }));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="page wide">
      <header className="page-head row">
        <h1>Prospectos</h1>
        <div className="head-side">
          <Commands />
          <div className="row-gap">
            {view === "lista" && (
              <button className="btn icon-btn" onClick={() => setShowRoute(true)} title="Ruta para entregar" aria-label="Ruta para entregar" disabled={!list.length}>
                <MapIcon />
              </button>
            )}
            {enabled && <button className="btn batch-generate" disabled={!selected.length || pending}
              onClick={() => run("Generar", selected)}>Generar bocetos seleccionados</button>}
            <button className={`btn ${panel === "templates" ? "primary" : ""}`} onClick={() => setPanel(panel === "templates" ? "none" : "templates")}>Plantillas</button>
            <button className={`btn ${panel === "add" ? "primary" : ""}`} onClick={() => setPanel(panel === "add" ? "none" : "add")}>Agregar</button>
          </div>
        </div>
      </header>

      {workPanel}
      <Checklist />

      {showRoute && (
        <Suspense fallback={null}>
          <RouteMap prospects={list} me={me.id} onOpen={setOpenId} onClose={() => setShowRoute(false)} />
        </Suspense>
      )}

      {panel === "add" && (
        <AddProspect onCreated={(p) => { prospects.setData((xs) => [p, ...(xs ?? [])]); setOpenId(p.id); setPanel("none"); setView("preparar"); }} />
      )}
      {panel === "templates" && templates.data && (
        <Templates initial={templates.data} onSaved={(t) => templates.setData(t)} />
      )}

      <nav className="phases" aria-label="Fases">
        {PHASES.map((ph) => (
          <button key={ph.id} className={`phase-step ${view === ph.id ? "on" : ""}`} onClick={() => setView(ph.id)}>
            <small>Fase {ph.n}</small>
            <span>{ph.label}</span>
            <strong>{count(ph.id)}</strong>
          </button>
        ))}
      </nav>
      {count("descartado") > 0 && (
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
          <p className="muted">{!all.length ? "Agregá el primero con «Agregar»." : view === "lista" ? "Cuando un negocio tenga canal, boceto revisado, oferta y mensaje, aparece acá." : "Probá con otra fase."}</p>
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
                    onChange={e => pick(e.target.checked ? available : [])} />
                </th>}
                <th>Negocio</th>
                <th className="opt">Rubro · zona</th>
                <th className="opt">Web</th>
                <th>Qué toca</th>
                <th className="opt">Origen</th>
                <th className="opt" title="Cuánto vale escribirle primero (0 a 100)">Puntaje</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const step = nextStep(p, today);
                const job = enabled && jobs.find(j => j.id === p.id);
                const reason = busy(p.id) ? "En proceso" : hasBoceto(p) ? "Ya tiene boceto" :
                  p.status === "descartado" ? "Descartado" : "Seleccionar " + p.name;
                return (
                  <tr key={p.id} className={p.id === openId ? "selected" : ""} onClick={() => setOpenId(p.id)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpenId(p.id)}>
                    {enabled && <td className="pick-cell" title={reason} onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
                      <input type="checkbox" className="pick-box" aria-label={"Seleccionar " + p.name}
                        disabled={!eligible(p)} checked={selected.includes(p.id)}
                        onChange={e => pick(e.target.checked ? [...selected, p.id] : selected.filter(id => id !== p.id))} />
                    </td>}
                    <td><div className="name-cell">
                      {p.details?.photos?.[0] ? <img className="thumb" src={p.details.photos[0]} alt="" loading="lazy" /> : <span className="thumb empty" aria-hidden>{p.name.charAt(0)}</span>}
                      <div><strong>{p.name}</strong>
                      {p.rating !== null && <span className="muted small"> · ★ {Number(p.rating).toLocaleString("es-UY")}{p.reviews !== null && ` (${p.reviews})`}</span>}
                      </div>
                    </div></td>
                    <td className="opt">{[p.category, p.zone].filter(Boolean).join(" · ")}</td>
                    <td className="opt"><WebPill status={p.web_status} /></td>
                    <td className="next-action">
                      {job && job.busy ? <span role="status" className="small">{job.stage}</span> : phase(p) === "preparar" ? <Progress p={p} /> : <span className={`step ${step.tone}`}>{step.text}</span>}
                    </td>
                    <td className="opt"><span className="pill" title={sourceText(p)}>{SOURCE_LABEL[p.source] ?? p.source}</span></td>
                    <td className="opt"><span className="score" title={scoreDetail(p).reasons.map((r) => `${r.points > 0 ? "+" : ""}${r.points} ${r.text}`).join("\n")}>{score(p)}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}

        {open && (
          <Detail
            key={open.id}
            controls={enabled && open.status!=="descartado" && <>
              <div className="row-gap" style={{flexWrap:"wrap",marginBlock:12}}>
                {(hasBoceto(open)?["Revisar","Regenerar","Guion"]:["Generar","Guion"]).map(a=>
                  <button className={"btn "+(a==="Generar"?"primary":"")} key={a} disabled={pending||busy(open.id)}
                    onClick={()=>{if(a!=="Guion" || !open.details?.script || confirm("¿Reemplazar el guion guardado?")) void run(a,[open.id])}}>
                    {a==="Guion"?"Generar guion de venta":a+" boceto"}
                  </button>)}
              </div>
              <small role="status">{jobs.find(j=>j.id===open.id)?.stage || (hasBoceto(open)?"Regenerar agrega una opción y conserva la elegida.":"Generar publica el boceto y guarda el enlace.")}</small>
            </>}
            p={open}
            templates={templates.data ?? []}
            offers={offers.data ?? []}
            onSaveOffers={saveOffers}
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

/** Los tres checks de la entrega como puntitos, con lo que falta. */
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

function Detail({ controls, p, templates, offers, onSaveOffers, onUpdated, onSave, onClose, onDelete }: {
  controls: React.ReactNode;
  p: Prospect;
  templates: MessageTemplate[];
  offers: string[];
  onSaveOffers: (next: string[]) => Promise<void>;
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
          <button className="icon-btn" onClick={onClose} title="Cerrar" aria-label="Cerrar">✕</button>
        </div>
      </div>
      <p className="muted small">
        {p.rating !== null && <>★ {Number(p.rating).toLocaleString("es-UY")}{p.reviews !== null && ` · ${p.reviews} reseñas`} · </>}
        Puntaje {score(p)}
        {p.contacted_at && <> · contactado {ago(p.contacted_at)}</>}
        <br />Origen: {sourceText(p)}
      </p>

      {controls}
      {p.details?.script && <PitchDownload name={p.name} script={p.details.script} />}
      {settings ? (
        <Settings p={p} onSave={onSave} onDelete={onDelete} />
      ) : (
        <>
          <Photos photos={p.details?.photos ?? []} />
          <p className="links small">
            <a className="btn small-btn" href={p.maps_url || `https://www.google.com/maps/search/${encodeURIComponent([p.name, p.address || p.zone, "Uruguay"].filter(Boolean).join(", "))}`} target="_blank" rel="noreferrer">
              {p.maps_url ? "Abrir en Google Maps" : "Buscar en Google Maps"}
            </a>
            {p.website && <a href={/^https?:/.test(p.website) ? p.website : `https://${p.website}`} target="_blank" rel="noreferrer">Su web</a>}
            {p.instagram && <a href={instagramLink(p.instagram)} target="_blank" rel="noreferrer">@{p.instagram}</a>}
          </p>
          <GoogleBox p={p} onUpdated={onUpdated} />
          <BusinessInfo p={p} />

          {ph === "contactado" ? (
            <AfterContact p={p} templates={templates} onSave={onSave} step={step} />
          ) : ph !== null && (
            <>
              <Delivery p={p} templates={templates} offers={offers} onSaveOffers={onSaveOffers} onSave={onSave} />
              {ph === "lista" && <Deliver p={p} templates={templates} onSent={() => onSave({ action: "contactado" })} />}
            </>
          )}
        </>
      )}
    </aside>
  );
}

/** Los canales para elegir primero, con lo que hace falta para usarlos. */
const DELIVERY_CHANNELS: { id: Channel; label: string; needs: (p: Prospect) => string }[] = [
  { id: "whatsapp", label: "WhatsApp", needs: (p) => (waNumber(p.phone) ? "" : p.phone ? "Su teléfono es fijo: no tiene WhatsApp" : "Falta el celular (⚙)") },
  { id: "instagram", label: "Instagram", needs: (p) => (p.instagram ? "" : "Falta el Instagram (⚙)") },
  { id: "email", label: "Email", needs: (p) => (p.email ? "" : "Falta el email (⚙)") },
  { id: "en_persona", label: "En persona", needs: () => "" },
];
const channelLabel = (c: Channel) => DELIVERY_CHANNELS.find((x) => x.id === c)?.label ?? "";

/** Botón que copia un comando de Claude Code y avisa «Copiado». */
function CopyCommand({ cmd, label }: { cmd: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button className="btn small-btn" title={`Pegalo en Claude Code, carpeta bocetos: ${cmd}`} onClick={async () => { await navigator.clipboard.writeText(cmd); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
      {copied ? "Copiado" : label}
    </button>
  );
}

/**
 * Preparar la entrega, en pasos: canal, boceto, revisión, qué ofrecerle y mensaje (o guion, si es en persona).
 * Se abre solo el paso que toca; los hechos quedan en una línea con ✓ y se pueden volver a abrir.
 */
function Delivery({ p, templates, offers, onSaveOffers, onSave }: {
  p: Prospect; templates: MessageTemplate[]; offers: string[]; onSaveOffers: (next: string[]) => Promise<void>; onSave: Save;
}) {
  const { me } = useMe();
  const [adding, setAdding] = useState("");
  const checks = deliveryChecks(p);
  const current = checks.find((c) => !c.done)?.id ?? null;
  // null = se abre el paso que toca; "none" = todos cerrados; otro = el que se abrió a mano.
  const [openStep, setOpenStep] = useState<string | null>(null);
  const isOpen = (id: string) => (openStep === null ? current === id : openStep === id);
  const done = (changes: Record<string, unknown>) => { setOpenStep(null); return onSave(changes); };
  const chosen = p.offers ?? [];
  const options = [...offers, ...chosen.filter((o) => !offers.includes(o))];
  const toggleOffer = (o: string) => void onSave({ offers: chosen.includes(o) ? chosen.filter((x) => x !== o) : [...chosen, o] });

  async function addOffer(e: FormEvent) {
    e.preventDefault();
    const o = adding.trim();
    if (!o) return;
    if (!offers.includes(o)) await onSaveOffers([...offers, o]);
    if (!chosen.includes(o)) await onSave({ offers: [...chosen, o] });
    setAdding("");
  }

  // Lo último depende del canal: el mensaje (propio o de la plantilla) o, en persona, el guion.
  const talk = spoken(p);
  const built = talk ? buildPitch({ ...p, details: { ...p.details, script: "" } }, personName(me.id)) : buildMessage(p, "primero", templates, personName(me.id));
  const saved = talk ? p.details?.script || built : p.message || built;
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved]);
  const changes = () => {
    if (text.trim() === saved.trim()) return {};
    const own = text.trim() === built.trim() ? "" : text;
    return talk ? { details: { ...p.details, script: own } } : { message: own };
  };
  const commit = () => { const c = changes(); if (Object.keys(c).length) void onSave(c); };

  const chooseChannel = (id: Channel) => {
    if (id === p.channel) return void setOpenStep(null);
    // Si cambia entre escrito y en persona, lo preparado al final ya no sirve: se vuelve a revisar.
    const kindChanged = (id === "en_persona") !== talk;
    void done({ channel: id, ...(kindChanged && p.message_ready_at ? { message_ready: false } : {}) });
  };

  const verdict = reviewVerdict(p.review);
  const summary: Record<string, string> = {
    canal: channelLabel(p.channel) || "Elegí por dónde llegarle",
    boceto: hasBoceto(p) ? (bocetoOptions(p).length > 1 ? `${bocetoOptions(p).length} opciones` : "Hecho") : "Falta hacerlo",
    revision: p.review ? `${verdict || "Revisado"}${p.review_at ? ` · ${shortDate(p.review_at)}` : ""}` : "Sin revisar",
    oferta: chosen.join(", ") || "Marcá qué le venderías",
    mensaje: p.message_ready_at ? "Listo" : talk ? "Lo que le vas a decir" : p.channel === "email" ? "Asunto y texto del email" : "El texto que le llega",
  };

  const body: Record<string, JSX.Element> = {
    canal: (
      <>
        <div className="chips">
          {DELIVERY_CHANNELS.map((c) => {
            const missing = c.needs(p);
            return (
              <button key={c.id} className={`chip ${p.channel === c.id ? "on" : ""}`} aria-pressed={p.channel === c.id} disabled={!!missing && p.channel !== c.id} title={missing || undefined} onClick={() => chooseChannel(c.id)}>
                {c.label}
              </button>
            );
          })}
        </div>
        <p className="muted small">
          {waNumber(p.phone) ? "Tiene celular: WhatsApp es lo más directo." : p.phone ? `Solo tiene fijo (${p.phone}): en persona, o Instagram si tiene.` : "Sin teléfono cargado."}
          {" "}Define qué se prepara al final: un mensaje escrito o un guion para decirlo en persona.
        </p>
      </>
    ),
    boceto: (
      <>
        <div className="row-gap">
          {hasBoceto(p)
            ? <a className="btn small-btn" href={`${mockupUrl(p)}?preview=1`} target="_blank" rel="noreferrer">Ver boceto</a>
            : <CopyCommand cmd={bocetoCommand(p)} label="Copiar /boceto" />}
        </div>
        {bocetoOptions(p).length > 1 && <BocetoOptions p={p} onSave={onSave} />}
        {!hasBoceto(p) && <p className="muted small">Al publicarlo, /boceto lo carga solo y se marca este paso.</p>}
      </>
    ),
    revision: !hasBoceto(p) ? <p className="muted small">Primero el boceto.</p> : (
      <>
        {p.review ? <ReviewLine p={p} /> : <p className="muted small">Una segunda mirada antes de mandarlo: lo prueba en el celular y dice qué arreglar. Al terminar, /revisar la sube acá.</p>}
        {p.review && !reviewOk(p) && <p className="muted small">La revisión pide rehacerlo: hacé otra opción con /boceto y volvé a revisarla.</p>}
        <div className="row-gap"><CopyCommand cmd={revisarCommand(p)} label={p.review ? "Copiar /revisar de nuevo" : "Copiar /revisar"} /></div>
      </>
    ),
    oferta: (
      <div className="chips">
        {options.map((o) => (
          <button key={o} className={`chip ${chosen.includes(o) ? "on" : ""}`} onClick={() => toggleOffer(o)} aria-pressed={chosen.includes(o)}>{o}</button>
        ))}
        <form onSubmit={addOffer} className="chip-add">
          <input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="+ Otra" aria-label="Agregar otra cosa para ofrecer" maxLength={60} />
        </form>
      </div>
    ),
    mensaje: !p.channel ? <p className="muted small">Primero elegí el canal.</p> : talk ? (
      <>
        {p.details?.script ? <PitchDownload name={p.name} script={p.details.script} /> : <p>Generá el guion de venta desde la ficha para descargar el PDF.</p>}
        {p.message_ready_at
          ? <button className="link" onClick={() => void onSave({message_ready:false})}>Volver a preparar</button>
          : <button className="btn small-btn" onClick={() => void done({message_ready:true})}>Listo</button>}
      </>
    ) : (
      <>
        {p.channel === "email" && <p className="small"><span className="muted">Asunto:</span> {emailSubject(p)}</p>}
        {p.message_ready_at
          ? <p className="message-preview">{text}</p>
          : <textarea rows={talk ? 9 : 5} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} aria-label={talk ? "Guion" : "Mensaje"} />}
        {talk && <p className="muted small">Llevá el boceto abierto en el celular. Si le interesa, mandale el link por WhatsApp en el momento: así queda el contacto.</p>}
        {p.channel === "instagram" && <p className="muted small">Si no te sigue, el mensaje le llega a «Solicitudes»: que el nombre del negocio esté al principio.</p>}
        <div className="row-gap">
          {p.message_ready_at
            ? <button className="link" onClick={() => void onSave({ message_ready: false })}>Editar</button>
            : <button className="btn primary small-btn" onClick={() => void done({ ...changes(), message_ready: true })}>Listo</button>}
        </div>
      </>
    ),
  };

  return (
    <section className="delivery">
      <h3>Preparar la entrega</h3>
      <ol className="dsteps">
        {checks.map((c, i) => {
          const open = isOpen(c.id);
          return (
            <li key={c.id} className={`dstep ${c.done ? "done" : ""} ${open ? "open" : ""} ${current === c.id ? "current" : ""}`}>
              <button className="dstep-head" aria-expanded={open} onClick={() => setOpenStep(open ? "none" : c.id)}>
                <span className="tick" aria-hidden>{c.done ? "✓" : i + 1}</span>
                <strong>{c.label}</strong>
                <span className="dstep-summary">{summary[c.id]}</span>
              </button>
              {open && <div className="dstep-body">{body[c.id]}</div>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Fase 2: un solo botón para entregar por el canal elegido y confirmar que se hizo. */
function Deliver({ p, templates, onSent }: { p: Prospect; templates: MessageTemplate[]; onSent: () => Promise<void> }) {
  const { me } = useMe();
  const [opened, setOpened] = useState(false);
  const text = buildMessage(p, "primero", templates, personName(me.id));
  const wa = waNumber(p.phone);
  const talk = spoken(p);
  const mapsUrl = p.maps_url || `https://www.google.com/maps/search/${encodeURIComponent([p.name, p.address || p.zone, "Uruguay"].filter(Boolean).join(", "))}`;

  const go = async () => {
    if (p.channel === "whatsapp" && wa) window.open(waLink(wa, text), "_blank", "noopener");
    if (p.channel === "instagram") { await navigator.clipboard.writeText(text); window.open(instagramLink(p.instagram), "_blank", "noopener"); }
    if (p.channel === "email") location.href = `mailto:${p.email}?subject=${encodeURIComponent(emailSubject(p))}&body=${encodeURIComponent(text)}`;
    setOpened(true);
  };
  const action: Record<string, string> = {
    whatsapp: "Abrir WhatsApp con el mensaje",
    instagram: "Copiar el mensaje y abrir su Instagram",
    email: "Abrir el email",
  };

  return (
    <section className="contact ready">
      <h3>Entregar {talk ? "en persona" : `por ${channelLabel(p.channel)}`}</h3>
      {opened ? (
        <div className="callout">
          {talk ? "¿Fuiste y se lo mostraste?" : "¿Lo enviaste?"}
          <div className="row-gap">
            <button className="btn primary" onClick={async () => { await onSent(); setOpened(false); }}>Sí, listo</button>
            <button className="btn" onClick={() => setOpened(false)}>Todavía no</button>
          </div>
        </div>
      ) : talk ? (
        <>
          <p className="small">{[p.address, p.zone].filter(Boolean).join(" · ")}</p>
          <div className="row-gap">
            <a className="btn small-btn" href={mapsUrl} target="_blank" rel="noreferrer">Cómo llegar</a>
            <a className="btn small-btn" href={mockupUrl(p)} target="_blank" rel="noreferrer">Abrir el boceto</a>
            <button className="btn primary" onClick={() => setOpened(true)}>Ya fui</button>
          </div>
        </>
      ) : (
        <div className="row-gap"><button className="btn primary" onClick={() => void go()}>{action[p.channel] ?? "Contactar"}</button></div>
      )}
      {!goodTimeToWrite() && <p className="muted small">Fuera del horario comercial: mejor de lunes a viernes, de 9 a 19.</p>}
    </section>
  );
}

/** La revisión de /revisar, en una línea discreta debajo del boceto; un clic la abre en un panel. */
function ReviewLine({ p }: { p: Prospect }) {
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
        <button className="link" onClick={() => setOpen(true)}>Ver revisión</button>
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
              ? <span className="pill">Va en el mensaje</span>
              : <button className="link" onClick={() => void onSave({ boceto_url: url })}>Elegir esta</button>}
          </li>
        );
      })}
    </ul>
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
function Settings({ p, onSave, onDelete }: { p: Prospect; onSave: Save; onDelete: () => void }) {
  const { team } = useMe();
  return (
    <section className="settings">
      <div className="fields">
        <Field label="Teléfono" value={p.phone} onSave={(v) => onSave({ phone: v })} hint={p.phone && !waNumber(p.phone) ? "Fijo o sin WhatsApp" : undefined} />
        <Field label="Instagram" value={p.instagram} onSave={(v) => onSave({ instagram: v })} />
        <Field label="Email" value={p.email} onSave={(v) => onSave({ email: v })} />
        <Field label="Rubro" value={p.category} onSave={(v) => onSave({ category: v })} />
        <Field label="Zona" value={p.zone} onSave={(v) => onSave({ zone: v })} />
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
      <Field label="Link del boceto (https://…)" value={p.boceto_url ?? ""} onSave={(v) => onSave({ boceto_url: v.trim() })} hint={hasBoceto(p) ? undefined : "Lo carga /boceto solo al terminar."} />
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

function Field({ label, value, onSave, multiline, rows = 2, hint }: {
  label: string; value: string; onSave: (v: string) => Promise<void> | void; multiline?: boolean; rows?: number; hint?: string;
}) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => { if (v.trim() !== value) void onSave(v); };
  return (
    <label>{label}
      {multiline
        ? <textarea rows={rows} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} />
        : <input value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />}
      {hint && <span className="small muted">{hint}</span>}
    </label>
  );
}

function AddProspect({ onCreated }: { onCreated: (p: Prospect) => void }) {
  const api = useApi();
  const empty = { name: "", category: "", zone: "", phone: "", instagram: "", channel: "" as Channel, web_status: "sin_web" as WebStatus, angle: "", maps_url: "" };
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
        <label>Rubro<input value={f.category} onChange={set("category")} placeholder="Peluquería" /></label>
        <label>Zona<input value={f.zone} onChange={set("zone")} placeholder="Pocitos" /></label>
        <label>Teléfono<input value={f.phone} onChange={set("phone")} placeholder="098 123 456" /></label>
        <label>Instagram<input value={f.instagram} onChange={set("instagram")} placeholder="@negocio" /></label>
        <label>Canal
          <select value={f.channel} onChange={set("channel")}>{CHANNELS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
        </label>
        <label>Web
          <select value={f.web_status} onChange={set("web_status")}>{WEB_STATUS.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}</select>
        </label>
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

function Templates({ initial, onSaved }: { initial: MessageTemplate[]; onSaved: (t: MessageTemplate[]) => void }) {
  const api = useApi();
  const [list, setList] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const edit = (i: number, text: string) => { setList(list.map((t, j) => (j === i ? { ...t, text } : t))); setState("idle"); };

  async function save() {
    setState("saving");
    try {
      const saved = await api<MessageTemplate[]>("prospects", { method: "PUT", body: { templates: list } });
      onSaved(saved);
      setState("saved");
      setError(null);
    } catch (e) {
      setError((e as Error).message);
      setState("idle");
    }
  }

  return (
    <section className="card templates">
      <div className="card-head">
        <h2>Plantillas de mensaje</h2>
        <button className="btn primary" disabled={state !== "idle"} onClick={() => void save()}>
          {state === "saving" ? "Guardando…" : state === "saved" ? "Guardadas" : "Guardar plantillas"}
        </button>
      </div>
      <p className="muted small">
        Se completan solas: <code>{"{negocio}"}</code>, <code>{"{angulo}"}</code>, <code>{"{firma}"}</code> (quien envía),{" "}
        <code>{"{zona}"}</code>, <code>{"{rubro}"}</code>, <code>{"{boceto}"}</code> (el link a su boceto) y <code>{"{link}"}</code> (el cotizador). Son compartidas entre los dos.
      </p>
      {error && <p className="alert">{error}</p>}
      <div className="template-grid">
        {list.map((t, i) => (
          <label key={t.id}>{t.label} · {t.lang === "en" ? "inglés" : "español"}
            <textarea rows={5} value={t.text} onChange={(e) => edit(i, e.target.value)} />
          </label>
        ))}
      </div>
    </section>
  );
}

const CHECKLIST: { id: string; text: string; why: string }[] = [
  { id: "cotizador", text: "El cotizador abre con un link público en el celular", why: "Es lo que se manda cuando dicen que sí." },
  { id: "numero", text: "Número propio de WhatsApp Business con foto, nombre del estudio, descripción y horario", why: "Un perfil de empresa da confianza; un número personal se ve como spam." },
  { id: "calentado", text: "El número ya se usó unos días con contactos conocidos antes de escribir a desconocidos", why: "Los números nuevos que escriben a muchos desconocidos se bloquean." },
  { id: "portfolio", text: "Ejemplos para mostrar: Probat, Sentir Salud y una maqueta por rubro", why: "La primera duda es «¿quiénes son?»: lo resuelve ver trabajos." },
  { id: "boceto", text: "Algo personalizado para cada negocio (boceto o captura con su nombre)", why: "Mostrar antes de explicar es lo que más respuestas trae." },
  { id: "respuesta", text: "Alguien responde en menos de una hora durante el horario comercial", why: "Contestar rápido a quien responde multiplica las chances de cerrar." },
  { id: "baja", text: "Si alguien dice que no, se descarta con el motivo y no se le escribe más", why: "La ley 18.331 permite pedir no recibir publicidad; además evita reportes." },
];

/** Lo que tiene que estar listo de nuestro lado antes de contactar. Es compartida entre los dos. */
function Checklist() {
  const api = useApi();
  const saved = useResource<Record<string, boolean>>("prospects?checklist=1");
  const done = saved.data ?? {};
  const ready = CHECKLIST.filter((c) => done[c.id]).length;

  async function toggle(id: string) {
    const next = { ...done, [id]: !done[id] };
    saved.setData(next);
    try {
      saved.setData(await api<Record<string, boolean>>("prospects", { method: "PUT", body: { checklist: next } }));
    } catch {
      void saved.reload();
    }
  }

  if (!saved.data) return null;
  return (
    <details className={`card checklist ${ready === CHECKLIST.length ? "ok" : ""}`}>
      <summary>
        <strong>Antes de contactar</strong>{" "}
        <span className={`pill ${ready === CHECKLIST.length ? "" : "warn"}`}>{ready} de {CHECKLIST.length} listos</span>
      </summary>
      <ul>
        {CHECKLIST.map((c) => (
          <li key={c.id}>
            <label className="check">
              <input type="checkbox" checked={!!done[c.id]} onChange={() => void toggle(c.id)} />
              <span>{c.text}<small className="muted">{c.why}</small></span>
            </label>
          </li>
        ))}
      </ul>
    </details>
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
function BusinessInfo({ p }: { p: Prospect }) {
  const d = p.details ?? {};
  const reviews = (d.reviews ?? []).filter((r) => r.text).slice(0, 4);
  if (!d.hours?.length && !reviews.length && !d.type) return null;
  return (
    <details className="business" open>
      <summary>Sobre el negocio</summary>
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
