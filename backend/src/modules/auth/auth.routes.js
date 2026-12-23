const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { authenticate, authorize } = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const authController = require('./auth.controller');
const { loginSchema, changePasswordSchema } = require('./auth.schemas');

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos de inicio de sesión. Espera unos minutos e intenta de nuevo.' },
});

router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.get('/me', authenticate, authController.me);
router.post('/logout', authController.logout);
router.post(
  '/change-password',
  authenticate,
  authorize('SUPERADMIN', 'ADMIN', 'TEACHER'),
  validate(changePasswordSchema),
  authController.changePassword,
);

module.exports = router;
