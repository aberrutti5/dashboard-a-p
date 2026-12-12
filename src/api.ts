import { useCallback, useEffect, useRef, useState, type SetStateAction } from "react";
import { useAuth } from "./auth";
import { DEMO } from "./config";
import { demoApi } from "./demo";
import { REFRESH, useRefresh } from "./refresh";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Devuelve una función para llamar a /api con el token de la sesión. */
export function useApi() {
  const { token, expire } = useAuth();
  return useCallback(
    async <T,>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> => {
      if (DEMO) return demoApi(path, init) as T;
      const method = init.method ?? "GET";
      // Las lecturas se reintentan si falla la red o el servidor está despertando (pasa al volver de la suspensión).
      const waits = method === "GET" ? [1000, 3000] : [];
      for (let attempt = 0; ; attempt++) {
        let r: Response;
        try {
          r = await fetch(`/api/${path}`, {
            method,
            headers: { Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
            body: init.body ? JSON.stringify(init.body) : undefined,
          });
        } catch {
          if (attempt < waits.length) {
            await sleep(waits[attempt]);
            continue;
          }
          throw new ApiError(0, "Sin conexión con el servidor. Se reintenta solo.");
        }
        if (r.status >= 502 && r.status <= 504 && attempt < waits.length) {
          await sleep(waits[attempt]);
          continue;
        }
        const data = await r.json().catch(() => undefined);
        // Una respuesta «bien» que no es JSON (página de error, portal de un wifi) es un problema de conexión.
        if (r.ok && data === undefined) {
          if (attempt < waits.length) {
            await sleep(waits[attempt]);
            continue;
          }
          throw new ApiError(0, "El servidor respondió algo inesperado. Se reintenta solo.");
        }
        if (r.status === 401) expire();
        if (!r.ok) throw new ApiError(r.status, (data as { error?: string } | undefined)?.error ?? `Error ${r.status}`);
        return data as T;
      }
    },
    [token, expire]
  );
}

/**
 * Carga datos de la API y permite recargarlos o modificarlos localmente.
 * Se actualiza sola (ver refresh.ts). Si una actualización falla, se conservan los datos que ya había.
 */
export function useResource<T>(path: string, everyMs = REFRESH.api) {
  const api = useApi();
  const [data, setDataState] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const hasData = useRef(false);
  // Sube con cada cambio local: una respuesta pedida antes de un cambio no lo pisa.
  const version = useRef(0);

  const setData = useCallback((v: SetStateAction<T | null>) => {
    version.current++;
    setDataState(v);
  }, []);

  const reload = useCallback(
    async (background = false) => {
      if (!background) setLoading(true);
      const started = version.current;
      try {
        const fresh = await api<T>(path);
        if (version.current !== started) return;
        setDataState(fresh);
        hasData.current = true;
        setError(null);
      } catch (e) {
        // En segundo plano, un fallo no tapa lo que ya se ve.
        if (!background || !hasData.current) setError((e as Error).message);
      } finally {
        if (!background) setLoading(false);
      }
    },
    [api, path]
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  // Sin datos todavía (falló la primera carga), se reintenta más seguido.
  useRefresh(() => void reload(true), hasData.current ? everyMs : 10_000);

  return { data, setData, error, loading, reload: () => reload() };
}
