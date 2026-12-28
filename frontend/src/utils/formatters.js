export const ROLE_LABELS = {
  SUPERADMIN: 'SuperAdmin',
  ADMIN: 'Administrador',
  DOCENTE: 'Docente',
  ESTUDIANTE: 'Estudiante',
};

export const PERIOD_LABELS = { WEEKLY: 'Semanal', BIWEEKLY: 'Quincenal' };

const DATE_ONLY_LENGTH = 10;
const pad = (value) => String(value).padStart(2, '0');

// Local "YYYY-MM-DD" string, the same format used by <input type="date">.
export function toDateString(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const getTodayString = () => toDateString();

// Dates may arrive as "YYYY-MM-DD" or as a full ISO string; keep only the day.
export const toDateOnly = (value) => String(value ?? '').slice(0, DATE_ONLY_LENGTH);

export function formatDate(value) {
  if (!value) return '—';
  return new Date(`${toDateOnly(value)}T12:00:00`).toLocaleDateString('es-PA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatLocalDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('es-PA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('es-PA', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString('es-PA', { hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(value) {
  if (!value) return '—';
  const minutes = Math.round((Date.now() - new Date(value)) / 60000);
  if (minutes < 1) return 'ahora';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `hace ${hours} h` : `hace ${Math.round(hours / 24)} d`;
}

export const getFullName = (user) => (user ? `${user.nombre} ${user.apellido}` : 'Sistema');

export const getInitials = (user) =>
  ((user?.nombre?.[0] ?? '') + (user?.apellido?.[0] ?? '')).toUpperCase();

// ---------- Weekly / Biweekly schedule ----------
export const WEEKDAYS = [
  { id: 1, short: 'Lun', label: 'Lunes' },
  { id: 2, short: 'Mar', label: 'Martes' },
  { id: 3, short: 'Mié', label: 'Miércoles' },
  { id: 4, short: 'Jue', label: 'Jueves' },
  { id: 5, short: 'Vie', label: 'Viernes' },
];

export const BLOCK_COUNT = 8;
export const RECESS_AFTER_BLOCK = 4;
export const ACTIVITY_TYPES = {
  MATERIALS: 'Materiales',
  EXERCISE: 'Ejercicio / Evaluación',
  PRACTICE: 'Práctica / Taller',
  OTHER: 'Sin asignación / Tema nuevo',
};

// "YYYY-MM-DD" plus a number of days (noon avoids daylight-saving edge cases).
export function addDays(value, days) {
  const date = new Date(`${toDateOnly(value)}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toDateString(date);
}

// Monday of the week that contains the given day.
export function getWeekStart(value = getTodayString()) {
  const date = new Date(`${toDateOnly(value)}T12:00:00`);
  return addDays(value, -((date.getDay() + 6) % 7));
}

export function getPeriodDays(startDate, period = 'WEEKLY') {
  const weeks = period === 'BIWEEKLY' ? 2 : 1;
  return Array.from({ length: weeks }, (_, week) => week).flatMap((week) =>
    WEEKDAYS.map((day) => ({
      ...day,
      dayOfWeek: day.id,
      date: addDays(startDate, week * 7 + (day.id - 1)),
    })),
  );
}