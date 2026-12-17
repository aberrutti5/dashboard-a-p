import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useResource } from "../api";
import { Loading } from "../components/Loading";
import { ProductArt } from "../components/ProductArt";
import type { Product } from "../products";

/** Productos que podemos ofrecer: tarjetas con ilustración. Uso interno. */
export default function Products() {
  const { data, error } = useResource<Product[]>("products");
  return (
    <div className="page">
      <header className="page-head">
        <h1>Productos</h1>
        <p className="muted">Lo que podemos ofrecer y ya sabemos hacer. <strong>Uso interno:</strong> no mandar tal cual a clientes.</p>
      </header>
      {!data && !error && <Loading />}
      {error && !data && <p className="alert">{error}</p>}
      <div className="product-grid">
        {data?.map((p, i) => (
          <Link key={p.slug} to={`/productos/${p.slug}`} className="product-card" style={{ "--i": i } as CSSProperties}>
            <div className="product-art-wrap"><ProductArt art={p.art} /></div>
            <div className="product-card-body">
              <div className="product-card-top">
                <h2>{p.title}</h2>
                <span className={`pill ${p.status.tone}`}>{p.status.label}</span>
              </div>
              <p>{p.tagline}</p>
              <span className="product-price">{p.priceShort}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function ProductPage() {
  const { slug } = useParams();
  const { data, error } = useResource<Product[]>("products");
  if (!data) return <div className="page">{error ? <p className="alert">{error}</p> : <Loading />}</div>;
  const p = data.find((x) => x.slug === slug);
  if (!p) return <Navigate to="/productos" replace />;
  return (
    <div className="page product-page">
      <Link to="/productos" className="back-link">← Productos</Link>
      <header className="product-hero card">
        <div className="product-art-wrap"><ProductArt art={p.art} /></div>
        <div className="product-hero-text">
          <span className={`pill ${p.status.tone}`}>{p.status.label}</span>
          <h1>{p.title}</h1>
          <p className="product-lead">{rich(p.summary)}</p>
          <span className="product-price">{p.priceShort}</span>
          <p className="muted small">Uso interno · revisado el {p.updated}</p>
        </div>
      </header>

      <div className="product-layout">
        <div className="product-sections">
          {p.sections.map((s) => <Section key={s.title} section={s} />)}
        </div>
        <aside className="card product-prices">
          <h2>{p.prices.title}</h2>
          <dl>
            {p.prices.rows.map((r) => (
              <Fragment key={r.label}>
                <dt>{r.label}</dt>
                <dd>{r.value}</dd>
              </Fragment>
            ))}
          </dl>
          {p.prices.note && <p className="muted small">{p.prices.note}</p>}
        </aside>
      </div>

      {p.sources && (
        <section className="card product-sources">
          <h2>Fuentes</h2>
          <ul>
            {p.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

function Section({ section }: { section: Product["sections"][number] }) {
  const List = section.ordered ? "ol" : "ul";
  return (
    <section className="card product-section">
      <h2>{section.title}</h2>
      <List className={section.ordered ? "steps" : undefined}>
        {section.items.map((item) => <li key={item}>{rich(item)}</li>)}
      </List>
    </section>
  );
}

/** **negrita** y `código` dentro de los textos de products.ts. */
function rich(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
    part.startsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong>
    : part.startsWith("`") ? <code key={i}>{part.slice(1, -1)}</code>
    : part
  );
}
