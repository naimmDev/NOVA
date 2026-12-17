# Ajustes pendientes — Horario Base de Administrador (Frontend)

Guía para completar y alinear la rama **`feature/horarios-admin`** con el **Plan de Mejoras y Requerimientos de Diseño**, el prototipo aprobado (`demo_agenda_tres_vistas.html`), los contratos de API ([CONTRATOS_API_FRONTEND.md](./CONTRATOS_API_FRONTEND.md)) y la implementación ya integrada en `main` (`ScheduleGrid`, `TeacherAgendaPage`, `StudentAgendaPage`).

---

## 1. Lo que ya está bien y se conserva

La base funcional de tu rama es sólida y **no choca** con el módulo de docente y estudiante en `main`:

* **Integración con `mockDb.js`:** `scheduleService.js` lee y guarda directamente en `db.scheduleBlocks` con el mismo esquema que ya consumen `agendaService.js`, `groupService.js` y `subjectService.js`. Al guardar (`commit()`), `useDbVersion()` refresca automáticamente las vistas de Docente y Estudiante.
* **Validaciones y detección de choques (`ScheduleBlockModal.jsx`):** Deshabilita grupos ocupados por otros docentes en ese bloque (`busyGroups`), muestra quién los ocupa y avisa si el docente aún no tiene grupos o asignaturas asignados.
* **Flujo de borrador (`draft`) y bitácora:** Conserva los cambios sin guardar si ocurre un error al persistir y registra la edición en la bitácora (`horarios_bloques`).
* **Estilos CSS (`style.css`):** Las reglas nuevas al final del archivo reutilizan `.sched-grid` sin alterar el diseño ni el responsive de `ScheduleGrid.jsx`.

---

## 2. Cambios obligatorios antes de hacer merge a `main`

### A. Quitar la vista de `SuperAdmin` (`SuperAdminPortal.jsx`)
> [!IMPORTANT]
> El rol **SuperAdmin** no debe tener acceso al módulo de **Horario base**, ni siquiera en modo solo lectura.

* **Motivo:**
  1. En la tabla de la Sección 1 del **Plan de Mejoras** solo participan **Administrador**, **Docente** y **Estudiante** (en la Sección 3, el SuperAdmin únicamente tiene *Bitácora agrupada* y *Carga masiva vía Excel*).
  2. El prototipo aprobado (`demo_agenda_tres_vistas.html`) contempla exclusivamente esas 3 vistas.
  3. En [CONTRATOS_API_FRONTEND.md](./CONTRATOS_API_FRONTEND.md#L247-L283) (sección 6), los endpoints `/api/schedules/*` **no autorizan** a `SUPERADMIN` (devolverían `403 Forbidden` al conectar el backend).
* **Qué hacer:**
  * Revertir los cambios en `frontend/src/modules/home/SuperAdminPortal.jsx` (eliminar la importación de `ScheduleAdminPage` y la entrada `'schedules'` en `SECTIONS` y `PAGES`).
  * Mantener `Horario base` únicamente en `frontend/src/modules/home/AdminPortal.jsx`.

---

### B. Alinear el diseño visual de `ScheduleBaseGrid.jsx` al HTML aprobado
En `demo_agenda_tres_vistas.html`, la vista de **Administrador** no usa la leyenda de colores de actividades (ni los puntos de colores) porque en el horario base todavía no existen tareas; usar esos colores por asignatura confunde al usuario con las categorías de *Materiales / Ejercicio / Práctica*.

* **Qué ajustar en `ScheduleBaseGrid.jsx` y `style.css`:**
  1. **Quitar los colores por materia (`TONES` / `t-MATERIALS`, `t-EXERCISE`, `t-PRACTICE`, `t-OTHER`) y quitar `.sched-dot`** en el horario base.
  2. **Estilo de tarjeta asignada (modo edición por docente):**
     * Fondo suave morado (`var(--p50)`) y borde `var(--s400)` (sin borde izquierdo grueso ni color semáforo).
     * Encabezado de la celda: **pastilla/badge morado** (`background: var(--p700); color: #fff`) con el nombre del grupo (ej. `10°A`) y un ícono sutil de editar (`Icon name="edit"`) a la derecha.
     * Cuerpo de la celda: nombre de la asignatura en negrita (`color: var(--ink)`).
  3. **Celdas vacías:** mantener la caja punteada con `Hora libre` / `+ Asignar clase` (o `+ Asignar`).
  4. **En `ScheduleAdminPage.jsx`:** mostrar junto al selector de docente una pastilla guía breve como en el prototipo (*"Haz clic en cualquier celda para asignar Grupo + Materia o dejarla libre."*).

---

### C. Acceso directo `"Ver/Editar horario"` desde Docentes (`UsersPage.jsx`)
* **Requerimiento del Plan de Mejoras (Sección 1):** El Administrador *"crea y edita el horario desde el perfil del docente ('Ver/Editar horario'), asignando en cada celda el grupo y la materia"*.
* **Qué hacer:**
  * Conservar la sección lateral `Horario base` en `AdminPortal.jsx` (igual que en el prototipo HTML).
  * En `TeachersPage` (`frontend/src/modules/usuarios/UsersPage.jsx`), agregar una columna o acción en cada fila del docente (ej. botón **"Ver/Editar horario"**) que redirija a `#schedules` preseleccionando a ese docente.
  * *Nota técnica:* [useHashSection.js](../../frontend/src/hooks/useHashSection.js) compara el `hash` exacto (`window.location.hash.slice(1)`), por lo que pasar `?teacherId=...` en el hash sin ajustar ese hook haría caer la vista en `'home'`. Opciones simples: ajustar `useHashSection.js` para ignorar el query string (`split('?')[0]`) o guardar el `teacherId` pendiente en un pequeño estado/helper antes de cambiar `window.location.hash = 'schedules'`.

---

### D. Correcciones menores de estado y errores en `ScheduleAdminPage.jsx`
1. **Limpiar `draft` al cambiar de docente activo:** Si `activeTeacherId` cambia automáticamente (por ejemplo, si desactivan al docente que se estaba editando), ejecutar `setDraft(null)` y `setEditingSlot(null)` para no arrastrar cambios de un docente a otro.
2. **Mostrar estado de error al cargar horarios:** Hoy, si `teacherData.error && !teacherData.data` o `groupData.error && !groupData.data`, la pantalla renderiza la grilla vacía en lugar de informar el error. Agregar un estado de error con botón **Reintentar** (igual que en [TeacherAgendaPage.jsx](../../frontend/src/modules/agenda/TeacherAgendaPage.jsx#L178-L184)), y mostrar toast si `groupData.error && groupData.data`.

---

## 3. Alineación con Backend ([CONTRATOS_API_FRONTEND.md](./CONTRATOS_API_FRONTEND.md))

La sección 6 de [CONTRATOS_API_FRONTEND.md](./CONTRATOS_API_FRONTEND.md#L247-L311) ya incluye `groupBusy` y `GET /api/schedules/group/:groupId`. Alinea `scheduleService.js` y `ScheduleAdminPage.jsx` a esa estructura exacta para que la conexión con el backend sea directa:

1. **Formato anidado en `GET /api/schedules/teacher/:teacherId`:**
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
   * Consumir `block.group.id` / `block.group.name` y `block.subject.id` / `block.subject.name` (igual que `agendaService.js` en `getTeacherWeek`), en lugar de `groupId`, `groupName`, `subjectId`, `subjectName` planos.
   * En `groupBusy`, usar `item.teacher` (`firstName`, `lastName`) en lugar de `item.teacherName` plano.
   * En `teacher`, exponer `firstName` y `lastName` (en el mock actual se puede mantener el helper de nombre completo en `scheduleService.js` para mostrarlo en pantalla sin romper `mockDb.js`).
2. **Formato anidado en `GET /api/schedules/group/:groupId` (pestaña `"Por grupo"`):**
   * Usar `{ group: { id, name }, blocks: [{ id, dayOfWeek, blockNumber, teacher: { id, firstName, lastName }, subject: { id, name } }] }` tal como quedó definido en `CONTRATOS_API_FRONTEND.md`.
3. **Grupos y asignaturas asignados al docente (`groups` y `subjects` del modal):**
   * El endpoint `GET /api/users?role=TEACHER` (sección 4 de `CONTRATOS_API_FRONTEND.md`) **ya devuelve** `groups` y `subjects` de cada docente.
   * Al conectar con backend, `listScheduleTeachers` puede obtener los docentes junto con sus grupos y asignaturas desde ahí (en el mock se mantienen desde `docentesGrupos` y `docentesAsignaturas`).

---

## 4. Qué NO va en esta rama (para futuros PRs)

El **Plan de Mejoras** incluye otros cambios del rol **Administrador** que corresponden a módulos distintos y deben trabajarse en ramas separadas (ver [ESTANDARES.md](../notes/ESTANDARES.md)):
* Selectores de **Grado y Sección** en `GroupsPage.jsx`.
* Eliminar el campo **Descripción** en `SubjectsPage.jsx`.
* Segmentación, adjuntos e indicador de lectura en `AnnouncementsAdminPage.jsx`.
* Fondo editable del Login y sección de **Preguntas Frecuentes (FAQ)**.
* Carga masiva de estudiantes vía Excel.

---

## 5. Checklist antes de aprobar el PR

- [ ] Quitado `ScheduleAdminPage` de `SuperAdminPortal.jsx`.
- [ ] Celdas de `ScheduleBaseGrid.jsx` alineadas al diseño morado del HTML aprobado (badge de grupo + materia + ícono editar, sin colores de tareas ni `.sched-dot`).
- [ ] Botón/acceso **"Ver/Editar horario"** agregado en `TeachersPage` (`UsersPage.jsx`).
- [ ] `draft` se limpia si cambia `activeTeacherId` y errores de carga muestran botón **Reintentar**.
- [ ] `blocks`, `teacher`, `groupBusy` y `getGroupSchedule` en `scheduleService.js` alineados a la sección 6 de `CONTRATOS_API_FRONTEND.md`.
- [ ] Compilado sin errores (`cd frontend` → `npm run build`) y probado manualmente con los roles **Administrador**, **Docente** y **Estudiante**.
