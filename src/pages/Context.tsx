import { Loading } from "../components/Loading";
import DriveError from "../components/DriveError";
import { useEffect, useMemo, useRef } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { folderUrl } from "../config";
import { useContexts } from "../contexts";
import { useAsync, useDrive } from "../drive";
import { ago } from "../format";
import { lineSnippet, renderMarkdown, sections, squash } from "../markdown";

const modules = ["DASHBOARD.md","BOCETOS.md","REVISION.md","REFERENCIAS.md","PROSPECCION.md","VENTAS.md","PRECIOS.md","COTIZADOR.md","ONDA-ESTUDIO.md","FUTURO.md","HISTORIAL.md"];
export default function ContextPage() {
  const [params] = useSearchParams();
  const { key } = useParams();
  const name = params.get("modulo") || "";
  const selected = key === "paginas-web" && modules.includes(name) ? name : "";
  return <ContextDocument key={key + ":" + selected} selected={selected} />;
}

function ContextDocument({ selected }: { selected: string }) {
  const { key } = useParams();
  // ?linea=N: se llega desde una entrada del feed de Inicio y se muestra esa parte.
  const [params, setParams] = useSearchParams();
  const line = selected ? null : params.get("linea");
  const contexts = useContexts();
  const ctx = contexts.data?.find((c) => c.key === key);
  const drive = useDrive();

  const state = useAsync(async () => {
    if (!ctx) return null;
    if (!selected) return { md: await drive.text(ctx.fileId), info: ctx };
    if (!ctx.folder) throw new Error("Falta la carpeta de Páginas web.");
    const { file, duplicates } = await drive.findByName(ctx.folder, selected);
    if (!file) throw new Error("No se encontró " + selected + " en Drive.");
    const info = { ...ctx, ...file, duplicates, lastModifiedBy: file.lastModifyingUser?.displayName };
    return { md: await drive.text(file.id), info };
  }, [ctx?.fileId, ctx?.folder, selected, drive]);

  const toc = useMemo(() => (state.data ? sections(state.data.md).filter((s) => s.level === 2) : []), [state.data]);
  const html = useMemo(() => {
    if (!state.data) return "";
    // Agrega ids a los ## para el índice.
    let i = 0;
    return renderMarkdown(state.data.md).replace(/<h2>/g, () => `<h2 id="s-${i++}">`);
  }, [state.data]);

  // Las imágenes de Drive llegan marcadas con data-drive-image: se cargan por el servidor.
  const doc = useRef<HTMLElement>(null);
  useEffect(() => {
    const urls: string[] = [];
    doc.current?.querySelectorAll<HTMLImageElement>("img[data-drive-image]").forEach((img) => {
      drive.image(img.dataset.driveImage!).then(
        (u) => {
          urls.push(u);
          img.src = u;
        },
        () => img.remove()
      );
    });
    return () => urls.forEach((u) => u.startsWith("blob:") && URL.revokeObjectURL(u));
  }, [html, drive]);

  // Lleva a la vista la parte clickeada en Inicio y la resalta un momento.
  useEffect(() => {
    if (!html || !state.data || line == null || !doc.current) return;
    const snippet = lineSnippet(state.data.md, Number(line));
    if (snippet.length < 4) return;
    let best: HTMLElement | null = null;
    let bestLength = Infinity;
    doc.current.querySelectorAll<HTMLElement>("h2, h3, h4, li, tr, p, blockquote").forEach((el) => {
      const text = squash(el.textContent ?? "");
      if (text.includes(snippet) && text.length < bestLength) {
        best = el;
        bestLength = text.length;
      }
    });
    const hit = best as HTMLElement | null;
    if (!hit) return;
    hit.classList.add("doc-hit");
    hit.scrollIntoView({ block: "center", behavior: "smooth" });
    return () => hit.classList.remove("doc-hit");
  }, [html, state.data, line]);

  if (contexts.loading) return <div className="page"><Loading label="Leyendo Drive…" /></div>;
  if (contexts.error) return <div className="page"><DriveError error={contexts.error} /></div>;
  if (!ctx) return <Navigate to="/" replace />;

  const info = state.data?.info ?? ctx;
  return (
    <div className="page">
      <header className="page-head">
        <h1>Contexto: {ctx.label}</h1>
        {(!selected || state.data) && <p className="muted">
          Actualizado {ago(info.modifiedTime)}{info.lastModifiedBy && ` por ${info.lastModifiedBy}`} ·{" "}
          <a href={info.webViewLink} target="_blank" rel="noreferrer">Abrir en Drive</a>
          {ctx.folder && (
            <>
              {" · "}
              <a href={folderUrl(ctx.folder)} target="_blank" rel="noreferrer">Carpeta</a>
            </>
          )}
        </p>}
        {key === "paginas-web" ? (
          <label>Consultar en Drive{" "}
            <select value={selected} onChange={e => setParams(e.target.value ? { modulo: e.target.value } : {})}>
              <option value="">Índice general</option>
              {modules.map(name => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
        ) : <p className="muted small">Solo lectura. Para editarlo, seguí las reglas de pull y push del CLAUDE.md.</p>}
      </header>
      {state.loading && <Loading label="Leyendo Drive…" />}
      <DriveError error={state.error} />
      {info.duplicates && <p className="alert">Hay más de un {info.name} en Drive: se muestra el más reciente.</p>}
      {state.data && (
        <div className="doc-layout">
          <nav className="toc">
            {toc.map((s, i) => (
              <a key={i} href={`#s-${i}`}>{s.title}</a>
            ))}
          </nav>
          <article ref={doc} className="card doc" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      )}
    </div>
  );
}
