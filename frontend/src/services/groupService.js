import { loadCatalog, mutate } from './api';

export const listGroups = () => loadCatalog('groups');

export function saveGroup(admin, values, groupId = null) {
  const body = {
    grade: values.grade.trim(),
    section: values.section.trim(),
    isActive: Boolean(values.isActive),
  };
  return mutate(admin, groupId ? `groups/${groupId}` : 'groups', { method: groupId ? 'PUT' : 'POST', body },
    { action: groupId ? 'EDITAR' : 'CREAR', table: 'grupos', description: `grupo: ${body.grade}°${body.section}` });
}

export const setGroupActive = (admin, groupId, isActive) =>
  mutate(admin, `groups/${groupId}/status`, { method: 'PATCH', body: { isActive } },
    { action: isActive ? 'ACTIVAR' : 'DESACTIVAR', table: 'grupos', description: `grupo #${groupId}` });

export const deleteGroup = (admin, groupId) =>
  mutate(admin, `groups/${groupId}`, { method: 'DELETE' },
    { action: 'ELIMINAR', table: 'grupos', description: `grupo #${groupId}` });