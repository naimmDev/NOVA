# Horario base — Vista de Admin y SuperAdmin (Frontend)

Pantalla para configurar el **horario base** (`ScheduleBlock`): qué docente da clase a qué grupo, con qué asignatura, en cada bloque (Lunes–Viernes × 8 bloques, recreo después del bloque 4). Es la fuente de la que leen las vistas de Docente y Estudiante.

> Estado: funciona completo en el frontend con datos simulados (`mockDb.js`), igual que el resto de la agenda.

## 1. Qué hace

- **Por docente (ADMIN edita):** se elige un docente (o se llega desde **Docentes → Ver/Editar horario**, que lo deja preseleccionado) y se hace clic en cualquier bloque para asignar grupo y asignatura, o quitar la clase. Los cambios quedan como borrador hasta pulsar **Guardar horario** (`PUT /api/schedules/teacher/:teacherId` reemplaza la grilla completa).
- **Por grupo (solo lectura):** muestra qué asignatura y qué docente tiene un grupo en cada bloque, para revisar que no queden huecos ni choques.
- **SuperAdmin:** no tiene acceso a este módulo (los endpoints `/api/schedules/*` son solo para `ADMIN`; `TEACHER` solo consulta el suyo).
- Si hay cambios sin guardar y se cambia de docente o de vista, pide confirmación antes de descartarlos. Si el docente en edición cambia por otra causa (por ejemplo, lo desactivan), el borrador se limpia.
- Si falla la carga del horario se muestra el error con el botón **Reintentar**, en lugar de una grilla vacía.
- Las celdas siguen el diseño del prototipo aprobado: pastilla morada con el grupo, asignatura en negrita e ícono de editar; sin colores por materia.

## 2. Reglas de validación (en `scheduleService.js`)

Siguen `CONTRATOS_API_FRONTEND.md`, sección 6. Deben repetirse en el backend (RNF-02):

- `dayOfWeek` entre 1 y 5; `blockNumber` entre 1 y 8.
- Un docente no puede tener dos clases en el mismo día y bloque.
- Solo se pueden elegir grupos y asignaturas **asignados a ese docente** (`docentesGrupos` / `docentesAsignaturas`).
- Un grupo no puede estar con dos docentes a la vez (`409` en la API). En el modal, los grupos ocupados salen deshabilitados con el nombre del otro docente.
- Solo `ADMIN` puede ver y guardar (`canManageSchedule` en `permissions.js`).

## 3. Archivos (`frontend/src/…`)

| Archivo | Estado | Función |
|---|---|---|
| `services/scheduleService.js` | nuevo | `listScheduleTeachers`, `listScheduleGroups`, `getTeacherSchedule`, `getGroupSchedule`, `saveTeacherSchedule` (todo `async`). Respuestas anidadas (`group`, `subject`, `teacher`, `groupBusy`) como en la sección 6 de los contratos. |
| `services/permissions.js` | modificado | `canManageSchedule`. |
| `components/ScheduleBaseGrid.jsx` | nuevo | Cuadrícula sin fechas (mismo estilo que `ScheduleGrid`); con `onSelect` las celdas son clicables. Celda: `badge` (pastilla) + `body` (texto). |
| `modules/horarios/ScheduleAdminPage.jsx` | nuevo | Página: pestañas por docente/grupo, borrador, guardar/descartar, estado `saving`. |
| `modules/horarios/ScheduleBlockModal.jsx` | nuevo | Modal para asignar o quitar una clase. |
| `modules/home/AdminPortal.jsx` | modificado | Sección **Horario base** en el menú. |
| `components/CrudPage.jsx`, `modules/usuarios/UsersPage.jsx` | modificados | Prop `renderActions` y botón **Ver/Editar horario** en cada docente activo. |
| `utils/scheduleNavigation.js` | nuevo | Guarda el docente a preseleccionar al saltar a `#schedules` (el hash solo lleva el id de sección). |
| `style.css` | modificado | Pocas reglas nuevas al final (`.sched-foot`, `.sched-pick`, `.sched-hint`, `.sched-badge`, celda asignada y celda vacía editable). |

## 4. Para el equipo de backend

- Endpoints usados: `GET /api/schedules/teacher/:teacherId`, `GET /api/schedules/group/:groupId` y `PUT /api/schedules/teacher/:teacherId` (contratos, sección 6).
- `getTeacherSchedule` devuelve además `groups` y `subjects` (los asignados al docente) para el modal; en la API real salen de `GET /api/users?role=TEACHER`. Las listas de docentes y grupos del selector también se arman con endpoints existentes.
- En el mock, el `id` de cada bloque se calcula a partir de docente, día y bloque; la API real devuelve el `id` propio.
- Los grupos del mock no tienen `grade` ni `section` (llegan con el cambio de `GroupsPage`).

## 5. Pendientes por confirmar en equipo

- ¿Qué pasa con las celdas de agenda ya publicadas si se quita o cambia un bloque del horario base? Hoy el mock no las toca.
- Los bloques institucionales sin materia (ej. *Acto cívico*) no existen en `ScheduleBlock`; si se necesitan, hay que ampliar el esquema.

## 6. Cómo probarlo

```
cd frontend
npm install
npm run dev
```

1. En el login, entra como **Administrador** (`admin@nova.edu`) → **Horario base**.
2. Elige un docente, haz clic en un bloque libre, asigna grupo y asignatura y pulsa **Guardar horario**.
3. Prueba un choque: asigna a Andrés Villarreal el grupo 10°A el lunes en el bloque 4 (ya lo ocupa Ricardo Batista) y verás el grupo deshabilitado en el modal.
4. Entra como **Docente** (Andrés) → *Mis agendas*: el nuevo bloque aparece en su cuadrícula.
   También puedes llegar al horario desde **Docentes → Ver/Editar horario** en cualquier fila.
5. Entra como **SuperAdmin** y comprueba que **no** aparece *Horario base* en el menú.
