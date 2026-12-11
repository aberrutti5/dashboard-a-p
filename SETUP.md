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

## 2. Login con Google (Google Cloud)

1. En [console.cloud.google.com](https://console.cloud.google.com) crear un proyecto, por ejemplo `dashboard-a-p`.
2. **APIs y servicios → Biblioteca**: habilitar **Google Drive API**.
3. **Pantalla de consentimiento de OAuth**: tipo **Externo**, estado **En prueba**. En **Usuarios de prueba** agregar el Gmail de Agustín y el de Pancho. Permisos: `email`, `profile`, `openid` y `.../auth/drive.readonly`.
   - En modo prueba solo pueden entrar esos usuarios, que es justo lo que queremos. Google muestra un aviso de «app no verificada»: se acepta con «Continuar».
4. **Credenciales → Crear credenciales → ID de cliente de OAuth → Aplicación web**.
   - **Orígenes de JavaScript autorizados**: `http://localhost:3000` (para `vercel dev`) y la URL de Vercel del paso 3 (por ejemplo `https://dashboard-a-p.vercel.app`).
   - No hace falta URI de redirección.
5. Copiar el Client ID en `VITE_GOOGLE_CLIENT_ID` y en `GOOGLE_CLIENT_ID` de `.env.local`.

## 3. Publicar (Vercel)

1. En Vercel: **Add New → Project** e importar `aberrutti5/dashboard-a-p`. Vercel detecta Vite solo.
2. En **Settings → Environment Variables** cargar todas las variables de `.env.example` con sus valores reales:
   - `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`
   - `TEAM` = `agustin=<gmail de Agustín>,pancho=<gmail de Pancho>`
   - `LEADS_ALLOWED_ORIGINS` = la URL pública del cotizador (sin barra final)
   - `VITE_FORM_URL` = la misma URL, para mostrarla en el inicio (puede quedar vacía)
3. Volver a desplegar para que tome las variables. Agregar la URL final en los orígenes autorizados de Google (paso 2.4).

> Ojo: el plan gratis de Vercel (Hobby) es para uso no comercial. Para una herramienta interna de dos personas suele alcanzar, pero si el proyecto empieza a facturar conviene pasar a Pro o mover el sitio (ver sección 8E del contexto de páginas web).

## 4. Probar en la PC

- **Solo la interfaz, con datos de ejemplo** (sin Google ni base):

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

## Entrar sin Google (contraseña por persona)

Se entra eligiendo **Agustín** o **Pancho** y escribiendo la contraseña de esa persona.

- La contraseña inicial de los dos es `0000` (o el valor de `DASHBOARD_PASSWORD` en Vercel, si se carga).
- Cada uno la cambia en **Ajustes** una vez adentro. Se guarda con hash (scrypt) en la tabla `member_passwords`.
- Mientras alguien use la inicial, el dashboard muestra un aviso arriba.
- La sesión dura 30 días en ese navegador.

Google queda como opción, y hace falta solo para ver Drive (contextos y carpeta «ideas») dentro del dashboard.

## Qué hay en la base

| Tabla | Para qué | En la interfaz |
|---|---|---|
| `projects` | Páginas web, Roblox, Dashboard | Sí (filtros y etiquetas) |
| `tasks` | Tareas, responsable, prioridad y fecha | Sí |
| `leads` | Respuestas del cotizador y su seguimiento | Sí |
| `prospects` | Negocios a contactar (ej. peluquerías de Pocitos) | Próxima versión |
| `settings` | Configuración editable, como los precios del cotizador | Próxima versión |
