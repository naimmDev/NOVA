const { z } = require('zod');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const overviewQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const teacherWeekQuerySchema = z.object({
  startDate: z.string().regex(DATE_REGEX, 'Formato de fecha inválido (YYYY-MM-DD).').optional(),
  period: z.enum(['WEEKLY', 'BIWEEKLY']).default('WEEKLY'),
});

const studentWeekQuerySchema = z.object({
  startDate: z.string().regex(DATE_REGEX, 'Formato de fecha inválido (YYYY-MM-DD).').optional(),
});

const agendaCellInputSchema = z.object({
  date: z.string().regex(DATE_REGEX, 'Formato de fecha de celda inválido (YYYY-MM-DD).'),
  blockNumber: z.coerce.number().int().min(1).max(8),
  blockSpan: z.coerce.number().int().min(1).max(2).default(1),
  groupId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  activityType: z.enum(['MATERIALS', 'EXERCISE', 'PRACTICE', 'OTHER']),
  description: z.string().trim().min(1, 'La descripción de la celda no puede estar vacía.').max(500),
});

const agendaNoteInputSchema = z.object({
  groupId: z.coerce.number().int().positive(),
  note: z.string().trim().max(500).default(''),
});

const saveTeacherWeekSchema = z.object({
  period: z.enum(['WEEKLY', 'BIWEEKLY']),
  startDate: z.string().regex(DATE_REGEX, 'Formato de fecha de inicio inválido (YYYY-MM-DD).'),
  endDate: z.string().regex(DATE_REGEX, 'Formato de fecha de fin inválido (YYYY-MM-DD).'),
  isPublished: z.boolean(),
  updatedAt: z.string().datetime().nullable().optional(),
  cells: z.array(agendaCellInputSchema).default([]),
  notes: z.array(agendaNoteInputSchema).default([]),
});

module.exports = {
  overviewQuerySchema,
  teacherWeekQuerySchema,
  studentWeekQuerySchema,
  saveTeacherWeekSchema,
};
