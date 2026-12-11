import DriveError from "../components/DriveError";
import { useMemo } from "react";
import { Navigate, useParams } from "react-router-dom";
import { CONTEXTS, folderUrl } from "../config";
import { useAsync, useDrive } from "../drive";
import { ago } from "../format";
import { renderMarkdown, sections } from "../markdown";

/** Muestra el contexto completo, leído en el momento desde Drive. */
export default function ContextPage() {
  const { key } = useParams();
  const ctx = CONTEXTS.find((c) => c.key === key);
  const drive = useDrive();

  const state = useAsync(async () => {
    if (!ctx) return null;
    const { file, duplicates } = await drive.findByName(ctx.folder, ctx.name);
    if (!file) return null;
    return { file, duplicates, md: await drive.text(file.id) };
  }, [key, drive]);

  const toc = useMemo(() => (state.data ? sections(state.data.md).filter((s) => s.level === 2) : []), [state.data]);
  const html = useMemo(() => {
    if (!state.data) return "";
    // Agrega ids a los ## para el índice.
    let i = 0;
    return renderMarkdown(state.data.md).replace(/<h2>/g, () => `<h2 id="s-${i++}">`);
  }, [state.data]);

  if (!ctx) return <Navigate to="/" replace />;

  return (
    <div className="page">
      <header className="page-head">
        <h1>Contexto: {ctx.label}</h1>
        <p className="muted">
          {state.data
            ? <>Actualizado {ago(state.data.file.modifiedTime)}{state.data.file.lastModifyingUser?.displayName && ` por ${state.data.file.lastModifyingUser.displayName}`} · </>
            : null}
          {state.data && <a href={state.data.file.webViewLink} target="_blank" rel="noreferrer">Abrir en Drive</a>}
          {" · "}
          <a href={folderUrl(ctx.folder)} target="_blank" rel="noreferrer">Carpeta</a>
        </p>
        <p className="muted small">Solo lectura. Para editarlo, seguí las reglas de pull y push del CLAUDE.md.</p>
      </header>
      {state.loading && <p className="muted">Leyendo Drive…</p>}
      <DriveError error={state.error} />
      {state.data === null && !state.loading && !state.error && <p className="alert">No encontré {ctx.name} en Drive.</p>}
      {state.data?.duplicates && <p className="alert">Hay más de un archivo con este nombre en la carpeta: se muestra el más reciente.</p>}
      {state.data && (
        <div className="doc-layout">
          <nav className="toc">
            {toc.map((s, i) => (
              <a key={i} href={`#s-${i}`}>{s.title}</a>
            ))}
          </nav>
          <article className="card doc" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      )}
    </div>
  );
}
