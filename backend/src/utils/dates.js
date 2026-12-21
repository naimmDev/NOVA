const pad = (value) => String(value).padStart(2, '0');

/**
 * Formats a Date (or "YYYY-MM-DD" string) into local calendar "YYYY-MM-DD".
 */
function toDateString(date = new Date()) {
  if (typeof date === 'string') return date.slice(0, 10);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Formats a PostgreSQL @db.Date value (returned at UTC midnight by Prisma) as "YYYY-MM-DD".
 */
function formatDbDate(value) {
  if (!value) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

/**
 * Parses a "YYYY-MM-DD" string into a UTC midnight Date for @db.Date storage.
 */
function parseDbDate(dateStr) {
  const clean = String(dateStr).slice(0, 10);
  return new Date(`${clean}T00:00:00.000Z`);
}

function getTodayString() {
  return toDateString(new Date());
}

function addDays(dateStr, days) {
  const date = new Date(`${String(dateStr).slice(0, 10)}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toDateString(date);
}

function getWeekStart(dateStr = getTodayString()) {
  const clean = String(dateStr).slice(0, 10);
  const date = new Date(`${clean}T12:00:00`);
  const offset = (date.getDay() + 6) % 7;
  return addDays(clean, -offset);
}

module.exports = {
  toDateString,
  formatDbDate,
  parseDbDate,
  getTodayString,
  addDays,
  getWeekStart,
};
