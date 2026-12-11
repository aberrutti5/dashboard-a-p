import { createContext, useContext, type ReactNode } from "react";
import { useAsync, useDrive } from "./drive";

/** Proyecto detectado en Drive: un archivo CONTEXTO-….md dentro de «ideas». */
export type ProjectContext = {
  key: string;
  label: string;
  name: string;
  fileId: string;
  folder: string | null;
  modifiedTime: string;
  webViewLink: string;
  lastModifiedBy: string | null;
  duplicates: boolean;
};

type State = { data: ProjectContext[] | null; error: string | null; loading: boolean };
const ContextsContext = createContext<State>({ data: null, error: null, loading: true });

/** Carga una vez la lista de contextos para el menú, el inicio y la página de cada uno. */
export function ContextsProvider({ children }: { children: ReactNode }) {
  const drive = useDrive();
  const state = useAsync(() => drive.contexts(), [drive]);
  return <ContextsContext.Provider value={state}>{children}</ContextsContext.Provider>;
}

export const useContexts = () => useContext(ContextsContext);
