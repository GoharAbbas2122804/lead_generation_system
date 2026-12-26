# Ghost Lead Hunter — SaaS Environment Setup Guide

> **Security Warning:** Never commit real secrets, API keys, passwords, or `.env` files to git. Store production secrets only in your hosting provider's secret manager (Vercel, Railway, Render, Fly.io, AWS Secrets Manager, etc.).

This checklist covers every environment variable required to take **Ghost Lead Hunter** live in production.

---

## 1. Database (Supabase PostgreSQL 15+)

| Variable | Purpose | Where to get it |
| --- | --- | --- |
| `DATABASE_URL` | Pooled runtime connection string (PgBouncer / Transaction pooler, port `6543`, append `?pgbouncer=true`) | Supabase Dashboard → Project Settings → Database → Connection string (Transaction pooler) |
| `DIRECT_URL` | Direct session connection string (port `5432`) required by Prisma migrations and DDL | Supabase Dashboard → Project Settings → Database → Connection string (Session / Direct) |

### Checklist
- [ ] Set `DATABASE_URL` with `?pgbouncer=true&connection_limit=1` (or your pooler's recommended flags).
- [ ] Set `DIRECT_URL` pointing directly to port `5432`.
- [ ] Apply pending migrations (see Section 8).

---

## 2. Security & Cryptography Secrets

| Variable | Purpose | How to generate |
| --- | --- | --- |
| `APP_ENCRYPTION_KEY` | Symmetric AES-256 key (32 bytes hex) for encrypting sensitive tokens/credentials at rest | `openssl rand -hex 32` |
| `JWT_SECRET` | Signing secret for session/API JWT tokens | `openssl rand -hex 32` |

### Generate Secrets
```bash
# Generate APP_ENCRYPTION_KEY (64 hex chars / 32 bytes)
openssl rand -hex 32

# Generate JWT_SECRET (64 hex chars / 32 bytes)
openssl rand -hex 32
```

### Checklist
- [ ] Use **different** random values for `APP_ENCRYPTION_KEY` and `JWT_SECRET`.
- [ ] Rotate immediately if any secret is ever exposed in logs, screenshots, or git history.
- [ ] Store backups securely (losing `APP_ENCRYPTION_KEY` prevents decrypting stored credentials).

---

## 3. Caching & Queue (Redis)

| Variable | Purpose | Where to get it |
| --- | --- | --- |
| `REDIS_URL` | Redis connection URI (`rediss://...` for TLS) for rate limiting, queues, and worker coordination | Upstash Redis, Railway Redis, Redis Cloud, or self-hosted Redis |

### Checklist
- [ ] Prefer TLS (`rediss://`) in production.
- [ ] Verify connectivity from the app runtime environment.

---

## 4. AI / LLM Provider

| Variable | Purpose | Where to get it |
| --- | --- | --- |
| `NVIDIA_API_KEY` | API key for NVIDIA NIM / LLM inference (lead scoring, personalization, drafting) | NVIDIA Build / NGC API Keys console |

### Checklist
- [ ] Set billing/usage alerts on the NVIDIA account.
- [ ] Scope tenant credit limits via `TenantControl.monthlyCreditLimit`.

---

## 5. Email Delivery & Webhooks (Resend)

| Variable | Purpose | Where to get it |
| --- | --- | --- |
| `RESEND_API_KEY` | API key for outbound transactional and sequence emails | Resend Dashboard → API Keys |
| `RESEND_WEBHOOK_SECRET` | Signing secret (`whsec_...`) to verify incoming Resend webhook payloads (bounces, opens, replies, complaints) | Resend Dashboard → Webhooks → Signing Secret |

### Checklist
- [ ] Verify your sending domain (SPF, DKIM, DMARC) in Resend before enabling outbound campaigns.
- [ ] Configure webhook endpoint URL in Resend and copy the exact `RESEND_WEBHOOK_SECRET`.
- [ ] Confirm emergency kill-switch (`TenantControl.outboundPaused`) can halt outbound sending.

---

## 6. Billing (Stripe)

| Variable | Purpose | Where to get it |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | Secret key (`sk_live_...` in production, `sk_test_...` in staging) for subscriptions and customer management | Stripe Dashboard → Developers → API Keys |

### Checklist
- [ ] Never mix `sk_test_...` and `sk_live_...` across environments.
- [ ] Restrict key permissions if using a restricted key (`rk_live_...`).

---

## 7. Scraper Backend

| Variable | Purpose | Example |
| --- | --- | --- |
| `SCRAPER_BACKEND_URL` | Base URL of the deployed scraper service (no trailing slash) | `https://scraper.yourdomain.com` |

### Checklist
- [ ] Ensure `SCRAPER_BACKEND_URL` is reachable from the Next.js/API backend and protected from unauthorized public abuse.
- [ ] Verify health endpoint responds with HTTP `200`.

---

## 8. Verification Commands

Run these commands from `lead_generation_system/` after setting environment variables:

```bash
# 1. Validate Prisma schema syntax and configuration
npx prisma validate

# 2. Check migration status against the target database
npx prisma migrate status

# 3. Deploy all pending migrations (uses DIRECT_URL)
npx prisma migrate deploy

# 4. Regenerate Prisma client (if needed after schema changes)
npx prisma generate

# 5. Verify no secrets are tracked by git
git status
git diff --cached
```

---

## 9. Quick Go-Live Sign-Off

- [ ] All 10 required env vars configured in production host secret manager (`DATABASE_URL`, `DIRECT_URL`, `APP_ENCRYPTION_KEY`, `JWT_SECRET`, `REDIS_URL`, `NVIDIA_API_KEY`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY`, `SCRAPER_BACKEND_URL`).
- [ ] `npx prisma validate` exits `0`.
- [ ] `npx prisma migrate deploy` applies `20261226000100_usage_ledger_and_killswitch` cleanly.
- [ ] Supabase RLS policies enabled on `UsageLedger` and `TenantControl`.
- [ ] Zero `.env*` files or real credentials committed to git.
