import type { MetadataRoute } from 'next';
import { buildRobots } from '@/lib/seo';
import { getBaseUrl } from '@/lib/site-url';

/** `/robots.txt`: scansione consentita a tutti, con sitemap assoluta (criterio 4.7). */
export default function robots(): MetadataRoute.Robots {
  return buildRobots(getBaseUrl());
}
