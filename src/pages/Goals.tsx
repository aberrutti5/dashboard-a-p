import { Link, useParams } from "react-router-dom";
import { Loading } from "../components/Loading";
import { useState } from "react";
import { useMe } from "../App";
import { useApi, useResource } from "../api";
import { GoalItem, todayYmd } from "../components/GoalItem";
import { BOTH, GOAL_METRICS, GOAL_STATUS, personName, type Goal, type Project, type GoalMetric, type GoalStatus } from "../types";

type Goals = ReturnType<typeof useResource<Goal[]>>;
/** Panel abierto: "new" para crear uno, o el objetivo que se está editando. */
export type GoalPanelState = "new" | Goal | null;

/** Crear, editar, borrar y sumar/restar avance. Lo usan Inicio y la página Objetivos. */
function useGoalActions(goals: Goals) {
  const api = useApi();
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<GoalPanelState>(null);
  const replace = (g: Goal) => goals.setData((list) => list?.map((x) => (x.id === g.id ? g : x)) ?? null);
  const fail = (e: unknown) => setError((e as Error).message);

  return {
    error,
    panel,
    setPanel,
    async step(g: Goal, n: 1 | -1) {
      const before = goals.data;
      replace({ ...g, progress: Math.max(0, g.progress + n), current: Math.max(0, g.current + n) });
      try {
        replace(await api<Goal>("goals", { method: "PATCH", body: { id: g.id, add: n } }));
        setError(null);
      } catch (e) {
        goals.setData(before);
        fail(e);
      }
    },
    async submit(changes: Partial<Goal>) {
      try {
        if (panel === "new") {
          const created = await api<Goal>("goals", { method: "POST", body: changes });
          goals.setData((list) => [created, ...(list ?? [])]);
        } else if (panel) {
          replace(await api<Goal>("goals", { method: "PATCH", body: { id: panel.id, ...changes } }));
        }
        setPanel(null);
        setError(null);
      } catch (e) {
        fail(e);
      }
    },
    async remove(id: number) {
      const title = goals.data?.find((g) => g.id === id)?.title;
      if (!confirm(`¿Eliminar «${title ?? "este objetivo"}»? No se puede deshacer.`)) return;
      try {
        await api(`goals?id=${id}`, { method: "DELETE" });
        setError(null);
        goals.setData((list) => list?.filter((g) => g.id !== id) ?? null);
        setPanel(null);
      } catch (e) {
        fail(e);
      }
    },
  };
}

export default function Goals() {
  const { slug } = useParams();
  const projects = useResource<Project[]>("projects");
  const scope = projects.data?.find((p) => p.slug === slug);
  if (!projects.data || (slug && !scope)) {
    return <div className="page">{projects.loading ? <Loading /> : projects.error || "Proyecto no encontrado"}</div>;
  }
  return <GoalList key={slug} projects={projects.data} scope={scope} />;
}

export function GoalList({ projects, scope, compact }: { projects: Project[]; scope?: Project; compact?: boolean }) {
  const goals = useResource<Goal[]>("goals");
  const a = useGoalActions(goals);
  const [showClosed, setShowClosed] = useState(false);
  const [filter, setFilter] = useState("all");
  const selected = scope ? String(scope.id) : filter;
  const visible = (goals.data ?? []).filter((g) => selected === "all" || String(g.project_id) === selected);
  const active = visible.filter((g) => g.status === "activo");
  const closed = visible.filter((g) => g.status !== "activo");
  const label = (g: Goal) => scope ? undefined : g.project_id === null ? "Sin proyecto" : projects.find((p) => p.id === g.project_id)?.name;
  const initial = projects.find((p) => String(p.id) === selected)?.id ?? null;

  return (
    <section className={compact ? "card" : "page"}>
      <header className={compact ? "card-head" : "page-head row"}>
        {compact ? <h2>Objetivos</h2> : <h1>Objetivos</h1>}
        <div className="row-gap">
          {compact && <Link to="/objetivos">Ver todos</Link>}
          <button className={compact ? "btn small-btn" : "btn primary"} onClick={() => a.setPanel("new")}
            aria-label="Nuevo objetivo">{compact ? "+" : "+ Objetivo"}</button>
        </div>
      </header>
      {!scope && <select aria-label="Filtrar objetivos por proyecto" value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="all">Todos los proyectos</option>
        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        <option value="null">Sin proyecto</option>
      </select>}

      {(a.error || goals.error) && <p className="alert">{a.error || goals.error}</p>}
      {goals.loading && !goals.data && <Loading />}
      {goals.data && !active.length && <p className="muted">No hay objetivos en curso.</p>}

      <div className="goals">
        {active.map((g) => <GoalItem key={g.id} goal={g} projectLabel={label(g)} onDelete={() => a.remove(g.id)} onAdd={(n) => a.step(g, n)} onOpen={() => a.setPanel(g)} />)}
      </div>

      {closed.length > 0 && (
        <>
          <button className="link goals-closed" onClick={() => setShowClosed((v) => !v)}>
            {showClosed ? "Ocultar" : "Ver"} los cerrados ({closed.length})
          </button>
          {showClosed && (
            <div className="goals">
              {closed.map((g) => <GoalItem key={g.id} goal={g} projectLabel={label(g)} onDelete={() => a.remove(g.id)} onOpen={() => a.setPanel(g)} />)}
            </div>
          )}
        </>
      )}

      <GoalPanel projects={projects} initial={initial} locked={!!scope} state={a.panel} onClose={() => a.setPanel(null)} onSubmit={a.submit} onDelete={a.remove} />
    </section>
  );
}

type GoalProjects = { projects: Project[]; initial: number | null; locked: boolean };

/** Panel lateral para crear (state "new") o editar un objetivo. */
function GoalPanel({ state, onClose, onSubmit, onDelete, ...options }: GoalProjects & {
  state: GoalPanelState; onClose: () => void; onSubmit: (c: Partial<Goal>) => Promise<void>; onDelete: (id: number) => void;
}) {
  if (!state) return null;
  // key: al cambiar de objetivo (o pasar a uno nuevo), el formulario arranca de cero.
  return <GoalForm {...options} key={state === "new" ? "new" : state.id} goal={state === "new" ? null : state} onClose={onClose} onSubmit={onSubmit} onDelete={onDelete} />;
}

function GoalForm({ goal, onClose, onSubmit, onDelete, projects, initial, locked }: GoalProjects & {
  goal: Goal | null; onClose: () => void; onSubmit: (c: Partial<Goal>) => Promise<void>; onDelete: (id: number) => void;
}) {
  const { team } = useMe();
  const [d, setD] = useState({
    project: String((goal ? goal.project_id : initial) ?? ""),
    title: goal?.title ?? "", notes: goal?.notes ?? "", target: goal?.target ? String(goal.target) : "",
    progress: String(goal?.progress ?? 0), metric: goal?.metric ?? ("" as GoalMetric),
    start_date: goal?.start_date.slice(0, 10) ?? todayYmd(), due_date: goal?.due_date?.slice(0, 10) ?? "",
    assignee: goal ? goal.assignee ?? "" : BOTH, status: goal?.status ?? ("activo" as GoalStatus),
  });
  const hasProspects = !d.project || projects.some((p) => String(p.id) === d.project && p.slug === "paginas-web");
  const invalidMetric = !hasProspects && d.metric === "contactados";
  const set = (k: keyof typeof d) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }));

  return (
    <div className="overlay" onClick={onClose}>
      <form
        className="panel"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (invalidMetric) return;
          void onSubmit({
            project_id: d.project ? Number(d.project) : null,
            title: d.title.trim(), target: d.target ? Number(d.target) : null, metric: d.metric as GoalMetric,
            start_date: d.start_date, due_date: d.due_date || null, assignee: d.assignee || null,
            ...(goal ? { notes: d.notes, status: d.status as GoalStatus } : {}),
            ...(goal && d.metric === "" ? { progress: Number(d.progress) || 0 } : {}),
          });
        }}
      >
        <div className="card-head">
          <h2>{goal ? "Editar objetivo" : "Nuevo objetivo"}</h2>
          <button type="button" className="link" onClick={onClose}>Cerrar</button>
        </div>
        <label>Objetivo
          <input value={d.title} onChange={set("title")} required maxLength={200} autoFocus={!goal} placeholder="Ej.: Contactar 10 negocios esta semana" />
        </label>
        <label>Proyecto
          <select aria-label="Proyecto" disabled={locked} value={d.project} onChange={set("project")}>
            <option value="">Sin proyecto</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <div className="fields">
          <label>Meta (número)<input type="number" min={1} value={d.target} onChange={set("target")} placeholder="Ej.: 10" /></label>
          <label>Cómo se mide
            <select value={d.metric} onChange={set("metric")}>
              {GOAL_METRICS.map((m) => <option key={m.id} value={m.id} disabled={!hasProspects && m.id === "contactados"}>{m.label}</option>)}
            </select>
          </label>
          {goal && d.metric === "" && <label>Avance<input type="number" min={0} value={d.progress} onChange={set("progress")} /></label>}
          <label>Desde<input type="date" value={d.start_date} onChange={set("start_date")} required /></label>
          <label>Hasta<input type="date" value={d.due_date} onChange={set("due_date")} /></label>
          <label>De quién
            <select value={d.assignee} onChange={set("assignee")}>
              <option value={BOTH}>Ambos</option>
              {team.map((m) => <option key={m.id} value={m.id}>{personName(m.id)}</option>)}
              <option value="">Sin asignar</option>
            </select>
          </label>
          {goal && (
            <label>Estado
              <select value={d.status} onChange={set("status")}>
                {GOAL_STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
          )}
        </div>
        {goal && <label>Notas<textarea rows={3} value={d.notes} onChange={set("notes")} maxLength={4000} /></label>}
        {invalidMetric && <p className="alert">Este proyecto no tiene Prospectos. Elegí la medición manual o cambiá el proyecto.</p>}
        {hasProspects && d.metric === "contactados" && (
          <p className="muted small">Cuenta solo los negocios que se marcan como contactados en Prospectos («¿Lo enviaste?») entre «Desde» y «Hasta».</p>
        )}
        {goal && <p className="muted small">Creado por {personName(goal.created_by)}.</p>}
        <div className="panel-actions">
          {goal ? <button type="button" className="btn danger-text" onClick={() => onDelete(goal.id)}>Borrar</button> : <span />}
          <button className="btn primary" disabled={!d.title.trim() || invalidMetric}>{goal ? "Guardar" : "Agregar"}</button>
        </div>
      </form>
    </div>
  );
}
