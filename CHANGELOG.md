# Versiones del dashboard

La versión está en `package.json` (`"version"`) y se ve en **Ajustes**, arriba a la derecha. En cada cambio que se publique:

- Arreglo o ajuste chico: subir el último número (1.0.0 → 1.0.1, se muestra «1.0.1»).
- Algo nuevo: subir el del medio (1.0.x → 1.1.0, se muestra «1.1»).
- Agregar una línea acá, arriba de todo, con la fecha.

## 1.5.1 — 12/12/2026

- La animación de entrada pasa a ser minimalista y en diagonal: una línea fina de orilla, dos más tenues detrás y un velo de agua muy suave, que entran desde la esquina, llegan cerca del centro y se retiran.

## 1.5 — 12/12/2026

- Olas de entrada: al entrar o recargar el dashboard (y al iniciar sesión), unas olas suben desde abajo por detrás del contenido, rompen en la orilla y se retiran en unos 4 segundos. No tapan nada ni bloquean clics. Con «reducir movimiento» activado en el sistema no aparecen.

## 1.4.2 — 12/12/2026

- Arreglo: en las tarjetas de tareas, «Sin asignar» (y los nombres) se partían en dos líneas y quedaban desalineados con el punto de prioridad. La línea de tiempo de los contextos usaba la misma clase para sus círculos; ahora tiene la suya.

## 1.4.1 — 12/12/2026

- Inicio reordenado: «Tus tareas» arriba de todo; «Cotizador / form» y «Accesos» pasan al final.

## 1.4 — 12/12/2026

- «Lo último de los contextos» en Inicio, más vistoso: cada proyecto tiene una tarjeta con su color, una línea de tiempo con las 5 entradas más nuevas («Hoy», «Ayer», «Hace 3 días»), quién la hizo y de qué sección es. Las tarjetas y las entradas entran animadas.
- Lo que cambió desde tu última visita aparece con la marca «Nuevo» (se recuerda en cada navegador). Con «reducir movimiento» activado en el sistema, no hay animaciones.

## 1.3 — 12/12/2026

- Modo claro u oscuro: selector abajo en el menú (Automático, Claro, Oscuro). Automático sigue al sistema. La elección se guarda en cada navegador.

## 1.2.1 — 12/12/2026

- El tablero se actualiza solo: cada minuto con la pestaña a la vista, al volver a la pestaña y al recuperar la conexión. Drive, cada 5 minutos.
- Arreglo: después de un rato sin conexión o con la PC suspendida, la app ya no queda en la pantalla de login ni borra las tareas. Las lecturas que fallan se reintentan solas, una actualización fallida conserva lo que ya se veía y, si no hay servidor, aparece «Reconectando…» hasta que vuelve.

## 1.2 — 11/12/2026

- Crear un proyecto desde una tarea: en el selector de proyecto (al agregar o al editar una tarea) está «+ Nuevo proyecto…». Se le pone nombre y, si se quiere, un contexto de Drive; puede quedar sin contexto.
- En Tareas, al filtrar por un proyecto que tiene contexto aparece «Ver contexto».
- La API acepta el contexto al crear o editar un proyecto (ver `IA.md`).

## 1.1 — 11/12/2026

- «Lo último de los contextos» ya no lee solo la tabla de decisiones: junta todas las entradas con fecha del archivo (filas de tablas y viñetas, en cualquier sección), muestra las más nuevas y dice de qué sección es cada una.

## 1.0.1 — 11/12/2026

- Arreglo: el inicio decía «No hay ningún CONTEXTO-….md en «ideas»». Ahora los contextos se buscan recorriendo «ideas» y sus subcarpetas, y aparecen aunque se acaben de subir.

## 1.0 — 11/12/2026

Primera versión:

- Tareas por proyecto y por persona (tablero con estados, prioridad y fecha).
- Respuestas del cotizador / form, con seguimiento.
- Contextos de Drive: cada `CONTEXTO-….md` dentro de «ideas» aparece solo como proyecto.
- Login con contraseña por persona (inicial 0000), cambiable en Ajustes.
- Claves de API para que la IA de cada uno (Claude, Codex) maneje las tareas.
