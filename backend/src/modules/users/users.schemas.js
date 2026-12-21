const { z } = require('zod');

const userIdParamSchema = z.object({
  id: z.coerce.number().int().positive('ID de usuario no válido.'),
});

const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
  search: z.string().trim().optional().default(''),
  role: z.enum(['SUPERADMIN', 'ADMIN', 'TEACHER', 'STUDENT']).optional(),
  isActive: z.enum(['true', 'false']).optional(),
  groupId: z.coerce.number().int().positive().optional(),
});

const createUserSchema = z.object({
  role: z.enum(['ADMIN', 'TEACHER', 'STUDENT'], { required_error: 'Indica el rol del usuario.' }),
  nationalId: z
    .string()
    .trim()
    .max(30, 'La cédula admite hasta 30 caracteres.')
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  firstName: z.string().trim().min(1, 'Completa el nombre.').max(60, 'El nombre admite hasta 60 caracteres.'),
  lastName: z.string().trim().min(1, 'Completa el apellido.').max(60, 'El apellido admite hasta 60 caracteres.'),
  email: z
    .string()
    .trim()
    .email('Escribe un correo válido.')
    .transform((v) => v.toLowerCase()),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').optional(),
  groupIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  subjectIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

const updateUserSchema = z.object({
  nationalId: z
    .string()
    .trim()
    .max(30, 'La cédula admite hasta 30 caracteres.')
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  firstName: z.string().trim().min(1, 'Completa el nombre.').max(60, 'El nombre admite hasta 60 caracteres.'),
  lastName: z.string().trim().min(1, 'Completa el apellido.').max(60, 'El apellido admite hasta 60 caracteres.'),
  email: z
    .string()
    .trim()
    .email('Escribe un correo válido.')
    .transform((v) => v.toLowerCase()),
  password: z
    .string()
    .optional()
    .transform((v) => (v === '' ? undefined : v))
    .refine((v) => v === undefined || v.length >= 8, 'La contraseña debe tener al menos 8 caracteres.'),
  groupIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  subjectIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  isActive: z.boolean().optional().default(true),
  updatedAt: z.string().datetime({ message: 'Falta la marca de actualización (updatedAt).' }),
});

const userStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'Indica el estado isActive.' }),
  updatedAt: z.string().datetime({ message: 'Falta la marca de actualización (updatedAt).' }),
});

const resetPasswordSchema = z.object({
  newPassword: z
    .string()
    .optional()
    .transform((v) => (v === '' ? undefined : v))
    .refine((v) => v === undefined || v.length >= 8, 'La contraseña debe tener al menos 8 caracteres.'),
});

module.exports = {
  userIdParamSchema,
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
  userStatusSchema,
  resetPasswordSchema,
};
