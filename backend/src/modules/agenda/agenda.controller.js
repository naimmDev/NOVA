const agendaService = require('./agenda.service');

async function getOverview(req, res, next) {
  try {
    const data = await agendaService.getTeacherAgendasOverview(req.user.id, req.query);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

async function getTeacherWeek(req, res, next) {
  try {
    const data = await agendaService.getTeacherWeek(req.user.id, req.query);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

async function saveTeacherWeek(req, res, next) {
  try {
    const data = await agendaService.saveTeacherWeek(req.user, req.body);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

async function getStudentWeek(req, res, next) {
  try {
    const data = await agendaService.getStudentWeek(req.user.id, req.query);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOverview,
  getTeacherWeek,
  saveTeacherWeek,
  getStudentWeek,
};
