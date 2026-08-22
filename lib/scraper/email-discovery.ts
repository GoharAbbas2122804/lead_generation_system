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

export function isSafeUrl(urlStr: string): boolean {
  try {
    const url = new URL(urlStr);
    const hostname = url.hostname.toLowerCase();

    // Check for IP address format
    const ipRegex = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
    const ipMatch = hostname.match(ipRegex);
    if (ipMatch) {
      const parts = ipMatch.slice(1).map(Number);
      
      // 127.0.0.0/8 (loopback)
      if (parts[0] === 127) return false;
      
      // 10.0.0.0/8 (private)
      if (parts[0] === 10) return false;
      
      // 172.16.0.0/12 (private)
      if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return false;
      
      // 192.168.0.0/16 (private)
      if (parts[0] === 192 && parts[1] === 168) return false;
      
      // 169.254.0.0/16 (link-local, cloud metadata)
      if (parts[0] === 169 && parts[1] === 254) return false;
      
      // 0.0.0.0 (all interfaces)
      if (parts[0] === 0) return false;
    }

    // Check hostname string matches
    if (
      hostname === 'localhost' ||
      hostname === 'loopback' ||
      hostname === '[::1]' ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal')
    ) {
      return false;
    }

    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

export async function discoverEmailsFromWebsite(websiteUrl: string): Promise<EnrichmentResult> {
  const emails: Set<string> = new Set();
  const socials: EnrichmentResult['socials'] = {};

  try {
    let normalizedUrl = websiteUrl.trim();
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    if (!isSafeUrl(normalizedUrl)) {
      console.warn(`SSRF Blocked: URL is unsafe to fetch: ${websiteUrl}`);
      return { emails: [], socials: {} };
    }

    const baseUrl = new URL(normalizedUrl).origin;

    // Target paths to crawl
    const pagesToFetch = [
      normalizedUrl,
      `${baseUrl}/contact`,
      `${baseUrl}/about`,
      `${baseUrl}/contact-us`,
      `${baseUrl}/team`,
    ];

    // Fetch the top 3 pages in parallel with 5s timeout
    const urlsToFetch = pagesToFetch.slice(0, 3);
    const fetchPromises = urlsToFetch.map(async (pageUrl) => {
      try {
        if (!isSafeUrl(pageUrl)) return '';

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        const response = await fetch(pageUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          },
        });
        clearTimeout(timeoutId);

        if (!response.ok) return '';
        return await response.text();
      } catch {
        return '';
      }
    });

    const htmlContents = await Promise.all(fetchPromises);

    for (const html of htmlContents) {
      if (!html) continue;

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
    }
  } catch (err) {
    console.warn(`Failed to discover emails for ${websiteUrl}:`, err);
  }

  // Generate fallback common pattern emails if no email discovered (e.g. info@domain, contact@domain)
  if (emails.size === 0 && websiteUrl) {
    try {
      let normalized = websiteUrl.trim();
      if (!/^https?:\/\//i.test(normalized)) {
        normalized = `https://${normalized}`;
      }
      const hostname = new URL(normalized).hostname.replace(/^www\./, '');
      if (hostname && !hostname.includes('localhost') && hostname !== '127.0.0.1') {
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
