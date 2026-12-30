# Anatomy Fitness · Panel de gestión

Prototipo con datos ficticios, rutinas e importación de Excel. Los cambios se guardan solo en el navegador.

```bash
npm install
npm run dev      # desarrollo
npm run build    # producción (Vercel detecta Vite automáticamente)
```

## Estructura
- `src/data/` tipos, datos de demo, almacenamiento y cálculos (acá se conecta Supabase en la Etapa 3)
- `src/pages/` una pantalla por sección
- `src/components/` UI, formularios y gráficos

## Reglas de negocio
- Una sola cuota por alumno y mes; los pagos se acumulan contra ella.
- Ingresos = pagos de cuotas + ingresos manuales (sin doble registro).
- Sin claves de Supabase es una demo. Con claves pide login y guarda en la base.

## Conectar Supabase
1. Crear un proyecto (región São Paulo).
2. SQL Editor: pegar y ejecutar `supabase/instalar.sql` (tablas, permisos, planes y ejercicios).
3. Authentication → Users → Add user: el email y la contraseña de la profesora (marcar "Auto Confirm User").
4. SQL Editor, con ese email:
   ```sql
   update profiles set role = 'admin' where id = (select id from auth.users where email = 'EMAIL');
   ```
5. Authentication → Sign In / Providers: desactivar "Allow new users to sign up".
6. Project Settings → API: copiar la URL y la clave pública (anon / publishable).
7. Vercel: importar el repo y cargar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. En local, en `.env.local`.
8. Entrar, ir a Configuración e importar los dos Excel.

La clave `service_role` / `secret` no se usa nunca en la app.

## Pruebas de la base (sin servidor)
```bash
node supabase/test-rls.mjs    # permisos
node supabase/test-sync.mjs   # guardado y lectura
```

## Portal de alumnos (preparado, no activado)
El rol `alumno` solo puede leer su ficha, cuotas, pagos y rutinas. Falta la pantalla y vincular `students.user_id`.
