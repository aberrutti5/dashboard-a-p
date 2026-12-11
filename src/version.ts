declare const __APP_VERSION__: string;

/** Versión del dashboard, de package.json. "1.0.0" se muestra como "1.0"; "1.0.3" se muestra completa. */
export const VERSION = __APP_VERSION__.replace(/\.0$/, "");
