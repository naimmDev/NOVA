import { db } from './mockDb';

export const getSchoolName = () => import.meta.env.VITE_SCHOOL_NAME || 'C.E.B.G. Aminta Martínez';

export const getUserById = (id) => db.users.find((user) => user.id === id) ?? null;

export function getGroupIdsForUser(user) {
  if (user.role === 'TEACHER') {
    return db.teacherGroups.filter((row) => row.teacherId === user.id).map((row) => row.groupId);
  }
  if (user.role === 'STUDENT') {
    return db.studentGroups.filter((row) => row.studentId === user.id).map((row) => row.groupId);
  }
  return [];
}

export function getGroupsForUser(user) {
  const groupIds = getGroupIdsForUser(user);
  return db.groups.filter((group) => group.isActive && groupIds.includes(group.id));
}

export function getSubjectsForTeacher(teacherId) {
  const subjectIds = db.teacherSubjects
    .filter((row) => row.teacherId === teacherId)
    .map((row) => row.subjectId);
  return db.subjects.filter((subject) => subject.isActive && subjectIds.includes(subject.id));
}

export function getStudentsInGroups(groupIds) {
  const studentIds = db.studentGroups
    .filter((row) => groupIds.includes(row.groupId))
    .map((row) => row.studentId);
  return db.users.filter((user) => user.isActive && studentIds.includes(user.id));
}

export function getTeachersInGroups(groupIds) {
  const teacherIds = db.teacherGroups
    .filter((row) => groupIds.includes(row.groupId))
    .map((row) => row.teacherId);
  return db.users.filter((user) => user.isActive && teacherIds.includes(user.id));
}
export const getUserAcademics = async (user) => ({
  groups: getGroupsForUser(user).map((group) => group.name),
  subjects: user.role === 'TEACHER' ? getSubjectsForTeacher(user.id).map((subject) => subject.name) : [],
});