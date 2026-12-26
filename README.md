# Prowider

Next.js Pages Router, React and PostgreSQL. Use fictional data only.

## Run locally

Use Node 24 and an empty PostgreSQL database. Run `npm ci`, copy .env.example to .env.local and set DATABASE_URL to the database owner's connection string. Generate two independent random values with `node -p "crypto.randomUUID()"` for ADMIN_TOKEN and WEBHOOK_SECRET. Keep these server-side.

Run `npm run setup` once, then `npm run dev`. Visit http://localhost:3000/request-service. Run `npm test` against a local database with schema creation permission. The tests create and remove a unique schema. Build with `npm run build` and serve with `npm start`.

## Deployment

Apply schema.sql in a dedicated Supabase SQL editor as owner. Row security blocks anonymous Data API access. Import this repository as a Next.js project in Vercel, configure the three variables above using the project's transaction pooler connection string for DATABASE_URL, and deploy. Use a trusted TLS connection. Share only ADMIN_TOKEN with reviewers privately. Rotate it after the review. Exclude .env.local from Git.

## Reviewer walkthrough

Open /dashboard with the reviewer key. Submit an enquiry in another tab. The dashboard polls every three seconds. Select any provider card to inspect the inbox, search, filter or change pages. Counts show lifetime assignments and current quota separately.

On /test-tools select Service 1 and generate 20 requests on a clean database. Ten should be assigned and ten pending because Provider 1 is mandatory. Renew Provider 1, then retry. Other providers may also need renewal. Simulate an email outage using a service with capacity and retry to clear unsent notifications. Payment simulations each create a fresh pending payment and invoke the same signed callback handler as the HTTP endpoint. Duplicate simulation delivers the same event twice.

## API

JSON requests and responses. Protected calls require Authorization header with Bearer followed by a space and ADMIN_TOKEN. Invalid input returns 400, unauthorized requests 401 and duplicate enquiries 409.

- POST /api/leads is public. Example body `{"name":"Demo","mobile":"9000000000","city":"Delhi","service":1,"details":"Two rooms"}`. Returns an ID and selected providers or pending reason. The customer selects a service, never providers. Service is required to apply the routing and uniqueness rules.
- GET /api/dashboard?provider=1&service=0&page=1&search= returns provider summaries, five inbox entries, recent payments and pending work. Service 0 includes all services.
- POST /api/subscribe accepts `{"provider":1}` and returns a pending payment with UUID.
- POST /api/webhook/payment-success requires x-signature containing lowercase hexadecimal HMAC-SHA256 of the exact UTF-8 JSON body using WEBHOOK_SECRET. Send id (event UUID), payment (payment UUID) and status (success or failed). Valid events are recorded once. Only a pending payment can transition. A failed payment requires a new payment. Invalid signatures cannot trigger changes.
- POST /api/tools accepts action generate (service, count 1/10/20, optional outage boolean), retry, or a provider with action toggle, success, failed, invalid or duplicate.

## Consistency and limits

Service rows persist mandatory IDs, eligible rotation and next position. Provider rows store active status and usage. Usage resets at a UTC month change or successful renewal as required. Every new mobile and service pair is unique. Inside a transaction, a shared transaction-scoped advisory lock serializes quota checks, cursor movement, retries and renewals across server instances. The allocation either inserts three distinct assignment rows keyed by provider and lead or stores a pending reason with no assignments. The lock favors simplicity over high write throughput.

Assignments double as an email outbox. Delivery is simulated after commit. A crash leaves queued work and a simulated failure records the error. Retry processes up to 200 pending leads and updates unsent rows without recreating assignments. For production, add a real email transport, abuse controls on the public form and individual reviewer accounts.
