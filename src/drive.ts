import { useCallback, useEffect, useMemo, useState } from "react";
import { useApi } from "./api";
import { DEMO } from "./config";
import type { ProjectContext } from "./contexts";
import { demoDrive } from "./demo";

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
  return useMemo(() => ({ list, text, findByName, contexts }), [list, text, findByName, contexts]);
}

/** Carga asíncrona simple con estado de carga y error. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    fn().then(
      (data) => alive && setState({ data, error: null, loading: false }),
      (e: Error) => alive && setState({ data: null, error: e.message, loading: false })
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}
