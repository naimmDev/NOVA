const subjectsService = require('./subjects.service');

async function list(req, res, next) {
  try {
    const data = await subjectsService.listSubjects(req.query);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const subject = await subjectsService.createSubject(req.user.id, req.body);
    res.status(201).json({ subject });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const subject = await subjectsService.updateSubject(req.user.id, req.params.id, req.body);
    res.status(200).json({ subject });
  } catch (err) {
    next(err);
  }
}

async function setStatus(req, res, next) {
  try {
    const subject = await subjectsService.setSubjectStatus(req.user.id, req.params.id, req.body.isActive);
    res.status(200).json({ subject });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const result = await subjectsService.deleteSubject(req.user.id, req.params.id);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  list,
  create,
  update,
  setStatus,
  remove,
};
