// tests/unit/tech-detector.test.ts — Unit Test Suite for Website Tech-Stack & Opportunity Detector
import { analyzeHtmlTechStack } from '../../lib/scraper/tech-detector';

export async function runTechDetectorUnitTests(): Promise<{ passed: number; failed: number }> {
  let passed = 0;
  let failed = 0;

  function assert(cond: boolean, name: string, detail?: string) {
    if (cond) {
      console.log(`    ✓ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`    ✗ [FAIL] ${name} ${detail ? `(${detail})` : ''}`);
      failed++;
    }
  }

  console.log('  ▶ Testing Website Tech-Stack & Opportunity Detector...');

  // 1. WordPress CMS Detection
  const wpHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <link rel="stylesheet" href="/wp-content/themes/reputation/style.css">
        <script src="/wp-includes/js/jquery.js"></script>
      </head>
      <body><h1>WordPress Business</h1></body>
    </html>
  `;
  const wpReport = analyzeHtmlTechStack(wpHtml, 'https://wordpressfirm.com');
  assert(wpReport.cms === 'WordPress', 'Identifies WordPress CMS accurately');
  assert(
    wpReport.detectedPainPoints.some((p) => p.includes('Meta Pixel')),
    'Detects missing Meta Pixel retargeting deficiency'
  );
  assert(
    wpReport.opportunityPitchHook.includes('WordPress'),
    'Synthesizes tailored pitch hook addressing WordPress'
  );

  // 2. Shopify Ecommerce Detection
  const shopifyHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <script src="https://cdn.shopify.com/s/files/1/0000/theme.js"></script>
        <script src="https://connect.facebook.net/en_US/fbevents.js"></script>
        <script src="https://www.googletagmanager.com/gtag/js?id=G-99887766"></script>
        <script type="application/ld+json">{"@context":"https://schema.org","@type":"Product"}</script>
      </head>
      <body>Shopify Brand</body>
    </html>
  `;
  const shopifyReport = analyzeHtmlTechStack(shopifyHtml, 'https://apparelstore.com');
  assert(shopifyReport.cms === 'Shopify', 'Identifies Shopify platform accurately');
  assert(
    shopifyReport.analytics.includes('Meta Pixel') &&
      shopifyReport.analytics.includes('Google Analytics 4'),
    'Detects active Meta Pixel and Google Analytics 4 tags'
  );
  assert(shopifyReport.hasSchemaJsonLd === true, 'Validates present Schema JSON-LD metadata');

  // 3. Webflow Platform Detection
  const webflowHtml = `
    <!DOCTYPE html>
    <html data-wf-page="6000000" data-wf-site="7000000">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <link rel="stylesheet" href="https://assets.website-files.com/webflow.css">
      </head>
      <body>Webflow Design</body>
    </html>
  `;
  const webflowReport = analyzeHtmlTechStack(webflowHtml, 'https://saaslanding.io');
  assert(webflowReport.cms === 'Webflow', 'Identifies Webflow from data-wf signatures');

  // 4. Next.js / React SSR Detection
  const nextHtml = `
    <!DOCTYPE html>
    <html>
      <head><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
      <body>
        <div id="__next">App</div>
        <script id="__NEXT_DATA__" type="application/json">{}</script>
        <script src="/_next/static/chunks/main.js"></script>
      </body>
    </html>
  `;
  const nextReport = analyzeHtmlTechStack(nextHtml, 'https://modernstack.tech');
  assert(nextReport.cms === 'Next.js', 'Identifies Next.js from __NEXT_DATA__');
  assert(nextReport.frameworks.includes('React'), 'Detects React framework');

  // 5. Mobile Viewport & SSL Signals
  const badHtml = `<html><head><title>Unoptimized Old Site</title></head><body>No viewport</body></html>`;
  const badReport = analyzeHtmlTechStack(badHtml, 'http://insecure-site.com');
  assert(badReport.hasMobileViewport === false, 'Flags missing mobile viewport');
  assert(badReport.hasSsl === false, 'Flags insecure non-SSL http protocol');
  assert(
    badReport.detectedPainPoints.some((p) => p.includes('Mobile Viewport')),
    'Includes Google mobile-first ranking penalty warning'
  );

  return { passed, failed };
}

if (process.argv[1]?.endsWith('tech-detector.test.ts')) {
  runTechDetectorUnitTests().then(({ passed, failed }) => {
    console.log(`\nResults: ${passed} passed, ${failed} failed`);
    if (failed > 0) process.exit(1);
  });
}
