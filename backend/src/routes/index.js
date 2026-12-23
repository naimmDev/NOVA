const { Router } = require('express');
const prisma = require('../config/prisma');
const authRoutes = require('../modules/auth/auth.routes');
const profileRoutes = require('../modules/auth/profile.routes');
const groupsRoutes = require('../modules/groups/groups.routes');
const subjectsRoutes = require('../modules/subjects/subjects.routes');
const usersRoutes = require('../modules/users/users.routes');
const schedulesRoutes = require('../modules/schedules/schedules.routes');
const agendaRoutes = require('../modules/agenda/agenda.routes');

const router = Router();

router.get('/health', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ ok: true, database: 'connected' });
  } catch (err) {
    next(err);
  }
});

router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/groups', groupsRoutes);
router.use('/subjects', subjectsRoutes);
router.use('/users', usersRoutes);
router.use('/schedules', schedulesRoutes);
router.use('/agendas', agendaRoutes);

module.exports = router;
