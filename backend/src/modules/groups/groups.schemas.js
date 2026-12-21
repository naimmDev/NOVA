const { z } = require('zod');

const groupIdParamSchema = z.object({
  id: z.coerce.number().int().positive('ID de grupo no válido.'),
});

const listGroupsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  search: z.string().trim().optional().default(''),
  isActive: z.enum(['true', 'false']).optional(),
  all: z.enum(['true', 'false']).optional(),
});

const saveGroupSchema = z.object({
  grade: z.string().trim().min(1, 'Indica el grado del grupo.').max(15, 'El grado admite hasta 15 caracteres.'),
  section: z
    .string()
    .trim()
    .min(1, 'Indica la sección del grupo.')
    .max(10, 'La sección admite hasta 10 caracteres.')
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().max(30, 'El nombre admite hasta 30 caracteres.').optional(),
  isActive: z.boolean().default(true),
});

const groupStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'Indica el estado isActive.' }),
});

module.exports = {
  groupIdParamSchema,
  listGroupsQuerySchema,
  saveGroupSchema,
  groupStatusSchema,
};
