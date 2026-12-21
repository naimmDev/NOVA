const { z } = require('zod');

const teacherIdParamSchema = z.object({
  teacherId: z.coerce.number().int().positive('ID de docente no válido.'),
});

const groupIdParamSchema = z.object({
  groupId: z.coerce.number().int().positive('ID de grupo no válido.'),
});

const scheduleBlockInputSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(1, 'El día debe estar entre 1 y 5.').max(5, 'El día debe estar entre 1 y 5.'),
  blockNumber: z.coerce.number().int().min(1, 'El bloque debe estar entre 1 y 8.').max(8, 'El bloque debe estar entre 1 y 8.'),
  groupId: z.coerce.number().int().positive('ID de grupo no válido.'),
  subjectId: z.coerce.number().int().positive('ID de asignatura no válido.'),
});

const replaceTeacherScheduleSchema = z.object({
  blocks: z.array(scheduleBlockInputSchema),
});

module.exports = {
  teacherIdParamSchema,
  groupIdParamSchema,
  replaceTeacherScheduleSchema,
};
