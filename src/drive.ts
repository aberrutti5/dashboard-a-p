import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApi, withRetry } from "./api";
import { DEMO } from "./config";
import type { ProjectContext } from "./contexts";
import { useAuth } from "./auth";
import { demoDrive, demoImage } from "./demo";
import { REFRESH, useRefresh } from "./refresh";

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  webViewLink: string;
  iconLink?: string;
  lastModifyingUser?: { displayName?: string };
};

/** Lectura de Drive a través del servidor (cuenta de servicio con permiso de Lector en «ideas»). */
export function useDrive() {
  const api = useApi();
  const { token } = useAuth();

  /** Archivos de una carpeta, del más reciente al más viejo. */
  const list = useCallback(
    async (folderId: string, name?: string, limit = 50): Promise<DriveFile[]> => {
      if (DEMO) return (demoDrive({ name }) as { files: DriveFile[] }).files;
      const params = new URLSearchParams({ folder: folderId, limit: String(limit), ...(name ? { name } : {}) });
      return (await api<{ files: DriveFile[] }>(`drive?${params}`)).files;
    },
    [api]
  );

  const text = useCallback(
    async (fileId: string): Promise<string> => {
      if (DEMO) return demoDrive({ file: fileId }) as string;
      return (await api<{ text: string }>(`drive?file=${encodeURIComponent(fileId)}`)).text;
    },
    [api]
  );

  /** Imagen de Drive como URL local (blob:). Quien la usa la libera con URL.revokeObjectURL. */
  const image = useCallback(
    async (fileId: string): Promise<string> => {
      if (DEMO) return demoImage();
      // Con los mismos reintentos que las demás lecturas (Drive a veces no responde a la primera).
      const r = await withRetry<Blob | string>(async () => {
        try {
          const res = await fetch(`/api/drive?image=${encodeURIComponent(fileId)}`, { headers: { Authorization: `Bearer ${token}` } });
          if (res.ok) return { status: res.status, data: await res.blob() };
          return { status: res.status, data: ((await res.json().catch(() => ({}))) as { error?: string }).error ?? `Error ${res.status}` };
        } catch {
          return { status: 0, data: "Sin conexión con el servidor." };
        }
      });
      if (typeof r.data === "string") throw new Error(r.data);
      return URL.createObjectURL(r.data);
    },
    [token]
  );

  /** Proyectos con contexto: cada CONTEXTO-….md dentro de «ideas». */
  const contexts = useCallback(async (): Promise<ProjectContext[]> => {
    if (DEMO) return demoDrive({ contexts: true }) as ProjectContext[];
    return (await api<{ contexts: ProjectContext[] }>("drive?contexts=1")).contexts;
  }, [api]);

  /** Busca un archivo por nombre en la carpeta y devuelve el más reciente (más de uno = aviso). */
  const findByName = useCallback(
    async (folderId: string, name: string) => {
      const files = await list(folderId, name, 10);
      return { file: files[0] ?? null, duplicates: files.length > 1 };
    },
    [list]
  );

  // Mismo objeto mientras no cambie la sesión, para no recargar en cada render.
  return useMemo(() => ({ list, text, image, findByName, contexts }), [list, text, image, findByName, contexts]);
}

/**
 * Carga asíncrona con estado de carga y error. Se actualiza sola cada `everyMs` (por defecto, como Drive)
 * y al volver a la pestaña; si una actualización falla, se conservan los datos que ya había.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[], everyMs = REFRESH.drive) {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const latest = useRef(fn);
  latest.current = fn;

  useEffect(() => {
    let alive = true;
    const background = tick > 0;
    if (!background) setState((s) => ({ ...s, loading: true }));
    latest.current().then(
      (data) => alive && setState({ data, error: null, loading: false }),
      (e: Error) => alive && setState((s) => (background && s.data !== null ? s : { data: null, error: e.message, loading: false }))
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  useRefresh(() => setTick((t) => t + 1), state.data === null && state.error ? 30_000 : everyMs);
  return state;
}
