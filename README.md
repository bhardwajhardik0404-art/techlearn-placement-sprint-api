# TechLearn Placement Sprint API

A secure REST API for controlling access to Placement Sprint learning resources. The project implements JWT authentication, role-based access control, simulated payment verification, SQLite persistence, request validation, rate limiting, and automated API tests.

## Access model

| User type | Authentication | Required database state | Resource access |
| --- | --- | --- | --- |
| Guest | None | None | Public |
| Free | Valid JWT | `role = free` | Public and free |
| Paid | Valid JWT | `role = paid` and `payment_status = paid` | Public, free, and paid |

Guest access is represented by the absence of an authenticated user. Paid access requires both the paid role and paid payment status. This prevents an incorrect role value from granting premium content without verified payment.

## Technology

- Node.js 20+
- Express 5
- SQLite with `better-sqlite3`
- JSON Web Tokens
- bcrypt password hashing
- Zod request validation
- Vitest and Supertest

## Setup

```bash
cd techlearn-placement-sprint-api
npm install
```

Create the local environment file:

```powershell
Copy-Item .env.example .env
```

Set `JWT_SECRET` in `.env` to a random value with at least 32 characters. A suitable value can be generated with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Initialize the demonstration accounts and payment records:

```bash
npm run seed:demo
npm start
```

The API is available at `http://localhost:3000`.

## Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `NODE_ENV` | Runtime environment | `development` |
| `PORT` | HTTP server port | `3000` |
| `DATABASE_PATH` | SQLite database location | `./data/techlearn.db` |
| `JWT_SECRET` | Signs and verifies access tokens | Required |
| `JWT_EXPIRES_IN` | Access token lifetime | `1h` |
| `CORS_ORIGIN` | Allowed browser origin | `http://localhost:5173` |
| `BCRYPT_ROUNDS` | Password hashing cost | `12` |

## API endpoints

### Health check

`GET /health`

Returns the service status.

### Register

`POST /api/auth/register`

```json
{
  "email": "candidate@example.com",
  "password": "StrongPass@123"
}
```

New users always receive the free role with an unpaid payment status. The API does not accept a role or payment status during registration.

### Login

`POST /api/auth/login`

```json
{
  "email": "candidate@example.com",
  "password": "StrongPass@123"
}
```

Successful registration and login responses include a JWT. Send it on protected requests:

```text
Authorization: Bearer <token>
```

### Verify payment

`POST /api/payment/verify`

Authentication is required.

```json
{
  "paymentReference": "TL_DEMO_COMPLETED"
}
```

The endpoint looks up a payment owned by the authenticated user and checks its stored provider status. A completed payment is marked verified and the user is updated atomically to `role = paid` and `payment_status = paid`. Pending or failed payments are rejected and leave the user unpaid.

### List resources

`GET /api/resources`

The endpoint supports optional authentication:

- No token returns public resources.
- A valid free-user token returns public and free resources.
- A valid paid-user token returns all resources.
- A malformed, invalid, or expired token returns `401 Unauthorized`.

Full request and response definitions are available in [docs/openapi.yaml](docs/openapi.yaml).

## Demonstration data

Run `npm run seed:demo` before using these accounts. All demo accounts use the password `TechLearn@123`.

| Account | Initial access | Payment reference | Provider status |
| --- | --- | --- | --- |
| `free@techlearn.demo` | Free | `TL_DEMO_COMPLETED` | Completed, ready to verify |
| `unpaid@techlearn.demo` | Free | `TL_DEMO_FAILED` | Failed |
| `paid@techlearn.demo` | Paid | `TL_DEMO_VERIFIED` | Completed and verified |

Example verification flow:

1. Log in as `free@techlearn.demo`.
2. Copy the returned token.
3. Call `GET /api/resources` and confirm that four resources are returned.
4. Call `POST /api/payment/verify` with `TL_DEMO_COMPLETED`.
5. Call `GET /api/resources` again and confirm that all six resources are returned.

Re-run `npm run seed:demo` to reset the demonstration records.

## Response format

Successful response:

```json
{
  "success": true,
  "data": {}
}
```

Error response:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": []
  },
  "requestId": "a27f9f27-9f53-4724-84b6-f346ca6f6a57"
}
```

Relevant status codes include:

- `200` successful request
- `201` user created
- `400` validation failure or malformed JSON
- `401` missing or invalid authentication
- `402` payment not completed
- `404` route or owned payment not found
- `409` unique resource conflict
- `429` rate limit exceeded
- `500` unexpected server error

## Database design

The database separates access and payment concerns:

- `roles` defines the allowed persisted roles.
- `users` stores identity, password hash, role, and payment status.
- `payments` stores ownership, gateway reference, provider status, and verification result.
- `resources` stores content metadata and its minimum access level.

Foreign keys, unique constraints, check constraints, indexes, and transactions enforce consistency at the database layer.

## Security decisions

- Passwords are hashed with bcrypt and never included in API responses.
- JWT verification pins the algorithm, issuer, and audience.
- Users are reloaded from the database on each authenticated request.
- Payment references must belong to the authenticated user.
- Paid access requires a completed provider payment, verified payment state, and paid role.
- Registration rejects unknown fields, preventing role or payment-status assignment.
- Authentication and payment endpoints are rate limited.
- Helmet applies standard HTTP security headers.
- CORS is restricted to the configured frontend origin.
- Request bodies are limited to 16 KB.
- Detailed internal errors are not exposed to clients.
- Secrets and generated database files are excluded from version control.

For a production payment provider, the simulated provider status lookup should be replaced with a server-to-server provider API call or a signature-verified webhook. Client-supplied payment status must never be trusted.

## Quality checks

```bash
npm run lint
npm test
npm audit
```

The test suite covers authentication, input validation, guest/free/paid access, invalid tokens, payment ownership, failed payments, and successful access promotion.

## Project structure

```text
src/
  config/          Environment validation
  database/        Connection, schema, and seed data
  errors/          Application error type
  middleware/      Authentication, validation, and error responses
  repositories/    Database access
  routes/          HTTP route definitions
  services/        Authentication, payment, and resource rules
  validation/      Request schemas
test/              API integration tests
docs/              OpenAPI specification
```
