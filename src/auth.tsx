import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEMO, GOOGLE_CLIENT_ID } from "./config";

// Permisos: email para saber quién entra; Drive solo lectura para mostrar la carpeta y los contextos.
const SCOPES = "openid email profile https://www.googleapis.com/auth/drive.readonly";
const STORE = "dap-token";

type Token = { value: string; expires: number };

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
  token: string | null;
  signIn: () => void;
  signOut: () => void;
  /** Se llama cuando la API o Drive responden 401: borra el token para volver a pedirlo. */
  expire: () => void;
  error: string | null;
};

const AuthContext = createContext<Auth | null>(null);

function loadToken(): Token | null {
  try {
    const t = JSON.parse(sessionStorage.getItem(STORE) ?? "null") as Token | null;
    return t && t.expires > Date.now() + 30_000 ? t : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<Token | null>(() => (DEMO ? { value: "demo", expires: Infinity } : loadToken()));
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
              sessionStorage.setItem(STORE, JSON.stringify(t));
              setError(null);
              setToken(t);
            },
            error_callback: (e) => setError(e.type === "popup_closed" ? null : "No se pudo abrir el login de Google."),
          })
        );
      } else if (++tries > 50) {
        clearInterval(timer);
        setError("No cargó el script de Google. Revisá la conexión o un bloqueador.");
      }
    }, 200);
    return () => clearInterval(timer);
  }, []);

  // Avisa un poco antes de que venza la sesión de Google (dura 1 hora).
  useEffect(() => {
    if (!token || token.expires === Infinity) return;
    const ms = token.expires - Date.now() - 30_000;
    const timer = setTimeout(() => setToken(null), Math.max(ms, 0));
    return () => clearTimeout(timer);
  }, [token]);

  const signIn = useCallback(() => client?.requestAccessToken({ prompt: token ? "" : undefined }), [client, token]);
  const expire = useCallback(() => {
    sessionStorage.removeItem(STORE);
    setToken(null);
  }, []);
  const signOut = useCallback(() => {
    if (token && !DEMO) window.google?.accounts.oauth2.revoke(token.value);
    expire();
  }, [token, expire]);

  const value = useMemo(() => ({ token: token?.value ?? null, signIn, signOut, expire, error }), [token, signIn, signOut, expire, error]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth fuera de AuthProvider");
  return ctx;
}

export const authReady = () => DEMO || Boolean(GOOGLE_CLIENT_ID);
