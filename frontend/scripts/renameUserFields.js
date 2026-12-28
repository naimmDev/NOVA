import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FIELDS = {
  nombre: 'firstName',
  apellido: 'lastName',
  rol: 'role',
  activo: 'isActive',
  codigo: 'code',
  cedula: 'nationalId',
};

const WORDS = {
  DOCENTE: 'TEACHER',
  ESTUDIANTE: 'STUDENT',
  docentesGrupos: 'teacherGroups',
  docentesAsignaturas: 'teacherSubjects',
  estudiantesGrupos: 'studentGroups',
  docenteId: 'teacherId',
  estudianteId: 'studentId',
  grupoId: 'groupId',
  asignaturaId: 'subjectId',
};

const names = Object.keys(FIELDS).join('|');
const toEnglish = (_, before, name, after = '') => `${before}${FIELDS[name]}${after}`;

// Only code contexts are matched, so the Spanish text shown to users is not changed.
const FIELD_PATTERNS = [
  new RegExp(`(\\.)(${names})\\b`, 'g'),
  new RegExp(`([{,]\\s*)(${names})(\\s*:)`, 'g'),
  new RegExp(`([{,\\[(]\\s*)(${names})(?=\\s*[,})=\\]])`, 'g'),
  new RegExp(`(key:\\s*')(${names})(')`, 'g'),
  /(const |!)(nombre|apellido)\b/g,
  /()\b(nombre|apellido|codigo)(?=\.(?:trim|length|startsWith|split)\b)/g,
  /(===\s*|=\s*|,\s*)(activo)\b(?=\s*[?;)])/g,
];

function transform(source) {
  let result = source;
  for (const pattern of FIELD_PATTERNS) {
    result = result.replace(pattern, (match, before, name, after) =>
      toEnglish(match, before, name, typeof after === 'string' ? after : ''),
    );
  }
  for (const [from, to] of Object.entries(WORDS)) {
    result = result.replace(new RegExp(`\\b${from}\\b`, 'g'), to);
  }
  return result
    .replace(/\.usuarios\b/g, '.users')
    .replace(/\busuarios(?=\s*:\s*\[)/g, 'users')
    .replace(/nextId\('usuarios'\)/g, "nextId('users')")
    .replace(/\/usuarios\//g, '/users/')
    .replace('nova_mock_db_v7', 'nova_mock_db_v8');
}

for (const file of readdirSync('src', { recursive: true })) {
  if (!/\.(js|jsx|css)$/.test(file)) continue;
  const path = join('src', file);
  const source = readFileSync(path, 'utf8');
  const result = transform(source);
  if (result !== source) {
    writeFileSync(path, result);
    console.log(`Updated: ${path}`);
  }
}

if (existsSync('src/modules/usuarios')) {
  renameSync('src/modules/usuarios', 'src/modules/users');
}