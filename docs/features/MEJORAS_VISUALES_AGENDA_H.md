# Ajustes visuales y cierre — Agenda Semanal (Frontend)

Checklist final para alinear la rama `feature/ajustes-agenda-frontend` con el prototipo HTML aprobado por la profesora (`demo_agenda_tres_vistas.html`) antes de hacer el merge a `main`.

> [!NOTE]
> **Alcance de esta entrega:** La vista de **Administrador** (configuración del horario base `ScheduleBlock`) **no** te corresponde en esta etapa; la implementará otro integrante aparte. Enfócate únicamente en **Docente**, **Estudiante**, el **componente compartido `ScheduleGrid`** y la **descarga PNG (`scheduleImage.js`)**.

---

## 1. Qué ocultar / quitar por ahora

* **Ocultar la pestaña `Quincenal` en `TeacherAgendaPage.jsx`:**
  * Aunque el documento inicial mencionaba bloques semanales o quincenales, **el prototipo HTML aprobado es 100 % semanal (5 columnas: Lunes a Viernes × 8 bloques)**.
  * Mostrar 10 columnas a la vez rompe el diseño limpio del prototipo y fuerza scroll horizontal innecesario en pantallas medianas y estudiantes.
  * **Qué hacer:** ocultar/quitar las pestañas `Semanal | Quincenal` de la barra de herramientas en `TeacherAgendaPage.jsx` y dejar fijo `period = 'WEEKLY'`. *(No hay que borrar nada del soporte interno en `agendaService.js` ni en `schema.prisma`, solo ocultarlo en la interfaz).*

---

## 2. Mejoras visuales para acercarlo al HTML aprobado

La lógica funcional de tu rama (`blockSpan = 2`, tope del lunes, botón *Retirar semana*, `saving`, `async`, notas por grupo) está muy bien. Lo que falta es **refinar la parte visual y la exportación PNG** para que se parezca al diseño aprobado:

### A. Cuadrícula (`ScheduleGrid.jsx` y `style.css`)
1. **Cabecera lateral `BLOQUE` y cajas en los números `1..8`:**
   * En la esquina superior izquierda (encima de los números `1..8`), agregar la celda cabecera **`BLOQUE`** con fondo suave morado (`--p100` / `--p700`).
   * Dar a los números `1..8` una caja redondeada con fondo (`--surface-2`), borde y tipografía serif (`Fraunces`), igual que el HTML aprobado.
2. **Cabeceras de días (`Lunes..Viernes`):**
   * Agregar borde pastel a juego en cada día (`1px solid` según el color de cada día, tanto en modo claro como en modo oscuro) y mantener los títulos en fuente serif.
3. **Fila de `R E C R E O`:**
   * Incluir un ícono de sol junto al texto `R E C R E O` (con borde punteado y fondo `--recreo-bg` / `--p50`).
4. **Diseño de cada celda (borde completo + punto indicador arriba a la derecha):**
   * En lugar de usar solo un borde izquierdo grueso, el HTML aprobado usa tarjetas redondeadas con **borde completo suave** (`1px solid`), **título arriba (`Grupo · Materia` en docente / `Materia` en estudiante)** y un **punto de color (`dot`) en la esquina superior derecha** (en estudiante, mostrar el punto solo cuando la materia tiene tarea).
   * Agregar efecto hover sutil en celdas editables del docente (elevación leve y borde morado `--p600`) y cursor `not-allowed` con opacidad suave cuando `isLocked` esté vencido.
5. **Textos en celdas vacías (para que sea más claro para primaria/premedia):**
   * **Docente (editable):** `+ Agregar asignación` (en itálica, en lugar de `"Sin asignación"`).
   * **Docente (bloqueado por tope):** `Sin asignación` (en itálica).
   * **Docente (sin clase asignada):** `Hora libre`.
   * **Estudiante (materia sin tarea asignada):** `Sin tarea` (en itálica).
   * **Estudiante (sin clase en ese bloque):** `—`.
   * **Bloque institucional (ej. `Acto cívico`):** si en el horario aparece un bloque especial institucional sin materia, mostrarlo en caja punteada neutra no editable (opcional en mock).
6. **Leyenda de colores:**
   * Mostrar cada ítem de la leyenda como una **píldora redondeada con su fondo, borde y punto de color** (`Materiales`, `Ejercicio / Evaluación`, `Práctica / Taller`, `Sin asignación / Tema nuevo`), igual que en el HTML aprobado.

### B. Controles y barra superior (`TeacherAgendaPage.jsx` y `StudentAgendaPage.jsx`)
1. **Banner de estado y tope (Docente):**
   * Ícono del reloj con caja morada sólida y badge de estado (`● Publicada` / `● Borrador`) con su punto de color y borde.
   * Mantener el botón **`Retirar semana`** que ya agregaste (cumple `RF-09`), junto con `Guardar borrador` y `Publicar semana` deshabilitados visualmente cuando `isLocked` está vencido.
2. **Barra superior del Estudiante (`StudentAgendaPage.jsx`):**
   * Mostrar de forma clara el nombre del estudiante, su grupo y su **Cédula** en una píldora (sin permitir edición, según el Plan de Mejoras).
   * Navegación simple `← Semana anterior | rango | Semana siguiente →` (como ya tienes, sin buscador de fechas).
3. **Sección inferior de Notas del Estudiante (`StudentAgendaPage.jsx`):**
   * Darle el formato de tarjeta con ícono morado de notas a la izquierda y título **`Notas generales de la semana`**.
   * Si no hay observaciones esa semana, mostrar un texto claro como *"No hay observaciones generales registradas para esta semana."* en lugar de ocultar o dejar ambiguo el espacio.

### C. Imagen PNG descargable (`scheduleImage.js`)
Actualmente `scheduleImage.js` exporta una tabla muy básica. Completarla para que coincida con el PNG del HTML aprobado:
1. **Banner superior morado con degradado NOVA** (`#25104a` → `#4f2a8f`), título `NOVA · Horario Escolar`, subtítulo `C.E.B.G. Aminta Martínez · Nombre (Grupo)` y recuadro con el rango de semana a la derecha.
2. **Leyenda en píldoras** debajo del banner.
3. **Cabecera `BLOQUE`** y cabeceras de días en pastel con bordes.
4. **Fila de `R E C R E O`** dibujada entre el bloque 4 y el bloque 5 *(cuidado: asegurarse de que cuando una celda tenga `blockSpan === 2`, el alto y la posición de filas por debajo del bloque 4 sigan alineados con el espacio del `RECREO`)*.
5. **Celdas con punto de color arriba a la derecha** y texto `Sin tarea` cuando una clase no tenga asignación.
6. **Recuadro inferior con `Notas generales de la semana`** incluido en la imagen descargada.

---

## 3. Cómo entregar estos cambios (sobre la misma rama)

1. Trabaja directamente sobre tu rama actual `feature/ajustes-agenda-frontend`:
   ```powershell
   git checkout feature/ajustes-agenda-frontend
   ```
2. Aplica los ajustes visuales y del PNG.
3. Verifica que compile sin errores antes de subir:
   ```powershell
   cd frontend
   npm run build
   ```
4. Haz commit y push a tu misma rama (el PR abierto se actualizará automáticamente):
   ```powershell
   git add .
   git commit -m "Ajustar diseño visual de agenda y PNG al prototipo aprobado"
   git push origin feature/ajustes-agenda-frontend
   ```
5. Avisa al equipo cuando esté listo para revisar y hacer el **merge a `main`**.
