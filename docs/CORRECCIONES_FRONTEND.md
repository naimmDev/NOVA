# Correcciones pendientes — Frontend

Lista resumida **únicamente con lo que aún falta por hacer** (los ítems resueltos y los obsoletos por el reemplazo de `AgendaFormModal` ya fueron retirados).

> [!NOTE]
> **Sobre las tareas previas a producción:** Las limpiezas y verificaciones finales para producción (como eliminar `mockDb.js` y accesos de demostración en `B-08`) se realizan **al final**, una vez completadas todas las actualizaciones pendientes aquí listadas y las nuevas que vayan apareciendo durante las pruebas e integración.

---

## A. Pendientes rápidos (Frontend / Docs)

- [ ] **A-14 (parcial)** En [UsersPage.jsx](../frontend/src/modules/usuarios/UsersPage.jsx) (`ESTUDIANTE`), cambiar *"Matricula a los estudiantes"* por *"Registra a los estudiantes"*.
- [ ] **A-18** Crear `frontend/.env.example` documentando `VITE_PROXY_TARGET` (por defecto `http://localhost:3000`) y mencionarlo en [instalacion.md](./notes/instalacion.md).
- [ ] **A-19** Actualizar [ESTANDARES.md](./notes/ESTANDARES.md) con la regla vigente: Prisma usa `@map` / `@@map` (BD en español; código, Prisma Client y contratos JSON 100 % en inglés).

---

## B. Conexión con el backend real

Ver contratos oficiales en [CONTRATOS_API_FRONTEND.md](./features/CONTRATOS_API_FRONTEND.md).

- [ ] **B-01** Pasar a `async` y `useAsyncData` los servicios y pantallas fuera de Agenda (`authService`, `announcementService`, `groupService`, `subjectService`, `messageService`, `notificationService`, `userAdminService`, `userService`).
- [ ] **B-03** **Contrato de `CrudPage`:** cambiar de filtrado/paginación en cliente a paginación en servidor `load({ page, query, tab })` → `{ rows, total }`.
- [ ] **B-04** **Dashboards:** conectar `TeacherDashboard` y `StudentDashboard` a los endpoints resumen (`/api/dashboard/*`) en lugar de múltiples llamadas por pantalla.
- [ ] **B-05** **`AuthContext`:** agregar estado `loading` para restaurar la sesión (`/api/auth/me`), pasar `signIn` a `async` y reemplazar `sessionStorage` por la cookie `httpOnly` real (`credentials: 'include'`).
- [ ] **B-06** **Nombre de la escuela:** dejar de leerlo desde el mock en `AppShell` y `LoginPage`; obtenerlo de `GET /api/config/public` o `VITE_SCHOOL_NAME`.
- [ ] **B-07** **Mensajería en tiempo real:** agregar `ws: true` en el proxy `/api` de [vite.config.js](../frontend/vite.config.js) para Socket.IO y marcar como leídos los mensajes que lleguen con la conversación abierta.
- [ ] **B-08** *(Solo al final, antes de producción)* Eliminar `mockDb.js`, el login simulado (`loginAsDemo`) y los usuarios de ejemplo. **No desplegar nunca un build con el mock activo.**

---

## C. Mejoras menores (cuando haya tiempo)

- [ ] **C-01** Paginación en las listas de agendas, mensajes y notificaciones.
- [ ] **C-06 (parcial)** En [Modal.jsx](../frontend/src/components/Modal.jsx), confirmar antes de cerrar por clic exterior si el formulario tiene cambios sin guardar *(el bloqueo de scroll ya está hecho)*.
- [ ] **C-11 (parcial)** Unificar o parametrizar el dominio `@nova.edu` repetido en mensajes de error.
- [ ] **C-13** Quitar la importación de `userService` en [AppShell.jsx](../frontend/src/components/AppShell.jsx) (recibir `schoolName` siempre por props).
- [ ] **C-14** Evaluar autoalojar Google Fonts si el colegio restringe el acceso a internet.

---

## E. Pendientes de backend (referencia cruzada)

*(E-01, E-02, E-03, E-06, E-07, E-09 y E-11 ya quedaron cubiertos en Fases 1–3; ver [ARQUITECTURA_BACKEND.md](./features/ARQUITECTURA_BACKEND.md) y [GUIA_BACKEND_DEV3.md](./features/GUIA_BACKEND_DEV3.md)).*

> [!IMPORTANT]
> **Asignación de la Fase 4 (en espera):** Todo lo correspondiente a **Fase 4** (`E-08` / `GET /api/audit-logs`, `POST /api/users/import-students`, `config`/`faqs`, `dashboard/*` y script de recuperación de SuperAdmin) **lo implementará Dev 2** cuando los demás terminen sus bloques. **No lo implementen** otros integrantes: enfóquense en lo que les corresponde (Dev 3A, Dev 3B y Frontend) y **avisen cuando terminen**.

- [ ] **E-04** Regla de contactos permitidos y revalidación en cada envío (`Dev 3B` — `messages`).
- [ ] **E-05** Fecha de retiro (`expiresAt`) posterior a hoy al publicar anuncios y solo borrar borradores (`Dev 3A` — `announcements`).
- [ ] **E-08** Endpoint `GET /api/audit-logs` paginado y sin truncar (**Dev 2 — Fase 4, en espera**).
- [ ] **E-10** Notificaciones de anuncios creadas en el servidor (`Dev 3A`).
