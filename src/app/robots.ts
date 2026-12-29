import type { MetadataRoute } from 'next';
import { buildRobots } from '@/lib/seo';
import { getBaseUrl } from '@/lib/site-url';

/** `/robots.txt`: crawling allowed for everyone, with an absolute sitemap (criterion 4.7). */
export default function robots(): MetadataRoute.Robots {
  return buildRobots(getBaseUrl());
}
