import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../errors/AppError.js";

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    paymentStatus: user.paymentStatus
  };
}

export function createAuthService(userRepository) {
  function issueToken(user) {
    return jwt.sign(
      { sub: user.id },
      env.JWT_SECRET,
      {
        algorithm: "HS256",
        expiresIn: env.JWT_EXPIRES_IN,
        issuer: "techlearn-placement-sprint-api",
        audience: "techlearn-placement-sprint-client"
      }
    );
  }

  return {
    async register(email, password) {
      if (userRepository.findByEmail(email)) {
        throw new AppError(409, "EMAIL_ALREADY_REGISTERED", "An account with this email already exists");
      }

      const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
      const user = userRepository.create({
        id: randomUUID(),
        email,
        passwordHash
      });

      return {
        user: publicUser(user),
        token: issueToken(user)
      };
    },
    async login(email, password) {
      const user = userRepository.findByEmail(email);
      const passwordMatches = user
        ? await bcrypt.compare(password, user.passwordHash)
        : await bcrypt.compare(password, "$2b$12$C6UzMDM.H6dfI/f/IKxGhuJHzVpyGwzA0Gwxi2lPe4hxvn96b0E72");

      if (!user || !passwordMatches) {
        throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
      }

      return {
        user: publicUser(user),
        token: issueToken(user)
      };
    }
  };
}
