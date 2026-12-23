const { Router } = require('express');
const { authenticate, authorize } = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const subjectsController = require('./subjects.controller');
const {
  subjectIdParamSchema,
  listSubjectsQuerySchema,
  saveSubjectSchema,
  subjectStatusSchema,
} = require('./subjects.schemas');

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize('ADMIN', 'SUPERADMIN', 'TEACHER'),
  validate(listSubjectsQuerySchema, 'query'),
  subjectsController.list,
);

router.post('/', authorize('ADMIN'), validate(saveSubjectSchema), subjectsController.create);

router.put(
  '/:id',
  authorize('ADMIN'),
  validate(subjectIdParamSchema, 'params'),
  validate(saveSubjectSchema),
  subjectsController.update,
);

router.patch(
  '/:id/status',
  authorize('ADMIN'),
  validate(subjectIdParamSchema, 'params'),
  validate(subjectStatusSchema),
  subjectsController.setStatus,
);

router.delete(
  '/:id',
  authorize('ADMIN'),
  validate(subjectIdParamSchema, 'params'),
  subjectsController.remove,
);

module.exports = router;
