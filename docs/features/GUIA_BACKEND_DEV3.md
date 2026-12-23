# Guía de Implementación — Backend Dev 3 (Archivos, Anuncios, Notificaciones y Mensajería/WebSockets)

Guía para los **2 integrantes** que implementarán el bloque de comunicación y tiempo real sobre la base ya integrada en `main`. Su objetivo es mantener **un solo estilo de código** en todo el backend (ver [ARQUITECTURA_BACKEND.md](./ARQUITECTURA_BACKEND.md) y [CONTRATOS_API_FRONTEND.md](./CONTRATOS_API_FRONTEND.md)).

---

## 1. Preparación inicial (antes de escribir código)

1. Actualicen `main` y creen **una rama por módulo/integrante** (nunca hagan push directo a `main`):
   ```powershell
   git checkout main
   git pull origin main
   # Dev 3A:
   git checkout -b feature/backend-announcements-files
   # Dev 3B:
   git checkout -b feature/backend-messages-ws
   ```
2. Actualicen entorno local en `backend/`:
   ```powershell
   cd backend
   npm install
   npx prisma migrate deploy
   npx prisma generate
   npm run seed
   ```
3. Dependencias nuevas a instalar (coordinen quién las instala primero o avisen en el chat):
   * **Dev 3A:** `npm install multer`
   * **Dev 3B:** `npm install socket.io`
   *(No instalen librerías duplicadas de validación, auth o fechas; ya tenemos `zod`, `jsonwebtoken`, `cookie-parser` y `bcrypt`).*

---

## 2. Reglas obligatorias (para no romper ni duplicar la arquitectura)

Todos los módulos nuevos deben seguir **exactamente** el patrón de `groups/`, `subjects/`, `schedules/` y `agenda/`:

```text
backend/src/modules/<nombre>/
├── <nombre>.schemas.js     # Validación con Zod
├── <nombre>.service.js     # Reglas de negocio + consultas Prisma (sin req/res)
├── <nombre>.controller.js  # Llama al service y responde JSON (try/catch -> next(err))
└── <nombre>.routes.js      # authenticate, authorize(...roles), validate(...)
```

### Helpers y middlewares que **deben reutilizar** (no crear versiones nuevas)
* **Prisma:** `const prisma = require('../../config/prisma');` *(nunca hacer `new PrismaClient()`).*
* **Variables de entorno:** `const env = require('../../config/env');` *(si agregan una variable como `UPLOAD_DIR`, actualizar `env.js` y `backend/.env.example`).*
* **Auth y roles:** `const { authenticate, authorize } = require('../../middlewares/auth');`
  * El usuario autenticado **siempre** sale de `req.user` (`E-01`). Nunca confíen en un `userId`, `senderId` o `authorId` enviado en el body.
* **Validación:** `const validate = require('../../middlewares/validate');`
  * Valida `body`, `params` y `query` (ya resuelve la particularidad de `req.query` de solo lectura en Express 5).
* **Errores:** `throw new AppError(statusCode, 'Mensaje claro en español.');` usando `require('../../utils/appError')`. No responder `res.status(500)` manuales ni formatos distintos a `{ error: "..." }`.
* **Bitácora:** `await logAction(tx, { userId, action, tableName, recordId, description });` usando `require('../../utils/audit')` dentro de `prisma.$transaction(...)`.
* **Fechas sin hora (`@db.Date`):** `parseDbDate` / `formatDbDate` / `getTodayString` desde `require('../../utils/dates')`.

### Idioma y contratos
* **Código, nombres de archivo, payloads y respuestas JSON:** 100 % en **inglés** (`camelCase`), coincidiendo con `schema.prisma`.
* **Mensajes de error para el usuario y descripciones de bitácora:** en **español**.
* **No modificar `prisma/schema.prisma`** sin avisar antes al equipo (todas las tablas necesarias para Dev 3 ya existen: `anuncios`, `anuncios_lectura`, `conversaciones`, `conversaciones_usuarios`, `mensajes`, `mensajes_lectura`, `notificaciones`).
* **Registro de rutas:** montar cada router nuevo únicamente en [src/routes/index.js](../../backend/src/routes/index.js) bajo `/api`.

---

## 3. División recomendada entre los 2 integrantes

### Dev 3A — Archivos (`files`), Anuncios (`announcements`) y Notificaciones (`notifications`)

1. **Servicio de archivos (`src/middlewares/upload.js` + `src/modules/files/`):**
   * Usar `multer` guardando en disco local (ej. `backend/uploads/`, agregando `uploads/` a `.gitignore`).
   * **Tipos permitidos:** `application/pdf`, `image/jpeg`, `image/png`, `image/webp`.
   * **Tamaño máximo:** **5 MB** (capturar `LIMIT_FILE_SIZE` en errorHandler → `413`).
   * Renombrar archivos con `crypto.randomUUID()` + extensión segura (nunca usar `originalname` directo en la ruta de disco).
   * **`GET /api/files/:filename`:** requiere `authenticate` (`401` si no tiene sesión) y valida que el archivo pertenezca a un anuncio o mensaje al que el usuario tenga acceso (`403` si no). *(Solo la portada de login bajo `/api/files/public/:filename` es pública).*

2. **Anuncios y Circulares (`src/modules/announcements/` → `/api/announcements`):**
   * Seguir sección 8 de [CONTRATOS_API_FRONTEND.md](./CONTRATOS_API_FRONTEND.md).
   * **`GET /api/announcements`:** solo `isPublished: true` y vigentes (`expiresAt === null || expiresAt > hoy`). Si `req.user.role === 'STUDENT'`, filtrar `audience === 'ALL'`. Incluir `isRead` para `req.user.id`.
   * **`GET /api/announcements/admin` (`ADMIN`):** paginado (`{ rows, total, page, limit }`) con filtro `search` y `status` (`ACTIVE | DRAFT | EXPIRED`), devolviendo `readCount` y `updatedAt`.
   * **`POST /api/announcements` y `PUT /api/announcements/:id` (`ADMIN`):** soportar adjunto opcional (`file`), `audience` (`ALL | TEACHERS`), `expiresAt` (`@db.Date`, posterior a hoy al publicar), `updatedAt` optimista (`409` en `PUT`).
   * **Notificación única:** al publicar por primera vez (`notifiedAt === null`), crear notificaciones `ANNOUNCEMENT` (solo a `TEACHER` si `audience === 'TEACHERS'`, o `TEACHER` + `STUDENT` si `ALL`) y sellar `notifiedAt`.
   * **`POST /api/announcements/:id/read`:** upsert en `AnnouncementRead` (`anuncios_lectura`).
   * **`PATCH /api/announcements/:id/publish`** y **`DELETE /api/announcements/:id`** (`ADMIN`): solo borra borradores; si ya está publicado exige `?force=true` y deja registro obligatorio en `bitacora`.

3. **Notificaciones (`src/modules/notifications/` → `/api/notifications`):**
   * Seguir sección 11 de [CONTRATOS_API_FRONTEND.md](./CONTRATOS_API_FRONTEND.md).
   * **`GET /api/notifications`:** paginado + `unreadOnly` + `unreadCount`, siempre filtrado por `userId: req.user.id`.
   * **`PATCH /api/notifications/:id/read`** y **`POST /api/notifications/read-all`:** solo sobre notificaciones del usuario autenticado.
   * **Helper exportado** para que lo usen Anuncios y Agenda:
     ```js
     createNotifications(tx, { userIds, type, referenceId, title, message })
     ```
     *(Opcional: emitir `notification:new` vía Socket.IO si ya está inicializado).*

---

### Dev 3B — WebSockets (`Socket.IO`) y Mensajería Interna (`messages`)

1. **WebSockets (`src/websockets/socket.js`):**
   * Conectar `socket.io` al `server` HTTP existente en [src/server.js](../../backend/src/server.js) (`initSocket(server)`).
   * Configurar CORS con `env.CORS_ORIGIN` y `credentials: true`.
   * **Autenticación del handshake:** leer la cookie `env.COOKIE_NAME` (con `cookie` o parseando `socket.handshake.headers.cookie`) y verificar el mismo JWT con `env.JWT_SECRET` + usuario activo en Prisma. Rechazar con error si no es válido.
   * Unir cada socket autenticado a su sala personal **`user:${user.id}`** y exportar un helper `emitToUser(userId, event, payload)` / `getIO()` para que los services puedan emitir sin acoplarse a `server.js`.
   * **Eventos oficiales (Servidor → Cliente):**
     * `message:new` → `{ conversationId, message }`
     * `message:updated` → `{ conversationId, message }`
     * `message:deleted` → `{ conversationId, messageId, deletedAt }`
     * `conversation:read` → `{ conversationId, readerId, readAt }`
     * `notification:new` → `{ notification, unreadCount }`

2. **Mensajería Interna (`src/modules/messages/` → `/api/messages`):**
   * Seguir sección 9 de [CONTRATOS_API_FRONTEND.md](./CONTRATOS_API_FRONTEND.md).
   * **`GET /api/messages/contacts` (`TEACHER`, `STUDENT`):**
     * `STUDENT`: solo docentes activos de sus grupos.
     * `TEACHER`: estudiantes activos de sus grupos (con filtro opcional `?groupId=`) + otros docentes de sus grupos.
     * Incluir siempre `groups` en cada contacto para mostrar **Nombre + Grado**.
   * **`GET /api/messages/conversations`** (`TEACHER`, `STUDENT`): ordenadas por `updatedAt` descendente, con `participant` (incluyendo `groups`), `lastMessage` y `unreadCount`.
   * **`POST /api/messages/conversations`:** revalidar que el contacto esté permitido; bloquear **`STUDENT ↔ STUDENT`** con `403`. Devolver conversación existente si ya hay una entre ambos (`findOrCreate`).
   * **`GET /api/messages/conversations/:id/messages`:** verificar que `req.user.id` sea participante (`403` si no). Paginado. Calcular `canEdit` (`senderId === req.user.id && !deletedAt && now - createdAt <= 10 min`). Si `deletedAt !== null`, devolver `content: null` y `attachment: null`.
   * **`POST /api/messages/conversations/:id/messages`:** texto (`content`) y/o archivo adjunto (`file`, máx. 5 MB). **Revalidar en cada envío (`D-03`)** que ambos usuarios sigan activos y mantengan relación docente-grupo. Crear `MessageRead` con `readAt: null` para el receptor, actualizar `conversation.updatedAt` y emitir `message:new`.
   * **`PATCH /api/messages/:id` y `DELETE /api/messages/:id`:** solo el remitente (`senderId === req.user.id`). **Ventana estricta de 10 minutos** (`MESSAGE_EDIT_WINDOW_MINUTES = 10`); pasado ese plazo responder **`403`** (*"El tiempo límite para editar o eliminar mensajes (10 min) ya venció."*). Usar borrado lógico (`deletedAt`), nunca `delete` físico. Emitir `message:updated` / `message:deleted`.
   * **`POST /api/messages/conversations/:id/read`:** marcar `readAt = new Date()` en `MessageRead` para los mensajes no leídos del usuario y emitir `conversation:read`.
   * **No crear registros en `notificaciones` por cada mensaje de chat** (decisión `D-04b`: los mensajes ya tienen su propio `unreadCount`).

---

## 4. Qué NO hacer (evitar errores comunes)
* No usar `req.body.userId` para identificar al usuario.
* No devolver `passwordHash` en ningún `select`/`include` de Prisma.
* No usar `fs` directo con el nombre original del archivo subido (`path traversal`).
* No servir la carpeta `uploads/` como estática abierta con `express.static`.
* No crear notificaciones duplicadas al editar un anuncio ya publicado (`notifiedAt`).
* No borrar mensajes físicamente ni registrar cada `GET` o mensaje en `bitacora`.

---

## 5. Checklist antes de abrir PR hacia `main`
- [ ] Rutas montadas en `backend/src/routes/index.js`.
- [ ] Todos los endpoints validados con Zod (`validate`) y protegidos con `authenticate` + `authorize`.
- [ ] Probado con un script o Postman/Thunder Client contra PostgreSQL (casos felices + `401`/`403`/`409`).
- [ ] `uploads/` agregado a `.gitignore` si crean la carpeta.
- [ ] `git pull origin main` antes de hacer push y Pull Request revisado antes del merge.
