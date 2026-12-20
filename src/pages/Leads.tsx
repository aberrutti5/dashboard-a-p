import { FORM_URL } from "../config";
import { Loading } from "../components/Loading";
import { useState } from "react";
import { useMe } from "../App";
import { useApi, useResource } from "../api";
import { dateTime, usd } from "../format";
import { LEAD_STATUS, personName, type Lead, type LeadStatus } from "../types";

export default function Leads() {
  const { team } = useMe();
  const api = useApi();
  const leads = useResource<Lead[]>("leads");
  const [status, setStatus] = useState<LeadStatus | "all">("all");
  const [openId, setOpenId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = (leads.data ?? []).filter((l) => status === "all" || l.status === status);
  const open = leads.data?.find((l) => l.id === openId) ?? null;
  const count = (s: LeadStatus) => leads.data?.filter((l) => l.status === s).length ?? 0;

  async function save(id: number, changes: Partial<Lead>) {
    try {
      const updated = await api<Lead>("leads", { method: "PATCH", body: { id, ...changes } });
      leads.setData((all) => all?.map((l) => (l.id === id ? { ...l, ...updated } : l)) ?? null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="page wide">
      <header className="page-head row">
        <div>
          <h1>Respuestas del form</h1>
          <p className="muted">Cada presupuesto que alguien completa en el cotizador. Todavía no pide datos de contacto: solo el nombre del negocio.</p>
        </div>
        <button className="btn" onClick={() => void leads.reload()}>Actualizar</button>
      </header>

      {FORM_URL && <div className="row-gap">
        <a href={FORM_URL} target="_blank" rel="noreferrer">Abrir cotizador ↗</a>
        <button className="link" onClick={() => navigator.clipboard.writeText(FORM_URL)}>Copiar enlace del formulario</button>
      </div>}
      <div className="segmented wrap" role="group" aria-label="Estado">
        <button className={status === "all" ? "on" : ""} onClick={() => setStatus("all")}>Todas <span className="count">{leads.data?.length ?? 0}</span></button>
        {LEAD_STATUS.map((s) => (
          <button key={s.id} className={status === s.id ? "on" : ""} onClick={() => setStatus(s.id)}>
            {s.label} <span className="count">{count(s.id)}</span>
          </button>
        ))}
      </div>

      {(error || leads.error) && <p className="alert">{error || leads.error}</p>}
      {leads.loading && !leads.data && <Loading />}
      {leads.data && !leads.data.length && (
        <div className="card empty-state">
          <h2>Todavía no llegó ninguna respuesta</h2>
          <p className="muted">Llegan cuando el cotizador publicado tiene configurado el envío al dashboard (ver SETUP.md, paso 5).</p>
        </div>
      )}

      <div className={`split ${open ? "has-detail" : ""}`}>
        {list.length > 0 && (
          <div className="table-wrap"><table className="table">
            <thead>
              <tr><th>Fecha</th><th>Negocio</th><th className="opt">Rubro</th><th className="opt">Paquete</th><th>Total</th><th>Estado</th><th className="opt">Responsable</th></tr>
            </thead>
            <tbody>
              {list.map((l) => (
                <tr key={l.id} className={l.id === openId ? "selected" : ""} onClick={() => setOpenId(l.id)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpenId(l.id)}>
                  <td className="nowrap">{dateTime(l.created_at)}</td>
                  <td><strong>{l.business_name || "Sin nombre"}</strong>{l.visits > 1 && <span className="pill" title="Mismo navegador">{l.visits} visitas</span>}</td>
                  <td className="opt">{l.trade}</td>
                  <td className="opt">{l.package_name}</td>
                  <td className="nowrap">{usd(l.total_usd)}{l.needs_quote && <span className="pill warn" title="Tiene partes a cotizar">+ a cotizar</span>}</td>
                  <td><span className={`status s-${l.status}`}>{LEAD_STATUS.find((s) => s.id === l.status)?.label}</span></td>
                  <td className="opt">{personName(l.assignee)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}

        {open && (
          <aside className="card detail">
            <div className="card-head">
              <h2>{open.business_name || "Sin nombre"}</h2>
              <button className="link" onClick={() => setOpenId(null)}>Cerrar</button>
            </div>
            <p className="muted small">{dateTime(open.created_at)} · {open.lang === "en" ? "Inglés" : "Español"}{open.source_url && <> · <a href={open.source_url} target="_blank" rel="noreferrer">origen</a></>}</p>
            <p className="big-price">{usd(open.total_usd)} <span className="muted small">{open.needs_quote ? "subtotal, con partes a cotizar" : "pago único"}</span></p>

            <div className="fields">
              <label>Estado
                <select value={open.status} onChange={(e) => save(open.id, { status: e.target.value as LeadStatus })}>
                  {LEAD_STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </label>
              <label>Responsable
                <select value={open.assignee ?? ""} onChange={(e) => save(open.id, { assignee: e.target.value || null })}>
                  <option value="">Sin asignar</option>
                  {team.map((m) => <option key={m.id} value={m.id}>{personName(m.id)}</option>)}
                </select>
              </label>
            </div>

            <h3>Respuestas</h3>
            <dl className="answers">
              {Object.entries(open.answers ?? {}).map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{Array.isArray(v) ? v.join(", ") : String(v)}</dd></div>
              ))}
            </dl>
            {open.included.length > 0 && (<><h3>Incluye</h3><ul>{open.included.map((x) => <li key={x}>{x}</li>)}</ul></>)}
            {open.pending.length > 0 && (<><h3>A cotizar</h3><ul>{open.pending.map((x) => <li key={x}>{x}</li>)}</ul></>)}

            <Notes key={open.id} initial={open.notes} onSave={(notes) => save(open.id, { notes })} />
          </aside>
        )}
      </div>
    </div>
  );
}

function Notes({ initial, onSave }: { initial: string; onSave: (v: string) => Promise<void> }) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(true);
  return (
    <label>Notas
      <textarea rows={4} value={value} maxLength={4000} onChange={(e) => { setValue(e.target.value); setSaved(false); }} />
      <button className="btn" disabled={saved} onClick={async (e) => { e.preventDefault(); await onSave(value); setSaved(true); }}>
        {saved ? "Guardado" : "Guardar notas"}
      </button>
    </label>
  );
}
