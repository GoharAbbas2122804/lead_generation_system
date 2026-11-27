// lib/email/audit-card.ts — Client- & Server-Safe Audit Card HTML Builder and Template Interpolator
import type { TechStackReport } from '@/lib/scraper/tech-detector';
import type { LeadRecord } from '@/lib/store';

export const GHOST_AUDIT_CARD_TOKEN = '[[GHOST_AUDIT_CARD]]';

export interface MissingSignalItem {
  id: string;
  label: string;
  detail: string;
  severity: 'critical' | 'warning';
}

export interface LeadAuditSummary {
  cms: string;
  websiteDisplay: string;
  detectedSignals: string[];
  missingSignals: MissingSignalItem[];
  hasTechScan: boolean;
  pitchHook: string;
}

function normalizeSignalKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function formatCmsLabel(rawCms: string | undefined): string {
  if (!rawCms) return 'Custom';
  const normalized = rawCms.trim().toLowerCase();
  const map: Record<string, string> = {
    wordpress: 'WordPress',
    shopify: 'Shopify',
    webflow: 'Webflow',
    squarespace: 'Squarespace',
    wix: 'Wix',
    nextjs: 'Next.js',
    'next.js': 'Next.js',
    nuxtjs: 'Nuxt.js',
    'nuxt.js': 'Nuxt.js',
    ghost: 'Ghost',
    custom: 'Custom',
  };
  return map[normalized] || rawCms;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function extractAuditSummary(lead: LeadRecord): LeadAuditSummary {
  const customFields = (lead.customFields || {}) as Record<string, unknown>;
  const techReport =
    customFields.techStack && typeof customFields.techStack === 'object'
      ? (customFields.techStack as Partial<TechStackReport>)
      : undefined;
  const techStackList = Array.isArray(customFields.techStackList)
    ? customFields.techStackList.filter((item): item is string => typeof item === 'string')
    : [];

  const analyticsFromReport = Array.isArray(techReport?.analytics)
    ? techReport.analytics.filter((item): item is string => typeof item === 'string')
    : [];

  const combinedSignals = [...analyticsFromReport, ...techStackList];
  const normalizedSet = new Set(combinedSignals.map(normalizeSignalKey));

  const hasTechScan = Boolean(techReport || techStackList.length > 0);

  const cmsFromList = techStackList.find((item) =>
    ['wordpress', 'shopify', 'webflow', 'squarespace', 'wix', 'nextjs', 'next_js', 'nuxtjs', 'ghost'].includes(
      normalizeSignalKey(item)
    )
  );
  const cms = hasTechScan ? formatCmsLabel(techReport?.cms || cmsFromList) : 'Not scanned';

  const hasMetaPixel =
    normalizedSet.has('meta_pixel') || normalizedSet.has('facebook_pixel');
  const hasGa4 =
    normalizedSet.has('google_analytics_4') ||
    normalizedSet.has('ga4') ||
    normalizedSet.has('google_tag_manager') ||
    normalizedSet.has('gtm');
  const hasGoogleAds =
    normalizedSet.has('google_ads') || normalizedSet.has('google_ads_tag');

  const detectedSignals: string[] = [];
  if (hasTechScan && cms !== 'Custom' && cms !== 'Not scanned') detectedSignals.push(cms);
  if (hasMetaPixel) detectedSignals.push('Meta Pixel');
  if (hasGa4) detectedSignals.push('Google Analytics 4');
  if (hasGoogleAds) detectedSignals.push('Google Ads');
  for (const sig of analyticsFromReport) {
    if (!detectedSignals.includes(sig)) {
      detectedSignals.push(sig);
    }
  }

  const missingSignals: MissingSignalItem[] = [];

  // Only emit conversion gap assertions when a real tech scan or directory stack exists.
  if (hasTechScan) {
    if (!hasMetaPixel) {
      missingSignals.push({
        id: 'meta_pixel',
        label: 'Missing Meta Pixel',
        detail: 'High-intent site visitors leave without paid retargeting capture.',
        severity: 'critical',
      });
    }
    if (!hasGa4) {
      missingSignals.push({
        id: 'ga4',
        label: 'Missing Google Analytics 4',
        detail: 'No conversion funnel attribution or drop-off visibility.',
        severity: 'critical',
      });
    }
    if (!hasGoogleAds && techStackList.length > 0) {
      missingSignals.push({
        id: 'google_ads',
        label: 'Missing Google Ads Tag',
        detail: 'No search remarketing audience tracking detected.',
        severity: 'warning',
      });
    }
    if (techReport?.hasSchemaJsonLd === false) {
      missingSignals.push({
        id: 'schema_jsonld',
        label: 'Missing Schema JSON-LD',
        detail: 'Reduced local map-pack and rich snippet visibility.',
        severity: 'warning',
      });
    }
    if (techReport?.hasMobileViewport === false) {
      missingSignals.push({
        id: 'mobile_viewport',
        label: 'Unoptimized Mobile Viewport',
        detail: 'Mobile conversion flow lacks responsive viewport metadata.',
        severity: 'critical',
      });
    }
    if (techReport?.hasOpenGraph === false) {
      missingSignals.push({
        id: 'open_graph',
        label: 'Missing OpenGraph Meta Tags',
        detail: 'Links shared across LinkedIn and social previews lack structured cards.',
        severity: 'warning',
      });
    }
    if (techReport?.hasSsl === false) {
      missingSignals.push({
        id: 'ssl',
        label: 'Missing HTTPS / SSL',
        detail: 'Browser security warnings suppress form submissions.',
        severity: 'critical',
      });
    }
  }

  const rawWebsite = (lead.website || lead.domain || '').trim();
  const websiteDisplay = rawWebsite
    ? rawWebsite.replace(/^https?:\/\//i, '').replace(/\/+$/, '')
    : 'Domain not recorded';

  const primaryGap = missingSignals[0]?.label || 'Conversion Funnel Optimization';
  const pitchHook = techReport?.opportunityPitchHook
    ? techReport.opportunityPitchHook
    : hasTechScan
      ? `Audit for ${lead.businessName} flagged ${primaryGap.toLowerCase()} on ${websiteDisplay}.`
      : lead.aiNotes?.trim() ||
        `Personalized outreach for ${lead.businessName} in ${lead.city?.trim() || 'your area'}.`;

  return {
    cms,
    websiteDisplay,
    detectedSignals,
    missingSignals,
    hasTechScan,
    pitchHook,
  };
}

/**
 * Generates an email-client-safe <table> audit block.
 * Inline hex colors are required here because Gmail, Outlook, and Apple Mail
 * strip CSS custom properties (`var(--...)`) from outbound HTML bodies.
 */
export function buildEmailSafeAuditTableHtml(
  lead: LeadRecord,
  auditInput?: LeadAuditSummary
): string {
  const audit = auditInput ?? extractAuditSummary(lead);
  const safeName = escapeHtml(lead.businessName);
  const safeCity = escapeHtml([lead.city, lead.state].filter(Boolean).join(', ') || 'Local Market');
  const safeWebsite = escapeHtml(audit.websiteDisplay);
  const safeCms = escapeHtml(audit.cms);
  const safeCategory = escapeHtml(lead.category || 'Business Profile');

  if (!audit.hasTechScan) {
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;margin:16px 0;background-color:#121316;border:1px solid #262930;border-radius:12px;border-collapse:separate;">
  <tr>
    <td style="padding:14px 16px;background-color:#181b20;border-radius:12px 12px 0 0;font-family:Arial,Helvetica,sans-serif;">
      <div style="font-size:15px;font-weight:600;color:#f3f4f6;">${safeName} — Conversion Review Snapshot</div>
      <div style="margin-top:4px;font-size:12px;color:#9ca3af;">${safeWebsite} | ${safeCity} | ${safeCategory}</div>
    </td>
  </tr>
  <tr>
    <td style="padding:10px 14px;border-top:1px solid #262930;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.45;color:#f3f4f6;">
      <span style="display:inline-block;padding:2px 8px;border-radius:999px;background-color:#181b20;color:#9ca3af;font-size:11px;font-weight:600;margin-right:8px;">Review</span>
      <strong>Website &amp; Funnel Walkthrough</strong><br/>
      <span style="color:#9ca3af;font-size:12px;">Focused review covering mobile booking speed, retargeting readiness, and local search visibility.</span>
    </td>
  </tr>
  <tr>
    <td style="padding:10px 16px;border-top:1px solid #262930;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#9ca3af;">
      Prepared for ${safeName} (${safeWebsite})
    </td>
  </tr>
</table>`;
  }

  const gapRows = (
    audit.missingSignals.length > 0
      ? audit.missingSignals.slice(0, 3)
      : [
          {
            id: 'verified_ok',
            label: 'Core Conversion Stack Active',
            detail: 'Primary analytics and tracking signals verified on domain scan.',
            severity: 'verified' as const,
          },
        ]
  )
    .map((gap) => {
      const badgeBg =
        gap.severity === 'critical'
          ? '#3b1518'
          : gap.severity === 'warning'
            ? '#33270d'
            : '#052e16';
      const badgeColor =
        gap.severity === 'critical'
          ? '#f87171'
          : gap.severity === 'warning'
            ? '#fbbf24'
            : '#34d399';
      const badgeLabel =
        gap.severity === 'critical'
          ? 'Gap'
          : gap.severity === 'warning'
            ? 'Check'
            : 'Verified';
      return `<tr>
          <td style="padding:10px 14px;border-top:1px solid #262930;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.45;color:#f3f4f6;">
            <span style="display:inline-block;padding:2px 8px;border-radius:999px;background-color:${badgeBg};color:${badgeColor};font-size:11px;font-weight:600;margin-right:8px;">${badgeLabel}</span>
            <strong>${escapeHtml(gap.label)}</strong><br/>
            <span style="color:#9ca3af;font-size:12px;">${escapeHtml(gap.detail)}</span>
          </td>
        </tr>`;
    })
    .join('\n');

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;margin:16px 0;background-color:#121316;border:1px solid #262930;border-radius:12px;border-collapse:separate;">
  <tr>
    <td style="padding:14px 16px;background-color:#181b20;border-radius:12px 12px 0 0;font-family:Arial,Helvetica,sans-serif;">
      <div style="font-size:15px;font-weight:600;color:#f3f4f6;">${safeName} — Site Signal Audit</div>
      <div style="margin-top:4px;font-size:12px;color:#9ca3af;">${safeWebsite} | ${safeCity} | Stack: ${safeCms}</div>
    </td>
  </tr>
  ${gapRows}
  <tr>
    <td style="padding:10px 16px;border-top:1px solid #262930;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#34d399;">
      Prepared from live public domain signal telemetry
    </td>
  </tr>
</table>`;
}

/**
 * Interpolates `{{key|fallback}}` and `{{key}}` template placeholders safely
 * without `$`-pattern replacement corruption and honoring explicit `|fallback`
 * values whenever the underlying lead variable is empty.
 */
export function interpolateEmailVariables(
  template: string,
  vars: Record<string, string>,
  bareDefaults: Record<string, string> = {}
): string {
  if (!template) return '';

  const lowerVars = new Map<string, string>();
  for (const [k, v] of Object.entries(vars)) {
    lowerVars.set(k.toLowerCase(), v);
  }
  const lowerDefaults = new Map<string, string>();
  for (const [k, v] of Object.entries(bareDefaults)) {
    lowerDefaults.set(k.toLowerCase(), v);
  }

  let resolved = template.replace(
    /\{\{\s*([a-zA-Z0-9_]+)\|([^}]+)\s*\}\}/g,
    (_match, key: string, fallback: string) => {
      const value = lowerVars.get(key.toLowerCase())?.trim() ?? '';
      return value || fallback.trim();
    }
  );

  for (const [key, value] of Object.entries(vars)) {
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'gi');
    const replacement = value.trim() || lowerDefaults.get(key.toLowerCase()) || '';
    resolved = resolved.replace(regex, () => replacement);
  }

  return resolved;
}
