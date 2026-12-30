import { mutate, request } from './api';
import { db, commit } from './mockDb';
import { listUsers } from './userAdminService';
import { getFullName } from '../utils/formatters';

const byName = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });
const findTeacher = (teacherId) => db.users.find((user) => user.id === teacherId && user.apiId) ?? null;

let syncing = null;

// Loads every teacher's base schedule and copies it into mockDb (TEMPORARY, until B-08),
// because the agenda is still simulated and reads it from there.
async function fetchSchedules() {
  const teachers = await listUsers(['TEACHER']);
  const schedules = await Promise.all(teachers.map(async (teacher) => {
    const result = await request(`schedules/teacher/${teacher.apiId}`);
    if (result.error) throw new Error(result.error);
    return result.blocks.map((block) => ({
      teacherId: teacher.id,
      dayOfWeek: block.dayOfWeek,
      blockNumber: block.blockNumber,
      groupId: block.group.id,
      subjectId: block.subject.id,
    }));
  }));

  const blocks = schedules.flat();
  if (JSON.stringify(blocks) !== JSON.stringify(db.scheduleBlocks)) {
    db.scheduleBlocks = blocks;
    commit();
  }
  return teachers;
}

// The page asks for teachers and groups at the same time: both share one download.
function syncSchedules() {
  syncing ??= fetchSchedules().finally(() => { syncing = null; });
  return syncing;
}

const countBlocks = (key, id) => db.scheduleBlocks.filter((block) => block[key] === id).length;

export async function listScheduleTeachers() {
  const teachers = await syncSchedules();
  return teachers
    .filter((user) => user.isActive)
    .map((user) => ({
      id: user.id,
      name: getFullName(user),
      code: user.code,
      nationalId: user.nationalId,
      blocksCount: countBlocks('teacherId', user.id),
    }))
    .sort(byName);
}

export async function listScheduleGroups() {
  await syncSchedules();
  return db.groups
    .filter((group) => group.isActive)
    .map((group) => ({ id: group.id, name: group.name, blocksCount: countBlocks('groupId', group.id) }))
    .sort(byName);
}

export async function getTeacherSchedule(teacherId) {
  const teacher = findTeacher(teacherId);
  if (!teacher) return null;
  const result = await request(`schedules/teacher/${teacher.apiId}`);
  if (result.error) throw new Error(result.error);

  const assigned = (rows, key) => rows.filter((row) => row.teacherId === teacherId).map((row) => row[key]);
  const options = (items, ids, usedIds) =>
    items
      .filter((item) => ids.includes(item.id) && (item.isActive || usedIds.includes(item.id)))
      .map((item) => ({ id: item.id, name: item.name }))
      .sort(byName);

  return {
    teacher: { id: teacherId, firstName: teacher.firstName, lastName: teacher.lastName },
    blocks: result.blocks,
    groupBusy: result.groupBusy ?? [],
    groups: options(db.groups, assigned(db.teacherGroups, 'groupId'), result.blocks.map((block) => block.group.id)),
    subjects: options(db.subjects, assigned(db.teacherSubjects, 'subjectId'), result.blocks.map((block) => block.subject.id)),
  };
}

export async function getGroupSchedule(groupId) {
  const result = await request(`schedules/group/${groupId}`);
  if (result.error) throw new Error(result.error);
  return result;
}

export function saveTeacherSchedule(actor, teacherId, blocks) {
  const teacher = findTeacher(teacherId);
  if (!teacher) return { error: 'No se encontró al docente.' };
  return mutate(actor, `schedules/teacher/${teacher.apiId}`, { method: 'PUT', body: { blocks } },
    { action: 'EDITAR', table: 'horarios_bloques', description: `horario base: ${getFullName(teacher)}` });
}