// Ubicar un negocio sin Google: primero las coordenadas del link de Maps (si las trae),
// después la dirección en OpenStreetMap (Nominatim, gratis y sin clave). Lo que no se encuentre se marca a mano.

export type LatLng = { lat: number; lng: number };
/** Cómo se ubicó: link de Maps, dirección, solo la zona (aproximado) o a mano. */
export type Found = LatLng & { by: "maps" | "direccion" | "zona" | "mano" };

const ok = (lat: number, lng: number): LatLng | null =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0) ? { lat, lng } : null;

/** Coordenadas escritas en un link de Google Maps. Prefiere las del lugar (!3d…!4d…) a las de la vista (@…). */
export function coordsInUrl(url: string): LatLng | null {
  const u = decodeURIComponent(url);
  const pats = [
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    /[?&](?:q|query|ll|center|destination|daddr)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
    /\/place\/(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
  ];
  for (const re of pats) {
    const m = u.match(re);
    const c = m && ok(Number(m[1]), Number(m[2]));
    if (c) return c;
  }
  return null;
}

/** Los links cortos (maps.app.goo.gl, goo.gl/maps) redirigen al largo, que es el que trae las coordenadas. */
async function expand(url: string): Promise<string> {
  if (!/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//.test(url)) return url;
  try {
    const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(5000) });
    return r.headers.get("location") ?? url;
  } catch {
    return url;
  }
}

export async function fromMapsUrl(url: string): Promise<LatLng | null> {
  if (!/^https?:\/\//.test(url)) return null;
  return coordsInUrl(url) ?? coordsInUrl(await expand(url));
}

// Nominatim pide como máximo un pedido por segundo y un User-Agent que identifique la app.
let last = 0;
async function nominatim(q: string): Promise<LatLng | null> {
  const wait = last + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const r = await fetch(
    `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: "jsonv2", limit: "1", countrycodes: "uy", "accept-language": "es" })}`,
    { headers: { "User-Agent": "dashboard-a-p/1.0 (ruta de entregas)" }, signal: AbortSignal.timeout(8000) }
  );
  if (!r.ok) throw new Error(`OpenStreetMap respondió ${r.status}`);
  const [hit] = (await r.json()) as { lat: string; lon: string }[];
  return hit ? ok(Number(hit.lat), Number(hit.lon)) : null;
}

/** Busca la dirección (con la zona); si no aparece, la zona sola, que queda como aproximada. */
export async function fromAddress(address: string, zone: string): Promise<Found | null> {
  if (address) {
    const c = await nominatim([address, zone, "Uruguay"].filter(Boolean).join(", "));
    if (c) return { ...c, by: "direccion" };
  }
  if (zone) {
    const c = await nominatim(`${zone}, Uruguay`);
    if (c) return { ...c, by: "zona" };
  }
  return null;
}
