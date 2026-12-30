# Excel 2026: estructura y migración

## Ingresos-Egresos 2026
- 12 hojas mensuales y una hoja `Resumen` (no se importa: tiene `#REF!`).
- Cobros: `Nombre, Producto, Cuota, Fecha de Pago, Medio de Pago, Importe Cobrado, Debe`.
- Gastos al costado: `Tipo, Fecha, Rubro (Gym/Personal), Monto`. En enero empiezan en la columna I y el resto del año en la M.
- Tabla de precios `Plan / Valor` en cada hoja (4 planes).

## Asistencia 2026
- Una hoja por mes con `APELLIDO Y NOMBRE` y presentes por día.
- No tiene planes ni importes. Se relaciona con el anterior solo por el nombre.

## Reglas de importación
- Alumnos: se unen por nombre idéntico (sin mayúsculas ni acentos). Los parecidos se avisan, no se unen.
- Una cuota por alumno y mes. Los pagos se acumulan.
- Filas sin plan con cobro: ingreso suelto. Sin plan y sin cobro: no se importan.
- Fechas de otro año o vacías: el registro entra sin fecha, contado en el mes de su hoja.
- Importes escritos como texto: se interpretan y quedan marcados para verificar.
- No se completan teléfono, fecha de ingreso ni nacimiento porque no están en los archivos.
- Estado: activo si figura en el último mes con datos, inactivo si no. Es el único dato deducido.
- Asistencia: solo se usa para avisar nombres sin cuota.

## Control con los archivos recibidos
- Cobrado por mes: coincide con `Resumen` en los 11 meses comparables (febrero está roto).
- Gastos: agosto, septiembre y octubre dan más que `Resumen`, porque la planilla no suma los importes
  escritos como texto (agosto $177.641, septiembre y octubre $70.497 cada uno).
