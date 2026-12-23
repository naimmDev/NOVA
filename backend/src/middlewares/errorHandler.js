const { ZodError } = require('zod');
const env = require('../config/env');
const AppError = require('../utils/appError');

function notFoundHandler(_req, _res, next) {
  next(new AppError(404, 'Ruta no encontrada.'));
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({ error: err.issues[0]?.message || 'Datos inválidos.' });
  }

  // Prisma known request errors
  if (err?.code === 'P2002') {
    return res.status(409).json({ error: 'Ya existe un registro con esos datos.' });
  }
  if (err?.code === 'P2025') {
    return res.status(404).json({ error: 'No se encontró el registro solicitado.' });
  }
  if (err?.code === 'P2003') {
    return res.status(400).json({ error: 'No se puede completar la operación por referencias activas.' });
  }

  if (env.NODE_ENV !== 'production') {
    console.error('Unhandled error:', err);
  }

  return res.status(500).json({ error: 'Ocurrió un error interno en el servidor.' });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
