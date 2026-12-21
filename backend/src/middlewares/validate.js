const AppError = require('../utils/appError');

/**
 * Validates `req[target]` against a Zod schema and replaces it with parsed data.
 */
function validate(schema, target = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      return next(new AppError(400, firstIssue?.message || 'Datos de entrada no válidos.'));
    }
    if (target === 'query') {
      // Express 5 defines req.query as a read-only getter on the prototype
      Object.defineProperty(req, 'query', {
        value: result.data,
        enumerable: true,
        configurable: true,
        writable: true,
      });
    } else {
      req[target] = result.data;
    }
    return next();
  };
}

module.exports = validate;
