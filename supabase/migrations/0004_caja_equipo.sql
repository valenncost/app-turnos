-- App de turnos · 0004
-- Comisiones y sueldos, productos y stock, cierre de caja, anular cobros, tarjeta de sellos,
-- fotos y notas privadas en la ficha del cliente, y archivar gente del equipo.
-- Se puede correr más de una vez sin romper nada.

-- =====================================================================
-- 1. Equipo: archivar + cómo cobra cada uno
-- =====================================================================
alter table professionals add column if not exists archived_at timestamptz;

-- archivado = no atiende más (la agenda, la web y los horarios libres ya miran "active")
create or replace function on_professional_archived() returns trigger
language plpgsql as $$
begin
  if new.archived_at is not null then new.active := false; end if;
  return new;
end $$;
drop trigger if exists trg_professional_archived on professionals;
create trigger trg_professional_archived before insert or update on professionals
for each row execute function on_professional_archived();

-- Comisión y ciclo de pago. Va en una tabla aparte para que un profesional no vea lo que cobra otro.
-- close_day: semanal = día de la semana (0 domingo … 6 sábado); quincenal = 1 a 15 (cierra ese día y 15 días después);
-- mensual = 1 a 28, o 0 para el último día del mes.
create table if not exists pay_settings (
  professional_id uuid primary key references professionals(id) on delete cascade,
  business_id uuid not null references businesses(id) on delete cascade,
  service_pct numeric(5,2) not null default 0 check (service_pct between 0 and 100),
  product_pct numeric(5,2) not null default 0 check (product_pct between 0 and 100),
  cycle text not null default 'mensual' check (cycle in ('semanal', 'quincenal', 'mensual')),
  close_day int not null default 0 check (close_day between 0 and 28),
  updated_at timestamptz not null default now()
);
create index if not exists pay_settings_business on pay_settings(business_id);

-- % distinto para un servicio puntual (si no hay fila, vale el % general de la persona)
create table if not exists service_commissions (
  business_id uuid not null references businesses(id) on delete cascade,
  professional_id uuid not null references professionals(id) on delete cascade,
  service_id uuid not null references services(id) on delete cascade,
  pct numeric(5,2) not null check (pct between 0 and 100),
  primary key (professional_id, service_id)
);

-- =====================================================================
-- 2. Productos y stock
-- =====================================================================
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  price numeric(12,2) not null default 0 check (price >= 0),
  cost numeric(12,2) check (cost is null or cost >= 0),
  stock int not null default 0 check (stock >= 0),
  low_stock int not null default 3 check (low_stock >= 0),
  photo_url text check (photo_url is null or photo_url ~ '^https://'),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists products_business on products(business_id, sort);

-- =====================================================================
-- 3. Liquidaciones (sueldos pagados), descuentos y adelantos
-- =====================================================================
create table if not exists payouts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  professional_id uuid not null references professionals(id) on delete cascade,
  period_from date not null,
  period_to date not null,
  production numeric(12,2) not null default 0,  -- servicios atendidos + productos vendidos
  commission numeric(12,2) not null default 0,
  advances numeric(12,2) not null default 0,
  deductions numeric(12,2) not null default 0,
  total numeric(12,2) generated always as (commission - advances - deductions) stored,
  detail jsonb not null default '[]'::jsonb,     -- cada línea que entró, tal como se pagó
  note text,
  paid_by uuid default auth.uid() references auth.users(id) on delete set null,
  paid_at timestamptz not null default now(),
  check (period_to >= period_from)
);
create index if not exists payouts_pro on payouts(professional_id, paid_at desc);
create index if not exists payouts_business on payouts(business_id, paid_at desc);

create table if not exists deductions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  professional_id uuid not null references professionals(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  concept text not null check (char_length(concept) between 2 and 80),
  applies_on date not null default current_date,
  payout_id uuid references payouts(id) on delete set null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists deductions_pro on deductions(professional_id, applies_on);

-- Gastos: de quién es el adelanto, con qué se pagó y en qué liquidación entró
alter table expenses add column if not exists professional_id uuid references professionals(id) on delete set null;
alter table expenses add column if not exists payout_id uuid references payouts(id) on delete set null;
alter table expenses add column if not exists method text not null default 'efectivo';
do $$ begin
  alter table expenses add constraint expenses_method check (method in ('efectivo', 'transferencia'));
exception when duplicate_object then null; end $$;

-- Turnos: en qué liquidación entró y cuánta comisión se pagó por él
alter table appointments add column if not exists payout_id uuid references payouts(id) on delete set null;
alter table appointments add column if not exists commission_paid numeric(12,2);

-- =====================================================================
-- 4. Cobros: quién vendió, anulados, y ventas de productos
-- =====================================================================
alter table payments add column if not exists professional_id uuid references professionals(id) on delete set null;
alter table payments add column if not exists voided_at timestamptz;
alter table payments add column if not exists voided_by uuid references auth.users(id) on delete set null;
alter table payments add column if not exists void_reason text;
do $$ begin
  alter table payments add constraint payments_anulado_con_motivo check (voided_at is null or char_length(trim(coalesce(void_reason, ''))) >= 3);
exception when duplicate_object then null; end $$;

create table if not exists product_sales (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  payment_id uuid not null references payments(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  professional_id uuid references professionals(id) on delete set null,  -- quién lo vendió
  name text not null,
  quantity int not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  unit_cost numeric(12,2) not null default 0 check (unit_cost >= 0),
  amount numeric(12,2) generated always as (quantity * unit_price) stored,
  payout_id uuid references payouts(id) on delete set null,
  commission_paid numeric(12,2),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists product_sales_business on product_sales(business_id, created_at);
create index if not exists product_sales_payment on product_sales(payment_id);

-- =====================================================================
-- 5. Cierre de caja
-- =====================================================================
create table if not exists cash_closings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  day date not null,
  opening_cash numeric(12,2) not null default 0 check (opening_cash >= 0),   -- cambio con el que arrancó la caja
  cash_in numeric(12,2) not null default 0,       -- cobrado en efectivo
  transfer_in numeric(12,2) not null default 0,   -- cobrado por transferencia
  cash_out numeric(12,2) not null default 0,      -- gastos pagados en efectivo
  transfer_out numeric(12,2) not null default 0,  -- gastos pagados por transferencia
  cash_expected numeric(12,2) generated always as (opening_cash + cash_in - cash_out) stored,
  cash_counted numeric(12,2) not null check (cash_counted >= 0),
  difference numeric(12,2) generated always as (cash_counted - (opening_cash + cash_in - cash_out)) stored,
  note text,
  detail jsonb not null default '{}'::jsonb,
  closed_by uuid default auth.uid() references auth.users(id) on delete set null,
  closed_at timestamptz not null default now(),
  unique (business_id, day)
);

-- =====================================================================
-- 6. Tarjeta de sellos
-- =====================================================================
create table if not exists loyalty_programs (
  business_id uuid primary key references businesses(id) on delete cascade,
  active boolean not null default false,
  visits_required int not null default 10 check (visits_required between 2 and 30),
  reward text not null default '' check (char_length(reward) <= 80),
  milestones jsonb not null default '[]'::jsonb,  -- premios intermedios: [{ "at": 5, "reward": "…" }]
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(milestones) = 'array' and jsonb_array_length(milestones) <= 5)
);

create table if not exists loyalty_cards (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  client_id uuid not null unique references clients(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  stamps int not null default 0 check (stamps >= 0),
  redeemed int[] not null default '{}',   -- premios intermedios ya canjeados en esta vuelta
  rounds int not null default 0,          -- tarjetas completas ya canjeadas
  created_at timestamptz not null default now()
);
create index if not exists loyalty_cards_business on loyalty_cards(business_id);

create table if not exists loyalty_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  card_id uuid not null references loyalty_cards(id) on delete cascade,
  kind text not null check (kind in ('sello', 'ajuste', 'canje')),
  stamps int not null default 0,          -- cuánto movió la tarjeta (+1, -1, -10…)
  reward text,
  appointment_id uuid unique references appointments(id) on delete set null,  -- un sello por turno, nunca dos
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists loyalty_events_card on loyalty_events(card_id, created_at desc);

-- =====================================================================
-- 7. Ficha del cliente: fotos antes/después y notas privadas
-- =====================================================================
alter table businesses add column if not exists private_notes boolean;
-- la primera vez queda prendido para psicología; después manda lo que elija el negocio
update businesses set private_notes = (rubro = 'psicologia') where private_notes is null;
alter table businesses alter column private_notes set default false;
alter table businesses alter column private_notes set not null;

-- un consultorio de psicología arranca con las notas privadas prendidas
create or replace function on_business_defaults() returns trigger
language plpgsql as $$
begin
  if new.rubro = 'psicologia' then new.private_notes := true; end if;
  return new;
end $$;
drop trigger if exists trg_business_defaults on businesses;
create trigger trg_business_defaults before insert on businesses
for each row execute function on_business_defaults();

create table if not exists client_photos (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,  -- la visita
  kind text not null check (kind in ('antes', 'despues')),
  path text not null,                     -- ruta en el bucket privado "fichas"
  taken_on date not null default current_date,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists client_photos_client on client_photos(client_id, taken_on desc);

-- Notas privadas: solo las lee quien las escribió (ni el dueño)
create table if not exists client_notes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 8000),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists client_notes_client on client_notes(client_id, created_at desc);

-- =====================================================================
-- 8. RLS
-- =====================================================================
alter table pay_settings enable row level security;
alter table service_commissions enable row level security;
alter table products enable row level security;
alter table payouts enable row level security;
alter table deductions enable row level security;
alter table product_sales enable row level security;
alter table cash_closings enable row level security;
alter table loyalty_programs enable row level security;
alter table loyalty_cards enable row level security;
alter table loyalty_events enable row level security;
alter table client_photos enable row level security;
alter table client_notes enable row level security;

-- Cómo cobra cada uno: dueño y encargado, todo; el profesional, solo lo suyo (y no lo cambia)
drop policy if exists pay_settings_select on pay_settings;
create policy pay_settings_select on pay_settings for select using (is_manager(business_id) or (is_member(business_id) and is_my_professional(professional_id)));
drop policy if exists pay_settings_write on pay_settings;
create policy pay_settings_write on pay_settings for all using (is_manager(business_id)) with check (is_manager(business_id));

drop policy if exists service_commissions_select on service_commissions;
create policy service_commissions_select on service_commissions for select using (is_manager(business_id) or (is_member(business_id) and is_my_professional(professional_id)));
drop policy if exists service_commissions_write on service_commissions;
create policy service_commissions_write on service_commissions for all using (is_manager(business_id)) with check (is_manager(business_id));

-- Productos: los ven todos (para vender); los cargan dueño y encargado. El stock de una venta lo descuenta sell().
drop policy if exists products_select on products;
create policy products_select on products for select using (is_member(business_id));
drop policy if exists products_write on products;
create policy products_write on products for all using (is_manager(business_id)) with check (is_manager(business_id));

-- Liquidaciones: se crean solo con pay_period(). El profesional ve las suyas.
drop policy if exists payouts_select on payouts;
create policy payouts_select on payouts for select using (is_manager(business_id) or (is_member(business_id) and is_my_professional(professional_id)));

drop policy if exists deductions_select on deductions;
create policy deductions_select on deductions for select using (is_manager(business_id) or (is_member(business_id) and is_my_professional(professional_id)));
drop policy if exists deductions_write on deductions;
create policy deductions_write on deductions for all using (is_manager(business_id)) with check (is_manager(business_id));

-- Ventas de productos: se crean solo con sell(). El profesional ve las que vendió o cobró él.
drop policy if exists product_sales_select on product_sales;
create policy product_sales_select on product_sales for select using (
  is_manager(business_id) or (is_member(business_id) and (created_by = auth.uid() or is_my_professional(professional_id)))
);

-- Cobros: el profesional también ve los que se le asignaron como vendedor
drop policy if exists payments_select on payments;
create policy payments_select on payments for select using (
  is_manager(business_id)
  or (is_member(business_id) and (
    created_by = auth.uid()
    or is_my_professional(professional_id)
    or exists (select 1 from appointments a where a.id = payments.appointment_id and is_my_professional(a.professional_id))
  ))
);

drop policy if exists cash_closings_all on cash_closings;
create policy cash_closings_all on cash_closings for all using (is_manager(business_id)) with check (is_manager(business_id));

drop policy if exists loyalty_programs_select on loyalty_programs;
create policy loyalty_programs_select on loyalty_programs for select using (is_member(business_id));
drop policy if exists loyalty_programs_write on loyalty_programs;
create policy loyalty_programs_write on loyalty_programs for all using (is_manager(business_id)) with check (is_manager(business_id));
-- Tarjetas y movimientos: se leen; los sellos y canjes pasan por las funciones de abajo
drop policy if exists loyalty_cards_select on loyalty_cards;
create policy loyalty_cards_select on loyalty_cards for select using (is_member(business_id));
drop policy if exists loyalty_events_select on loyalty_events;
create policy loyalty_events_select on loyalty_events for select using (is_member(business_id));

drop policy if exists client_photos_all on client_photos;
create policy client_photos_all on client_photos for all using (is_member(business_id)) with check (is_member(business_id));

drop policy if exists client_notes_select on client_notes;
create policy client_notes_select on client_notes for select using (created_by = auth.uid() and is_member(business_id));
drop policy if exists client_notes_insert on client_notes;
create policy client_notes_insert on client_notes for insert with check (created_by = auth.uid() and is_member(business_id));
drop policy if exists client_notes_update on client_notes;
create policy client_notes_update on client_notes for update using (created_by = auth.uid() and is_member(business_id)) with check (created_by = auth.uid() and is_member(business_id));
drop policy if exists client_notes_delete on client_notes;
create policy client_notes_delete on client_notes for delete using (created_by = auth.uid());

-- Un profesional puede tocar sus turnos, pero no marcarlos como liquidados ni cambiarles la comisión pagada.
-- (pg_trigger_depth() = 1: los cambios que vienen de un borrado en cascada no pasan por acá)
create or replace function guard_payout_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if pg_trigger_depth() = 1
     and (new.payout_id is distinct from old.payout_id or new.commission_paid is distinct from old.commission_paid)
     and not is_manager(new.business_id) then
    raise exception 'Solo el dueño o un encargado pueden liquidar sueldos';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_payout on appointments;
create trigger trg_guard_payout before update on appointments
for each row execute function guard_payout_fields();

-- =====================================================================
-- 9. Storage: fotos de clientes en un bucket privado
-- =====================================================================
-- Las fotos de productos van al bucket público "sitios" (<business_id>/productos/…), que ya existe.
-- Las de clientes van a "fichas" (<business_id>/clientes/<client_id>/…): privado, se ven con links firmados.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fichas', 'fichas', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function ficha_editable(object_name text) returns boolean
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
revoke all on function ficha_editable(text) from public, anon;
grant execute on function ficha_editable(text) to authenticated;

drop policy if exists fichas_select on storage.objects;
create policy fichas_select on storage.objects for select to authenticated
  using (bucket_id = 'fichas' and public.ficha_editable(name));
drop policy if exists fichas_insert on storage.objects;
create policy fichas_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'fichas' and public.ficha_editable(name));
drop policy if exists fichas_update on storage.objects;
create policy fichas_update on storage.objects for update to authenticated
  using (bucket_id = 'fichas' and public.ficha_editable(name))
  with check (bucket_id = 'fichas' and public.ficha_editable(name));
drop policy if exists fichas_delete on storage.objects;
create policy fichas_delete on storage.objects for delete to authenticated
  using (bucket_id = 'fichas' and public.ficha_editable(name));

-- =====================================================================
-- 10. Deuda del cliente: no cuentan los cobros anulados ni la parte de productos de un cobro
-- =====================================================================
create or replace function _client_debt(c uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select greatest(0,
    coalesce((select sum(a.price) from appointments a where a.client_id = c and a.status = 'completado'), 0)
    - coalesce((select sum(p.amount) from payments p where p.client_id = c and p.voided_at is null), 0)
    + coalesce((select sum(v.amount) from product_sales v join payments p on p.id = v.payment_id where p.client_id = c and p.voided_at is null), 0));
$$;
revoke all on function _client_debt(uuid) from public, anon, authenticated;

-- =====================================================================
-- 11. Comisiones: una sola cuenta para Sueldos, Mis comisiones y Analíticas
-- =====================================================================
-- Una línea por cada cosa que suma o resta en el sueldo de alguien:
--   servicio  = turno atendido. Comisión = (precio − costo interno del servicio) × % de la persona (o el % puntual de ese servicio)
--   producto  = producto vendido (de un cobro no anulado). Comisión = lo vendido × % de productos
--   adelanto  = gasto con categoría "adelanto" a nombre de la persona
--   descuento = descuento cargado en Sueldos
-- Dueño y encargado ven todas; el profesional, solo las suyas. payout_id null = todavía sin liquidar.
create or replace function payroll_lines(p_business uuid, p_from date default null, p_to date default null, p_professional uuid default null)
returns table(kind text, id uuid, professional_id uuid, day date, at timestamptz, name text, detail text,
              amount numeric, cost numeric, pct numeric, commission numeric, payout_id uuid)
language sql stable security definer set search_path = public as $$
  with b as (select bz.id, bz.timezone, is_manager(bz.id) as gestor from businesses bz where bz.id = p_business),
  x as (
    select 'servicio'::text as kind, a.id, a.professional_id, (a.starts_at at time zone b.timezone)::date as day, a.starts_at as at,
           a.service_name as name, c.name as detail, a.price as amount, least(coalesce(s.cost, 0), a.price) as cost,
           coalesce(sc.pct, ps.service_pct, 0) as pct, a.commission_paid, a.payout_id
    from appointments a join b on b.id = a.business_id
    left join services s on s.id = a.service_id
    left join clients c on c.id = a.client_id
    left join pay_settings ps on ps.professional_id = a.professional_id
    left join service_commissions sc on sc.professional_id = a.professional_id and sc.service_id = a.service_id
    where a.status = 'completado'
    union all
    select 'producto', v.id, v.professional_id, (v.created_at at time zone b.timezone)::date, v.created_at,
           v.name || case when v.quantity > 1 then ' ×' || v.quantity else '' end, null, v.amount, v.quantity * v.unit_cost,
           coalesce(ps.product_pct, 0), v.commission_paid, v.payout_id
    from product_sales v join b on b.id = v.business_id
    join payments p on p.id = v.payment_id and p.voided_at is null
    left join pay_settings ps on ps.professional_id = v.professional_id
    union all
    select 'adelanto', e.id, e.professional_id, e.spent_on, e.created_at, e.concept, null, e.amount, 0, 0, null, e.payout_id
    from expenses e join b on b.id = e.business_id
    where e.category = 'adelanto' and e.professional_id is not null
    union all
    select 'descuento', d.id, d.professional_id, d.applies_on, d.created_at, d.concept, null, d.amount, 0, 0, null, d.payout_id
    from deductions d join b on b.id = d.business_id
  )
  select x.kind, x.id, x.professional_id, x.day, x.at, x.name, x.detail, x.amount, x.cost, x.pct,
         case x.kind when 'servicio' then coalesce(x.commission_paid, round((x.amount - x.cost) * x.pct / 100))
                     when 'producto' then coalesce(x.commission_paid, round(x.amount * x.pct / 100))
                     else 0 end as commission,
         x.payout_id
  from x cross join b
  where (b.gestor or (x.professional_id is not null and is_my_professional(x.professional_id)))
    and (p_professional is null or x.professional_id = p_professional)
    and (p_from is null or x.day >= p_from)
    and (p_to is null or x.day <= p_to)
  order by x.at;
$$;

-- "Marcar como pagado": junta todo lo que está sin liquidar de esa persona hasta p_until, lo guarda con su detalle
-- y marca cada línea. Si se pide, anota el pago como gasto ("sueldos") para que la caja cierre.
-- Si los adelantos y descuentos superan la comisión, la diferencia pasa como descuento al período siguiente.
create or replace function pay_period(p_professional uuid, p_until date, p_note text default null,
                                      p_expense boolean default true, p_method text default 'efectivo')
returns json
language plpgsql security definer set search_path = public as $$
declare
  pr professionals%rowtype;
  v_prod numeric; v_com numeric; v_ade numeric; v_des numeric; v_det jsonb; v_min date; v_last date;
  v_from date; v_total numeric; pid uuid; hoy date;
begin
  select * into pr from professionals where id = p_professional;
  if not found or not is_manager(pr.business_id) then raise exception 'Solo el dueño o un encargado pueden liquidar sueldos'; end if;
  if p_until is null then raise exception 'Falta hasta qué día se paga'; end if;
  if p_method not in ('efectivo', 'transferencia') then raise exception 'Forma de pago inválida'; end if;
  perform pg_advisory_xact_lock(hashtext('pay:' || p_professional::text));

  select coalesce(sum(l.amount) filter (where l.kind in ('servicio', 'producto')), 0),
         coalesce(sum(l.commission), 0),
         coalesce(sum(l.amount) filter (where l.kind = 'adelanto'), 0),
         coalesce(sum(l.amount) filter (where l.kind = 'descuento'), 0),
         min(l.day),
         coalesce(jsonb_agg(jsonb_build_object('kind', l.kind, 'id', l.id, 'day', l.day, 'name', l.name, 'detail', l.detail,
                                               'amount', l.amount, 'cost', l.cost, 'pct', l.pct, 'commission', l.commission) order by l.at), '[]'::jsonb)
    into v_prod, v_com, v_ade, v_des, v_min, v_det
  from payroll_lines(pr.business_id, null, p_until, p_professional) l
  where l.payout_id is null;
  if v_min is null then raise exception 'No hay nada para liquidar hasta ese día'; end if;

  select max(period_to) into v_last from payouts where professional_id = p_professional;
  v_from := least(coalesce(v_last + 1, v_min), v_min, p_until);
  v_total := v_com - v_ade - v_des;
  select (now() at time zone b.timezone)::date into hoy from businesses b where b.id = pr.business_id;

  insert into payouts(business_id, professional_id, period_from, period_to, production, commission, advances, deductions, detail, note)
  values (pr.business_id, p_professional, v_from, greatest(p_until, v_from), v_prod, v_com, v_ade, v_des, v_det, nullif(trim(coalesce(p_note, '')), ''))
  returning id into pid;

  update appointments a set payout_id = pid, commission_paid = (l->>'commission')::numeric
    from jsonb_array_elements(v_det) l where l->>'kind' = 'servicio' and a.id = (l->>'id')::uuid;
  update product_sales v set payout_id = pid, commission_paid = (l->>'commission')::numeric
    from jsonb_array_elements(v_det) l where l->>'kind' = 'producto' and v.id = (l->>'id')::uuid;
  update expenses e set payout_id = pid
    from jsonb_array_elements(v_det) l where l->>'kind' = 'adelanto' and e.id = (l->>'id')::uuid;
  update deductions d set payout_id = pid
    from jsonb_array_elements(v_det) l where l->>'kind' = 'descuento' and d.id = (l->>'id')::uuid;

  if v_total > 0 and p_expense then
    insert into expenses(business_id, amount, concept, category, spent_on, professional_id, payout_id, method)
    values (pr.business_id, v_total, 'Sueldo de ' || pr.name, 'sueldos', hoy, p_professional, pid, p_method);
  elsif v_total < 0 then
    insert into deductions(business_id, professional_id, amount, concept, applies_on)
    values (pr.business_id, p_professional, -v_total, 'Saldo del período anterior', greatest(p_until, v_from) + 1);
  end if;

  return json_build_object('id', pid, 'period_from', v_from, 'period_to', greatest(p_until, v_from), 'production', v_prod,
                           'commission', v_com, 'advances', v_ade, 'deductions', v_des, 'total', v_total);
end $$;

-- =====================================================================
-- 12. Vender productos (solos o junto con el cobro de un turno)
-- =====================================================================
-- p_items: [{ "product_id": "…", "quantity": 2 }]. El precio sale del catálogo, no de lo que mande la app.
-- p_service_amount: lo que se cobra por el turno (0 si es una venta suelta). Efectivo + transferencia tiene que dar el total.
create or replace function sell(p_business uuid, p_items jsonb, p_method payment_method, p_cash numeric, p_transfer numeric,
                                p_seller uuid default null, p_appointment uuid default null, p_client uuid default null,
                                p_service_amount numeric default 0, p_concept text default null)
returns json
language plpgsql security definer set search_path = public as $$
declare
  ap appointments%rowtype;
  pr products%rowtype;
  it jsonb; q int; total numeric := 0; nombres text[] := '{}';
  pay_id uuid; seller uuid := p_seller; cli uuid := p_client; concepto text;
begin
  if not is_member(p_business) then raise exception 'No tenés permiso para hacer eso'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Elegí al menos un producto'; end if;
  if coalesce(p_service_amount, 0) < 0 or coalesce(p_cash, 0) < 0 or coalesce(p_transfer, 0) < 0 then raise exception 'Los montos no pueden ser negativos'; end if;

  if p_appointment is not null then
    select * into ap from appointments where id = p_appointment and business_id = p_business for update;
    if not found then raise exception 'Turno no encontrado'; end if;
    if not (is_manager(p_business) or is_my_professional(ap.professional_id)) then raise exception 'Ese turno no es tuyo'; end if;
    cli := ap.client_id;
    seller := coalesce(seller, ap.professional_id);
  end if;
  if seller is not null then
    if not exists (select 1 from professionals p where p.id = seller and p.business_id = p_business) then raise exception 'Esa persona no es del equipo'; end if;
    if not is_manager(p_business) and not is_my_professional(seller) then raise exception 'Solo podés anotar ventas tuyas'; end if;
  end if;
  if cli is not null and not exists (select 1 from clients c where c.id = cli and c.business_id = p_business) then raise exception 'Cliente no encontrado'; end if;

  -- stock: se bloquea cada producto y se revisa antes de tocar nada
  for it in select * from jsonb_array_elements(p_items) loop
    q := coalesce((it->>'quantity')::int, 0);
    if q <= 0 then raise exception 'La cantidad tiene que ser 1 o más'; end if;
    select * into pr from products where id = (it->>'product_id')::uuid and business_id = p_business for update;
    if not found or not pr.active then raise exception 'Ese producto ya no está a la venta'; end if;
    if pr.stock < q then
      raise exception '%', case when pr.stock = 0 then 'No queda stock de ' || pr.name else 'Solo quedan ' || pr.stock || ' de ' || pr.name end;
    end if;
    total := total + pr.price * q;
    nombres := nombres || (pr.name || case when q > 1 then ' ×' || q else '' end);
  end loop;
  if abs(coalesce(p_cash, 0) + coalesce(p_transfer, 0) - (total + coalesce(p_service_amount, 0))) > 0.01 then
    raise exception 'El monto no coincide con los productos. Actualizá la pantalla y probá de nuevo';
  end if;

  concepto := coalesce(nullif(trim(coalesce(p_concept, '')), ''),
                       case when p_appointment is not null then ap.service_name || ' + ' else '' end || array_to_string(nombres, ', '));
  insert into payments(business_id, appointment_id, client_id, method, cash_amount, transfer_amount, concept, professional_id)
  values (p_business, p_appointment, cli, p_method, coalesce(p_cash, 0), coalesce(p_transfer, 0), left(concepto, 200), seller)
  returning id into pay_id;

  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'quantity')::int;
    select * into pr from products where id = (it->>'product_id')::uuid;
    insert into product_sales(business_id, payment_id, product_id, professional_id, name, quantity, unit_price, unit_cost)
    values (p_business, pay_id, pr.id, seller, pr.name, q, pr.price, coalesce(pr.cost, 0));
    update products set stock = stock - q where id = pr.id;
  end loop;

  if p_appointment is not null and ap.status <> 'completado' then
    update appointments set status = 'completado' where id = p_appointment;
  end if;
  return json_build_object('payment_id', pay_id, 'total', total + coalesce(p_service_amount, 0), 'products', total);
end $$;

-- =====================================================================
-- 13. Anular un cobro (no se borra: queda con motivo y con quién lo anuló)
-- =====================================================================
create or replace function void_payment(p_id uuid, p_reason text) returns json
language plpgsql security definer set search_path = public as $$
declare pay payments%rowtype;
begin
  select * into pay from payments where id = p_id for update;
  if not found or not is_manager(pay.business_id) then raise exception 'Solo el dueño o un encargado pueden anular un cobro'; end if;
  if pay.voided_at is not null then raise exception 'Ese cobro ya estaba anulado'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Contá en pocas palabras por qué lo anulás'; end if;

  update payments set voided_at = now(), voided_by = auth.uid(), void_reason = trim(p_reason) where id = p_id;

  -- los productos vuelven al stock
  update products pr set stock = pr.stock + v.q
  from (select product_id, sum(quantity)::int as q from product_sales where payment_id = p_id and product_id is not null group by product_id) v
  where pr.id = v.product_id;

  -- el turno vuelve a "por cobrar" (si no quedó otro cobro y todavía no entró en una liquidación)
  if pay.appointment_id is not null then
    update appointments a set status = 'confirmado'
    where a.id = pay.appointment_id and a.status = 'completado' and a.payout_id is null
      and not exists (select 1 from payments p2 where p2.appointment_id = a.id and p2.voided_at is null);
  end if;
  return json_build_object('ok', true);
end $$;

-- =====================================================================
-- 14. Tarjeta de sellos: funciones
-- =====================================================================
create or replace function _ensure_card(b uuid, c uuid) returns loyalty_cards
language plpgsql security definer set search_path = public as $$
declare k loyalty_cards%rowtype;
begin
  insert into loyalty_cards(business_id, client_id) values (b, c) on conflict (client_id) do nothing;
  select * into k from loyalty_cards where client_id = c;
  return k;
end $$;
revoke all on function _ensure_card(uuid, uuid) from public, anon, authenticated;

-- El sello se suma solo cuando un turno pasa a "atendido" (y se saca si deja de estarlo)
create or replace function on_appointment_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
declare k loyalty_cards%rowtype; n int;
begin
  if new.status = 'completado' and new.client_id is not null and (tg_op = 'INSERT' or old.status is distinct from 'completado') then
    if exists (select 1 from loyalty_programs lp where lp.business_id = new.business_id and lp.active) then
      k := _ensure_card(new.business_id, new.client_id);
      insert into loyalty_events(business_id, card_id, kind, stamps, appointment_id) values (new.business_id, k.id, 'sello', 1, new.id)
      on conflict (appointment_id) do nothing;
      get diagnostics n = row_count;
      if n > 0 then update loyalty_cards set stamps = stamps + 1 where id = k.id; end if;
    end if;
  elsif tg_op = 'UPDATE' and old.status = 'completado' and new.status <> 'completado' then
    with borrado as (delete from loyalty_events where appointment_id = new.id and kind = 'sello' returning card_id)
    update loyalty_cards c set stamps = greatest(0, c.stamps - 1) from borrado where c.id = borrado.card_id;
  end if;
  return new;
end $$;
drop trigger if exists trg_appointment_stamp on appointments;
create trigger trg_appointment_stamp after insert or update of status on appointments
for each row execute function on_appointment_stamp();

-- Con el programa activo, cada cliente tiene su tarjeta (los de antes y los que lleguen)
create or replace function on_loyalty_program_saved() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.active then
    insert into loyalty_cards(business_id, client_id) select c.business_id, c.id from clients c where c.business_id = new.business_id
    on conflict (client_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists trg_loyalty_program_saved on loyalty_programs;
create trigger trg_loyalty_program_saved after insert or update on loyalty_programs
for each row execute function on_loyalty_program_saved();

create or replace function on_client_card() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from loyalty_programs lp where lp.business_id = new.business_id and lp.active) then
    insert into loyalty_cards(business_id, client_id) values (new.business_id, new.id) on conflict (client_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists trg_client_card on clients;
create trigger trg_client_card after insert on clients
for each row execute function on_client_card();

-- La tarjeta de un cliente, para la ficha (la crea si todavía no existe). null si el negocio no armó su programa.
create or replace function loyalty_card(p_client uuid) returns json
language plpgsql security definer set search_path = public as $$
declare c clients%rowtype; lp loyalty_programs%rowtype; k loyalty_cards%rowtype;
begin
  select * into c from clients where id = p_client;
  if not found or not is_member(c.business_id) then raise exception 'Cliente no encontrado'; end if;
  select * into lp from loyalty_programs where business_id = c.business_id;
  if not found then return null; end if;
  k := _ensure_card(c.business_id, c.id);
  return json_build_object('token', k.token, 'stamps', k.stamps, 'redeemed', k.redeemed, 'rounds', k.rounds,
    'program', json_build_object('active', lp.active, 'visits_required', lp.visits_required, 'reward', lp.reward, 'milestones', lp.milestones),
    'events', coalesce((select json_agg(json_build_object('kind', e.kind, 'stamps', e.stamps, 'reward', e.reward, 'created_at', e.created_at) order by e.created_at desc)
                        from (select * from loyalty_events where card_id = k.id order by created_at desc limit 12) e), '[]'::json));
end $$;

-- Sumar o sacar sellos a mano desde la ficha
create or replace function loyalty_stamp(p_client uuid, p_delta int default 1) returns json
language plpgsql security definer set search_path = public as $$
declare c clients%rowtype; k loyalty_cards%rowtype; d int;
begin
  select * into c from clients where id = p_client;
  if not found or not is_member(c.business_id) then raise exception 'Cliente no encontrado'; end if;
  if not exists (select 1 from loyalty_programs where business_id = c.business_id) then raise exception 'Primero armá tu tarjeta de sellos'; end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 30 then raise exception 'Cantidad de sellos inválida'; end if;
  k := _ensure_card(c.business_id, c.id);
  select * into k from loyalty_cards where id = k.id for update;
  d := greatest(p_delta, -k.stamps);
  if d = 0 then return json_build_object('stamps', k.stamps); end if;
  update loyalty_cards set stamps = stamps + d where id = k.id;
  insert into loyalty_events(business_id, card_id, kind, stamps) values (c.business_id, k.id, 'ajuste', d);
  return json_build_object('stamps', k.stamps + d);
end $$;

-- Canjear: p_at null = el premio final (la tarjeta arranca de nuevo); p_at = N canjea el premio intermedio de la visita N
create or replace function loyalty_redeem(p_client uuid, p_at int default null) returns json
language plpgsql security definer set search_path = public as $$
declare c clients%rowtype; lp loyalty_programs%rowtype; k loyalty_cards%rowtype; premio text;
begin
  select * into c from clients where id = p_client;
  if not found or not is_member(c.business_id) then raise exception 'Cliente no encontrado'; end if;
  select * into lp from loyalty_programs where business_id = c.business_id;
  if not found then raise exception 'Primero armá tu tarjeta de sellos'; end if;
  k := _ensure_card(c.business_id, c.id);
  select * into k from loyalty_cards where id = k.id for update;

  if p_at is null then
    if k.stamps < lp.visits_required then raise exception 'Todavía le faltan % sellos', lp.visits_required - k.stamps; end if;
    update loyalty_cards set stamps = stamps - lp.visits_required, redeemed = '{}', rounds = rounds + 1 where id = k.id;
    insert into loyalty_events(business_id, card_id, kind, stamps, reward) values (c.business_id, k.id, 'canje', -lp.visits_required, lp.reward);
    return json_build_object('stamps', k.stamps - lp.visits_required, 'reward', lp.reward);
  end if;

  select m->>'reward' into premio from jsonb_array_elements(lp.milestones) m where (m->>'at')::int = p_at;
  if premio is null then raise exception 'Ese premio no existe'; end if;
  if k.stamps < p_at then raise exception 'Todavía no llegó a esa visita'; end if;
  if p_at = any(k.redeemed) then raise exception 'Ese premio ya se canjeó'; end if;
  update loyalty_cards set redeemed = redeemed || p_at where id = k.id;
  insert into loyalty_events(business_id, card_id, kind, stamps, reward) values (c.business_id, k.id, 'canje', 0, premio);
  return json_build_object('stamps', k.stamps, 'reward', premio);
end $$;

-- Lo que ve el cliente en /tarjeta/<token> (sin login)
create or replace function public_card(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'business', b.name, 'slug', b.slug, 'rubro', b.rubro, 'logo_url', b.logo_url, 'brand_color', b.brand_color,
    'online_booking', b.online_booking,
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

-- resumen de la tarjeta de un cliente para mostrar junto a su turno (null si el programa no está activo)
create or replace function _card_summary(c uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('token', k.token, 'stamps', k.stamps, 'visits_required', lp.visits_required, 'reward', lp.reward)
  from loyalty_cards k join loyalty_programs lp on lp.business_id = k.business_id and lp.active
  where k.client_id = c;
$$;
revoke all on function _card_summary(uuid) from public, anon, authenticated;

-- =====================================================================
-- 15. Web pública: la reserva y "mi turno" ahora traen la tarjeta de sellos
-- =====================================================================
-- (parten de la versión de 0003; lo único nuevo es 'card')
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

  -- tarjeta de sellos: si el programa está activo, el cliente ya sale con la suya
  if exists (select 1 from loyalty_programs lp where lp.business_id = b.id and lp.active) then
    perform _ensure_card(b.id, cid);
  end if;

  return json_build_object('token', ap.manage_token, 'status', ap.status, 'card', _card_summary(cid));
end $$;

create or replace function public_my_appointment(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('service', a.service_name, 'price', a.price, 'starts_at', a.starts_at, 'ends_at', a.ends_at,
    'status', a.status, 'professional', p.name, 'professional_id', a.professional_id, 'business', b.name, 'slug', b.slug, 'address', b.address,
    'whatsapp', b.whatsapp, 'cancel_limit_hours', b.cancel_limit_hours, 'reschedule_limit_hours', b.reschedule_limit_hours,
    'days_ahead', b.days_ahead, 'timezone', b.timezone, 'logo_url', b.logo_url, 'brand_color', b.brand_color,
    'professionals', coalesce((select json_agg(json_build_object('id', x.id, 'name', x.name) order by x.sort, x.created_at)
                               from professionals x where x.business_id = b.id and x.active), '[]'::json),
    'card', _card_summary(a.client_id))
  from appointments a join businesses b on b.id = a.business_id join professionals p on p.id = a.professional_id
  where a.manage_token = p_token;
$$;

-- =====================================================================
-- 16. Permisos de las funciones
-- =====================================================================
revoke all on function payroll_lines(uuid, date, date, uuid) from public, anon;
revoke all on function pay_period(uuid, date, text, boolean, text) from public, anon;
revoke all on function sell(uuid, jsonb, payment_method, numeric, numeric, uuid, uuid, uuid, numeric, text) from public, anon;
revoke all on function void_payment(uuid, text) from public, anon;
revoke all on function loyalty_card(uuid) from public, anon;
revoke all on function loyalty_stamp(uuid, int) from public, anon;
revoke all on function loyalty_redeem(uuid, int) from public, anon;
revoke all on function public_card(uuid) from public;
revoke all on function public_book(text, uuid, uuid, timestamptz, text, text, text, text) from public;
revoke all on function public_my_appointment(uuid) from public;
grant execute on function payroll_lines(uuid, date, date, uuid) to authenticated;
grant execute on function pay_period(uuid, date, text, boolean, text) to authenticated;
grant execute on function sell(uuid, jsonb, payment_method, numeric, numeric, uuid, uuid, uuid, numeric, text) to authenticated;
grant execute on function void_payment(uuid, text) to authenticated;
grant execute on function loyalty_card(uuid) to authenticated;
grant execute on function loyalty_stamp(uuid, int) to authenticated;
grant execute on function loyalty_redeem(uuid, int) to authenticated;
grant execute on function public_card(uuid) to anon, authenticated;
grant execute on function public_book(text, uuid, uuid, timestamptz, text, text, text, text) to anon, authenticated;
grant execute on function public_my_appointment(uuid) to anon, authenticated;

-- =====================================================================
-- 17. Panel en vivo: productos y ventas
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['products', 'product_sales'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
