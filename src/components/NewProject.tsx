import { useState, type FormEvent } from "react";
import { useApi } from "../api";
import { useContexts } from "../contexts";
import type { Project } from "../types";

/** Colores para que cada proyecto nuevo se distinga en las tarjetas. */
const COLORS = ["#0b7a85", "#6a3fb5", "#b5533f", "#2f7d32", "#a3367a", "#8a6d00", "#173f5f"];

/** Opción de los selectores de proyecto que abre esta ventana. */
export const NEW_PROJECT = "nuevo";

/** Ventana para crear un proyecto, con un contexto de Drive opcional. */
export function NewProjectDialog({ projects, onClose, onCreated }: {
  projects: Project[];
  onClose: () => void;
  onCreated: (p: Project) => void;
}) {
  const api = useApi();
  const contexts = useContexts();
  const [name, setName] = useState("");
  const [contextName, setContextName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Los contextos que ya tiene otro proyecto no se ofrecen.
  const linked = new Set(projects.map((p) => p.context_file_name).filter(Boolean));
  const available = (contexts.data ?? []).filter((c) => !linked.has(c.name));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const ctx = available.find((c) => c.name === contextName);
    setSaving(true);
    try {
      const created = await api<Project>("projects", {
        method: "POST",
        body: {
          name: name.trim(),
          color: COLORS[projects.length % COLORS.length],
          context_file_name: ctx?.name ?? null,
          drive_folder_id: ctx?.folder ?? null,
        },
      });
      onCreated({ ...created, open_tasks: 0, done_tasks: 0 });
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <form className="panel" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="card-head">
          <h2>Nuevo proyecto</h2>
          <button type="button" className="link" onClick={onClose}>Cerrar</button>
        </div>
        <label>Nombre
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoFocus placeholder="Ej.: App de turnos" />
        </label>
        <label>Contexto (opcional)
          <select value={contextName} onChange={(e) => setContextName(e.target.value)}>
            <option value="">Sin contexto</option>
            {available.map((c) => <option key={c.key} value={c.name}>{c.label} — {c.name}</option>)}
          </select>
        </label>
        <p className="muted small">
          {contexts.loading
            ? "Buscando contextos en Drive…"
            : "Se puede dejar sin contexto. Para tener uno, subí un CONTEXTO-….md a «ideas» y elegilo acá."}
        </p>
        {error && <p className="alert">{error}</p>}
        <div className="panel-actions">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!name.trim() || saving}>{saving ? "Creando…" : "Crear proyecto"}</button>
        </div>
      </form>
    </div>
  );
}
