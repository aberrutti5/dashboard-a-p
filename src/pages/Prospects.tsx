import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMe } from "../App";
import { useApi, useResource } from "../api";
import { ago, shortDate } from "../format";
import { bocetoCommand, buildMessage, dueToday, hasBoceto, goodTimeToWrite, instagramLink, mockupUrl, nextKind, score, scoreDetail, suggestAngle, todayYmd, waLink, waNumber } from "../prospects";
import {
  CHANNELS, personName, PROSPECT_STATUS, SOURCE_LABEL, WEB_STATUS,
  type Channel, type MessageTemplate, type Prospect, type ProspectStatus, type TemplateKind, type WebStatus,
} from "../types";

type View = "hoy" | "fase1" | "fase2" | ProspectStatus | "todos";

const DUE_LABEL = {
  contactar: "Primer mensaje",
  vio_boceto: "Abrió el boceto",
  seguimiento: "Seguimiento",
  sin_respuesta: "Sin respuesta",
  recordatorio: "Recordatorio",
} as const;

const KIND_LABEL: Record<TemplateKind, string> = {
  primero: "Primer mensaje",
  seguimiento: "Seguimiento",
  cotizador: "Mandar el cotizador",
};

/**
 * Cuántos primeros mensajes se proponen por día en «Para hoy». Un número nuevo de WhatsApp conviene «calentarlo»:
 * empezar con 5–10 chats nuevos por día y subir a 20 después de unas dos semanas sin bloqueos.
 */
const DAILY_OPTIONS = [5, 10, 20, 30];
const DAILY_KEY = "prospectos.porDia";

/** Motivos de descarte: quedan en las notas. Un descartado no se vuelve a cargar (se detecta como repetido). */
const DISCARD_REASONS = [
  "No le interesa",
  "Pidió que no le escribamos",
  "Es una cadena o franquicia",
  "Cerró o no existe",
  "Ya tiene web o agencia",
  "No se lo puede contactar",
];

export default function Prospects() {
  const api = useApi();
  const prospects = useResource<Prospect[]>("prospects");
  const templates = useResource<MessageTemplate[]>("prospects?templates=1");
  const [view, setView] = useState<View>("hoy");
  const [panel, setPanel] = useState<"none" | "add" | "templates">("none");
  const [openId, setOpenId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [perDay, setPerDay] = useState(() => Number(localStorage.getItem(DAILY_KEY)) || 10);
  const choosePerDay = (n: number) => { setPerDay(n); localStorage.setItem(DAILY_KEY, String(n)); };

  const all = prospects.data ?? [];
  const today = todayYmd();

  const sorted = useMemo(() => {
    const order = (p: Prospect) => {
      const due = dueToday(p, today);
      // En «Para hoy» van primero los seguimientos y recordatorios, después los nuevos por puntaje.
      return due === "vio_boceto" ? -1 : due && due !== "contactar" ? 0 : 1;
    };
    return [...all].sort((a, b) => order(a) - order(b) || score(b) - score(a));
  }, [all, today]);

  const todayList = useMemo(() => {
    const followups = sorted.filter((p) => { const d = dueToday(p, today); return d && d !== "contactar"; });
    const fresh = sorted.filter((p) => dueToday(p, today) === "contactar").slice(0, perDay);
    return [...followups, ...fresh];
  }, [sorted, today, perDay]);

  // Fase 1: calificados, todavía sin boceto. Fase 2: con su boceto hecho a mano, listos para escribirles.
  const fase1 = sorted.filter((p) => p.status === "por_contactar" && !hasBoceto(p));
  const fase2 = sorted.filter((p) => p.status === "por_contactar" && hasBoceto(p));
  const list = view === "hoy" ? todayList : view === "fase1" ? fase1 : view === "fase2" ? fase2 : view === "todos" ? sorted : sorted.filter((p) => p.status === view);
  const open = all.find((p) => p.id === openId) ?? null;
  const count = (s: ProspectStatus) => all.filter((p) => p.status === s).length;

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
        <div>
          <h1>Prospectos</h1>
          <p className="muted">Negocios para contactar. Fase 1: calificados, sin boceto. Fase 2: les hiciste el boceto en tu compu (<code>/boceto</code>) y ya se les puede escribir. El mensaje lo enviás vos y el seguimiento queda agendado.</p>
        </div>
        <div className="row-gap">
          <button className={`btn ${panel === "templates" ? "primary" : ""}`} onClick={() => setPanel(panel === "templates" ? "none" : "templates")}>Plantillas</button>
          <button className={`btn ${panel === "add" ? "primary" : ""}`} onClick={() => setPanel(panel === "add" ? "none" : "add")}>Agregar</button>
        </div>
      </header>

      <section className="funnel">
        {PROSPECT_STATUS.filter((s) => s.id !== "descartado").map((s, i) => (
          <button key={s.id} className={`funnel-step ${view === s.id ? "on" : ""}`} onClick={() => setView(s.id)}>
            <strong>{count(s.id)}</strong>
            <span>{s.label}</span>
            {i > 0 && <i aria-hidden>›</i>}
          </button>
        ))}
      </section>

      <Checklist />

      {panel === "add" && (
        <AddProspect onCreated={(p) => { prospects.setData((xs) => [p, ...(xs ?? [])]); setOpenId(p.id); setPanel("none"); setView("todos"); }} />
      )}
      {panel === "templates" && templates.data && (
        <Templates initial={templates.data} onSaved={(t) => templates.setData(t)} />
      )}

      <div className="segmented wrap" role="group" aria-label="Vista">
        <button className={view === "hoy" ? "on" : ""} onClick={() => setView("hoy")}>Para hoy <span className="count">{todayList.length}</span></button>
        <button className={view === "fase1" ? "on" : ""} onClick={() => setView("fase1")} title="Calificados, todavía sin boceto propio">Fase 1 · Sin boceto <span className="count">{fase1.length}</span></button>
        <button className={view === "fase2" ? "on" : ""} onClick={() => setView("fase2")} title="Con su boceto hecho a mano, listos para escribirles">Fase 2 · Boceto listo <span className="count">{fase2.length}</span></button>
        {PROSPECT_STATUS.map((s) => (
          <button key={s.id} className={view === s.id ? "on" : ""} onClick={() => setView(s.id)}>
            {s.label} <span className="count">{count(s.id)}</span>
          </button>
        ))}
        <button className={view === "todos" ? "on" : ""} onClick={() => setView("todos")}>Todos <span className="count">{all.length}</span></button>
      </div>
      {view === "hoy" && (
        <p className="muted small per-day">
          Nuevos por día:{" "}
          <select value={perDay} onChange={(e) => choosePerDay(Number(e.target.value))} aria-label="Primeros mensajes por día">
            {DAILY_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>{" "}
          Con un número nuevo de WhatsApp, empezá con 5–10 y subí a 20 después de unas dos semanas.
        </p>
      )}

      {(error || prospects.error) && <p className="alert">{error || prospects.error}</p>}
      {prospects.loading && !prospects.data && <p className="muted">Cargando…</p>}
      {prospects.data && list.length === 0 && (
        <div className="card empty-state">
          <h2>{view === "hoy" ? "No hay nada para hoy" : "No hay prospectos acá"}</h2>
          <p className="muted">
            {!all.length ? "Agregá el primero con «Agregar»."
              : view === "hoy" && fase1.length ? `Hay ${fase1.length} en fase 1, esperando su boceto. Hacelo en tu compu con /boceto y aparecen acá.`
              : view === "fase2" ? "Todavía no hiciste ningún boceto. Abrí uno de la fase 1 y seguí los pasos."
              : "Probá con otra vista."}
          </p>
        </div>
      )}

      <div className={`split ${open ? "has-detail" : ""}`}>
        {list.length > 0 && (
          <div className="table-wrap"><table className="table">
            <thead>
              <tr>
                <th>Negocio</th>
                <th className="opt">Rubro · zona</th>
                <th className="opt">Web</th>
                <th>Canal</th>
                <th>{view === "hoy" ? "Qué toca" : "Estado"}</th>
                <th className="opt">Origen</th>
                <th className="opt" title="Cuánto vale escribirle primero (0 a 100)">Puntaje</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const due = dueToday(p, today);
                return (
                  <tr key={p.id} className={p.id === openId ? "selected" : ""} onClick={() => setOpenId(p.id)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpenId(p.id)}>
                    <td className="name-cell">
                      {p.details?.photos?.[0] ? <img className="thumb" src={p.details.photos[0]} alt="" loading="lazy" /> : <span className="thumb empty" aria-hidden>{p.name.charAt(0)}</span>}
                      <strong>{p.name}</strong>
                      {p.mockup_views > 0 && <span className="pill pop" title={p.mockup_last_view ? `Última vez ${ago(p.mockup_last_view)}` : ""}>Vio el boceto{p.mockup_views > 1 ? ` ×${p.mockup_views}` : ""}</span>}
                      {p.rating !== null && <span className="muted small"> · ★ {Number(p.rating).toLocaleString("es-UY")}{p.reviews !== null && ` (${p.reviews})`}</span>}
                    </td>
                    <td className="opt">{[p.category, p.zone].filter(Boolean).join(" · ")}</td>
                    <td className="opt"><WebPill status={p.web_status} /></td>
                    <td className="nowrap">{CHANNELS.find((c) => c.id === p.channel)?.label}</td>
                    <td className="nowrap">
                      {view === "hoy" && due
                        ? <span className={`status due-${due}`}>{DUE_LABEL[due]}</span>
                        : <span className={`status ps-${p.status}`}>{PROSPECT_STATUS.find((s) => s.id === p.status)?.label}</span>}
                      {p.status === "por_contactar" && view !== "fase1" && view !== "fase2" && (
                        <span className="muted small"> · {hasBoceto(p) ? "boceto listo" : "sin boceto"}</span>
                      )}
                      {p.next_followup && view !== "hoy" && !["cliente", "descartado"].includes(p.status) && (
                        <span className="muted small"> · {shortDate(p.next_followup)}</span>
                      )}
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

function Detail({ p, templates, onSave, onUpdated, onClose, onDelete }: {
  p: Prospect;
  templates: MessageTemplate[];
  onSave: (changes: Record<string, unknown>) => Promise<void>;
  onUpdated: (p: Prospect) => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  const { team } = useMe();
  const due = dueToday(p);

  return (
    <aside className="card detail">
      <div className="card-head">
        <h2>{p.name}</h2>
        <button className="link" onClick={onClose}>Cerrar</button>
      </div>
      <p className="muted small">
        {p.rating !== null && <>★ {Number(p.rating).toLocaleString("es-UY")}{p.reviews !== null && ` · ${p.reviews} reseñas`} · </>}
        Puntaje {score(p)}
        {p.contacted_at && <> · contactado {ago(p.contacted_at)}</>}
        {p.followed_up_at && <> · seguimiento {ago(p.followed_up_at)}</>}
      </p>
      <p className="muted small">Origen: {sourceText(p)}</p>
      <Photos photos={p.details?.photos ?? []} />
      <p className="links small">
        <a className="btn small-btn" href={p.maps_url || `https://www.google.com/maps/search/${encodeURIComponent([p.name, p.address || p.zone, "Uruguay"].filter(Boolean).join(", "))}`} target="_blank" rel="noreferrer">
          {p.maps_url ? "Abrir en Google Maps" : "Buscar en Google Maps"}
        </a>
        {p.website && <a href={/^https?:/.test(p.website) ? p.website : `https://${p.website}`} target="_blank" rel="noreferrer">Su web</a>}
        {p.instagram && <a href={instagramLink(p.instagram)} target="_blank" rel="noreferrer">@{p.instagram}</a>}
      </p>

      {due === "sin_respuesta" && (
        <div className="callout">
          No respondió al seguimiento. La regla es no volver a escribirle.
          <button className="btn" onClick={() => onSave({ status: "descartado", next_followup: null })}>Descartar</button>
        </div>
      )}

      <MockupBox p={p} onSave={onSave} />
      <GoogleBox p={p} onUpdated={onUpdated} />
      <BusinessInfo p={p} />

      <details className="why">
        <summary>Por qué tiene puntaje {score(p)}</summary>
        <ul>{scoreDetail(p).reasons.map((r) => <li key={r.text}><strong>{r.points > 0 ? `+${r.points}` : r.points}</strong> {r.text}</li>)}</ul>
      </details>

      {p.status !== "descartado" && p.status !== "cliente" && <Composer p={p} templates={templates} onSave={onSave} />}

      {p.status !== "descartado" && (
        <label>Descartar
          <select value="" onChange={(e) => e.target.value && onSave({
            status: "descartado", next_followup: null,
            notes: [`Descartado (${shortDate(todayYmd())}): ${e.target.value}.`, p.notes].filter(Boolean).join("\n"),
          })}>
            <option value="">Elegí el motivo…</option>
            {DISCARD_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
      )}

      <div className="fields">
        <label>Estado
          <select value={p.status} onChange={(e) => onSave({ status: e.target.value })}>
            {PROSPECT_STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
        <label>Canal
          <select value={p.channel} onChange={(e) => onSave({ channel: e.target.value })}>
            {CHANNELS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        <label>Responsable
          <select value={p.assignee ?? ""} onChange={(e) => onSave({ assignee: e.target.value || null })}>
            <option value="">Sin asignar</option>
            {team.map((m) => <option key={m.id} value={m.id}>{personName(m.id)}</option>)}
          </select>
        </label>
        <label>Próximo contacto
          <input type="date" value={p.next_followup?.slice(0, 10) ?? ""} onChange={(e) => onSave({ next_followup: e.target.value || null })} />
        </label>
        <label>Web
          <select value={p.web_status} onChange={(e) => onSave({ web_status: e.target.value })}>
            {WEB_STATUS.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
          </select>
        </label>
        <label>Idioma
          <select value={p.lang} onChange={(e) => onSave({ lang: e.target.value })}>
            <option value="es">Español</option>
            <option value="en">Inglés</option>
          </select>
        </label>
      </div>

      <div className="fields">
        <Field label="Teléfono" value={p.phone} onSave={(v) => onSave({ phone: v })} hint={p.phone && !waNumber(p.phone) ? "Fijo o sin WhatsApp" : undefined} />
        <Field label="Instagram" value={p.instagram} onSave={(v) => onSave({ instagram: v })} />
        <Field label="Email" value={p.email} onSave={(v) => onSave({ email: v })} />
        <Field label="Rubro" value={p.category} onSave={(v) => onSave({ category: v })} />
        <Field label="Zona" value={p.zone} onSave={(v) => onSave({ zone: v })} />
        <Field label="Dirección" value={p.address} onSave={(v) => onSave({ address: v })} />
      </div>
      <Field label="Ángulo (qué le falta, va en {angulo})" value={p.angle} onSave={(v) => onSave({ angle: v })} multiline />
      {!p.angle.trim() && (
        <p className="suggest small">
          <span className="muted">Si lo dejás vacío se usa:</span> {suggestAngle(p)}{" "}
          <button className="link" onClick={() => void onSave({ angle: suggestAngle(p) })}>Usarlo y editarlo</button>
        </p>
      )}
      <ListField label="Servicios para el boceto (uno por línea)" values={p.details?.services ?? []} onSave={(v) => onSave({ details: { ...p.details, services: v } })} />
      <ListField label="Fotos (links que empiecen con https, una por línea)" values={p.details?.photos ?? []} onSave={(v) => onSave({ details: { ...p.details, photos: v } })} />
      <Field label="Primer mensaje propio (si está vacío se usa la plantilla)" value={p.message} onSave={(v) => onSave({ message: v })} multiline rows={4} />
      <Field label="Notas" value={p.notes} onSave={(v) => onSave({ notes: v })} multiline rows={3} />

      <button className="btn danger-text" onClick={onDelete}>Borrar prospecto</button>
    </aside>
  );
}

/** Arma el mensaje que toca y lo abre en WhatsApp, Instagram o el mail. El envío lo hace la persona. */
function Composer({ p, templates, onSave }: { p: Prospect; templates: MessageTemplate[]; onSave: (c: Record<string, unknown>) => Promise<void> }) {
  const { me } = useMe();
  const [kind, setKind] = useState<TemplateKind>(nextKind(p));
  const [text, setText] = useState("");
  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState(false);

  // Rearma el texto al cambiar de tipo o cuando cambian los datos del negocio.
  const built = buildMessage(p, kind, templates, personName(me.id));
  useEffect(() => setText(built), [built]);
  useEffect(() => setKind(nextKind(p)), [p.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const wa = waNumber(p.phone);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function markSent() {
    if (kind === "primero") await onSave({ action: "contactado" });
    else if (kind === "seguimiento") await onSave({ action: "seguimiento" });
    else {
      const d = new Date(Date.now() + 3 * 86_400_000);
      const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      await onSave({ status: "interesado", next_followup: ymd });
    }
    setOpened(false);
  }

  return (
    <section className="composer">
      <div className="composer-head">
        <h3>Mensaje</h3>
        <select value={kind} onChange={(e) => setKind(e.target.value as TemplateKind)} aria-label="Qué mensaje">
          {(Object.keys(KIND_LABEL) as TemplateKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
        </select>
      </div>
      {kind === "primero" && !hasBoceto(p) && <p className="alert small">Todavía no tiene su boceto (fase 1). Hacelo antes de escribirle: el link de <code>{"{boceto}"}</code> mostraría la ficha automática.</p>}
      {kind === "seguimiento" && p.followed_up_at && <p className="alert small">Ya le mandaste el seguimiento {ago(p.followed_up_at)}. La regla es uno solo.</p>}
      {!goodTimeToWrite() && <p className="alert small">Es fuera del horario comercial. Mejor mandarlo de lunes a viernes entre 9 y 19.</p>}
      {text.length > 550 && <p className="alert small">El mensaje es largo ({text.length} caracteres). En WhatsApp rinden más 3 o 4 líneas.</p>}
      <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} />

      {!opened ? (
        <div className="row-gap">
          {wa && (
            <a className="btn primary" href={waLink(wa, text)} target="_blank" rel="noreferrer" onClick={() => setOpened(true)}>Abrir en WhatsApp</a>
          )}
          {p.instagram && (
            <button className={`btn ${!wa ? "primary" : ""}`} onClick={async () => { await copy(); window.open(instagramLink(p.instagram), "_blank", "noopener"); setOpened(true); }}>
              Copiar y abrir Instagram
            </button>
          )}
          {p.email && (
            <a className="btn" href={`mailto:${p.email}?body=${encodeURIComponent(text)}`} onClick={() => setOpened(true)}>Abrir en el mail</a>
          )}
          <button className="btn" onClick={() => void copy()}>{copied ? "Copiado" : "Copiar"}</button>
          {(!wa && !p.instagram && !p.email) || p.channel === "en_persona" ? (
            <button className="btn" onClick={() => setOpened(true)}>Ya lo hice en persona</button>
          ) : null}
        </div>
      ) : (
        <div className="callout">
          ¿Lo enviaste?
          <div className="row-gap">
            <button className="btn primary" onClick={() => void markSent()}>Sí, marcar como enviado</button>
            <button className="btn" onClick={() => setOpened(false)}>Todavía no</button>
          </div>
        </div>
      )}
      <p className="muted small">
        {kind === "primero" && "Al marcarlo pasa a «Contactado» y el seguimiento queda para dentro de 3 días."}
        {kind === "seguimiento" && "Es el único seguimiento. Si en 4 días no responde, aparece para descartar."}
        {kind === "cotizador" && "Al marcarlo pasa a «Interesado», con recordatorio en 3 días."}
      </p>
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
  const empty = { name: "", category: "", zone: "", phone: "", instagram: "", channel: "whatsapp" as Channel, web_status: "sin_web" as WebStatus, angle: "", maps_url: "" };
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

/**
 * Boceto del negocio. Fase 1: todavía no tiene; se hace a mano en la compu con /boceto y acá se pega el link.
 * Fase 2: el link /m/<código> lleva a su boceto propio y cuenta cuántas veces lo abrió.
 */
function MockupBox({ p, onSave }: { p: Prospect; onSave: (c: Record<string, unknown>) => Promise<void> }) {
  const [copied, setCopied] = useState<"" | "link" | "cmd">("");
  const url = mockupUrl(p);
  const ready = hasBoceto(p);
  const copy = async (text: string, what: "link" | "cmd") => {
    await navigator.clipboard.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(""), 2000);
  };
  return (
    <section className={`mockup-box ${ready ? "" : "pending"}`}>
      <div>
        <strong>{ready ? `Fase 2 · Boceto listo` : "Fase 1 · Todavía sin boceto"}</strong>
        {ready ? (
          <p className="muted small">
            {p.mockup_views > 0 && p.mockup_last_view
              ? `Lo abrió ${p.mockup_views === 1 ? "una vez" : `${p.mockup_views} veces`}, la última ${ago(p.mockup_last_view)}.`
              : "Todavía no lo abrió nadie del negocio."}{" "}
            {p.boceto_at && <>Hecho {ago(p.boceto_at)}. </>}
            En el mensaje va <code>{"{boceto}"}</code>, que lleva a su página y cuenta las visitas.
          </p>
        ) : (
          <p className="muted small">
            Hacelo en tu compu: en Claude Code (carpeta <code>clips</code>) escribí <code>{bocetoCommand(p)}</code>.
            Baja sus datos y fotos, te arma un prompt propio para que lo edites, hace la página y la publica. Al terminar, el link aparece acá solo.
          </p>
        )}
      </div>
      <div className="row-gap">
        {ready ? (
          <>
            <a className="btn" href={`${url}?preview=1`} target="_blank" rel="noreferrer">Ver boceto</a>
            <button className="btn" onClick={() => void copy(url, "link")}>{copied === "link" ? "Copiado" : "Copiar link"}</button>
          </>
        ) : (
          <>
            <button className="btn primary" onClick={() => void copy(bocetoCommand(p), "cmd")}>{copied === "cmd" ? "Copiado" : "Copiar comando"}</button>
            <a className="btn" href={`${url}?preview=1`} target="_blank" rel="noreferrer" title="Página armada sola con sus datos. No se manda: sirve de referencia.">Ver ficha automática</a>
          </>
        )}
      </div>
      <Field label="Link del boceto propio (https://…)" value={p.boceto_url ?? ""} onSave={(v) => onSave({ boceto_url: v.trim() })} />
    </section>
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
  if (!d.description && !d.hours?.length && !reviews.length && !d.type) return null;
  return (
    <details className="business" open>
      <summary>Sobre el negocio</summary>
      {(d.type || d.description) && <p className="small">{[d.type, d.description].filter(Boolean).join(" · ")}</p>}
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
