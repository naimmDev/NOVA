# Agenda semanal — Vista de docente y vista de estudiante

Documentación del horario semanal interactivo (lunes a viernes, 8 bloques por día, con recreo después del bloque 4). Cubre lo que se agregó al frontend en la rama de las vistas de agenda y lo que el backend necesita para conectarlo.

> Estado: funciona completo en el frontend con datos simulados (`mockDb.js`).
>
> [!WARNING]
> **Documento anterior a la actualización del esquema y contratos.** La propuesta de tablas de la sección 6 quedó obsoleta. La estructura oficial vigente está en [ACTUALIZACION_SCHEMA_BD.md](../features/ACTUALIZACION_SCHEMA_BD.md), [CONTRATOS_API_FRONTEND.md](../features/CONTRATOS_API_FRONTEND.md) y los ajustes pendientes de esta vista en [AJUSTES_AGENDA_FRONTEND.md](../features/AJUSTES_AGENDA_FRONTEND.md).

## 1. Qué hace

**Docente (`Mis agendas`)**
- Ve su semana como una cuadrícula de bloques. Cada bloque ya trae su grupo y asignatura (ej. `10°A · Matemáticas`) porque **el horario base lo asigna la administración**, no el docente.
- Hace clic en un bloque y escribe la tarea o el material, y elige la categoría de color (Materiales, Ejercicio / Evaluación, Práctica / Taller, Sin asignación / Tema nuevo).
- Los bloques en los que no da clase salen como **Hora libre** y no se pueden editar.
- Escribe una **nota general por grupo** para la semana.
- **Guardar borrador** guarda sin que los estudiantes lo vean. **Publicar semana** guarda y lo publica; los estudiantes reciben una notificación.
- Una insignia indica el estado de la semana: *Publicada*, *Borrador guardado*, *Sin publicar* o *Cambios sin guardar*.
- **Tope de edición:** las semanas pasadas son de solo lectura. La semana actual y las futuras se pueden editar.
- Navega entre semanas con las flechas y el botón *Hoy*. Si hay cambios sin guardar, avisa antes de cambiar de semana.
- Muestra el nombre del docente que inició sesión.

**Estudiante (`Mi horario`)**
- Ve la misma cuadrícula en solo lectura con lo que sus docentes publicaron para su grupo.
- Las notas de los docentes aparecen debajo del horario.
- Puede **descargar el horario como imagen PNG** y **imprimirlo** (impresión limpia en horizontal).
- Las agendas antiguas, creadas antes de la cuadrícula y sin bloques, siguen apareciendo como tarjetas en *Otras actividades de la semana*.

**Ambas vistas**
- Responsive: en pantallas anchas es una cuadrícula; en teléfono (contenedor menor a 600 px) pasa a una lista por día, con el recreo entre el bloque 4 y el 5.
- Modo oscuro con el botón de luna/sol del encabezado. Se recuerda en el navegador (`nova_theme`) y no afecta la pantalla de login.

## 2. Archivos

| Archivo (`frontend/src/…`) | Estado | Función |
|---|---|---|
| `components/ScheduleGrid.jsx` | nuevo | Cuadrícula semanal compartida por docente y estudiante: leyenda, días, bloques, recreo. Con `onSelect` las celdas son clicables (docente). |
| `modules/agenda/TeacherAgendaPage.jsx` | reescrito | Pantalla del docente: semana, estado, botones, notas por grupo. |
| `modules/agenda/AssignmentModal.jsx` | nuevo | Modal "Editar asignación" (descripción, categoría, limpiar celda). |
| `modules/agenda/StudentAgendaPage.jsx` | modificado | Vista del estudiante con cuadrícula, notas, descargar PNG e imprimir. |
| `services/agendaService.js` | modificado | Lógica: `getTeacherWeek`, `saveTeacherWeek`, `getStudentWeek`, `getWeekCells`; `saveAgenda` ahora guarda bloques. |
| `services/mockDb.js` | modificado | Datos de ejemplo: `agendasBloques` y `horarioDocente`. |
| `utils/formatters.js` | modificado | `WEEKDAYS`, `BLOCK_COUNT`, `RECESS_AFTER_BLOCK`, `ACTIVITY_TYPES`, `addDays`, `getWeekStart`. |
| `utils/scheduleImage.js` | nuevo | Genera el PNG del horario (usa los colores del tema activo). |
| `hooks/useTheme.js` | nuevo | Tema claro/oscuro. |
| `components/AppShell.jsx`, `components/Icon.jsx` | modificados | Botón de tema; íconos `next`, `download`, `printer`, `sun`, `moon`. |
| `style.css` | modificado | Estilos del horario, modo oscuro, impresión y editor del docente. |
| `modules/agenda/AgendaFormModal.jsx` | **eliminado** | El formulario por período se reemplazó por la cuadrícula. |

`AgendaCard.jsx` no cambió: el estudiante lo sigue usando para agendas sin bloques.

## 3. Cómo se guardan los datos

Se reutiliza el modelo de agendas existente, sin duplicar lógica:

- Cada **(asignatura, grupo, semana)** se guarda como **una agenda semanal**: `periodo = SEMANAL`, `fechaInicio` = lunes, `fechaFin` = viernes, un solo grupo en `agendasGrupos`.
- Las celdas llenas son filas de `agendasBloques`: `{ agendaId, dia (1–5), bloque (1–8), tipo, detalle }`.
- `publicada` de esas agendas controla lo que ve el estudiante. Una semana está *Publicada* si todas sus agendas lo están.
- La **nota general del grupo** se guarda en `observaciones` de la primera agenda de ese grupo en la semana. Por eso solo se puede escribir una nota si el grupo tiene al menos un bloque asignado.
- `horarioDocente` guarda el horario base: `{ docenteId, dia, bloque, grupoId, asignaturaId }`. Lo carga la administración; el docente solo lo lee.
- Una celda vacía (sin descripción) no se guarda. Si todas las celdas de una asignatura y grupo quedan vacías, esa agenda se elimina.

`saveTeacherWeek` llama a `saveAgenda` por cada par asignatura-grupo, así que las validaciones de permisos, las notificaciones y la bitácora funcionan igual que antes.

## 4. Servicios (`agendaService.js`)

| Función | Qué hace |
|---|---|
| `getTeacherWeek(teacherId, weekStart)` | Devuelve `{ cells, status, editable, groups, notes }` para la cuadrícula del docente. |
| `saveTeacherWeek(teacher, weekStart, cells, notes, publicada)` | Guarda o publica la semana completa. Rechaza semanas pasadas. |
| `getStudentWeek(student, weekStart)` | Devuelve `{ hasAgendas, cells, notes, unscheduled }` (solo agendas publicadas para el estudiante). |
| `getWeekCells(agendas, weekStart)` | Convierte los bloques de las agendas en celdas de la semana. |
| `saveAgenda` / `deleteAgenda` | Ya existían. `saveAgenda` ahora valida y guarda `bloques`. |

## 5. Cómo probarlo

```
cd frontend
npm install
npm run dev
```

En el login (los accesos de demostración solo salen en desarrollo):

1. Pulsa el acceso **Docente** (Andrés Villarreal, `andres.villarreal@nova.edu`, Matemáticas en 10°A y 10°B).
2. Ve a *Mis agendas*, haz clic en un bloque, escribe una tarea, elige un color y pulsa *Guardar*. Luego *Publicar semana*.
3. Cierra sesión y pulsa el acceso **Estudiante** (Valentina Pérez, `valentina.perez@nova.edu`, grupo 10°A). En *Mi horario* aparece lo publicado.
4. Prueba en la vista de estudiante *Descargar PNG* e *Imprimir*.
5. Revisa el modo oscuro y los tamaños 320, 390 y 768 px (F12, modo dispositivo).

Los datos del mock viven en el `localStorage` del navegador. Para volver a los datos de ejemplo usa el enlace de restablecer del login (o borra los datos del sitio).

## 6. Para el equipo de backend *(desactualizado — ver `docs/features/`)*

> [!NOTE]
> Esta sección se conserva solo como referencia histórica del prototipo en `mockDb.js`. Para implementar el backend y conectar la API, usar exclusivamente [ACTUALIZACION_SCHEMA_BD.md](../features/ACTUALIZACION_SCHEMA_BD.md) y [CONTRATOS_API_FRONTEND.md](../features/CONTRATOS_API_FRONTEND.md).

El `schema.prisma` actual no tiene dónde guardar los bloques ni el horario base. Hacen falta **2 tablas y 1 enum nuevos**. Esta es una propuesta con la nomenclatura del schema; quien aplique cambios al schema la ajusta (ver `ESTANDARES.md`, sección 5):

```prisma
enum TipoActividad {
  MATERIALES
  EJERCICIO
  PRACTICA
  SIN_ASIGNACION
}

// Celdas de cada agenda: día (1 = lunes ... 5 = viernes) y bloque (1 a 8).
model AgendaBloque {
  agendaId Int
  dia      Int
  bloque   Int
  tipo     TipoActividad
  detalle  String

  agenda Agenda @relation(fields: [agendaId], references: [id], onDelete: Cascade)

  @@id([agendaId, dia, bloque])
  @@map("agendas_bloques")
}

// Horario base que asigna la administración. Un docente no puede estar en dos grupos a la vez.
model HorarioDocente {
  docenteId    Int
  dia          Int
  bloque       Int
  grupoId      Int
  asignaturaId Int

  docente    Usuario    @relation(fields: [docenteId], references: [id], onDelete: Cascade)
  grupo      Grupo      @relation(fields: [grupoId], references: [id], onDelete: Cascade)
  asignatura Asignatura @relation(fields: [asignaturaId], references: [id], onDelete: Cascade)

  @@id([docenteId, dia, bloque])
  @@map("horarios_docentes")
}
```

También hay que agregar la relación inversa `bloques AgendaBloque[]` en `Agenda`, y `horarios HorarioDocente[]` en `Usuario`, `Grupo` y `Asignatura`.

Reglas que hoy están solo en el mock y deben vivir en el servidor (RNF-02):

- Al guardar una semana, cada celda debe coincidir con una fila de `horarios_docentes` del docente autenticado. El cliente no puede inventar bloques, grupos ni asignaturas.
- Rechazar la edición de semanas pasadas (tope de edición) y validar `dia` entre 1 y 5, `bloque` entre 1 y 8, `tipo` válido y `detalle` no vacío.
- Guardar la semana completa en una transacción (hoy se hace una agenda por vez).
- La publicación crea las notificaciones para los estudiantes del grupo, una sola vez por agenda.
- El estudiante solo recibe agendas **publicadas** de sus grupos.
- Falta un módulo o pantalla de administración para cargar `horarios_docentes`. Mientras no exista, el docente verá "Aún no tienes horario asignado".

## 7. Limitaciones y pendientes conocidos

- **No hay botón para retirar una semana publicada** (RF-09 pide "modificar o retirar"). Hoy se puede lograr limpiando todas las celdas y pulsando *Actualizar publicación*, pero eso elimina las agendas en lugar de retirarlas. Lo recomendable es agregar un botón *Retirar semana* que guarde con `publicada = false`.
- **Notificaciones:** se crea una por agenda publicada (una por asignatura y grupo). Un estudiante puede recibir varias en la misma semana si tiene varios docentes. Ver D-04 en `CORRECCIONES_FRONTEND.md`.
- Las agendas creadas con el formulario anterior (rango de fechas, `QUINCENAL` o fechas que no son una semana exacta) **siguen viéndose para el estudiante**, pero **no aparecen en la cuadrícula del docente**. El período `QUINCENAL` ya no se usa en esta pantalla.
- El recreo (después del bloque 4) y los 8 bloques están fijos en `formatters.js`. Si el colegio cambia el horario hay que ajustar `BLOCK_COUNT` y `RECESS_AFTER_BLOCK`.
- Los servicios del mock son síncronos; al conectar el backend pasan a `async` (ver B-01). Las pantallas ya usan `useAsyncData` y manejan carga y error.

## 8. Efecto sobre `CORRECCIONES_FRONTEND.md`

Algunos puntos de ese documento cambian con esta función. Conviene revisarlos al integrar:

| Punto | Efecto |
|---|---|
| A-01, B-02, C-09 | Hablan de `AgendaFormModal`, que ya no existe. Quedan sin objeto. |
| A-07 | El modal de eliminar de `TeacherAgendaPage` ya no existe. Queda sin objeto. |
| C-02 | `AgendaCard` mostrando grupos: ya no aplica a la vista del docente. |
| C-08 | Las pestañas y casillas de `TeacherAgendaPage`/`AgendaFormModal` ya no existen; el modal nuevo usa `role="radiogroup"` para las categorías. |
| D-05 | Eliminar o retirar agendas: hoy el docente no puede hacerlo de forma directa (ver sección 7). |
| E-03 | Sigue vigente: `saveTeacherWeek` reutiliza las validaciones de `saveAgenda`. |
