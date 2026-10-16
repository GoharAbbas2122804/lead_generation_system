# 🌐 Ghost Lead Hunter — Enterprise B2B Lead Engine & CRM Platform

An autonomous, high-throughput B2B lead generation engine, multi-source scraper (Google Maps, Apollo, Clutch, Crunchbase, Indeed, G2, LinkedIn, Zillow), and integrated cold outreach pipeline built with Next.js 16 (Turbopack), Supabase (PostgreSQL), Prisma ORM, and Playwright stealth scrapers.

---

## ⚡ Current Status & Authentication Quickstart

The system includes a dual-gateway authentication architecture supporting both **Standard Users** and **Administrators** with role-based routing, bcrypt cryptographic password hashing, and HTTP-only JWT sessions.

### Pre-Configured Test Credentials

| Account Role | Email Address | Password | Landing Page | Privileges |
| :--- | :--- | :--- | :--- | :--- |
| **Root Admin** | `admin@ghostscraper.io` | `Admin#2026!Secure` | `/admin` | Full admin telemetry, batch multi-source scraper, user directory, system health |
| **Client User** | `client@example.com` | `Client@12345` | `/dashboard` | Scraper studio, lead database, Kanban pipeline, email sequence engine |
| **New Users** | *(Any valid email)* | *(Min 8 chars, letters+numbers)* | `/dashboard` | Self-serve registration via `/signup` or the Sign In / Sign Up toggle |

> [!NOTE]
> The authentication engine is operational. If a remote Supabase database connection is not yet configured in `.env`, the system operates with an automated in-memory store so authentication, dashboards, and workflows run seamlessly without hanging.

---

## 🛠️ Supabase Database & MCP Connector Setup

### 1. Why the Supabase MCP Connector returned 401
In `~/.gemini/config/mcp_config.json`, the remote Supabase endpoint was configured as:
```json
"supabase": {
  "serverUrl": "https://mcp.supabase.com/mcp"
}
```
When called directly without authentication, `https://mcp.supabase.com/mcp` responds with:
`HTTP 401: No access token provided`.

To enable the Supabase MCP connector with Antigravity so database tools are exposed directly, configure it with a **Personal Access Token**:

1. Log into your [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to **Account Settings** $\rightarrow$ **Access Tokens** $\rightarrow$ **Generate New Token**.
3. Update `~/.gemini/config/mcp_config.json` with the local wrapper:
```json
{
  "mcpServers": {
    "supabase": {
      "command": "npx",
      "args": [
        "-y",
        "@supabase/mcp-server-supabase@latest",
        "--access-token",
        "<YOUR_SUPABASE_PERSONAL_ACCESS_TOKEN>"
      ]
    }
  }
}
```

---

### 2. Connecting Supabase PostgreSQL to the App

1. **Create a New Project**:
   - Go to [database.new](https://database.new) to create a new Supabase project.
   - Choose your preferred region and save your database password.

2. **Retrieve Connection String**:
   - Go to **Project Settings** $\rightarrow$ **Database** $\rightarrow$ **Connection Pooling**.
   - Copy the **Transaction Mode** URI (port `6543`) for `DATABASE_URL` and the **Session Mode** URI (port `5432`) for `DIRECT_URL`.

3. **Configure `.env`**:
   Update `lead_generation_system/.env`:
   ```bash
   # Supabase Database
   DATABASE_URL="postgresql://postgres.[YOUR-PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true"
   DIRECT_URL="postgresql://postgres.[YOUR-PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres"

   # Supabase API
   NEXT_PUBLIC_SUPABASE_URL="https://[YOUR-PROJECT-REF].supabase.co"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-public-key"
   SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

   # JWT Secret (for session signing)
   JWT_SECRET="ghost-scraper-secure-production-jwt-secret-32-chars-2026"
   ADMIN_SECRET_KEY="ghost-admin-secret-2026"
   ```

4. **Push Schema to your New Supabase Database**:
   Run the Prisma command to create all tables in your new Supabase database:
   ```bash
   npx prisma db push
   ```
   All models (`User`, `ScrapeJob`, `Lead`, `Sequence`, `Email`, `Activity`, `Project`) will be created in Supabase.

---

## 🏗️ Architecture & Authentication Flow

```mermaid
graph TD
    Client[Web Browser / UI] -->|POST /api/auth/login or /register| AuthAPI[Auth API Routes]
    AuthAPI --> PassHash[bcryptjs Password Hashing]
    AuthAPI --> JWT[jose Sign JWT Session]
    JWT --> Cookie[HTTP-Only Cookie: ghost_session]
    AuthAPI --> Store[(Supabase PostgreSQL / Prisma)]
    
    Client -->|Navigates /dashboard or /admin| Proxy[Next.js Proxy / Middleware]
    Proxy -->|Verify ghost_session JWT| Guard{Role Check}
    Guard -->|role: admin| AdminPortal[/admin Gateway]
    Guard -->|role: user| ClientDash[/dashboard]
    Guard -->|unauthorized| LoginRedirect[/login]
```

### Key Security Features Implemented
- **Stateless JWT Sessions**: Signed with HMAC-SHA256 (`HS256`) via the `jose` engine with 7-day expiration.
- **Secure Cookie Storage**: `ghost_session` stored as `httpOnly`, `sameSite: lax`, with `secure: true` in production.
- **Route Guarding**: `proxy.ts` (Next.js 16 standard) automatically protects all `/dashboard/:path*` and `/admin/:path*` routes.
- **Password Hardening**: Minimum 8 characters requiring letters and numbers, hashed with `bcryptjs` (salt rounds: 10).
- **Anti-Timing Attack Protection**: Dummy comparison on unknown emails to prevent timing attacks.
- **Fail-Safe Fallback**: Automatic non-blocking database timeout (3s) to prevent Next.js UI freezes during cold starts.

---

## 🗺️ Future Schema & Roadmap Specification

See [SCHEMA_ROADMAP.md](file:///home/goharabbas/Desktop/FYP/lead_generation_system/docs/SCHEMA_ROADMAP.md) for the detailed implementation blueprint for future phases:

1. **Role-Based Access Control (RBAC)**: Fine-grained permissions (`root_admin`, `agency_owner`, `scraper_specialist`, `client_viewer`).
2. **Supabase Row-Level Security (RLS)**: Organization-level tenant isolation directly inside PostgreSQL.
3. **Usage-Based Pricing & Tier Limits**: Free (100 leads/mo), Pro (2,500 leads/mo), Enterprise (Unlimited + custom scrapers) with Stripe billing.
4. **Security & Audit Logs**: Immutable audit log table recording every scrape request, export, email blast, and credential change.
5. **Team Workspaces & Multi-Tenancy**: Organization and workspace grouping for agency clients.

---

## 🚀 Running Locally

```bash
# 1. Install dependencies
bun install
# or: npm install

# 2. Run database migration (if DATABASE_URL configured)
npx prisma db push

# 3. Start development server
bun run dev
# or: npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to access the landing page and authentication portal.
