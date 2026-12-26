import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(statusCode, code, message) {
    super(message);

    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function notFoundHandler(_req, _res, next) {
  next(
    new AppError(
      404,
      'NOT_FOUND',
      'Requested resource not found'
    )
  );
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = 500;
  let code = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected error occurred';

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed';
  } else if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Request body contains invalid JSON';
  } else if (error.type === 'entity.too.large') {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body exceeds the allowed size';
  }

  if (statusCode >= 500) {
    req.log?.error(
      {
        errorType: error.name,
        errorCode: code
      },
      'Application request failed'
    );
  }

  return res.status(statusCode).json({
    error: {
      code,
      message,
      requestId: req.id ?? null
    }
  });
}
