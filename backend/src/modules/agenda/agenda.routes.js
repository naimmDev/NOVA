const { Router } = require('express');
const { authenticate, authorize } = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const agendaController = require('./agenda.controller');
const {
  overviewQuerySchema,
  teacherWeekQuerySchema,
  studentWeekQuerySchema,
  saveTeacherWeekSchema,
} = require('./agenda.schemas');

const router = Router();

router.use(authenticate);

router.get(
  '/overview',
  authorize('TEACHER'),
  validate(overviewQuerySchema, 'query'),
  agendaController.getOverview,
);

router.get(
  '/week',
  authorize('TEACHER'),
  validate(teacherWeekQuerySchema, 'query'),
  agendaController.getTeacherWeek,
);

router.put(
  '/week',
  authorize('TEACHER'),
  validate(saveTeacherWeekSchema),
  agendaController.saveTeacherWeek,
);

router.get(
  '/student/week',
  authorize('STUDENT'),
  validate(studentWeekQuerySchema, 'query'),
  agendaController.getStudentWeek,
);

module.exports = router;
