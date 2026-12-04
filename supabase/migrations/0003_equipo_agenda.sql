-- App de turnos · 0003
-- Equipo con roles e invitaciones, horarios por profesional, reprogramar turnos,
-- categorías y costo de los servicios, y ajustes nuevos (reservas online, turnos pasados).
-- Se puede correr más de una vez sin romper nada.

-- ===== Columnas nuevas =====
alter table businesses add column if not exists reschedule_limit_hours int not null default 2;
alter table businesses add column if not exists online_booking boolean not null default true;
alter table businesses add column if not exists allow_past boolean not null default false;
alter table services add column if not exists category text;
alter table services add column if not exists cost numeric(12,2);
-- de dónde venía un turno reprogramado (para mostrar "antes era…")
alter table appointments add column if not exists rescheduled_from timestamptz;

do $$ begin
  alter table businesses add constraint businesses_reschedule_limit
    check (reschedule_limit_hours between 0 and 720);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table services add constraint services_cost_positivo check (cost is null or cost >= 0);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table services add constraint services_category_largo
    check (category is null or char_length(category) between 1 and 40);
exception when duplicate_object then null; end $$;

-- quién cobró / quién anotó el gasto: queda solo, sin que la app lo mande
alter table payments alter column created_by set default auth.uid();
alter table expenses alter column created_by set default auth.uid();

-- una cuenta = una sola persona del equipo por negocio
create unique index if not exists professionals_user_unico on professionals(business_id, user_id) where user_id is not null;

-- ===== Roles =====
-- rol de quien está logueado en ese negocio (null si no es parte)
-- Ojo: se llama igual que el tipo. Con una columna uuid anda bien; con un texto suelto hay que castear: member_role('…'::uuid).
create or replace function member_role(b uuid) returns member_role
language sql stable security definer set search_path = public as $$
  select m.role from members m where m.business_id = b and m.user_id = auth.uid();
$$;

-- dueño o encargado
create or replace function is_manager(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members m where m.business_id = b and m.user_id = auth.uid() and m.role in ('dueno', 'encargado'));
$$;

-- ¿ese profesional es la cuenta que está logueada?
create or replace function is_my_professional(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from professionals pr where pr.id = p and pr.user_id = auth.uid());
$$;

-- ===== Horarios por profesional =====
-- Si un profesional tiene filas acá, vale su horario (los días sin fila no trabaja).
-- Si no tiene ninguna, usa el del local. Los recesos son varios tramos en el mismo día.
create table if not exists professional_hours (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  professional_id uuid not null references professionals(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  opens time not null,
  closes time not null check (closes > opens)
);
create index if not exists professional_hours_pro on professional_hours(professional_id, weekday);
alter table professional_hours enable row level security;

-- ===== Invitaciones al equipo =====
create table if not exists invites (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 10)),
  role member_role not null default 'profesional' check (role <> 'dueno'),
  professional_id uuid references professionals(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists invites_business on invites(business_id, created_at desc);
alter table invites enable row level security;

-- ===== RLS por rol =====
-- Negocio: lo ven todos los miembros; lo cambian dueño y encargado; lo borra solo el dueño.
drop policy if exists biz_update on businesses;
create policy biz_update on businesses for update using (is_manager(id)) with check (is_manager(id));
drop policy if exists biz_delete on businesses;
create policy biz_delete on businesses for delete using (owner_id = auth.uid());

-- Miembros: el dueño cambia roles (nunca el suyo, nunca a "dueño").
-- Sacar a alguien: el dueño a cualquiera, el encargado solo a profesionales, y cada uno puede irse (menos el dueño).
drop policy if exists mem_update on members;
create policy mem_update on members for update
  using (member_role(business_id) = 'dueno' and user_id <> auth.uid())
  with check (role <> 'dueno');
drop policy if exists mem_delete on members;
create policy mem_delete on members for delete using (
  role <> 'dueno' and (
    user_id = auth.uid()
    or member_role(business_id) = 'dueno'
    or (member_role(business_id) = 'encargado' and role = 'profesional')
  )
);

-- Ajustes del negocio (servicios, horarios, equipo): los ven todos, los cambian dueño y encargado.
do $$
declare t text;
begin
  foreach t in array array['professionals', 'services', 'business_hours', 'professional_hours'] loop
    execute format('drop policy if exists %I_all on %I', t, t);
    execute format('drop policy if exists %I_select on %I', t, t);
    execute format('drop policy if exists %I_write on %I', t, t);
    execute format('create policy %I_select on %I for select using (is_member(business_id))', t, t);
    execute format('create policy %I_write on %I for all using (is_manager(business_id)) with check (is_manager(business_id))', t, t);
  end loop;
end $$;

-- Gastos: solo dueño y encargado.
drop policy if exists expenses_all on expenses;
create policy expenses_all on expenses for all using (is_manager(business_id)) with check (is_manager(business_id));

-- Turnos: dueño y encargado, todos. El profesional, solo los de su agenda.
drop policy if exists appointments_all on appointments;
create policy appointments_all on appointments for all
  using (is_manager(business_id) or (is_member(business_id) and is_my_professional(professional_id)))
  with check (is_manager(business_id) or (is_member(business_id) and is_my_professional(professional_id)));

-- Bloqueos: los ven todos (un bloqueo del local les afecta); el profesional solo maneja los suyos.
drop policy if exists blocks_all on blocks;
drop policy if exists blocks_select on blocks;
drop policy if exists blocks_write on blocks;
create policy blocks_select on blocks for select using (is_member(business_id));
create policy blocks_write on blocks for all
  using (is_manager(business_id) or (is_member(business_id) and professional_id is not null and is_my_professional(professional_id)))
  with check (is_manager(business_id) or (is_member(business_id) and professional_id is not null and is_my_professional(professional_id)));

-- Cobros: el profesional puede cobrar, pero solo ve lo que cobró él o lo de sus turnos (no la caja total).
drop policy if exists payments_all on payments;
drop policy if exists payments_select on payments;
drop policy if exists payments_insert on payments;
drop policy if exists payments_write on payments;
create policy payments_select on payments for select using (
  is_manager(business_id)
  or (is_member(business_id) and (
    created_by = auth.uid()
    or exists (select 1 from appointments a where a.id = payments.appointment_id and is_my_professional(a.professional_id))
  ))
);
create policy payments_insert on payments for insert
  with check (is_member(business_id) and (created_by is null or created_by = auth.uid()));
create policy payments_write on payments for all using (is_manager(business_id)) with check (is_manager(business_id));

-- Invitaciones: dueño y encargado. Solo el dueño puede invitar a otro encargado.
drop policy if exists invites_all on invites;
create policy invites_all on invites for all
  using (is_manager(business_id))
  with check (
    is_manager(business_id)
    and (role = 'profesional' or member_role(business_id) = 'dueno')
    and (professional_id is null or exists (select 1 from professionals p where p.id = professional_id and p.business_id = invites.business_id))
  );

-- Fotos del sitio: solo dueño y encargado (antes, cualquier miembro)
create or replace function sitio_editable(object_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare bid uuid;
begin
  begin
    bid := split_part(object_name, '/', 1)::uuid;
  exception when others then
    return false;
  end;
  return is_manager(bid);
end $$;
revoke all on function sitio_editable(text) from public, anon;
grant execute on function sitio_editable(text) to authenticated;

-- Al sacar a alguien del equipo, su ficha de profesional queda sin cuenta (la agenda y el historial se quedan)
create or replace function on_member_removed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update professionals set user_id = null where business_id = old.business_id and user_id = old.user_id;
  return old;
end $$;
drop trigger if exists trg_member_removed on members;
create trigger trg_member_removed after delete on members
for each row execute function on_member_removed();

-- ===== Equipo: ver cuentas e invitar =====
-- cuentas del negocio con su mail (solo para dueño y encargado)
create or replace function team_members(p_business uuid)
returns table(user_id uuid, role member_role, email text)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.role, u.email::text
  from members m join auth.users u on u.id = m.user_id
  where m.business_id = p_business and is_manager(p_business)
  order by case m.role when 'dueno' then 0 when 'encargado' then 1 else 2 end, u.email;
$$;

-- lo que ve quien abre el link de invitación, antes de entrar
create or replace function public_invite(p_code text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'business', b.name, 'rubro', b.rubro, 'logo_url', b.logo_url, 'role', i.role, 'professional', p.name,
    'estado', case when i.used_by is not null then 'usada' when i.expires_at < now() then 'vencida' else 'ok' end
  )
  from invites i join businesses b on b.id = i.business_id left join professionals p on p.id = i.professional_id
  where i.code = upper(trim(p_code));
$$;

-- aceptar la invitación: la cuenta logueada queda como miembro con ese rol y vinculada a su profesional
create or replace function accept_invite(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare
  i invites%rowtype;
  uid uuid := auth.uid();
  pid uuid;
  nombre text;
begin
  if uid is null then raise exception 'Primero tenés que entrar con tu cuenta'; end if;
  select * into i from invites where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Esa invitación no existe. Pedile el link de nuevo a quien te invitó'; end if;
  if i.used_by = uid then return json_build_object('business_id', i.business_id, 'role', i.role); end if;
  if i.used_by is not null then raise exception 'Esa invitación ya se usó. Pedí una nueva'; end if;
  if i.expires_at < now() then raise exception 'Esa invitación venció. Pedí una nueva'; end if;
  if exists (select 1 from members m where m.business_id = i.business_id and m.user_id = uid) then
    raise exception 'Ya sos parte de este equipo';
  end if;
  if exists (select 1 from members m where m.user_id = uid) then
    raise exception 'Esta cuenta ya está en otro negocio. Entrá con otro mail';
  end if;

  insert into members(business_id, user_id, role) values (i.business_id, uid, i.role);

  pid := i.professional_id;
  if pid is not null then
    update professionals set user_id = uid where id = pid and business_id = i.business_id and user_id is null;
    if not found then raise exception 'Esa persona ya tiene una cuenta vinculada. Pedí una invitación nueva'; end if;
  elsif i.role = 'profesional' then
    -- un profesional siempre necesita su agenda
    nombre := initcap(split_part(coalesce(auth.jwt() ->> 'email', 'Nuevo'), '@', 1));
    insert into professionals(business_id, user_id, name, sort)
    values (i.business_id, uid, nombre, (select count(*) from professionals p where p.business_id = i.business_id))
    returning id into pid;
  end if;

  update invites set used_by = uid, used_at = now() where id = i.id;
  return json_build_object('business_id', i.business_id, 'role', i.role, 'professional_id', pid);
end $$;

-- ===== Horarios libres (una sola lógica para reservar y reprogramar) =====
-- p_exclude: turno que se está moviendo (no se pisa consigo mismo)
create or replace function _slots(p_business uuid, p_dur int, p_professional uuid, p_date date, p_exclude uuid default null)
returns table(professional_id uuid, starts_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  b businesses%rowtype;
  hoy date;
begin
  select * into b from businesses where id = p_business;
  if not found or p_dur is null or p_dur <= 0 then return; end if;
  hoy := (now() at time zone b.timezone)::date;
  if p_date < hoy or p_date > hoy + b.days_ahead then return; end if;

  return query
  with pros as (
    select p.id, exists (select 1 from professional_hours ph where ph.professional_id = p.id) as propio
    from professionals p
    where p.business_id = b.id and p.active and (p_professional is null or p.id = p_professional)
  ), hrs as (
    -- horario del profesional si tiene uno propio; si no, el del local
    select pr.id as pid, h.opens, h.closes
    from pros pr join business_hours h on h.business_id = b.id and h.weekday = extract(dow from p_date)::int
    where not pr.propio
    union all
    select pr.id as pid, ph.opens, ph.closes
    from pros pr join professional_hours ph on ph.professional_id = pr.id and ph.weekday = extract(dow from p_date)::int
    where pr.propio
  ), cand as (
    -- cada tramo se recorre por separado: un turno nunca cruza un receso
    select hrs.pid, (g.t at time zone b.timezone) as st
    from hrs
    cross join lateral generate_series((p_date + hrs.opens)::timestamp, (p_date + hrs.closes)::timestamp - make_interval(mins => p_dur),
                                       make_interval(mins => b.slot_step_minutes)) as g(t)
  )
  select distinct c.pid, c.st from cand c
  where c.st >= now() + make_interval(mins => b.min_advance_minutes)
    and not exists (select 1 from appointments a where a.professional_id = c.pid
                    and a.status in ('reservado', 'confirmado', 'completado')
                    and (p_exclude is null or a.id <> p_exclude)
                    and tstzrange(a.starts_at, a.ends_at, '[)') && tstzrange(c.st, c.st + make_interval(mins => p_dur), '[)'))
    and not exists (select 1 from blocks k where k.business_id = b.id and (k.professional_id is null or k.professional_id = c.pid)
                    and tstzrange(k.starts_at, k.ends_at, '[)') && tstzrange(c.st, c.st + make_interval(mins => p_dur), '[)'))
  order by c.st, c.pid;
end $$;
revoke all on function _slots(uuid, int, uuid, date, uuid) from public, anon, authenticated;

-- horarios libres para un servicio en un día (fecha local del negocio)
create or replace function public_slots(p_slug text, p_service uuid, p_professional uuid, p_date date)
returns table(professional_id uuid, starts_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  b businesses%rowtype;
  dur int;
begin
  select * into b from businesses where slug = p_slug;
  if not found or not b.online_booking then return; end if;
  select s.duration_min into dur from services s where s.id = p_service and s.business_id = b.id and s.active;
  if dur is null then return; end if;
  return query select s.professional_id, s.starts_at from _slots(b.id, dur, p_professional, p_date) s;
end $$;

-- ===== Web pública: suma reservas online sí/no, límites y categoría de cada servicio =====
create or replace function public_business(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', b.id, 'name', b.name, 'slug', b.slug, 'rubro', b.rubro, 'address', b.address,
    'whatsapp', b.whatsapp, 'instagram', b.instagram, 'description', b.description,
    'require_email', b.require_email, 'require_phone', b.require_phone, 'days_ahead', b.days_ahead,
    'logo_url', b.logo_url, 'cover_url', b.cover_url, 'brand_color', b.brand_color, 'gallery', b.gallery,
    'transfer_alias', b.transfer_alias, 'lat', b.lat, 'lng', b.lng, 'site', b.site,
    'online_booking', b.online_booking, 'cancel_limit_hours', b.cancel_limit_hours, 'reschedule_limit_hours', b.reschedule_limit_hours,
    'services', coalesce((select json_agg(json_build_object('id',s.id,'name',s.name,'price',s.price,'duration_min',s.duration_min,'category',s.category) order by s.sort, s.created_at)
                 from services s where s.business_id = b.id and s.active), '[]'::json),
    'professionals', coalesce((select json_agg(json_build_object('id',p.id,'name',p.name,'photo_url',p.photo_url) order by p.sort, p.created_at)
                 from professionals p where p.business_id = b.id and p.active), '[]'::json),
    'hours', coalesce((select json_agg(json_build_object('weekday',h.weekday,'opens',h.opens,'closes',h.closes) order by h.weekday, h.opens)
                 from business_hours h where h.business_id = b.id), '[]'::json)
  ) from businesses b where b.slug = p_slug;
$$;

-- reservar desde la web pública (ahora respeta "Recibir reservas online")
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
  if not b.online_booking then raise exception '% no está tomando reservas online. Escribiles por WhatsApp.', b.name; end if;
  select * into s from services where id = p_service and business_id = b.id and active;
  if not found then raise exception 'Servicio no disponible'; end if;
  if coalesce(trim(p_name),'') = '' then raise exception 'Falta el nombre'; end if;
  if b.require_phone and coalesce(trim(p_phone),'') = '' then raise exception 'Falta el teléfono'; end if;
  if b.require_email and coalesce(trim(p_email),'') = '' then raise exception 'Falta el mail'; end if;

  -- el horario tiene que estar libre (si no eligió profesional, el primero libre)
  select sl.professional_id into pid from _slots(b.id, s.duration_min, p_professional, (p_starts_at at time zone b.timezone)::date) sl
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

-- ===== Mi turno: ver, reprogramar =====
create or replace function public_my_appointment(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('service', a.service_name, 'price', a.price, 'starts_at', a.starts_at, 'ends_at', a.ends_at,
    'status', a.status, 'professional', p.name, 'professional_id', a.professional_id, 'business', b.name, 'slug', b.slug, 'address', b.address,
    'whatsapp', b.whatsapp, 'cancel_limit_hours', b.cancel_limit_hours, 'reschedule_limit_hours', b.reschedule_limit_hours,
    'days_ahead', b.days_ahead, 'timezone', b.timezone, 'logo_url', b.logo_url, 'brand_color', b.brand_color,
    'professionals', coalesce((select json_agg(json_build_object('id', x.id, 'name', x.name) order by x.sort, x.created_at)
                               from professionals x where x.business_id = b.id and x.active), '[]'::json))
  from appointments a join businesses b on b.id = a.business_id join professionals p on p.id = a.professional_id
  where a.manage_token = p_token;
$$;

-- horarios a los que se puede pasar ese turno (p_professional null = con quien ya lo tenía)
create or replace function public_reschedule_slots(p_token uuid, p_date date, p_professional uuid default null)
returns table(professional_id uuid, starts_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare ap appointments%rowtype;
begin
  select a.* into ap from appointments a where a.manage_token = p_token;
  if not found or ap.status not in ('reservado', 'confirmado') then return; end if;
  return query
    select s.professional_id, s.starts_at
    from _slots(ap.business_id, (extract(epoch from ap.ends_at - ap.starts_at) / 60)::int, coalesce(p_professional, ap.professional_id), p_date, ap.id) s
    where not (s.starts_at = ap.starts_at and s.professional_id = ap.professional_id);
end $$;

-- reprogramar mi turno con el link
create or replace function public_reschedule(p_token uuid, p_starts_at timestamptz, p_professional uuid default null) returns json
language plpgsql security definer set search_path = public as $$
declare
  ap appointments%rowtype;
  b businesses%rowtype;
  dur int;
  pid uuid;
begin
  select a.* into ap from appointments a where a.manage_token = p_token for update;
  if not found then raise exception 'Turno no encontrado'; end if;
  select * into b from businesses where id = ap.business_id;
  if ap.status not in ('reservado', 'confirmado') then raise exception 'Este turno ya no se puede cambiar'; end if;
  if ap.starts_at < now() + make_interval(hours => b.reschedule_limit_hours) then
    raise exception 'Solo se puede cambiar hasta % h antes. Escribile al local.', b.reschedule_limit_hours;
  end if;

  dur := (extract(epoch from ap.ends_at - ap.starts_at) / 60)::int;
  select s.professional_id into pid
  from _slots(b.id, dur, coalesce(p_professional, ap.professional_id), (p_starts_at at time zone b.timezone)::date, ap.id) s
  where s.starts_at = p_starts_at limit 1;
  if pid is null then raise exception 'Ese horario ya no está disponible'; end if;

  update appointments
  set starts_at = p_starts_at, ends_at = p_starts_at + make_interval(mins => dur), professional_id = pid,
      rescheduled_from = ap.starts_at,
      status = case when b.autoconfirm then ap.status else 'reservado'::appointment_status end
  where id = ap.id;
  return json_build_object('ok', true, 'starts_at', p_starts_at, 'professional_id', pid);
end $$;

-- ===== Permisos de las funciones =====
revoke all on function public_slots(text, uuid, uuid, date) from public;
revoke all on function public_business(text) from public;
revoke all on function public_book(text, uuid, uuid, timestamptz, text, text, text, text) from public;
revoke all on function public_my_appointment(uuid) from public;
revoke all on function public_reschedule_slots(uuid, date, uuid) from public;
revoke all on function public_reschedule(uuid, timestamptz, uuid) from public;
revoke all on function public_invite(text) from public;
revoke all on function accept_invite(text) from public, anon;
revoke all on function team_members(uuid) from public, anon;
grant execute on function public_slots(text, uuid, uuid, date) to anon, authenticated;
grant execute on function public_business(text) to anon, authenticated;
grant execute on function public_book(text, uuid, uuid, timestamptz, text, text, text, text) to anon, authenticated;
grant execute on function public_my_appointment(uuid) to anon, authenticated;
grant execute on function public_reschedule_slots(uuid, date, uuid) to anon, authenticated;
grant execute on function public_reschedule(uuid, timestamptz, uuid) to anon, authenticated;
grant execute on function public_invite(text) to anon, authenticated;
grant execute on function accept_invite(text) to authenticated;
grant execute on function team_members(uuid) to authenticated;
-- member_role, is_manager e is_my_professional se usan adentro de las policies: quedan con el permiso por defecto.
