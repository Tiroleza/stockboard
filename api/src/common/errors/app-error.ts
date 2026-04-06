/**
 * Base error class for all application-level errors (ADR-012).
 * Subclasses must be used for any domain or infrastructure error
 * so that the AllExceptionsFilter can produce standardized envelopes
 * without leaking internals to the client.
 */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 500,
    public readonly isOperational: boolean = true,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = this.constructor.name;
    // Preserve prototype chain across transpilation targets
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** 404 — resource not found */
export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    super(
      'NOT_FOUND',
      id ? `${resource} with id ${id} not found` : `${resource} not found`,
      404,
    );
  }
}

/** 409 — state conflict (e.g. duplicate record) */
export class ConflictError extends AppError {
  constructor(message: string) {
    super('CONFLICT', message, 409);
  }
}

/** 400 — request payload failed domain validation */
export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super('VALIDATION_ERROR', message, 400, true, details);
  }
}

/** 403 — authenticated but not authorised */
export class ForbiddenError extends AppError {
  constructor(message = 'Access denied') {
    super('FORBIDDEN', message, 403);
  }
}

/**
 * 502 — downstream marketplace or third-party service failure.
 * Must include serviceName, endpoint, HTTP status, and retryCount
 * in details to satisfy ADR-012 logging requirements.
 */
export class ExternalServiceError extends AppError {
  constructor(
    serviceName: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(
      'EXTERNAL_SERVICE_ERROR',
      `${serviceName}: ${message}`,
      502,
      true,
      details,
    );
  }
}
