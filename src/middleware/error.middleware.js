import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export function errorHandler(error, req, res, _next) {
  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  const code = error.code ?? 'INTERNAL_SERVER_ERROR';
  if (statusCode >= 500) logger.error({ err: error, method: req.method, path: req.originalUrl }, 'Request failed');
  else logger.warn({ code, statusCode, method: req.method, path: req.originalUrl }, 'Request rejected');

  const body = {
    success: false,
    error: {
      code,
      message: statusCode === 500 && env.NODE_ENV === 'production' ? 'An unexpected server error occurred.' : error.message
    }
  };
  if (error.details && env.NODE_ENV !== 'production') body.error.details = error.details;
  res.status(statusCode).json(body);
}
