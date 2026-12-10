import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth";
import { DEMO } from "./config";
import { demoApi } from "./demo";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Devuelve una función para llamar a /api con el token de la sesión. */
export function useApi() {
  const { token, expire } = useAuth();
  return useCallback(
    async <T,>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> => {
      if (DEMO) return demoApi(path, init) as T;
      const r = await fetch(`/api/${path}`, {
        method: init.method ?? "GET",
        headers: { Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
        body: init.body ? JSON.stringify(init.body) : undefined,
      });
      const data = await r.json().catch(() => ({}));
      if (r.status === 401) expire();
      if (!r.ok) throw new ApiError(r.status, (data as { error?: string }).error ?? `Error ${r.status}`);
      return data as T;
    },
    [token, expire]
  );
}

/** Carga datos de la API y permite recargarlos o modificarlos localmente. */
export function useResource<T>(path: string) {
  const api = useApi();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api<T>(path));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [api, path]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, setData, error, loading, reload };
}
