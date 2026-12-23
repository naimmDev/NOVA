const { Router } = require('express');
const { authenticate, authorize } = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const schedulesController = require('./schedules.controller');
const {
  teacherIdParamSchema,
  groupIdParamSchema,
  replaceTeacherScheduleSchema,
} = require('./schedules.schemas');

const router = Router();

router.use(authenticate);

router.get('/my-schedule', authorize('TEACHER', 'STUDENT'), schedulesController.getMine);

router.get(
  '/teacher/:teacherId',
  authorize('ADMIN', 'TEACHER'),
  validate(teacherIdParamSchema, 'params'),
  schedulesController.getByTeacher,
);

router.put(
  '/teacher/:teacherId',
  authorize('ADMIN'),
  validate(teacherIdParamSchema, 'params'),
  validate(replaceTeacherScheduleSchema),
  schedulesController.replaceByTeacher,
);

router.get(
  '/group/:groupId',
  authorize('ADMIN'),
  validate(groupIdParamSchema, 'params'),
  schedulesController.getByGroup,
);

module.exports = router;
