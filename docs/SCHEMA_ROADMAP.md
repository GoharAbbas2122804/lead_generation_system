# 📋 Schema & Architecture Roadmap (Upcoming Phases)

This document provides the formal architectural specification for future database schemas, multi-tenant roles, Row-Level Security (RLS) policies, subscription tiers, and security infrastructure to be implemented in upcoming iterations.

---

## 1. Role-Based Access Control (RBAC) & Multi-Tenancy

### Role Hierarchy & Capabilities

| Role Key | Display Name | Access Scope | Key Capabilities |
| :--- | :--- | :--- | :--- |
| `root_admin` | Platform Administrator | Global (All Tenants) | Access `/admin`, run batch multi-source scrapers, manage all users, inspect system health, manage pricing plans. |
| `agency_owner` | Organization Owner | Organization Level | Invite team members, manage Stripe billing & subscription, configure custom domains & shared scraper pools. |
| `campaign_manager` | Campaign Specialist | Organization Level | Launch scrape jobs, verify emails, configure and send email sequences, manage lead pipeline stages. |
| `client_viewer` | Read-Only Member | Workspace Level | View dashboard statistics, inspect lead lists, export leads to CSV/Excel (subject to quota limits). |

### Multi-Tenant Schema Additions (`schema.prisma`)

```prisma
// Multi-Tenant Organization Container
model Organization {
  id              String                @id @default(uuid())
  name            String
  slug            String                @unique
  plan            String                @default("pro") // "free" | "pro" | "agency" | "enterprise"
  stripeCustomerId String?              @unique
  subscriptionId  String?               @unique
  subscriptionStatus String             @default("active") // "active" | "past_due" | "canceled"
  monthlyScrapeQuota Int                @default(2500)
  scrapesUsedThisMonth Int              @default(0)
  createdAt       DateTime              @default(now())
  updatedAt       DateTime              @updatedAt

  members         OrganizationMember[]
  scrapeJobs      ScrapeJob[]
  leads           Lead[]
  sequences       Sequence[]
  auditLogs       AuditLog[]
}

// Organization Membership & Granular Roles
model OrganizationMember {
  id              String       @id @default(uuid())
  organizationId  String
  organization    Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  userId          String
  user            User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  role            String       @default("campaign_manager") // "agency_owner" | "campaign_manager" | "client_viewer"
  invitedBy       String?
  createdAt       DateTime     @default(now())

  @@unique([organizationId, userId])
  @@index([userId])
}

// Granular Audit Logging for Enterprise Compliance
model AuditLog {
  id              String        @id @default(uuid())
  organizationId  String?
  organization    Organization? @relation(fields: [organizationId], references: [id], onDelete: SetNull)
  userId          String?
  user            User?         @relation(fields: [userId], references: [id], onDelete: SetNull)
  action          String        // "lead.export", "scraper.start", "user.role_change", "auth.login"
  targetResource  String?       // e.g. "Lead:lead_123"
  ipAddress       String?
  userAgent       String?
  metadata        String?       // JSON string payload
  createdAt       DateTime      @default(now())

  @@index([organizationId, createdAt])
  @@index([userId, createdAt])
}
```

---

## 2. Row-Level Security (RLS) Policies (Supabase PostgreSQL)

When activating Supabase Native Auth and RLS, policies will enforce multi-tenant isolation at the database layer:

```sql
-- Enable RLS on Leads table
ALTER TABLE "Lead" ENABLE ROW LEVEL SECURITY;

-- 1. Organization members can view leads belonging to their organization
CREATE POLICY "Members view org leads"
ON "Lead"
FOR SELECT
USING (
  "organizationId" IN (
    SELECT "organizationId" FROM "OrganizationMember"
    WHERE "userId" = auth.uid()
  )
);

-- 2. Campaign managers and owners can insert leads
CREATE POLICY "Managers insert leads"
ON "Lead"
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM "OrganizationMember"
    WHERE "OrganizationMember"."organizationId" = "Lead"."organizationId"
      AND "OrganizationMember"."userId" = auth.uid()
      AND "OrganizationMember"."role" IN ('agency_owner', 'campaign_manager')
  )
);

-- 3. Super Admins bypass RLS for administrative auditing
CREATE POLICY "Super Admins Full Access"
ON "Lead"
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM "User"
    WHERE "User"."id" = auth.uid() AND "User"."role" = 'admin'
  )
);
```

---

## 3. Pricing Tiers & Usage Quotas

```mermaid
graph LR
    Free[Free Tier<br/>100 Leads/mo<br/>1 Concurrent Scraper] --> Pro[Pro Tier<br/>2,500 Leads/mo<br/>Email Verifier + Resend]
    Pro --> Agency[Agency Tier<br/>10,000 Leads/mo<br/>Multi-Seat Workspaces]
    Agency --> Enterprise[Enterprise Tier<br/>Unlimited Leads<br/>Dedicated Stealth IP Pool]
```

### Quota Matrix

| Plan Tier | Price / Month | Monthly Scrape Credits | Concurrent Scrapes | Email Verification | Resend Outreach | Dedicated Proxies |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Free Explorer** | $0 | 100 leads | 1 job | Basic SMTP | 25 emails/mo | Shared pool |
| **Pro Growth** | $49 | 2,500 leads | 5 jobs | Real-time MX/SMTP | 1,000 emails/mo | Rotating residential |
| **Agency Scale** | $149 | 10,000 leads | 20 jobs | Deep Hunter discovery | 10,000 emails/mo | High-speed residential |
| **Enterprise** | $499 | Unlimited | Unlimited | Full API access | Custom SMTP/Resend | Dedicated stealth proxies |

---

## 4. Security Hardening Specifications

1. **Two-Factor Authentication (2FA/TOTP)**:
   - Built into `/dashboard/settings` using `otplib` and QR code scanning.
   - Enforced for all `root_admin` accounts.
2. **Session Invalidation & Revocation**:
   - Store active JWT `jti` in a Redis / Supabase cache with revocation lists.
   - Instant token revocation upon password resets or role demotions.
3. **Webhook Verification**:
   - Resend email events (`opened`, `clicked`, `bounced`) verified using cryptographic HMAC SHA256 signatures before updating lead engagement metrics.
4. **Rate Limiting**:
   - Upstash Redis token-bucket rate limiting on `/api/auth/*` (max 5 failed attempts per 15 minutes per IP).
   - Scraper trigger rate limiting per user tier.
