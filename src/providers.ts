// Proveedores de IA del estudio (lo mismo que api/_lib/providers.ts, para mostrar).
export type ProviderId = "codex" | "claude";
export const PROVIDER_NAMES: Record<ProviderId, string> = { codex: "ChatGPT Codex", claude: "Claude Code" };
export const PROVIDER_OWNERS: Record<ProviderId, string> = { codex: "pancho", claude: "agustin" };
export const otherProvider = (id?: string | null): ProviderId => (id === "claude" ? "codex" : "claude");
export const providerName = (id?: string | null) => PROVIDER_NAMES[(id || "codex") as ProviderId] ?? id ?? "IA";
export const EFFORT_NAMES: Record<string, string> = {
  minimal: "Mínimo", low: "Bajo", medium: "Medio", high: "Alto", xhigh: "Muy alto", max: "Máximo", ultra: "Ultra", persistent: "Persistente",
};
export const effortName = (e?: string | null) => (e ? EFFORT_NAMES[e] ?? e : "");

export type ModelCap = { id: string; label: string; efforts: string[] };
export type Caps = { models: ModelCap[]; defaults: Record<string, { model: string; effort: string }> };
export type ProviderInfo = { id: ProviderId; name: string; owner: string; online: boolean; linked: boolean };
export type Prefs = { provider: ProviderId } & Partial<Record<ProviderId, Partial<Record<"page" | "text", { model: string | null; effort: string | null }>>>>;
export type AiChoice = { provider: ProviderId; model: string; effort: string };
export const kindOf = (action: string) => (action === "Generar" || action === "Regenerar" ? "page" : "text");
