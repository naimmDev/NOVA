import { request } from './api';
import { commit, logAction } from './mockDb';
import { PERIOD_LABELS, formatDate, getWeekStart, toDateOnly } from '../utils/formatters';

// The logged-in account (session cookie) decides which agenda the backend returns.
async function load(path) {
  const result = await request(path);
  if (result.error) throw new Error(result.error);
  return result;
}

export const getTeacherAgendasOverview = (_teacherId, { page = 1, limit = 10 } = {}) =>
  load(`agendas/overview?page=${page}&limit=${limit}`);

export const getTeacherWeek = (_teacherId, startDate = getWeekStart(), period = 'WEEKLY') =>
  load(`agendas/week?startDate=${toDateOnly(startDate)}&period=${period}`);

export async function saveTeacherWeek(teacher, payload) {
  const result = await request('agendas/week', { method: 'PUT', body: payload });
  if (result.error) return result;
  // The audit log is still simulated.
  const rangeLabel = `agenda ${PERIOD_LABELS[payload.period].toLowerCase()} del ${formatDate(payload.startDate)}`;
  logAction(teacher.id, payload.isPublished ? 'PUBLICAR' : 'EDITAR', 'agendas', rangeLabel, result.agenda.id);
  commit();
  return result;
}

export const getStudentWeek = (_student, startDate = getWeekStart()) =>
  load(`agendas/student/week?startDate=${toDateOnly(startDate)}`);

export async function getStudentCurrentAgendaSummary(student) {
  const week = await getStudentWeek(student);
  const bySubject = new Map();
  week.cells
    .filter((cell) => cell.hasTask)
    .forEach((cell) => {
      const key = `${cell.subjectName}-${cell.teacherName}`;
      if (!bySubject.has(key)) {
        bySubject.set(key, {
          key,
          subjectName: cell.subjectName,
          teacherName: cell.teacherName,
          startDate: week.startDate,
          endDate: week.endDate,
          count: 0,
        });
      }
      bySubject.get(key).count += 1;
    });
  return { startDate: week.startDate, endDate: week.endDate, subjects: [...bySubject.values()] };
}