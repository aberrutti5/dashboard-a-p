import {JobProvider} from "./components/Jobs";
import { createContext, useContext } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useResource } from "./api";
import { useAuth } from "./auth";
import { Loading, RetryBadge } from "./components/Loading";
import { OndaMark } from "./components/OndaMark";
import { ShoreIntro } from "./components/ShoreIntro";
import { DEMO } from "./config";
import { ContextsProvider, useContexts } from "./contexts";
import ContextPage from "./pages/Context";
import Home from "./pages/Home";
import Leads from "./pages/Leads";
import Login from "./pages/Login";
import Prospects from "./pages/Prospects";
import Products, { ProductPage } from "./pages/Products";
import Settings from "./pages/Settings";
import Tasks from "./pages/Tasks";
import Goals from "./pages/Goals";
import { THEMES, useTheme, type Theme } from "./theme";
import { personName, type Me } from "./types";

const MeContext = createContext<(Me & { refreshMe: () => void }) | null>(null);
export const useMe = () => useContext(MeContext)!;

export default function App() {
  const { token } = useAuth();
  return (
    <>
      {/* Olas al entrar: al cargar la página y de nuevo al iniciar sesión. */}
      <ShoreIntro key={token ? "dentro" : "login"} />
      {token ? <Shell /> : <Login />}
      <RetryBadge />
    </>
  );
}

function Shell() {
  const { signOut } = useAuth();
  const me = useResource<Me>("me");

  // Sin respuesta del servidor (por ejemplo, al volver de la suspensión): se reintenta solo, sin pedir la contraseña.
  // Si la sesión venció de verdad, la API responde 401 y se vuelve al login.
  if (me.error && !me.data) {
    return (
      <div className="center">
        <div className="card reconnect">
          <h2>Reconectando…</h2>
          <p className="muted">{me.error}</p>
          <p className="muted small">Se vuelve a intentar solo cada pocos segundos.</p>
          <div className="row">
            <button className="btn primary" onClick={() => me.reload()}>Reintentar ahora</button>
            <button className="btn" onClick={signOut}>Entrar con otra cuenta</button>
          </div>
        </div>
      </div>
    );
  }
  if (!me.data) return <div className="center"><Loading /></div>;

  return (
    <MeContext.Provider value={{ ...me.data, refreshMe: () => void me.reload() }}>
    <ContextsProvider>
      <div className="layout">
        <aside className="sidebar">
          <div className="brand">
            <span className="logo"><OndaMark /></span>
            <div>
              <strong>Onda estudio</strong>
              <small>Agustín y Pancho</small>
            </div>
          </div>
          <nav>
            <NavLink to="/" end>Inicio</NavLink>
            <NavLink to="/objetivos">Objetivos</NavLink>
            <NavLink to="/tareas">Tareas</NavLink>
            <NavLink to="/prospectos">Prospectos</NavLink>
            <NavLink to="/productos">Productos</NavLink>
            <NavLink to="/respuestas">Respuestas del form</NavLink>
            <NavLink to="/ajustes">Ajustes</NavLink>
            <span className="nav-label">Contextos</span>
            <ContextLinks />
          </nav>
          <div className="sidebar-foot">
            {DEMO && <span className="pill warn">Modo demo</span>}
            <span>{personName(me.data.me.id)}</span>
            <button className="link" onClick={signOut}>Salir</button>
            <ThemeSelect />
          </div>
        </aside>
        <main className="main">
          {me.data.me.initialPassword && (
            <div className="banner">
              Todavía usás la contraseña inicial (0000). <NavLink to="/ajustes">Cambiala en Ajustes</NavLink>.
            </div>
          )}
          <JobProvider user={me.data.me.id}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/objetivos" element={<Goals />} />
            <Route path="/tareas" element={<Tasks />} />
            <Route path="/prospectos" element={<Prospects />} />
            <Route path="/respuestas" element={<Leads />} />
            <Route path="/productos" element={<Products />} />
            <Route path="/productos/:slug" element={<ProductPage />} />
            <Route path="/contexto/:key" element={<ContextPage />} />
            <Route path="/ajustes" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </JobProvider>
        </main>
      </div>
    </ContextsProvider>
    </MeContext.Provider>
  );
}

function ContextLinks() {
  const { data, loading, error } = useContexts();
  if (loading) return <span className="nav-hint">Leyendo Drive…</span>;
  if (error) return <span className="nav-hint" title={error}>Drive no disponible</span>;
  if (!data?.length) return <span className="nav-hint">Ninguno en «ideas»</span>;
  return (
    <>
      {data.map((c) => (
        <NavLink key={c.key} to={`/contexto/${c.key}`}>{c.label}</NavLink>
      ))}
    </>
  );
}

function ThemeSelect() {
  const { theme, choose } = useTheme();
  return (
    <select className="theme-select" value={theme} onChange={(e) => choose(e.target.value as Theme)} aria-label="Tema" title="Tema claro u oscuro">
      {THEMES.map((t) => <option key={t.id} value={t.id}>{t.id === "dark" ? "☾ " : t.id === "light" ? "☀ " : "◐ "}{t.label}</option>)}
    </select>
  );
}
