import { requireMember } from "./_lib/auth.js";
import { groupContexts, type DriveContextFile } from "./_lib/contexts.js";
import { driveGet } from "./_lib/google.js";
import { HttpError, route } from "./_lib/http.js";

const FIELDS = "files(id,name,mimeType,modifiedTime,webViewLink,iconLink,lastModifyingUser(displayName))";
const DRIVE_ID = /^[A-Za-z0-9_-]{10,100}$/;

const param = (v: unknown) => (typeof v === "string" ? v : undefined);
function driveId(v: unknown, field: string) {
  const id = param(v);
  if (!id || !DRIVE_ID.test(id)) throw new HttpError(400, `${field} no es válido`);
  return id;
}

// Lectura de Drive para el equipo:
//   GET /api/drive?folder=ID[&name=archivo][&limit=n]  → { files }
//   GET /api/drive?file=ID                              → { text }
//   GET /api/drive?contexts=1                           → { contexts } (cada CONTEXTO-….md es un proyecto)
export default route({
  GET: async (req) => {
    await requireMember(req);

    if (req.query.contexts) {
      const params = new URLSearchParams({
        q: "name contains 'CONTEXTO-' and trashed = false and mimeType != 'application/vnd.google-apps.folder'",
        pageSize: "200",
        fields: "files(id,name,parents,modifiedTime,webViewLink,lastModifyingUser(displayName))",
      });
      const { files } = (await driveGet(`files?${params}`)) as { files: DriveContextFile[] };
      return { contexts: groupContexts(files) };
    }

    if (req.query.file) {
      const id = driveId(req.query.file, "Archivo");
      return { text: (await driveGet(`files/${id}?alt=media`, "text")) as string };
    }

    const folder = driveId(req.query.folder, "Carpeta");
    const name = param(req.query.name);
    if (name && name.length > 200) throw new HttpError(400, "Nombre demasiado largo");
    const limit = Math.min(Math.max(Number(param(req.query.limit)) || 50, 1), 100);

    let q = `'${folder}' in parents and trashed = false`;
    if (name) q += ` and name = '${name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
    const params = new URLSearchParams({ q, orderBy: "modifiedTime desc", pageSize: String(limit), fields: FIELDS });
    return await driveGet(`files?${params}`);
  },
});
