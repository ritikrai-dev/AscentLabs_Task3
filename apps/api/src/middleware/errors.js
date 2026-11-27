import mongoose from 'mongoose';
import multer from 'multer';
import { AppError } from '../lib/AppError.js';

export function notFound(_req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', 'The requested resource was not found.'));
}

export function errorHandler(error, req, res, _next) {
  let status = error.status || 500;
  let code = error.code || 'INTERNAL_ERROR';
  let message = status >= 500 ? 'An unexpected error occurred.' : error.message;
  let details;

  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Please check the submitted information.';
  } else if (error?.code === 11000) {
    status = 409;
    code = 'CONFLICT';
    message = 'A record with those details already exists.';
  } else if (error instanceof multer.MulterError) {
    status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    code = error.code === 'LIMIT_FILE_SIZE' ? 'UPLOAD_TOO_LARGE' : 'INVALID_UPLOAD';
    message = error.code === 'LIMIT_FILE_SIZE' ? 'The image exceeds the 5 MB limit.' : 'The image upload could not be accepted.';
  } else if (error?.code === 'UNSUPPORTED_IMAGE') {
    status = 415;
    code = 'UNSUPPORTED_IMAGE';
    message = 'Upload a valid JPEG, PNG, or WebP image.';
  }

  if (status >= 500) req.log?.error({ errorName: error.name, code: error.code });
  if (error?.details) details = error.details;
  const payload = { data: null, error: { code, message, ...(details ? { details } : {}) } };
  return res.status(status).json(payload);
}
