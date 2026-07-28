import { AppError } from "../errors/AppError.js";

export function createPaymentService(database, paymentRepository, userRepository) {
  const completeVerification = database.transaction((payment, userId) => {
    const verifiedPayment = paymentRepository.updateVerification(payment.id, "verified");
    const user = userRepository.updateAccess(userId, "paid", "paid");
    return { payment: verifiedPayment, user };
  });

  const rejectVerification = database.transaction((payment, userId) => {
    paymentRepository.updateVerification(payment.id, "rejected");

    if (paymentRepository.hasVerifiedCompletedPayment(userId)) {
      userRepository.updateAccess(userId, "paid", "paid");
      return;
    }

    userRepository.updateAccess(userId, "free", "unpaid");
  });

  return {
    verify(reference, userId) {
      const payment = paymentRepository.findOwnedPayment(reference, userId);

      if (!payment) {
        throw new AppError(404, "PAYMENT_NOT_FOUND", "No payment was found for this reference and user");
      }

      if (payment.providerStatus !== "completed") {
        rejectVerification(payment, userId);
        throw new AppError(402, "PAYMENT_NOT_COMPLETED", "The payment provider has not confirmed this payment");
      }

      const result = completeVerification(payment, userId);

      return {
        reference: result.payment.reference,
        verificationStatus: result.payment.verificationStatus,
        paymentStatus: result.user.paymentStatus,
        role: result.user.role,
        verifiedAt: result.payment.verifiedAt
      };
    }
  };
}
