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
-- Datos iniciales: planes, biblioteca de ejercicios.
insert into plans (id, name, price) values
  ('libre','Pase libre',62000), ('3v','Hasta 3 veces',56000), ('3vr','3V recargo',62000), ('plr','PL recargo',69000)
on conflict (id) do nothing;

insert into exercises (id, name, muscle, equipment, level, cue) values
  ('press-de-banca-plano','Press de banca plano','Pecho','Barra','Intermedio','Escápulas juntas y pies firmes.'),
  ('press-inclinado-con-barra','Press inclinado con barra','Pecho','Barra','Intermedio','Banco a 30°, bajá a la parte alta del pecho.'),
  ('press-declinado','Press declinado','Pecho','Barra','Intermedio','Controlá la bajada sin rebotar.'),
  ('press-plano-con-mancuernas','Press plano con mancuernas','Pecho','Mancuernas','Inicial','Codos a 45° del torso.'),
  ('press-inclinado-con-mancuernas','Press inclinado con mancuernas','Pecho','Mancuernas','Inicial','Juntá arriba sin chocar las mancuernas.'),
  ('aperturas-planas','Aperturas planas','Pecho','Mancuernas','Intermedio','Codos levemente flexionados.'),
  ('aperturas-inclinadas','Aperturas inclinadas','Pecho','Mancuernas','Intermedio','Abrí hasta sentir estiramiento, sin dolor.'),
  ('cruces-en-polea','Cruces en polea','Pecho','Polea','Intermedio','Cerrá con el pecho, no con los brazos.'),
  ('peck-deck','Peck deck','Pecho','Máquina','Inicial','Espalda apoyada todo el recorrido.'),
  ('press-en-maquina','Press en máquina','Pecho','Máquina','Inicial','Ajustá el asiento a la altura del pecho.'),
  ('flexiones-de-brazos','Flexiones de brazos','Pecho','Peso corporal','Intermedio','Cuerpo en línea recta.'),
  ('flexiones-con-rodillas','Flexiones con rodillas','Pecho','Peso corporal','Inicial','Cadera alineada con los hombros.'),
  ('fondos-en-paralelas-para-pecho','Fondos en paralelas para pecho','Pecho','Paralelas','Avanzado','Inclinate hacia adelante.'),
  ('pullover-con-mancuerna','Pullover con mancuerna','Pecho','Mancuernas','Intermedio','Brazos casi extendidos.'),
  ('dominadas-pronas','Dominadas pronas','Espalda','Barra fija','Avanzado','Llevá el pecho a la barra.'),
  ('dominadas-supinas','Dominadas supinas','Espalda','Barra fija','Avanzado','Codos hacia las costillas.'),
  ('dominadas-asistidas','Dominadas asistidas','Espalda','Máquina','Inicial','Bajá completo y controlado.'),
  ('jalon-al-pecho','Jalón al pecho','Espalda','Polea','Inicial','Sin balancear el torso.'),
  ('jalon-agarre-cerrado','Jalón agarre cerrado','Espalda','Polea','Inicial','Codos pegados al cuerpo.'),
  ('jalon-brazos-rectos','Jalón brazos rectos','Espalda','Polea','Intermedio','Mové desde el hombro.'),
  ('remo-con-barra','Remo con barra','Espalda','Barra','Intermedio','Espalda neutra, torso inclinado.'),
  ('remo-pendlay','Remo Pendlay','Espalda','Barra','Avanzado','La barra descansa en el piso cada repetición.'),
  ('remo-con-mancuerna-a-una-mano','Remo con mancuerna a una mano','Espalda','Mancuernas','Inicial','Llevá el codo hacia la cadera.'),
  ('remo-en-polea-baja','Remo en polea baja','Espalda','Polea','Inicial','Pecho alto, juntá escápulas.'),
  ('remo-en-maquina','Remo en máquina','Espalda','Máquina','Inicial','Pecho apoyado.'),
  ('remo-en-t','Remo en T','Espalda','Barra','Intermedio','No redondees la zona lumbar.'),
  ('remo-invertido','Remo invertido','Espalda','Barra baja','Inicial','Cuerpo rígido como una tabla.'),
  ('peso-muerto-convencional','Peso muerto convencional','Espalda','Barra','Avanzado','La barra sube pegada a las piernas.'),
  ('hiperextensiones-lumbares','Hiperextensiones lumbares','Espalda','Banco romano','Inicial','Subí hasta quedar en línea.'),
  ('face-pull','Face pull','Espalda','Polea','Inicial','Tirá hacia la frente abriendo codos.'),
  ('press-militar-con-barra','Press militar con barra','Hombros','Barra','Intermedio','Glúteos y abdomen firmes.'),
  ('press-de-hombros-con-mancuernas','Press de hombros con mancuernas','Hombros','Mancuernas','Inicial','No arquees la espalda.'),
  ('press-arnold','Press Arnold','Hombros','Mancuernas','Intermedio','Rotá las muñecas al subir.'),
  ('press-de-hombros-en-maquina','Press de hombros en máquina','Hombros','Máquina','Inicial','Codos debajo de las muñecas.'),
  ('elevaciones-laterales','Elevaciones laterales','Hombros','Mancuernas','Inicial','Subí hasta la altura del hombro.'),
  ('elevaciones-laterales-en-polea','Elevaciones laterales en polea','Hombros','Polea','Intermedio','Movimiento lento y continuo.'),
  ('elevaciones-frontales','Elevaciones frontales','Hombros','Mancuernas','Inicial','Sin impulso.'),
  ('vuelos-posteriores','Vuelos posteriores','Hombros','Mancuernas','Intermedio','Torso inclinado, mirada al piso.'),
  ('peck-deck-inverso','Peck deck inverso','Hombros','Máquina','Inicial','Abrí con la parte posterior del hombro.'),
  ('remo-al-menton','Remo al mentón','Hombros','Barra','Intermedio','Codos por encima de las muñecas.'),
  ('encogimientos-de-hombros','Encogimientos de hombros','Hombros','Mancuernas','Inicial','Subí recto, sin rotar.'),
  ('push-press','Push press','Hombros','Barra','Avanzado','Impulsá con las piernas.'),
  ('rotacion-externa-con-banda','Rotación externa con banda','Hombros','Banda','Inicial','Codo pegado al costado.'),
  ('curl-con-barra','Curl con barra','Bíceps','Barra','Inicial','Codos fijos al costado.'),
  ('curl-con-barra-w','Curl con barra W','Bíceps','Barra W','Inicial','Más cómodo para las muñecas.'),
  ('curl-alterno-con-mancuernas','Curl alterno con mancuernas','Bíceps','Mancuernas','Inicial','Supiná al subir.'),
  ('curl-martillo','Curl martillo','Bíceps','Mancuernas','Inicial','Palmas enfrentadas.'),
  ('curl-concentrado','Curl concentrado','Bíceps','Mancuernas','Inicial','Codo apoyado en el muslo.'),
  ('curl-inclinado','Curl inclinado','Bíceps','Mancuernas','Intermedio','Brazos colgando atrás del torso.'),
  ('curl-en-banco-scott','Curl en banco Scott','Bíceps','Barra W','Intermedio','No extiendas de golpe.'),
  ('curl-en-polea-baja','Curl en polea baja','Bíceps','Polea','Inicial','Tensión constante.'),
  ('curl-arana','Curl araña','Bíceps','Mancuernas','Intermedio','Pecho apoyado en banco inclinado.'),
  ('curl-con-banda','Curl con banda','Bíceps','Banda','Inicial','Controlá la vuelta.'),
  ('extension-en-polea-con-barra','Extensión en polea con barra','Tríceps','Polea','Inicial','Codos quietos.'),
  ('extension-en-polea-con-soga','Extensión en polea con soga','Tríceps','Polea','Inicial','Abrí la soga al final.'),
  ('press-frances','Press francés','Tríceps','Barra W','Intermedio','Bajá hacia la frente con control.'),
  ('extension-sobre-la-cabeza','Extensión sobre la cabeza','Tríceps','Mancuernas','Inicial','Codos apuntando al techo.'),
  ('patada-de-triceps','Patada de tríceps','Tríceps','Mancuernas','Inicial','Brazo paralelo al piso.'),
  ('press-cerrado','Press cerrado','Tríceps','Barra','Intermedio','Manos al ancho de hombros.'),
  ('fondos-en-banco','Fondos en banco','Tríceps','Banco','Inicial','Espalda cerca del banco.'),
  ('fondos-en-paralelas','Fondos en paralelas','Tríceps','Paralelas','Avanzado','Torso vertical.'),
  ('flexiones-diamante','Flexiones diamante','Tríceps','Peso corporal','Avanzado','Manos juntas bajo el pecho.'),
  ('extension-a-una-mano-en-polea','Extensión a una mano en polea','Tríceps','Polea','Intermedio','Extendé completo.'),
  ('sentadilla-con-barra','Sentadilla con barra','Cuádriceps','Barra','Intermedio','Rodillas siguen la punta de los pies.'),
  ('sentadilla-frontal','Sentadilla frontal','Cuádriceps','Barra','Avanzado','Codos altos.'),
  ('sentadilla-goblet','Sentadilla goblet','Cuádriceps','Pesa rusa','Inicial','Peso contra el pecho.'),
  ('sentadilla-en-smith','Sentadilla en Smith','Cuádriceps','Multipower','Inicial','Pies apenas adelantados.'),
  ('sentadilla-libre-sin-peso','Sentadilla libre sin peso','Cuádriceps','Peso corporal','Inicial','Talones apoyados.'),
  ('sentadilla-bulgara','Sentadilla búlgara','Cuádriceps','Mancuernas','Avanzado','La mayor carga en la pierna de adelante.'),
  ('sentadilla-hack','Sentadilla hack','Cuádriceps','Máquina','Intermedio','Espalda bien apoyada.'),
  ('prensa-de-piernas','Prensa de piernas','Cuádriceps','Máquina','Inicial','No bloquees las rodillas.'),
  ('extension-de-cuadriceps','Extensión de cuádriceps','Cuádriceps','Máquina','Inicial','Pausa arriba.'),
  ('zancadas-caminando','Zancadas caminando','Cuádriceps','Mancuernas','Intermedio','Paso largo, torso erguido.'),
  ('estocadas-fijas','Estocadas fijas','Cuádriceps','Mancuernas','Inicial','Bajá vertical.'),
  ('estocada-inversa','Estocada inversa','Cuádriceps','Peso corporal','Inicial','Paso hacia atrás controlado.'),
  ('subidas-al-cajon','Subidas al cajón','Cuádriceps','Cajón','Inicial','Empujá con la pierna de arriba.'),
  ('sentadilla-isometrica-en-pared','Sentadilla isométrica en pared','Cuádriceps','Peso corporal','Inicial','Muslos paralelos al piso.'),
  ('peso-muerto-rumano','Peso muerto rumano','Isquios','Barra','Intermedio','Cadera atrás, rodillas semiflexionadas.'),
  ('peso-muerto-rumano-con-mancuernas','Peso muerto rumano con mancuernas','Isquios','Mancuernas','Inicial','Espalda neutra.'),
  ('peso-muerto-a-una-pierna','Peso muerto a una pierna','Isquios','Mancuernas','Avanzado','Cadera nivelada.'),
  ('curl-femoral-acostado','Curl femoral acostado','Isquios','Máquina','Inicial','Cadera pegada al banco.'),
  ('curl-femoral-sentado','Curl femoral sentado','Isquios','Máquina','Inicial','Recorrido completo.'),
  ('curl-femoral-de-pie','Curl femoral de pie','Isquios','Máquina','Inicial','Sin balanceo.'),
  ('curl-nordico','Curl nórdico','Isquios','Peso corporal','Avanzado','Bajá lo más lento posible.'),
  ('buenos-dias','Buenos días','Isquios','Barra','Avanzado','Carga liviana, espalda firme.'),
  ('curl-femoral-con-fitball','Curl femoral con fitball','Isquios','Fitball','Intermedio','Mantené la cadera elevada.'),
  ('hip-thrust-con-barra','Hip thrust con barra','Glúteos','Barra','Intermedio','Mentón al pecho, costillas abajo.'),
  ('puente-de-gluteos','Puente de glúteos','Glúteos','Peso corporal','Inicial','Apretá arriba dos segundos.'),
  ('puente-a-una-pierna','Puente a una pierna','Glúteos','Peso corporal','Intermedio','Sin rotar la cadera.'),
  ('patada-de-gluteo-en-polea','Patada de glúteo en polea','Glúteos','Polea','Inicial','No arquees la espalda.'),
  ('patada-en-cuadrupedia','Patada en cuadrupedia','Glúteos','Tobillera','Inicial','Abdomen activo.'),
  ('abduccion-en-maquina','Abducción en máquina','Glúteos','Máquina','Inicial','Abrí controlado.'),
  ('abduccion-con-banda','Abducción con banda','Glúteos','Banda','Inicial','Pies paralelos.'),
  ('sentadilla-sumo','Sentadilla sumo','Glúteos','Mancuernas','Inicial','Puntas hacia afuera.'),
  ('peso-muerto-sumo','Peso muerto sumo','Glúteos','Barra','Intermedio','Empujá el piso con las piernas.'),
  ('caminata-lateral-con-banda','Caminata lateral con banda','Glúteos','Banda','Inicial','Siempre con tensión en la banda.'),
  ('pull-through','Pull through','Glúteos','Polea','Inicial','El movimiento sale de la cadera.'),
  ('elevacion-de-talones-de-pie','Elevación de talones de pie','Gemelos','Máquina','Inicial','Recorrido completo.'),
  ('elevacion-de-talones-sentado','Elevación de talones sentado','Gemelos','Máquina','Inicial','Pausa abajo.'),
  ('gemelos-en-prensa','Gemelos en prensa','Gemelos','Máquina','Inicial','Rodillas casi extendidas.'),
  ('elevacion-de-talones-a-una-pierna','Elevación de talones a una pierna','Gemelos','Peso corporal','Intermedio','Apoyate para el equilibrio.'),
  ('saltos-a-la-soga','Saltos a la soga','Gemelos','Soga','Inicial','Rebote corto y suave.'),
  ('plancha-frontal','Plancha frontal','Core','Peso corporal','Inicial','No dejes caer la cadera.'),
  ('plancha-lateral','Plancha lateral','Core','Peso corporal','Inicial','Hombro sobre el codo.'),
  ('crunch-abdominal','Crunch abdominal','Core','Peso corporal','Inicial','No tires del cuello.'),
  ('crunch-en-polea','Crunch en polea','Core','Polea','Intermedio','Flexioná la columna, no la cadera.'),
  ('elevacion-de-piernas-acostado','Elevación de piernas acostado','Core','Peso corporal','Intermedio','Zona lumbar pegada al piso.'),
  ('elevacion-de-piernas-colgado','Elevación de piernas colgado','Core','Barra fija','Avanzado','Sin balanceo.'),
  ('bicicleta-abdominal','Bicicleta abdominal','Core','Peso corporal','Inicial','Rotá desde el torso.'),
  ('giro-ruso','Giro ruso','Core','Disco','Intermedio','Espalda recta.'),
  ('dead-bug','Dead bug','Core','Peso corporal','Inicial','Lumbar apoyada todo el tiempo.'),
  ('bird-dog','Bird dog','Core','Peso corporal','Inicial','Extendé sin mover la cadera.'),
  ('rueda-abdominal','Rueda abdominal','Core','Rueda','Avanzado','Glúteos apretados.'),
  ('mountain-climbers','Mountain climbers','Core','Peso corporal','Intermedio','Hombros sobre las manos.'),
  ('press-pallof','Press Pallof','Core','Polea','Inicial','Resistí la rotación.'),
  ('hollow-hold','Hollow hold','Core','Peso corporal','Avanzado','Lumbar contra el piso.'),
  ('cinta-caminata-inclinada','Cinta: caminata inclinada','Cardio','Cinta','Inicial','Sin agarrarte de las barandas.'),
  ('cinta-trote','Cinta: trote','Cardio','Cinta','Inicial','Pisada suave.'),
  ('cinta-intervalos','Cinta: intervalos','Cardio','Cinta','Intermedio','Alterná fuerte y suave.'),
  ('bicicleta-fija','Bicicleta fija','Cardio','Bicicleta','Inicial','Ajustá la altura del asiento.'),
  ('spinning-por-intervalos','Spinning por intervalos','Cardio','Bicicleta','Intermedio','Cadencia controlada.'),
  ('eliptico','Elíptico','Cardio','Elíptico','Inicial','Torso erguido.'),
  ('remo-ergometro','Remo ergómetro','Cardio','Remo','Intermedio','Piernas, cadera y recién brazos.'),
  ('escalador','Escalador','Cardio','Máquina','Intermedio','Pisá con todo el pie.'),
  ('jumping-jacks','Jumping jacks','Cardio','Peso corporal','Inicial','Aterrizá suave.'),
  ('skipping','Skipping','Cardio','Peso corporal','Inicial','Rodillas a la cadera.'),
  ('burpees','Burpees','Funcional','Peso corporal','Avanzado','Mantené el abdomen firme al caer.'),
  ('swing-con-pesa-rusa','Swing con pesa rusa','Funcional','Pesa rusa','Intermedio','El impulso sale de la cadera.'),
  ('thruster','Thruster','Funcional','Mancuernas','Avanzado','Sentadilla y press en un gesto.'),
  ('clean-con-mancuernas','Clean con mancuernas','Funcional','Mancuernas','Avanzado','Recibí con las rodillas flexionadas.'),
  ('wall-ball','Wall ball','Funcional','Balón medicinal','Intermedio','Sentadilla completa y lanzá.'),
  ('slam-ball','Slam ball','Funcional','Balón medicinal','Intermedio','Usá todo el cuerpo.'),
  ('salto-al-cajon','Salto al cajón','Funcional','Cajón','Intermedio','Bajá caminando.'),
  ('caminata-del-granjero','Caminata del granjero','Funcional','Mancuernas','Inicial','Hombros atrás.'),
  ('battle-rope','Battle rope','Funcional','Sogas','Intermedio','Rodillas semiflexionadas.'),
  ('turkish-get-up','Turkish get-up','Funcional','Pesa rusa','Avanzado','Mirá la pesa en todo momento.'),
  ('sentadilla-con-press-en-trx','Sentadilla con press en TRX','Funcional','TRX','Inicial','Cuerpo tenso.'),
  ('remo-en-trx','Remo en TRX','Funcional','TRX','Inicial','Cuerpo en línea.'),
  ('movilidad-de-cadera-90-90','Movilidad de cadera 90/90','Movilidad','Peso corporal','Inicial','Respirá en cada cambio.'),
  ('gato-y-camello','Gato y camello','Movilidad','Peso corporal','Inicial','Mové vértebra por vértebra.'),
  ('rotacion-toracica','Rotación torácica','Movilidad','Peso corporal','Inicial','La cadera no se mueve.'),
  ('estiramiento-de-isquios','Estiramiento de isquios','Movilidad','Banda','Inicial','Sin rebotes.'),
  ('estiramiento-de-cuadriceps','Estiramiento de cuádriceps','Movilidad','Peso corporal','Inicial','Rodillas juntas.'),
  ('estiramiento-de-flexores-de-cadera','Estiramiento de flexores de cadera','Movilidad','Peso corporal','Inicial','Pelvis hacia adelante.'),
  ('postura-del-nino','Postura del niño','Movilidad','Peso corporal','Inicial','Relajá la espalda.'),
  ('dislocaciones-con-banda','Dislocaciones con banda','Movilidad','Banda','Inicial','Brazos extendidos, sin forzar.'),
  ('movilidad-de-tobillo-en-pared','Movilidad de tobillo en pared','Movilidad','Peso corporal','Inicial','Talón apoyado.'),
  ('foam-roller-en-espalda','Foam roller en espalda','Movilidad','Rodillo','Inicial','Lento, sin pasar por la zona lumbar.')
on conflict (id) do nothing;
