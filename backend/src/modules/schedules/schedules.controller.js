const schedulesService = require('./schedules.service');

async function getByTeacher(req, res, next) {
  try {
    const data = await schedulesService.getTeacherSchedule(req.user, req.params.teacherId);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

async function getByGroup(req, res, next) {
  try {
    const data = await schedulesService.getGroupSchedule(req.params.groupId);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

async function replaceByTeacher(req, res, next) {
  try {
    const data = await schedulesService.replaceTeacherSchedule(req.user.id, req.params.teacherId, req.body.blocks);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

async function getMine(req, res, next) {
  try {
    const data = await schedulesService.getMySchedule(req.user);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getByTeacher,
  getByGroup,
  replaceByTeacher,
  getMine,
};
