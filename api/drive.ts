import { requireMember } from "./_lib/auth.js";
import { groupContexts, type DriveContextFile } from "./_lib/contexts.js";
import { driveGet } from "./_lib/google.js";
import { HttpError, route } from "./_lib/http.js";

const FIELDS = "files(id,name,mimeType,modifiedTime,webViewLink,iconLink,lastModifyingUser(displayName))";
const DRIVE_ID = /^[A-Za-z0-9_-]{10,100}$/;
/** Carpeta «ideas», la única compartida con la cuenta de servicio. */
const IDEAS = "10Z9V210C-YLHU3llh3uWoNkGmwiIxj7T";
const MAX_IMAGE = 5 * 1024 * 1024;

const param = (v: unknown) => (typeof v === "string" ? v : undefined);
function driveId(v: unknown, field: string) {
  const id = param(v);
  if (!id || !DRIVE_ID.test(id)) throw new HttpError(400, `${field} no es válido`);
  return id;
}

// Lectura de Drive para el equipo:
//   GET /api/drive?folder=ID[&name=archivo][&limit=n]  → { files }
//   GET /api/drive?file=ID                              → { text }
//   GET /api/drive?image=ID                             → la imagen (solo image/*, hasta 5 MB)
//   GET /api/drive?contexts=1                           → { contexts } (cada CONTEXTO-….md es un proyecto)
export default route({
  GET: async (req, res) => {
    await requireMember(req);

    if (req.query.contexts) {
      // Se recorre «ideas» y sus subcarpetas en vez de buscar por nombre: la búsqueda general de Drive
      // no devuelve los archivos que la cuenta de servicio ve solo por la carpeta compartida, ni los recién subidos.
      const list = async (q: string, fields: string) => {
        const out: DriveContextFile[] = [];
        let pageToken = "";
        do {
          const params = new URLSearchParams({ q, pageSize: "1000", fields: `nextPageToken,files(${fields})` });
          if (pageToken) params.set("pageToken", pageToken);
          const page = (await driveGet(`files?${params}`)) as { files: DriveContextFile[]; nextPageToken?: string };
          out.push(...page.files);
          pageToken = page.nextPageToken ?? "";
        } while (pageToken);
        return out;
      };
      const folders = await list(
        `'${IDEAS}' in parents and trashed = false and mimeType = 'application/vnd.google-apps.folder'`,
        "id"
      );
      // Una consulta por carpeta: con «'a' in parents or 'b' in parents» Drive no devolvía los archivos
      // de las subcarpetas (el contexto de páginas web no aparecía).
      const lists = await Promise.all(
        [IDEAS, ...folders.map((f) => f.id)].map((id) =>
          list(
            `'${id}' in parents and trashed = false and mimeType != 'application/vnd.google-apps.folder' and name contains 'CONTEXTO'`,
            "id,name,parents,modifiedTime,webViewLink,lastModifyingUser(displayName)"
          )
        )
      );
      return { contexts: groupContexts(lists.flat()) };
    }

    if (req.query.image) {
      // Imágenes que se muestran en los contextos (por ejemplo, un logo). La cuenta de servicio solo ve «ideas».
      const id = driveId(req.query.image, "Imagen");
      const meta = (await driveGet(`files/${id}?fields=mimeType,size`)) as { mimeType?: string; size?: string };
      if (!meta.mimeType?.startsWith("image/")) throw new HttpError(400, "Ese archivo no es una imagen");
      if (Number(meta.size ?? 0) > MAX_IMAGE) throw new HttpError(413, "La imagen pesa más de 5 MB");
      const bytes = (await driveGet(`files/${id}?alt=media`, "buffer")) as Buffer;
      res.setHeader("Content-Type", meta.mimeType);
      res.setHeader("Cache-Control", "private, max-age=3600");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.status(200).send(bytes);
      return;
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
