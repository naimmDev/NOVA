import { db, commit, nextId, logAction } from './mockDb';
import { NOT_ALLOWED, isAdmin } from './permissions';
import { getFullName } from '../utils/formatters';

const MAX_GRADE_LENGTH = 15;
const MAX_SECTION_LENGTH = 10;
const byName = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });

const isGroupInUse = (groupId) =>
  db.docentesGrupos.some((row) => row.grupoId === groupId) ||
  db.estudiantesGrupos.some((row) => row.grupoId === groupId) ||
  db.scheduleBlocks.some((row) => row.groupId === groupId) ||
  db.agendaCells.some((row) => row.groupId === groupId) ||
  db.agendaGroupNotes.some((row) => row.groupId === groupId);

export async function listGroups() {
  return db.groups
    .map((group) => {
      const teacherIds = db.docentesGrupos.filter((row) => row.grupoId === group.id).map((row) => row.docenteId);
      const studentIds = db.estudiantesGrupos.filter((row) => row.grupoId === group.id).map((row) => row.estudianteId);
      return {
        ...group,
        teacherNames: db.usuarios.filter((user) => teacherIds.includes(user.id)).map(getFullName),
        studentCount: db.usuarios.filter((user) => user.activo && studentIds.includes(user.id)).length,
        isInUse: isGroupInUse(group.id),
      };
    })
    .sort(byName);
}

export function saveGroup(admin, values, groupId = null) {
  if (!isAdmin(admin)) return { error: NOT_ALLOWED };
  const existing = groupId ? db.groups.find((group) => group.id === groupId) : null;
  if (groupId && !existing) return { error: 'No se encontró el grupo.' };

  const grade = values.grade.trim();
  const section = values.section.trim().toUpperCase();
  if (!grade || !section) return { error: 'Indica el grado y la sección.' };
  if (grade.length > MAX_GRADE_LENGTH || section.length > MAX_SECTION_LENGTH) {
    return { error: 'El grado o la sección son demasiado largos.' };
  }
  const name = `${grade}°${section}`;
  if (db.groups.some((group) => group.name.toLowerCase() === name.toLowerCase() && group.id !== existing?.id)) {
    return { error: 'Ya existe un grupo con ese grado y sección.' };
  }

  const group = existing ?? { id: nextId('groups') };
  Object.assign(group, { grade, section, name, isActive: Boolean(values.isActive) });
  if (!existing) db.groups.push(group);
  logAction(admin.id, existing ? 'EDITAR' : 'CREAR', 'grupos', `grupo: ${name}`, group.id);
  commit();
  return { ok: true };
}

export function setGroupActive(admin, groupId, isActive) {
  if (!isAdmin(admin)) return { error: NOT_ALLOWED };
  const group = db.groups.find((item) => item.id === groupId);
  if (!group) return { error: 'No se encontró el grupo.' };
  if (group.isActive === isActive) return { ok: true };
  group.isActive = isActive;
  logAction(admin.id, isActive ? 'ACTIVAR' : 'DESACTIVAR', 'grupos', `grupo: ${group.name}`, group.id);
  commit();
  return { ok: true };
}

export function deleteGroup(admin, groupId) {
  if (!isAdmin(admin)) return { error: NOT_ALLOWED };
  const group = db.groups.find((item) => item.id === groupId);
  if (!group) return { error: 'No se encontró el grupo.' };
  if (isGroupInUse(groupId)) return { error: 'El grupo está en uso. Desactívalo en su lugar.' };

  db.groups = db.groups.filter((item) => item.id !== groupId);
  logAction(admin.id, 'ELIMINAR', 'grupos', `grupo: ${group.name}`, groupId);
  commit();
  return { ok: true };
}