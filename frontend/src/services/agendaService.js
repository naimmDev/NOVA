import { db, commit, nextId, logAction } from './mockDb';
import { createNotifications } from './notificationService';
import {
  getGroupIdsForUser,
  getStudentsInGroups,
  getSubjectsForTeacher,
  getUserById,
} from './userService';
import {
  ACTIVITY_TYPES,
  BLOCK_COUNT,
  PERIOD_LABELS,
  WEEKDAYS,
  addDays,
  formatDate,
  getFullName,
  getTodayString,
  getWeekStart,
  toDateOnly,
} from '../utils/formatters';

const PERIODS = Object.keys(PERIOD_LABELS);
const byStartDateDesc = (a, b) => toDateOnly(b.fechaInicio).localeCompare(toDateOnly(a.fechaInicio));

// Adds the related data the screens need (the real API will return it already nested).
const toView = (agenda) => ({
  ...agenda,
  asignatura: db.asignaturas.find((subject) => subject.id === agenda.asignaturaId) ?? null,
  docente: getUserById(agenda.docenteId),
  groupIds: db.agendasGrupos.filter((row) => row.agendaId === agenda.id).map((row) => row.grupoId),
  studentIds: db.agendasEstudiantes.filter((row) => row.agendaId === agenda.id).map((row) => row.estudianteId),
  bloques: db.agendasBloques.filter((row) => row.agendaId === agenda.id),
});

export function getAgendaTiming(agenda, today = getTodayString()) {
  if (toDateOnly(agenda.fechaFin) < today) return 'PAST';
  if (toDateOnly(agenda.fechaInicio) > today) return 'UPCOMING';
  return 'CURRENT';
}

// Students only see published agendas addressed to one of their groups or to them directly.
export function getAgendasForStudent(student) {
  const groupIds = getGroupIdsForUser(student);
  return db.agendas
    .filter((agenda) => agenda.publicada)
    .map(toView)
    .filter((agenda) => agenda.studentIds.includes(student.id) || agenda.groupIds.some((id) => groupIds.includes(id)))
    .sort(byStartDateDesc);
}
// Cells of the weekly grid: every block of the given agendas that falls on a day inside its date range.
export function getWeekCells(agendas, weekStart) {
  return agendas.flatMap((agenda) =>
    agenda.bloques
      .filter((row) => {
        const date = addDays(weekStart, row.dia - 1);
        return toDateOnly(agenda.fechaInicio) <= date && date <= toDateOnly(agenda.fechaFin);
      })
      .map((row) => ({
        key: `${agenda.id}-${row.dia}-${row.bloque}`,
        dia: row.dia,
        bloque: row.bloque,
        tipo: row.tipo,
        detalle: row.detalle,
        subject: agenda.asignatura?.nombre ?? 'Asignatura',
        teacher: getFullName(agenda.docente),
      })),
  );
}

// Everything the student schedule needs for one week (Monday = weekStart).
export function getStudentWeek(student, weekStart) {
  const agendas = getAgendasForStudent(student);
  const weekEnd = addDays(weekStart, WEEKDAYS.length - 1);
  const inWeek = agendas.filter(
    (agenda) => toDateOnly(agenda.fechaInicio) <= weekEnd && toDateOnly(agenda.fechaFin) >= weekStart,
  );
  const scheduled = inWeek.filter((agenda) => agenda.bloques.length);
  return {
    hasAgendas: agendas.length > 0,
    cells: getWeekCells(scheduled, weekStart),
    notes: scheduled
      .filter((agenda) => agenda.observaciones)
      .map((agenda) => ({ id: agenda.id, subject: agenda.asignatura?.nombre ?? 'Asignatura', text: agenda.observaciones })),
    // Agendas without schedule cells (created before the grid existed) stay visible as cards.
    unscheduled: inWeek.filter((agenda) => !agenda.bloques.length),
  };
}

export const getAgendasForTeacher = (teacherId) =>
  db.agendas.filter((agenda) => agenda.docenteId === teacherId).map(toView).sort(byStartDateDesc);

function getRecipientStudentIds(agendaId) {
  const groupIds = db.agendasGrupos.filter((row) => row.agendaId === agendaId).map((row) => row.grupoId);
  const directIds = db.agendasEstudiantes.filter((row) => row.agendaId === agendaId).map((row) => row.estudianteId);
  return [...new Set([...getStudentsInGroups(groupIds).map((student) => student.id), ...directIds])];
}

function notifyPublication(agenda, teacher) {
  const subject = db.asignaturas.find((item) => item.id === agenda.asignaturaId);
  createNotifications(
    getRecipientStudentIds(agenda.id),
    'AGENDA',
    `Nueva agenda de ${subject?.nombre ?? 'una asignatura'}`,
    `${getFullName(teacher)} publicó una agenda ${PERIOD_LABELS[agenda.periodo].toLowerCase()} del ${formatDate(agenda.fechaInicio)} al ${formatDate(agenda.fechaFin)}.`,
  );
}

function validateBlocks(bloques) {
  const seen = new Set();
  for (const row of bloques) {
    const key = `${row.dia}-${row.bloque}`;
    const isValid =
      WEEKDAYS.some((day) => day.id === row.dia) &&
      Number.isInteger(row.bloque) && row.bloque >= 1 && row.bloque <= BLOCK_COUNT &&
      row.tipo in ACTIVITY_TYPES &&
      row.detalle.trim() &&
      !seen.has(key);
    if (!isValid) return 'Hay un bloque del horario con datos no válidos.';
    seen.add(key);
  }
  return '';
}

function validateValues(teacher, values) {
  if (!values.asignaturaId) return 'Selecciona la asignatura.';
  if (!PERIODS.includes(values.periodo)) return 'Selecciona el período de la agenda.';
  if (!values.fechaInicio || !values.fechaFin) return 'Indica la fecha de inicio y la de fin.';
  if (values.fechaFin < values.fechaInicio) return 'La fecha de fin no puede ser anterior a la de inicio.';
  if (!values.actividades.trim() && !values.bloques.length) return 'Describe las actividades o asigna al menos un bloque del horario.';
  const blocksError = validateBlocks(values.bloques);
  if (blocksError) return blocksError;
  if (!values.groupIds.length && !values.studentIds.length) return 'Elige al menos un grupo o un estudiante destinatario.';

  // Confidentiality: a teacher can only use their own subjects, groups and students.
  const allowedGroupIds = getGroupIdsForUser(teacher);
  const allowedSubjectIds = getSubjectsForTeacher(teacher.id).map((subject) => subject.id);
  const allowedStudentIds = getStudentsInGroups(allowedGroupIds).map((student) => student.id);
  const isAllowed =
    allowedSubjectIds.includes(values.asignaturaId) &&
    values.groupIds.every((id) => allowedGroupIds.includes(id)) &&
    values.studentIds.every((id) => allowedStudentIds.includes(id));
  return isAllowed ? '' : 'No tienes permiso para usar alguna de las opciones elegidas.';
}

export function saveAgenda(teacher, values, agendaId = null) {
  const error = validateValues(teacher, values);
  if (error) return { error };

  const existing = agendaId ? db.agendas.find((agenda) => agenda.id === agendaId && agenda.docenteId === teacher.id) : null;
  if (agendaId && !existing) return { error: 'No se encontró la agenda o no te pertenece.' };

  const now = new Date().toISOString();
  const fields = {
    asignaturaId: values.asignaturaId,
    periodo: values.periodo,
    actividades: values.actividades.trim(),
    fechaInicio: values.fechaInicio,
    fechaFin: values.fechaFin,
    observaciones: values.observaciones.trim() || null,
    publicada: values.publicada,
  };
  const wasPublished = existing?.publicada ?? false;
  const agenda = existing ?? { id: nextId('agendas'), docenteId: teacher.id, createdAt: now };
  Object.assign(agenda, fields, { updatedAt: now });
  if (!existing) db.agendas.push(agenda);

  db.agendasGrupos = db.agendasGrupos.filter((row) => row.agendaId !== agenda.id);
  db.agendasEstudiantes = db.agendasEstudiantes.filter((row) => row.agendaId !== agenda.id);
  values.groupIds.forEach((grupoId) => db.agendasGrupos.push({ agendaId: agenda.id, grupoId }));
  values.studentIds.forEach((estudianteId) => db.agendasEstudiantes.push({ agendaId: agenda.id, estudianteId }));
  db.agendasBloques = db.agendasBloques.filter((row) => row.agendaId !== agenda.id);
  values.bloques.forEach(({ dia, bloque, tipo, detalle }) =>
    db.agendasBloques.push({ agendaId: agenda.id, dia, bloque, tipo, detalle: detalle.trim() }));

  if (agenda.publicada && !wasPublished) notifyPublication(agenda, teacher);
  logAction(teacher.id, existing ? 'EDITAR' : 'CREAR', 'agendas', `agenda: ${PERIOD_LABELS[agenda.periodo]} del ${formatDate(agenda.fechaInicio)}`, agenda.id);
  commit();
  return { ok: true, isNew: !existing };
}

export function deleteAgenda(teacher, agendaId) {
  const agenda = db.agendas.find((item) => item.id === agendaId && item.docenteId === teacher.id);
  if (!agenda) return { error: 'No se encontró la agenda o no te pertenece.' };
  db.agendas = db.agendas.filter((item) => item.id !== agendaId);
  db.agendasGrupos = db.agendasGrupos.filter((row) => row.agendaId !== agendaId);
  db.agendasEstudiantes = db.agendasEstudiantes.filter((row) => row.agendaId !== agendaId);
  db.agendasBloques = db.agendasBloques.filter((row) => row.agendaId !== agendaId);
  logAction(teacher.id, 'ELIMINAR', 'agendas', `agenda del ${formatDate(agenda.fechaInicio)}`, agendaId);
  commit();
  return { ok: true };
}

const isAgendaOfWeek = (agenda, weekStart) =>
  toDateOnly(agenda.fechaInicio) === weekStart && toDateOnly(agenda.fechaFin) === addDays(weekStart, WEEKDAYS.length - 1);

// Teacher grid for one week. Which group/subject goes in each block is assigned by the administration (horarioDocente);
// the teacher only fills the activity. Each (subject, group) pair of the week is stored as one weekly agenda.
export function getTeacherWeek(teacherId, weekStart) {
  const agendas = getAgendasForTeacher(teacherId).filter((agenda) => isAgendaOfWeek(agenda, weekStart));
  const cells = db.horarioDocente
    .filter((slot) => slot.docenteId === teacherId)
    .map((slot) => {
      const agenda = agendas.find((item) => item.asignaturaId === slot.asignaturaId && item.groupIds.includes(slot.grupoId));
      const row = agenda?.bloques.find((item) => item.dia === slot.dia && item.bloque === slot.bloque);
      return {
        key: `${slot.dia}-${slot.bloque}`,
        dia: slot.dia,
        bloque: slot.bloque,
        grupoId: slot.grupoId,
        group: db.grupos.find((group) => group.id === slot.grupoId)?.nombre ?? '',
        subject: db.asignaturas.find((subject) => subject.id === slot.asignaturaId)?.nombre ?? 'Asignatura',
        tipo: row?.tipo ?? 'SIN_ASIGNACION',
        detalle: row?.detalle ?? '',
      };
    });
  const groupIds = [...new Set(cells.map((cell) => cell.grupoId))];
  const status = !agendas.length ? 'NEW' : agendas.every((agenda) => agenda.publicada) ? 'PUBLISHED' : 'DRAFT';
  return {
    cells,
    status,
    editable: weekStart >= getWeekStart(),
    groups: db.grupos.filter((group) => groupIds.includes(group.id)),
    notes: Object.fromEntries(
      groupIds.map((id) => [id, agendas.filter((agenda) => agenda.groupIds.includes(id)).map((agenda) => agenda.observaciones).find(Boolean) ?? '']),
    ),
  };
}

// Saves (and optionally publishes) the whole week. `cells` = [{ dia, bloque, tipo, detalle }], `notes` = { grupoId: text }.
// Reuses saveAgenda, so ownership checks, notifications and audit log work as before.
export function saveTeacherWeek(teacher, weekStart, cells, notes, publicada) {
  if (weekStart < getWeekStart()) return { error: 'El tope de edición de esta semana ya venció.' };
  const filled = new Map(cells.filter((cell) => cell.detalle.trim()).map((cell) => [`${cell.dia}-${cell.bloque}`, cell]));
  const agendas = getAgendasForTeacher(teacher.id).filter((agenda) => isAgendaOfWeek(agenda, weekStart));

  const pairs = new Map();
  db.horarioDocente.filter((slot) => slot.docenteId === teacher.id).forEach((slot) => {
    const key = `${slot.asignaturaId}-${slot.grupoId}`;
    const pair = pairs.get(key) ?? { asignaturaId: slot.asignaturaId, grupoId: slot.grupoId, bloques: [] };
    const cell = filled.get(`${slot.dia}-${slot.bloque}`);
    if (cell) pair.bloques.push({ dia: slot.dia, bloque: slot.bloque, tipo: cell.tipo, detalle: cell.detalle });
    pairs.set(key, pair);
  });

  const groupsWithNote = new Set(); // the group note is stored once, in the first agenda of that group
  for (const pair of pairs.values()) {
    const existing = agendas.find((agenda) => agenda.asignaturaId === pair.asignaturaId && agenda.groupIds.includes(pair.grupoId));
    if (!pair.bloques.length) {
      if (existing) deleteAgenda(teacher, existing.id);
      continue;
    }
    const carriesNote = !groupsWithNote.has(pair.grupoId);
    groupsWithNote.add(pair.grupoId);
    const result = saveAgenda(
      teacher,
      {
        asignaturaId: pair.asignaturaId,
        periodo: 'SEMANAL',
        fechaInicio: weekStart,
        fechaFin: addDays(weekStart, WEEKDAYS.length - 1),
        actividades: '',
        observaciones: carriesNote ? notes[pair.grupoId] ?? '' : '',
        publicada,
        groupIds: [pair.grupoId],
        studentIds: [],
        bloques: pair.bloques,
      },
      existing?.id ?? null,
    );
    if (result.error) return result;
  }
  return { ok: true };
}