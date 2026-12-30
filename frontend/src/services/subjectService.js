import { db, commit, nextId, logAction } from './mockDb';
import { NOT_ALLOWED, isAdmin } from './permissions';
import { getFullName } from '../utils/formatters';

const MAX_SUBJECT_NAME_LENGTH = 60;
const byName = (a, b) => a.name.localeCompare(b.name, 'es');

const isSubjectInUse = (subjectId) =>
  db.teacherSubjects.some((row) => row.subjectId === subjectId) ||
  db.scheduleBlocks.some((row) => row.subjectId === subjectId) ||
  db.agendaCells.some((row) => row.subjectId === subjectId);

export async function listSubjects() {
  return db.subjects
    .map((subject) => {
      const teacherIds = db.teacherSubjects
        .filter((row) => row.subjectId === subject.id)
        .map((row) => row.teacherId);
      return {
        ...subject,
        teacherNames: db.users.filter((user) => teacherIds.includes(user.id)).map(getFullName),
        isInUse: isSubjectInUse(subject.id),
      };
    })
    .sort(byName);
}

export async  function saveSubject(admin, values, subjectId = null) {
  if (!isAdmin(admin)) return { error: NOT_ALLOWED };
  const existing = subjectId ? db.subjects.find((subject) => subject.id === subjectId) : null;
  if (subjectId && !existing) return { error: 'No se encontró la asignatura.' };

  const name = values.name.trim();
  if (!name) return { error: 'Escribe el nombre de la asignatura.' };
  if (name.length > MAX_SUBJECT_NAME_LENGTH) {
    return { error: `El nombre admite hasta ${MAX_SUBJECT_NAME_LENGTH} caracteres.` };
  }
  if (db.subjects.some((subject) => subject.name.toLowerCase() === name.toLowerCase() && subject.id !== existing?.id)) {
    return { error: 'Ya existe una asignatura con ese nombre.' };
  }

  const subject = existing ?? { id: nextId('subjects') };
  Object.assign(subject, { name, isActive: Boolean(values.isActive) });
  if (!existing) db.subjects.push(subject);
  logAction(admin.id, existing ? 'EDITAR' : 'CREAR', 'asignaturas', `asignatura: ${name}`, subject.id);
  commit();
  return { ok: true };
}

export async function setSubjectActive(admin, subjectId, isActive) {
  if (!isAdmin(admin)) return { error: NOT_ALLOWED };
  const subject = db.subjects.find((item) => item.id === subjectId);
  if (!subject) return { error: 'No se encontró la asignatura.' };
  if (subject.isActive === isActive) return { ok: true };
  subject.isActive = isActive;
  logAction(admin.id, isActive ? 'ACTIVAR' : 'DESACTIVAR', 'asignaturas', `asignatura: ${subject.name}`, subject.id);
  commit();
  return { ok: true };
}

export async function deleteSubject(admin, subjectId) {
  if (!isAdmin(admin)) return { error: NOT_ALLOWED };
  const subject = db.subjects.find((item) => item.id === subjectId);
  if (!subject) return { error: 'No se encontró la asignatura.' };
  if (isSubjectInUse(subjectId)) return { error: 'La asignatura está en uso. Desactívala en su lugar.' };

  db.subjects = db.subjects.filter((item) => item.id !== subjectId);
  logAction(admin.id, 'ELIMINAR', 'asignaturas', `asignatura: ${subject.name}`, subjectId);
  commit();
  return { ok: true };
}