import { useEffect, useId, useMemo, useRef, useState } from "react";
import { personName } from "../types";
import { effortName, kindOf, type AiChoice, type Caps, type ProviderId } from "../providers";
import { useJobs } from "./Jobs";

/** Modelos que declararon los equipos de un proveedor (solo opciones verificadas por el ejecutor). */
export function useCaps() {
  const { info } = useJobs();
  return (id: ProviderId): Caps | null => {
    const all = (info.devices ?? []).filter(d => d.provider === id && d.caps).map(d => d.caps!) ;
    if (!all.length) return null;
    const models = all.flatMap(c => c.models).filter((m, i, a) => a.findIndex(x => x.id === m.id) === i);
    return { models, defaults: Object.assign({}, ...all.map(c => c.defaults)) };
  };
}

/** Elección inicial: la preferencia de la persona, o lo que el equipo recomienda para esa acción. */
export function useDefaultChoice(action: string, forced?: ProviderId): AiChoice {
  const { info } = useJobs();
  const caps = useCaps();
  const provider = forced ?? info.prefs?.provider ?? "codex";
  const saved = info.prefs?.[provider]?.[kindOf(action)];
  const c = caps(provider);
  const fallback = c?.defaults[action];
  const model = saved?.model && c?.models.some(m => m.id === saved.model) ? saved.model : fallback?.model ?? "";
  const effort = saved?.model === model ? saved?.effort ?? "" : fallback?.model === model ? fallback.effort : "";
  return { provider, model, effort };
}

/** Estado de la elección: sigue al predeterminado hasta que la persona la cambia. */
export function useAiChoice(action: string, forced?: ProviderId): [AiChoice, (v: AiChoice) => void] {
  const fallback = useDefaultChoice(action, forced);
  const [value, setValue] = useState(fallback);
  const touched = useRef(false);
  const key = JSON.stringify(fallback);
  useEffect(() => { if (!touched.current) setValue(fallback); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, v => { touched.current = true; setValue(v); }];
}

/** Selector de IA, modelo y razonamiento. Se integra en los diálogos que piden trabajos. */
export function AiPicker({ action, value, onChange, disabled, only, me }: {
  action: string; value: AiChoice; onChange: (v: AiChoice) => void; disabled?: boolean; only?: ProviderId[]; me: string;
}) {
  const { info, savePrefs } = useJobs();
  const caps = useCaps();
  const providers = info.providers ?? [];
  const c = caps(value.provider);
  const model = c?.models.find(m => m.id === value.model);
  const current = providers.find(p => p.id === value.provider);
  const [remember, setRemember] = useState(false);
  const group = useId();
  const isDefault = useMemo(() => {
    const saved = info.prefs?.[value.provider]?.[kindOf(action)];
    return info.prefs?.provider === value.provider && (saved?.model ?? "") === value.model && (saved?.effort ?? "") === value.effort;
  }, [info.prefs, value, action]);
  useEffect(() => setRemember(false), [value.provider, value.model, value.effort]);

  function pick(provider: ProviderId) {
    const saved = info.prefs?.[provider]?.[kindOf(action)];
    const pc = caps(provider);
    const fb = pc?.defaults[action];
    const m = saved?.model && pc?.models.some(x => x.id === saved.model) ? saved.model : fb?.model ?? "";
    onChange({ provider, model: m, effort: saved?.model === m ? saved?.effort ?? "" : fb?.model === m ? fb.effort : "" });
  }
  async function makeDefault() {
    setRemember(true);
    const kind = kindOf(action);
    const prev = info.prefs?.[value.provider] ?? {};
    await savePrefs({
      ...info.prefs, provider: value.provider,
      [value.provider]: { ...prev, [kind]: value.model ? { model: value.model, effort: value.effort || null } : undefined },
    });
  }

  return (
    <div className="ai-picker">
      <fieldset className="engine-choice" aria-label="Inteligencia artificial" disabled={disabled}>
        {(providers.length ? providers : [{ id: "codex", name: "ChatGPT Codex" }, { id: "claude", name: "Claude Code" }] as never[])
          .map((p: { id: ProviderId; name: string; online?: boolean }) => (
            <label key={p.id} title={only && !only.includes(p.id) ? "No disponible para esta acción" : undefined}>
              <input type="radio" name={group} value={p.id} checked={value.provider === p.id}
                disabled={!!only && !only.includes(p.id)} onChange={() => pick(p.id)} />
              {p.name}
              <span className={"ai-dot " + (p.online ? "on" : "")} aria-label={p.online ? "Conectado" : "Desconectado"} />
            </label>
          ))}
      </fieldset>
      {c ? (
        <div className="ai-model">
          <label>Modelo
            <select value={value.model} disabled={disabled}
              onChange={e => { const m = c.models.find(x => x.id === e.target.value); onChange({ ...value, model: e.target.value, effort: m?.efforts.includes(value.effort) ? value.effort : c.defaults[action]?.model === e.target.value ? c.defaults[action].effort : "" }); }}>
              <option value="">Según el equipo</option>
              {c.models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </label>
          {model && model.efforts.length > 0 && <label>Razonamiento
            <select value={value.effort} disabled={disabled} onChange={e => onChange({ ...value, effort: e.target.value })}>
              <option value="">Según el equipo</option>
              {model.efforts.map(e => <option key={e} value={e}>{effortName(e)}</option>)}
            </select>
          </label>}
        </div>
      ) : (
        <small className="muted">Modelo y razonamiento según la configuración del equipo de {personName(current?.owner)}.</small>
      )}
      <small className="muted">
        {current && !current.online && "El equipo está desconectado. La cola se reanudará cuando vuelva a conectarse. "}
        {current && current.owner !== me && `Usa la suscripción de ${personName(current.owner)}. El pedido entra en cola automáticamente. `}
        {!isDefault && !remember && <button type="button" className="link" disabled={disabled} onClick={() => void makeDefault()}>Usar siempre esta opción</button>}
        {remember && "Guardado como predeterminado."}
      </small>
    </div>
  );
}
