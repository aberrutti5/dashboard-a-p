import { createContext, useContext } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useResource } from "./api";
import { authReady, useAuth } from "./auth";
import { CONTEXTS, DEMO } from "./config";
import ContextPage from "./pages/Context";
import Home from "./pages/Home";
import Leads from "./pages/Leads";
import Login from "./pages/Login";
import Tasks from "./pages/Tasks";
import { personName, type Me } from "./types";

const MeContext = createContext<Me | null>(null);
export const useMe = () => useContext(MeContext)!;

export default function App() {
  const { token } = useAuth();
  if (!authReady() || !token) return <Login />;
  return <Shell />;
}

function Shell() {
  const { signOut } = useAuth();
  const me = useResource<Me>("me");

  if (me.error) {
    return (
      <Login
        message={me.error}
        action={
          <button className="btn" onClick={signOut}>
            Entrar con otra cuenta
          </button>
        }
      />
    );
  }
  if (!me.data) return <div className="center muted">Cargando…</div>;

  return (
    <MeContext.Provider value={me.data}>
      <div className="layout">
        <aside className="sidebar">
          <div className="brand">
            <span className="logo">AP</span>
            <div>
              <strong>Dashboard</strong>
              <small>Agustín y Pancho</small>
            </div>
          </div>
          <nav>
            <NavLink to="/" end>Inicio</NavLink>
            <NavLink to="/tareas">Tareas</NavLink>
            <NavLink to="/respuestas">Respuestas del form</NavLink>
            <span className="nav-label">Contextos</span>
            {CONTEXTS.map((c) => (
              <NavLink key={c.key} to={`/contexto/${c.key}`}>{c.label}</NavLink>
            ))}
          </nav>
          <div className="sidebar-foot">
            {DEMO && <span className="pill warn">Modo demo</span>}
            <span>{personName(me.data.me.id)}</span>
            <button className="link" onClick={signOut}>Salir</button>
          </div>
        </aside>
        <main className="main">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/tareas" element={<Tasks />} />
            <Route path="/respuestas" element={<Leads />} />
            <Route path="/contexto/:key" element={<ContextPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </MeContext.Provider>
  );
}
