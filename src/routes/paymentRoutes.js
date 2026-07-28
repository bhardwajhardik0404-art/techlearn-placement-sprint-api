import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { paymentVerificationSchema } from "../validation/schemas.js";

export function createPaymentRoutes(paymentService, authentication, paymentRateLimiter) {
  const router = Router();

  router.post(
    "/verify",
    paymentRateLimiter,
    authentication.required,
    validate(paymentVerificationSchema),
    (req, res) => {
      const result = paymentService.verify(req.validated.body.paymentReference, req.user.id);

      res.status(200).json({
        success: true,
        data: result
      });
    }
  );

  return router;
}
