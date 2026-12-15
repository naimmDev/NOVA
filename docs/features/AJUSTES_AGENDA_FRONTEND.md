# Ajustes pendientes — Agenda Semanal (Frontend)

Guía para completar y alinear el módulo de **Agenda Semanal** (`ScheduleGrid`, `AssignmentModal`, `TeacherAgendaPage`, `StudentAgendaPage` y `agendaService.js`) con el esquema real de base de datos, los contratos de la API y el flujo de trabajo del repositorio.

---

## 1. Recordatorio importante sobre el uso de ramas en Git

> [!IMPORTANT]
> **Nunca subir cambios directo a `main`** ni usar la opción **"Add files via upload" / editar directo en GitHub Web** sobre `main` (ver [ESTANDARES.md](../notes/ESTANDARES.md), sección 3).

Subir archivos directo a `main` provoca que los cambios no pasen por revisión y queden desfasados respecto a las ramas activas del equipo (como ocurrió con el nuevo `schema.prisma` y los contratos de la API).

### Flujo correcto para trabajar tus cambios
1. Asegúrate de estar en `main` y descargar lo último:
   ```powershell
   git checkout main
   git pull origin main
   ```
2. Crea una rama específica para tu tarea (antes de editar cualquier archivo):
   ```powershell
   git checkout -b feature/ajustes-agenda-frontend
   ```
3. Trabaja localmente, haz commits descriptivos en español e imperativo:
   ```powershell
   git add .
   git commit -m "Alinear agenda semanal con contratos de API en inglés"
   ```
4. Antes de subir, vuelve a traer cambios recientes de `main` para evitar conflictos:
   ```powershell
   git pull origin main
   ```
5. Sube tu rama y abre un **Pull Request (PR)** hacia `main`:
   ```powershell
   git push -u origin feature/ajustes-agenda-frontend
   ```
6. En GitHub, abre el PR hacia `main` y avisa al equipo para revisarlo antes de aprobar el merge.

*(Para actualizar tu PostgreSQL/Prisma local con el esquema nuevo, sigue también los pasos de [ACTUALIZACION_SCHEMA_BD.md](./ACTUALIZACION_SCHEMA_BD.md)).*

---

## 2. Lo que ya está bien y se conserva

El avance visual y de experiencia de usuario quedó muy sólido y **no hay que rehacerlo**:
* La cuadrícula compartida (`ScheduleGrid.jsx`), responsive (< 600 px), con recreo después del bloque 4 y leyenda de colores.
* El modal `AssignmentModal.jsx`.
* La vista del estudiante (`StudentAgendaPage.jsx`) con **Descargar PNG** (`scheduleImage.js`) e **Imprimir**.
* El **modo oscuro** (`useTheme.js`).
* La integración inicial con `useAsyncData`.

---

## 3. Qué debes modificar / completar antes de conectar el backend

La propuesta de tablas en la sección 6 de [agenda-semanal.md](../notes/agenda-semanal.md) no coincide con el esquema oficial ya migrado en [schema.prisma](../../backend/prisma/schema.prisma). Usa como referencia [CONTRATOS_API_FRONTEND.md](./CONTRATOS_API_FRONTEND.md) y aplica estos ajustes:

### A. Estandarizar nombres de campos y enums a inglés (`CONTRATOS_API_FRONTEND.md`)
Ahora que Prisma mapea código en inglés (`@map`) hacia PostgreSQL en español, toda la comunicación con el backend va **100 % en inglés**:
* `dia` → `dayOfWeek` (en horario base) / `date` `"YYYY-MM-DD"` (en celdas de agenda).
* `bloque` → `blockNumber` (`1..8`).
* `tipo` → `activityType`:
  * `'MATERIALES'` → `'MATERIALS'`
  * `'EJERCICIO'` → `'EXERCISE'`
  * `'PRACTICA'` → `'PRACTICE'`
  * `'SIN_ASIGNACION'` → `'OTHER'`
* `detalle` → `description`.
* `grupoId` → `groupId`, `asignaturaId` → `subjectId`, `docenteId` → `teacherId`.
* `publicada` → `isPublished`, `observaciones` → notas por grupo (`notes: [{ groupId, note }]`).

### B. Cambiar el modelo de agrupación: 1 agenda por docente y semana (no 1 por materia/grupo)
* **Situación actual en `agendaService.js`:** `saveTeacherWeek` crea una agenda distinta por cada par `(asignatura, grupo)` y guarda la nota del grupo dentro de `observaciones` de la primera agenda (borrando la agenda si las celdas quedan vacías).
* **Cómo debe quedar:**
  * En BD existe **una sola `Agenda` por docente y semana/quincena** (`GET /api/agendas/week` y `PUT /api/agendas/week`), y el dashboard del docente muestra **1 registro por semana** (`GET /api/agendas/overview`), como pide el Plan de Mejoras.
  * Las **notas generales por grupo** (`AgendaGroupNote`) son independientes de las celdas: un docente **sí puede** guardar una nota para un grupo aunque esa semana no haya llenado tareas en celdas de ese grupo (`canEditNote` no debe bloquearse por falta de celdas).

### C. Corregir la regla de tope de edición (lunes, no viernes)
* **Situación actual en `TeacherAgendaPage.jsx` y `agendaService.js`:** permite editar toda la semana en curso hasta el viernes (`weekStart >= getWeekStart()`), y el banner muestra `"Edición abierta · hasta el [viernes]"`.
* **Cómo debe quedar:** el tope inicial acordado es el **lunes** de la semana en curso (y el backend devolverá `isLocked` y `editDeadline` en `GET /api/agendas/week`). Actualiza la validación del mock y el texto del banner para reflejar `editDeadline` sin asumir viernes.

### D. Soporte para clases en bloque (2 horas seguidas)
* **Requerimiento del Plan de Mejoras:** *"En clases en bloque (2 horas seguidas), solo edita una celda para no repetir"*.
* **Qué ajustar:**
  * El backend soporta `blockSpan` (`1` o `2`) en cada `AgendaCell`.
  * En `AssignmentModal.jsx`, cuando el bloque siguiente pertenezca al mismo grupo y materia (sin cruzar el recreo entre bloque 4 y 5), permitir marcar si aplica a **ambos bloques** (`blockSpan: 2`), y en `ScheduleGrid.jsx` renderizar la celda abarcando los 2 bloques (o mostrar el mismo contenido sin obligar al docente a escribirlo dos veces).

### E. Botón "Retirar semana", estado `saving` y funciones `async` (`B-01`, `B-02`, `RF-09`)
* **Botón "Retirar semana":** como ya anotaste en las limitaciones de `agenda-semanal.md`, agregar el botón para despublicar (`isPublished: false`) mientras no venza el tope de edición, usando `ConfirmModal` (no limpiar/borrar celdas para despublicar).
* **Estado `saving` (`B-02`):** bloquear los botones de *Guardar borrador*, *Publicar semana* y *Retirar semana* mientras la petición está en curso (`await`), con `try/catch/finally` para mostrar errores con toast sin dejar el botón pegado.
* **Servicios `async` (`B-01`):** pasar `saveTeacherWeek` (y los métodos restantes de `agendaService.js`) a `async`.

### F. Confirmar en equipo el período Quincenal (`BIWEEKLY`)
* En `agenda-semanal.md` se indicó que `QUINCENAL` ya no se usa, pero el **Plan de Mejoras** contempla bloques cerrados semanales (5 días) o quincenales (10 días completos).
* El esquema y la API ya soportan `period: 'WEEKLY' | 'BIWEEKLY'`. Confirmar en equipo / con la profesora si se habilitará el selector semanal/quincenal en `TeacherAgendaPage.jsx` para las pruebas de diciembre o si se deja únicamente semanal.

### G. Detalle menor en `StudentAgendaPage.jsx` y `TeacherDashboard`
* En `StudentAgendaPage.jsx`: si el estudiante navega a una semana sin agenda publicada pero sí tuvo agendas en otras semanas (`hasAgendas`), mostrar un estado vacío claro para esa semana (actualmente si `hasAgendas` es `true`, muestra toda la cuadrícula vacía con `—`).
* En `TeacherDashboard.jsx`: conectar la tarjeta *"Mis agendas recientes"* con el endpoint `GET /api/agendas/overview` (1 fila por semana publicada, como exige el Plan de Mejoras).
