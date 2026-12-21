-- Esquema del dashboard. Se puede correr más de una vez: no borra datos.
-- Aplicar con: npm run db:migrate

create table if not exists projects (
  id          serial primary key,
  slug        text not null unique,
  name        text not null,
  description text not null default '',
  status      text not null default 'activo' check (status in ('activo', 'pausado', 'terminado')),
  color       text not null default '#173f5f',
  -- Carpeta de Drive y nombre del archivo de contexto del proyecto (se busca por nombre: el id cambia con cada subida).
  drive_folder_id   text,
  context_file_name text,
  created_at  timestamptz not null default now()
);

alter table projects add column if not exists icon text;

create table if not exists tasks (
  id          serial primary key,
  project_id  integer references projects(id) on delete set null,
  title       text not null check (length(title) between 1 and 200),
  notes       text not null default '',
  status      text not null default 'pendiente' check (status in ('pendiente', 'en_curso', 'hecha')),
  -- Id de persona de la variable TEAM (ej. 'agustin', 'pancho'). Null = sin asignar.
  assignee    text,
  priority    smallint not null default 2 check (priority between 1 and 3), -- 1 alta, 2 media, 3 baja
  due_date    date,
  created_by  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists tasks_project_idx on tasks (project_id);
-- Archivadas: no se ven en el tablero ni en Inicio (null = activa).
alter table tasks add column if not exists archived_at timestamptz;
-- Orden a mano dentro de cada columna (menor = más arriba). Es el mismo para los dos.
alter table tasks add column if not exists position double precision;
-- Las que no tienen orden (las de antes de que existiera) lo toman del orden que tenían.
update tasks t set position = s.n * 1000
  from (select id, row_number() over (order by status = 'hecha', priority, due_date nulls last, id desc) as n from tasks) s
  where t.id = s.id and t.position is null;

-- Respuestas del cotizador. Cada presupuesto que alguien ve llega como una fila.
create table if not exists leads (
  id            serial primary key,
  created_at    timestamptz not null default now(),
  business_name text not null default '',
  trade         text not null default '',
  lang          text not null default 'es',
  package_name  text not null default '',
  total_usd     numeric(10, 2),
  needs_quote   boolean not null default false,
  included      jsonb not null default '[]',
  pending       jsonb not null default '[]',
  answers       jsonb not null default '{}',
  -- Datos de contacto, para cuando el cotizador los pida (hoy no los pide).
  contact       jsonb,
  -- Id anónimo del navegador: sirve para ver si la misma persona cotizó varias veces.
  visitor_id    text,
  fingerprint   text,
  source_url    text,
  status        text not null default 'nuevo'
                check (status in ('nuevo', 'contactado', 'en_conversacion', 'ganado', 'perdido', 'descartado')),
  assignee      text,
  notes         text not null default '',
  updated_at    timestamptz not null default now()
);
create index if not exists leads_created_idx on leads (created_at desc);
-- Evita duplicados cuando el mismo navegador vuelve a abrir el mismo presupuesto.
create unique index if not exists leads_visitor_fp_idx on leads (visitor_id, fingerprint);

-- Preparado para la próxima versión: seguimiento de prospectos.
create table if not exists prospects (
  id           serial primary key,
  project_id   integer references projects(id) on delete set null,
  name         text not null,
  category     text not null default '',
  zone         text not null default '',
  phone        text not null default '',
  instagram    text not null default '',
  channel      text not null default '' check (channel in ('', 'whatsapp', 'email', 'instagram', 'en_persona')),
  angle        text not null default '',
  status       text not null default 'por_contactar'
               check (status in ('por_contactar', 'contactado', 'respondio', 'interesado', 'cliente', 'descartado')),
  assignee     text,
  next_followup date,
  notes        text not null default '',
  lead_id      integer references leads(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Prospectos (1.7): datos de Google Maps, estado de la web, mensaje propio y fechas de contacto.
alter table prospects add column if not exists rating         numeric(2, 1);
alter table prospects add column if not exists reviews        integer;
alter table prospects add column if not exists address        text not null default '';
alter table prospects add column if not exists maps_url       text not null default '';
alter table prospects add column if not exists website        text not null default '';
-- '' (sin revisar), sin_web, web_rota, solo_redes, link_whatsapp, web_floja, tiene_web
alter table prospects add column if not exists web_status     text not null default '';
alter table prospects add column if not exists email          text not null default '';
alter table prospects add column if not exists lang           text not null default 'es';
-- Primer mensaje escrito a mano para este negocio. Vacío = se usa la plantilla.
alter table prospects add column if not exists message        text not null default '';
alter table prospects add column if not exists contacted_at   timestamptz;
alter table prospects add column if not exists followed_up_at timestamptz;
-- Origen: cómo llegó (manual, ia, places_api, importado, cotizador…), de qué búsqueda o herramienta, y quién lo cargó.
alter table prospects add column if not exists source         text not null default 'manual';
alter table prospects add column if not exists source_detail  text not null default '';
alter table prospects add column if not exists created_by     text;
create index if not exists prospects_status_idx on prospects (status, next_followup);

-- Prospectos (1.9): datos ampliados y boceto público.
-- details: { photos: [url], services: [texto], reviews: [{author, rating, text, when}], hours: [texto], description, summary }
alter table prospects add column if not exists details          jsonb not null default '{}';
-- Id del lugar en Google (Places API), para completar datos y fotos.
alter table prospects add column if not exists place_id         text not null default '';
-- Código del boceto público: /m/<código>. Se genera solo, también para los que ya existían.
alter table prospects add column if not exists mockup_code      text not null default substr(md5(random()::text || clock_timestamp()::text), 1, 10);
alter table prospects add column if not exists mockup_views     integer not null default 0;
alter table prospects add column if not exists mockup_last_view timestamptz;
create unique index if not exists prospects_mockup_idx on prospects (mockup_code);

-- Prospectos (1.10): boceto propio, hecho a mano en la compu con su propio prompt (fase 2).
-- Vacío = todavía en fase 1 (sin boceto). Con link, /m/<código> lleva a ese boceto y cuenta la visita.
alter table prospects add column if not exists boceto_url       text not null default '';
alter table prospects add column if not exists boceto_at        timestamptz;

-- Prospectos (1.11): preparar la entrega. Qué ofrecerle (lista de textos) y cuándo quedó listo el mensaje.
alter table prospects add column if not exists offers           jsonb not null default '[]';
alter table prospects add column if not exists message_ready_at timestamptz;

-- Prospectos (1.12): varias opciones de boceto por negocio (links https). boceto_url es la elegida, la que va en el mensaje.
alter table prospects add column if not exists bocetos          jsonb not null default '[]';

-- Prospectos (1.23): la última revisión del boceto (el revision.md que deja /revisar), en markdown.
alter table prospects add column if not exists review           text not null default '';
alter table prospects add column if not exists review_at        timestamptz;

-- Objetivos (1.20): metas con número y fecha (ej. contactar 10 negocios antes del viernes 18).
-- metric: '' = el avance se carga a mano (progress); 'contactados' = cuenta solo los prospectos
-- marcados como contactados entre start_date y due_date (hora de Uruguay).
create table if not exists goals (
  id          serial primary key,
  project_id  integer references projects(id) on delete set null,
  title       text not null check (length(title) between 1 and 200),
  notes       text not null default '',
  target      integer check (target is null or target between 1 and 100000),
  progress    integer not null default 0 check (progress between 0 and 100000),
  metric      text not null default '' check (metric in ('', 'contactados')),
  start_date  date not null default (now() at time zone 'America/Montevideo')::date,
  due_date    date,
  assignee    text,
  status      text not null default 'activo' check (status in ('activo', 'cumplido', 'no_cumplido')),
  created_by  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Preparado para la próxima versión: configuración editable (ej. precios del cotizador).
create table if not exists settings (
  key        text primary key,
  value      jsonb not null,
  updated_by text,
  updated_at timestamptz not null default now()
);

-- Sesiones del login con contraseña. Se guarda solo el hash del token.
create table if not exists sessions (
  token_hash text primary key,
  member     text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- Contraseña de cada persona (scrypt con sal). Sin fila = todavía usa la contraseña inicial.
create table if not exists member_passwords (
  member     text primary key,
  hash       text not null,
  updated_at timestamptz not null default now()
);

-- Claves de API personales (para que la IA de cada uno maneje tareas). Se guarda solo el hash.
create table if not exists api_tokens (
  id           serial primary key,
  member       text not null,
  name         text not null,
  token_hash   text not null unique,
  hint         text not null,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);

-- Productos que podemos ofrecer (página Productos). Uso interno: el contenido vive solo en la base, no en el
-- repo (que es público). `data` tiene la forma del tipo Product de src/products.ts.
create table if not exists products (
  slug       text primary key,
  position   int not null default 0,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists studio_devices (
 id text primary key, digest text unique, seen timestamptz, active boolean not null default false, next_reset bigint
);
insert into studio_devices(id) values ('tower') on conflict do nothing;
create table if not exists studio_machine (
  id integer primary key check(id=1), seen timestamptz not null
);
alter table prospects add column if not exists boceto_engines jsonb not null default '{}';
alter table prospects add column if not exists variant_reviews jsonb not null default '{}';
create table if not exists studio_jobs (
  ticket serial primary key, prospect integer not null, name text not null, requester text not null,
  action text not null check(action in ('Generar','Regenerar','Revisar','Guion')),
  state text not null, stage text not null, created timestamptz default now(), finished timestamptz,
  lease text, beat timestamptz, locked boolean not null default false,
  previous integer unique, original_url text, original_script text
);
alter table studio_jobs add column if not exists route_input jsonb;
alter table studio_jobs add column if not exists route_result jsonb;
DO $$ BEGIN IF NOT EXISTS (select 1 from pg_constraint where conrelid='studio_jobs'::regclass and conname='studio_actions_v2') THEN ALTER TABLE studio_jobs DROP CONSTRAINT IF EXISTS studio_jobs_action_check, ADD CONSTRAINT studio_actions_v2 CHECK(action in ('Generar','Regenerar','Revisar','Guion','Ruta')); END IF; END $$;
alter table studio_jobs add column if not exists notes text not null default '';
alter table studio_jobs add column if not exists legacy_review boolean not null default false;
alter table studio_jobs add column if not exists pitch_offers jsonb;
create unique index if not exists studio_active on studio_jobs(prospect) where state in ('approval','queued','running');
create unique index if not exists studio_single on studio_jobs(state) where state='running';
ALTER TABLE studio_machine ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT false;

-- Varios proveedores de IA (Codex, Claude Code…): cada trabajo guarda con qué IA, modelo y equipo se ejecutó.
-- Los trabajos y equipos anteriores quedan como Codex. Un trabajo en ejecución por proveedor (antes, uno en total).
alter table studio_jobs add column if not exists provider text not null default 'codex';
alter table studio_jobs add column if not exists model text;
alter table studio_jobs add column if not exists effort text;
alter table studio_jobs add column if not exists device text;
alter table studio_devices add column if not exists provider text not null default 'codex';
alter table studio_devices add column if not exists owner text;
alter table studio_devices add column if not exists label text;
alter table studio_devices add column if not exists priority integer not null default 0;
alter table studio_devices add column if not exists caps jsonb;
update studio_devices set owner='pancho', label=case id when 'tower' then 'Torre' when 'laptop' then 'Laptop' else id end,
  priority=case id when 'tower' then 0 else 1 end where provider='codex' and owner is null;
create unique index if not exists studio_single_provider on studio_jobs(provider) where state='running';
drop index if exists studio_single;
-- Preferencias de cada persona (IA predeterminada, modelo y razonamiento).
create table if not exists member_prefs (
  member text primary key, prefs jsonb not null default '{}', updated_at timestamptz not null default now()
);
