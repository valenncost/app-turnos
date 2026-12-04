-- App de turnos · esquema inicial (versión de prueba)
create extension if not exists btree_gist;

-- ===== Tipos =====
do $$ begin
  create type appointment_status as enum ('reservado','confirmado','completado','cancelado','no_asistio');
exception when duplicate_object then null; end $$;
do $$ begin
  create type payment_method as enum ('efectivo','transferencia','mixto');
exception when duplicate_object then null; end $$;
do $$ begin
  create type member_role as enum ('dueno','encargado','profesional');
exception when duplicate_object then null; end $$;

-- ===== Negocios =====
create table if not exists businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  rubro text not null default 'barberia',
  team_size text not null default 'solo',
  country text not null default 'AR',
  timezone text not null default 'America/Argentina/Buenos_Aires',
  address text,
  whatsapp text,
  instagram text,
  description text,
  -- reglas
  min_advance_minutes int not null default 60,
  days_ahead int not null default 14,
  slot_step_minutes int not null default 15,
  autoconfirm boolean not null default true,
  require_email boolean not null default false,
  require_phone boolean not null default true,
  block_if_debt boolean not null default false,
  cancel_limit_hours int not null default 2,
  created_at timestamptz not null default now()
);

create table if not exists members (
  business_id uuid not null references businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role member_role not null default 'dueno',
  primary key (business_id, user_id)
);

create table if not exists professionals (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  price numeric(12,2) not null default 0 check (price >= 0),
  duration_min int not null check (duration_min between 5 and 600),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- horario general del local: un tramo por día (weekday 0=domingo … 6=sábado)
create table if not exists business_hours (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  opens time not null,
  closes time not null check (closes > opens)
);

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists clients_business_phone on clients(business_id, phone);

create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  professional_id uuid not null references professionals(id) on delete cascade,
  service_id uuid references services(id) on delete set null,
  client_id uuid references clients(id) on delete set null,
  service_name text not null,
  price numeric(12,2) not null default 0,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  status appointment_status not null default 'reservado',
  notes text,
  source text not null default 'panel', -- panel | web
  manage_token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now(),
  constraint no_overlap exclude using gist (
    professional_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('reservado','confirmado','completado'))
);
create index if not exists appointments_business_start on appointments(business_id, starts_at);

create table if not exists blocks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  professional_id uuid references professionals(id) on delete cascade, -- null = todo el local
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  client_id uuid references clients(id) on delete set null,
  method payment_method not null,
  cash_amount numeric(12,2) not null default 0 check (cash_amount >= 0),
  transfer_amount numeric(12,2) not null default 0 check (transfer_amount >= 0),
  amount numeric(12,2) generated always as (cash_amount + transfer_amount) stored,
  concept text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists payments_business_created on payments(business_id, created_at);

-- ===== Helpers de acceso =====
create or replace function is_member(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members m where m.business_id = b and m.user_id = auth.uid());
$$;

-- al crear un negocio, el dueño queda como miembro
create or replace function on_business_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into members(business_id, user_id, role) values (new.id, new.owner_id, 'dueno')
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists trg_business_created on businesses;
create trigger trg_business_created after insert on businesses
for each row execute function on_business_created();

-- ===== RLS =====
alter table businesses enable row level security;
alter table members enable row level security;
alter table professionals enable row level security;
alter table services enable row level security;
alter table business_hours enable row level security;
alter table clients enable row level security;
alter table appointments enable row level security;
alter table blocks enable row level security;
alter table payments enable row level security;

drop policy if exists biz_select on businesses;
-- owner_id = auth.uid(): el insert del onboarding devuelve la fila (RETURNING) antes de que exista el miembro
create policy biz_select on businesses for select using (owner_id = auth.uid() or is_member(id));
drop policy if exists biz_insert on businesses;
create policy biz_insert on businesses for insert with check (owner_id = auth.uid());
drop policy if exists biz_update on businesses;
create policy biz_update on businesses for update using (is_member(id)) with check (is_member(id));

drop policy if exists mem_select on members;
create policy mem_select on members for select using (user_id = auth.uid() or is_member(business_id));

do $$
declare t text;
begin
  foreach t in array array['professionals','services','business_hours','clients','appointments','blocks','payments'] loop
    execute format('drop policy if exists %I_all on %I', t, t);
    execute format('create policy %I_all on %I for all using (is_member(business_id)) with check (is_member(business_id))', t, t);
  end loop;
end $$;

-- ===== Deuda del cliente =====
-- deuda = suma de precios de turnos completados - suma de pagos del cliente
create or replace function _client_debt(c uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select greatest(0,
    coalesce((select sum(a.price) from appointments a where a.client_id = c and a.status = 'completado'),0)
    - coalesce((select sum(p.amount) from payments p where p.client_id = c),0));
$$;
create or replace function client_debt(c uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from clients cl where cl.id = c and is_member(cl.business_id)) then _client_debt(c) end;
$$;

-- ===== Funciones públicas (web de reservas, sin login) =====
create or replace function public_business(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', b.id, 'name', b.name, 'slug', b.slug, 'rubro', b.rubro, 'address', b.address,
    'whatsapp', b.whatsapp, 'instagram', b.instagram, 'description', b.description,
    'require_email', b.require_email, 'require_phone', b.require_phone, 'days_ahead', b.days_ahead,
    'services', coalesce((select json_agg(json_build_object('id',s.id,'name',s.name,'price',s.price,'duration_min',s.duration_min) order by s.sort, s.created_at)
                 from services s where s.business_id = b.id and s.active), '[]'::json),
    'professionals', coalesce((select json_agg(json_build_object('id',p.id,'name',p.name) order by p.sort, p.created_at)
                 from professionals p where p.business_id = b.id and p.active), '[]'::json),
    'hours', coalesce((select json_agg(json_build_object('weekday',h.weekday,'opens',h.opens,'closes',h.closes) order by h.weekday)
                 from business_hours h where h.business_id = b.id), '[]'::json)
  ) from businesses b where b.slug = p_slug;
$$;

-- horarios libres para un servicio en un día (fecha local del negocio)
create or replace function public_slots(p_slug text, p_service uuid, p_professional uuid, p_date date)
returns table(professional_id uuid, starts_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  b businesses%rowtype;
  dur int;
begin
  select * into b from businesses where slug = p_slug;
  if not found then return; end if;
  select duration_min into dur from services where id = p_service and business_id = b.id and active;
  if dur is null then return; end if;
  if p_date < (now() at time zone b.timezone)::date or p_date > (now() at time zone b.timezone)::date + b.days_ahead then return; end if;

  return query
  with pros as (
    select p.id from professionals p
    where p.business_id = b.id and p.active and (p_professional is null or p.id = p_professional)
  ), hrs as (
    select h.opens, h.closes from business_hours h
    where h.business_id = b.id and h.weekday = extract(dow from p_date)::int
  ), cand as (
    select pr.id as pid,
           (g.t at time zone b.timezone) as st
    from pros pr cross join hrs
    cross join lateral generate_series((p_date + hrs.opens)::timestamp, (p_date + hrs.closes)::timestamp - make_interval(mins => dur), make_interval(mins => b.slot_step_minutes)) as g(t)
  )
  select c.pid, c.st from cand c
  where c.st >= now() + make_interval(mins => b.min_advance_minutes)
    and not exists (select 1 from appointments a where a.professional_id = c.pid
                    and a.status in ('reservado','confirmado','completado')
                    and tstzrange(a.starts_at, a.ends_at, '[)') && tstzrange(c.st, c.st + make_interval(mins => dur), '[)'))
    and not exists (select 1 from blocks k where k.business_id = b.id and (k.professional_id is null or k.professional_id = c.pid)
                    and tstzrange(k.starts_at, k.ends_at, '[)') && tstzrange(c.st, c.st + make_interval(mins => dur), '[)'))
  order by c.st, c.pid;
end $$;

-- reservar desde la web pública
create or replace function public_book(p_slug text, p_service uuid, p_professional uuid, p_starts_at timestamptz,
  p_name text, p_phone text, p_email text, p_notes text default null)
returns json
language plpgsql security definer set search_path = public as $$
declare
  b businesses%rowtype;
  s services%rowtype;
  pid uuid;
  cid uuid;
  ap appointments%rowtype;
begin
  select * into b from businesses where slug = p_slug;
  if not found then raise exception 'Negocio no encontrado'; end if;
  select * into s from services where id = p_service and business_id = b.id and active;
  if not found then raise exception 'Servicio no disponible'; end if;
  if coalesce(trim(p_name),'') = '' then raise exception 'Falta el nombre'; end if;
  if b.require_phone and coalesce(trim(p_phone),'') = '' then raise exception 'Falta el teléfono'; end if;
  if b.require_email and coalesce(trim(p_email),'') = '' then raise exception 'Falta el mail'; end if;

  -- el horario tiene que estar libre (si no eligió profesional, el primero libre)
  select sl.professional_id into pid from public_slots(p_slug, p_service, p_professional, (p_starts_at at time zone b.timezone)::date) sl
  where sl.starts_at = p_starts_at limit 1;
  if pid is null then raise exception 'Ese horario ya no está disponible'; end if;

  -- cliente: se reconoce por teléfono
  if coalesce(trim(p_phone),'') <> '' then
    select id into cid from clients where business_id = b.id and phone = trim(p_phone) limit 1;
  end if;
  if cid is null then
    insert into clients(business_id, name, phone, email) values (b.id, trim(p_name), nullif(trim(p_phone),''), nullif(trim(p_email),''))
    returning id into cid;
  end if;

  if b.block_if_debt and _client_debt(cid) > 0 then
    raise exception 'Tenés un saldo pendiente con %. Pasá por el local para saldarlo y volvé a reservar.', b.name;
  end if;

  insert into appointments(business_id, professional_id, service_id, client_id, service_name, price, starts_at, ends_at, status, notes, source)
  values (b.id, pid, s.id, cid, s.name, s.price, p_starts_at, p_starts_at + make_interval(mins => s.duration_min),
          case when b.autoconfirm then 'confirmado'::appointment_status else 'reservado'::appointment_status end, p_notes, 'web')
  returning * into ap;

  return json_build_object('token', ap.manage_token, 'status', ap.status);
end $$;

-- ver / cancelar mi turno con el link
create or replace function public_my_appointment(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('service', a.service_name, 'price', a.price, 'starts_at', a.starts_at, 'ends_at', a.ends_at,
    'status', a.status, 'professional', p.name, 'business', b.name, 'slug', b.slug, 'address', b.address,
    'whatsapp', b.whatsapp, 'cancel_limit_hours', b.cancel_limit_hours, 'timezone', b.timezone)
  from appointments a join businesses b on b.id = a.business_id join professionals p on p.id = a.professional_id
  where a.manage_token = p_token;
$$;

create or replace function public_cancel(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare ap appointments%rowtype; lim int;
begin
  select a.* into ap from appointments a where a.manage_token = p_token;
  if not found then raise exception 'Turno no encontrado'; end if;
  select cancel_limit_hours into lim from businesses where id = ap.business_id;
  if ap.status not in ('reservado','confirmado') then raise exception 'Este turno ya no se puede cancelar'; end if;
  if ap.starts_at < now() + make_interval(hours => lim) then
    raise exception 'Solo se puede cancelar hasta % hs antes. Escribile al local.', lim;
  end if;
  update appointments set status = 'cancelado' where id = ap.id;
  return json_build_object('ok', true);
end $$;

revoke all on function public_business(text) from public;
revoke all on function public_slots(text, uuid, uuid, date) from public;
revoke all on function public_book(text, uuid, uuid, timestamptz, text, text, text, text) from public;
revoke all on function public_my_appointment(uuid) from public;
revoke all on function public_cancel(uuid) from public;
grant execute on function public_business(text) to anon, authenticated;
grant execute on function public_slots(text, uuid, uuid, date) to anon, authenticated;
grant execute on function public_book(text, uuid, uuid, timestamptz, text, text, text, text) to anon, authenticated;
grant execute on function public_my_appointment(uuid) to anon, authenticated;
grant execute on function public_cancel(uuid) to anon, authenticated;
grant execute on function client_debt(uuid) to authenticated;
revoke execute on function client_debt(uuid) from anon;
revoke all on function _client_debt(uuid) from public, anon, authenticated;
