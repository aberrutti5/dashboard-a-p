import { personName, type Goal } from "../types";

/** Fecha de hoy en la compu, "2026-12-15". */
export function todayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const parse = (ymd: string) => {
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** «viernes 18», «vence mañana», «quedan 3 días», «venció»… */
export function dueText(due: string | null): { text: string; tone: "" | "warn" | "danger" } {
  if (!due) return { text: "Sin fecha límite", tone: "" };
  const day = parse(due).toLocaleDateString("es-UY", { weekday: "long", day: "numeric" });
  const days = Math.round((parse(due).getTime() - parse(todayYmd()).getTime()) / 86400000);
  if (days < 0) return { text: `Venció el ${day}`, tone: "danger" };
  if (days === 0) return { text: `Vence hoy, ${day}`, tone: "warn" };
  if (days === 1) return { text: `Vence mañana, ${day}`, tone: "warn" };
  return { text: `Hasta el ${day} · quedan ${days} días`, tone: "" };
}

/**
 * Un objetivo con su barra de avance. Si se carga a mano y tiene número, trae − y + para sumar.
 * Se usa en Inicio y en la página Objetivos.
 */
export function GoalItem({ goal, projectLabel, onAdd, onOpen, onDelete }: { goal: Goal; projectLabel?: string; onDelete: () => void; onAdd?: (n: 1 | -1) => void; onOpen?: () => void }) {
  const { current, target } = goal;
  const pct = target ? Math.min(100, Math.round((current / target) * 100)) : goal.status === "cumplido" ? 100 : 0;
  const reached = target !== null && current >= target;
  const closed = goal.status !== "activo";
  const due = dueText(goal.due_date);
  const Title = onOpen ? "button" : "span";

  return (
    <article className={`goal ${closed ? "closed" : ""} ${reached ? "reached" : ""}`}>
      <div className="goal-top">
        <Title className="goal-title" {...(onOpen ? { onClick: onOpen, type: "button" as const } : {})}>{goal.title}</Title>
        {goal.assignee && <span className={`avatar ${goal.assignee}`}>{personName(goal.assignee)}</span>}
        <button type="button" className="goal-trash" aria-label={`Eliminar objetivo: ${goal.title}`} title="Eliminar objetivo" onClick={onDelete}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
          </svg>
        </button>
      </div>
      {target !== null && (
        <div className="goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={current} aria-label={`${current} de ${target}`}>
          <i style={{ width: `${pct}%` }} />
        </div>
      )}
      <div className="goal-meta">
        {projectLabel && <span className="pill">{projectLabel}</span>}
        {target !== null && <strong className="goal-count">{current} de {target}</strong>}
        {goal.metric === "contactados" && <span className="pill" title="Cuenta los negocios marcados como contactados en Prospectos entre las dos fechas">Se cuenta solo</span>}
        {closed ? (
          <span className={`pill ${goal.status === "cumplido" ? "ok" : "danger"}`}>{goal.status === "cumplido" ? "Cumplido" : "No llegamos"}</span>
        ) : (
          <>
            {reached && <span className="pill ok">¡Llegamos!</span>}
            <span className={`small ${due.tone === "danger" ? "danger-text" : due.tone === "warn" ? "warn-text" : "muted"}`}>{due.text}</span>
          </>
        )}
        {onAdd && !closed && goal.metric === "" && target !== null && (
          <span className="goal-steps">
            <button type="button" className="btn small" onClick={() => onAdd(-1)} disabled={current <= 0} aria-label="Restar uno">−</button>
            <button type="button" className="btn small" onClick={() => onAdd(1)} aria-label="Sumar uno">+</button>
          </span>
        )}
      </div>
    </article>
  );
}
