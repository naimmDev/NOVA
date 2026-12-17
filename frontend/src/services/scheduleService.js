import { db, commit, logAction } from './mockDb';
import { NOT_ALLOWED, canManageSchedule } from './permissions';
import { BLOCK_COUNT, WEEKDAYS, getFullName } from '../utils/formatters';

const TEACHER_ROLE = 'DOCENTE';
const byName = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });
const slotKey = (dayOfWeek, blockNumber) => `${dayOfWeek}-${blockNumber}`;
const getDayLabel = (dayOfWeek) => WEEKDAYS.find((day) => day.id === dayOfWeek)?.label ?? '';

const findTeacher = (teacherId) =>
  db.usuarios.find((user) => user.id === teacherId && user.rol === TEACHER_ROLE) ?? null;

const withNames = (block) => ({
  dayOfWeek: block.dayOfWeek,
  blockNumber: block.blockNumber,
  teacherId: block.teacherId,
  teacherName: getFullName(db.usuarios.find((user) => user.id === block.teacherId)),
  groupId: block.groupId,
  groupName: db.grupos.find((group) => group.id === block.groupId)?.nombre ?? '',
  subjectId: block.subjectId,
  subjectName: db.asignaturas.find((subject) => subject.id === block.subjectId)?.nombre ?? '',
});

// Active teachers with a summary of their base schedule (list on the left of the page).
export async function listScheduleTeachers() {
  return db.usuarios
    .filter((user) => user.rol === TEACHER_ROLE && user.activo)
    .map((user) => ({
      id: user.id,
      name: getFullName(user),
      blocksCount: db.scheduleBlocks.filter((block) => block.teacherId === user.id).length,
    }))
    .sort(byName);
}

export async function listScheduleGroups() {
  return db.grupos
    .filter((group) => group.activo)
    .map((group) => ({
      id: group.id,
      name: group.nombre,
      blocksCount: db.scheduleBlocks.filter((block) => block.groupId === group.id).length,
    }))
    .sort(byName);
}

// Base schedule of one teacher, plus what the admin may choose when editing:
// only the groups/subjects assigned to that teacher, and the slots already taken by other teachers.
export async function getTeacherSchedule(teacherId) {
  const teacher = findTeacher(teacherId);
  if (!teacher) return null;

  const blocks = db.scheduleBlocks.filter((block) => block.teacherId === teacherId).map(withNames);
  const usedGroupIds = blocks.map((block) => block.groupId);
  const usedSubjectIds = blocks.map((block) => block.subjectId);
  const assignedGroupIds = db.docentesGrupos.filter((row) => row.docenteId === teacherId).map((row) => row.grupoId);
  const assignedSubjectIds = db.docentesAsignaturas.filter((row) => row.docenteId === teacherId).map((row) => row.asignaturaId);

  const groups = db.grupos
    .filter((group) => assignedGroupIds.includes(group.id) && (group.activo || usedGroupIds.includes(group.id)))
    .map((group) => ({ id: group.id, name: group.nombre }))
    .sort(byName);
  const subjects = db.asignaturas
    .filter((subject) => assignedSubjectIds.includes(subject.id) && (subject.activo || usedSubjectIds.includes(subject.id)))
    .map((subject) => ({ id: subject.id, name: subject.nombre }))
    .sort(byName);

  // Slots where a group already has class with ANOTHER teacher (a group cannot be in two places at once).
  const groupBusy = db.scheduleBlocks
    .filter((block) => block.teacherId !== teacherId && assignedGroupIds.includes(block.groupId))
    .map(withNames);

  return { teacher: { id: teacher.id, name: getFullName(teacher) }, blocks, groups, subjects, groupBusy };
}

// Read-only view of a whole group: who teaches what, in each block.
export async function getGroupSchedule(groupId) {
  const group = db.grupos.find((item) => item.id === groupId);
  if (!group) return null;
  return {
    group: { id: group.id, name: group.nombre },
    blocks: db.scheduleBlocks.filter((block) => block.groupId === groupId).map(withNames),
  };
}

function validateBlocks(teacherId, blocks) {
  const assignedGroups = db.docentesGrupos.filter((row) => row.docenteId === teacherId).map((row) => row.grupoId);
  const assignedSubjects = db.docentesAsignaturas.filter((row) => row.docenteId === teacherId).map((row) => row.asignaturaId);
  const seen = new Set();

  for (const block of blocks) {
    const { dayOfWeek, blockNumber, groupId, subjectId } = block;
    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > WEEKDAYS.length) return 'El día del bloque no es válido.';
    if (!Number.isInteger(blockNumber) || blockNumber < 1 || blockNumber > BLOCK_COUNT) return 'El número de bloque no es válido.';
    const key = slotKey(dayOfWeek, blockNumber);
    if (seen.has(key)) return `El docente tiene dos clases el ${getDayLabel(dayOfWeek)}, bloque ${blockNumber}.`;
    seen.add(key);
    if (!assignedGroups.includes(groupId)) return 'El docente no tiene asignado uno de los grupos elegidos.';
    if (!assignedSubjects.includes(subjectId)) return 'El docente no tiene asignada una de las asignaturas elegidas.';

    const clash = db.scheduleBlocks.find(
      (row) => row.teacherId !== teacherId && row.groupId === groupId && row.dayOfWeek === dayOfWeek && row.blockNumber === blockNumber,
    );
    if (clash) {
      const groupName = db.grupos.find((group) => group.id === groupId)?.nombre;
      const otherTeacher = getFullName(db.usuarios.find((user) => user.id === clash.teacherId));
      return `El grupo ${groupName} ya tiene clase con ${otherTeacher} el ${getDayLabel(dayOfWeek)}, bloque ${blockNumber}.`;
    }
  }
  return '';
}

// Replaces the whole base schedule of a teacher (PUT /api/schedules/teacher/:teacherId).
export async function saveTeacherSchedule(actor, teacherId, blocks) {
  if (!canManageSchedule(actor)) return { error: NOT_ALLOWED };
  const teacher = findTeacher(teacherId);
  if (!teacher) return { error: 'No se encontró al docente.' };
  if (!teacher.activo) return { error: 'El docente está inactivo.' };

  const error = validateBlocks(teacherId, blocks);
  if (error) return { error };

  db.scheduleBlocks = [
    ...db.scheduleBlocks.filter((block) => block.teacherId !== teacherId),
    ...blocks.map(({ dayOfWeek, blockNumber, groupId, subjectId }) => ({
      teacherId, dayOfWeek, blockNumber, groupId, subjectId,
    })),
  ];
  logAction(actor.id, 'EDITAR', 'horarios_bloques', `horario base: ${getFullName(teacher)}`, teacherId);
  commit();
  return { ok: true };
}
