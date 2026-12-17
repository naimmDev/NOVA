# Contratos de API REST y WebSockets — Backend ↔ Frontend (NOVA)

Documento de referencia para conectar `frontend/src/services/*.js` con el backend real en Node.js/Express + Prisma, alineado al nuevo esquema en [schema.prisma](../../backend/prisma/schema.prisma), al **Plan de Mejoras** y a [CORRECCIONES_FRONTEND.md](../CORRECCIONES_FRONTEND.md).

---

## 1. Convenciones Globales

### Base URL y Proxy
* Todas las rutas REST viven bajo el prefijo **`/api`** (ej. `/api/auth/login`).
* En desarrollo, Vite redirige `/api` al backend usando `VITE_PROXY_TARGET` en [vite.config.js](../../frontend/vite.config.js).
* **Importante (`B-07`):** Habilitar `ws: true` en el proxy de `/api` (o `/socket.io`) en `vite.config.js` para que WebSockets funcione en desarrollo.

### Autenticación y Sesión (`B-05`, `E-01`)
* La sesión se maneja mediante **cookie `httpOnly`** (`SameSite=Lax`, `Secure` en producción) emitida en `POST /api/auth/login`.
* El frontend debe enviar todas las peticiones con `credentials: 'include'` (en `fetch` o `axios.withCredentials = true`).
* **Nunca** se envía `userId` o `authorId` en el body/query para suplantar identidad: el servidor toma siempre al actor desde `req.user` (sesión verificada).

### Idioma y Nombres de Campos
* Todos los payloads, query params y respuestas JSON usan **inglés** (`camelCase`), coincidiendo 1:1 con los modelos de Prisma en [schema.prisma](../../backend/prisma/schema.prisma).
* Valores de `enum` oficiales:
  * `role`: `'SUPERADMIN' | 'ADMIN' | 'TEACHER' | 'STUDENT'`
  * `period`: `'WEEKLY' | 'BIWEEKLY'`
  * `activityType`: `'MATERIALS' | 'EXERCISE' | 'PRACTICE' | 'OTHER'`
  * `audience`: `'ALL' | 'TEACHERS'`
  * `type` (notificación): `'AGENDA' | 'ANNOUNCEMENT' | 'MESSAGE'`

> [!NOTE]
> **Actualización respecto a `A-19` de [CORRECCIONES_FRONTEND.md](../CORRECCIONES_FRONTEND.md):** Antes se mantenía una mezcla de campos en español para objetos de tabla (`asignaturaId`, `fechaInicio`, `rol: 'DOCENTE'`) porque `schema.prisma` estaba en español. Con el mapeo `@map` / `@@map` de Prisma, PostgreSQL conserva las columnas en español y **toda la API + código JS pasa a 100 % inglés** (`subjectId`, `startDate`, `role: 'TEACHER'`, etc.).

### Fechas (`D-10`, `E-11`)
* **Fechas de calendario sin hora** (`startDate`, `endDate`, `date`, `expiresAt`): formato string **`"YYYY-MM-DD"`** (sin hora ni `Z`).
* **Marcas de tiempo** (`createdAt`, `updatedAt`, `publishedAt`, `readAt`, `editedAt`): string ISO-8601 completo (`"2027-02-01T14:30:00.000Z"`).

### Paginación Estándar (`B-03`)
* Query params en listados paginados: `?page=1&limit=20&search=texto` (además de filtros propios del recurso).
* Respuesta estándar:
  ```json
  {
    "rows": [],
    "total": 601,
    "page": 1,
    "limit": 20
  }
  ```

### Formato Estándar de Errores y Bloqueo Optimista (`E-09`)
* Todo error devuelve JSON con:
  ```json
  {
    "error": "Mensaje claro en español para mostrar al usuario."
  }
  ```
* Códigos HTTP:
  * `400` Validación de datos / regla de negocio incumplida.
  * `401` No autenticado / sesión expirada (el frontend redirige a Login).
  * `403` Sin permisos para la acción o recurso.
  * `404` Recurso no encontrado.
  * `409` Conflicto (correo/cédula/código duplicado, choque de horario, o **bloqueo optimista**: `updatedAt` enviado no coincide con el de BD porque otro usuario editó primero).
  * `413` Archivo adjunto supera el límite de tamaño (5 MB).
  * `429` Demasiados intentos de login fallidos.

---

## 2. Configuración Pública, Portada de Login y FAQ

### `GET /api/config/public`
* **Acceso:** Público (se consulta antes del login para `LoginPage` y `AppShell`, resuelve `B-06`).
* **Respuesta `200`:**
  ```json
  {
    "schoolName": "C.E.B.G. Aminta Martínez",
    "loginBackgroundUrl": "/api/files/public/login-bg.jpg",
    "agendaEditDeadlineRule": "MONDAY_START"
  }
  ```

### `PUT /api/config`
* **Roles:** `ADMIN`
* **Body (`multipart/form-data` o JSON):** permite actualizar `schoolName`, `agendaEditDeadlineRule` o subir nueva imagen de portada (`loginBackground`).
* **Respuesta `200`:** objeto de configuración actualizado.

### `GET /api/faqs`
* **Acceso:** Público o autenticado (solo `isActive: true` para no-admin; todas con `?includeInactive=true` para `ADMIN`).
* **Respuesta `200`:** `{ "rows": [{ "id": 1, "question": "...", "answer": "...", "sortOrder": 1, "isActive": true, "updatedAt": "..." }] }`.

### `POST /api/faqs`, `PUT /api/faqs/:id`, `DELETE /api/faqs/:id`
* **Roles:** `ADMIN`
* **Body (`POST`/`PUT`):** `{ "question": "...", "answer": "...", "sortOrder": 1, "isActive": true }`.

---

## 3. Autenticación y Perfil

### `POST /api/auth/login`
* **Acceso:** Público (con rate limit).
* **Body:** `{ "email": "usuario@nova.edu", "password": "..." }`.
* **Reglas (`E-02`):** Normaliza `email` a minúsculas; valida primero la contraseña con `bcrypt` antes de indicar cuenta inactiva. Registra `LOGIN` (o `LOGIN_FAILED`) en `bitacora` para **todos** los roles.
* **Respuesta `200`:** *(establece cookie `httpOnly`)*
  ```json
  {
    "user": {
      "id": 12,
      "code": "DOC-004",
      "nationalId": null,
      "firstName": "María",
      "lastName": "Pérez",
      "email": "maria.perez@nova.edu",
      "role": "TEACHER",
      "isActive": true,
      "mustChangePassword": false
    }
  }
  ```

### `GET /api/auth/me`
* **Acceso:** Autenticado (`B-05`, restaurar sesión al cargar la app).
* **Respuesta `200`:** `{ "user": { ... } }` (mismos campos que `login`, más `groups` si es `STUDENT` o `TEACHER`, sin `passwordHash`).

### `POST /api/auth/logout`
* **Acceso:** Autenticado. Limpia la cookie de sesión. Respuesta `200`: `{ "ok": true }`.

### `POST /api/auth/change-password`
* **Roles:** `SUPERADMIN`, `ADMIN`, `TEACHER` (**bloqueado `403` para `STUDENT`**, según Plan de Mejoras).
* **Body:** `{ "currentPassword": "...", "newPassword": "..." }`.
* **Respuesta `200`:** `{ "ok": true }`. Pone `mustChangePassword = false`.

### `PATCH /api/profile`
* **Roles:** `ADMIN`, `TEACHER`, `SUPERADMIN` (**`403` para `STUDENT`**, perfil estrictamente de solo lectura según `D-08`).
* **Body:** `{ "firstName": "...", "lastName": "...", "updatedAt": "..." }`.

---

## 4. Usuarios y Carga Masiva Excel

> Reglas de gestión por rol:
> * `SUPERADMIN` crea/edita solo cuentas `ADMIN`, y puede activar/desactivar cualquier cuenta excepto a sí mismo y a otros `SUPERADMIN`.
> * `ADMIN` crea/edita `TEACHER` y `STUDENT`.
> * Nunca se eliminan usuarios físicamente (`E-06`).

### `GET /api/users`
* **Roles:** `SUPERADMIN`, `ADMIN`
* **Query:** `?page=1&limit=20&search=&role=STUDENT&isActive=true&groupId=3`
* **Respuesta `200`:**
  ```json
  {
    "rows": [
      {
        "id": 45,
        "code": "EST-045",
        "nationalId": "8-1000-1234",
        "firstName": "Carlos",
        "lastName": "Gómez",
        "email": "carlos.gomez@nova.edu",
        "role": "STUDENT",
        "isActive": true,
        "groups": [{ "id": 3, "name": "7-A", "grade": "7", "section": "A" }],
        "subjects": [],
        "updatedAt": "2027-01-10T12:00:00.000Z"
      }
    ],
    "total": 601,
    "page": 1,
    "limit": 20
  }
  ```

### `POST /api/users` y `PUT /api/users/:id`
* **Roles:** `SUPERADMIN` (solo `role: 'ADMIN'`), `ADMIN` (`TEACHER` / `STUDENT`).
* **Body:**
  ```json
  {
    "role": "TEACHER",
    "nationalId": "8-888-999",
    "firstName": "Ana",
    "lastName": "Ríos",
    "email": "ana.rios@nova.edu",
    "password": "opcional_en_edicion",
    "groupIds": [1, 2],
    "subjectIds": [4],
    "isActive": true,
    "updatedAt": "2027-01-10T12:00:00.000Z"
  }
  ```
* **Notas:** `code` se genera automáticamente en el servidor (`ADM-001`, `DOC-001`, `EST-001`). En `PUT`, `updatedAt` es obligatorio (`409` si cambió).

### `PATCH /api/users/:id/status`
* **Roles:** `SUPERADMIN`, `ADMIN` (según permisos).
* **Body:** `{ "isActive": false, "updatedAt": "..." }`.

### `POST /api/users/:id/reset-password`
* **Roles:** `SUPERADMIN` (para `ADMIN`), `ADMIN` (para `TEACHER` / `STUDENT`).
* **Body:** `{ "newPassword": "..." }` (o vacío para autogenerar contraseña temporal).
* **Respuesta `200`:** `{ "ok": true, "temporaryPassword": "..." }`.

### `POST /api/users/import-students`
* **Roles:** `ADMIN`
* **Body (`multipart/form-data`):** campo `file` (`.xlsx`, columnas esperadas: `Nombre`, `Apellido`, `Grado`, `Seccion`, y opcional `Cedula`).
* **Respuesta `200`:**
  ```json
  {
    "createdCount": 598,
    "errorCount": 3,
    "createdCredentials": [
      {
        "firstName": "Carlos",
        "lastName": "Gómez",
        "grade": "7",
        "section": "A",
        "nationalId": "8-1000-1234",
        "email": "carlos.gomez@nova.edu",
        "temporaryPassword": "..."
      }
    ],
    "errors": [
      { "row": 14, "reason": "Cédula duplicada o campo Nombre vacío." }
    ]
  }
  ```

---

## 5. Grupos y Asignaturas

### `GET /api/groups`
* **Roles:** `ADMIN`, `SUPERADMIN`, `TEACHER` (docente ve sus grupos o catálogo para filtros).
* **Query:** `?page=1&limit=50&search=&isActive=true` (o `?all=true` para selectores).
* **Respuesta `200`:** `{ "rows": [{ "id": 1, "grade": "7", "section": "A", "name": "7-A", "isActive": true, "studentCount": 28, "teacherNames": ["..."], "isInUse": true }], "total": 24, ... }`.

### `POST /api/groups`, `PUT /api/groups/:id`, `PATCH /api/groups/:id/status`, `DELETE /api/groups/:id`
* **Roles:** `ADMIN`
* **Body (`POST`/`PUT`):** `{ "grade": "7", "section": "A", "isActive": true }` (el servidor construye o valida `name`, ej. `"7-A"`).
* **`DELETE`:** solo permitido si `isInUse === false` (`400` en caso contrario; usar desactivación).

### `GET /api/subjects`
* **Roles:** `ADMIN`, `SUPERADMIN`, `TEACHER`
* **Respuesta `200`:** `{ "rows": [{ "id": 1, "name": "Matemática", "isActive": true, "teacherNames": ["..."], "isInUse": true }], "total": 14, ... }`.
* *(Ya no existe el campo `description`).*

### `POST /api/subjects`, `PUT /api/subjects/:id`, `PATCH /api/subjects/:id/status`, `DELETE /api/subjects/:id`
* **Roles:** `ADMIN`
* **Body (`POST`/`PUT`):** `{ "name": "Matemática", "isActive": true }`.
* **`DELETE`:** solo permitido si `isInUse === false`.

---

## 6. Horario Base (Matriz 8 bloques × Lunes–Viernes)

### `GET /api/schedules/teacher/:teacherId`
* **Roles:** `ADMIN` (cualquiera), `TEACHER` (solo su propio `:teacherId`).
* **Respuesta `200`:**
  ```json
  {
    "teacher": { "id": 12, "firstName": "María", "lastName": "Pérez" },
    "blocks": [
      {
        "id": 101,
        "dayOfWeek": 1,
        "blockNumber": 1,
        "group": { "id": 3, "name": "7-A", "grade": "7", "section": "A" },
        "subject": { "id": 4, "name": "Matemática" }
      }
    ],
    "groupBusy": [
      {
        "dayOfWeek": 1,
        "blockNumber": 2,
        "groupId": 3,
        "teacher": { "id": 15, "firstName": "Andrés", "lastName": "Villarreal" },
        "subject": { "id": 1, "name": "Español" }
      }
    ]
  }
  ```
* **Nota (`groupBusy`):** Se incluye cuando el rol autenticado es `ADMIN` (bloques donde otro docente ya ocupa alguno de los grupos asignados a `:teacherId`, para deshabilitar choques en vivo desde el modal). Para `TEACHER` se omite o devuelve `[]`.

### `GET /api/schedules/group/:groupId`
* **Roles:** `ADMIN`
* **Uso:** Vista de solo lectura del horario base completo de un grupo (*"Por grupo"*).
* **Respuesta `200`:**
  ```json
  {
    "group": { "id": 3, "name": "7-A", "grade": "7", "section": "A" },
    "blocks": [
      {
        "id": 101,
        "dayOfWeek": 1,
        "blockNumber": 1,
        "teacher": { "id": 12, "firstName": "María", "lastName": "Pérez" },
        "subject": { "id": 4, "name": "Matemática" }
      }
    ]
  }
  ```

### `PUT /api/schedules/teacher/:teacherId`
* **Roles:** `ADMIN`
* **Body:** reemplaza/sincroniza la grilla semanal del docente:
  ```json
  {
    "blocks": [
      { "dayOfWeek": 1, "blockNumber": 1, "groupId": 3, "subjectId": 4 },
      { "dayOfWeek": 1, "blockNumber": 2, "groupId": 3, "subjectId": 4 }
    ]
  }
  ```
* **Reglas:** `dayOfWeek` entre `1..5`, `blockNumber` entre `1..8`. Valida que el docente tenga asignado ese grupo/materia y responde `409` si otro docente ya ocupa ese `groupId` en ese `(dayOfWeek, blockNumber)`. Al guardar, vincula automáticamente docente-grupo-estudiante para agenda y mensajería.

### `GET /api/schedules/my-schedule`
* **Roles:** `TEACHER`, `STUDENT`
* **Respuesta `200`:** bloques asignados al docente autenticado o al grupo del estudiante autenticado.

---

## 7. Agenda Dinámica Semanal / Quincenal

### `GET /api/agendas/overview`
* **Roles:** `TEACHER`
* **Uso:** Tarjeta *"Mis agendas recientes"* del dashboard docente (**1 registro por semana publicada/borrador**, no por materia).
* **Query:** `?page=1&limit=10`
* **Respuesta `200`:**
  ```json
  {
    "rows": [
      {
        "id": 55,
        "period": "WEEKLY",
        "startDate": "2027-02-01",
        "endDate": "2027-02-05",
        "isPublished": true,
        "isLocked": false,
        "cellsCount": 14,
        "updatedAt": "2027-01-30T18:00:00.000Z"
      }
    ],
    "total": 4,
    "page": 1,
    "limit": 10
  }
  ```

### `GET /api/agendas/week`
* **Roles:** `TEACHER`
* **Query:** `?startDate=2027-02-01&period=WEEKLY` (si no se envía `startDate`, toma el lunes de la semana actual).
* **Respuesta `200`:** devuelve la estructura completa para pintar la tabla de 8 periodos × 5 días (o 10 días si `BIWEEKLY`), incluyendo los bloques base del docente (`scheduleBlocks`), las celdas ya llenadas (`cells`), las notas por grupo (`notes`) y si está bloqueada por tope de edición (`isLocked: true|false`, `editDeadline: "2027-02-01"`):
  ```json
  {
    "agenda": {
      "id": 55,
      "period": "WEEKLY",
      "startDate": "2027-02-01",
      "endDate": "2027-02-05",
      "isPublished": false,
      "isLocked": false,
      "editDeadline": "2027-02-01",
      "updatedAt": "2027-01-30T18:00:00.000Z"
    },
    "scheduleBlocks": [],
    "cells": [
      {
        "id": 301,
        "date": "2027-02-01",
        "blockNumber": 1,
        "blockSpan": 2,
        "groupId": 3,
        "subjectId": 4,
        "activityType": "EXERCISE",
        "description": "Traer cuaderno y resolver guía #2."
      }
    ],
    "notes": [
      { "groupId": 3, "note": "Esta semana solo traer cuaderno de tareas." }
    ]
  }
  ```

### `PUT /api/agendas/week`
* **Roles:** `TEACHER`
* **Uso:** Crea o actualiza la agenda (como borrador `isPublished: false` o publicando `isPublished: true`).
* **Body:**
  ```json
  {
    "period": "WEEKLY",
    "startDate": "2027-02-01",
    "endDate": "2027-02-05",
    "isPublished": true,
    "updatedAt": "2027-01-30T18:00:00.000Z",
    "cells": [
      {
        "date": "2027-02-01",
        "blockNumber": 1,
        "blockSpan": 2,
        "groupId": 3,
        "subjectId": 4,
        "activityType": "EXERCISE",
        "description": "Traer cuaderno y resolver guía #2."
      }
    ],
    "notes": [
      { "groupId": 3, "note": "Esta semana solo traer cuaderno de tareas." }
    ]
  }
  ```
* **Validaciones en servidor:**
  1. `startDate` debe ser **lunes** y `endDate` debe ser **viernes** (`+4` días para `WEEKLY`, `+11` días para `BIWEEKLY`). Rechaza rangos desfasados (`400`).
  2. Verifica tope de edición (lunes de la semana): si está vencido responde `403`.
  3. Verifica que el docente solo edite grupos/asignaturas asignados a él (`E-03`).
  4. Valida `blockSpan` (`1` o `2`; si es `2`, `blockNumber` debe ser `<= 7` y no solaparse con recreo entre bloque 4 y 5 ni con otra celda).
  5. Si pasa a `isPublished: true` por primera vez (`notifiedAt === null`), genera notificaciones `AGENDA` para los estudiantes de los grupos involucrados.

### `GET /api/agendas/student/week`
* **Roles:** `STUDENT`
* **Query:** `?startDate=2027-02-01` (opcional; por defecto semana actual).
* **Respuesta `200`:** Solo lectura con navegación anterior/siguiente (`prevStartDate`, `nextStartDate`), materias en cada celda (sin exponer datos administrativos innecesarios) y notas globales publicadas para su grupo:
  ```json
  {
    "startDate": "2027-02-01",
    "endDate": "2027-02-05",
    "prevStartDate": "2027-01-25",
    "nextStartDate": "2027-02-08",
    "cells": [
      {
        "date": "2027-02-01",
        "blockNumber": 1,
        "blockSpan": 2,
        "subjectName": "Matemática",
        "teacherName": "María Pérez",
        "activityType": "EXERCISE",
        "description": "Traer cuaderno y resolver guía #2."
      }
    ],
    "notes": [
      { "teacherName": "María Pérez", "note": "Esta semana solo traer cuaderno de tareas." }
    ]
  }
  ```

---

## 8. Anuncios y Circulares

### `GET /api/announcements`
* **Roles:** `TEACHER`, `STUDENT` (y `ADMIN` para vista portal).
* **Query:** `?page=1&limit=10`
* **Reglas:** Devuelve solo `isPublished: true` y vigencia válida (`expiresAt === null || expiresAt > hoy`). Si el usuario es `STUDENT`, filtra `audience === 'ALL'`. Incluye `isRead` calculado para el usuario actual.
* **Respuesta `200`:**
  ```json
  {
    "rows": [
      {
        "id": 8,
        "title": "Reunión general de padres",
        "content": "...",
        "audience": "ALL",
        "attachment": { "url": "/api/files/...", "name": "circular.pdf", "mime": "application/pdf", "size": 245120 },
        "publishedAt": "2027-01-20T14:00:00.000Z",
        "expiresAt": "2027-02-15",
        "author": { "id": 2, "firstName": "Dirección", "lastName": "General" },
        "isRead": false
      }
    ],
    "total": 3,
    "page": 1,
    "limit": 10
  }
  ```

### `GET /api/announcements/admin`
* **Roles:** `ADMIN`
* **Query:** `?page=1&limit=20&search=&status=ACTIVE|DRAFT|EXPIRED`
* **Respuesta `200`:** incluye `status`, `audience`, `readCount`, `updatedAt`.

### `POST /api/announcements` y `PUT /api/announcements/:id`
* **Roles:** `ADMIN`
* **Body (`multipart/form-data` o JSON):** `title`, `content`, `audience` (`ALL` | `TEACHERS`), `expiresAt` (`"YYYY-MM-DD"` opcional), `isPublished` (`true` = "Publicar ahora" | `false` = borrador), `file` (PDF/imagen opcional), `updatedAt` (en `PUT`).
* **Reglas:** `expiresAt` debe ser posterior a hoy al publicar (`E-05`). Al publicar por primera vez (`notifiedAt === null`), notifica a los roles de la `audience` elegida.

### `POST /api/announcements/:id/read`
* **Roles:** `TEACHER`, `STUDENT`, `ADMIN`
* **Uso:** Marca el indicador de *"Recibido / Leído"*.
* **Respuesta `200`:** `{ "ok": true, "readAt": "..." }`.

### `PATCH /api/announcements/:id/publish` y `DELETE /api/announcements/:id`
* **Roles:** `ADMIN`
* **Regla de borrado:** Por defecto solo elimina borradores (`isPublished === false`). Si ya fue publicado, requiere confirmación crítica explícita (`?force=true`) reservada al `ADMIN` y deja registro obligatorio en `bitacora`.

---

## 9. Mensajería Interna y Tiempo Real (REST + Socket.IO)

### `GET /api/messages/contacts`
* **Roles:** `TEACHER`, `STUDENT`
* **Query:** `?groupId=3&search=ana`
* **Reglas:**
  * Si es `STUDENT`: devuelve solo docentes activos de sus grupos.
  * Si es `TEACHER`: devuelve estudiantes activos de sus grupos (filtrables por `groupId` para el combobox de salón) y otros docentes de sus grupos.
* **Respuesta `200`:**
  ```json
  {
    "rows": [
      {
        "id": 45,
        "firstName": "Carlos",
        "lastName": "Gómez",
        "role": "STUDENT",
        "groups": [{ "id": 3, "name": "7-A", "grade": "7", "section": "A" }]
      }
    ]
  }
  ```

### `GET /api/messages/conversations`
* **Roles:** `TEACHER`, `STUDENT`
* **Respuesta `200`:** lista ordenada por `updatedAt` descendente; incluye `participant` con `groups` (para mostrar **Nombre + Grado** en bandeja y chat), `lastMessage` y `unreadCount`.

### `POST /api/messages/conversations`
* **Roles:** `TEACHER`, `STUDENT`
* **Body:** `{ "contactId": 45 }`
* **Regla:** Revalida `getAllowedContacts`; bloquea con `403` cualquier intento `STUDENT ↔ STUDENT`. Devuelve `{ "conversationId": 10 }`.

### `GET /api/messages/conversations/:id/messages`
* **Roles:** `TEACHER`, `STUDENT` (debe ser participante).
* **Query:** `?page=1&limit=50`
* **Respuesta `200`:** `{ "rows": [{ "id": 90, "senderId": 12, "content": "...", "attachment": null, "createdAt": "...", "editedAt": null, "deletedAt": null, "canEdit": true }], "total": 12, ... }`. *(Si `deletedAt !== null`, `content` se devuelve `null` y `attachment` `null` con bandera de eliminado).*

### `POST /api/messages/conversations/:id/messages`
* **Roles:** `TEACHER`, `STUDENT`
* **Body (`multipart/form-data` o JSON):** `content` (opcional si hay `file`) y/o `file` (PDF/imagen, máx. 5 MB).
* **Reglas:** Revalida en cada envío que ambos participantes sigan activos y mantengan relación docente-grupo (`D-03`). Emite evento WebSocket `message:new`.

### `PATCH /api/messages/:id` y `DELETE /api/messages/:id`
* **Roles:** `TEACHER`, `STUDENT` (solo el remitente `senderId === req.user.id`).
* **Regla (ventana de 10 minutos):** Si `now - createdAt > 10 minutos`, responde **`403`** (`"El tiempo límite para editar o eliminar mensajes (10 min) ya venció."`). Si está dentro de plazo, actualiza (`editedAt`) o hace borrado lógico (`deletedAt`) y emite `message:updated` / `message:deleted`.

### `POST /api/messages/conversations/:id/read`
* **Roles:** `TEACHER`, `STUDENT`
* **Uso:** Marca mensajes recibidos como leídos (`B-07` también llamarlo al recibir `message:new` con el chat abierto). Emite `conversation:read`.

### Eventos Socket.IO (Namespace `/` autenticado por cookie)
* **Servidor → Cliente:**
  * `message:new` → `{ conversationId, message }`
  * `message:updated` → `{ conversationId, message }`
  * `message:deleted` → `{ conversationId, messageId, deletedAt }`
  * `conversation:read` → `{ conversationId, readerId, readAt }`
  * `notification:new` → `{ notification, unreadCount }`

---

## 10. Archivos Adjuntos (`/api/files`)

* **Tipos permitidos:** `application/pdf`, `image/jpeg`, `image/png`, `image/webp`.
* **Límite de peso:** **5 MB** por archivo.
* **Descarga (`GET /api/files/:tokenOrFilename`):** Requiere sesión autenticada (`401` si no está logueado) y valida que el archivo pertenezca a un recurso accesible para el usuario (excepto la imagen pública de fondo de login bajo `/api/files/public/...`).

---

## 11. Notificaciones (`/api/notifications`)

### `GET /api/notifications`
* **Roles:** `TEACHER`, `STUDENT` (y `ADMIN` si aplica).
* **Query:** `?page=1&limit=20&unreadOnly=false`
* **Respuesta `200`:**
  ```json
  {
    "rows": [
      {
        "id": 200,
        "type": "AGENDA",
        "referenceId": 55,
        "title": "Nueva agenda semanal",
        "message": "María Pérez publicó la agenda del 01 feb al 05 feb.",
        "isRead": false,
        "createdAt": "2027-01-30T18:05:00.000Z"
      }
    ],
    "unreadCount": 3,
    "total": 18,
    "page": 1,
    "limit": 20
  }
  ```

### `PATCH /api/notifications/:id/read` y `POST /api/notifications/read-all`
* **Roles:** Autenticado (solo sobre sus propias notificaciones).

---

## 12. Dashboards Resumen (`B-04`)

Endpoints agregados para evitar 4–5 llamadas paralelas por pantalla:
* **`GET /api/dashboard/superadmin`** (`SUPERADMIN`): totales de cuentas, inactivas, desglose por rol y últimas 6 entradas de bitácora.
* **`GET /api/dashboard/admin`** (`ADMIN`): conteo de docentes/estudiantes activos, grupos activos, anuncios vigentes/borradores, estudiantes por grupo y últimos 4 anuncios.
* **`GET /api/dashboard/teacher`** (`TEACHER`): resumen semanal de *"Mis agendas recientes"* (1 fila por semana), anuncios vigentes, contador de mensajes no leídos y notificaciones recientes.
* **`GET /api/dashboard/student`** (`STUDENT`): resumen de agenda de la semana actual, anuncios vigentes, contador de mensajes no leídos y notificaciones recientes.

---

## 13. Bitácora (`/api/audit-logs`)

### `GET /api/audit-logs`
* **Roles:** `SUPERADMIN`, `ADMIN`
* **Query:** `?page=1&limit=25&role=TEACHER|STUDENT|ADMIN&action=LOGIN&search=&from=2027-01-01&to=2027-02-01`
* **Uso:** Soporta la **bitácora agrupada** por Docentes/Estudiantes y filtro por acción (`LOGIN`, `CREAR`, `EDITAR`, `PUBLICAR`, `IMPORTAR_EXCEL`, etc.), sin truncar registros (`E-08`).
* **Respuesta `200`:** `{ "rows": [{ "id": 1, "action": "LOGIN", "tableName": "usuarios", "recordId": 12, "description": "Inicio de sesión", "createdAt": "...", "user": { "id": 12, "firstName": "María", "lastName": "Pérez", "role": "TEACHER", "code": "DOC-004" } }], "total": 1420, "page": 1, "limit": 25 }`.
