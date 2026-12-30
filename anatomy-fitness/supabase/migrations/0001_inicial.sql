-- Anatomy Fitness: esquema inicial con dos roles (admin y alumno), listo para el portal.
create type user_role as enum ('admin','alumno');
create type student_status as enum ('activo','inactivo','suspendido');
create type expense_scope as enum ('Gimnasio','Personal');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'alumno',
  created_at timestamptz not null default now()
);
create table plans (id text primary key default gen_random_uuid()::text, name text not null check (btrim(name) <> ''), price numeric(12,2) not null check (price > 0));
create table students (
  id text primary key default gen_random_uuid()::text,
  user_id uuid unique references auth.users(id) on delete set null,  -- cuenta del portal
  name text not null check (btrim(name) <> ''),
  phone text not null default '', email text, birth date, joined date,
  status student_status not null default 'activo',
  plan_id text references plans(id), custom_fee numeric(12,2) check (custom_fee >= 0),
  archived boolean not null default false, created_at timestamptz not null default now()
);
-- Observaciones de la profesora: tabla aparte para que el alumno nunca las vea.
create table student_notes (student_id text primary key references students(id) on delete cascade, notes text not null);
create table charges (
  student_id text not null references students(id) on delete restrict,
  period char(7) not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  plan_id text references plans(id), amount numeric(12,2) not null check (amount >= 0),
  primary key (student_id, period)  -- una sola cuota por alumno y mes
);
create table payments (
  id text primary key default gen_random_uuid()::text,
  student_id text not null, period char(7) not null,
  paid_on date, amount numeric(12,2) not null check (amount > 0), method text not null, note text not null default '',
  foreign key (student_id, period) references charges(student_id, period)
);
create table incomes (id text primary key default gen_random_uuid()::text, received_on date, period char(7), concept text not null, category text not null, amount numeric(12,2) not null check (amount > 0), method text not null, note text not null default '', check (received_on is not null or period is not null));
create table expenses (id text primary key default gen_random_uuid()::text, spent_on date, period char(7), category text not null, amount numeric(12,2) not null check (amount > 0), description text not null default '', scope expense_scope not null default 'Gimnasio', check (spent_on is not null or period is not null));
create table settings (id boolean primary key default true check (id), data jsonb not null);
create table exercises (id text primary key default gen_random_uuid()::text, name text not null unique, muscle text not null, equipment text not null default '', level text not null, cue text not null default '', custom boolean not null default false);
create table routines (id text primary key default gen_random_uuid()::text, name text not null, goal text not null default '', level text not null default '', notes text not null default '', days jsonb not null default '[]');
create table routine_students (routine_id text references routines(id) on delete cascade, student_id text references students(id) on delete cascade, primary key (routine_id, student_id));
create index on payments (student_id, period);
create index on expenses (spent_on);
create index on routine_students (student_id);

create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;
create function my_student_id() returns text language sql stable security definer set search_path = public as
$$ select id from students where user_id = auth.uid() and not archived $$;

-- Toda cuenta nueva nace como alumno sin ficha: no ve nada hasta que la profesora la vincule.
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as
$$ begin insert into profiles (id) values (new.id); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

do $$ declare t text; begin
  foreach t in array array['profiles','plans','students','student_notes','charges','payments','incomes','expenses','settings','exercises','routines','routine_students'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy admin_total on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- Portal: cada alumno solo lee lo suyo. No puede escribir nada.
create policy propio_perfil on profiles for select to authenticated using (id = auth.uid());
create policy propia_ficha on students for select to authenticated using (id = my_student_id());
create policy propias_cuotas on charges for select to authenticated using (student_id = my_student_id());
create policy propios_pagos on payments for select to authenticated using (student_id = my_student_id());
create policy ver_planes on plans for select to authenticated using (my_student_id() is not null);
create policy ver_ejercicios on exercises for select to authenticated using (my_student_id() is not null);
create policy mis_asignaciones on routine_students for select to authenticated using (student_id = my_student_id());
create policy mis_rutinas on routines for select to authenticated using (exists (select 1 from routine_students rs where rs.routine_id = routines.id and rs.student_id = my_student_id()));

-- Guarda un conjunto de cambios en una sola transacción. Respeta los permisos de quien la llama.
create function apply_changes(changes jsonb) returns void language plpgsql security invoker set search_path = public as $$
declare
  tables text[] := array['settings','plans','students','student_notes','charges','payments','incomes','expenses','exercises','routines','routine_students'];
  t text; rows jsonb; pk text[]; cols text; keys text; sets text; i int;
begin
  if not is_admin() then raise exception 'Sin permiso'; end if;
  for i in reverse array_length(tables,1)..1 loop
    t := tables[i]; rows := changes->'delete'->t;
    if rows is null or jsonb_array_length(rows) = 0 then continue; end if;
    select string_agg(format('x.%1$I = d.%1$I', k), ' and ') into keys from jsonb_object_keys(rows->0) k;
    execute format('delete from %I x using jsonb_populate_recordset(null::%I, $1) d where %s', t, t, keys) using rows;
  end loop;
  foreach t in array tables loop
    rows := changes->'upsert'->t;
    if rows is null or jsonb_array_length(rows) = 0 then continue; end if;
    pk := case t when 'charges' then array['student_id','period'] when 'routine_students' then array['routine_id','student_id'] when 'student_notes' then array['student_id'] else array['id'] end;
    select string_agg(format('%I', k), ',') into cols from jsonb_object_keys(rows->0) k;
    select string_agg(format('%1$I = excluded.%1$I', k), ',') into sets from jsonb_object_keys(rows->0) k where k <> all(pk);
    execute format('insert into %I (%s) select %s from jsonb_populate_recordset(null::%I, $1) on conflict (%s) do %s',
      t, cols, cols, t, array_to_string(pk, ','), case when sets is null then 'nothing' else 'update set ' || sets end) using rows;
  end loop;
end $$;
