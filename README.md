# Payflow Hub Backend (Supabase + Node)

Production-ready backend engine using Supabase (Postgres + Auth + RLS), Supabase Edge Functions, and a Node.js TypeScript API.

## Features
- PostgreSQL schema with RLS policies and helper functions
- AES-256-GCM encryption for secrets
- Edge Functions for SMS, Email, API key rotation, and healthcheck
- Node.js API with JWT auth, role enforcement, rate limiting, and validation
- Twilio + Resend integrations
- Minimal tests for encryption + RLS

## Project Structure
```
apps/
  api/                  # Express API
packages/
  shared/               # shared types, encryption, validation
supabase/
  migrations/           # SQL migrations
  functions/            # Edge Functions
scripts/                # helper scripts
tests/                  # RLS tests
```

## Local Setup (Windows)
1. Install dependencies:
```
npm install
```

2. Install Supabase CLI (if not installed) and start local stack:
```
supabase start
```

3. Apply migrations:
```
npm run supabase:migrate
```

4. Create encryption key:
```
node -e "console.log(Buffer.from(require('crypto').randomBytes(32)).toString('base64'))"
```

5. Configure env files:
- `apps/api/.env` from `apps/api/.env.example`
- `supabase/.env` from `supabase/.env.example`

6. Run API:
```
npm run dev:api
```

## Secrets Format (encrypted JSON)
Twilio secret value:
```json
{"account_sid":"ACxxxx","auth_token":"xxxx","from":"+15551234567"}
```

Resend secret value:
```json
{"api_key":"re_xxxx","from":"Payflow <hello@yourdomain.com>"}
```

## Example Requests

Create org (Node API):
```
curl -X POST http://localhost:4000/v1/orgs \
  -H "Authorization: Bearer $SUPABASE_JWT" \
  -H "Content-Type: application/json" \
  -d '{"name":"Acme Inc"}'
```

Create secret (Node API):
```
curl -X POST http://localhost:4000/v1/secrets \
  -H "Authorization: Bearer $SUPABASE_JWT" \
  -H "Content-Type: application/json" \
  -d '{"org_id":"ORG_UUID","type":"twilio","plaintext_value":"{\"account_sid\":\"AC...\",\"auth_token\":\"...\",\"from\":\"+1555...\"}"}'
```

Send SMS (Edge Function):
```
curl -X POST http://localhost:54321/functions/v1/send_sms \
  -H "Authorization: Bearer $SUPABASE_JWT" \
  -H "Content-Type: application/json" \
  -d '{"org_id":"ORG_UUID","to":"+15551234567","body":"Hello"}'
```

Send Email (Edge Function):
```
curl -X POST http://localhost:54321/functions/v1/send_email \
  -H "Authorization: Bearer $SUPABASE_JWT" \
  -H "Content-Type: application/json" \
  -d '{"org_id":"ORG_UUID","to":"user@example.com","subject":"Hi","html":"<p>Hello</p>"}'
```

Rotate API key (Edge Function):
```
curl -X POST http://localhost:54321/functions/v1/rotate_api_key \
  -H "Authorization: Bearer $SUPABASE_JWT" \
  -H "Content-Type: application/json" \
  -d '{"org_id":"ORG_UUID","label":"Prod key"}'
```

## Tests
```
npm test
```

## Notes
- Edge Functions validate JWTs and check membership before performing actions.
- `secrets.encrypted_value` is not readable by authenticated clients; only service role can read it.
- Use `TWILIO_TEST_MODE=true` or `RESEND_TEST_MODE=true` to disable outbound calls.
