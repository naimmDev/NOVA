const { Router } = require('express');
const { authenticate, authorize } = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const usersController = require('./users.controller');
const {
  userIdParamSchema,
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
  userStatusSchema,
  resetPasswordSchema,
} = require('./users.schemas');

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize('SUPERADMIN', 'ADMIN'),
  validate(listUsersQuerySchema, 'query'),
  usersController.list,
);

router.post(
  '/',
  authorize('SUPERADMIN', 'ADMIN'),
  validate(createUserSchema),
  usersController.create,
);

router.put(
  '/:id',
  authorize('SUPERADMIN', 'ADMIN'),
  validate(userIdParamSchema, 'params'),
  validate(updateUserSchema),
  usersController.update,
);

router.patch(
  '/:id/status',
  authorize('SUPERADMIN', 'ADMIN'),
  validate(userIdParamSchema, 'params'),
  validate(userStatusSchema),
  usersController.setStatus,
);

router.post(
  '/:id/reset-password',
  authorize('SUPERADMIN', 'ADMIN'),
  validate(userIdParamSchema, 'params'),
  validate(resetPasswordSchema),
  usersController.resetPassword,
);

module.exports = router;
