import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { loginSchema, registerSchema } from "../validation/schemas.js";

export function createAuthRoutes(authService, authRateLimiter) {
  const router = Router();

  router.post("/register", authRateLimiter, validate(registerSchema), async (req, res) => {
    const { email, password } = req.validated.body;
    const result = await authService.register(email, password);

    res.status(201).json({
      success: true,
      data: result
    });
  });

  router.post("/login", authRateLimiter, validate(loginSchema), async (req, res) => {
    const { email, password } = req.validated.body;
    const result = await authService.login(email, password);

    res.status(200).json({
      success: true,
      data: result
    });
  });

  return router;
}
