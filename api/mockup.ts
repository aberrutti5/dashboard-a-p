import type { VercelRequest, VercelResponse } from "@vercel/node";
import { query } from "./_lib/db.js";

// Boceto público de cada prospecto: /m/<código> abre la opción principal y /m/<código>/2, la opción 2 (ver vercel.json).
// Se arma en el servidor para que WhatsApp muestre la vista previa (título y foto) al pegar el link.
// Con ?preview=1 (desde el dashboard) no cuenta como visita.

type Review = { author?: string; rating?: number | null; text?: string; when?: string };
type Details = {
  photos?: string[]; services?: string[]; hours?: string[]; reviews?: Review[]; description?: string; type?: string;
  conocenos?: boolean; precio?: number; moneda?: "USD" | "UYU";
};
type Row = {
  id: number; name: string; category: string; zone: string; address: string; phone: string; instagram: string;
  maps_url: string; rating: string | null; reviews: number | null; details: Details; assignee: string | null; created_by: string | null;
  boceto_url: string; bocetos: string[] | null;
};

type Theme = {
  key: string; tagline: string; services: string[]; cta: string; photo: string;
  font: string; fontUrl: string; bg: string; ink: string; accent: string; soft: string;
};

const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=80`;

// Fotos de respaldo por rubro: las mismas que usa el cotizador (licencia de Unsplash).
const THEMES: { match: RegExp; theme: Theme }[] = [
  { match: /pelu|belle|est[eé]t|barb|u[ñn]as|spa|maquill|cejas|pesta/i, theme: {
    key: "beauty", tagline: "Tu estilo, en buenas manos", services: ["Cortes", "Color y mechas", "Peinados", "Tratamientos"], cta: "Pedí tu turno",
    photo: unsplash("1522337360788-8b13dee7a37e"), font: "Playfair Display", fontUrl: "Playfair+Display:wght@600;700",
    bg: "#fbf7f4", ink: "#2b2024", accent: "#b04a6f", soft: "#f3e6ea" } },
  { match: /resto|restaur|caf[eé]|bar\b|parrill|pizz|comida|panader|helad|sushi|cervec|bodeg/i, theme: {
    key: "resto", tagline: "Te esperamos para comer rico", services: ["Menú del día", "Para llevar", "Reservas", "Eventos"], cta: "Reservá tu mesa",
    photo: unsplash("1414235077428-338989a2e8c0"), font: "Fraunces", fontUrl: "Fraunces:wght@600;700",
    bg: "#fbf6ef", ink: "#2a1d14", accent: "#b5532a", soft: "#f4e4d3" } },
  { match: /salud|consult|odont|dent|m[eé]dic|psic|fisio|cl[ií]nic|veterin|nutri|kinesi|[oó]ptic/i, theme: {
    key: "health", tagline: "Atención profesional y cercana", services: ["Consultas", "Turnos online", "Seguimiento", "Atención personalizada"], cta: "Pedí tu consulta",
    photo: unsplash("1576091160550-2173dba999ef"), font: "DM Sans", fontUrl: "DM+Sans:wght@500;700",
    bg: "#f4f9f9", ink: "#13292b", accent: "#0f7c7c", soft: "#dff0ef" } },
  { match: /gim|fitness|crossfit|yoga|pilates|entren|deport/i, theme: {
    key: "fitness", tagline: "Entrená con nosotros", services: ["Clases", "Entrenamiento personal", "Horarios flexibles", "Planes"], cta: "Reservá tu clase",
    photo: unsplash("1534438327276-14e5300c3a48"), font: "Archivo Black", fontUrl: "Archivo+Black",
    bg: "#f5f5f2", ink: "#151515", accent: "#d6451b", soft: "#ecebe4" } },
  { match: /tienda|comercio|ropa|boutique|ferret|librer|jugueter|kiosco|almac|regal|zapat/i, theme: {
    key: "shop", tagline: "Lo que buscás, cerca tuyo", services: ["Productos", "Envíos", "Compra por WhatsApp", "Novedades"], cta: "Consultá por WhatsApp",
    photo: unsplash("1441986300917-64674bd600d8"), font: "Space Grotesk", fontUrl: "Space+Grotesk:wght@500;700",
    bg: "#f6f6fb", ink: "#1b1b2f", accent: "#4b47c9", soft: "#e6e5f6" } },
  { match: /academ|escuela|curso|instit|idioma|clases/i, theme: {
    key: "academy", tagline: "Aprendé con nosotros", services: ["Cursos", "Clases grupales", "Clases particulares", "Inscripciones"], cta: "Consultá por cursos",
    photo: unsplash("1524178232363-1fb2b075b655"), font: "Lora", fontUrl: "Lora:wght@600;700",
    bg: "#f8f6f0", ink: "#1f2330", accent: "#2f5aa8", soft: "#e5e9f3" } },
  { match: /hogar|plomer|electric|cerraj|limpieza|domicilio|pintor|jardin|mudanz|aire acond/i, theme: {
    key: "home", tagline: "Soluciones en tu casa, rápido", services: ["Presupuestos sin cargo", "Urgencias", "Trabajos garantizados", "Atención por WhatsApp"], cta: "Pedí presupuesto",
    photo: unsplash("1581578731548-c64695cc6952"), font: "Work Sans", fontUrl: "Work+Sans:wght@500;700",
    bg: "#f6f7f4", ink: "#1d2318", accent: "#3f7d20", soft: "#e4ecdc" } },
  { match: /estudio|abogad|contad|escriban|inmobil|arquitect|consultor|agencia/i, theme: {
    key: "pro", tagline: "Profesionales a tu disposición", services: ["Asesoramiento", "Consultas", "Presupuestos", "Atención personalizada"], cta: "Agendá una reunión",
    photo: unsplash("1497366754035-f200968a6e72"), font: "Libre Baskerville", fontUrl: "Libre+Baskerville:wght@700",
    bg: "#f7f7f5", ink: "#1c1f24", accent: "#1f4e79", soft: "#e3e8ee" } },
];
const DEFAULT_THEME: Theme = {
  key: "other", tagline: "Conocé lo que hacemos", services: ["Servicios", "Atención por WhatsApp", "Cómo llegar", "Horarios"], cta: "Escribinos",
  photo: unsplash("1526047932273-341f2a7631f9"), font: "DM Sans", fontUrl: "DM+Sans:wght@500;700",
  bg: "#f6f8f9", ink: "#16202a", accent: "#0087bd", soft: "#e1eef4",
};

const NAMES: Record<string, string> = { agustin: "Agustín", pancho: "Francisco" };

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function waNumber(phone: string): string | null {
  const d = phone.replace(/\D/g, "");
  if (/^09\d{7}$/.test(d)) return `598${d.slice(1)}`;
  if (/^5989\d{7}$/.test(d)) return d;
  return null;
}

const BOTS = /whatsapp|facebookexternalhit|facebot|telegrambot|twitterbot|slackbot|discordbot|linkedinbot|googlebot|bingbot|bot\b|crawler|spider|preview/i;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const code = String(req.query.code ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 20);
  const [p] = code ? await query<Row>(`select * from prospects where mockup_code = $1`, [code]) : [];
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (!p) return res.status(404).send(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>No encontrado</title><p style="font-family:system-ui;padding:40px">Este boceto ya no está disponible.</p>`);

  const ua = String(req.headers["user-agent"] ?? "");
  if (!req.query.preview && !BOTS.test(ua)) {
    await query(`update prospects set mockup_views = mockup_views + 1, mockup_last_view = now() where id = $1`, [p.id]);
  }
  res.setHeader("Cache-Control", "no-store");
  // Fase 2: tiene boceto propio (hecho a mano). El link /m/<código> lleva ahí, después de contar la visita.
  const target = optionTarget(p, req.query.opcion);
  if (target) {
    res.setHeader("Location", conocenos(target, p.details));
    return res.status(302).send("");
  }
  res.status(200).send(render(p));
}

/**
 * Boceto al que lleva el link: la opción pedida (/m/<código>/2) o, si no se pide ninguna o ya no existe, la principal.
 * La numeración es la misma que muestra Prospectos (bocetoOptions, en src/prospects.ts).
 */
function optionTarget(p: Row, opcion: unknown): string {
  const isLink = (u: unknown): u is string => typeof u === "string" && /^https:\/\//.test(u);
  const main = isLink(p.boceto_url) ? p.boceto_url : "";
  const list = (p.bocetos ?? []).filter(isLink);
  if (main && !list.includes(main)) list.unshift(main);
  const n = /^\d{1,2}$/.test(String(opcion ?? "")) ? Number(opcion) : 0;
  return main && ([...new Set(list)][n - 1] ?? main);
}

/**
 * Lo que el boceto le pasa a cierre.js. Con el toggle «Barra y cierre» prendido lleva ?conocenos (la barra y el cuadro
 * de Onda estudio) y, si hay precio final cargado, &precio=400&moneda=USD para mostrarlo abajo del cuadro.
 */
function cierreQuery(d: Details | undefined): string {
  if (d?.conocenos !== true) return "";
  const q = new URLSearchParams({ conocenos: "1" });
  if (typeof d.precio === "number" && d.precio > 0) {
    q.set("precio", String(d.precio));
    q.set("moneda", d.moneda === "UYU" ? "UYU" : "USD");
  }
  return q.toString();
}

function conocenos(url: string, d: Details | undefined): string {
  const query = cierreQuery(d);
  if (!query) return url;
  try {
    const u = new URL(url);
    new URLSearchParams(query).forEach((v, k) => u.searchParams.set(k, v));
    return u.toString();
  } catch {
    return url;
  }
}

export function render(p: Row): string {
  const t = THEMES.find((x) => x.match.test(`${p.category} ${p.details?.type ?? ""}`))?.theme ?? DEFAULT_THEME;
  const d = p.details ?? {};
  const photos = (d.photos ?? []).filter((u) => /^https:\/\//.test(u));
  const hero = photos[0] ?? t.photo;
  const gallery = photos.slice(1, 7);
  const services = d.services?.length ? d.services : t.services;
  const reviews = (d.reviews ?? []).filter((r) => r.text && (r.rating ?? 5) >= 4).slice(0, 3);
  const rating = p.rating === null ? null : Number(p.rating);
  const wa = waNumber(p.phone);
  const contactUrl = wa
    ? `https://wa.me/${wa}?text=${encodeURIComponent(`Hola ${p.name}, quería consultar…`)}`
    : p.phone ? `tel:${p.phone.replace(/[^\d+]/g, "")}` : p.instagram ? `https://instagram.com/${p.instagram}` : "#contacto";
  const contactLabel = wa ? t.cta : p.phone ? "Llamanos" : "Escribinos";
  const mapQuery = encodeURIComponent([p.name, p.address || p.zone, "Uruguay"].filter(Boolean).join(", "));
  const signer = NAMES[p.assignee ?? ""] ?? NAMES[p.created_by ?? ""] ?? "Agustín";
  const formUrl = process.env.VITE_FORM_URL ?? "";
  const place = [p.address, p.zone].filter(Boolean).join(" · ");
  const description = d.description || `${t.tagline}${p.zone ? ` en ${p.zone}` : ""}.`;
  const stars = (n: number) => "★★★★★".slice(0, Math.round(n)) + "☆☆☆☆☆".slice(0, 5 - Math.round(n));

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(p.name)} · boceto de página web</title>
<meta property="og:title" content="Así podría verse la página de ${esc(p.name)}">
<meta property="og:description" content="Boceto de muestra hecho para ${esc(p.name)}.">
<meta property="og:image" content="${esc(hero)}">
<meta property="og:type" content="website">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=${t.fontUrl}&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
:root{--bg:${t.bg};--ink:${t.ink};--accent:${t.accent};--soft:${t.soft};--display:'${t.font}',Georgia,serif}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif}
a{color:inherit}
.demo{position:sticky;top:0;z-index:20;background:#111;color:#fff;font-size:13px;padding:8px 14px;text-align:center}
.demo b{color:#7fd8ff}
.nav{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 20px;max-width:1080px;margin:0 auto}
.brand{font-family:var(--display);font-size:22px;font-weight:700;letter-spacing:-.01em}
.btn{display:inline-flex;align-items:center;gap:8px;background:var(--accent);color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600;white-space:nowrap}
.btn.ghost{background:transparent;color:var(--ink);border:1.5px solid currentColor}
.hero{position:relative;min-height:72vh;display:grid;align-items:end;color:#fff;background:#222 center/cover no-repeat;background-image:linear-gradient(180deg,#0000 30%,#000b),url("${esc(hero)}")}
.hero-in{max-width:1080px;margin:0 auto;width:100%;padding:48px 20px}
.hero h1{font-family:var(--display);font-size:clamp(38px,8vw,76px);line-height:1.02;margin:0 0 10px;letter-spacing:-.02em}
.hero p{font-size:clamp(17px,2.6vw,21px);margin:0 0 22px;max-width:620px;opacity:.95}
.badge{display:inline-flex;gap:8px;align-items:center;background:#fffffff0;color:#1b1b1b;border-radius:999px;padding:6px 14px;font-size:14px;font-weight:600;margin-bottom:18px}
.badge .st{color:#f2a600;letter-spacing:1px}
.hero .row{display:flex;gap:10px;flex-wrap:wrap}
.hero .btn.ghost{color:#fff}
section{max-width:1080px;margin:0 auto;padding:56px 20px}
h2{font-family:var(--display);font-size:clamp(28px,4vw,40px);margin:0 0 22px;letter-spacing:-.01em}
.services{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}
.service{background:#fff;border-radius:18px;padding:22px;box-shadow:0 1px 2px #0000000d,0 8px 24px #00000008;font-weight:600;font-size:18px;display:flex;gap:12px;align-items:center}
.service i{width:38px;height:38px;border-radius:12px;background:var(--soft);display:grid;place-items:center;color:var(--accent);font-style:normal;font-weight:700;flex:none}
.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}
.gallery img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:14px;display:block}
.reviews{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
.review{background:var(--soft);border-radius:18px;padding:22px;margin:0}
.review .st{color:#e09b00;letter-spacing:1px}
.review p{margin:8px 0 12px}
.review footer{font-size:14px;opacity:.75}
.info{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px;align-items:start}
.info ul{list-style:none;padding:0;margin:0;display:grid;gap:6px}
.map{width:100%;height:320px;border:0;border-radius:18px;background:var(--soft)}
.cta{background:var(--ink);color:var(--bg);text-align:center;border-radius:28px;margin:0 20px 40px;padding:48px 20px}
.cta h2{margin-bottom:10px}
.cta p{opacity:.8;margin:0 0 22px}
.float{position:fixed;right:18px;bottom:18px;z-index:10;box-shadow:0 8px 24px #0004}
footer.end{max-width:1080px;margin:0 auto;padding:28px 20px 90px;font-size:14px;opacity:.75;display:grid;gap:6px}
footer.end .us{border-top:1px solid #0001;padding-top:16px;margin-top:10px}
@media(max-width:640px){.nav .btn{display:none}.hero{min-height:78vh}}
</style>
</head>
<body>
<div class="demo">Boceto de muestra hecho para <b>${esc(p.name)}</b> por ${esc(signer)}. Todavía no es una página publicada.</div>

<header class="nav">
  <div class="brand">${esc(p.name)}</div>
  <a class="btn" href="${esc(contactUrl)}" target="_blank" rel="noopener">${esc(contactLabel)}</a>
</header>

<div class="hero">
  <div class="hero-in">
    ${rating ? `<div class="badge"><span class="st">${stars(rating)}</span> ${rating.toLocaleString("es-UY")}${p.reviews ? ` · ${p.reviews} reseñas en Google` : ""}</div>` : ""}
    <h1>${esc(p.name)}</h1>
    <p>${esc(description)}</p>
    <div class="row">
      <a class="btn" href="${esc(contactUrl)}" target="_blank" rel="noopener">${esc(contactLabel)}</a>
      <a class="btn ghost" href="#donde">Cómo llegar</a>
    </div>
  </div>
</div>

<section>
  <h2>${t.key === "resto" ? "Lo que ofrecemos" : "Servicios"}</h2>
  <div class="services">
    ${services.map((s, i) => `<div class="service"><i>${i + 1}</i>${esc(s)}</div>`).join("")}
  </div>
</section>

${gallery.length ? `<section><h2>Fotos</h2><div class="gallery">${gallery.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join("")}</div></section>` : ""}

${reviews.length ? `<section><h2>Lo que dicen nuestros clientes</h2><div class="reviews">${reviews.map((r) => `
  <blockquote class="review">
    ${r.rating ? `<span class="st">${stars(r.rating)}</span>` : ""}
    <p>«${esc(r.text!.length > 260 ? r.text!.slice(0, 257).trimEnd() + "…" : r.text)}»</p>
    <footer>${esc(r.author || "Cliente")} · reseña en Google${r.when ? `, ${esc(r.when)}` : ""}</footer>
  </blockquote>`).join("")}</div></section>` : ""}

<section id="donde">
  <h2>Dónde estamos</h2>
  <div class="info">
    <div>
      ${place ? `<p><strong>${esc(place)}</strong></p>` : ""}
      ${d.hours?.length ? `<ul>${d.hours.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : `<p>Horarios a confirmar.</p>`}
      <p style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">
        <a class="btn" href="${esc(contactUrl)}" target="_blank" rel="noopener">${esc(contactLabel)}</a>
        ${p.instagram ? `<a class="btn ghost" href="https://instagram.com/${esc(p.instagram)}" target="_blank" rel="noopener">@${esc(p.instagram)}</a>` : ""}
      </p>
    </div>
    <iframe class="map" loading="lazy" src="https://maps.google.com/maps?q=${mapQuery}&output=embed" title="Mapa"></iframe>
  </div>
</section>

<div class="cta" id="contacto">
  <h2>${esc(t.cta)}</h2>
  <p>Te respondemos por WhatsApp.</p>
  <a class="btn" href="${esc(contactUrl)}" target="_blank" rel="noopener">${esc(contactLabel)}</a>
</div>

<a class="btn float" href="${esc(contactUrl)}" target="_blank" rel="noopener">${wa ? "WhatsApp" : esc(contactLabel)}</a>

<footer class="end">
  <div>© ${new Date().getFullYear()} ${esc(p.name)}</div>
  <div class="us">
    Este boceto lo armó ${esc(signer)} con datos públicos de Google${photos.length ? " (fotos y reseñas incluidas)" : ""}, para mostrarte cómo podría verse tu página.
    Si te gusta, respondé el mensaje y lo seguimos juntos.${formUrl ? ` <a href="${esc(formUrl)}">Ver cuánto costaría</a>.` : ""}
  </div>
</footer>
<!-- Cierre del estudio (quiénes somos), el mismo de los bocetos a mano: repo boceto, cierre.js. -->
<script src="https://boceto-1d6.pages.dev/cierre.js${cierreQuery(p.details) ? `?${cierreQuery(p.details).replace(/&/g, "&amp;")}` : ""}" defer></script>
</body>
</html>`;
}
