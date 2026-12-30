import { loadCatalog, mutate } from './api';

export const listSubjects = () => loadCatalog('subjects');

export function saveSubject(admin, values, subjectId = null) {
  const body = { name: values.name.trim(), isActive: Boolean(values.isActive) };
  return mutate(admin, subjectId ? `subjects/${subjectId}` : 'subjects', { method: subjectId ? 'PUT' : 'POST', body },
    { action: subjectId ? 'EDITAR' : 'CREAR', table: 'asignaturas', description: `asignatura: ${body.name}` });
}

export const setSubjectActive = (admin, subjectId, isActive) =>
  mutate(admin, `subjects/${subjectId}/status`, { method: 'PATCH', body: { isActive } },
    { action: isActive ? 'ACTIVAR' : 'DESACTIVAR', table: 'asignaturas', description: `asignatura #${subjectId}` });

export const deleteSubject = (admin, subjectId) =>
  mutate(admin, `subjects/${subjectId}`, { method: 'DELETE' },
    { action: 'ELIMINAR', table: 'asignaturas', description: `asignatura #${subjectId}` });