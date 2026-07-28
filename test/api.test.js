import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApplication } from "../src/app.js";
import { createDatabase } from "../src/database/connection.js";
import { migrate } from "../src/database/migrate.js";
import { seedCoreData } from "../src/database/seed.js";

let database;
let app;

async function register(email = "candidate@example.com") {
  return request(app)
    .post("/api/auth/register")
    .send({
      email,
      password: "StrongPass@123"
    });
}

function insertPayment(userId, reference, providerStatus) {
  database.prepare(`
    INSERT INTO payments (
      id,
      user_id,
      provider,
      reference,
      amount_cents,
      currency,
      provider_status
    )
    VALUES (?, ?, 'simulated_gateway', ?, 499900, 'INR', ?)
  `).run(`payment-${reference}`, userId, reference, providerStatus);
}

beforeEach(() => {
  database = createDatabase(":memory:");
  migrate(database);
  seedCoreData(database);
  app = createApplication(database);
});

afterEach(() => {
  database.close();
});

describe("health and request handling", () => {
  it("reports service health", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        status: "ok"
      }
    });
  });

  it("returns a consistent response for unknown routes", async () => {
    const response = await request(app).get("/missing");

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("ROUTE_NOT_FOUND");
    expect(response.body.requestId).toBeTypeOf("string");
  });

  it("rejects malformed JSON", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email":');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_JSON");
  });
});

describe("authentication", () => {
  it("registers a free user without exposing a password hash", async () => {
    const response = await register();

    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({
      email: "candidate@example.com",
      role: "free",
      paymentStatus: "unpaid"
    });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.body.data.token).toBeTypeOf("string");
  });

  it("rejects weak passwords and unexpected fields", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        email: "candidate@example.com",
        password: "weak",
        role: "paid"
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects incorrect credentials", async () => {
    await register();

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "candidate@example.com",
        password: "WrongPass@123"
      });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
  });
});

describe("resource access", () => {
  it("returns only public resources to guests", async () => {
    const response = await request(app).get("/api/resources");

    expect(response.status).toBe(200);
    expect(response.body.data.accessLevel).toBe("guest");
    expect(response.body.data.resources).toHaveLength(2);
    expect(response.body.data.resources.every((resource) => resource.accessLevel === "public")).toBe(true);
  });

  it("returns public and free resources to authenticated free users", async () => {
    const registration = await register();
    const response = await request(app)
      .get("/api/resources")
      .set("Authorization", `Bearer ${registration.body.data.token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.accessLevel).toBe("free");
    expect(response.body.data.resources).toHaveLength(4);
    expect(response.body.data.resources.some((resource) => resource.accessLevel === "paid")).toBe(false);
  });

  it("does not grant paid resources when only the role is paid", async () => {
    const registration = await register();
    database.prepare(`
      UPDATE users
      SET role_id = (SELECT id FROM roles WHERE name = 'paid'), payment_status = 'unpaid'
      WHERE id = ?
    `).run(registration.body.data.user.id);

    const response = await request(app)
      .get("/api/resources")
      .set("Authorization", `Bearer ${registration.body.data.token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.accessLevel).toBe("free");
    expect(response.body.data.resources).toHaveLength(4);
  });

  it("rejects an invalid token instead of treating it as a guest request", async () => {
    const response = await request(app)
      .get("/api/resources")
      .set("Authorization", "Bearer invalid-token");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_OR_EXPIRED_TOKEN");
  });
});

describe("payment verification", () => {
  it("requires authentication", async () => {
    const response = await request(app)
      .post("/api/payment/verify")
      .send({ paymentReference: "PAYMENT_12345" });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("AUTHENTICATION_REQUIRED");
  });

  it("promotes a user only after a completed owned payment is verified", async () => {
    const registration = await register();
    const { id } = registration.body.data.user;
    const { token } = registration.body.data;
    insertPayment(id, "PAYMENT_COMPLETED", "completed");

    const verification = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${token}`)
      .send({ paymentReference: "PAYMENT_COMPLETED" });

    const resources = await request(app)
      .get("/api/resources")
      .set("Authorization", `Bearer ${token}`);

    expect(verification.status).toBe(200);
    expect(verification.body.data).toMatchObject({
      verificationStatus: "verified",
      paymentStatus: "paid",
      role: "paid"
    });
    expect(resources.body.data.accessLevel).toBe("paid");
    expect(resources.body.data.resources).toHaveLength(6);
  });

  it("keeps the user unpaid when the provider status is not completed", async () => {
    const registration = await register();
    const { id } = registration.body.data.user;
    const { token } = registration.body.data;
    insertPayment(id, "PAYMENT_FAILED", "failed");

    const response = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${token}`)
      .send({ paymentReference: "PAYMENT_FAILED" });

    const user = database.prepare(`
      SELECT roles.name AS role, users.payment_status
      FROM users
      JOIN roles ON roles.id = users.role_id
      WHERE users.id = ?
    `).get(id);

    expect(response.status).toBe(402);
    expect(response.body.error.code).toBe("PAYMENT_NOT_COMPLETED");
    expect(user).toEqual({
      role: "free",
      payment_status: "unpaid"
    });
  });

  it("does not allow one user to verify another user's payment", async () => {
    const owner = await register("owner@example.com");
    const other = await register("other@example.com");
    insertPayment(owner.body.data.user.id, "PAYMENT_OWNED", "completed");

    const response = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${other.body.data.token}`)
      .send({ paymentReference: "PAYMENT_OWNED" });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("PAYMENT_NOT_FOUND");
  });

  it("preserves paid access when a different payment verification fails", async () => {
    const registration = await register();
    const { id } = registration.body.data.user;
    const { token } = registration.body.data;
    insertPayment(id, "PAYMENT_VALID", "completed");
    insertPayment(id, "PAYMENT_LATER_FAILED", "failed");

    await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${token}`)
      .send({ paymentReference: "PAYMENT_VALID" });

    const failedVerification = await request(app)
      .post("/api/payment/verify")
      .set("Authorization", `Bearer ${token}`)
      .send({ paymentReference: "PAYMENT_LATER_FAILED" });

    const resources = await request(app)
      .get("/api/resources")
      .set("Authorization", `Bearer ${token}`);

    expect(failedVerification.status).toBe(402);
    expect(resources.body.data.accessLevel).toBe("paid");
    expect(resources.body.data.resources).toHaveLength(6);
  });
});
