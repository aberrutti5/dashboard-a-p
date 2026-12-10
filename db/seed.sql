-- Datos iniciales. Solo se cargan si la tabla está vacía, así no duplica nada.

insert into projects (slug, name, description, color, drive_folder_id, context_file_name)
select * from (values
  ('paginas-web', 'Páginas web', 'Venta de páginas web a comercios locales. Cotizador interactivo y prospección.', '#0b7a85',
   '1LTEOhLEE_Ju78jINkPxXWW6dcyaQ-_JA', 'CONTEXTO-proyecto-paginas-web.md'),
  ('roblox', 'Juego de Roblox', 'Ragdoll Bowling y flujo semanal de ideas con IA.', '#6a3fb5',
   '10Z9V210C-YLHU3llh3uWoNkGmwiIxj7T', 'CONTEXTO-proyecto-roblox.md'),
  ('dashboard', 'Dashboard', 'Este tablero: tareas, respuestas del form y configuración.', '#173f5f', null, null)
) as v(slug, name, description, color, drive_folder_id, context_file_name)
where not exists (select 1 from projects);

-- Tareas iniciales sacadas de los pendientes del contexto de páginas web (10/12/2026). Sin asignar.
insert into tasks (project_id, title, notes, priority)
select p.id, v.title, v.notes, v.priority
from (values
  ('paginas-web', 'Decidir el número de WhatsApp del proyecto', 'Propuesta: número dedicado en WhatsApp Business. Activa el botón «Iniciar contacto» del cotizador.', 1),
  ('paginas-web', 'Crear el correo del proyecto', 'Lo toma Pancho según el contexto (Pendientes de contacto, 8D).', 1),
  ('paginas-web', 'Publicar el cotizador con un link público', 'Vercel bloqueó el despliegue de 03fe407. Revisar también el plan: Hobby no permite uso comercial.', 1),
  ('paginas-web', 'Elegir proveedor de hosting para clientes', 'Cloudflare Pages o Netlify permiten uso comercial gratis (sección 8E, punto 2).', 1),
  ('paginas-web', 'Foto de Agustín y Francisco junto a «Iniciar contacto»', 'Faltan las fotos y definir la ciudad que se muestra (sección 8E).', 2),
  ('paginas-web', 'Decidir garantía o boceto antes de cobrar', 'Objeción «¿y si no me gusta?» (sección 8E, punto 3).', 2),
  ('paginas-web', 'Definir medios de pago, pesos y factura', 'Sección 8E, punto 7.', 2),
  ('paginas-web', 'Contactar las 8 peluquerías de Pocitos que califican', 'Lista en paginas-web/prospectos/peluquerias-pocitos-2026-12-10.md.', 2),
  ('paginas-web', 'Hacer 2–3 páginas de muestra para el portfolio', 'Una por tipo (sección 7, punto 3).', 3),
  ('dashboard', 'Configurar Neon, Google y Vercel para el dashboard', 'Seguir SETUP.md.', 1),
  ('dashboard', 'Siguiente versión: prospectos y precios editables', 'Las tablas ya están creadas (prospects, settings).', 3)
) as v(slug, title, notes, priority)
join projects p on p.slug = v.slug
where not exists (select 1 from tasks);
