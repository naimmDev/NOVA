const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const AppError = require('../utils/appError');

const AUTH_USER_SELECT = {
  id: true,
  code: true,
  nationalId: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
  isActive: true,
  mustChangePassword: true,
  updatedAt: true,
};

function extractToken(req) {
  const cookieToken = req.cookies?.[env.COOKIE_NAME];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

/**
 * Verifies the session cookie/JWT and attaches the active user to `req.user`.
 */
async function authenticate(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(new AppError(401, 'Debes iniciar sesión para continuar.'));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET);
    } catch {
      return next(new AppError(401, 'Tu sesión expiró o no es válida. Inicia sesión nuevamente.'));
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: AUTH_USER_SELECT,
    });

    if (!user || !user.isActive) {
      return next(new AppError(401, 'Tu cuenta no está activa o no existe.'));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Restricts route access to users whose role is in `allowedRoles`.
 */
function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Debes iniciar sesión para continuar.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'No tienes permiso para realizar esta acción.'));
    }
    return next();
  };
}

module.exports = {
  AUTH_USER_SELECT,
  authenticate,
  authorize,
};
