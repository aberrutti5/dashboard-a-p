import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "./auth";
import { DEMO } from "./config";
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

/** Error cuando no se conectó Google: los componentes muestran el botón para conectar. */
export const DRIVE_OFF = "drive-off";

const FIELDS = "files(id,name,mimeType,modifiedTime,webViewLink,iconLink,lastModifyingUser(displayName))";

/** Lectura de Drive con el token de la sesión (permiso de solo lectura). */
export function useDrive() {
  const { driveToken: token, expireDrive: expire } = useAuth();

  const get = useCallback(
    async (url: string, as: "json" | "text" = "json") => {
      if (DEMO) return demoDrive(url);
      if (!token) throw new Error(DRIVE_OFF);
      const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (r.status === 401) expire();
      if (!r.ok) throw new Error(r.status === 403 ? "Sin permiso para leer Drive con esta cuenta" : `Drive respondió ${r.status}`);
      return as === "json" ? r.json() : r.text();
    },
    [token, expire]
  );

  /** Archivos de una carpeta, del más reciente al más viejo. */
  const list = useCallback(
    async (folderId: string, extra = "", pageSize = 50): Promise<DriveFile[]> => {
      const q = `'${folderId}' in parents and trashed = false${extra ? ` and ${extra}` : ""}`;
      const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=modifiedTime desc&pageSize=${pageSize}&fields=${encodeURIComponent(FIELDS)}`;
      return ((await get(url)) as { files: DriveFile[] }).files;
    },
    [get]
  );

  const text = useCallback(
    async (fileId: string): Promise<string> =>
      (await get(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, "text")) as string,
    [get]
  );

  /** Busca un archivo por nombre en la carpeta y devuelve el más reciente (más de uno = aviso). */
  const findByName = useCallback(
    async (folderId: string, name: string) => {
      const files = await list(folderId, `name = '${name.replace(/'/g, "\\'")}'`, 10);
      return { file: files[0] ?? null, duplicates: files.length > 1 };
    },
    [list]
  );

  // Mismo objeto mientras no cambie el token, para no recargar en cada render.
  return useMemo(() => ({ list, text, findByName, connected: Boolean(token) }), [list, text, findByName, token]);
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
