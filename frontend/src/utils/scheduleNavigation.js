// Remembers which teacher to preselect when the admin jumps from the Teachers list
// to the "Horario base" section (the URL hash only holds the section id, e.g. #schedules).
let pendingTeacherId = null;

export const openTeacherSchedule = (teacherId) => {
  pendingTeacherId = teacherId;
  window.location.hash = 'schedules';
};

export const peekPendingTeacherId = () => pendingTeacherId;
export const clearPendingTeacherId = () => {
  pendingTeacherId = null;
};
