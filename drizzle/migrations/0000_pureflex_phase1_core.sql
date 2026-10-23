
-- ============ ENUMS ============
create type public.app_role as enum ('admin','executive_manager','finance','technical');
create type public.issue_severity as enum ('low','medium','high','critical');
create type public.issue_status as enum ('open','in_progress','resolved');

-- ============ PROFILES & ROLES ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text,
  job_title text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = _user_id and p.is_active)
     and exists (select 1 from public.user_roles r where r.user_id = _user_id)
$$;

create or replace function public.is_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_user_id, 'admin') and public.is_staff(_user_id)
$$;

create or replace function public.is_manager(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_staff(_user_id) and (public.has_role(_user_id,'admin') or public.has_role(_user_id,'executive_manager'))
$$;

create policy "Staff read profiles" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff(auth.uid()));
create policy "Own or admin update profile" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin(auth.uid()))
  with check (id = auth.uid() or public.is_admin(auth.uid()));

create policy "Read roles" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_staff(auth.uid()));
create policy "Admins add roles" on public.user_roles for insert to authenticated
  with check (public.is_admin(auth.uid()));
create policy "Admins remove roles" on public.user_roles for delete to authenticated
  using (public.is_admin(auth.uid()));

-- Non-admins cannot change their own active flag or email
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(auth.uid()) and auth.uid() is not null then
    new.is_active := old.is_active;
    new.email := old.email;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger trg_guard_profile before update on public.profiles
  for each row execute function public.guard_profile_update();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), coalesce(new.email,''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ GENERIC HELPERS ============
create or replace function public.bump_version()
returns trigger language plpgsql set search_path = public as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end $$;

create table public.audit_log (
  id bigserial primary key,
  table_name text not null,
  record_id text,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  changed_fields text[],
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index audit_log_table_record_idx on public.audit_log (table_name, record_id);
create index audit_log_created_idx on public.audit_log (created_at desc);
grant select on public.audit_log to authenticated;
grant all on public.audit_log to service_role;
alter table public.audit_log enable row level security;
create policy "Managers read audit" on public.audit_log for select to authenticated
  using (public.is_manager(auth.uid()));

create or replace function public.audit_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  changed text[];
  actor uuid := auth.uid();
begin
  if tg_op = 'UPDATE' then
    select array_agg(k) into changed from jsonb_object_keys(n) k
      where (o->k) is distinct from (n->k) and k not in ('updated_at','version');
    if changed is null then return new; end if;
  end if;
  if actor is not null and not exists (select 1 from public.profiles where id = actor) then actor := null; end if;
  insert into public.audit_log (table_name, record_id, action, old_data, new_data, changed_fields, actor_id)
  values (tg_table_name, coalesce(n->>'id', o->>'id', n->>'doc_type', o->>'doc_type', n->>'code', o->>'code'), tg_op, o, n, changed, actor);
  return coalesce(new, old);
end $$;

-- ============ NUMBERING ============
create table public.number_sequences (
  doc_type text primary key,
  label text not null,
  prefix text not null,
  padding int not null default 4,
  include_year boolean not null default true,
  reset_yearly boolean not null default true,
  current_year int not null default extract(year from now())::int,
  next_value int not null default 1,
  updated_at timestamptz not null default now()
);
grant select, update on public.number_sequences to authenticated;
grant all on public.number_sequences to service_role;
alter table public.number_sequences enable row level security;
create policy "Staff read numbering" on public.number_sequences for select to authenticated using (public.is_staff(auth.uid()));
create policy "Admins edit numbering" on public.number_sequences for update to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

insert into public.number_sequences (doc_type, label, prefix) values
  ('project','Projects','PRJ'),
  ('issue','Project issues','ISS'),
  ('customer','Customers','CUS'),
  ('supplier','Suppliers','SUP'),
  ('quotation','Quotations','QTN'),
  ('customer_po','Customer purchase orders','CPO'),
  ('invoice','Customer invoices','INV'),
  ('receipt','Customer receipts','RCT'),
  ('credit_note','Credit notes','CRN'),
  ('supplier_invoice','Supplier invoices','SIN'),
  ('lpo','Supplier LPOs','LPO'),
  ('payment_voucher','Payment vouchers','PV'),
  ('refund','Customer refunds','RFD'),
  ('delivery_note','Delivery notes','DN');

create or replace function public.next_reference(_doc_type text)
returns text language plpgsql security definer set search_path = public as $$
declare
  s public.number_sequences;
  y int := extract(year from (now() at time zone 'Africa/Kampala'))::int;
  v int;
begin
  select * into s from public.number_sequences where doc_type = _doc_type for update;
  if not found then raise exception 'No numbering is configured for %', _doc_type; end if;
  if s.reset_yearly and s.current_year <> y then v := 1; else v := s.next_value; end if;
  update public.number_sequences set next_value = v + 1, current_year = y, updated_at = now() where doc_type = _doc_type;
  return s.prefix || case when s.include_year then '-' || y::text else '' end || '-' || lpad(v::text, s.padding, '0');
end $$;
revoke execute on function public.next_reference(text) from public, anon, authenticated;

-- ============ SETTINGS ============
create table public.company_settings (
  id int primary key default 1 check (id = 1),
  company_name text not null default 'Pureflex',
  legal_name text,
  address text,
  telephone text,
  email text,
  website text,
  tin text,
  registration_no text,
  logo_url text,
  base_currency text not null default 'UGX',
  deadline_warning_days int not null default 7,
  extra_fields jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
grant select, update on public.company_settings to authenticated;
grant all on public.company_settings to service_role;
alter table public.company_settings enable row level security;
create policy "Staff read company" on public.company_settings for select to authenticated using (public.is_staff(auth.uid()));
create policy "Admins edit company" on public.company_settings for update to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
insert into public.company_settings (id) values (1);

create table public.company_banking (
  id int primary key default 1 check (id = 1),
  bank_name text,
  account_name text,
  account_number text,
  branch text,
  swift_code text,
  mobile_money text,
  payment_instructions text,
  updated_at timestamptz not null default now()
);
grant select, update on public.company_banking to authenticated;
grant all on public.company_banking to service_role;
alter table public.company_banking enable row level security;
create policy "Finance and managers read banking" on public.company_banking for select to authenticated
  using (public.is_manager(auth.uid()) or (public.is_staff(auth.uid()) and public.has_role(auth.uid(),'finance')));
create policy "Admins edit banking" on public.company_banking for update to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
insert into public.company_banking (id) values (1);

create table public.currencies (
  code text primary key check (char_length(code) = 3),
  name text not null,
  decimals int not null default 2,
  is_active boolean not null default true,
  sort_order int not null default 0
);
grant select, insert, update on public.currencies to authenticated;
grant all on public.currencies to service_role;
alter table public.currencies enable row level security;
create policy "Staff read currencies" on public.currencies for select to authenticated using (public.is_staff(auth.uid()));
create policy "Admins add currencies" on public.currencies for insert to authenticated with check (public.is_admin(auth.uid()));
create policy "Admins edit currencies" on public.currencies for update to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
insert into public.currencies (code, name, decimals, sort_order) values
  ('UGX','Ugandan Shilling',0,1),('USD','US Dollar',2,2),('EUR','Euro',2,3),('GBP','British Pound',2,4),('KES','Kenyan Shilling',2,5);

create table public.project_statuses (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  tone text not null default 'neutral' check (tone in ('neutral','info','warning','positive','danger')),
  sort_order int not null default 0,
  is_active boolean not null default true,
  is_default boolean not null default false,
  is_completed boolean not null default false,
  is_cancelled boolean not null default false,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.project_statuses to authenticated;
grant all on public.project_statuses to service_role;
alter table public.project_statuses enable row level security;
create policy "Staff read statuses" on public.project_statuses for select to authenticated using (public.is_staff(auth.uid()));
create policy "Admins add statuses" on public.project_statuses for insert to authenticated with check (public.is_admin(auth.uid()));
create policy "Admins edit statuses" on public.project_statuses for update to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
insert into public.project_statuses (name, tone, sort_order, is_default, is_completed, is_cancelled) values
  ('Planned','neutral',1,true,false,false),
  ('In progress','info',2,false,false,false),
  ('On hold','warning',3,false,false,false),
  ('Completed','positive',4,false,true,false),
  ('Cancelled','danger',5,false,false,true);

create table public.project_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.project_categories to authenticated;
grant all on public.project_categories to service_role;
alter table public.project_categories enable row level security;
create policy "Staff read categories" on public.project_categories for select to authenticated using (public.is_staff(auth.uid()));
create policy "Admins add categories" on public.project_categories for insert to authenticated with check (public.is_admin(auth.uid()));
create policy "Admins edit categories" on public.project_categories for update to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
insert into public.project_categories (name, sort_order) values
  ('Systems integration',1),('Installation',2),('Equipment supply',3),('Maintenance & support',4),('Consultancy',5);

create table public.party_field_definitions (
  id uuid primary key default gen_random_uuid(),
  entity text not null check (entity in ('customer','supplier')),
  field_key text not null,
  label text not null,
  field_type text not null default 'text' check (field_type in ('text','textarea','number','date','select','email','phone')),
  options text[] not null default '{}',
  is_required boolean not null default false,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (entity, field_key)
);
grant select, insert, update on public.party_field_definitions to authenticated;
grant all on public.party_field_definitions to service_role;
alter table public.party_field_definitions enable row level security;
create policy "Staff read field defs" on public.party_field_definitions for select to authenticated using (public.is_staff(auth.uid()));
create policy "Admins add field defs" on public.party_field_definitions for insert to authenticated with check (public.is_admin(auth.uid()));
create policy "Admins edit field defs" on public.party_field_definitions for update to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create table public.user_preferences (
  user_id uuid not null references public.profiles(id) on delete cascade,
  pref_key text not null,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, pref_key)
);
grant select, insert, update, delete on public.user_preferences to authenticated;
grant all on public.user_preferences to service_role;
alter table public.user_preferences enable row level security;
create policy "Own prefs" on public.user_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============ CUSTOMERS & SUPPLIERS ============
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  reference text unique,
  name text not null check (char_length(trim(name)) > 0),
  contact_person text,
  email text,
  phone text,
  address text,
  tin text,
  notes text,
  custom_fields jsonb not null default '{}'::jsonb,
  is_archived boolean not null default false,
  archive_reason text,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version int not null default 1
);
create table public.suppliers (like public.customers including defaults including constraints);
alter table public.suppliers add primary key (id);
alter table public.suppliers add constraint suppliers_reference_key unique (reference);
alter table public.suppliers add constraint suppliers_created_by_fkey foreign key (created_by) references public.profiles(id) on delete set null;

grant select, insert, update, delete on public.customers to authenticated;
grant all on public.customers to service_role;
grant select, insert, update, delete on public.suppliers to authenticated;
grant all on public.suppliers to service_role;
alter table public.customers enable row level security;
alter table public.suppliers enable row level security;
create policy "Staff read customers" on public.customers for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff add customers" on public.customers for insert to authenticated with check (public.is_staff(auth.uid()));
create policy "Staff edit customers" on public.customers for update to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create policy "Admins delete customers" on public.customers for delete to authenticated using (public.is_admin(auth.uid()));
create policy "Staff read suppliers" on public.suppliers for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff add suppliers" on public.suppliers for insert to authenticated with check (public.is_staff(auth.uid()));
create policy "Staff edit suppliers" on public.suppliers for update to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create policy "Admins delete suppliers" on public.suppliers for delete to authenticated using (public.is_admin(auth.uid()));

create or replace function public.set_party_reference()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.reference is null or new.reference = '' then
    new.reference := public.next_reference(case when tg_table_name = 'customers' then 'customer' else 'supplier' end);
  end if;
  return new;
end $$;
create trigger trg_customer_ref before insert on public.customers for each row execute function public.set_party_reference();
create trigger trg_supplier_ref before insert on public.suppliers for each row execute function public.set_party_reference();
create trigger trg_customer_version before update on public.customers for each row execute function public.bump_version();
create trigger trg_supplier_version before update on public.suppliers for each row execute function public.bump_version();

-- ============ PROJECTS ============
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  reference text unique,
  name text not null check (char_length(trim(name)) > 0),
  customer_id uuid references public.customers(id) on delete set null,
  description text,
  start_date date,
  deadline date not null,
  lead_id uuid references public.profiles(id) on delete set null,
  category_id uuid references public.project_categories(id) on delete set null,
  status_id uuid not null references public.project_statuses(id),
  estimated_budget numeric(18,2),
  budget_currency text not null default 'UGX' references public.currencies(code),
  completed_at timestamptz,
  is_archived boolean not null default false,
  archived_at timestamptz,
  duplicated_from uuid references public.projects(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version int not null default 1
);
create index projects_deadline_idx on public.projects (deadline);
grant select, insert, update, delete on public.projects to authenticated;
grant all on public.projects to service_role;
alter table public.projects enable row level security;
create policy "Staff read projects" on public.projects for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff add projects" on public.projects for insert to authenticated with check (public.is_staff(auth.uid()));
create policy "Staff edit projects" on public.projects for update to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create policy "Admins delete projects" on public.projects for delete to authenticated using (public.is_admin(auth.uid()));

create table public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  added_by uuid references public.profiles(id) on delete set null default auth.uid(),
  added_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
grant select, insert, delete on public.project_members to authenticated;
grant all on public.project_members to service_role;
alter table public.project_members enable row level security;
create policy "Staff read members" on public.project_members for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff add members" on public.project_members for insert to authenticated with check (public.is_staff(auth.uid()));
create policy "Staff remove members" on public.project_members for delete to authenticated using (public.is_staff(auth.uid()));

create table public.project_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  event_type text not null,
  title text not null,
  description text,
  old_value text,
  new_value text,
  related_id uuid,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index project_events_project_idx on public.project_events (project_id, created_at desc);
grant select on public.project_events to authenticated;
grant all on public.project_events to service_role;
alter table public.project_events enable row level security;
create policy "Staff read events" on public.project_events for select to authenticated using (public.is_staff(auth.uid()));

create table public.project_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  event_id uuid references public.project_events(id) on delete cascade,
  body text not null check (char_length(trim(body)) > 0),
  author_id uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
grant select, insert on public.project_comments to authenticated;
grant all on public.project_comments to service_role;
alter table public.project_comments enable row level security;
create policy "Staff read comments" on public.project_comments for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff add comments" on public.project_comments for insert to authenticated with check (public.is_staff(auth.uid()) and author_id = auth.uid());

create or replace function public.log_project_event(_project uuid, _type text, _title text, _desc text, _old text, _new text, _related uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare actor uuid := auth.uid();
begin
  if actor is not null and not exists (select 1 from public.profiles where id = actor) then actor := null; end if;
  insert into public.project_events (project_id, event_type, title, description, old_value, new_value, related_id, actor_id)
  values (_project, _type, _title, _desc, _old, _new, _related, actor);
end $$;
revoke execute on function public.log_project_event(uuid,text,text,text,text,text,uuid) from public, anon, authenticated;

create or replace function public.projects_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  reason text := nullif(trim(current_setting('app.change_reason', true)), '');
  old_st public.project_statuses;
  new_st public.project_statuses;
begin
  if tg_op = 'INSERT' then
    if new.reference is null or new.reference = '' then new.reference := public.next_reference('project'); end if;
    if new.start_date is not null and new.deadline < new.start_date then
      raise exception 'The deadline cannot be earlier than the start date';
    end if;
    return new;
  end if;

  new.version := old.version + 1;
  new.updated_at := now();
  new.reference := old.reference;

  if new.start_date is not null and new.deadline < new.start_date then
    raise exception 'The deadline cannot be earlier than the start date';
  end if;
  if new.deadline is distinct from old.deadline and reason is null then
    raise exception 'A reason is required to change the deadline';
  end if;

  if new.status_id is distinct from old.status_id then
    select * into old_st from public.project_statuses where id = old.status_id;
    select * into new_st from public.project_statuses where id = new.status_id;
    if new_st.is_cancelled and reason is null then
      raise exception 'A reason is required to cancel a project';
    end if;
    if (old_st.is_completed or old_st.is_cancelled) and not (new_st.is_completed or new_st.is_cancelled) then
      if not public.is_manager(auth.uid()) then
        raise exception 'Only an Executive Manager or administrator can reopen a closed project';
      end if;
      if reason is null then raise exception 'A reason is required to reopen a project'; end if;
    end if;
    new.completed_at := case when new_st.is_completed then now() else null end;
  end if;

  if new.is_archived and not old.is_archived then
    new.archived_at := now();
  elsif old.is_archived and not new.is_archived then
    if not public.is_manager(auth.uid()) then
      raise exception 'Only an Executive Manager or administrator can restore archived projects';
    end if;
    new.archived_at := null;
  end if;
  return new;
end $$;
create trigger trg_projects_before before insert or update on public.projects
  for each row execute function public.projects_before_write();

create or replace function public.projects_after_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  reason text := nullif(trim(current_setting('app.change_reason', true)), '');
  kind text := nullif(current_setting('app.change_kind', true), '');
  old_name text; new_name text; new_st public.project_statuses; old_st public.project_statuses;
begin
  if tg_op = 'INSERT' then
    perform public.log_project_event(new.id, 'created', 'Project created', new.description, null, new.reference);
    return new;
  end if;
  if new.status_id is distinct from old.status_id then
    select * into old_st from public.project_statuses where id = old.status_id;
    select * into new_st from public.project_statuses where id = new.status_id;
    perform public.log_project_event(new.id,
      case when kind = 'progress' then 'progress'
           when (old_st.is_completed or old_st.is_cancelled) and not (new_st.is_completed or new_st.is_cancelled) then 'reopened'
           when new_st.is_cancelled then 'cancelled'
           when new_st.is_completed then 'completed'
           else 'status_change' end,
      'Status changed to ' || new_st.name, reason, old_st.name, new_st.name);
  end if;
  if new.deadline is distinct from old.deadline then
    perform public.log_project_event(new.id, 'deadline_change', 'Deadline changed', reason,
      to_char(old.deadline,'DD/MM/YYYY'), to_char(new.deadline,'DD/MM/YYYY'));
  end if;
  if new.lead_id is distinct from old.lead_id then
    select full_name into old_name from public.profiles where id = old.lead_id;
    select full_name into new_name from public.profiles where id = new.lead_id;
    perform public.log_project_event(new.id, 'assignment', 'Project lead changed', reason, old_name, new_name);
  end if;
  if new.is_archived is distinct from old.is_archived then
    perform public.log_project_event(new.id, case when new.is_archived then 'archived' else 'restored' end,
      case when new.is_archived then 'Project archived' else 'Project restored' end, reason, null, null);
  end if;
  return new;
end $$;
create trigger trg_projects_after after insert or update on public.projects
  for each row execute function public.projects_after_write();

create or replace function public.project_members_log()
returns trigger language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  select full_name into nm from public.profiles where id = coalesce(new.user_id, old.user_id);
  if tg_op = 'INSERT' then
    perform public.log_project_event(new.project_id, 'assignment', coalesce(nm,'A user') || ' added to the team', null, null, nm);
    return new;
  else
    if exists (select 1 from public.projects where id = old.project_id) then
      perform public.log_project_event(old.project_id, 'assignment', coalesce(nm,'A user') || ' removed from the team', null, nm, null);
    end if;
    return old;
  end if;
end $$;
create trigger trg_project_members_log after insert or delete on public.project_members
  for each row execute function public.project_members_log();

create or replace function public.project_comments_log()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.event_id is null then
    perform public.log_project_event(new.project_id, 'comment', 'Comment added', new.body, null, null, new.id);
  end if;
  return new;
end $$;
create trigger trg_project_comments_log after insert on public.project_comments
  for each row execute function public.project_comments_log();

-- ============ NOTIFICATIONS ============
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null default 'general',
  title text not null,
  body text,
  link text,
  is_read boolean not null default false,
  dedupe_key text unique,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, is_read, created_at desc);
grant select, update, delete on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Own notifications read" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "Own notifications update" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Own notifications delete" on public.notifications for delete to authenticated using (user_id = auth.uid());

create or replace function public.notify_user(_user uuid, _category text, _title text, _body text, _link text, _dedupe text default null)
returns void language plpgsql security definer set search_path = public as $$
declare pref jsonb;
begin
  if _user is null then return; end if;
  if _user = auth.uid() and _category <> 'deadline' then return; end if;
  select value into pref from public.user_preferences where user_id = _user and pref_key = 'notifications';
  if pref is not null and (pref->>_category) = 'false' then return; end if;
  insert into public.notifications (user_id, category, title, body, link, dedupe_key)
  values (_user, _category, _title, _body, _link, _dedupe)
  on conflict (dedupe_key) do nothing;
end $$;
revoke execute on function public.notify_user(uuid,text,text,text,text,text) from public, anon, authenticated;

-- ============ PROJECT ISSUES ============
create table public.project_issues (
  id uuid primary key default gen_random_uuid(),
  reference text unique,
  project_id uuid not null references public.projects(id) on delete cascade,
  issue_date date not null default (now() at time zone 'Africa/Kampala')::date,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  severity public.issue_severity not null default 'medium',
  responsible_id uuid references public.profiles(id) on delete set null,
  status public.issue_status not null default 'open',
  resolution_notes text,
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version int not null default 1
);
create index project_issues_project_idx on public.project_issues (project_id);
grant select, insert, update, delete on public.project_issues to authenticated;
grant all on public.project_issues to service_role;
alter table public.project_issues enable row level security;
create policy "Staff read issues" on public.project_issues for select to authenticated using (public.is_staff(auth.uid()));
create policy "Staff add issues" on public.project_issues for insert to authenticated with check (public.is_staff(auth.uid()));
create policy "Staff edit issues" on public.project_issues for update to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));
create policy "Admins delete issues" on public.project_issues for delete to authenticated using (public.is_admin(auth.uid()));

create or replace function public.issues_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.reference is null or new.reference = '' then new.reference := public.next_reference('issue'); end if;
  else
    new.version := old.version + 1;
    new.updated_at := now();
    new.reference := old.reference;
  end if;
  if new.status = 'resolved' then
    if coalesce(trim(new.resolution_notes),'') = '' then
      raise exception 'Resolution notes are required to resolve an issue';
    end if;
    if tg_op = 'INSERT' or old.status <> 'resolved' then
      new.resolved_at := now();
      new.resolved_by := auth.uid();
    end if;
  else
    new.resolved_at := null;
    new.resolved_by := null;
  end if;
  return new;
end $$;
create trigger trg_issues_before before insert or update on public.project_issues
  for each row execute function public.issues_before_write();

create or replace function public.severity_rank(_s public.issue_severity)
returns int language sql immutable as $$
  select case _s when 'low' then 1 when 'medium' then 2 when 'high' then 3 else 4 end
$$;

create or replace function public.issues_after_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.projects; link text;
begin
  select * into p from public.projects where id = new.project_id;
  link := '/projects/' || new.project_id::text || '?tab=issues';
  if tg_op = 'INSERT' then
    perform public.log_project_event(new.project_id, 'issue_opened', 'Issue ' || new.reference || ' raised: ' || new.title, new.description, null, new.severity::text, new.id);
    perform public.notify_user(new.responsible_id, 'issue', 'Issue assigned to you: ' || new.reference,
      new.title || ' (' || p.reference || ')', link);
    return new;
  end if;
  if new.responsible_id is distinct from old.responsible_id then
    perform public.notify_user(new.responsible_id, 'issue', 'Issue assigned to you: ' || new.reference,
      new.title || ' (' || p.reference || ')', link);
  end if;
  if public.severity_rank(new.severity) > public.severity_rank(old.severity) and new.status <> 'resolved' then
    perform public.notify_user(new.responsible_id, 'issue', 'Issue severity raised to ' || new.severity::text || ': ' || new.reference, new.title, link);
    if p.lead_id is distinct from new.responsible_id then
      perform public.notify_user(p.lead_id, 'issue', 'Issue severity raised to ' || new.severity::text || ': ' || new.reference, new.title, link);
    end if;
  end if;
  if new.status = 'resolved' and old.status <> 'resolved' then
    perform public.log_project_event(new.project_id, 'issue_resolved', 'Issue ' || new.reference || ' resolved', new.resolution_notes, null, null, new.id);
    perform public.notify_user(new.created_by, 'issue', 'Issue resolved: ' || new.reference, new.title, link);
    if new.responsible_id is distinct from new.created_by then
      perform public.notify_user(new.responsible_id, 'issue', 'Issue resolved: ' || new.reference, new.title, link);
    end if;
  elsif old.status = 'resolved' and new.status <> 'resolved' then
    perform public.log_project_event(new.project_id, 'issue_reopened', 'Issue ' || new.reference || ' reopened', null, null, null, new.id);
  end if;
  return new;
end $$;
create trigger trg_issues_after after insert or update on public.project_issues
  for each row execute function public.issues_after_write();

-- ============ PROJECT RPCs ============
create or replace function public.update_project_status(_project_id uuid, _status_id uuid, _description text, _kind text default 'progress', _override_reason text default null)
returns void language plpgsql security invoker set search_path = public as $$
declare cur uuid; st public.project_statuses; open_issues int;
begin
  if coalesce(trim(_description),'') = '' then raise exception 'An explanatory description is required'; end if;
  select status_id into cur from public.projects where id = _project_id;
  if not found then raise exception 'Project not found or you do not have access'; end if;
  select * into st from public.project_statuses where id = _status_id;
  if not found then raise exception 'Unknown status'; end if;
  if st.is_completed and cur is distinct from _status_id then
    select count(*) into open_issues from public.project_issues where project_id = _project_id and status <> 'resolved';
    if open_issues > 0 and coalesce(trim(_override_reason),'') = '' then
      raise exception 'COMPLETION_BLOCKED: % unresolved issue(s). Resolve them or provide an override reason.', open_issues;
    end if;
  end if;
  perform set_config('app.change_reason', _description ||
    case when coalesce(trim(_override_reason),'') <> '' then E'\nOverride: ' || _override_reason else '' end, true);
  perform set_config('app.change_kind', coalesce(_kind,'progress'), true);
  if cur is distinct from _status_id then
    update public.projects set status_id = _status_id where id = _project_id;
  else
    perform public.log_project_event(_project_id, 'progress', 'Progress update', _description, null, st.name);
  end if;
  perform set_config('app.change_reason', '', true);
  perform set_config('app.change_kind', '', true);
end $$;

create or replace function public.change_project_deadline(_project_id uuid, _deadline date, _reason text)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if coalesce(trim(_reason),'') = '' then raise exception 'A reason is required to change the deadline'; end if;
  perform set_config('app.change_reason', _reason, true);
  update public.projects set deadline = _deadline where id = _project_id;
  if not found then raise exception 'Project not found or you do not have access'; end if;
  perform set_config('app.change_reason', '', true);
end $$;

create or replace function public.set_project_archived(_project_id uuid, _archived boolean, _reason text)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if coalesce(trim(_reason),'') = '' then raise exception 'A reason is required'; end if;
  perform set_config('app.change_reason', _reason, true);
  update public.projects set is_archived = _archived where id = _project_id;
  if not found then raise exception 'Project not found or you do not have access'; end if;
  perform set_config('app.change_reason', '', true);
end $$;

create or replace function public.duplicate_project(_project_id uuid, _name text, _deadline date)
returns uuid language plpgsql security invoker set search_path = public as $$
declare src public.projects; new_id uuid; def_status uuid;
begin
  select * into src from public.projects where id = _project_id;
  if not found then raise exception 'Project not found or you do not have access'; end if;
  select id into def_status from public.project_statuses where is_default and is_active order by sort_order limit 1;
  insert into public.projects (name, customer_id, description, start_date, deadline, lead_id, category_id, status_id, estimated_budget, budget_currency, duplicated_from)
  values (coalesce(nullif(trim(_name),''), src.name || ' (copy)'), src.customer_id, src.description, null, _deadline, src.lead_id, src.category_id,
          coalesce(def_status, src.status_id), src.estimated_budget, src.budget_currency, src.id)
  returning id into new_id;
  insert into public.project_members (project_id, user_id)
    select new_id, user_id from public.project_members where project_id = _project_id;
  return new_id;
end $$;

revoke execute on function public.update_project_status(uuid,uuid,text,text,text) from anon;
revoke execute on function public.change_project_deadline(uuid,date,text) from anon;
revoke execute on function public.set_project_archived(uuid,boolean,text) from anon;
revoke execute on function public.duplicate_project(uuid,text,date) from anon;

-- ============ DEADLINE NOTIFICATIONS (called daily) ============
create or replace function public.generate_deadline_notifications()
returns int language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'Africa/Kampala')::date;
  warn int := coalesce((select deadline_warning_days from public.company_settings where id = 1), 7);
  r record; n int := 0;
begin
  for r in
    select p.id, p.reference, p.name, p.deadline, u.user_id
    from public.projects p
    join public.project_statuses s on s.id = p.status_id
    cross join lateral (
      select p.lead_id as user_id union select m.user_id from public.project_members m where m.project_id = p.id
    ) u
    where not p.is_archived and not s.is_completed and not s.is_cancelled and u.user_id is not null
      and p.deadline <= today + warn
  loop
    if r.deadline < today then
      perform public.notify_user(r.user_id, 'deadline', 'Project overdue: ' || r.reference,
        r.name || ' was due on ' || to_char(r.deadline,'DD/MM/YYYY'), '/projects/' || r.id::text,
        'overdue:' || r.id::text || ':' || r.user_id::text || ':' || r.deadline::text);
    else
      perform public.notify_user(r.user_id, 'deadline', 'Deadline approaching: ' || r.reference,
        r.name || ' is due on ' || to_char(r.deadline,'DD/MM/YYYY'), '/projects/' || r.id::text,
        'due:' || r.id::text || ':' || r.user_id::text || ':' || r.deadline::text);
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.generate_deadline_notifications() from public, anon, authenticated;

-- ============ OVERVIEW VIEW ============
create or replace view public.project_overview with (security_invoker = true) as
select
  p.*,
  s.name as status_name, s.tone as status_tone, s.is_completed as status_is_completed, s.is_cancelled as status_is_cancelled,
  c.name as customer_name,
  cat.name as category_name,
  l.full_name as lead_name,
  (select count(*) from public.project_issues i where i.project_id = p.id and i.status <> 'resolved')::int as open_issues,
  (select count(*) from public.project_issues i where i.project_id = p.id and i.status <> 'resolved' and i.severity in ('high','critical'))::int as urgent_issues,
  (p.deadline - (now() at time zone 'Africa/Kampala')::date)::int as days_to_deadline
from public.projects p
join public.project_statuses s on s.id = p.status_id
left join public.customers c on c.id = p.customer_id
left join public.project_categories cat on cat.id = p.category_id
left join public.profiles l on l.id = p.lead_id;
grant select on public.project_overview to authenticated;

-- ============ AUDIT TRIGGERS ============
create trigger audit_profiles after insert or update or delete on public.profiles for each row execute function public.audit_trigger();
create trigger audit_user_roles after insert or update or delete on public.user_roles for each row execute function public.audit_trigger();
create trigger audit_customers after insert or update or delete on public.customers for each row execute function public.audit_trigger();
create trigger audit_suppliers after insert or update or delete on public.suppliers for each row execute function public.audit_trigger();
create trigger audit_projects after insert or update or delete on public.projects for each row execute function public.audit_trigger();
create trigger audit_project_members after insert or delete on public.project_members for each row execute function public.audit_trigger();
create trigger audit_project_issues after insert or update or delete on public.project_issues for each row execute function public.audit_trigger();
create trigger audit_project_statuses after insert or update or delete on public.project_statuses for each row execute function public.audit_trigger();
create trigger audit_project_categories after insert or update or delete on public.project_categories for each row execute function public.audit_trigger();
create trigger audit_company_settings after update on public.company_settings for each row execute function public.audit_trigger();
create trigger audit_company_banking after update on public.company_banking for each row execute function public.audit_trigger();
create trigger audit_number_sequences after update on public.number_sequences for each row execute function public.audit_trigger();
create trigger audit_currencies after insert or update on public.currencies for each row execute function public.audit_trigger();
create trigger audit_party_fields after insert or update on public.party_field_definitions for each row execute function public.audit_trigger();
