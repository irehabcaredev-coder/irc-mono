export class AppError extends Error {
  public statusCode: number;
  public status: string;
  public isOperational: boolean;
  // A short machine-readable reason the website can act on, e.g. GOOGLE_ACCOUNT
  public code?: string;

  constructor(message: string, statusCode: number, code?: string) {
    super(message);
    this.code = code;

    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}
