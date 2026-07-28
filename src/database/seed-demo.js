import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { createDatabase } from "./connection.js";
import { migrate } from "./migrate.js";
import { seedCoreData } from "./seed.js";

const database = createDatabase(env.DATABASE_PATH);
migrate(database);
seedCoreData(database);

const passwordHash = await bcrypt.hash("TechLearn@123", env.BCRYPT_ROUNDS);

const users = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    email: "free@techlearn.demo",
    role: "free",
    paymentStatus: "unpaid"
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    email: "unpaid@techlearn.demo",
    role: "free",
    paymentStatus: "unpaid"
  },
  {
    id: "10000000-0000-4000-8000-000000000003",
    email: "paid@techlearn.demo",
    role: "paid",
    paymentStatus: "paid"
  }
];

const payments = [
  {
    id: "20000000-0000-4000-8000-000000000001",
    userId: "10000000-0000-4000-8000-000000000001",
    reference: "TL_DEMO_COMPLETED",
    providerStatus: "completed",
    verificationStatus: "unverified",
    verifiedAt: null
  },
  {
    id: "20000000-0000-4000-8000-000000000002",
    userId: "10000000-0000-4000-8000-000000000002",
    reference: "TL_DEMO_FAILED",
    providerStatus: "failed",
    verificationStatus: "unverified",
    verifiedAt: null
  },
  {
    id: "20000000-0000-4000-8000-000000000003",
    userId: "10000000-0000-4000-8000-000000000003",
    reference: "TL_DEMO_VERIFIED",
    providerStatus: "completed",
    verificationStatus: "verified",
    verifiedAt: new Date().toISOString()
  }
];

const upsertUser = database.prepare(`
  INSERT INTO users (id, email, password_hash, role_id, payment_status)
  VALUES (
    @id,
    @email,
    @passwordHash,
    (SELECT id FROM roles WHERE name = @role),
    @paymentStatus
  )
  ON CONFLICT(id) DO UPDATE SET
    email = excluded.email,
    password_hash = excluded.password_hash,
    role_id = excluded.role_id,
    payment_status = excluded.payment_status,
    updated_at = CURRENT_TIMESTAMP
`);

const upsertPayment = database.prepare(`
  INSERT INTO payments (
    id,
    user_id,
    provider,
    reference,
    amount_cents,
    currency,
    provider_status,
    verification_status,
    verified_at
  )
  VALUES (
    @id,
    @userId,
    'simulated_gateway',
    @reference,
    499900,
    'INR',
    @providerStatus,
    @verificationStatus,
    @verifiedAt
  )
  ON CONFLICT(id) DO UPDATE SET
    user_id = excluded.user_id,
    reference = excluded.reference,
    provider_status = excluded.provider_status,
    verification_status = excluded.verification_status,
    verified_at = excluded.verified_at,
    updated_at = CURRENT_TIMESTAMP
`);

const seedDemoData = database.transaction(() => {
  users.forEach((user) => upsertUser.run({ ...user, passwordHash }));
  payments.forEach((payment) => upsertPayment.run(payment));
});

seedDemoData();
database.close();

process.stdout.write("Demo users and payment records are ready.\n");
