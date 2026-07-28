import { AppError } from "../errors/AppError.js";

export function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query
    });

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.slice(1).join("."),
        message: issue.message
      }));

      next(new AppError(400, "VALIDATION_ERROR", "Request validation failed", details));
      return;
    }

    req.validated = result.data;
    next();
  };
}
