-- Esquema de Supabase para la versión web (Netlify) del Asistente de cotización Solmei.
-- Solo entran usuarios con sesión y correo @solmeiautomation.com. Los altas de usuarios se hacen en
-- Authentication > Users (con el registro público desactivado).

create or replace function public.es_solmei() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((auth.jwt() ->> 'email') ilike '%@solmeiautomation.com', false)
$$;
revoke all on function public.es_solmei() from public, anon;
grant execute on function public.es_solmei() to authenticated;

-- Documentos de la app (mismo modelo que la db de Claude): levantamientos, config, fotos, audios, catálogos.
create table if not exists public.docs (
  col text not null,
  id text not null,
  data jsonb not null,
  lev_id text generated always as (data ->> 'levId') stored,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (col, id)
);
create index if not exists docs_lev_idx on public.docs (col, lev_id);
alter table public.docs enable row level security;
create policy docs_leer on public.docs for select to authenticated using ((select public.es_solmei()));
create policy docs_crear on public.docs for insert to authenticated with check ((select public.es_solmei()));
create policy docs_editar on public.docs for update to authenticated using ((select public.es_solmei())) with check ((select public.es_solmei()));
create policy docs_borrar on public.docs for delete to authenticated using ((select public.es_solmei()));

create or replace function public.docs_tocar() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;
drop trigger if exists docs_tocar on public.docs;
create trigger docs_tocar before update on public.docs for each row execute function public.docs_tocar();

-- Archivos de datos reales (base de precios, clientes, plantillas), en partes de texto base64.
create table if not exists public.archivos (
  nombre text not null,
  parte int not null,
  contenido text not null,
  primary key (nombre, parte)
);
alter table public.archivos enable row level security;
create policy archivos_leer on public.archivos for select to authenticated using ((select public.es_solmei()));

-- Cambios en vivo para la lista de levantamientos, configuración y catálogos.
alter publication supabase_realtime add table public.docs;
