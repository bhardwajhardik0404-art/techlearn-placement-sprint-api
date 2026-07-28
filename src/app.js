import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { randomUUID } from "node:crypto";
import { env } from "./config/env.js";
import { createAuthenticationMiddleware } from "./middleware/authenticate.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { createPaymentRepository } from "./repositories/paymentRepository.js";
import { createResourceRepository } from "./repositories/resourceRepository.js";
import { createUserRepository } from "./repositories/userRepository.js";
import { createAuthRoutes } from "./routes/authRoutes.js";
import { createPaymentRoutes } from "./routes/paymentRoutes.js";
import { createResourceRoutes } from "./routes/resourceRoutes.js";
import { createAuthService } from "./services/authService.js";
import { createPaymentService } from "./services/paymentService.js";
import { createResourceService } from "./services/resourceService.js";

export function createApplication(database) {
  const app = express();
  const userRepository = createUserRepository(database);
  const paymentRepository = createPaymentRepository(database);
  const resourceRepository = createResourceRepository(database);
  const authentication = createAuthenticationMiddleware(userRepository);
  const authService = createAuthService(userRepository);
  const paymentService = createPaymentService(database, paymentRepository, userRepository);
  const resourceService = createResourceService(resourceRepository);

  const rateLimitHandler = (req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests. Please try again later"
      },
      requestId: req.id
    });
  };

  const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: rateLimitHandler
  });

  const paymentRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: rateLimitHandler
  });

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({
    origin: env.CORS_ORIGIN,
    methods: ["GET", "POST"],
    allowedHeaders: ["Authorization", "Content-Type"],
    maxAge: 86400
  }));
  app.use(express.json({ limit: "16kb" }));
  app.use((req, res, next) => {
    req.id = req.get("x-request-id") || randomUUID();
    res.set("x-request-id", req.id);
    next();
  });

  app.get("/health", (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: "ok"
      }
    });
  });

  app.use("/api/auth", createAuthRoutes(authService, authRateLimiter));
  app.use("/api/payment", createPaymentRoutes(paymentService, authentication, paymentRateLimiter));
  app.use("/api/resources", createResourceRoutes(resourceService, authentication));
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
