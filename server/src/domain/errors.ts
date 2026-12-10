/**
 * Machine-readable context for the client. It is serialised straight into the
 * response, so it must be JSON-safe and safe to expose - never a raw Error, a
 * Prisma error or a stack trace.
 */
export type ErrorDetails = Record<string, unknown> | readonly unknown[];

/**
 * Application-level error carrying an HTTP status and a stable machine-readable code.
 * The HTTP layer converts these into a consistent JSON error payload.
 */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode = 400,
    public readonly details?: ErrorDetails,
  ) {
    super(message);
    // `new.target` keeps the subclass name, so logs and stack traces say
    // ConflictError / NotFoundError instead of a generic AppError.
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super('VALIDATION_ERROR', message, 400, details);
  }
}

export class NotFoundError extends AppError {
  constructor(code: string, message: string) {
    super(code, message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(code: string, message: string, details?: ErrorDetails) {
    super(code, message, 409, details);
  }
}

export class UnprocessableError extends AppError {
  constructor(code: string, message: string, details?: ErrorDetails) {
    super(code, message, 422, details);
  }
}

export class PaymentFailedError extends AppError {
  constructor(message: string, details?: ErrorDetails) {
    super('PAYMENT_FAILED', message, 402, details);
  }
}
