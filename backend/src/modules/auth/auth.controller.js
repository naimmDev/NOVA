const env = require('../../config/env');
const authService = require('./auth.service');

const COOKIE_MAX_AGE_MS = 8 * 60 * 60 * 1000;

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/',
  };
}

async function login(req, res, next) {
  try {
    const { token, user } = await authService.login(req.body);
    res.cookie(env.COOKIE_NAME, token, getCookieOptions());
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const user = await authService.getCurrentUser(req.user);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

function logout(_req, res) {
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
  res.status(200).json({ ok: true });
}

async function changePassword(req, res, next) {
  try {
    const result = await authService.changePassword(req.user.id, req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const user = await authService.updateProfile(req.user.id, req.body);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  login,
  me,
  logout,
  changePassword,
  updateProfile,
};
