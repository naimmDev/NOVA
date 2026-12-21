const { z } = require('zod');

const subjectIdParamSchema = z.object({
  id: z.coerce.number().int().positive('ID de asignatura no válido.'),
});

const listSubjectsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  search: z.string().trim().optional().default(''),
  isActive: z.enum(['true', 'false']).optional(),
  all: z.enum(['true', 'false']).optional(),
});

const saveSubjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Escribe el nombre de la asignatura.')
    .max(60, 'El nombre admite hasta 60 caracteres.'),
  isActive: z.boolean().default(true),
});

const subjectStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'Indica el estado isActive.' }),
});

module.exports = {
  subjectIdParamSchema,
  listSubjectsQuerySchema,
  saveSubjectSchema,
  subjectStatusSchema,
};
