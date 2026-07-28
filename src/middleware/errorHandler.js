import { AppError } from "../errors/AppError.js";

export function notFoundHandler(req, _res, next) {
  next(new AppError(404, "ROUTE_NOT_FOUND", `Route ${req.method} ${req.originalUrl} was not found`));
}

export function errorHandler(error, req, res, _next) {
  let normalizedError = error;

  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    normalizedError = new AppError(400, "INVALID_JSON", "Request body contains invalid JSON");
  }

  if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
    normalizedError = new AppError(409, "RESOURCE_CONFLICT", "A resource with the same unique value already exists");
  }

  if (!(normalizedError instanceof AppError)) {
    normalizedError = new AppError(500, "INTERNAL_SERVER_ERROR", "An unexpected error occurred");
  }

  const errorBody = {
    code: normalizedError.code,
    message: normalizedError.message
  };

  if (normalizedError.details) {
    errorBody.details = normalizedError.details;
  }

  res.status(normalizedError.statusCode).json({
    success: false,
    error: errorBody,
    requestId: req.id
  });
}
