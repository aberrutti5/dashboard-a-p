import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { DEMO } from "./config";

const SESSION_STORE = "dap-session"; // Sesión con contraseña: dura 30 días (localStorage).

type Auth = {
  /** Token de la sesión para la API. */
  token: string | null;
  signInPassword: (member: string, password: string) => Promise<void>;
  signOut: () => void;
  /** La API respondió 401: hay que volver a entrar. */
  expire: () => void;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<string | null>(() => (DEMO ? "demo" : localStorage.getItem(SESSION_STORE)));

  const signInPassword = useCallback(async (member: string, password: string) => {
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ member, password }),
    });
    const data = (await r.json().catch(() => ({}))) as { token?: string; error?: string };
    if (!r.ok || !data.token) throw new Error(data.error ?? `Error ${r.status}`);
    localStorage.setItem(SESSION_STORE, data.token);
    setSession(data.token);
  }, []);

  const expire = useCallback(() => {
    localStorage.removeItem(SESSION_STORE);
    setSession(null);
  }, []);

  const signOut = useCallback(() => {
    if (!DEMO && session) void fetch("/api/login", { method: "DELETE", headers: { Authorization: `Bearer ${session}` } });
    expire();
  }, [session, expire]);

  const value = useMemo<Auth>(() => ({ token: session, signInPassword, signOut, expire }), [session, signInPassword, signOut, expire]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth fuera de AuthProvider");
  return ctx;
}
