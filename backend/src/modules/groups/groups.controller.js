const groupsService = require('./groups.service');

async function list(req, res, next) {
  try {
    const data = await groupsService.listGroups(req.query);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const group = await groupsService.createGroup(req.user.id, req.body);
    res.status(201).json({ group });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const group = await groupsService.updateGroup(req.user.id, req.params.id, req.body);
    res.status(200).json({ group });
  } catch (err) {
    next(err);
  }
}

async function setStatus(req, res, next) {
  try {
    const group = await groupsService.setGroupStatus(req.user.id, req.params.id, req.body.isActive);
    res.status(200).json({ group });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const result = await groupsService.deleteGroup(req.user.id, req.params.id);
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
