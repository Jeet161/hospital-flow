export type ErrorCode =
  | "VALIDATION_ERROR"
  | "AUTH_ERROR"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RULE_VIOLATION"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(message: string, code: ErrorCode, statusCode: number, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  static validation(message = "Invalid input data", details?: unknown): AppError {
    return new AppError(message, "VALIDATION_ERROR", 400, details);
  }

  static auth(message = "Authentication required"): AppError {
    return new AppError(message, "AUTH_ERROR", 401);
  }

  static forbidden(message = "Access denied"): AppError {
    return new AppError(message, "FORBIDDEN", 403);
  }

  static notFound(message = "Resource not found"): AppError {
    return new AppError(message, "NOT_FOUND", 404);
  }

  static conflict(message = "Conflict occurred", details?: unknown): AppError {
    return new AppError(message, "CONFLICT", 409, details);
  }

  static ruleViolation(message: string, details?: unknown): AppError {
    return new AppError(message, "RULE_VIOLATION", 409, details);
  }

  static rateLimited(message = "Too many requests. Please try again later."): AppError {
    return new AppError(message, "RATE_LIMITED", 429);
  }

  static internal(message = "An unexpected error occurred"): AppError {
    return new AppError(message, "INTERNAL_ERROR", 500);
  }
}
