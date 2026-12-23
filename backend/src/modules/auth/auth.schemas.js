const { z } = require('zod');

const loginSchema = z.object({
  email: z.string().trim().email('Escribe un correo válido.').transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Escribe tu contraseña.'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Escribe tu contraseña actual.'),
  newPassword: z.string().min(8, 'La nueva contraseña debe tener al menos 8 caracteres.'),
});

const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1, 'Completa el nombre.').max(60, 'El nombre admite hasta 60 caracteres.'),
  lastName: z.string().trim().min(1, 'Completa el apellido.').max(60, 'El apellido admite hasta 60 caracteres.'),
  updatedAt: z.string().datetime({ message: 'Falta la marca de actualización (updatedAt).' }),
});

module.exports = {
  loginSchema,
  changePasswordSchema,
  updateProfileSchema,
};
