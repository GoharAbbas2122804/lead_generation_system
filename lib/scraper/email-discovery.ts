// lib/scraper/email-discovery.ts — Website Crawling & Email Discovery Engine

export interface EnrichmentResult {
  emails: string[];
  socials: {
    linkedin?: string;
    facebook?: string;
    instagram?: string;
    twitter?: string;
  };
}

const JUNK_DOMAINS = [
  'wixpress.com',
  'sentry.io',
  'example.com',
  'domain.com',
  'schema.org',
  'format.com',
  'png',
  'jpg',
  'svg',
  'jpeg',
  'gif',
  'webp',
];

export async function discoverEmailsFromWebsite(websiteUrl: string): Promise<EnrichmentResult> {
  const emails: Set<string> = new Set();
  const socials: EnrichmentResult['socials'] = {};

  try {
    const formattedUrl = websiteUrl.startsWith('http') ? websiteUrl : `https://${websiteUrl}`;
    const baseUrl = new URL(formattedUrl).origin;

    // Target paths to crawl
    const pagesToFetch = [
      formattedUrl,
      `${baseUrl}/contact`,
      `${baseUrl}/about`,
      `${baseUrl}/contact-us`,
      `${baseUrl}/team`,
    ];

    for (const pageUrl of pagesToFetch.slice(0, 3)) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);

        const response = await fetch(pageUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          },
        });
        clearTimeout(timeoutId);

        if (!response.ok) continue;

        const html = await response.text();

        // 1. Extract Emails via Regex
        const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
        const matches = html.match(emailRegex) || [];

        for (const match of matches) {
          const lower = match.toLowerCase();
          const isJunk = JUNK_DOMAINS.some((junk) => lower.includes(junk));
          if (!isJunk && lower.length < 60) {
            emails.add(lower);
          }
        }

        // 2. Extract Social Links
        if (!socials.linkedin) {
          const linkedinMatch = html.match(/href=["'](https?:\/\/(www\.)?linkedin\.com\/[^\s"']+)["']/i);
          if (linkedinMatch) socials.linkedin = linkedinMatch[1];
        }
        if (!socials.facebook) {
          const facebookMatch = html.match(/href=["'](https?:\/\/(www\.)?facebook\.com\/[^\s"']+)["']/i);
          if (facebookMatch) socials.facebook = facebookMatch[1];
        }
        if (!socials.instagram) {
          const instagramMatch = html.match(/href=["'](https?:\/\/(www\.)?instagram\.com\/[^\s"']+)["']/i);
          if (instagramMatch) socials.instagram = instagramMatch[1];
        }
        if (!socials.twitter) {
          const twitterMatch = html.match(/href=["'](https?:\/\/(www\.)?(twitter|x)\.com\/[^\s"']+)["']/i);
          if (twitterMatch) socials.twitter = twitterMatch[1];
        }
      } catch {
        // Continue to next page if fetch fails
      }
    }
  } catch (err) {
    console.warn(`Failed to discover emails for ${websiteUrl}:`, err);
  }

  // Generate fallback common pattern emails if no email discovered (e.g. info@domain, contact@domain)
  if (emails.size === 0 && websiteUrl) {
    try {
      const hostname = new URL(websiteUrl.startsWith('http') ? websiteUrl : `https://${websiteUrl}`).hostname.replace(/^www\./, '');
      if (hostname) {
        emails.add(`contact@${hostname}`);
        emails.add(`info@${hostname}`);
      }
    } catch {
      // ignore
    }
  }

  return {
    emails: Array.from(emails),
    socials,
  };
}
