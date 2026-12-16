import { HttpError } from "./http.js";

// Google Places API (New). Necesita la variable GOOGLE_PLACES_KEY en Vercel.
// Se usa para completar un prospecto: nota, reseñas, fotos, horarios, web, teléfono y link de Maps.

const BASE = "https://places.googleapis.com/v1";

function key(): string {
  const k = process.env.GOOGLE_PLACES_KEY;
  if (!k) throw new HttpError(503, "Falta configurar GOOGLE_PLACES_KEY en Vercel para completar datos desde Google");
  return k;
}

async function call<T>(url: string, init: RequestInit & { fieldMask?: string } = {}): Promise<T> {
  const r = await fetch(url, {
    ...init,
    headers: {
      "X-Goog-Api-Key": key(),
      ...(init.fieldMask ? { "X-Goog-FieldMask": init.fieldMask } : {}),
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  const data = (await r.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!r.ok) throw new HttpError(502, `Google Places: ${data.error?.message ?? r.status}`);
  return data;
}

export type PlaceInfo = {
  place_id: string;
  name: string;
  address: string;
  phone: string;
  website: string;
  maps_url: string;
  rating: number | null;
  reviews: number | null;
  closed: boolean;
  type: string;
  description: string;
  hours: string[];
  photos: string[];
  review_list: { author: string; rating: number | null; text: string; when: string }[];
};

type Place = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
  primaryTypeDisplayName?: { text: string };
  editorialSummary?: { text: string };
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  photos?: { name: string }[];
  reviews?: { rating?: number; text?: { text: string }; relativePublishTimeDescription?: string; authorAttribution?: { displayName?: string } }[];
};

/** Busca el negocio por nombre y zona (en Uruguay) y devuelve el id del lugar, o null. */
export async function findPlace(text: string): Promise<string | null> {
  const r = await call<{ places?: { id: string }[] }>(`${BASE}/places:searchText`, {
    method: "POST",
    fieldMask: "places.id",
    body: JSON.stringify({ textQuery: text, languageCode: "es", regionCode: "UY", pageSize: 1 }),
  });
  return r.places?.[0]?.id ?? null;
}

/** Datos del lugar, con hasta 6 fotos (links sin la clave) y hasta 5 reseñas. */
export async function placeDetails(id: string): Promise<PlaceInfo> {
  const p = await call<Place>(`${BASE}/places/${encodeURIComponent(id)}?languageCode=es&regionCode=UY`, {
    fieldMask: [
      "id", "displayName", "formattedAddress", "nationalPhoneNumber", "websiteUri", "googleMapsUri", "rating",
      "userRatingCount", "businessStatus", "primaryTypeDisplayName", "editorialSummary",
      "regularOpeningHours.weekdayDescriptions", "photos", "reviews",
    ].join(","),
  });

  // skipHttpRedirect devuelve un link a la foto que no lleva la clave, así se puede mostrar en el boceto.
  const photos = (
    await Promise.all(
      (p.photos ?? []).slice(0, 6).map((ph) =>
        call<{ photoUri?: string }>(`${BASE}/${ph.name}/media?maxWidthPx=1400&skipHttpRedirect=true`)
          .then((x) => x.photoUri ?? null)
          .catch(() => null)
      )
    )
  ).filter((u): u is string => !!u);

  return {
    place_id: p.id,
    name: p.displayName?.text ?? "",
    address: p.formattedAddress ?? "",
    phone: p.nationalPhoneNumber ?? "",
    website: p.websiteUri ?? "",
    maps_url: p.googleMapsUri ?? "",
    rating: p.rating ?? null,
    reviews: p.userRatingCount ?? null,
    closed: p.businessStatus === "CLOSED_PERMANENTLY",
    type: p.primaryTypeDisplayName?.text ?? "",
    description: p.editorialSummary?.text ?? "",
    hours: p.regularOpeningHours?.weekdayDescriptions ?? [],
    photos,
    review_list: (p.reviews ?? [])
      .filter((r) => r.text?.text)
      .map((r) => ({
        author: r.authorAttribution?.displayName ?? "",
        rating: r.rating ?? null,
        text: r.text!.text.slice(0, 600),
        when: r.relativePublishTimeDescription ?? "",
      })),
  };
}

export type LatLng = { lat: number; lng: number };

/** Coordenadas del negocio: por su id de lugar o, si no tiene, buscándolo por nombre y dirección. */
export async function placeLocation(placeId: string, text: string): Promise<{ place_id: string; location: LatLng } | null> {
  type Loc = { id?: string; location?: { latitude: number; longitude: number } };
  let p: Loc | undefined;
  if (placeId) {
    p = await call<Loc>(`${BASE}/places/${encodeURIComponent(placeId)}`, { fieldMask: "id,location" });
  } else {
    const r = await call<{ places?: Loc[] }>(`${BASE}/places:searchText`, {
      method: "POST",
      fieldMask: "places.id,places.location",
      body: JSON.stringify({ textQuery: text, languageCode: "es", regionCode: "UY", pageSize: 1 }),
    });
    p = r.places?.[0];
  }
  if (!p?.id || !p.location) return null;
  return { place_id: p.id, location: { lat: p.location.latitude, lng: p.location.longitude } };
}
