# Dashboard de Agustín y Pancho

Tablero interno para organizar los proyectos (páginas web, Roblox).

- **Inicio**: tareas abiertas, respuestas nuevas del cotizador, link público del form, accesos a Drive y GitHub, últimas decisiones de cada contexto y último movimiento en la carpeta «ideas».
- **Tareas**: tablero Pendiente / En curso / Hecha por proyecto y persona. Se arrastran entre columnas o se mueven con las flechas.
- **Respuestas del form**: cada presupuesto del cotizador, con estado de seguimiento, responsable y notas.
- **Contextos**: `CONTEXTO-proyecto-*.md` leído en el momento desde Drive (solo lectura).

Stack: Vite + React + TypeScript, funciones en `api/` sobre Vercel, Postgres en Neon y login con Google (solo los emails de `TEAM`). Drive se lee desde el navegador con el permiso de solo lectura de la sesión.

Puesta en marcha: [SETUP.md](SETUP.md).
