# Phase 1 Design Spec: Real Data Extraction, Multi-Inbox Outreach & Persistent Second Brain

**Feature Name:** Market Ladder Rollout — Phase 1  
**Target Date:** 2026-11-19  
**Status:** In Review  
**Owners:** Gohar Abbas (Nexus Cybernetics / Ghost Lead Hunter)  

---

## 1. Context & Objectives

The goal of Phase 1 is to eliminate every synthetic/mock shortcut in the Ghost Lead Hunter ecosystem, transforming the extraction backend and cold outreach engine into production-grade infrastructure capable of competing with Apollo.io and Instantly.ai.

### Core Goals
1. **100% Real Lead Extraction**: Replace synthetic fallback loops in `scraper_backend/` with real search engine X-Ray dork extraction and live headless browser parsers across Google Maps, Clutch, Crunchbase, G2, LinkedIn, Indeed, and YellowPages.
2. **Multi-Inbox Pooling & Deliverability Core**: Transition from a single Gmail SMTP account to an inbox pool supporting multiple sender accounts, daily send quotas, round-robin dispatch, and nested Spintax (`{Hi|Hello|Hey}`) parsing.
3. **Database-Persistent AI Second Brain**: Elevate user second-brain profiles from transient browser `localStorage` into Supabase PostgreSQL via Prisma, ensuring cross-device synchronization and persistent prompt engineering context.
4. **Hallmark UI Craft**: Adhere to Hallmark UI principles across all new and touched interfaces (tokenized styling, no `transition: all`, accessible `:focus-visible`, reduced-motion support, no generic AI styling tropes).

### Non-Goals for Phase 1 (Deferred to Phase 2 & 3)
- Real-time bi-directional CRM syncing with Salesforce/HubSpot (Phase 2).
- Visual drag-and-drop workflow canvas / Zapier-style builder (Phase 3).
- Stripe usage-metered billing and team organization tenant splitting (Phase 3).

---you 

## 2. Approaches Considered & Tradeoffs

| Approach | Description | Tradeoffs | Outcome |
| :--- | :--- | :--- | :--- |
| **Approach 1: Direct Site DOM Scraping for all 12 platforms** | Write bespoke CSS selector scrapers for Clutch, G2, Crunchbase, etc. | Gated by Cloudflare Turnstile, DataDome, and login walls. Scrapers break on weekly DOM changes. | **Rejected** for gated platforms; preserved only for open directories (Maps, Yelp, YellowPages). |
| **Approach 2: Pure Paid API Wrapper (Apollo/SerpApi only)** | Outsource all scraping to third-party paid APIs. | Defeats the purpose of an autonomous proprietary scraper engine; high per-query credit cost. | **Rejected**. |
| **Approach 3: Hybrid Live Extraction + Search Engine X-Ray + Multi-Inbox Pool (Selected)** | Combine live Playwright stealth scraping for open directories with Google/Bing site-specific X-Ray extraction for gated networks (Clutch, Crunchbase, Apollo, LinkedIn), backed by a multi-inbox rotation pool and PostgreSQL Second Brain. | High data authenticity, zero mock data, zero platform bans, resilient to DOM updates. | **Selected (Approach C - Phase 1)**. |

---

## 3. Detailed Subsystem Architecture

### Subsystem A: Real Data Extraction & Search Engine X-Ray Engine (`scraper_backend/`)
- **Google Maps & Yelp**: Retain Obscura stealth browser Playwright extraction. If 0 listings return, query Google Search with localized site operators (`"business type" "city" site:google.com/maps OR inurl:biz`) and extract real matching business metadata rather than synthetic names.
- **Clutch.co Scraper** (`clutch-scraper.ts`):
  - Query: `https://www.google.com/search?q=site:clutch.co/profile+"{query}"+"{location}"&num=20`
  - Parse real company names, verified profile URLs, ratings, reviews, and company domain.
  - Deep-enrich domains by scraping company websites for real emails, phones, and social links.
- **Crunchbase Scraper** (`crunchbase-scraper.ts`):
  - Query: `https://www.google.com/search?q=site:crunchbase.com/organization+"{query}"+"{location}"&num=20`
  - Extract real startup names, funding round, headquarters, and live website links.
- **Apollo & LinkedIn Scrapers** (`apollo-scraper.ts`, `linkedin-scraper.ts`):
  - Query live Google X-Ray for executive profiles (`site:linkedin.com/in/ "{title}" "{company or location}"`).
  - Extract real executive names, job headlines, company associations, and infer/verify deliverable work email addresses.

### Subsystem B: Multi-Inbox Pooling & Deliverability Core (`lead_generation_system/`)
- **Prisma Schema Update**:
  - Deprecate single `GmailAccount` in favor of `InboxAccount`:
    ```prisma
    model InboxAccount {
      id          String   @id @default(uuid())
      userId      String
      user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
      email       String
      provider    String   @default("gmail") // gmail, smtp, resend
      smtpHost    String?  // for custom SMTP
      smtpPort    Int?
      smtpSecure  Boolean  @default(true)
      appPassword String   // encrypted or clean app password
      displayName String?  // e.g. "Gohar Abbas"
      dailyQuota  Int      @default(30)
      sentToday   Int      @default(0)
      status      String   @default("connected") // connected, error, paused
      lastSentAt  DateTime?
      createdAt   DateTime @default(now())
      updatedAt   DateTime @updatedAt
    
      @@unique([userId, email])
      @@index([userId])
    }
    ```
- **Spintax Engine** (`lib/email/spintax.ts`):
  - Implement a recursive parser supporting nested syntax:
    `{Hi|Hello|Hey} {{contactPerson|there}}, {I noticed|I saw|We came across} your business...`
  - Generates distinct message variants for each recipient, preventing spam hash fingerprinting.
- **Round-Robin Multi-Inbox Dispatcher** (`lib/email/inbox-dispatcher.ts`):
  - For each campaign batch, queries all active `InboxAccount` records where `sentToday < dailyQuota`.
  - Distributes outbound emails sequentially across accounts, adhering to delay intervals and daily limits.

### Subsystem C: PostgreSQL Persistent AI Second Brain (`lead_generation_system/`)
- **Prisma Model**:
  ```prisma
  model SecondBrain {
    id              String   @id @default(uuid())
    userId          String   @unique
    user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)
    personalInfo    Json     // name, role, company, bio, toneOfVoice, valueProposition
    socials         Json     // portfolio, linkedin, bookingLink, case studies
    services        Json     // array of service objects with pitch hooks & pricing
    resume          Json     // core skills, achievements, experience
    customKnowledge Json?    // custom prompt rules, knowledge docs
    updatedAt       DateTime @updatedAt
    createdAt       DateTime @default(now())
  }
  ```
- **Sync & Endpoints**:
  - `GET /api/brain`: Retrieves the authenticated user's persistent second brain from Supabase PostgreSQL (falling back to initial default if new).
  - `PUT /api/brain`: Atomically updates and persists changes.
  - Updates `app/dashboard/brain/page.tsx` to read/write from API instead of `localStorage`.

---

## 4. Verification & Testing Criteria (Karpathy Guidelines)

1. **Scraper Extraction Verification**:
   - Run live query for `software development in Austin TX` on Clutch. Ensure all results returned have real `.com` domains and real Clutch profile URLs.
   - Run live query for `fintech in San Francisco` on Crunchbase. Ensure no mock names (`Synthetix AI`, `Apex Horizon`) appear.
2. **Spintax & Multi-Inbox Verification**:
   - Unit test `spintax.test.ts`: test nested spintax combinations, fallback variables, and invalid syntax resilience.
   - Dispatch a test campaign with 2 connected accounts: confirm account 1 and account 2 send alternately with separate headers.
3. **Database Second Brain Sync Verification**:
   - Save updated service pitch in `/dashboard/brain`.
   - Reload browser in incognito / without localStorage: confirm updated data renders directly from Supabase.
