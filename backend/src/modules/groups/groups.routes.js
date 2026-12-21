const { Router } = require('express');
const { authenticate, authorize } = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const groupsController = require('./groups.controller');
const {
  groupIdParamSchema,
  listGroupsQuerySchema,
  saveGroupSchema,
  groupStatusSchema,
} = require('./groups.schemas');

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize('ADMIN', 'SUPERADMIN', 'TEACHER'),
  validate(listGroupsQuerySchema, 'query'),
  groupsController.list,
);

router.post('/', authorize('ADMIN'), validate(saveGroupSchema), groupsController.create);

router.put(
  '/:id',
  authorize('ADMIN'),
  validate(groupIdParamSchema, 'params'),
  validate(saveGroupSchema),
  groupsController.update,
);

router.patch(
  '/:id/status',
  authorize('ADMIN'),
  validate(groupIdParamSchema, 'params'),
  validate(groupStatusSchema),
  groupsController.setStatus,
);

router.delete(
  '/:id',
  authorize('ADMIN'),
  validate(groupIdParamSchema, 'params'),
  groupsController.remove,
);

module.exports = router;
