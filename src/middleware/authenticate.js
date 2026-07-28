import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../errors/AppError.js";

function extractToken(authorizationHeader) {
  if (!authorizationHeader) {
    return null;
  }

  const [scheme, token, extra] = authorizationHeader.split(" ");

  if (scheme !== "Bearer" || !token || extra) {
    throw new AppError(401, "INVALID_AUTHORIZATION_HEADER", "Use the Bearer authentication scheme");
  }

  return token;
}

function resolveUser(token, userRepository) {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: "techlearn-placement-sprint-api",
      audience: "techlearn-placement-sprint-client"
    });

    const user = userRepository.findById(payload.sub);

    if (!user) {
      throw new Error("User not found");
    }

    return user;
  } catch {
    throw new AppError(401, "INVALID_OR_EXPIRED_TOKEN", "Authentication token is invalid or expired");
  }
}

export function createAuthenticationMiddleware(userRepository) {
  return {
    required(req, _res, next) {
      try {
        const token = extractToken(req.get("authorization"));

        if (!token) {
          throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
        }

        req.user = resolveUser(token, userRepository);
        next();
      } catch (error) {
        next(error);
      }
    },
    optional(req, _res, next) {
      try {
        const token = extractToken(req.get("authorization"));
        req.user = token ? resolveUser(token, userRepository) : null;
        next();
      } catch (error) {
        next(error);
      }
    }
  };
}
