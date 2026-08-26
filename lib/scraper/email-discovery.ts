import dns from 'node:dns/promises';
import net from 'node:net';

export interface EnrichmentResult {
  emails: string[];
  socials: {
    linkedin?: string;
    facebook?: string;
    instagram?: string;
    twitter?: string;
  };
}

const JUNK_DOMAINS = new Set(['wixpress.com', 'sentry.io', 'example.com', 'domain.com', 'schema.org', 'format.com']);
const MAX_HTML_BYTES = 1_500_000;
const FETCH_TIMEOUT_MS = 7_000;

function isPrivateIp(address: string): boolean {
  const version = net.isIP(address);
  if (version === 4) {
    const parts = address.split('.').map(Number);
    return parts[0] === 0 || parts[0] === 10 || parts[0] === 127 || (parts[0] === 169 && parts[1] === 254) || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) || (parts[0] === 192 && parts[1] === 168);
  }
  if (version === 6) {
    const normalized = address.toLowerCase();
    return normalized === '::1' || normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe80') || normalized.startsWith('::ffff:127.') || normalized.startsWith('::ffff:10.') || normalized.startsWith('::ffff:192.168.');
  }
  return true;
}

export function isSafeUrl(urlStr: string): boolean {
  try {
    const url = new URL(urlStr);
    const hostname = url.hostname.toLowerCase();
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    if (!hostname || hostname === 'localhost' || hostname === 'loopback' || hostname.endsWith('.local') || hostname.endsWith('.internal') || hostname.endsWith('.localhost')) return false;
    if (net.isIP(hostname) && isPrivateIp(hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

async function isSafeRemoteUrl(urlStr: string): Promise<boolean> {
  if (!isSafeUrl(urlStr)) return false;
  const url = new URL(urlStr);
  const addresses = await dns.lookup(url.hostname, { all: true, verbatim: true });
  return addresses.length > 0 && addresses.every(({ address }) => !isPrivateIp(address));
}

function normalizeUrl(websiteUrl: string): string | null {
  const trimmed = websiteUrl.trim();
  if (!trimmed) return null;
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return isSafeUrl(normalized) ? normalized : null;
}

async function readHtml(response: Response): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_HTML_BYTES) break;
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

async function fetchHtml(pageUrl: string, initialHostname: string, depth = 0): Promise<string> {
  if (depth > 3) return '';
  if (!(await isSafeRemoteUrl(pageUrl))) return '';

  const url = new URL(pageUrl);
  const currentHost = url.hostname.toLowerCase();
  const initHost = initialHostname.toLowerCase();
  const isSameDomain = currentHost === initHost || currentHost.endsWith('.' + initHost) || initHost.endsWith('.' + currentHost);
  if (!isSameDomain) return '';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'manual',
      headers: { 'User-Agent': 'LeadPilotBot/1.0 (+https://leadpilot.local)', Accept: 'text/html,application/xhtml+xml' },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (location) {
        const nextUrl = new URL(location, url).toString();
        return fetchHtml(nextUrl, initialHostname, depth + 1);
      }
      return '';
    }

    if (!response.ok) return '';
    const contentType = response.headers.get('content-type') || '';
    if (contentType && !contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) return '';
    return readHtml(response);
  } catch {
    return '';
  } finally {
    clearTimeout(timeoutId);
  }
}

function collectMatches(html: string, emails: Set<string>, socials: EnrichmentResult['socials']) {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  for (const match of html.match(emailRegex) || []) {
    const email = match.toLowerCase().replace(/[),.;:]+$/, '');
    const domain = email.split('@')[1] || '';
    if (!JUNK_DOMAINS.has(domain) && email.length < 100) emails.add(email);
  }
  const findSocial = (pattern: RegExp) => html.match(pattern)?.[1];
  socials.linkedin ||= findSocial(/href=["'](https?:\/\/(?:www\.)?linkedin\.com\/[^\s"']+)["']/i);
  socials.facebook ||= findSocial(/href=["'](https?:\/\/(?:www\.)?facebook\.com\/[^\s"']+)["']/i);
  socials.instagram ||= findSocial(/href=["'](https?:\/\/(?:www\.)?instagram\.com\/[^\s"']+)["']/i);
  socials.twitter ||= findSocial(/href=["'](https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[^\s"']+)["']/i);
}

export async function discoverEmailsFromWebsite(websiteUrl: string): Promise<EnrichmentResult> {
  const emails = new Set<string>();
  const socials: EnrichmentResult['socials'] = {};
  const normalizedUrl = normalizeUrl(websiteUrl);
  if (!normalizedUrl) return { emails: [], socials };

  try {
    const parsed = new URL(normalizedUrl);
    const initialHostname = parsed.hostname;
    const origin = parsed.origin;
    const paths = [normalizedUrl, `${origin}/contact`, `${origin}/about`, `${origin}/contact-us`, `${origin}/team`];
    const htmlContents = await Promise.all(paths.slice(0, 3).map((url) => fetchHtml(url, initialHostname)));
    htmlContents.forEach((html) => collectMatches(html, emails, socials));
  } catch (error) {
    console.warn(`Failed to discover emails for ${websiteUrl}:`, error);
  }

  // Never invent an address. An empty result is more trustworthy than a guessed mailbox.
  return { emails: Array.from(emails), socials };
}
