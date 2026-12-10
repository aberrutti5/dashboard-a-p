/** "hace 3 horas", "hace 2 días"… */
export function ago(isoDate: string): string {
  const diff = (Date.now() - new Date(isoDate).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
  if (diff < 60) return "recién";
  if (diff < 3600) return rtf.format(-Math.round(diff / 60), "minute");
  if (diff < 86400) return rtf.format(-Math.round(diff / 3600), "hour");
  if (diff < 86400 * 30) return rtf.format(-Math.round(diff / 86400), "day");
  return new Date(isoDate).toLocaleDateString("es-UY");
}

/** "2026-12-11" → "11 dic." (sin correr la fecha por la zona horaria). */
export function shortDate(ymd: string): string {
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-UY", { day: "numeric", month: "short" });
}

export function dateTime(isoDate: string): string {
  return new Date(isoDate).toLocaleString("es-UY", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function usd(v: string | number | null): string {
  if (v === null || v === "") return "—";
  return `USD ${Number(v).toLocaleString("es-UY", { maximumFractionDigits: 0 })}`;
}

export function isOverdue(ymd: string | null): boolean {
  if (!ymd) return false;
  const today = new Date();
  const t = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return ymd.slice(0, 10) < t;
}
