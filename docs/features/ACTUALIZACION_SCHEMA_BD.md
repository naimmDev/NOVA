# Actualización del Esquema de Base de Datos (`schema.prisma`)

Documento de referencia para el equipo de desarrollo sobre los cambios aplicados al modelo de datos en [schema.prisma](../../backend/prisma/schema.prisma) y la migración [20261204012700_redesign_schedule_and_improvements](../../backend/prisma/migrations/20261204012700_redesign_schedule_and_improvements/migration.sql), derivados del **Plan de Mejoras y Requerimientos de Diseño** y de las decisiones técnicas cerradas para el proyecto.

---

## 1. Qué cambió y por qué

### A. Estandarización de idioma (Inglés en código, Español en PostgreSQL)
* **Cambio:** Todos los modelos, campos y valores de `enum` en Prisma ahora están escritos en **inglés** (`User`, `firstName`, `startDate`, `Role.TEACHER`, etc.), manteniendo los nombres originales en **español** dentro de PostgreSQL mediante `@map("columna_espanol")` y `@@map("tabla_espanol")`.
* **Por qué:** Cumple con [ESTANDARES.md](../notes/ESTANDARES.md) (código y API en inglés; BD en español) y elimina la mezcla de nombres español/inglés en el código y en las respuestas JSON (`A-19`).

### B. Horario Base y Rediseño de Agenda como Tabla Dinámica (8 bloques × L–V)
* **Nuevo modelo `ScheduleBlock` (`horarios_bloques`):**
  * Guarda la carga horaria semanal asignada por el Administrador desde el perfil del docente (`docenteId`, `grupoId`, `asignaturaId`, `diaSemana` 1–5, `bloque` 1–8).
  * Incluye restricciones únicas `@@unique([teacherId, dayOfWeek, blockNumber])` y `@@unique([groupId, dayOfWeek, blockNumber])` para impedir choques de horario en BD.
* **Reestructuración de `Agenda` (`agendas`):**
  * Deja de ser una tarjeta por asignatura y pasa a representar el **período semanal o quincenal** del docente (`docenteId`, `periodo`, `fechaInicio`, `fechaFin`, `publicada`, `notificadoAt`).
  * `fechaInicio` y `fechaFin` cambian a `@db.Date` (solo fecha, sin hora) para evitar desfases de zona horaria en Panamá (`UTC-5`).
  * `notificadoAt` garantiza que las notificaciones al estudiante se envíen **una sola vez** al publicar por primera vez (`D-04`).
  * Restricción `@@unique([teacherId, startDate, endDate])` para que el dashboard docente muestre un único registro por semana.
* **Nuevos modelos `AgendaCell` (`agendas_celdas`) y `AgendaGroupNote` (`agendas_notas`):**
  * `agendas_celdas`: almacena cada asignación de celda (`fecha`, `bloque`, `duracionBloques` = 1 o 2 para clases en bloque sin repetir, `tipoActividad` para código de colores y `descripcion`).
  * `agendas_notas`: almacena las observaciones globales del grupo debajo de la tabla (`agendaId`, `grupoId`, `nota`).
* **Tablas eliminadas (`agendas_grupos`, `agendas_estudiantes`):**
  * Se eliminan porque la nueva agenda ya no se dirige a estudiantes individuales ni como tarjeta por materia, sino por celdas/notas de grupo basadas en el horario.

### C. Mensajería Interna (Adjuntos y Ventana de Edición de 10 min)
* **`Message` (`mensajes`):**
  * `contenido` pasa a ser opcional (`String?`) para permitir mensajes con solo archivo adjunto.
  * Se agregan `archivoUrl`, `archivoNombre`, `archivoTipo` y `archivoTamano` para imágenes y PDF.
  * Se agregan `updatedAt`, `editadoAt` y `eliminadoAt` (borrado lógico) para habilitar edición/eliminación únicamente dentro de los primeros **10 minutos**; pasado ese plazo, quedan fijos como evidencia disciplinaria.

### D. Anuncios y Circulares (Segmentación, Adjuntos y Confirmación de Lectura)
* **`Announcement` (`anuncios`):**
  * Nuevo enum `AnnouncementAudience` (`AudienciaAnuncio`: `TODOS` | `DOCENTES`) en campo `audiencia`.
  * Campos de adjunto (`archivoUrl`, `archivoNombre`, `archivoTipo`, `archivoTamano`).
  * `fechaRetiro` cambia a `@db.Date` y se agregan `updatedAt` (bloqueo optimista) y `notificadoAt` (notificar una sola vez).
* **Nuevo modelo `AnnouncementRead` (`anuncios_lectura`):**
  * Registra la confirmación de "Recibido / Leído" por usuario (`anuncioId`, `usuarioId`, `leidoAt`).

### E. Usuarios, Grupos, Asignaturas, Notificaciones, Bitácora y Configuración
* **`User` (`usuarios`):** Se agregan `cedula` (`@unique`, opcional) para perfil de estudiante e importación Excel, y `debeCambiarPassword` (`Boolean @default(false)`) para forzar cambio en primer inicio en cuentas de personal.
* **`Group` (`grupos`):** Se agregan `grado` y `seccion` con `@@unique([grade, section])` para selectores desplegables y carga masiva vía Excel.
* **`Subject` (`asignaturas`):** Se elimina la columna `descripcion` (solo quedan `id`, `nombre`, `activo`).
* **`Notification` (`notificaciones`):** Se agrega `referenciaId` para enlazar al anuncio/agenda correspondiente y el índice `[usuarioId, leida, createdAt]`.
* **`AuditLog` (`bitacora`):** Se agregan índices `[usuarioId, accion, fecha]` y `[fecha]` para optimizar la bitácora agrupada del SuperAdmin.
* **Nuevas tablas:**
  * `Setting` (`configuraciones`): `clave` única y `valor` (fondo editable del login, nombre de escuela, tope de edición de agenda, etc.).
  * `Faq` (`preguntas_frecuentes`): apartado editable de Preguntas Frecuentes (`pregunta`, `respuesta`, `orden`, `activo`).

### F. Integridad Referencial (`onDelete: Restrict`)
* **Cambio:** Todas las llaves foráneas que apuntan a `usuarios`, `grupos` y `asignaturas` cambiaron de `ON DELETE CASCADE` a `ON DELETE RESTRICT`.
* **Por qué:** Impide que un borrado accidental elimine en cascada relaciones históricas, mensajes o notas; en NOVA estas entidades se **desactivan** (`activo = false`), no se eliminan físicamente.

---

## 2. Pasos para actualizar tu ambiente local (Equipo Backend y Frontend)

Cuando esta rama se integre a `main` (o al hacer checkout de la rama del PR), sigue estos pasos en orden:

### Escenario normal (tu base `nova_db` está vacía o solo tiene las tablas iniciales)
1. Actualiza tu repositorio local:
   ```powershell
   git pull origin main
   ```
2. Entra a `backend/` y asegúrate de tener las dependencias al día:
   ```powershell
   cd backend
   npm install
   ```
3. Aplica la nueva migración sobre PostgreSQL:
   ```powershell
   npx prisma migrate deploy
   ```
   *(Si prefieres usar `npx prisma migrate dev` y tu BD está vacía, también la aplicará sin crear archivos nuevos).*
4. Regenera el cliente de Prisma para tener los nuevos nombres en inglés y modelos disponibles en tu editor:
   ```powershell
   npx prisma generate
   ```
5. Verifica que todo quedó sincronizado:
   ```powershell
   npx prisma migrate status
   ```
   Debe mostrar: `2 migrations found in prisma/migrations` y `Database schema is up to date!`.

---

### Si `prisma migrate` falla porque ya tenías datos de prueba locales
La nueva migración agrega columnas obligatorias en `grupos` (`grado`, `seccion`) y elimina columnas de `agendas` y `asignaturas`. Si habías insertado filas manuales de prueba en tu PostgreSQL local:

1. Si esos datos locales **no importan** (entorno de desarrollo), reinicia la base local desde las migraciones del repo:
   ```powershell
   cd backend
   npx prisma migrate reset
   ```
   *(Confirma con `y` cuando lo pida. Esto recrea `nova_db`, aplica las 2 migraciones en orden y regenera el cliente).*
   > [!CAUTION]
   > **Nunca** ejecutes `prisma migrate reset` en el servidor de producción (Hetzner). En producción solo se usa `npx prisma migrate deploy`.

2. Verifica las tablas visualmente si deseas:
   ```powershell
   npx prisma studio
   ```

---

## 3. Reglas de equipo para próximos cambios en BD
* Antes de tocar `schema.prisma`, avisa al equipo en el chat (solo una persona modifica el esquema a la vez).
* Todo nuevo cambio debe venir acompañado de su carpeta en `backend/prisma/migrations/`.
* Recuerda: en **Prisma / JS** usamos los nombres en **inglés** (`user.firstName`, `Role.TEACHER`); en **SQL / PostgreSQL** las tablas y columnas siguen en **español**.
