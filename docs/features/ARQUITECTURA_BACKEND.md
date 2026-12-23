# Arquitectura y Guía del Backend — NOVA

Documentación técnica viva de la implementación del backend en Node.js + Express 5 + Prisma + PostgreSQL. Se actualiza conforme avanzan las fases del proyecto.

> **Estado actual:** Fases **1, 2 y 3** implementadas y verificadas (`core`, `auth`, `profile`, `groups`, `subjects`, `users`, `schedules` y `agendas`). Pendiente Fase 4 (Excel masivo, `config`/`faqs`, `GET /api/audit-logs`, `dashboards`) y bloque de Dev 3 (`mensajeria`, `anuncios`, `notificaciones`, `files`, `Socket.IO`).

---

## 1. Estructura de Carpetas (`backend/`)

```text
backend/
├── .env                          # Variables locales (NO subir a Git)
├── .env.example                  # Plantilla de variables de entorno
├── package.json                  # Scripts (dev, start, seed) y dependencias
├── prisma.config.ts              # Configuración de Prisma CLI
├── prisma/
│   ├── schema.prisma             # Modelos en inglés con @map / @@map a español
│   └── migrations/               # Historial de migraciones SQL
└── src/
    ├── app.js                    # Configuración Express 5 (helmet, cors, cookies, /api, errores)
    ├── server.js                 # Arranque HTTP (http.createServer listo para Socket.IO) y shutdown
    ├── config/
    │   ├── env.js                # Validación estricta de .env con Zod al iniciar
    │   └── prisma.js             # Instancia singleton de PrismaClient
    ├── database/
    │   └── seeds/
    │       └── seed.js           # Seed idempotente (settings, usuarios, grupos, materias, horarios)
    ├── middlewares/
    │   ├── auth.js               # authenticate (cookie/JWT -> req.user) y authorize(...roles)
    │   ├── errorHandler.js       # notFoundHandler (404) y errorHandler centralizado
    │   └── validate.js           # Validación Zod para body, params y query (compatible Express 5)
    ├── routes/
    │   └── index.js              # Router central /api (/health + montaje de módulos)
    ├── utils/
    │   ├── appError.js           # Clase AppError(statusCode, message)
    │   ├── audit.js              # Helper logAction(tx, {...}) para registrar en bitacora
    │   └── dates.js              # Helpers calendario "YYYY-MM-DD" sin desfase UTC-5
    └── modules/
        ├── auth/                 # Login, sesión, cambio de clave y perfil
        │   ├── auth.schemas.js
        │   ├── auth.service.js
        │   ├── auth.controller.js
        │   ├── auth.routes.js
        │   └── profile.routes.js
        ├── groups/               # CRUD de grupos (grado/sección) y protección isInUse
        │   ├── groups.schemas.js
        │   ├── groups.service.js
        │   ├── groups.controller.js
        │   └── groups.routes.js
        ├── subjects/             # CRUD de asignaturas (sin descripción) y protección isInUse
        │   ├── subjects.schemas.js
        │   ├── subjects.service.js
        │   ├── subjects.controller.js
        │   └── subjects.routes.js
        ├── users/                # CRUD jerárquico de usuarios, códigos y reset de contraseña
        │   ├── users.schemas.js
        │   ├── users.service.js
        │   ├── users.controller.js
        │   └── users.routes.js
        ├── schedules/            # Horario base 8x5 por docente, groupBusy y detección de choques
        │   ├── schedules.schemas.js
        │   ├── schedules.service.js
        │   ├── schedules.controller.js
        │   └── schedules.routes.js
        └── agenda/               # Agenda semanal/quincenal, blockSpan=2, tope lunes y notificaciones
            ├── agenda.schemas.js
            ├── agenda.service.js
            ├── agenda.controller.js
            └── agenda.routes.js
```

---

## 2. Dónde vive cada pieza transversal

### A. Validación de entrada (`validate.js` + `*.schemas.js`)
* **Middleware:** [src/middlewares/validate.js](../../backend/src/middlewares/validate.js) recibe un esquema **Zod** y el objetivo (`'body'`, `'params'`, `'query'`). Si falla, corta la petición y envía `400` con el mensaje del primer error (`{ error: "..." }`).
* **Detalle importante de Express 5:** En Express 5, `req.query` es un *getter* de solo lectura sobre el prototipo; por eso `validate.js` usa `Object.defineProperty(req, 'query', ...)` cuando valida query params, manteniendo `req.query` tipado y limpio en todos los controladores.
* **Esquemas por módulo:** Cada módulo define sus reglas en `<modulo>.schemas.js` (longitudes máximas, formatos `"YYYY-MM-DD"`, rangos `1..5` y `1..8`, normalización de correo a minúsculas, etc.).

### B. Autenticación, Sesión y Control de Acceso (`auth/` + `middlewares/auth.js`)
* **Login (`POST /api/auth/login`):**
  * Definido en [auth.routes.js](../../backend/src/modules/auth/auth.routes.js) con **rate limit** (15 intentos cada 15 minutos por IP → `429`).
  * Lógica en [auth.service.js](../../backend/src/modules/auth/auth.service.js): normaliza el correo a minúsculas y ejecuta siempre `bcrypt.compare` (con `DUMMY_HASH` si el correo no existe) **antes** de verificar `isActive` (`E-02`), evitando revelar qué cuentas existen o están inactivas sin contraseña válida.
  * Emite un **JWT firmado** dentro de una **cookie `httpOnly`** (`SameSite=Lax`, `Secure` en producción) y registra `LOGIN` o `LOGIN_FAILED` en `bitacora` para todos los roles.
* **Verificación en rutas protegidas (`authenticate` y `authorize`):**
  * En [src/middlewares/auth.js](../../backend/src/middlewares/auth.js), `authenticate` lee la cookie (`nova_session`) o el header `Authorization: Bearer ...`, valida el JWT, consulta al usuario activo en PostgreSQL y lo asigna en `req.user` (nunca se confía en un `userId` enviado por el cliente, `E-01`).
  * `authorize(...roles)` verifica `req.user.role` y responde `403` si no tiene permiso.
* **Restricciones para `STUDENT`:**
  * `POST /api/auth/change-password` y `PATCH /api/profile` están bloqueados con `403` para estudiantes (perfil de solo lectura y credenciales fijas).

### C. Manejo Centralizado de Errores (`errorHandler.js` + `appError.js`)
* Los servicios lanzan `new AppError(statusCode, message)` ([appError.js](../../backend/src/utils/appError.js)).
* Todo error cae en [errorHandler.js](../../backend/src/middlewares/errorHandler.js), que garantiza el formato único `{ error: "mensaje" }` y traduce automáticamente:
  * `AppError` → su código HTTP (`400`, `401`, `403`, `404`, `409`).
  * `ZodError` → `400`.
  * Errores de Prisma: `P2002` (duplicado único) → `409`, `P2025` (no encontrado) → `404`, `P2003` (referencia activa) → `400`.
  * Rutas inexistentes → `notFoundHandler` (`404`).

### D. Fechas sin Desfase de Zona Horaria (`utils/dates.js`)
* [src/utils/dates.js](../../backend/src/utils/dates.js) maneja las columnas `@db.Date` con `parseDbDate("YYYY-MM-DD")` (medianoche UTC para guardar) y `formatDbDate(date)` (slice `"YYYY-MM-DD"` al responder), evitando que en Panamá (`UTC-5`) las fechas de calendario se corran un día.

### E. Bitácora (`utils/audit.js`)
* `logAction(txOrPrisma, { userId, action, tableName, recordId, description })` en [src/utils/audit.js](../../backend/src/utils/audit.js) permite auditar mutaciones dentro de la misma transacción Prisma (`prisma.$transaction`) que realiza el cambio.

---

## 3. Resumen de Módulos Implementados

### Fase 1 — Core, Auth y Seed
* Arranque Express 5 + `http.createServer` ([app.js](../../backend/src/app.js), [server.js](../../backend/src/server.js)).
* `GET /api/health` (verifica conexión a PostgreSQL).
* `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/change-password`, `PATCH /api/profile` (bloqueo optimista con `updatedAt` → `409`).
* Seed idempotente en [seed.js](../../backend/src/database/seeds/seed.js) (`npm run seed`).

### Fase 2 — Académico (`groups`, `subjects`, `users`)
* **Grupos (`/api/groups`):** CRUD con `grade`, `section` (mayúsculas), `name` autogenerado (`10°A`), `studentCount`, `teacherNames` e `isInUse`. Bloquea `DELETE` (`400`) si tiene docentes, estudiantes, horarios o agendas asociadas.
* **Asignaturas (`/api/subjects`):** CRUD simplificado (sin `description`), con `teacherNames` e `isInUse` y bloqueo de `DELETE` si está en uso.
* **Usuarios (`/api/users`):**
  * Permisos jerárquicos: `SUPERADMIN` crea/edita solo `ADMIN` y cambia estado de cualquiera excepto a sí mismo u otro `SUPERADMIN`; `ADMIN` gestiona `TEACHER` y `STUDENT`.
  * Generación transaccional de `code` (`ADM-001`, `DOC-001`, `EST-001`), contraseña temporal aleatoria cuando no se envía `password`, bloqueo optimista con `updatedAt` (`409`), preservación de enlaces inactivos ya existentes al editar y endpoint `POST /api/users/:id/reset-password`.

### Fase 3 — Núcleo Horario y Agenda Dinámica (`schedules`, `agenda`)
* **Horarios Base (`/api/schedules`):**
  * `GET /api/schedules/teacher/:teacherId`: devuelve horario base del docente (`blocks`) y, si consulta un `ADMIN`, incluye `groupBusy` con los bloques ocupados por otros docentes en esos mismos grupos.
  * `PUT /api/schedules/teacher/:teacherId`: reemplaza la grilla 8×5 en transacción validando que grupo y materia pertenezcan al docente y detectando choques de grupo (`409`).
  * `GET /api/schedules/group/:groupId` y `GET /api/schedules/my-schedule`.
* **Agenda Dinámica (`/api/agendas`):**
  * `GET /api/agendas/overview`: resumen paginado de 1 fila por semana/período para el dashboard docente.
  * `GET /api/agendas/week`: devuelve cabecera `agenda`, `isLocked`, `editDeadline`, `scheduleBlocks`, `cells`, `notes` y `groups`.
  * `PUT /api/agendas/week`: valida rangos cerrados lunes–viernes (`WEEKLY` +4 días / `BIWEEKLY` +11 días), tope de edición en el lunes (`403`), pertenencia de bloques/grupos/materias (`403`), `blockSpan = 2` sin cruzar recreo (bloque 4→5) ni traslapar celdas (`400`), bloqueo de agendas solapadas (`409`), bloqueo optimista `updatedAt` (`409`), creación única de notificaciones `AGENDA` (`notifiedAt`) y registro en `bitacora`.
  * `GET /api/agendas/student/week`: vista solo lectura con celdas publicadas, bloques base sin tarea (`hasTask: false`) y notas del grupo.

---

## 4. Cómo ejecutar y probar localmente

```powershell
cd backend
npm install
npx prisma migrate deploy
npx prisma generate
npm run seed
npm run dev
```

* Servidor local: `http://localhost:3000` (ver `GET /api/health`).
* Contraseña de usuarios demo del seed: `NovaDemo2026!` (ej. `admin@nova.edu`, `superadmin@nova.edu`, `andres.villarreal@nova.edu`, `valentina.perez@nova.edu`).

---

## 5. Próximas actualizaciones a documentar (Fase 4 y Dev 3)
* **Fase 4 (Dev 1):** `POST /api/users/import-students` (Excel masivo), `GET/PUT /api/config`, `CRUD /api/faqs`, `GET /api/audit-logs` paginado/agrupado y script CLI de recuperación de SuperAdmin.
* **Dev 3:** `mensajeria` (REST + Socket.IO + ventana 10 min), `anuncios` (audiencia + lectura), `notificaciones` y servicio seguro de `files` (`multer`).
