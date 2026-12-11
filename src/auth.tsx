import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEMO, GOOGLE_CLIENT_ID } from "./config";

// Permisos de Google: email para saber quién entra; Drive solo lectura para la carpeta y los contextos.
const SCOPES = "openid email profile https://www.googleapis.com/auth/drive.readonly";
const SESSION_STORE = "dap-session"; // Sesión con contraseña: dura 30 días (localStorage).
const GOOGLE_STORE = "dap-google"; // Token de Google: dura 1 hora (sessionStorage).

type GoogleToken = { value: string; expires: number };
type GoogleTokenClient = { requestAccessToken: (opts?: { prompt?: string }) => void };
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            callback: (r: { access_token?: string; expires_in?: number; error?: string }) => void;
            error_callback?: (e: { type: string }) => void;
          }) => GoogleTokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

type Auth = {
  /** Token para la API: sesión con contraseña o, si se entró con Google, el token de Google. */
  token: string | null;
  /** Token de Google para leer Drive (null si no se conectó Google). */
  driveToken: string | null;
  googleAvailable: boolean;
  signInPassword: (member: string, password: string) => Promise<void>;
  signInGoogle: () => void;
  signOut: () => void;
  /** La API respondió 401: hay que volver a entrar. */
  expire: () => void;
  /** Drive respondió 401: el token de Google venció. */
  expireDrive: () => void;
  error: string | null;
};

const AuthContext = createContext<Auth | null>(null);

function loadGoogle(): GoogleToken | null {
  try {
    const t = JSON.parse(sessionStorage.getItem(GOOGLE_STORE) ?? "null") as GoogleToken | null;
    return t && t.expires > Date.now() + 30_000 ? t : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<string | null>(() => (DEMO ? "demo" : localStorage.getItem(SESSION_STORE)));
  const [google, setGoogle] = useState<GoogleToken | null>(() => (DEMO ? { value: "demo", expires: Infinity } : loadGoogle()));
  const [client, setClient] = useState<GoogleTokenClient | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (DEMO || !GOOGLE_CLIENT_ID) return;
    let tries = 0;
    const timer = setInterval(() => {
      if (window.google?.accounts?.oauth2) {
        clearInterval(timer);
        setClient(
          window.google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: SCOPES,
            callback: (r) => {
              if (!r.access_token) return setError("Google no devolvió acceso. Probá de nuevo.");
              const t = { value: r.access_token, expires: Date.now() + (r.expires_in ?? 3600) * 1000 };
              sessionStorage.setItem(GOOGLE_STORE, JSON.stringify(t));
              setError(null);
              setGoogle(t);
            },
            error_callback: (e) => setError(e.type === "popup_closed" ? null : "No se pudo abrir el login de Google."),
          })
        );
      } else if (++tries > 50) clearInterval(timer);
    }, 200);
    return () => clearInterval(timer);
  }, []);

  // El token de Google dura una hora: al vencer se descarta (la sesión con contraseña sigue).
  useEffect(() => {
    if (!google || google.expires === Infinity) return;
    const timer = setTimeout(() => setGoogle(null), Math.max(google.expires - Date.now() - 30_000, 0));
    return () => clearTimeout(timer);
  }, [google]);

  const signInPassword = useCallback(async (member: string, password: string) => {
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ member, password }),
    });
    const data = (await r.json().catch(() => ({}))) as { token?: string; error?: string };
    if (!r.ok || !data.token) throw new Error(data.error ?? `Error ${r.status}`);
    localStorage.setItem(SESSION_STORE, data.token);
    setError(null);
    setSession(data.token);
  }, []);

  const signInGoogle = useCallback(() => client?.requestAccessToken(), [client]);

  const expireDrive = useCallback(() => {
    sessionStorage.removeItem(GOOGLE_STORE);
    setGoogle(null);
  }, []);

  const expire = useCallback(() => {
    localStorage.removeItem(SESSION_STORE);
    setSession(null);
    if (!session) expireDrive(); // Se había entrado con Google: también venció.
  }, [session, expireDrive]);

  const signOut = useCallback(() => {
    if (!DEMO) {
      if (session) void fetch("/api/login", { method: "DELETE", headers: { Authorization: `Bearer ${session}` } });
      if (google) window.google?.accounts.oauth2.revoke(google.value);
    }
    localStorage.removeItem(SESSION_STORE);
    sessionStorage.removeItem(GOOGLE_STORE);
    setSession(null);
    setGoogle(null);
  }, [session, google]);

  const value = useMemo<Auth>(
    () => ({
      token: session ?? google?.value ?? null,
      driveToken: google?.value ?? null,
      googleAvailable: DEMO || Boolean(client),
      signInPassword,
      signInGoogle,
      signOut,
      expire,
      expireDrive,
      error,
    }),
    [session, google, client, signInPassword, signInGoogle, signOut, expire, expireDrive, error]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth fuera de AuthProvider");
  return ctx;
}
