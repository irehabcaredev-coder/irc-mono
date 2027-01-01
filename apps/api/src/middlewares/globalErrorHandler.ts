import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError';
import { INTERNAL_SERVER_ERROR } from '../utils/httpStatusCodes';
import { errorForLog } from '../utils/logSafe';

const globalErrorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  err.statusCode = err.statusCode || INTERNAL_SERVER_ERROR;
  err.status = err.status || 'error';

  if (process.env.NODE_ENV === 'development') {
    res.status(err.statusCode).json({
      status: err.status,
      error: err,
      message: err.message,
      code: err.code,
      stack: err.stack,
    });
  } else {
    // Production: don't leak stack traces. A 500 is a fault of ours, and its message often carries the database's own
    // words (table names, values), so it goes to the log and the person gets a plain sentence.
    if (err.isOperational && err.statusCode !== INTERNAL_SERVER_ERROR) {
      res.status(err.statusCode).json({
        status: err.status,
        message: err.message,
        code: err.code,
      });
    } else {
      console.error('ERROR 💥', errorForLog(err));
      res.status(500).json({
        status: 'error',
        message: 'Something went wrong on our side. Please try again.',
      });
    }
  }
};

export default globalErrorHandler;
