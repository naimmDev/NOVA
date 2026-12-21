const { Router } = require('express');
const { authenticate, authorize } = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const authController = require('./auth.controller');
const { updateProfileSchema } = require('./auth.schemas');

const router = Router();

// Students have strictly read-only profiles (D-08)
router.patch(
  '/',
  authenticate,
  authorize('SUPERADMIN', 'ADMIN', 'TEACHER'),
  validate(updateProfileSchema),
  authController.updateProfile,
);

module.exports = router;
