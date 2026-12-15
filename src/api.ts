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

/**
 * Esperas entre reintentos de una lectura que falla por algo pasajero: la base o Drive que no responden,
 * un «Error interno», la red. Suman unos 30 segundos; recién ahí se muestra el error.
 */
export const RETRY_WAITS = [1000, 2000, 3000, 5000, 8000, 11000];

/** Fallas que suelen arreglarse solas al volver a pedir (lo mismo que recargar la página). */
const passing = (status: number) => status === 0 || status === 408 || status === 429 || status >= 500;

// Cuántas lecturas están reintentando ahora: con alguna, se muestra «Reconectando…» (RetryBadge).
let retrying = 0;
const retryListeners = new Set<(n: number) => void>();
const bumpRetrying = (d: number) => {
  retrying += d;
  retryListeners.forEach((fn) => fn(retrying));
};

/** true mientras alguna lectura está reintentando. */
export function useRetrying() {
  const [n, setN] = useState(retrying);
  useEffect(() => {
    retryListeners.add(setN);
    return () => void retryListeners.delete(setN);
  }, []);
  return n > 0;
}

/**
 * Lee con reintentos: `attempt` hace un pedido y devuelve `{ status, data }` (status 0 = sin conexión o
 * respuesta rara). Si falla por algo pasajero, espera y vuelve a probar; si no, o al agotar las esperas, falla.
 */
export async function withRetry<T>(attempt: () => Promise<{ status: number; data: T }>, retry = true): Promise<{ status: number; data: T }> {
  let counted = false;
  try {
    for (let i = 0; ; i++) {
      const r = await attempt();
      if (!retry || !passing(r.status) || i >= RETRY_WAITS.length) return r;
      if (!counted) {
        counted = true;
        bumpRetrying(1);
      }
      await sleep(RETRY_WAITS[i]);
    }
  } finally {
    if (counted) bumpRetrying(-1);
  }
}

// Modo demo: con ?demo&fallas=3 las primeras 3 lecturas responden «Error interno», para probar los reintentos.
let demoFailures = DEMO ? Number(new URLSearchParams(location.search).get("fallas") ?? 0) : 0;

/** Devuelve una función para llamar a /api con el token de la sesión. */
export function useApi() {
  const { token, expire } = useAuth();
  return useCallback(
    async <T,>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> => {
      const method = init.method ?? "GET";
      // Las lecturas se reintentan solas. Las escrituras no: si el servidor llegó a guardar, se haría dos veces.
      const r = await withRetry<unknown>(async () => {
        if (DEMO) {
          await sleep(150);
          if (method === "GET" && demoFailures > 0) {
            demoFailures--;
            return { status: 500, data: { error: "Error interno" } };
          }
          try {
            return { status: 200, data: demoApi(path, init) };
          } catch (e) {
            return { status: 400, data: { error: (e as Error).message } };
          }
        }
        let res: Response;
        try {
          res = await fetch(`/api/${path}`, {
            method,
            headers: { Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
            body: init.body ? JSON.stringify(init.body) : undefined,
          });
        } catch {
          return { status: 0, data: { error: "Sin conexión con el servidor." } };
        }
        const data = await res.json().catch(() => undefined);
        // Una respuesta «bien» que no es JSON (página de error, portal de un wifi) es un problema de conexión.
        if (res.ok && data === undefined) return { status: 0, data: { error: "El servidor respondió algo inesperado." } };
        return { status: res.status, data };
      }, method === "GET");

      if (r.status === 401) expire();
      if (r.status >= 200 && r.status < 300) return r.data as T;
      const message = (r.data as { error?: string } | undefined)?.error ?? `Error ${r.status}`;
      // Una lectura que siguió fallando después de los reintentos: se aclara que se va a volver a probar.
      throw new ApiError(r.status, method === "GET" && passing(r.status) ? `${message.replace(/[.!?]?$/, ".")} No respondió en 30 segundos; se vuelve a intentar solo.` : message);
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
