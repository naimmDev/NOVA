const usersService = require('./users.service');

async function list(req, res, next) {
  try {
    const data = await usersService.listUsers(req.query);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const result = await usersService.createUser(req.user, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const user = await usersService.updateUser(req.user, req.params.id, req.body);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

async function setStatus(req, res, next) {
  try {
    const user = await usersService.setUserStatus(req.user, req.params.id, req.body);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const result = await usersService.resetUserPassword(req.user, req.params.id, req.body.newPassword);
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
  resetPassword,
};
