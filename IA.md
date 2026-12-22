# Dashboard: instrucciones para la IA (tareas y prospectos)

Estas instrucciones son para Claude Code, Codex o cualquier IA que maneje las tareas de Agustín y Pancho en https://dashboard-a-p.vercel.app.

## Acceso

- La clave está en la variable de entorno `DASHBOARD_TOKEN` (empieza con `dap_`). **Nunca la escribas en archivos, commits ni mensajes.** Si no está, pedile al usuario que cree una en **Ajustes → Claves para tu IA**.
- Cada pedido lleva el header `Authorization: Bearer $DASHBOARD_TOKEN`.
- Lo que hagas queda a nombre del dueño de la clave (`created_by`).
- Base: `https://dashboard-a-p.vercel.app/api`

## Datos

Personas (`assignee`): `agustin`, `pancho`, `ambos` (de los dos) o `null` (sin asignar). `ambos` es para tareas y objetivos.

| Campo | Valores |
|---|---|
| `title` | Texto, 1 a 200 caracteres (obligatorio al crear) |
| `notes` | Texto libre, hasta 4000 caracteres |
| `status` | `pendiente`, `en_curso`, `hecha` |
| `assignee` | `agustin`, `pancho`, `ambos` o `null` |
| `priority` | `1` alta, `2` media (por defecto), `3` baja |
| `due_date` | `AAAA-MM-DD` o `null` |
| `project_id` | Id de `GET /api/projects`, o `null` |

## Endpoints

| Qué | Pedido |
|---|---|
| Quién soy y el equipo | `GET /api/me` |
| Proyectos (para `project_id`) | `GET /api/projects` |
| Crear proyecto | `POST /api/projects` con JSON: `name` (obligatorio) y, si tiene contexto, `context_file_name` (un `CONTEXTO-….md` de «ideas») y `drive_folder_id`. Sin esos dos queda sin contexto. Antes de crear uno, fijate que no exista ya con `GET /api/projects`. |
| Listar tareas | `GET /api/tasks` (filtros opcionales: `?assignee=pancho` (trae también las de `ambos`), `?assignee=ambos`, `?assignee=none`, `?status=pendiente`, `?project_id=1`). Vienen en el orden del tablero (`position`, menor = más arriba) y sin las archivadas; `?archived=1` trae solo las archivadas |
| Crear | `POST /api/tasks` con JSON |
| Editar | `PATCH /api/tasks` con JSON: `id` y solo los campos a cambiar |
| Archivar / desarchivar | `PATCH /api/tasks` con `{"id":12,"archived":true}` (o `false`); varias: `{"ids":[12,13],"archived":true}`. Sale del tablero y de Inicio pero no se borra |
| Cambiar el orden | `PATCH /api/tasks` con `{"id":12,"position":1500}`: queda entre las que tienen 1000 y 2000. Las nuevas van arriba de todo |
| Borrar | `DELETE /api/tasks?id=12` |

Las respuestas son JSON. Si algo falla vuelve `{ "error": "…" }` con el código HTTP.

## Ejemplos (bash / Git Bash)

```bash
API=https://dashboard-a-p.vercel.app/api
AUTH="Authorization: Bearer $DASHBOARD_TOKEN"

# Tareas pendientes de Pancho
curl -s -H "$AUTH" "$API/tasks?assignee=pancho&status=pendiente"

# Crear una tarea para Pancho
curl -s -H "$AUTH" -H "Content-Type: application/json" -X POST "$API/tasks" \
  -d '{"title":"Llamar a las peluquerías de Pocitos","assignee":"pancho","priority":1,"due_date":"2026-12-18","project_id":1}'

# Marcarla en curso
curl -s -H "$AUTH" -H "Content-Type: application/json" -X PATCH "$API/tasks" -d '{"id":12,"status":"en_curso"}'

# Borrarla
curl -s -H "$AUTH" -X DELETE "$API/tasks?id=12"
```

## Ejemplos (PowerShell)

```powershell
$api = "https://dashboard-a-p.vercel.app/api"
$h = @{ Authorization = "Bearer $env:DASHBOARD_TOKEN" }

Invoke-RestMethod "$api/tasks?assignee=agustin" -Headers $h

$body = @{ title = "Revisar el cotizador"; assignee = "agustin"; priority = 2 } | ConvertTo-Json
Invoke-RestMethod "$api/tasks" -Method Post -Headers $h -ContentType "application/json; charset=utf-8" -Body ([Text.Encoding]::UTF8.GetBytes($body))

$body = @{ id = 12; status = "hecha" } | ConvertTo-Json
Invoke-RestMethod "$api/tasks" -Method Patch -Headers $h -ContentType "application/json; charset=utf-8" -Body ([Text.Encoding]::UTF8.GetBytes($body))

Invoke-RestMethod "$api/tasks?id=12" -Method Delete -Headers $h
```

## Objetivos

Metas con número y fecha, que se ven en Inicio y en **Objetivos** (ej.: «Contactar 10 personas esta semana», hasta el viernes).

| Campo | Valores |
|---|---|
| `title` | Texto, 1 a 200 caracteres (obligatorio al crear) |
| `target` | Meta numérica (`10`) o `null` (objetivo sin número: se cumple o no) |
| `metric` | `""` (el avance se carga a mano, en `progress`) o `contactados` (cuenta solo los prospectos marcados como contactados entre `start_date` y `due_date`) |
| `progress` | Avance a mano (solo si `metric` es `""`). En `PATCH`, `add: 1` o `add: -1` suma o resta uno |
| `start_date` | `AAAA-MM-DD`; por defecto, hoy |
| `due_date` | `AAAA-MM-DD` o `null` |
| `assignee` | `agustin`, `pancho`, `ambos` o `null` |
| `status` | `activo`, `cumplido`, `no_cumplido` |
| `current` | Solo lectura: el avance real (el contado o el cargado a mano) |

`GET /api/goals` (`?status=activo` para los en curso), `POST /api/goals`, `PATCH /api/goals` (`id` y los campos a cambiar), `DELETE /api/goals?id=3`.

## Prospectos (negocios para contactar)

Sirve para cargar negocios automáticamente, por ejemplo después de revisar Google Maps con Claude en Chrome, desde un script o desde otra herramienta. **Nunca envíes mensajes a los negocios:** solo cargalos. El envío lo hace una persona desde el dashboard.

| Qué | Pedido |
|---|---|
| Listar | `GET /api/prospects` (filtros: `?status=por_contactar`, `?due=1` = los que tienen contacto pendiente hoy o antes) |
| Cargar uno | `POST /api/prospects` con JSON (al menos `name`) |
| Cargar varios | `POST /api/prospects` con `{ "source_detail": "…", "items": [ {…}, {…} ] }` (hasta 200). Devuelve `created` y `skipped` (repetidos) |
| Editar | `PATCH /api/prospects` con `id` y los campos a cambiar |
| Borrar | `DELETE /api/prospects?id=12` |
| Plantillas de mensaje | `GET /api/prospects?templates=1` |
| Dónde está cada uno (para la ruta de la fase 2) | `GET /api/prospects?locate=3,7,12` → `[{ "id": 3, "location": { "lat": -34.8, "lng": -55.9, "by": "direccion" } }]`. Sin Google: usa las coordenadas del link de Maps (`by: "maps"`) o busca la dirección en OpenStreetMap (`"direccion"`, o `"zona"` si solo encontró la zona: aproximado). `null` = no se encontró. Busca pocos por pedido: los que traen `"later": true` se piden de nuevo. Lo encontrado se guarda en `details.location` |
| Marcar a mano dónde está | `PATCH /api/prospects` con `{ "id": 12, "action": "ubicar", "lat": -34.8, "lng": -55.9 }` |
| Qué se puede ofrecer (lista compartida) | `GET /api/prospects?offers=1`; reemplazarla con `PUT /api/prospects` y `{ "offers": ["Página web", …] }` |

Campos: `name`, `category` (rubro), `zone`, `address`, `phone`, `instagram` (sin @), `email`, `website`, `maps_url`, `rating` (0 a 5), `reviews` (cantidad), `lang` (`es`/`en`), `notes`, y además:

| Campo | Valores |
|---|---|
| `web_status` | `sin_web`, `web_rota`, `solo_redes` (solo Instagram/Facebook), `link_whatsapp`, `web_floja`, `tiene_web` o `""` (sin revisar) |
| `channel` | `whatsapp` (celular, en Uruguay empieza con 09), `instagram`, `email`, `en_persona` o `""` |
| `angle` | Una frase sobre qué le falta, en la voz de quien escribe: «Vi que Verlet tiene 4,9 estrellas en Google, pero no tiene página web.» Va en el mensaje |
| `message` | Primer mensaje completo, solo si querés reemplazar la plantilla |
| `source` | `ia` (por defecto con una clave de API), `manual`, `importado`, `places_api`, `cotizador` u `otro` |
| `source_detail` | De dónde salió: herramienta y búsqueda, ej. `Claude en Chrome · peluquerías en Pocitos` |
| `status` | `por_contactar` (por defecto), `contactado`, `respondio`, `interesado`, `cliente`, `descartado` |
| `boceto_url` | Link `https://` al boceto propio, hecho a mano para ese negocio. Es el primer check de la entrega. `/m/<mockup_code>` lleva ahí. Se carga con `PATCH {"id": 12, "boceto_url": "https://…"}` |
| `bocetos` | Todas las opciones de boceto (links `https://`, hasta 10). `boceto_url` es la elegida. `/m/<mockup_code>/2` abre siempre la opción 2 de la lista, sea o no la elegida. Para sumar una sin elegirla: `PATCH {"id": 12, "add_boceto": "https://…"}`. Al cambiar `boceto_url`, el link nuevo también queda entre las opciones |
| `review` | Última revisión del boceto, en markdown (el `revision.md` completo que deja `/revisar`). Es el paso «Revisión» de la entrega. Se carga con `PATCH {"id": 12, "review": "# Revisión: …"}`; `review_at` se completa solo. Vacío la borra |
| `offers` | Qué ofrecerle, ej. `["Página web", "Chatbot de WhatsApp"]` (hasta 12). Segundo check de la entrega |
| `message_ready` | Solo en `PATCH`: `true` marca el mensaje como listo (tercer check), `false` lo desmarca. Se ve como `message_ready_at` |

**Fases** (las calcula el dashboard): 1 · Preparar entrega (`por_contactar` y falta alguno de los cinco pasos), 2 · Lista para entregar (`por_contactar` con los cinco), 3 · Contactado (cualquier otro estado salvo `descartado`).

**Los cinco pasos de la entrega, en orden:** 1 · canal (`channel` no vacío; decide si al final va un mensaje o un guion), 2 · boceto (`boceto_url`), 3 · revisión (`review` cargado y que su veredicto no sea «Rehacer»), 4 · qué ofrecerle (`offers`), 5 · mensaje o, si `channel` es `en_persona`, guion (`message_ready`). El guion propio va en `details.script` (si está vacío, el dashboard arma uno con sus datos). En email, el asunto lo arma el dashboard.

Los repetidos (mismo `maps_url`, mismo teléfono, o mismo nombre y zona) no se cargan. Quien carga queda en `created_by`.

**Datos para personalizar (`details`)**: cuanto más cargues, más personalizado sale el mensaje y el boceto (`/m/<mockup_code>`, se genera solo).

```json
"details": {
  "photos": ["https://lh3.googleusercontent.com/…"],
  "services": ["Cortes", "Color", "Balayage"],
  "hours": ["lunes a viernes: 10:00–19:00", "sábado: 9:00–14:00"],
  "reviews": [{ "author": "Lucía M.", "rating": 5, "text": "Excelente atención…", "when": "hace 2 semanas" }],
  "description": "Peluquería de autor en Pocitos",
  "summary": "Notas propias: qué destaca, qué le falta, detalles para el mensaje"
}
```

- `photos`: links `https://` directos a imágenes (las de la ficha de Google Maps sirven; las de Instagram vencen y no).
- `reviews`: textuales, de su ficha pública, con autor. Se usan para el ángulo («sus clientes destacan la atención») y en el boceto.
- Con `PATCH {"id": 12, "action": "google"}` el dashboard completa todo solo desde Google Places (si está configurada la clave).
- `angle` vacío = se arma solo con sus datos. Escribilo solo si tenés algo mejor y concreto.

```bash
curl -s -H "$AUTH" -H "Content-Type: application/json" -X POST "$API/prospects" -d '{
  "source_detail": "Claude en Chrome · peluquerías en Pocitos",
  "items": [
    {"name":"Verlet","category":"Peluquería","zone":"Pocitos","phone":"098 840 034","rating":4.9,"reviews":53,
     "web_status":"sin_web","channel":"whatsapp","angle":"Vi que Verlet tiene 4,9 estrellas en Google, pero no tiene página web."}
  ]}'
```

Al buscar negocios: califican los activos (buenas reseñas) sin web propia que funcione. Revisá la web que figure en Maps antes de poner `web_status`. Andá al ritmo de una persona, sin sacar datos en masa.

## Cómo trabajar

- Antes de crear, listá las tareas abiertas para no duplicar una que ya existe.
- Para borrar o cambiar varias tareas a la vez, mostrá primero cuáles son y pedí confirmación.
- «Para los dos» o «para ambos» → `assignee: "ambos"`.
- «Asignale a Pancho» → `assignee: "pancho"`; «para mí» → el `id` de `GET /api/me`.
- Fechas relativas («el viernes») → convertilas a `AAAA-MM-DD` según la fecha de hoy.
- Al terminar, contá qué tareas creaste o cambiaste, con su `id`.
