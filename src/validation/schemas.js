import { z } from "zod";

const emptyObject = z.object({}).strict();

const email = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());

const password = z
  .string()
  .min(8)
  .max(72)
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[0-9]/, "Password must contain a number")
  .regex(/[^A-Za-z0-9]/, "Password must contain a special character");

export const registerSchema = z.object({
  body: z.object({
    email,
    password
  }).strict(),
  params: emptyObject,
  query: emptyObject
});

export const loginSchema = z.object({
  body: z.object({
    email,
    password: z.string().min(1).max(72)
  }).strict(),
  params: emptyObject,
  query: emptyObject
});

export const paymentVerificationSchema = z.object({
  body: z.object({
    paymentReference: z.string().trim().min(8).max(100).regex(/^[A-Za-z0-9_-]+$/)
  }).strict(),
  params: emptyObject,
  query: emptyObject
});
