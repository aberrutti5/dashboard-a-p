// Detección de proyectos: cada archivo CONTEXTO-….md dentro de «ideas» es un proyecto con contexto.
// (La cuenta de servicio solo ve «ideas», así que buscar en todo su Drive alcanza.)

export type DriveContextFile = {
  id: string;
  name: string;
  parents?: string[];
  modifiedTime: string;
  webViewLink: string;
  lastModifyingUser?: { displayName?: string };
};

export type ProjectContext = {
  key: string;
  label: string;
  name: string;
  fileId: string;
  folder: string | null;
  modifiedTime: string;
  webViewLink: string;
  lastModifiedBy: string | null;
  /** Hay más de un archivo con este nombre (se usa el más reciente). */
  duplicates: boolean;
};

const PATTERN = /^CONTEXTO-(?:proyecto-)?(.+)\.md$/i;

/** Nombres con tilde que no se pueden deducir del archivo. */
const LABELS: Record<string, string> = { "paginas-web": "Páginas web" };

export function contextKey(fileName: string): string | null {
  const m = fileName.match(PATTERN);
  if (!m) return null;
  const key = m[1].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return key || null;
}

export function contextLabel(key: string): string {
  if (LABELS[key]) return LABELS[key];
  const words = key.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Agrupa por proyecto, se queda con el archivo más reciente y ordena por última modificación. */
export function groupContexts(files: DriveContextFile[]): ProjectContext[] {
  const byKey = new Map<string, DriveContextFile[]>();
  for (const f of files) {
    const key = contextKey(f.name);
    if (key) byKey.set(key, [...(byKey.get(key) ?? []), f]);
  }
  return [...byKey.entries()]
    .map(([key, list]) => {
      const [f] = list.sort((a, b) => b.modifiedTime.localeCompare(a.modifiedTime));
      return {
        key,
        label: contextLabel(key),
        name: f.name,
        fileId: f.id,
        folder: f.parents?.[0] ?? null,
        modifiedTime: f.modifiedTime,
        webViewLink: f.webViewLink,
        lastModifiedBy: f.lastModifyingUser?.displayName ?? null,
        duplicates: list.length > 1,
      };
    })
    .sort((a, b) => b.modifiedTime.localeCompare(a.modifiedTime));
}
