# Cómo poner en marcha el dashboard

Son cinco pasos. Los hace una sola persona (Agustín); Pancho solo necesita entrar con su Gmail al final.

## 1. Base de datos (Neon)

1. En [console.neon.tech](https://console.neon.tech) crear un proyecto nuevo, por ejemplo `dashboard-a-p` (plan gratis).
2. En **Connect**, copiar la *connection string* con **Connection pooling** activado.
3. Copiar `.env.example` a `.env.local` y pegarla en `DATABASE_URL`.
4. Crear las tablas y cargar los proyectos y tareas iniciales:

   ```powershell
   npm run db:migrate
   ```

   Se puede volver a correr: no borra ni duplica nada.

## 2. Drive (cuenta de servicio de Google Cloud)

El dashboard lee Drive desde el servidor, con una cuenta de servicio. Nadie tiene que entrar con Google.

1. En [console.cloud.google.com](https://console.cloud.google.com), proyecto `dashboard-a-p`: **APIs y servicios → Biblioteca**, habilitar **Google Drive API**.
2. **IAM y administración → Cuentas de servicio**: la cuenta es `dashboard-drive@dashboard-a-p.iam.gserviceaccount.com` (sin roles en el proyecto).
3. En Drive, compartir la carpeta **«ideas»** con ese email como **Lector**. Solo ve lo que hay adentro de esa carpeta.
4. En la cuenta de servicio: **Claves → Agregar clave → Crear clave nueva → JSON**. Se descarga un archivo.
5. En Vercel, variable **`GOOGLE_SERVICE_ACCOUNT`** (tipo **Secret**, Production) con el contenido completo de ese archivo. Después **Redeploy**. Borrar el archivo descargado.

### Proyectos nuevos

Cada archivo `CONTEXTO-….md` dentro de «ideas» (en la raíz o en una subcarpeta) es un proyecto: aparece solo en el menú, en el inicio con sus últimas decisiones y con su página de contexto.

- Ejemplo: carpeta `app-turnos` con `CONTEXTO-proyecto-app-turnos.md` adentro → «App turnos».
- El nombre sale del archivo. Para ponerle tildes, agregarlo en `LABELS` de `api/_lib/contexts.ts`.
- Una carpeta sin `CONTEXTO-….md` no aparece.
- Si hay dos archivos con el mismo nombre, se muestra el más reciente con un aviso.

## 3. Publicar (Vercel)

1. En Vercel: **Add New → Project** e importar `aberrutti5/dashboard-a-p`. Vercel detecta Vite solo.
2. En **Settings → Environment Variables** cargar todas las variables de `.env.example` con sus valores reales:
   - `DATABASE_URL`, `GOOGLE_SERVICE_ACCOUNT`
   - `TEAM` = `agustin=<gmail de Agustín>,pancho=<gmail de Pancho>`
   - `LEADS_ALLOWED_ORIGINS` = la URL pública del cotizador (sin barra final)
   - `VITE_FORM_URL` = la misma URL, para mostrarla en el inicio (puede quedar vacía)
3. Volver a desplegar para que tome las variables.

> Ojo: el plan gratis de Vercel (Hobby) es para uso no comercial. Para una herramienta interna de dos personas suele alcanzar, pero si el proyecto empieza a facturar conviene pasar a Pro o mover el sitio (ver sección 8E del contexto de páginas web).

## 4. Probar en la PC

- **Solo la interfaz, con datos de ejemplo** (sin Drive ni base):

  ```powershell
  npm run dev
  ```

  y abrir `http://localhost:5173/?demo`.

- **Todo junto, con la API y la base real**: `npm i -g vercel`, `vercel link` y después:

  ```powershell
  npm run dev:full
  ```

  Abre en `http://localhost:3000`.

## 5. Conectar el cotizador

En el `index.html` del cotizador, completar:

```js
const DASHBOARD_LEADS_URL = "https://<url-del-dashboard>/api/leads";
```

Con la constante vacía, el cotizador no manda nada. Cuando alguien llega al presupuesto, se manda una fila a **Respuestas del form** con el rubro, las respuestas, el paquete y el total. Si la misma persona vuelve a abrir el mismo presupuesto, no se duplica.

La URL del cotizador tiene que estar en `LEADS_ALLOWED_ORIGINS`: si no, el dashboard rechaza el envío.

## Entrar (contraseña por persona)

Se entra eligiendo **Agustín** o **Pancho** y escribiendo la contraseña de esa persona.

- La contraseña inicial de los dos es `0000` (o el valor de `DASHBOARD_PASSWORD` en Vercel, si se carga).
- Cada uno la cambia en **Ajustes** una vez adentro. Se guarda con hash (scrypt) en la tabla `member_passwords`.
- Mientras alguien use la inicial, el dashboard muestra un aviso arriba.
- La sesión dura 30 días en ese navegador.

## Qué hay en la base

| Tabla | Para qué | En la interfaz |
|---|---|---|
| `projects` | Páginas web, Roblox, Dashboard | Sí (filtros y etiquetas) |
| `tasks` | Tareas, responsable, prioridad y fecha | Sí |
| `leads` | Respuestas del cotizador y su seguimiento | Sí |
| `prospects` | Negocios a contactar (ej. peluquerías de Pocitos) | Próxima versión |
| `settings` | Configuración editable, como los precios del cotizador | Próxima versión |
