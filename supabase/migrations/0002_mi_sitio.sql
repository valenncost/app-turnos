-- App de turnos · 0002
-- Mi sitio (logo, portada, color, galería, mapa, fotos del equipo, alias), gastos y panel en vivo.
-- Se puede correr más de una vez sin romper nada.

-- ===== Mi sitio: columnas nuevas =====
alter table businesses add column if not exists logo_url text;
alter table businesses add column if not exists cover_url text;
alter table businesses add column if not exists brand_color text;
alter table businesses add column if not exists gallery jsonb not null default '[]'::jsonb;
alter table businesses add column if not exists transfer_alias text;
alter table businesses add column if not exists lat double precision;
alter table businesses add column if not exists lng double precision;
-- tema, orden y visibilidad de secciones, composición y textos de la web pública
alter table businesses add column if not exists site jsonb not null default '{}'::jsonb;
alter table professionals add column if not exists photo_url text;

do $$ begin
  alter table businesses add constraint businesses_brand_color_hex
    check (brand_color is null or brand_color ~ '^#[0-9a-fA-F]{6}$');
exception when duplicate_object then null; end $$;

do $$ begin
  alter table businesses add constraint businesses_gallery_array
    check (case when jsonb_typeof(gallery) = 'array' then jsonb_array_length(gallery) <= 12 else false end);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table businesses add constraint businesses_site_objeto
    check (jsonb_typeof(site) = 'object' and pg_column_size(site) < 16384);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table businesses add constraint businesses_fotos_https
    check ((logo_url is null or logo_url ~ '^https://') and (cover_url is null or cover_url ~ '^https://'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table businesses add constraint businesses_transfer_alias_largo
    check (transfer_alias is null or char_length(transfer_alias) between 3 and 60);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table businesses add constraint businesses_coordenadas
    check ((lat is null and lng is null) or (lat between -90 and 90 and lng between -180 and 180));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table professionals add constraint professionals_photo_https
    check (photo_url is null or photo_url ~ '^https://');
exception when duplicate_object then null; end $$;

-- ===== Web pública: lo que ve el cliente (suma las columnas nuevas) =====
create or replace function public_business(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', b.id, 'name', b.name, 'slug', b.slug, 'rubro', b.rubro, 'address', b.address,
    'whatsapp', b.whatsapp, 'instagram', b.instagram, 'description', b.description,
    'require_email', b.require_email, 'require_phone', b.require_phone, 'days_ahead', b.days_ahead,
    'logo_url', b.logo_url, 'cover_url', b.cover_url, 'brand_color', b.brand_color, 'gallery', b.gallery,
    'transfer_alias', b.transfer_alias, 'lat', b.lat, 'lng', b.lng, 'site', b.site,
    'services', coalesce((select json_agg(json_build_object('id',s.id,'name',s.name,'price',s.price,'duration_min',s.duration_min) order by s.sort, s.created_at)
                 from services s where s.business_id = b.id and s.active), '[]'::json),
    'professionals', coalesce((select json_agg(json_build_object('id',p.id,'name',p.name,'photo_url',p.photo_url) order by p.sort, p.created_at)
                 from professionals p where p.business_id = b.id and p.active), '[]'::json),
    'hours', coalesce((select json_agg(json_build_object('weekday',h.weekday,'opens',h.opens,'closes',h.closes) order by h.weekday, h.opens)
                 from business_hours h where h.business_id = b.id), '[]'::json)
  ) from businesses b where b.slug = p_slug;
$$;
revoke all on function public_business(text) from public;
grant execute on function public_business(text) to anon, authenticated;

-- ===== Storage: fotos de cada sitio =====
-- Bucket público "sitios". Las fotos van en <business_id>/... y se leen por link público.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sitios', 'sitios', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ¿quien está logueado es miembro del negocio dueño de este archivo?
-- (la primera carpeta de la ruta es el id del negocio; si no es un uuid, no pasa)
create or replace function sitio_editable(object_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare bid uuid;
begin
  begin
    bid := split_part(object_name, '/', 1)::uuid;
  exception when others then
    return false;
  end;
  return is_member(bid);
end $$;
revoke all on function sitio_editable(text) from public, anon;
grant execute on function sitio_editable(text) to authenticated;

-- Leer por link público no necesita policy (el bucket es público).
-- El select de acá es solo para que los miembros puedan reemplazar y borrar sus archivos.
drop policy if exists sitios_select on storage.objects;
create policy sitios_select on storage.objects for select to authenticated
  using (bucket_id = 'sitios' and public.sitio_editable(name));
drop policy if exists sitios_insert on storage.objects;
create policy sitios_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'sitios' and public.sitio_editable(name));
drop policy if exists sitios_update on storage.objects;
create policy sitios_update on storage.objects for update to authenticated
  using (bucket_id = 'sitios' and public.sitio_editable(name))
  with check (bucket_id = 'sitios' and public.sitio_editable(name));
drop policy if exists sitios_delete on storage.objects;
create policy sitios_delete on storage.objects for delete to authenticated
  using (bucket_id = 'sitios' and public.sitio_editable(name));

-- ===== Gastos =====
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  concept text not null,
  category text not null default 'otros',
  spent_on date not null default current_date,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists expenses_business_spent on expenses(business_id, spent_on);

alter table expenses enable row level security;
drop policy if exists expenses_all on expenses;
create policy expenses_all on expenses for all using (is_member(business_id)) with check (is_member(business_id));

-- ===== Panel en vivo (Realtime) =====
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['appointments', 'payments', 'clients', 'blocks', 'expenses'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
