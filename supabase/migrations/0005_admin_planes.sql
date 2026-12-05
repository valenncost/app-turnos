-- App de turnos · 0005
-- Panel de admin de la plataforma, planes y suscripción (15 días de prueba, Mercado Pago o pago manual),
-- multi-sede (marcas), avisos en la app, y la web pública que respeta el estado del plan.
-- Se puede correr más de una vez sin romper nada.

-- =====================================================================
-- 1. Superadmins de la plataforma
-- =====================================================================
create table if not exists platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
-- Sin policies: nadie la lee ni la cambia desde la app. Se carga a mano (ver el final de este archivo).
alter table platform_admins enable row level security;

create or replace function is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins a where a.user_id = auth.uid());
$$;

-- =====================================================================
-- 2. Planes (se editan desde /admin/planes)
-- =====================================================================
-- max_professionals / max_sites: null = sin límite.
create table if not exists plans (
  id text primary key check (id ~ '^[a-z0-9_-]{2,30}$'),
  name text not null check (char_length(name) between 2 and 40),
  price numeric(12,2) not null check (price >= 0),          -- ARS por mes
  max_professionals int check (max_professionals is null or max_professionals >= 1),
  max_sites int default 1 check (max_sites is null or max_sites >= 1),
  description text,
  features jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),
  sort int not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into plans(id, name, price, max_professionals, max_sites, description, features, sort) values
  ('studio', 'Studio', 9900, 1, 1, 'Para quien trabaja por su cuenta',
   '["1 persona", "Reservas online sin límite", "Agenda, caja y clientes", "Tu web de reservas"]', 0),
  ('team', 'Team', 19900, 3, 1, 'Para equipos chicos',
   '["Hasta 3 personas", "Todo lo de Studio", "Roles e invitaciones", "Comisiones y sueldos"]', 1),
  ('business', 'Business', 34900, null, 1, 'Para un local completo',
   '["Equipo sin límite", "Todo lo de Team", "Productos y stock", "Reportes y analíticas"]', 2),
  ('multisede', 'Multi-sede', 62900, null, null, 'Para marcas con más de un local',
   '["Sedes sin límite", "Todo lo de Business", "Panel central por sede", "Un solo pago para todo"]', 3)
on conflict (id) do nothing;

alter table plans enable row level security;
drop policy if exists plans_select on plans;
create policy plans_select on plans for select using (true);
drop policy if exists plans_admin on plans;
create policy plans_admin on plans for all using (is_platform_admin()) with check (is_platform_admin());

-- =====================================================================
-- 3. Marcas: varias sedes (negocios) de un mismo dueño
-- =====================================================================
create table if not exists brands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
alter table businesses add column if not exists brand_id uuid references brands(id) on delete set null;
create index if not exists businesses_brand on businesses(brand_id) where brand_id is not null;

alter table brands enable row level security;
-- La ve su dueño y quien trabaja en alguna de sus sedes. Se crea con ensure_brand().
drop policy if exists brands_select on brands;
create policy brands_select on brands for select using (
  owner_id = auth.uid() or exists (select 1 from businesses b where b.brand_id = brands.id and is_member(b.id))
);
drop policy if exists brands_update on brands;
create policy brands_update on brands for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- =====================================================================
-- 4. Suscripciones
-- =====================================================================
-- Una fila por negocio. Si el negocio es parte de una marca con varias sedes, manda la fila más vieja de la marca
-- (la de la sede principal): las demás sedes no tienen fila propia. Ver _sub().
-- status: trial (prueba) · active (pago al día) · past_due (no se pudo cobrar) · canceled (baja) · suspended (la frenó un admin)
create table if not exists subscriptions (
  business_id uuid primary key references businesses(id) on delete cascade,
  plan_id text references plans(id) on update cascade on delete set null,
  status text not null default 'trial' check (status in ('trial', 'active', 'past_due', 'canceled', 'suspended')),
  trial_ends_at timestamptz not null default now() + interval '15 days',
  current_period_end timestamptz,                 -- hasta cuándo está pago
  provider text check (provider in ('mercadopago', 'manual')),
  external_id text,                               -- id de la suscripción en Mercado Pago (preapproval)
  external_payer text,                            -- mail con el que paga
  canceled_at timestamptz,
  suspended_reason text,
  prev_status text,                               -- cómo estaba antes de suspenderla (para reactivar)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists subscriptions_external on subscriptions(external_id) where external_id is not null;
-- Sin policies: se lee con my_subscription() y se cambia con las funciones de abajo, el admin o el webhook.
alter table subscriptions enable row level security;

-- Historial de lo que pasó con cada suscripción (para la ficha del admin)
create table if not exists subscription_events (
  id bigint generated always as identity primary key,
  business_id uuid not null references businesses(id) on delete cascade,
  kind text not null,
  detail jsonb not null default '{}'::jsonb,
  actor uuid references auth.users(id) on delete set null,
  actor_kind text not null default 'sistema',     -- admin | dueno | mercadopago | sistema
  created_at timestamptz not null default now()
);
create index if not exists subscription_events_business on subscription_events(business_id, created_at desc);
alter table subscription_events enable row level security;

-- Nota interna del admin sobre un negocio (el negocio nunca la ve)
create table if not exists admin_notes (
  business_id uuid primary key references businesses(id) on delete cascade,
  note text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table admin_notes enable row level security;

-- La suscripción que manda para un negocio (la suya, o la de la sede principal de su marca)
create or replace function _sub(b uuid) returns subscriptions
language sql stable security definer set search_path = public as $$
  select s.* from subscriptions s join businesses x on x.id = s.business_id
  where x.id = b or (x.brand_id is not null and x.brand_id = (select y.brand_id from businesses y where y.id = b))
  order by s.created_at, s.business_id
  limit 1;
$$;

-- Cómo está de verdad: prueba · activo · en_mora · baja (dada de baja, con días pagos todavía) · vencido · suspendido
create or replace function _estado_plan(s subscriptions) returns text
language sql stable set search_path = public as $$
  select case
    when s.business_id is null then null
    when s.status = 'suspended' then 'suspendido'
    when s.status = 'trial' then case when s.trial_ends_at > now() then 'prueba' else 'vencido' end
    -- con Mercado Pago el corte lo avisa el webhook; el pago manual vence solo en la fecha cargada
    when s.status = 'active' then case when s.provider = 'manual' and s.current_period_end is not null and s.current_period_end < now() then 'vencido' else 'activo' end
    when s.status = 'past_due' then case when coalesce(s.current_period_end, s.updated_at) + interval '5 days' > now() then 'en_mora' else 'vencido' end
    when s.status = 'canceled' then case when coalesce(s.current_period_end, case when s.provider is null then s.trial_ends_at end, '-infinity') > now() then 'baja' else 'vencido' end
  end;
$$;

-- ¿Ese negocio puede operar (tomar reservas, cargar turnos, cobrar)? Sin fila de suscripción, sí.
create or replace function _puede_operar(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select _estado_plan(s) in ('prueba', 'activo', 'en_mora', 'baja') from _sub(b) s where s.business_id is not null), true);
$$;

create or replace function _sub_event(p_business uuid, p_kind text, p_detail jsonb default '{}'::jsonb, p_actor_kind text default 'sistema') returns void
language sql security definer set search_path = public as $$
  insert into subscription_events(business_id, kind, detail, actor, actor_kind)
  values (p_business, p_kind, coalesce(p_detail, '{}'::jsonb), auth.uid(), p_actor_kind);
$$;

-- Alta: cada negocio nuevo arranca con 15 días de prueba (una sede nueva de una marca usa la suscripción de la marca)
create or replace function on_business_subscription() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.brand_id is not null and exists (
    select 1 from subscriptions s join businesses x on x.id = s.business_id where x.brand_id = new.brand_id and x.id <> new.id
  ) then
    return new;
  end if;
  insert into subscriptions(business_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists trg_business_subscription on businesses;
create trigger trg_business_subscription after insert on businesses
for each row execute function on_business_subscription();

-- Negocios que ya existían: 15 días de prueba desde hoy
insert into subscriptions(business_id, status, trial_ends_at)
select b.id, 'trial', now() + interval '15 days' from businesses b
where (_sub(b.id)).business_id is null
on conflict do nothing;

-- Al borrar un negocio: si tenía la suscripción de la marca, pasa a la sede que sigue.
-- Y si tiene un débito activo en Mercado Pago, primero hay que darlo de baja (si no, se seguiría cobrando).
create or replace function on_business_deleting() returns trigger
language plpgsql security definer set search_path = public as $$
declare s subscriptions%rowtype; sigue uuid;
begin
  select * into s from subscriptions where business_id = old.id;
  if not found then return old; end if;
  if old.brand_id is not null then
    select x.id into sigue from businesses x where x.brand_id = old.brand_id and x.id <> old.id order by x.created_at limit 1;
  end if;
  if sigue is not null then
    update subscriptions set business_id = sigue where business_id = old.id;
  elsif auth.uid() is not null and s.provider = 'mercadopago' and s.external_id is not null and s.status in ('active', 'past_due') then
    raise exception 'Primero dá de baja tu plan (Mi cuenta → Tu plan). Si no, Mercado Pago te lo seguiría cobrando.';
  end if;
  return old;
end $$;
drop trigger if exists trg_business_deleting on businesses;
create trigger trg_business_deleting before delete on businesses
for each row execute function on_business_deleting();

-- =====================================================================
-- 5. Multi-sede: crear la marca y cuidar quién suma sedes
-- =====================================================================
-- Devuelve la marca del negocio; si todavía no tiene, la crea con su nombre. Solo el dueño.
create or replace function ensure_brand(p_business uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare b businesses%rowtype; bid uuid;
begin
  select * into b from businesses where id = p_business for update;
  if not found or b.owner_id is distinct from auth.uid() then raise exception 'Solo el dueño puede sumar sedes'; end if;
  if b.brand_id is not null then return b.brand_id; end if;
  insert into brands(owner_id, name) values (b.owner_id, b.name) returning id into bid;
  update businesses set brand_id = bid where id = b.id;
  return bid;
end $$;

-- ¿Se puede sumar otra sede a la marca de ese negocio? Devuelve null si sí, o el motivo.
create or replace function _motivo_sin_sede(p_business uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare s subscriptions; est text; p plans%rowtype; n int;
begin
  s := _sub(p_business);
  if s.business_id is null then return null; end if;
  est := _estado_plan(s);
  if est = 'prueba' then return null; end if;
  if est in ('vencido', 'suspendido') then return 'Primero activá tu plan para sumar otra sede.'; end if;
  select * into p from plans where id = s.plan_id;
  if not found then return 'Elegí el plan Multi-sede para sumar otra sede.'; end if;
  select count(*) into n from businesses x
  where x.id = p_business or (x.brand_id is not null and x.brand_id = (select y.brand_id from businesses y where y.id = p_business));
  if p.max_sites is not null and n >= p.max_sites then
    return format('Tu plan %s incluye %s. Pasate a Multi-sede para sumar otra.', p.name, case when p.max_sites = 1 then 'una sola sede' else p.max_sites || ' sedes' end);
  end if;
  return null;
end $$;

create or replace function guard_business_brand() returns trigger
language plpgsql security definer set search_path = public as $$
declare otra uuid; motivo text;
begin
  if new.brand_id is not null and (tg_op = 'INSERT' or new.brand_id is distinct from old.brand_id or new.owner_id is distinct from old.owner_id) then
    if not exists (select 1 from brands br where br.id = new.brand_id and br.owner_id = new.owner_id) then
      raise exception 'Esa marca no es tuya';
    end if;
  end if;
  if tg_op = 'INSERT' and auth.uid() is not null then
    if new.brand_id is not null then
      select x.id into otra from businesses x where x.brand_id = new.brand_id order by x.created_at limit 1;
      if otra is not null then
        motivo := _motivo_sin_sede(otra);
        if motivo is not null then raise exception '%', motivo; end if;
      end if;
    elsif exists (select 1 from businesses x where x.owner_id = new.owner_id) then
      raise exception 'Ya tenés un negocio con esta cuenta. Para sumar otro local, usá “Agregar sede” desde el panel.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_business_brand on businesses;
create trigger trg_business_brand before insert or update of brand_id, owner_id on businesses
for each row execute function guard_business_brand();

-- Aceptar una invitación: ahora una cuenta puede estar en varias sedes, siempre que sean de la misma marca.
-- (parte de la versión de 0003; lo único que cambia es esa regla)
create or replace function accept_invite(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare
  i invites%rowtype;
  uid uuid := auth.uid();
  pid uuid;
  nombre text;
  marca uuid;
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
  select brand_id into marca from businesses where id = i.business_id;
  if exists (
    select 1 from members m join businesses x on x.id = m.business_id
    where m.user_id = uid and (marca is null or x.brand_id is distinct from marca)
  ) then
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

-- Panel central: un resumen por sede (solo las sedes donde quien pregunta es dueño o encargado)
create or replace function brand_summary(p_business uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare b businesses%rowtype;
begin
  select * into b from businesses where id = p_business;
  if not found or not is_member(p_business) then raise exception 'No tenés permiso para hacer eso'; end if;
  return json_build_object(
    'brand', (select json_build_object('id', br.id, 'name', br.name) from brands br where br.id = b.brand_id),
    'is_owner', b.owner_id = auth.uid(),
    'cannot_add', _motivo_sin_sede(p_business),
    'sites', coalesce((
      select json_agg(json_build_object(
        'id', x.id, 'name', x.name, 'slug', x.slug, 'rubro', x.rubro, 'logo_url', x.logo_url, 'address', x.address,
        'role', member_role(x.id),
        'today', (select count(*) from appointments a where a.business_id = x.id and a.status in ('reservado', 'confirmado', 'completado')
                  and (a.starts_at at time zone x.timezone)::date = (now() at time zone x.timezone)::date),
        'month', (select count(*) from appointments a where a.business_id = x.id and a.status in ('reservado', 'confirmado', 'completado')
                  and date_trunc('month', a.starts_at at time zone x.timezone) = date_trunc('month', now() at time zone x.timezone)),
        'income_today', coalesce((select sum(p.amount) from payments p where p.business_id = x.id and p.voided_at is null
                  and (p.created_at at time zone x.timezone)::date = (now() at time zone x.timezone)::date), 0),
        'income_month', coalesce((select sum(p.amount) from payments p where p.business_id = x.id and p.voided_at is null
                  and date_trunc('month', p.created_at at time zone x.timezone) = date_trunc('month', now() at time zone x.timezone)), 0),
        'team', (select count(*) from professionals pr where pr.business_id = x.id and pr.active and pr.archived_at is null),
        'clients', (select count(*) from clients c where c.business_id = x.id)
      ) order by x.created_at)
      from businesses x
      where (x.id = b.id or (b.brand_id is not null and x.brand_id = b.brand_id)) and is_manager(x.id)
    ), '[]'::json)
  );
end $$;

-- =====================================================================
-- 6. Límite de equipo y panel en solo lectura
-- =====================================================================
-- Gente activa según el plan. En la prueba no hay límite: se prueba todo.
create or replace function guard_plan_limits() returns trigger
language plpgsql security definer set search_path = public as $$
declare s subscriptions; p plans%rowtype; n int;
begin
  if not new.active or new.archived_at is not null then return new; end if;
  if tg_op = 'UPDATE' and old.active and old.archived_at is null then return new; end if;
  s := _sub(new.business_id);
  if s.business_id is null or s.plan_id is null or _estado_plan(s) not in ('activo', 'en_mora', 'baja') then return new; end if;
  select * into p from plans where id = s.plan_id;
  if not found or p.max_professionals is null then return new; end if;
  select count(*) into n from professionals x where x.business_id = new.business_id and x.active and x.archived_at is null and x.id <> new.id;
  if n + 1 > p.max_professionals then
    raise exception 'Tu plan % permite %. Para sumar a alguien más, pasate a un plan más grande (Mi cuenta → Tu plan).', p.name,
      case when p.max_professionals = 1 then 'una sola persona activa' else 'hasta ' || p.max_professionals || ' personas activas' end;
  end if;
  return new;
end $$;
drop trigger if exists trg_professional_limit on professionals;
create trigger trg_professional_limit before insert or update of active, archived_at on professionals
for each row execute function guard_plan_limits();

-- Vencido o suspendido: una cuenta logueada no puede cargar ni cambiar nada (el panel queda para mirar).
-- No frena a la base, al webhook, a lo que hace el cliente desde su link, ni a lo que dispara otro trigger (cascadas).
create or replace function guard_plan_activo() returns trigger
language plpgsql security definer set search_path = public as $$
declare b uuid;
begin
  if auth.uid() is null or pg_trigger_depth() > 1 then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then b := old.business_id; else b := new.business_id; end if;
  if not _puede_operar(b) then
    raise exception 'plan_vencido: el panel está en solo lectura hasta que actives tu plan';
  end if;
  return coalesce(new, old);
end $$;
do $$
declare t text;
begin
  foreach t in array array['professionals', 'services', 'business_hours', 'professional_hours', 'clients', 'appointments', 'blocks',
                           'payments', 'expenses', 'products', 'product_sales', 'deductions', 'payouts', 'cash_closings',
                           'loyalty_programs', 'loyalty_events', 'client_photos', 'client_notes', 'pay_settings', 'service_commissions', 'invites'] loop
    execute format('drop trigger if exists trg_plan_activo on %I', t);
    execute format('create trigger trg_plan_activo before insert or update or delete on %I for each row execute function guard_plan_activo()', t);
  end loop;
end $$;

-- =====================================================================
-- 7. Avisos en la app (campanita)
-- =====================================================================
-- Una fila por persona que lo tiene que ver. Las crean los triggers de abajo.
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,                 -- reserva | cancelacion | reprogramacion | stock | prueba | plan
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  dedupe text,                        -- para no repetir el mismo aviso
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user on notifications(user_id, business_id, created_at desc);
create unique index if not exists notifications_dedupe on notifications(user_id, dedupe) where dedupe is not null;

alter table notifications enable row level security;
drop policy if exists notifications_select on notifications;
create policy notifications_select on notifications for select using (user_id = auth.uid());
drop policy if exists notifications_update on notifications;
create policy notifications_update on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists notifications_delete on notifications;
create policy notifications_delete on notifications for delete using (user_id = auth.uid());
-- lo único que se puede cambiar desde la app es "leído"
revoke insert, update on notifications from anon, authenticated;
grant update (read_at) on notifications to authenticated;

-- "vie 5/12 · 10:45"
create or replace function _cuando(t timestamptz, tz text) returns text
language sql stable set search_path = public as $$
  select (array['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'])[extract(dow from (t at time zone tz))::int + 1]
         || ' ' || to_char(t at time zone tz, 'FMDD/FMMM') || ' · ' || to_char(t at time zone tz, 'HH24:MI');
$$;

-- Avisa a dueño y encargados (o solo al dueño), y a la cuenta del profesional si se pasa uno
create or replace function _notify(p_business uuid, p_kind text, p_title text, p_body text default null, p_data jsonb default '{}'::jsonb,
                                   p_professional uuid default null, p_dedupe text default null, p_solo_dueno boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications(business_id, user_id, kind, title, body, data, dedupe)
  select p_business, u.user_id, p_kind, left(p_title, 120), left(p_body, 240), coalesce(p_data, '{}'::jsonb), p_dedupe
  from (
    select m.user_id from members m
    where m.business_id = p_business and (m.role = 'dueno' or (not p_solo_dueno and m.role = 'encargado'))
    union
    select pr.user_id from professionals pr
    where p_professional is not null and pr.id = p_professional and pr.user_id is not null
      and exists (select 1 from members m where m.business_id = p_business and m.user_id = pr.user_id)
  ) u
  on conflict do nothing;
  -- no se guardan para siempre
  delete from notifications where business_id = p_business and created_at < now() - interval '90 days';
end $$;

-- Reserva nueva desde la web, y cancelación o cambio hecho por el cliente desde su link (ahí no hay cuenta logueada)
create or replace function on_appointment_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare cli text; pro text; tz text; d jsonb;
begin
  if tg_op = 'UPDATE' and auth.uid() is not null then return new; end if;
  if tg_op = 'INSERT' and new.source is distinct from 'web' then return new; end if;
  if tg_op = 'UPDATE' and not (
       (new.status = 'cancelado' and old.status in ('reservado', 'confirmado'))
    or (new.starts_at is distinct from old.starts_at and new.status in ('reservado', 'confirmado'))
  ) then return new; end if;

  select split_part(c.name, ' ', 1) into cli from clients c where c.id = new.client_id;
  select p.name into pro from professionals p where p.id = new.professional_id;
  select b.timezone into tz from businesses b where b.id = new.business_id;
  cli := coalesce(nullif(cli, ''), 'Un cliente');
  d := jsonb_build_object('appointment_id', new.id, 'starts_at', new.starts_at, 'service', new.service_name, 'professional_id', new.professional_id);

  if tg_op = 'INSERT' then
    perform _notify(new.business_id, 'reserva', 'Nueva reserva: ' || cli,
      _cuando(new.starts_at, tz) || ' · ' || new.service_name || coalesce(' · con ' || pro, ''), d, new.professional_id);
  elsif new.status = 'cancelado' then
    perform _notify(new.business_id, 'cancelacion', cli || ' canceló su turno',
      _cuando(new.starts_at, tz) || ' · ' || new.service_name || coalesce(' · con ' || pro, ''), d, new.professional_id);
  else
    perform _notify(new.business_id, 'reprogramacion', cli || ' cambió su turno',
      'Ahora ' || _cuando(new.starts_at, tz) || ' (antes ' || _cuando(old.starts_at, tz) || ') · ' || new.service_name,
      d || jsonb_build_object('before', old.starts_at), new.professional_id);
  end if;
  return new;
end $$;
drop trigger if exists trg_appointment_notify on appointments;
create trigger trg_appointment_notify after insert or update of status, starts_at on appointments
for each row execute function on_appointment_notify();

-- Stock bajo: cuando un producto cruza su mínimo
create or replace function on_product_low_stock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.active and new.stock <= new.low_stock and old.stock > old.low_stock then
    perform _notify(new.business_id, 'stock',
      case when new.stock = 0 then 'Te quedaste sin ' || new.name else 'Stock bajo: ' || new.name end,
      case new.stock when 0 then 'No queda ninguno.' when 1 then 'Queda 1.' else 'Quedan ' || new.stock || '.' end,
      jsonb_build_object('product_id', new.id, 'stock', new.stock));
  end if;
  return new;
end $$;
drop trigger if exists trg_product_low_stock on products;
create trigger trg_product_low_stock after update of stock on products
for each row execute function on_product_low_stock();

-- Fin de la prueba: avisa al dueño cuando faltan 3 días o menos, y cuando venció. Una vez por fecha de vencimiento.
-- (lo dispara my_subscription() cada vez que se abre el panel, y un cron diario si la base tiene pg_cron)
create or replace function _avisar_plan(s subscriptions) returns void
language plpgsql security definer set search_path = public as $$
declare dias int;
begin
  if s.business_id is null or s.status <> 'trial' then return; end if;
  if s.trial_ends_at <= now() then
    perform _notify(s.business_id, 'prueba', 'Tu prueba terminó', 'Elegí un plan para seguir tomando reservas y cargando turnos.',
      jsonb_build_object('trial_ends_at', s.trial_ends_at), null, 'vencida:' || s.business_id || ':' || s.trial_ends_at::date, true);
  elsif s.trial_ends_at <= now() + interval '3 days' then
    dias := greatest(1, ceil(extract(epoch from s.trial_ends_at - now()) / 86400)::int);
    perform _notify(s.business_id, 'prueba', case when dias = 1 then 'Tu prueba termina mañana' else 'Tu prueba termina en ' || dias || ' días' end,
      'Elegí un plan para que tu agenda siga andando sin cortes.',
      jsonb_build_object('trial_ends_at', s.trial_ends_at), null, 'prueba:' || s.business_id || ':' || s.trial_ends_at::date, true);
  end if;
end $$;

create or replace function _avisar_pruebas() returns void
language plpgsql security definer set search_path = public as $$
declare s subscriptions;
begin
  for s in select * from subscriptions where status = 'trial' and trial_ends_at <= now() + interval '3 days' and trial_ends_at > now() - interval '2 days' loop
    perform _avisar_plan(s);
  end loop;
end $$;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('avisos-fin-de-prueba', '0 13 * * *', 'select public._avisar_pruebas()');
  end if;
exception when others then
  raise notice 'pg_cron no disponible: el aviso de fin de prueba sale al abrir el panel';
end $$;

-- Marcar avisos como leídos (todos los de ese negocio, o algunos)
create or replace function mark_notifications_read(p_business uuid, p_ids uuid[] default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update notifications set read_at = now()
  where user_id = auth.uid() and business_id = p_business and read_at is null and (p_ids is null or id = any(p_ids));
  get diagnostics n = row_count;
  return n;
end $$;

-- =====================================================================
-- 8. Tu plan: lo que ve y puede hacer el negocio
-- =====================================================================
create or replace function _plan_json(p plans) returns json
language sql stable as $$
  select case when p.id is null then null else json_build_object('id', p.id, 'name', p.name, 'price', p.price, 'max_professionals', p.max_professionals,
    'max_sites', p.max_sites, 'description', p.description, 'features', p.features, 'sort', p.sort, 'active', p.active) end;
$$;

-- Gente activa de la sede que más tiene, y cuántas sedes hay (para saber si un plan alcanza)
create or replace function _uso_plan(p_business uuid, out pros int, out sedes int)
language sql stable security definer set search_path = public as $$
  with mias as (
    select x.id from businesses x
    where x.id = p_business or (x.brand_id is not null and x.brand_id = (select y.brand_id from businesses y where y.id = p_business))
  )
  select coalesce((select max(n) from (select count(*)::int as n from professionals pr join mias on mias.id = pr.business_id
                                        where pr.active and pr.archived_at is null group by pr.business_id) q), 0),
         (select count(*)::int from mias);
$$;

-- null si el plan alcanza para ese negocio; si no, por qué no
create or replace function _plan_no_alcanza(p_business uuid, p plans) returns text
language plpgsql stable security definer set search_path = public as $$
declare u record;
begin
  select * into u from _uso_plan(p_business);
  if p.max_sites is not null and u.sedes > p.max_sites then
    return format('Tenés %s sedes: necesitás el plan Multi-sede.', u.sedes);
  end if;
  if p.max_professionals is not null and u.pros > p.max_professionals then
    return format('Tenés %s personas activas y %s permite %s. Archivá a alguien o elegí un plan más grande.', u.pros, p.name,
                  case when p.max_professionals = 1 then 'una sola' else 'hasta ' || p.max_professionals end);
  end if;
  return null;
end $$;

create or replace function my_subscription(p_business uuid) returns json
language plpgsql security definer set search_path = public as $$
declare s subscriptions; b businesses%rowtype; p plans%rowtype; u record;
begin
  if not is_member(p_business) then raise exception 'No tenés permiso para hacer eso'; end if;
  select * into b from businesses where id = p_business;
  s := _sub(p_business);
  if s.business_id is null then
    insert into subscriptions(business_id) values (p_business) on conflict do nothing;
    s := _sub(p_business);
  end if;
  perform _avisar_plan(s);
  select * into p from plans where id = s.plan_id;
  select * into u from _uso_plan(p_business);
  return json_build_object(
    'business_id', s.business_id,
    'principal', (select x.name from businesses x where x.id = s.business_id and x.id <> p_business),
    'status', s.status, 'estado', _estado_plan(s), 'can_operate', _puede_operar(p_business),
    'plan', _plan_json(p), 'trial_ends_at', s.trial_ends_at, 'current_period_end', s.current_period_end,
    'provider', s.provider, 'payer', s.external_payer, 'canceled_at', s.canceled_at,
    'is_owner', b.owner_id = auth.uid(),
    'usage', json_build_object('professionals', u.pros, 'sites', u.sedes),
    'plans', coalesce((select json_agg(_plan_json(x) order by x.sort, x.price) from plans x where x.active), '[]'::json)
  );
end $$;

-- Elegir plan sin pagar todavía (durante la prueba, de baja o vencido). Con un pago activo, el cambio pasa por el cobro.
create or replace function choose_plan(p_business uuid, p_plan text) returns json
language plpgsql security definer set search_path = public as $$
declare s subscriptions; p plans%rowtype; motivo text;
begin
  if not exists (select 1 from businesses b where b.id = p_business and b.owner_id = auth.uid()) then raise exception 'Solo el dueño puede cambiar el plan'; end if;
  s := _sub(p_business);
  if s.business_id is null then raise exception 'No encontramos tu suscripción'; end if;
  if s.status = 'suspended' then raise exception 'Tu cuenta está suspendida. Escribinos para reactivarla'; end if;
  if s.status in ('active', 'past_due') and _estado_plan(s) <> 'vencido' then
    raise exception 'Ya tenés un plan pago. Para cambiarlo usá “Cambiar plan”';
  end if;
  select * into p from plans where id = p_plan and active;
  if not found then raise exception 'Ese plan no está disponible'; end if;
  motivo := _plan_no_alcanza(p_business, p);
  if motivo is not null then raise exception '%', motivo; end if;
  update subscriptions set plan_id = p.id, updated_at = now() where business_id = s.business_id;
  perform _sub_event(s.business_id, 'plan_elegido', jsonb_build_object('plan', p.id), 'dueno');
  return json_build_object('ok', true, 'plan', p.id);
end $$;

-- Dar de baja. Si hay un débito activo en Mercado Pago, la baja la hace /api/mp/cancel (que primero lo corta allá).
create or replace function cancel_subscription(p_business uuid, p_reason text default null) returns json
language plpgsql security definer set search_path = public as $$
declare s subscriptions;
begin
  if not exists (select 1 from businesses b where b.id = p_business and b.owner_id = auth.uid()) then raise exception 'Solo el dueño puede dar de baja el plan'; end if;
  s := _sub(p_business);
  if s.business_id is null then raise exception 'No encontramos tu suscripción'; end if;
  if s.status = 'canceled' then return json_build_object('ok', true); end if;
  if s.status = 'suspended' then raise exception 'Tu cuenta está suspendida. Escribinos'; end if;
  if s.provider = 'mercadopago' and s.external_id is not null and s.status in ('active', 'past_due') then
    raise exception 'mp_activa: la baja de un plan con débito automático se hace desde Tu plan';
  end if;
  update subscriptions set status = 'canceled', canceled_at = now(), updated_at = now() where business_id = s.business_id;
  perform _sub_event(s.business_id, 'baja', jsonb_build_object('motivo', nullif(trim(coalesce(p_reason, '')), ''), 'antes', s.status), 'dueno');
  return json_build_object('ok', true);
end $$;

-- Arrepentirse de la baja (mientras no haya un débito de Mercado Pago de por medio: ahí se paga de nuevo)
create or replace function resume_subscription(p_business uuid) returns json
language plpgsql security definer set search_path = public as $$
declare s subscriptions; nuevo text;
begin
  if not exists (select 1 from businesses b where b.id = p_business and b.owner_id = auth.uid()) then raise exception 'Solo el dueño puede cambiar el plan'; end if;
  s := _sub(p_business);
  if s.business_id is null or s.status <> 'canceled' then return json_build_object('ok', true); end if;
  if s.provider = 'mercadopago' then raise exception 'Para volver, elegí un plan y pagalo de nuevo'; end if;
  nuevo := case when s.provider = 'manual' and s.current_period_end is not null then 'active' else 'trial' end;
  update subscriptions set status = nuevo, canceled_at = null, updated_at = now() where business_id = s.business_id;
  perform _sub_event(s.business_id, 'reactivada', jsonb_build_object('estado', nuevo), 'dueno');
  return json_build_object('ok', true, 'status', nuevo);
end $$;

-- =====================================================================
-- 9. Cobro con Mercado Pago: lo usan las Pages Functions con la service key (nunca la app)
-- =====================================================================
-- Antes de mandar a pagar: valida que quien pide sea el dueño y que el plan alcance
create or replace function billing_context(p_business uuid, p_user uuid, p_plan text) returns json
language plpgsql security definer set search_path = public as $$
declare s subscriptions; p plans%rowtype; b businesses%rowtype; motivo text;
begin
  select * into b from businesses where id = p_business;
  if not found or b.owner_id is distinct from p_user then return json_build_object('error', 'Solo el dueño puede pagar el plan'); end if;
  s := _sub(p_business);
  if s.business_id is null then
    insert into subscriptions(business_id) values (p_business) on conflict do nothing;
    s := _sub(p_business);
  end if;
  if s.status = 'suspended' then return json_build_object('error', 'Tu cuenta está suspendida. Escribinos para reactivarla'); end if;
  select * into p from plans where id = coalesce(p_plan, s.plan_id) and active;
  if not found then return json_build_object('error', 'Elegí un plan para seguir'); end if;
  motivo := _plan_no_alcanza(p_business, p);
  if motivo is not null then return json_build_object('error', motivo); end if;
  return json_build_object(
    'subscription', s.business_id, 'business', (select x.name from businesses x where x.id = s.business_id),
    'plan', _plan_json(p), 'email', (select u.email from auth.users u where u.id = p_user),
    'status', s.status, 'estado', _estado_plan(s), 'provider', s.provider, 'external_id', s.external_id,
    'trial_ends_at', s.trial_ends_at, 'current_period_end', s.current_period_end
  );
end $$;

-- Lo que avisa Mercado Pago. p_event: authorized · payment_approved · payment_rejected · cancelled
-- p_business es el de la suscripción (viene en external_reference). Devuelve el id anterior por si hay que cortarlo allá.
create or replace function billing_apply(p_business uuid, p_event text, p_plan text default null, p_external_id text default null,
                                         p_period_end timestamptz default null, p_payer text default null, p_detail jsonb default '{}'::jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare s subscriptions%rowtype; nuevo text; anterior text;
begin
  select * into s from subscriptions where business_id = p_business for update;
  if not found then return json_build_object('ok', false, 'error', 'sin suscripción'); end if;
  anterior := s.external_id;

  if p_event in ('authorized', 'payment_approved') then
    -- un pago aprobado de una suscripción vieja (ya reemplazada) no pisa la actual
    if p_event = 'payment_approved' and s.external_id is distinct from p_external_id then return json_build_object('ok', true, 'ignored', true); end if;
    nuevo := 'active';
    update subscriptions set
      plan_id = coalesce((select id from plans where id = p_plan), plan_id), provider = 'mercadopago', external_id = p_external_id,
      external_payer = coalesce(p_payer, external_payer), canceled_at = null,
      current_period_end = coalesce(p_period_end, greatest(coalesce(current_period_end, now()), now()) + interval '1 month'),
      status = case when status = 'suspended' then status else nuevo end,
      prev_status = case when status = 'suspended' then nuevo else null end,
      updated_at = now()
    where business_id = p_business;
  elsif p_event in ('payment_rejected', 'cancelled') then
    if s.external_id is distinct from p_external_id then return json_build_object('ok', true, 'ignored', true); end if;
    nuevo := case when p_event = 'cancelled' then 'canceled' else 'past_due' end;
    if s.status = nuevo or (s.status = 'canceled' and nuevo = 'past_due') then return json_build_object('ok', true, 'ignored', true); end if;
    update subscriptions set
      status = case when status = 'suspended' then status else nuevo end,
      prev_status = case when status = 'suspended' then nuevo else null end,
      canceled_at = case when nuevo = 'canceled' then now() else canceled_at end,
      updated_at = now()
    where business_id = p_business;
  else
    return json_build_object('ok', false, 'error', 'evento desconocido');
  end if;

  insert into subscription_events(business_id, kind, detail, actor_kind)
  values (p_business, 'mp_' || p_event, coalesce(p_detail, '{}'::jsonb) || jsonb_build_object('plan', p_plan, 'external_id', p_external_id), 'mercadopago');
  if p_event = 'payment_rejected' then
    perform _notify(p_business, 'plan', 'No pudimos cobrar tu plan', 'Revisá tu medio de pago en Mercado Pago para que tu agenda no se corte.', '{}'::jsonb, null, null, true);
  elsif p_event = 'authorized' and s.status <> 'active' then
    perform _notify(p_business, 'plan', '¡Tu plan está activo!', 'Gracias por sumarte. Ya no tenés que hacer nada más.', '{}'::jsonb, null, null, true);
  end if;
  return json_build_object('ok', true, 'status', nuevo, 'previous_external_id', case when anterior is distinct from p_external_id then anterior end);
end $$;

-- =====================================================================
-- 10. Admin de la plataforma (todo pasa por estas funciones: no se abre RLS de nada)
-- =====================================================================
create or replace function _solo_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
end $$;

-- Resumen de la plataforma
create or replace function admin_overview() returns json
language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  perform _solo_admin();
  with n as (
    select b.id, b.rubro, b.created_at, _estado_plan(_sub(b.id)) as estado from businesses b
  ), pagos as (
    select s.plan_id, p.name, p.price, p.sort from subscriptions s join plans p on p.id = s.plan_id
    where _estado_plan(s) in ('activo', 'en_mora')
  ), semanas as (
    select g::date as semana from generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '1 week') g
  )
  select json_build_object(
    'businesses', (select count(*) from n),
    'trial', (select count(*) from n where estado = 'prueba'),
    'active', (select count(*) from n where estado = 'activo'),
    'past_due', (select count(*) from n where estado = 'en_mora'),
    'expired', (select count(*) from n where estado = 'vencido'),
    'suspended', (select count(*) from n where estado = 'suspendido'),
    'canceled', (select count(*) from subscriptions where status = 'canceled'),
    'mrr', coalesce((select sum(price) from pagos), 0),
    'paying', (select count(*) from pagos),
    'by_plan', coalesce((select json_agg(json_build_object('plan', name, 'n', c, 'mrr', m) order by srt) from (select name, min(sort) as srt, count(*) as c, sum(price) as m from pagos group by name) q), '[]'::json),
    'by_rubro', coalesce((select json_agg(json_build_object('rubro', rubro, 'n', c) order by c desc) from (select rubro, count(*) as c from n group by rubro) q), '[]'::json),
    'signups', (select json_agg(json_build_object('week', s.semana, 'n', (select count(*) from n where date_trunc('week', n.created_at)::date = s.semana)) order by s.semana) from semanas s),
    'signups_30d', (select count(*) from n where created_at > now() - interval '30 days'),
    'appointments', (select count(*) from appointments),
    'appointments_30d', (select count(*) from appointments where created_at > now() - interval '30 days'),
    'web_30d', (select count(*) from appointments where created_at > now() - interval '30 days' and source = 'web'),
    'clients', (select count(*) from clients),
    'accounts', (select count(*) from auth.users),
    'trials_ending', coalesce((
      select json_agg(json_build_object('id', b.id, 'name', b.name, 'trial_ends_at', s.trial_ends_at) order by s.trial_ends_at)
      from subscriptions s join businesses b on b.id = s.business_id
      where s.status = 'trial' and s.trial_ends_at between now() and now() + interval '5 days'), '[]'::json)
  ) into r;
  return r;
end $$;

-- Lista de negocios con búsqueda y filtros. p_estado: prueba | activo | en_mora | baja | vencido | suspendido
create or replace function admin_businesses(p_q text default null, p_rubro text default null, p_plan text default null, p_estado text default null,
                                            p_limit int default 50, p_offset int default 0) returns json
language plpgsql stable security definer set search_path = public as $$
declare r json; q text := nullif(trim(coalesce(p_q, '')), '');
begin
  perform _solo_admin();
  with base as (
    select b.id, b.name, b.slug, b.rubro, b.logo_url, b.created_at, b.brand_id, u.email as owner_email, s as sub, _estado_plan(s) as estado
    from businesses b
    left join auth.users u on u.id = b.owner_id
    cross join lateral _sub(b.id) s
  ), filtrado as (
    select x.* from base x
    where (q is null or x.name ilike '%' || q || '%' or x.slug ilike '%' || q || '%' or x.owner_email ilike '%' || q || '%')
      and (nullif(p_rubro, '') is null or x.rubro = p_rubro)
      and (nullif(p_plan, '') is null or (x.sub).plan_id = p_plan or (p_plan = 'ninguno' and (x.sub).plan_id is null))
      and (nullif(p_estado, '') is null or x.estado = p_estado)
  )
  select json_build_object(
    'total', (select count(*) from filtrado),
    'items', coalesce((
      select json_agg(json_build_object(
        'id', f.id, 'name', f.name, 'slug', f.slug, 'rubro', f.rubro, 'logo_url', f.logo_url, 'created_at', f.created_at, 'owner_email', f.owner_email,
        'estado', f.estado, 'status', (f.sub).status, 'plan_id', (f.sub).plan_id, 'plan', (select p.name from plans p where p.id = (f.sub).plan_id),
        'trial_ends_at', (f.sub).trial_ends_at, 'current_period_end', (f.sub).current_period_end, 'provider', (f.sub).provider,
        'brand', (select br.name from brands br where br.id = f.brand_id),
        'is_site', (f.sub).business_id is distinct from f.id,
        'professionals', (select count(*) from professionals pr where pr.business_id = f.id and pr.active and pr.archived_at is null),
        'appointments_30d', (select count(*) from appointments a where a.business_id = f.id and a.created_at > now() - interval '30 days'),
        'last_activity', (select max(a.created_at) from appointments a where a.business_id = f.id)
      ) order by f.created_at desc)
      from (select * from filtrado order by created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 200) offset greatest(coalesce(p_offset, 0), 0)) f
    ), '[]'::json)
  ) into r;
  return r;
end $$;

-- Ficha de un negocio
create or replace function admin_business(p_id uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare b businesses%rowtype; s subscriptions; r json;
begin
  perform _solo_admin();
  select * into b from businesses where id = p_id;
  if not found then return null; end if;
  s := _sub(p_id);
  select json_build_object(
    'business', json_build_object('id', b.id, 'name', b.name, 'slug', b.slug, 'rubro', b.rubro, 'address', b.address, 'whatsapp', b.whatsapp,
      'instagram', b.instagram, 'logo_url', b.logo_url, 'created_at', b.created_at, 'online_booking', b.online_booking, 'team_size', b.team_size),
    'owner', (select json_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
                                       'name', u.raw_user_meta_data ->> 'full_name', 'phone', u.raw_user_meta_data ->> 'phone')
              from auth.users u where u.id = b.owner_id),
    'subscription', json_build_object('business_id', s.business_id, 'status', s.status, 'estado', _estado_plan(s), 'plan_id', s.plan_id,
      'plan', (select _plan_json(p) from plans p where p.id = s.plan_id), 'trial_ends_at', s.trial_ends_at, 'current_period_end', s.current_period_end,
      'provider', s.provider, 'external_id', s.external_id, 'payer', s.external_payer, 'canceled_at', s.canceled_at,
      'suspended_reason', s.suspended_reason, 'created_at', s.created_at),
    'principal', (select json_build_object('id', x.id, 'name', x.name) from businesses x where x.id = s.business_id and x.id <> b.id),
    'brand', (select json_build_object('id', br.id, 'name', br.name) from brands br where br.id = b.brand_id),
    'sites', coalesce((select json_agg(json_build_object('id', x.id, 'name', x.name, 'slug', x.slug) order by x.created_at)
                       from businesses x where b.brand_id is not null and x.brand_id = b.brand_id and x.id <> b.id), '[]'::json),
    'usage', json_build_object(
      'appointments', (select count(*) from appointments a where a.business_id = b.id),
      'appointments_30d', (select count(*) from appointments a where a.business_id = b.id and a.created_at > now() - interval '30 days'),
      'web_30d', (select count(*) from appointments a where a.business_id = b.id and a.created_at > now() - interval '30 days' and a.source = 'web'),
      'clients', (select count(*) from clients c where c.business_id = b.id),
      'professionals', (select count(*) from professionals pr where pr.business_id = b.id and pr.active and pr.archived_at is null),
      'services', (select count(*) from services sv where sv.business_id = b.id and sv.active),
      'products', (select count(*) from products pd where pd.business_id = b.id and pd.active),
      'income_30d', coalesce((select sum(p.amount) from payments p where p.business_id = b.id and p.voided_at is null and p.created_at > now() - interval '30 days'), 0),
      'last_activity', (select max(a.created_at) from appointments a where a.business_id = b.id)),
    'team', coalesce((select json_agg(json_build_object('email', u.email, 'role', m.role,
                        'name', (select pr.name from professionals pr where pr.business_id = b.id and pr.user_id = m.user_id limit 1))
                        order by case m.role when 'dueno' then 0 when 'encargado' then 1 else 2 end, u.email)
                      from members m join auth.users u on u.id = m.user_id where m.business_id = b.id), '[]'::json),
    'note', coalesce((select n.note from admin_notes n where n.business_id = b.id), ''),
    'events', coalesce((select json_agg(json_build_object('kind', e.kind, 'detail', e.detail, 'actor_kind', e.actor_kind,
                          'actor', (select u.email from auth.users u where u.id = e.actor), 'created_at', e.created_at) order by e.created_at desc)
                        from (select * from subscription_events where business_id in (b.id, s.business_id) order by created_at desc limit 30) e), '[]'::json),
    'plans', coalesce((select json_agg(_plan_json(x) order by x.sort, x.price) from plans x), '[]'::json)
  ) into r;
  return r;
end $$;

-- Acciones sobre la suscripción de un negocio.
-- extender_prueba {days} · plan {plan_id} · pago_manual {months | until, plan_id?} · suspender {reason} · reactivar · nota {note}
create or replace function admin_action(p_business uuid, p_action text, p_value jsonb default '{}'::jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare s subscriptions; v jsonb := coalesce(p_value, '{}'::jsonb); dias int; meses int; hasta timestamptz; plan text;
begin
  perform _solo_admin();
  if not exists (select 1 from businesses where id = p_business) then raise exception 'Ese negocio no existe'; end if;

  if p_action = 'nota' then
    insert into admin_notes(business_id, note, updated_by) values (p_business, left(coalesce(v ->> 'note', ''), 4000), auth.uid())
    on conflict (business_id) do update set note = excluded.note, updated_by = excluded.updated_by, updated_at = now();
    return json_build_object('ok', true);
  end if;

  s := _sub(p_business);
  if s.business_id is null then
    insert into subscriptions(business_id) values (p_business) on conflict do nothing;
    s := _sub(p_business);
  end if;

  if p_action = 'extender_prueba' then
    dias := coalesce((v ->> 'days')::int, 0);
    if dias < 1 or dias > 365 then raise exception 'Los días tienen que ser entre 1 y 365'; end if;
    if s.status in ('active', 'past_due') and _estado_plan(s) <> 'vencido' then raise exception 'Ese negocio ya tiene un plan pago'; end if;
    update subscriptions set status = case when status = 'suspended' then status else 'trial' end,
      prev_status = case when status = 'suspended' then 'trial' else null end,
      trial_ends_at = greatest(trial_ends_at, now()) + make_interval(days => dias), canceled_at = null, updated_at = now()
    where business_id = s.business_id;
    perform _sub_event(s.business_id, 'prueba_extendida', jsonb_build_object('dias', dias), 'admin');

  elsif p_action = 'plan' then
    plan := nullif(v ->> 'plan_id', '');
    if plan is not null and not exists (select 1 from plans where id = plan) then raise exception 'Ese plan no existe'; end if;
    update subscriptions set plan_id = plan, updated_at = now() where business_id = s.business_id;
    perform _sub_event(s.business_id, 'plan_cambiado', jsonb_build_object('plan', plan, 'antes', s.plan_id), 'admin');

  elsif p_action = 'pago_manual' then
    plan := coalesce(nullif(v ->> 'plan_id', ''), s.plan_id);
    if plan is null or not exists (select 1 from plans where id = plan) then raise exception 'Elegí un plan antes de marcarlo pago'; end if;
    if s.provider = 'mercadopago' and s.external_id is not null and s.status in ('active', 'past_due') then
      raise exception 'Tiene un débito activo en Mercado Pago: dalo de baja antes de pasarlo a pago manual';
    end if;
    if v ? 'until' then
      hasta := ((v ->> 'until')::date + 1)::timestamp at time zone 'America/Argentina/Buenos_Aires';
    else
      meses := coalesce((v ->> 'months')::int, 1);
      if meses < 1 or meses > 36 then raise exception 'Los meses tienen que ser entre 1 y 36'; end if;
      hasta := greatest(case when s.provider = 'manual' then coalesce(s.current_period_end, now()) else now() end, now()) + make_interval(months => meses);
    end if;
    if hasta <= now() then raise exception 'La fecha tiene que ser de acá en adelante'; end if;
    update subscriptions set plan_id = plan, provider = 'manual', external_id = null, current_period_end = hasta, canceled_at = null,
      status = case when status = 'suspended' then status else 'active' end,
      prev_status = case when status = 'suspended' then 'active' else null end, updated_at = now()
    where business_id = s.business_id;
    perform _sub_event(s.business_id, 'pago_manual', jsonb_build_object('plan', plan, 'hasta', hasta, 'nota', nullif(v ->> 'note', '')), 'admin');
    perform _notify(s.business_id, 'plan', '¡Tu plan está activo!', 'Registramos tu pago. Gracias por sumarte.', '{}'::jsonb, null, null, true);

  elsif p_action = 'suspender' then
    if s.status = 'suspended' then return json_build_object('ok', true); end if;
    update subscriptions set prev_status = status, status = 'suspended', suspended_reason = nullif(trim(coalesce(v ->> 'reason', '')), ''), updated_at = now()
    where business_id = s.business_id;
    perform _sub_event(s.business_id, 'suspendida', jsonb_build_object('motivo', nullif(trim(coalesce(v ->> 'reason', '')), '')), 'admin');

  elsif p_action = 'reactivar' then
    if s.status <> 'suspended' then return json_build_object('ok', true); end if;
    update subscriptions set status = coalesce(prev_status, 'trial'), prev_status = null, suspended_reason = null, updated_at = now()
    where business_id = s.business_id;
    perform _sub_event(s.business_id, 'reactivada', jsonb_build_object('estado', coalesce(s.prev_status, 'trial')), 'admin');

  else
    raise exception 'Acción desconocida';
  end if;
  return json_build_object('ok', true);
end $$;

-- "Ver como": un resumen del panel de ese negocio, solo para mirar
create or replace function admin_peek(p_id uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare b businesses%rowtype; r json; hoy date;
begin
  perform _solo_admin();
  select * into b from businesses where id = p_id;
  if not found then return null; end if;
  hoy := (now() at time zone b.timezone)::date;
  select json_build_object(
    'business', json_build_object('id', b.id, 'name', b.name, 'slug', b.slug, 'rubro', b.rubro, 'logo_url', b.logo_url, 'address', b.address,
                                  'online_booking', b.online_booking and _puede_operar(b.id)),
    'today', coalesce((select json_agg(json_build_object('starts_at', a.starts_at, 'status', a.status, 'service', a.service_name, 'price', a.price,
                         'source', a.source, 'client', (select split_part(c.name, ' ', 1) from clients c where c.id = a.client_id),
                         'professional', (select p.name from professionals p where p.id = a.professional_id)) order by a.starts_at)
                       from appointments a where a.business_id = b.id and (a.starts_at at time zone b.timezone)::date = hoy), '[]'::json),
    'stats', json_build_object(
      'income_today', coalesce((select sum(p.amount) from payments p where p.business_id = b.id and p.voided_at is null and (p.created_at at time zone b.timezone)::date = hoy), 0),
      'income_month', coalesce((select sum(p.amount) from payments p where p.business_id = b.id and p.voided_at is null
                                and date_trunc('month', p.created_at at time zone b.timezone) = date_trunc('month', now() at time zone b.timezone)), 0),
      'month', (select count(*) from appointments a where a.business_id = b.id and a.status in ('reservado', 'confirmado', 'completado')
                and date_trunc('month', a.starts_at at time zone b.timezone) = date_trunc('month', now() at time zone b.timezone)),
      'upcoming', (select count(*) from appointments a where a.business_id = b.id and a.status in ('reservado', 'confirmado') and a.starts_at > now()),
      'clients', (select count(*) from clients c where c.business_id = b.id),
      'new_clients_30d', (select count(*) from clients c where c.business_id = b.id and c.created_at > now() - interval '30 days')),
    'week', (select json_agg(json_build_object('day', g::date, 'n', (select count(*) from appointments a where a.business_id = b.id
                and a.status in ('reservado', 'confirmado', 'completado') and (a.starts_at at time zone b.timezone)::date = g::date)) order by g)
             from generate_series(hoy - 6, hoy + 7, interval '1 day') g),
    'team', coalesce((select json_agg(json_build_object('name', p.name, 'active', p.active, 'photo_url', p.photo_url, 'linked', p.user_id is not null) order by p.sort, p.created_at)
                      from professionals p where p.business_id = b.id and p.archived_at is null), '[]'::json),
    'services', coalesce((select json_agg(json_build_object('name', sv.name, 'price', sv.price, 'duration_min', sv.duration_min, 'active', sv.active) order by sv.sort, sv.created_at)
                          from services sv where sv.business_id = b.id), '[]'::json),
    'hours', coalesce((select json_agg(json_build_object('weekday', h.weekday, 'opens', h.opens, 'closes', h.closes) order by h.weekday, h.opens)
                       from business_hours h where h.business_id = b.id), '[]'::json)
  ) into r;
  return r;
end $$;

-- =====================================================================
-- 11. Web pública: con el plan vencido o suspendido no se toman reservas
-- =====================================================================
-- (parten de las versiones de 0003 y 0004; lo único nuevo es _puede_operar)
create or replace function _slots(p_business uuid, p_dur int, p_professional uuid, p_date date, p_exclude uuid default null)
returns table(professional_id uuid, starts_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  b businesses%rowtype;
  hoy date;
begin
  select * into b from businesses where id = p_business;
  if not found or p_dur is null or p_dur <= 0 then return; end if;
  if not _puede_operar(b.id) then return; end if;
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

create or replace function public_slots(p_slug text, p_service uuid, p_professional uuid, p_date date)
returns table(professional_id uuid, starts_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  b businesses%rowtype;
  dur int;
begin
  select * into b from businesses where slug = p_slug;
  if not found or not b.online_booking or not _puede_operar(b.id) then return; end if;
  select s.duration_min into dur from services s where s.id = p_service and s.business_id = b.id and s.active;
  if dur is null then return; end if;
  return query select s.professional_id, s.starts_at from _slots(b.id, dur, p_professional, p_date) s;
end $$;

-- 'online_booking' ahora es "reservas prendidas Y plan al día": la web ya sabe mostrar WhatsApp cuando viene en false
create or replace function public_business(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', b.id, 'name', b.name, 'slug', b.slug, 'rubro', b.rubro, 'address', b.address,
    'whatsapp', b.whatsapp, 'instagram', b.instagram, 'description', b.description,
    'require_email', b.require_email, 'require_phone', b.require_phone, 'days_ahead', b.days_ahead,
    'logo_url', b.logo_url, 'cover_url', b.cover_url, 'brand_color', b.brand_color, 'gallery', b.gallery,
    'transfer_alias', b.transfer_alias, 'lat', b.lat, 'lng', b.lng, 'site', b.site,
    'online_booking', b.online_booking and _puede_operar(b.id),
    'cancel_limit_hours', b.cancel_limit_hours, 'reschedule_limit_hours', b.reschedule_limit_hours,
    'services', coalesce((select json_agg(json_build_object('id',s.id,'name',s.name,'price',s.price,'duration_min',s.duration_min,'category',s.category) order by s.sort, s.created_at)
                 from services s where s.business_id = b.id and s.active), '[]'::json),
    'professionals', coalesce((select json_agg(json_build_object('id',p.id,'name',p.name,'photo_url',p.photo_url) order by p.sort, p.created_at)
                 from professionals p where p.business_id = b.id and p.active), '[]'::json),
    'hours', coalesce((select json_agg(json_build_object('weekday',h.weekday,'opens',h.opens,'closes',h.closes) order by h.weekday, h.opens)
                 from business_hours h where h.business_id = b.id), '[]'::json)
  ) from businesses b where b.slug = p_slug;
$$;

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
  if not b.online_booking or not _puede_operar(b.id) then raise exception '% no está tomando reservas online. Escribiles por WhatsApp.', b.name; end if;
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

  -- tarjeta de sellos: si el programa está activo, el cliente ya sale con la suya
  if exists (select 1 from loyalty_programs lp where lp.business_id = b.id and lp.active) then
    perform _ensure_card(b.id, cid);
  end if;

  return json_build_object('token', ap.manage_token, 'status', ap.status, 'card', _card_summary(cid));
end $$;

create or replace function public_card(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'business', b.name, 'slug', b.slug, 'rubro', b.rubro, 'logo_url', b.logo_url, 'brand_color', b.brand_color,
    'online_booking', b.online_booking and _puede_operar(b.id),
    'client', split_part(c.name, ' ', 1),
    'active', lp.active, 'visits_required', lp.visits_required, 'reward', lp.reward, 'milestones', lp.milestones,
    'stamps', k.stamps, 'redeemed', k.redeemed, 'rounds', k.rounds,
    'events', coalesce((select json_agg(json_build_object('kind', e.kind, 'stamps', e.stamps, 'reward', e.reward, 'created_at', e.created_at) order by e.created_at desc)
                        from (select * from loyalty_events where card_id = k.id order by created_at desc limit 8) e), '[]'::json))
  from loyalty_cards k
  join businesses b on b.id = k.business_id
  join clients c on c.id = k.client_id
  join loyalty_programs lp on lp.business_id = k.business_id
  where k.token = p_token;
$$;

-- =====================================================================
-- 12. Permisos de las funciones
-- =====================================================================
-- De uso interno (las llaman otras funciones y los triggers)
revoke all on function _sub(uuid) from public, anon, authenticated;
revoke all on function _estado_plan(subscriptions) from public, anon, authenticated;
revoke all on function _puede_operar(uuid) from public, anon, authenticated;
revoke all on function _sub_event(uuid, text, jsonb, text) from public, anon, authenticated;
revoke all on function _motivo_sin_sede(uuid) from public, anon, authenticated;
revoke all on function _cuando(timestamptz, text) from public, anon, authenticated;
revoke all on function _notify(uuid, text, text, text, jsonb, uuid, text, boolean) from public, anon, authenticated;
revoke all on function _avisar_plan(subscriptions) from public, anon, authenticated;
revoke all on function _avisar_pruebas() from public, anon, authenticated;
revoke all on function _plan_json(plans) from public, anon, authenticated;
revoke all on function _uso_plan(uuid) from public, anon, authenticated;
revoke all on function _plan_no_alcanza(uuid, plans) from public, anon, authenticated;
revoke all on function _solo_admin() from public, anon, authenticated;
-- Solo la service key (Pages Functions)
revoke all on function billing_context(uuid, uuid, text) from public, anon, authenticated;
revoke all on function billing_apply(uuid, text, text, text, timestamptz, text, jsonb) from public, anon, authenticated;
grant execute on function billing_context(uuid, uuid, text) to service_role;
grant execute on function billing_apply(uuid, text, text, text, timestamptz, text, jsonb) to service_role;
-- is_platform_admin() se usa en una policy de plans, que también lee la web sin login: queda abierta (a un anónimo le da false)
revoke all on function is_platform_admin() from public;
grant execute on function is_platform_admin() to anon, authenticated;
-- Cuentas logueadas
revoke all on function ensure_brand(uuid) from public, anon;
revoke all on function brand_summary(uuid) from public, anon;
revoke all on function my_subscription(uuid) from public, anon;
revoke all on function choose_plan(uuid, text) from public, anon;
revoke all on function cancel_subscription(uuid, text) from public, anon;
revoke all on function resume_subscription(uuid) from public, anon;
revoke all on function mark_notifications_read(uuid, uuid[]) from public, anon;
revoke all on function admin_overview() from public, anon;
revoke all on function admin_businesses(text, text, text, text, int, int) from public, anon;
revoke all on function admin_business(uuid) from public, anon;
revoke all on function admin_action(uuid, text, jsonb) from public, anon;
revoke all on function admin_peek(uuid) from public, anon;
revoke all on function accept_invite(text) from public, anon;
grant execute on function ensure_brand(uuid) to authenticated;
grant execute on function brand_summary(uuid) to authenticated;
grant execute on function my_subscription(uuid) to authenticated;
grant execute on function choose_plan(uuid, text) to authenticated;
grant execute on function cancel_subscription(uuid, text) to authenticated;
grant execute on function resume_subscription(uuid) to authenticated;
grant execute on function mark_notifications_read(uuid, uuid[]) to authenticated;
grant execute on function admin_overview() to authenticated;
grant execute on function admin_businesses(text, text, text, text, int, int) to authenticated;
grant execute on function admin_business(uuid) to authenticated;
grant execute on function admin_action(uuid, text, jsonb) to authenticated;
grant execute on function admin_peek(uuid) to authenticated;
grant execute on function accept_invite(text) to authenticated;
-- Web pública
revoke all on function public_slots(text, uuid, uuid, date) from public;
revoke all on function public_business(text) from public;
revoke all on function public_book(text, uuid, uuid, timestamptz, text, text, text, text) from public;
revoke all on function public_card(uuid) from public;
grant execute on function public_slots(text, uuid, uuid, date) to anon, authenticated;
grant execute on function public_business(text) to anon, authenticated;
grant execute on function public_book(text, uuid, uuid, timestamptz, text, text, text, text) to anon, authenticated;
grant execute on function public_card(uuid) to anon, authenticated;

-- =====================================================================
-- 13. Panel en vivo: los avisos llegan solos
-- =====================================================================
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- =====================================================================
-- 14. Superadmins
-- =====================================================================
-- Para sumar a alguien más, corré esta línea con su mail (se puede correr las veces que haga falta):
-- insert into platform_admins select id from auth.users where email in ('costanzovalentino09@gmail.com') on conflict do nothing;
insert into platform_admins (user_id) select id from auth.users where email in ('costanzovalentino09@gmail.com') on conflict do nothing;
