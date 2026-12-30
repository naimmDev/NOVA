import { addDays, getWeekStart, toDateString } from '../utils/formatters';

const STORAGE_KEY = 'nova_mock_db_v10';
const MAX_LOG_ENTRIES = 200;
const MINUTES_PER_DAY = 1440;

const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60000).toISOString();
const daysFromNow = (days) => minutesFromNow(days * MINUTES_PER_DAY);
const dateFromToday = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateString(date);
};

function buildSeed() {
  const currentMonday = getWeekStart();
  const nextMonday = addDays(currentMonday, 7);
  const pastMonday = addDays(currentMonday, -7);

  const user = (id, code, firstName, lastName, email, role, isActive = true, nationalId = null) => ({
    id, code, firstName, lastName, email, role, isActive, nationalId, createdAt: daysFromNow(-40 + id),
  });
  const agenda = (id, teacherId, period, startDate, endDate, isPublished) => ({
    id,
    teacherId,
    period,
    startDate,
    endDate,
    isPublished,
    notifiedAt: isPublished ? daysFromNow(-2) : null,
    createdAt: daysFromNow(-5),
    updatedAt: daysFromNow(-2),
  });
  const cell = (id, agendaId, date, blockNumber, blockSpan, groupId, subjectId, activityType, description) => ({
    id, agendaId, date, blockNumber, blockSpan, groupId, subjectId, activityType, description,
  });
  const classSlot = (teacherId, dayOfWeek, blockNumber, groupId, subjectId) => ({
    teacherId, dayOfWeek, blockNumber, groupId, subjectId,
  });
  const auditEntry = (id, usuarioId, accion, tablaAfectada, descripcion, days) => ({
    id, usuarioId, accion, tablaAfectada, registroId: null, descripcion, fecha: daysFromNow(-days),
  });

  return {
    config: { escuela: 'C.E.B.G. Aminta Martínez' },
    users: [
      user(1, 'SA-001', 'Laura', 'Mendoza', 'superadmin@nova.edu', 'SUPERADMIN'),
      user(2, 'ADM-001', 'Carlos', 'Rojas', 'admin@nova.edu', 'ADMIN'),
      user(3, 'ADM-002', 'Marta', 'Quintero', 'marta.quintero@nova.edu', 'ADMIN'),
      user(4, 'DOC-001', 'Andrés', 'Villarreal', 'andres.villarreal@nova.edu', 'TEACHER', true, '8-700-101' ),
      user(5, 'DOC-002', 'Sofía', 'Castillo', 'sofia.castillo@nova.edu', 'TEACHER', true, '8-700-102'  ),
      user(6, 'DOC-003', 'Ricardo', 'Batista', 'ricardo.batista@nova.edu', 'TEACHER', true, '8-700-103' ),
      user(7, 'EST-001', 'Valentina', 'Pérez', 'valentina.perez@nova.edu', 'STUDENT', true, '8-1024-512'),
      user(8, 'EST-002', 'Mateo', 'Gómez', 'mateo.gomez@nova.edu', 'STUDENT', true, '8-1019-284'),
      user(9, 'EST-003', 'Isabella', 'Chen', 'isabella.chen@nova.edu', 'STUDENT', true, '8-1015-903'),
      user(10, 'EST-004', 'Daniel', 'Herrera', 'daniel.herrera@nova.edu', 'STUDENT', true, '8-1021-337'),
      user(11, 'EST-005', 'Camila', 'Araúz', 'camila.arauz@nova.edu', 'STUDENT', true, '8-998-1402'),
      user(12, 'EST-006', 'Gabriel', 'Ortiz', 'gabriel.ortiz@nova.edu', 'STUDENT', false, '8-1002-719'),
    ],
   

    groups: [
      { id: 1, grade: '10', section: 'A', name: '10°A', isActive: true },
      { id: 2, grade: '10', section: 'B', name: '10°B', isActive: true },
      { id: 3, grade: '11', section: 'A', name: '11°A', isActive: true },
    ],
    subjects: [
      { id: 1, name: 'Matemáticas', isActive: true },
      { id: 2, name: 'Español', isActive: true },
      { id: 3, name: 'Ciencias naturales', isActive: true },
      { id: 4, name: 'Inglés', isActive: true },
      { id: 5, name: 'Historia', isActive: false },
    ],
    teacherGroups: [
      { teacherId: 4, groupId: 1 }, { teacherId: 4, groupId: 2 },
      { teacherId: 5, groupId: 2 }, { teacherId: 5, groupId: 3 },
      { teacherId: 6, groupId: 1 }, { teacherId: 6, groupId: 3 },
    ],
    teacherSubjects: [
      { teacherId: 4, subjectId: 1 },
      { teacherId: 5, subjectId: 2 }, { teacherId: 5, subjectId: 3 },
      { teacherId: 6, subjectId: 4 },
    ],
    studentGroups: [
      { studentId: 7, groupId: 1 }, { studentId: 8, groupId: 1 },
      { studentId: 9, groupId: 2 }, { studentId: 10, groupId: 2 },
      { studentId: 11, groupId: 3 }, { studentId: 12, groupId: 3 },
    ],

    agendas: [
      agenda(1, 4, 'WEEKLY', currentMonday, addDays(currentMonday, 4), true),
      agenda(2, 5, 'WEEKLY', currentMonday, addDays(currentMonday, 4), true),
      agenda(3, 6, 'WEEKLY', currentMonday, addDays(currentMonday, 4), true),
      agenda(4, 4, 'WEEKLY', nextMonday, addDays(nextMonday, 4), false),
      agenda(5, 4, 'WEEKLY', pastMonday, addDays(pastMonday, 4), true),
    ],
    agendaCells: [
      cell(1, 1, currentMonday, 1, 2, 1, 1, 'MATERIALS', 'Repaso de ecuaciones lineales (bloque doble).'),
      cell(2, 1, addDays(currentMonday, 2), 2, 1, 1, 1, 'PRACTICE', 'Taller en parejas sobre sistemas 2x2.'),
      cell(3, 1, addDays(currentMonday, 4), 2, 1, 1, 1, 'EXERCISE', 'Quiz corto de 20 minutos.'),
      cell(4, 1, addDays(currentMonday, 1), 3, 1, 2, 1, 'EXERCISE', 'Guía de problemas de aplicación.'),
      cell(5, 2, currentMonday, 1, 1, 2, 2, 'MATERIALS', 'Lectura del cuento asignado y resumen.'),
      cell(6, 2, addDays(currentMonday, 1), 2, 1, 3, 2, 'PRACTICE', 'Debate en clase sobre el final.'),
      cell(7, 3, currentMonday, 4, 1, 1, 4, 'PRACTICE', 'Práctica oral: presentación personal de 2 minutos.'),
      cell(8, 4, nextMonday, 1, 2, 1, 1, 'OTHER', 'Introducción a funciones lineales.'),
      cell(9, 5, pastMonday, 1, 2, 1, 1, 'MATERIALS', 'Repaso general de la unidad anterior.'),
    ],
    agendaGroupNotes: [
      { agendaId: 1, groupId: 1, note: 'Traer calculadora y cuaderno cuadriculado.' },
      { agendaId: 2, groupId: 3, note: 'Entregar el resumen firmado al inicio de la clase.' },
      { agendaId: 4, groupId: 1, note: 'Borrador pendiente de revisar.' },
    ],
    scheduleBlocks: [
      classSlot(4, 1, 1, 1, 1), classSlot(4, 1, 2, 1, 1), classSlot(4, 1, 3, 2, 1),
      classSlot(4, 2, 1, 1, 1), classSlot(4, 2, 3, 2, 1),
      classSlot(4, 3, 2, 1, 1), classSlot(4, 3, 4, 2, 1),
      classSlot(4, 4, 1, 2, 1), classSlot(4, 4, 3, 1, 1),
      classSlot(4, 5, 2, 1, 1), classSlot(4, 5, 5, 2, 1),
      classSlot(5, 1, 1, 2, 2), classSlot(5, 1, 3, 3, 3),
      classSlot(5, 2, 2, 3, 2), classSlot(5, 2, 4, 2, 3),
      classSlot(5, 3, 1, 3, 2), classSlot(5, 4, 2, 2, 2),
      classSlot(5, 4, 5, 3, 3), classSlot(5, 5, 1, 2, 3),
      classSlot(6, 1, 4, 1, 4), classSlot(6, 2, 3, 3, 4),
      classSlot(6, 3, 3, 1, 4), classSlot(6, 4, 4, 3, 4),
      classSlot(6, 5, 3, 1, 4), classSlot(6, 5, 6, 3, 4),
    ],

    announcementReads: [],
    announcements: [
      { id: 1, audience: 'ALL', authorId: 2, title: 'Reunión de padres de familia', content: 'La reunión del segundo trimestre será el viernes a las 6:00 p. m. en el auditorio.', isPublished: true, createdAt: daysFromNow(-4), publishedAt: daysFromNow(-4), expiresAt: null },
      { id: 2, audience: 'ALL', authorId: 2, title: 'Feria de ciencias', content: 'Las inscripciones de proyectos abren la próxima semana.', isPublished: false, createdAt: daysFromNow(-1), publishedAt: null, expiresAt: null },
      { id: 3, audience: 'ALL', authorId: 3, title: 'Jornada de limpieza', content: 'La jornada ya se realizó. Gracias a todos por participar.', isPublished: true, createdAt: daysFromNow(-10), publishedAt: daysFromNow(-10), expiresAt: dateFromToday(-2) },
      { id: 4, audience: 'ALL', authorId: 2, title: 'Uniforme de educación física', content: 'A partir del lunes se usará el uniforme completo en las clases de educación física.\nGracias por su colaboración.', isPublished: true, createdAt: daysFromNow(-1), publishedAt: daysFromNow(-1), expiresAt: dateFromToday(10) },
    ],
    conversations: [
      { id: 1, createdAt: minutesFromNow(-180), updatedAt: minutesFromNow(-149) },
      { id: 2, createdAt: daysFromNow(-1), updatedAt: daysFromNow(-1) },
    ],
    conversationParticipants: [
      { conversationId: 1, userId: 4 }, { conversationId: 1, userId: 7 },
      { conversationId: 2, userId: 4 }, { conversationId: 2, userId: 5 },
    ],
    messages: [
      { id: 1, conversationId: 1, senderId: 7, content: 'Profesor Villarreal, ¿el quiz del viernes incluye el tema de hoy?', createdAt: minutesFromNow(-180) },
      { id: 2, conversationId: 1, senderId: 4, content: 'Hola Valentina. No, el quiz cubre solo ecuaciones lineales.', createdAt: minutesFromNow(-150) },
      { id: 3, conversationId: 1, senderId: 4, content: 'Revisa también los ejercicios del 5 al 10 de la guía.', createdAt: minutesFromNow(-149) },
      { id: 4, conversationId: 2, senderId: 5, content: 'Andrés, ¿coordinamos la feria de ciencias con 10°B?', createdAt: daysFromNow(-1) },
    ],
    messageReads: [
      { messageId: 1, userId: 4, readAt: minutesFromNow(-170) },
      { messageId: 2, userId: 7, readAt: minutesFromNow(-140) },
      { messageId: 3, userId: 7, readAt: null },
      { messageId: 4, userId: 4, readAt: null },
    ],
    notificaciones: [
      { id: 1, usuarioId: 7, tipo: 'AGENDA', titulo: 'Nueva agenda de Matemáticas', mensaje: 'Andrés Villarreal publicó una agenda semanal.', leida: false, createdAt: daysFromNow(-1) },
      { id: 2, usuarioId: 7, tipo: 'ANUNCIO', titulo: 'Reunión de padres de familia', mensaje: 'Hay un nuevo anuncio en el portal.', leida: true, createdAt: daysFromNow(-4) },
      { id: 3, usuarioId: 7, tipo: 'ANUNCIO', titulo: 'Uniforme de educación física', mensaje: 'Hay un nuevo anuncio en el portal.', leida: false, createdAt: daysFromNow(-1) },
      { id: 4, usuarioId: 4, tipo: 'ANUNCIO', titulo: 'Uniforme de educación física', mensaje: 'Hay un nuevo anuncio en el portal.', leida: false, createdAt: daysFromNow(-1) },
    ],
    bitacora: [
      auditEntry(5, 2, 'CREAR', 'anuncios', 'anuncio: Feria de ciencias', 1),
      auditEntry(4, 2, 'DESACTIVAR', 'usuarios', 'estudiante: Gabriel Ortiz', 1.5),
      auditEntry(3, 1, 'CREAR', 'usuarios', 'administrador: Marta Quintero', 2),
      auditEntry(2, 2, 'EDITAR', 'usuarios', 'docente: Sofía Castillo', 3),
      auditEntry(1, 2, 'CREAR', 'anuncios', 'anuncio: Reunión de padres de familia', 4),
    ],
  };
}

function loadDb() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (stored?.users && stored?.announcements && stored?.messageReads && stored?.agendaCells && stored?.scheduleBlocks) {
      return stored;
    }
  } catch {
    /* no previous data, or storage unavailable */
  }
  return buildSeed();
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    /* storage unavailable */
  }
}

export const db = loadDb();

const listeners = new Set();
let version = 0;

export const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getVersion = () => version;

export function commit() {
  persist();
  version += 1;
  listeners.forEach((listener) => listener());
}

export const nextId = (table) => Math.max(0, ...db[table].map((row) => row.id)) + 1;

export function logAction(userId, accion, tablaAfectada, descripcion, registroId = null) {
  db.bitacora.unshift({
    id: nextId('bitacora'), usuarioId: userId, accion, tablaAfectada, registroId, descripcion,
    fecha: new Date().toISOString(),
  });
  db.bitacora.splice(MAX_LOG_ENTRIES);
}

export function resetDb() {
  Object.keys(db).forEach((key) => delete db[key]);
  Object.assign(db, buildSeed());
  commit();
}