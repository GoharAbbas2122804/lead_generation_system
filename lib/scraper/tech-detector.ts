// lib/scraper/tech-detector.ts — Website CMS, Analytics & Conversion Deficiency Detector

export interface TechStackReport {
  url?: string;
  cms: 'WordPress' | 'Shopify' | 'Webflow' | 'Squarespace' | 'Wix' | 'Next.js' | 'Nuxt.js' | 'Ghost' | 'Custom';
  frameworks: string[];
  analytics: string[];
  hasSsl: boolean;
  hasMobileViewport: boolean;
  hasOpenGraph: boolean;
  hasSchemaJsonLd: boolean;
  detectedPainPoints: string[];
  opportunityPitchHook: string;
}

interface CmsSignature {
  name: TechStackReport['cms'];
  tests: RegExp[];
}

const CMS_SIGNATURES: CmsSignature[] = [
  {
    name: 'WordPress',
    tests: [
      /wp-content\//i,
      /wp-includes\//i,
      /<meta\s+name=["']generator["']\s+content=["'][^"']*WordPress/i,
      /\/wp-json\//i,
      /id=["']wpadminbar["']/i,
    ],
  },
  {
    name: 'Shopify',
    tests: [
      /cdn\.shopify\.com/i,
      /Shopify\.theme/i,
      /shopify-payment-button/i,
      /window\.ShopifyAnalytics/i,
    ],
  },
  {
    name: 'Webflow',
    tests: [
      /data-wf-page/i,
      /data-wf-site/i,
      /assets\.website-files\.com/i,
      /webflow\.css/i,
    ],
  },
  {
    name: 'Squarespace',
    tests: [
      /static1\.squarespace\.com/i,
      /squarespace-config/i,
      /id=["']siteWrapper["']/i,
    ],
  },
  {
    name: 'Wix',
    tests: [
      /wix-warmup-data/i,
      /static\.parastorage\.com/i,
      /_wix/i,
      /wixsite\.com/i,
    ],
  },
  {
    name: 'Next.js',
    tests: [
      /__NEXT_DATA__/i,
      /\/_next\/static\//i,
      /id=["']__next["']/i,
    ],
  },
  {
    name: 'Nuxt.js',
    tests: [
      /__NUXT__/i,
      /\/_nuxt\//i,
    ],
  },
  {
    name: 'Ghost',
    tests: [
      /ghost\.org/i,
      /<meta\s+name=["']generator["']\s+content=["'][^"']*Ghost/i,
      /ghost-head/i,
    ],
  },
];

interface PixelSignature {
  name: string;
  tests: RegExp[];
}

const PIXEL_SIGNATURES: PixelSignature[] = [
  {
    name: 'Google Analytics 4',
    tests: [/googletagmanager\.com\/gtag\/js/i, /G-[A-Z0-9]{4,}/i, /gtag\s*\(\s*['"]config['"]/i],
  },
  {
    name: 'Google Tag Manager',
    tests: [/googletagmanager\.com\/gtm\.js/i, /GTM-[A-Z0-9]{4,}/i],
  },
  {
    name: 'Meta Pixel',
    tests: [/connect\.facebook\.net\/.*\/fbevents\.js/i, /fbq\s*\(\s*['"]init['"]/i, /fb-pixel/i],
  },
  {
    name: 'TikTok Pixel',
    tests: [/analytics\.tiktok\.com/i, /ttq\.load\s*\(/i],
  },
  {
    name: 'Hotjar',
    tests: [/static\.hotjar\.com/i, /hjid\s*[:=]/i],
  },
  {
    name: 'HubSpot',
    tests: [/js\.hs-scripts\.com/i, /_hsq\.push/i],
  },
  {
    name: 'Segment',
    tests: [/cdn\.segment\.com/i, /analytics\.load\s*\(/i],
  },
  {
    name: 'Klaviyo',
    tests: [/static\.klaviyo\.com/i, /_learnq\.push/i],
  },
];

/**
 * Pure analyzer that extracts tech stack, conversion pixels, and opportunities from raw HTML.
 */
export function analyzeHtmlTechStack(html: string, url: string = ''): TechStackReport {
  let detectedCms: TechStackReport['cms'] = 'Custom';
  const frameworks: string[] = [];

  for (const sig of CMS_SIGNATURES) {
    if (sig.tests.some((pattern) => pattern.test(html))) {
      detectedCms = sig.name;
      break;
    }
  }

  // Detect additional frameworks
  if (/<script[^>]*react/i.test(html) || /react-root/i.test(html) || /__NEXT_DATA__/i.test(html)) {
    frameworks.push('React');
  }
  if (/<script[^>]*vue/i.test(html) || /__NUXT__/i.test(html)) {
    frameworks.push('Vue');
  }
  if (/tailwind/i.test(html) || /class="[^"]*(flex|grid|p-\d|m-\d|text-)/i.test(html)) {
    frameworks.push('Tailwind CSS');
  }
  if (/bootstrap/i.test(html) || /class="[^"]*(container|row|col-)/i.test(html)) {
    frameworks.push('Bootstrap');
  }

  // Detect Analytics & Pixels
  const analytics: string[] = [];
  for (const sig of PIXEL_SIGNATURES) {
    if (sig.tests.some((pattern) => pattern.test(html))) {
      analytics.push(sig.name);
    }
  }

  // Metadata & Viewport Checks
  const hasSsl = url.startsWith('https://') || !url.startsWith('http://');
  const hasMobileViewport = /<meta\s+name=["']viewport["']/i.test(html);
  const hasOpenGraph = /<meta\s+property=["']og:/i.test(html) || /<meta\s+name=["']og:/i.test(html);
  const hasSchemaJsonLd = /<script\s+type=["']application\/ld\+json["']/i.test(html);

  // Derive Conversion Gaps & Pain Points
  const detectedPainPoints: string[] = [];

  if (!analytics.includes('Meta Pixel')) {
    detectedPainPoints.push('Missing Meta Pixel (Losing retargeting opportunities from paid & organic visitors).');
  }
  if (!analytics.includes('Google Analytics 4') && !analytics.includes('Google Tag Manager')) {
    detectedPainPoints.push('Missing Google Analytics 4 / GTM (Blind to conversion drop-off and user journeys).');
  }
  if (!hasMobileViewport) {
    detectedPainPoints.push('Unoptimized Mobile Viewport (Penalized under Google Mobile-First search ranking).');
  }
  if (!hasSchemaJsonLd) {
    detectedPainPoints.push('Missing Structured Schema JSON-LD (Losing Local Google Maps Rich Snippets).');
  }
  if (!hasOpenGraph) {
    detectedPainPoints.push('Missing OpenGraph Meta Tags (Poor preview rendering when shared on LinkedIn & social networks).');
  }
  if (detectedCms === 'WordPress' && /wp-content\/plugins/i.test(html)) {
    detectedPainPoints.push('Heavy legacy WordPress plugin footprints potential risk for high TTFB and slow page speeds.');
  }

  // Synthesize Targeted Cold Pitch Hook
  let opportunityPitchHook = '';
  if (!analytics.includes('Meta Pixel') && detectedCms === 'Shopify') {
    opportunityPitchHook = `Noticed your store is powered by Shopify, but you're missing Meta Pixel retargeting — meaning anyone leaving without checkout is permanently lost without automated re-engagement.`;
  } else if (!analytics.includes('Meta Pixel') && (detectedCms === 'WordPress' || detectedCms === 'Webflow')) {
    opportunityPitchHook = `Your website is built on ${detectedCms}, but lacks Meta retargeting pixels. You're likely paying for traffic without capturing high-intent prospects who don't book on the first visit.`;
  } else if (!hasSchemaJsonLd) {
    opportunityPitchHook = `Looked closely at your ${detectedCms !== 'Custom' ? detectedCms : 'company'} website and noticed you're missing LocalBusiness JSON-LD schema — fixing this allows Google to display your reviews, hours, and booking links directly in map packs.`;
  } else if (detectedPainPoints.length > 0) {
    opportunityPitchHook = `Reviewed your digital setup: with a few targeted optimizations around your conversion tracking and search schema, your ${detectedCms} website can double its inbound inquiry rate.`;
  } else {
    opportunityPitchHook = `Impressive digital setup on ${detectedCms} with ${analytics.join(', ')} active. We can help you leverage automated lead enrichment and CRM follow-up to convert your existing traffic even faster.`;
  }

  return {
    url,
    cms: detectedCms,
    frameworks,
    analytics,
    hasSsl,
    hasMobileViewport,
    hasOpenGraph,
    hasSchemaJsonLd,
    detectedPainPoints,
    opportunityPitchHook,
  };
}

/**
 * Asynchronously fetches a live URL and returns its complete tech stack and gap analysis.
 */
export async function detectWebsiteTechStack(targetUrl: string, timeoutMs: number = 6000): Promise<TechStackReport> {
  let normalizedUrl = targetUrl.trim();
  if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
    normalizedUrl = `https://${normalizedUrl}`;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const res = await fetch(normalizedUrl, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: controller.signal,
      redirect: 'follow',
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const html = await res.text();
    return analyzeHtmlTechStack(html, normalizedUrl);
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === 'AbortError';
    // Graceful fallback for unreachable or non-responsive websites
    return {
      url: normalizedUrl,
      cms: 'Custom',
      frameworks: [],
      analytics: [],
      hasSsl: normalizedUrl.startsWith('https://'),
      hasMobileViewport: true,
      hasOpenGraph: false,
      hasSchemaJsonLd: false,
      detectedPainPoints: [
        isTimeout ? 'Website response timed out (>6s)' : 'Unable to inspect external domain directly',
      ],
      opportunityPitchHook: `We audited your online presence and identified opportunities to modernize your digital funnel and inbound lead capture.`,
    };
  }
}
