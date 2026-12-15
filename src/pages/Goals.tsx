import { useState, type FormEvent } from "react";
import { useMe } from "../App";
import { useApi, useResource } from "../api";
import { GoalItem, todayYmd } from "../components/GoalItem";
import { BOTH, GOAL_METRICS, GOAL_STATUS, personName, type Goal, type GoalMetric, type GoalStatus } from "../types";

/** Cambiar el avance de un objetivo (− y +), con el cambio visible al instante. Lo usan Inicio y esta página. */
export function useGoalSteps(goals: ReturnType<typeof useResource<Goal[]>>, onError: (m: string | null) => void) {
  const api = useApi();
  return async (g: Goal, n: 1 | -1) => {
    const before = goals.data;
    const bump = (x: Goal) => ({ ...x, progress: Math.max(0, x.progress + n), current: Math.max(0, x.current + n) });
    goals.setData((list) => list?.map((x) => (x.id === g.id ? bump(x) : x)) ?? null);
    try {
      const updated = await api<Goal>("goals", { method: "PATCH", body: { id: g.id, add: n } });
      goals.setData((list) => list?.map((x) => (x.id === g.id ? updated : x)) ?? null);
      onError(null);
    } catch (e) {
      goals.setData(before);
      onError((e as Error).message);
    }
  };
}

export default function Goals() {
  const { team } = useMe();
  const api = useApi();
  const goals = useResource<Goal[]>("goals");
  const [editing, setEditing] = useState<Goal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showClosed, setShowClosed] = useState(false);
  const step = useGoalSteps(goals, setError);

  const active = (goals.data ?? []).filter((g) => g.status === "activo");
  const closed = (goals.data ?? []).filter((g) => g.status !== "activo");

  async function create(g: Partial<Goal>) {
    try {
      const created = await api<Goal>("goals", { method: "POST", body: g });
      goals.setData((list) => [created, ...(list ?? [])]);
      setError(null);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }

  async function save(id: number, changes: Partial<Goal>) {
    try {
      const updated = await api<Goal>("goals", { method: "PATCH", body: { id, ...changes } });
      goals.setData((list) => list?.map((g) => (g.id === id ? updated : g)) ?? null);
      setEditing(null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function remove(id: number) {
    if (!confirm("¿Borrar este objetivo? No se puede deshacer.")) return;
    try {
      await api(`goals?id=${id}`, { method: "DELETE" });
      goals.setData((list) => list?.filter((g) => g.id !== id) ?? null);
      setEditing(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>Objetivos</h1>
      </header>

      <NewGoal team={team.map((m) => m.id)} onAdd={create} />

      {(error || goals.error) && <p className="alert">{error || goals.error}</p>}
      {goals.loading && !goals.data && <p className="muted">Cargando…</p>}

      <section className="card">
        <h2>En curso <span className="count">{active.length}</span></h2>
        {goals.data && !active.length && <p className="muted">No hay objetivos en curso. Agregá uno arriba.</p>}
        <div className="goals">
          {active.map((g) => <GoalItem key={g.id} goal={g} onAdd={(n) => step(g, n)} onOpen={() => setEditing(g)} />)}
        </div>
      </section>

      {closed.length > 0 && (
        <section className="card">
          <button className="link" onClick={() => setShowClosed((v) => !v)}>
            {showClosed ? "Ocultar" : "Ver"} los cerrados ({closed.length})
          </button>
          {showClosed && (
            <div className="goals">
              {closed.map((g) => <GoalItem key={g.id} goal={g} onOpen={() => setEditing(g)} />)}
            </div>
          )}
        </section>
      )}

      {editing && (
        <GoalEditor
          goal={editing}
          team={team.map((m) => m.id)}
          onClose={() => setEditing(null)}
          onSave={(changes) => save(editing.id, changes)}
          onDelete={() => remove(editing.id)}
        />
      )}
    </div>
  );
}

function NewGoal({ team, onAdd }: { team: string[]; onAdd: (g: Partial<Goal>) => Promise<boolean> }) {
  const { me } = useMe();
  const empty = { title: "", target: "", metric: "" as GoalMetric, start_date: todayYmd(), due_date: "", assignee: BOTH as string };
  const [f, setF] = useState(empty);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.title.trim()) return;
    const ok = await onAdd({
      title: f.title.trim(),
      target: f.target ? Number(f.target) : null,
      metric: f.metric,
      start_date: f.start_date,
      due_date: f.due_date || null,
      assignee: f.assignee || null,
    });
    if (ok) setF({ ...empty, assignee: f.assignee });
  }

  return (
    <form className="card new-goal" onSubmit={submit}>
      <label className="wide">Objetivo
        <input value={f.title} onChange={set("title")} placeholder="Ej.: Contactar 10 negocios esta semana" maxLength={200} required />
      </label>
      <label>Meta (número)
        <input type="number" min={1} value={f.target} onChange={set("target")} placeholder="Ej.: 10" />
      </label>
      <label>Cómo se mide
        <select value={f.metric} onChange={set("metric")}>
          {GOAL_METRICS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </label>
      <label>Desde
        <input type="date" value={f.start_date} onChange={set("start_date")} required />
      </label>
      <label>Hasta
        <input type="date" value={f.due_date} onChange={set("due_date")} />
      </label>
      <label>De quién
        <select value={f.assignee} onChange={set("assignee")}>
          <option value={BOTH}>Ambos</option>
          {team.map((id) => <option key={id} value={id}>{personName(id)}{id === me.id ? " (vos)" : ""}</option>)}
          <option value="">Sin asignar</option>
        </select>
      </label>
      <button className="btn primary" disabled={!f.title.trim()}>Agregar objetivo</button>
    </form>
  );
}

function GoalEditor({ goal, team, onClose, onSave, onDelete }: {
  goal: Goal; team: string[]; onClose: () => void; onSave: (c: Partial<Goal>) => Promise<void>; onDelete: () => void;
}) {
  const [d, setD] = useState({
    title: goal.title, notes: goal.notes, target: goal.target === null ? "" : String(goal.target), progress: String(goal.progress),
    metric: goal.metric, start_date: goal.start_date.slice(0, 10), due_date: goal.due_date?.slice(0, 10) ?? "",
    assignee: goal.assignee ?? "", status: goal.status,
  });
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }));

  return (
    <div className="overlay" onClick={onClose}>
      <form
        className="panel"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          void onSave({
            title: d.title, notes: d.notes, target: d.target ? Number(d.target) : null, metric: d.metric as GoalMetric,
            ...(d.metric === "" ? { progress: Number(d.progress) || 0 } : {}),
            start_date: d.start_date, due_date: d.due_date || null, assignee: d.assignee || null, status: d.status as GoalStatus,
          });
        }}
      >
        <div className="card-head">
          <h2>Editar objetivo</h2>
          <button type="button" className="link" onClick={onClose}>Cerrar</button>
        </div>
        <label>Objetivo<input value={d.title} onChange={set("title")} required maxLength={200} /></label>
        <label>Notas<textarea rows={3} value={d.notes} onChange={set("notes")} maxLength={4000} /></label>
        <div className="fields">
          <label>Meta (número)<input type="number" min={1} value={d.target} onChange={set("target")} placeholder="Sin número" /></label>
          <label>Cómo se mide
            <select value={d.metric} onChange={set("metric")}>
              {GOAL_METRICS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </label>
          {d.metric === "" && <label>Avance<input type="number" min={0} value={d.progress} onChange={set("progress")} /></label>}
          <label>Desde<input type="date" value={d.start_date} onChange={set("start_date")} required /></label>
          <label>Hasta<input type="date" value={d.due_date} onChange={set("due_date")} /></label>
          <label>De quién
            <select value={d.assignee} onChange={set("assignee")}>
              <option value={BOTH}>Ambos</option>
              {team.map((id) => <option key={id} value={id}>{personName(id)}</option>)}
              <option value="">Sin asignar</option>
            </select>
          </label>
          <label>Estado
            <select value={d.status} onChange={set("status")}>
              {GOAL_STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
        </div>
        {d.metric === "contactados" && (
          <p className="muted small">Cuenta solo los negocios que se marcan como contactados en Prospectos («¿Lo enviaste?») entre «Desde» y «Hasta».</p>
        )}
        <p className="muted small">Creado por {personName(goal.created_by)}.</p>
        <div className="panel-actions">
          <button type="button" className="btn danger-text" onClick={onDelete}>Borrar</button>
          <button className="btn primary">Guardar</button>
        </div>
      </form>
    </div>
  );
}
