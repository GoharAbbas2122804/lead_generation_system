# Phase 2 Design Spec: Autonomous AI CRM & Lead Intelligence

**Feature Name:** Market Ladder Rollout — Phase 2 (Autonomous AI CRM & Intelligence)  
**Target Date:** 2026-11-19  
**Status:** Approved & Implementing  
**Owners:** Gohar Abbas (Nexus Cybernetics / Ghost Lead Hunter)  

---

## 1. Context & Objectives

Phase 2 elevates Ghost Lead Hunter's CRM and data intelligence to compete directly with **Clay.com** and **Twenty CRM** by making pipeline progression **autonomous** rather than manual.

### Core Goals
1. **Autonomous Inbound Reply Classifier Webhook (`/api/webhooks/incoming-reply`)**:
   - Parses incoming prospect reply emails.
   - Evaluates reply sentiment and intent via LLM into:
     - `meeting_request`: Moves lead stage to `meeting`.
     - `interested`: Moves lead stage to `engaged`.
     - `not_interested`: Moves lead stage to `lost`.
     - `out_of_office`: Tags lead `ooo` and snoozes.
     - `unsubscribe`: Moves lead to `lost`, tags `unsubscribed`, and adds to global suppression.
   - Records CRM Activity and logs deal advancement.
2. **Website Tech-Stack & Competitor Detection Engine (`lib/scraper/tech-detector.ts`)**:
   - Analyzes target company websites to detect CMS (WordPress, Webflow, Shopify, Wix, Next.js), advertising pixels (Meta Pixel, Google Tag Manager, TikTok), and conversion deficiencies.
   - Generates high-converting pain-point hooks for the Second Brain outbound copy.
3. **Dynamic Multi-Signal Lead Scoring Matrix (0 – 100)**:
   - Automatically computes a quantitative lead quality score based on verifiable digital footprint signals.
4. **Interactive CRM Pipeline Cockpit Integration**:
   - Surfaces tech-stack badges, automated intent history, and quick-reply triggers inside the Kanban board and Company Inspector drawer.
   - Adheres strictly to Hallmark UI principles.

---

## 2. API & Data Contracts

### A. Inbound Reply Webhook (`POST /api/webhooks/incoming-reply`)
```typescript
interface InboundReplyPayload {
  from: string;
  to: string;
  subject: string;
  body: string;
  timestamp?: string;
  replyTypeOverride?: 'meeting_request' | 'interested' | 'not_interested' | 'out_of_office' | 'unsubscribe';
}

interface InboundReplyResponse {
  success: boolean;
  leadId?: string;
  businessName?: string;
  detectedIntent: 'meeting_request' | 'interested' | 'not_interested' | 'out_of_office' | 'unsubscribe';
  confidence: number;
  stageTransition: {
    from: string;
    to: string;
  };
  actionTaken: string;
}
```

### B. Tech Stack Detection Engine (`detectWebsiteTechStack`)
```typescript
interface TechStackReport {
  cms?: string; // "WordPress" | "Shopify" | "Webflow" | "Next.js" | "Squarespace" | "Custom"
  analytics: string[]; // ["Google Analytics", "Meta Pixel", "Hotjar", "GTM"]
  hasSsl: boolean;
  hasMobileViewport: boolean;
  detectedPainPoints: string[]; // e.g. "Missing Meta Pixel for retargeting", "Heavy legacy WordPress plugins"
  opportunityPitchHook: string;
}
```
