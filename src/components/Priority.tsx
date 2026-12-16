import { PRIORITY, type Task } from "../types";

/** Orden compartido de las tareas: el que se guardó al arrastrar (menor = más arriba); las nuevas, primero. */
export const byOrder = (a: Task, b: Task) => (a.position ?? Infinity) - (b.position ?? Infinity) || b.id - a.id;

/** Etiqueta de prioridad con barras: tres llenas = alta, dos = media, una = baja. */
export function Priority({ p }: { p: Task["priority"] }) {
  return (
    <span className={`prio p${p}`} title={`Prioridad ${PRIORITY[p].toLowerCase()}`}>
      <span className="prio-bars" aria-hidden><i /><i /><i /></span>
      {PRIORITY[p]}
    </span>
  );
}
