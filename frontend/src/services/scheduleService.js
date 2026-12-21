import { db, commit, logAction } from './mockDb';
import { NOT_ALLOWED, canManageSchedule } from './permissions';
import { BLOCK_COUNT, WEEKDAYS, getFullName } from '../utils/formatters';

// Response shapes follow CONTRATOS_API_FRONTEND.md, section 6 (nested group / subject / teacher).
const TEACHER_ROLE = 'DOCENTE';
const byName = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });
const slotKey = (dayOfWeek, blockNumber) => `${dayOfWeek}-${blockNumber}`;
const getDayLabel = (dayOfWeek) => WEEKDAYS.find((day) => day.id === dayOfWeek)?.label ?? '';

const toPerson = (user) => (user ? { id: user.id, firstName: user.nombre, lastName: user.apellido } : null);
const toGroup = (groupId) => {
  const group = db.grupos.find((item) => item.id === groupId);
  return group ? { id: group.id, name: group.nombre } : null;
};
const toSubject = (subjectId) => {
  const subject = db.asignaturas.find((item) => item.id === subjectId);
  return subject ? { id: subject.id, name: subject.nombre } : null;
};
const findUser = (userId) => db.usuarios.find((user) => user.id === userId);
// Mock only: the real API returns the id of each block.
const getBlockId = (block) => block.teacherId * 1000 + block.dayOfWeek * 10 + block.blockNumber;

const findTeacher = (teacherId) =>
  db.usuarios.find((user) => user.id === teacherId && user.rol === TEACHER_ROLE) ?? null;

// Active teachers with a summary of their base schedule (selector of the page).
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

// GET /api/schedules/teacher/:teacherId
// `groups` / `subjects` are the ones assigned to the teacher (in the real API they come from GET /api/users?role=TEACHER).
export async function getTeacherSchedule(teacherId) {
  const teacher = findTeacher(teacherId);
  if (!teacher) return null;

  const ownBlocks = db.scheduleBlocks.filter((block) => block.teacherId === teacherId);
  const usedGroupIds = ownBlocks.map((block) => block.groupId);
  const usedSubjectIds = ownBlocks.map((block) => block.subjectId);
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

  return {
    teacher: toPerson(teacher),
    blocks: ownBlocks.map((block) => ({
      id: getBlockId(block),
      dayOfWeek: block.dayOfWeek,
      blockNumber: block.blockNumber,
      group: toGroup(block.groupId),
      subject: toSubject(block.subjectId),
    })),
    // Slots where one of the teacher's groups already has class with ANOTHER teacher.
    groupBusy: db.scheduleBlocks
      .filter((block) => block.teacherId !== teacherId && assignedGroupIds.includes(block.groupId))
      .map((block) => ({
        dayOfWeek: block.dayOfWeek,
        blockNumber: block.blockNumber,
        groupId: block.groupId,
        teacher: toPerson(findUser(block.teacherId)),
        subject: toSubject(block.subjectId),
      })),
    groups,
    subjects,
  };
}

// GET /api/schedules/group/:groupId — read-only view of a whole group ("Por grupo").
export async function getGroupSchedule(groupId) {
  const group = toGroup(groupId);
  if (!group) return null;
  return {
    group,
    blocks: db.scheduleBlocks
      .filter((block) => block.groupId === groupId)
      .map((block) => ({
        id: getBlockId(block),
        dayOfWeek: block.dayOfWeek,
        blockNumber: block.blockNumber,
        teacher: toPerson(findUser(block.teacherId)),
        subject: toSubject(block.subjectId),
      })),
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
      return `El grupo ${toGroup(groupId)?.name} ya tiene clase con ${getFullName(findUser(clash.teacherId))} el ${getDayLabel(dayOfWeek)}, bloque ${blockNumber}.`;
    }
  }
  return '';
}

// PUT /api/schedules/teacher/:teacherId — replaces the whole base schedule of a teacher.
// `blocks`: [{ dayOfWeek, blockNumber, groupId, subjectId }]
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
