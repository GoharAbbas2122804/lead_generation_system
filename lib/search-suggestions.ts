export type WorldLocationOption = {
  label: string;
  country: string;
  lat: number;
  lng: number;
};

/**
 * Curated global cities & countries across A–Z for instant zero-latency prefix filtering,
 * complemented by live geocoding lookup for any city/town worldwide.
 */
export const WORLD_CITIES_AND_COUNTRIES: WorldLocationOption[] = [
  { label: 'Abu Dhabi, UAE', country: 'United Arab Emirates', lat: 24.4539, lng: 54.3773 },
  { label: 'Amsterdam, Netherlands', country: 'Netherlands', lat: 52.3676, lng: 4.9041 },
  { label: 'Athens, Greece', country: 'Greece', lat: 37.9838, lng: 23.7275 },
  { label: 'Atlanta, GA', country: 'United States', lat: 33.749, lng: -84.388 },
  { label: 'Auckland, New Zealand', country: 'New Zealand', lat: -36.8485, lng: 174.7633 },
  { label: 'Austin, TX', country: 'United States', lat: 30.2672, lng: -97.7431 },
  { label: 'Bangkok, Thailand', country: 'Thailand', lat: 13.7563, lng: 100.5018 },
  { label: 'Barcelona, Spain', country: 'Spain', lat: 41.3874, lng: 2.1686 },
  { label: 'Beijing, China', country: 'China', lat: 39.9042, lng: 116.4074 },
  { label: 'Berlin, Germany', country: 'Germany', lat: 52.52, lng: 13.405 },
  { label: 'Birmingham, UK', country: 'United Kingdom', lat: 52.4862, lng: -1.8904 },
  { label: 'Bogota, Colombia', country: 'Colombia', lat: 4.711, lng: -74.0721 },
  { label: 'Boston, MA', country: 'United States', lat: 42.3601, lng: -71.0589 },
  { label: 'Brisbane, Australia', country: 'Australia', lat: -27.4698, lng: 153.0251 },
  { label: 'Brussels, Belgium', country: 'Belgium', lat: 50.8503, lng: 4.3517 },
  { label: 'Bucharest, Romania', country: 'Romania', lat: 44.4268, lng: 26.1025 },
  { label: 'Budapest, Hungary', country: 'Hungary', lat: 47.4979, lng: 19.0402 },
  { label: 'Buenos Aires, Argentina', country: 'Argentina', lat: -34.6037, lng: -58.3816 },
  { label: 'Cairo, Egypt', country: 'Egypt', lat: 30.0444, lng: 31.2357 },
  { label: 'Calgary, Canada', country: 'Canada', lat: 51.0447, lng: -114.0719 },
  { label: 'Cape Town, South Africa', country: 'South Africa', lat: -33.9249, lng: 18.4241 },
  { label: 'Charlotte, NC', country: 'United States', lat: 35.2271, lng: -80.8431 },
  { label: 'Chicago, IL', country: 'United States', lat: 41.8781, lng: -87.6298 },
  { label: 'Copenhagen, Denmark', country: 'Denmark', lat: 55.6761, lng: 12.5683 },
  { label: 'Dallas, TX', country: 'United States', lat: 32.7767, lng: -96.797 },
  { label: 'Delhi, India', country: 'India', lat: 28.7041, lng: 77.1025 },
  { label: 'Denver, CO', country: 'United States', lat: 39.7392, lng: -104.9903 },
  { label: 'Doha, Qatar', country: 'Qatar', lat: 25.2854, lng: 51.531 },
  { label: 'Dubai, UAE', country: 'United Arab Emirates', lat: 25.2048, lng: 55.2708 },
  { label: 'Dublin, Ireland', country: 'Ireland', lat: 53.3498, lng: -6.2603 },
  { label: 'Edinburgh, UK', country: 'United Kingdom', lat: 55.9533, lng: -3.1883 },
  { label: 'Frankfurt, Germany', country: 'Germany', lat: 50.1109, lng: 8.6821 },
  { label: 'Gaborone, Botswana', country: 'Botswana', lat: -24.6282, lng: 25.9231 },
  { label: 'Galway, Ireland', country: 'Ireland', lat: 53.2707, lng: -9.0568 },
  { label: 'Gdansk, Poland', country: 'Poland', lat: 54.352, lng: 18.6466 },
  { label: 'Geneva, Switzerland', country: 'Switzerland', lat: 46.2044, lng: 6.1432 },
  { label: 'Genoa, Italy', country: 'Italy', lat: 44.4056, lng: 8.9463 },
  { label: 'Georgetown, Guyana', country: 'Guyana', lat: 6.8013, lng: -58.1551 },
  { label: 'Germany', country: 'Germany', lat: 51.1657, lng: 10.4515 },
  { label: 'Ghent, Belgium', country: 'Belgium', lat: 51.0543, lng: 3.7174 },
  { label: 'Glasgow, UK', country: 'United Kingdom', lat: 55.8642, lng: -4.2518 },
  { label: 'Gold Coast, Australia', country: 'Australia', lat: -28.0167, lng: 153.4 },
  { label: 'Gothenburg, Sweden', country: 'Sweden', lat: 57.7089, lng: 11.9746 },
  { label: 'Granada, Spain', country: 'Spain', lat: 37.1773, lng: -3.5986 },
  { label: 'Graz, Austria', country: 'Austria', lat: 47.0707, lng: 15.4395 },
  { label: 'Greece', country: 'Greece', lat: 39.0742, lng: 21.8243 },
  { label: 'Guadalajara, Mexico', country: 'Mexico', lat: 20.6597, lng: -103.3496 },
  { label: 'Guangzhou, China', country: 'China', lat: 23.1291, lng: 113.2644 },
  { label: 'Guatemala City, Guatemala', country: 'Guatemala', lat: 14.6349, lng: -90.5069 },
  { label: 'Gujranwala, Pakistan', country: 'Pakistan', lat: 32.1877, lng: 74.1945 },
  { label: 'Hamburg, Germany', country: 'Germany', lat: 53.5511, lng: 9.9937 },
  { label: 'Hanoi, Vietnam', country: 'Vietnam', lat: 21.0285, lng: 105.8542 },
  { label: 'Helsinki, Finland', country: 'Finland', lat: 60.1699, lng: 24.9384 },
  { label: 'Hong Kong', country: 'China', lat: 22.3193, lng: 114.1694 },
  { label: 'Houston, TX', country: 'United States', lat: 29.7604, lng: -95.3698 },
  { label: 'Islamabad, Pakistan', country: 'Pakistan', lat: 33.6844, lng: 73.0479 },
  { label: 'Istanbul, Turkey', country: 'Turkey', lat: 41.0082, lng: 28.9784 },
  { label: 'Jakarta, Indonesia', country: 'Indonesia', lat: -6.2088, lng: 106.8456 },
  { label: 'Jeddah, Saudi Arabia', country: 'Saudi Arabia', lat: 21.4858, lng: 39.1925 },
  { label: 'Johannesburg, South Africa', country: 'South Africa', lat: -26.2041, lng: 28.0473 },
  { label: 'Karachi, Pakistan', country: 'Pakistan', lat: 24.8607, lng: 67.0011 },
  { label: 'Kuala Lumpur, Malaysia', country: 'Malaysia', lat: 3.139, lng: 101.6869 },
  { label: 'Lahore, Pakistan', country: 'Pakistan', lat: 31.5204, lng: 74.3587 },
  { label: 'Las Vegas, NV', country: 'United States', lat: 36.1699, lng: -115.1398 },
  { label: 'Lisbon, Portugal', country: 'Portugal', lat: 38.7223, lng: -9.1393 },
  { label: 'London, UK', country: 'United Kingdom', lat: 51.5072, lng: -0.1276 },
  { label: 'Los Angeles, CA', country: 'United States', lat: 34.0522, lng: -118.2437 },
  { label: 'Madrid, Spain', country: 'Spain', lat: 40.4168, lng: -3.7038 },
  { label: 'Manchester, UK', country: 'United Kingdom', lat: 53.4808, lng: -2.2426 },
  { label: 'Manila, Philippines', country: 'Philippines', lat: 14.5995, lng: 120.9842 },
  { label: 'Melbourne, Australia', country: 'Australia', lat: -37.8136, lng: 144.9631 },
  { label: 'Mexico City, Mexico', country: 'Mexico', lat: 19.4326, lng: -99.1332 },
  { label: 'Miami, FL', country: 'United States', lat: 25.7617, lng: -80.1918 },
  { label: 'Milan, Italy', country: 'Italy', lat: 45.4642, lng: 9.19 },
  { label: 'Montreal, Canada', country: 'Canada', lat: 45.5017, lng: -73.5673 },
  { label: 'Mumbai, India', country: 'India', lat: 19.076, lng: 72.8777 },
  { label: 'Munich, Germany', country: 'Germany', lat: 48.1351, lng: 11.582 },
  { label: 'Nairobi, Kenya', country: 'Kenya', lat: -1.2921, lng: 36.8219 },
  { label: 'New York, NY', country: 'United States', lat: 40.7128, lng: -74.006 },
  { label: 'Osaka, Japan', country: 'Japan', lat: 34.6937, lng: 135.5023 },
  { label: 'Oslo, Norway', country: 'Norway', lat: 59.9139, lng: 10.7522 },
  { label: 'Ottawa, Canada', country: 'Canada', lat: 45.4215, lng: -75.6972 },
  { label: 'Paris, France', country: 'France', lat: 48.8566, lng: 2.3522 },
  { label: 'Perth, Australia', country: 'Australia', lat: -31.9505, lng: 115.8605 },
  { label: 'Phoenix, AZ', country: 'United States', lat: 33.4484, lng: -112.074 },
  { label: 'Prague, Czechia', country: 'Czechia', lat: 50.0755, lng: 14.4378 },
  { label: 'Riyadh, Saudi Arabia', country: 'Saudi Arabia', lat: 24.7136, lng: 46.6753 },
  { label: 'Rome, Italy', country: 'Italy', lat: 41.9028, lng: 12.4964 },
  { label: 'San Diego, CA', country: 'United States', lat: 32.7157, lng: -117.1611 },
  { label: 'San Francisco, CA', country: 'United States', lat: 37.7749, lng: -122.4194 },
  { label: 'Santiago, Chile', country: 'Chile', lat: -33.4489, lng: -70.6693 },
  { label: 'Sao Paulo, Brazil', country: 'Brazil', lat: -23.5505, lng: -46.6333 },
  { label: 'Seattle, WA', country: 'United States', lat: 47.6062, lng: -122.3321 },
  { label: 'Seoul, South Korea', country: 'South Korea', lat: 37.5665, lng: 126.978 },
  { label: 'Shanghai, China', country: 'China', lat: 31.2304, lng: 121.4737 },
  { label: 'Singapore', country: 'Singapore', lat: 1.3521, lng: 103.8198 },
  { label: 'Stockholm, Sweden', country: 'Sweden', lat: 59.3293, lng: 18.0686 },
  { label: 'Sydney, Australia', country: 'Australia', lat: -33.8688, lng: 151.2093 },
  { label: 'Taipei, Taiwan', country: 'Taiwan', lat: 25.033, lng: 121.5654 },
  { label: 'Tel Aviv, Israel', country: 'Israel', lat: 32.0853, lng: 34.7818 },
  { label: 'Tokyo, Japan', country: 'Japan', lat: 35.6762, lng: 139.6503 },
  { label: 'Toronto, ON', country: 'Canada', lat: 43.6532, lng: -79.3832 },
  { label: 'Vancouver, Canada', country: 'Canada', lat: 49.2827, lng: -123.1207 },
  { label: 'Vienna, Austria', country: 'Austria', lat: 48.2082, lng: 16.3738 },
  { label: 'Warsaw, Poland', country: 'Poland', lat: 52.2297, lng: 21.0122 },
  { label: 'Washington, DC', country: 'United States', lat: 38.9072, lng: -77.0369 },
  { label: 'Zurich, Switzerland', country: 'Switzerland', lat: 47.3769, lng: 8.5417 },
];

export const BUSINESS_NICHE_CATALOG: string[] = [
  'Accounting Firms',
  'Advertising Agencies',
  'Aesthetic Clinics',
  'AI Agents',
  'AI Customer Support',
  'Architects',
  'Auto Repair Shops',
  'B2B SaaS Seed',
  'Bakeries',
  'Barbershops',
  'Biotech Companies',
  'Boutique Hotels',
  'Car Dealerships',
  'CEO',
  'Chiropractors',
  'Cleaning Services',
  'Cloud MSPs',
  'Commercial Broker',
  'Commercial Electricians',
  'Construction Companies',
  'Consulting Firms',
  'Cosmetic Surgeons',
  'CRM Software',
  'Custom Software Development',
  'Cybersecurity MSP',
  'Dental Clinics',
  'Dentists',
  'Dermatology Clinics',
  'Digital Marketing Agency',
  'E-commerce Brands',
  'EdTech Series B',
  'Electricians',
  'Engineering Firms',
  'Event Planners',
  'Financial Advisors',
  'Fintech Platform',
  'Fintech Series A',
  'Fitness Studios',
  'Founder',
  'Full Stack Engineer',
  'General Contractors',
  'Graphic Design Studios',
  'Gyms & Fitness Centers',
  'Head of Growth',
  'Healthcare Clinics',
  'HealthTech Seed',
  'Home Builders',
  'Hospitality Groups',
  'HR Director',
  'HVAC Contractors',
  'Industrial Cleaning',
  'Insurance Agencies',
  'Interior Designers',
  'IT Services & MSPs',
  'Italian Restaurants',
  'Landscaping Companies',
  'Law Firms',
  'Logistics & Freight',
  'Luxury Waterfront',
  'Manufacturing Companies',
  'Marketing Automation',
  'Med Spas',
  'Mortgage Brokers',
  'Moving Companies',
  'New Construction Agent',
  'Operations Manager',
  'Orthodontists',
  'Penthouse Specialist',
  'Personal Injury Lawyers',
  'Pest Control Services',
  'Pharmacies',
  'Photography Studios',
  'Physical Therapy Clinics',
  'Plastic Surgeons',
  'Plumbing Contractors',
  'Project Management Tools',
  'Property Management',
  'Real Estate Agencies',
  'Real Estate Lawyers',
  'Recruiting Agencies',
  'Restaurants',
  'Roofing Contractors',
  'Roofing Specialists',
  'Security Services',
  'Senior React Developer',
  'SEO Agencies',
  'Single-Family Estates',
  'Social Media Manager',
  'Software Agencies',
  'Solar Installers',
  'Staffing Agencies',
  'Tech Startups',
  'Travel Agencies',
  'Trucking Companies',
  'UI/UX Design Studio',
  'Venture Capital Firms',
  'Veterinary Clinics',
  'VP of Marketing',
  'VP of Sales',
  'Waste Management',
  'Web Development Agencies',
  'Wholesale Distributors',
];

/**
 * Filter items so prefix matches (`startsWith`) appear first, followed by substring matches.
 */
export function filterPrefixFirst<T>(
  items: T[],
  query: string,
  getText: (item: T) => string,
  limit = 15
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return items.slice(0, limit);

  const starts: T[] = [];
  const contains: T[] = [];
  for (const item of items) {
    const text = getText(item).toLowerCase();
    if (text.startsWith(q)) {
      starts.push(item);
    } else if (text.includes(q)) {
      contains.push(item);
    }
  }
  return [...starts, ...contains].slice(0, limit);
}

/**
 * Search global cities & countries via Open-Meteo Geocoding API merged with local curated list,
 * prioritizing prefix (`startsWith`) matches.
 */
export async function searchWorldLocations(query: string): Promise<WorldLocationOption[]> {
  const q = query.trim();
  const localMatches = filterPrefixFirst(
    WORLD_CITIES_AND_COUNTRIES,
    q,
    (item) => item.label,
    15
  );

  if (!q) return localMatches;

  try {
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=15&language=en&format=json`,
      { cache: 'no-store' }
    );
    if (!res.ok) return localMatches;
    const data = (await res.json()) as {
      results?: Array<{
        name: string;
        country?: string;
        admin1?: string;
        latitude: number;
        longitude: number;
      }>;
    };

    const remote: WorldLocationOption[] = (data.results || []).map((r) => {
      const parts = [r.name];
      if (r.admin1 && r.admin1 !== r.name) parts.push(r.admin1);
      if (r.country && r.country !== r.name) parts.push(r.country);
      return {
        label: parts.join(', '),
        country: r.country || r.name,
        lat: r.latitude,
        lng: r.longitude,
      };
    });

    const merged = [...localMatches];
    const seen = new Set(merged.map((m) => m.label.toLowerCase()));
    for (const item of remote) {
      if (!seen.has(item.label.toLowerCase())) {
        seen.add(item.label.toLowerCase());
        merged.push(item);
      }
    }

    return filterPrefixFirst(merged, q, (item) => item.label, 15);
  } catch {
    return localMatches;
  }
}
