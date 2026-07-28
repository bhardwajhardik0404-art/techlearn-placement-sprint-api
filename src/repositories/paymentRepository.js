function mapPayment(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    userId: row.user_id,
    provider: row.provider,
    reference: row.reference,
    amountCents: row.amount_cents,
    currency: row.currency,
    providerStatus: row.provider_status,
    verificationStatus: row.verification_status,
    verifiedAt: row.verified_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function createPaymentRepository(database) {
  const findOwnedPaymentStatement = database.prepare(`
    SELECT *
    FROM payments
    WHERE reference = ? AND user_id = ?
  `);

  const updateVerificationStatement = database.prepare(`
    UPDATE payments
    SET
      verification_status = @verificationStatus,
      verified_at = CASE
        WHEN @verificationStatus = 'verified' AND verified_at IS NOT NULL THEN verified_at
        WHEN @verificationStatus = 'verified' THEN CURRENT_TIMESTAMP
        ELSE NULL
      END,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = @paymentId
  `);

  const findByIdStatement = database.prepare("SELECT * FROM payments WHERE id = ?");
  const hasVerifiedCompletedPaymentStatement = database.prepare(`
    SELECT 1
    FROM payments
    WHERE user_id = ? AND provider_status = 'completed' AND verification_status = 'verified'
    LIMIT 1
  `);

  return {
    findOwnedPayment(reference, userId) {
      return mapPayment(findOwnedPaymentStatement.get(reference, userId));
    },
    updateVerification(paymentId, verificationStatus) {
      updateVerificationStatement.run({ paymentId, verificationStatus });
      return mapPayment(findByIdStatement.get(paymentId));
    },
    hasVerifiedCompletedPayment(userId) {
      return Boolean(hasVerifiedCompletedPaymentStatement.get(userId));
    }
  };
}
