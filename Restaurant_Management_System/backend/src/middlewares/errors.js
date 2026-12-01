import { HttpError } from '../utils/http.js';

export function notFound(req, res, next) {
  next(new HttpError(404, 'Route not found'));
}

export function handleError(error, req, res, next) {
  if (res.headersSent) return next(error);

  let status = error.status || 500;
  let message = error.message;
  if (error.code === 11000) {
    status = 409;
    message = 'A record with that unique value already exists';
  } else if (error.name === 'ValidationError' || error.name === 'CastError') {
    status = 400;
  } else if (error.type === 'entity.parse.failed') {
    message = 'Malformed JSON body';
  }

  if (status >= 500) {
    console.error(error.name);
    message = 'Internal server error';
  }
  res.status(status).json({ success: false, message, data: null });
}
