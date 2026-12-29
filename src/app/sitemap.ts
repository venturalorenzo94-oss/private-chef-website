import type { MetadataRoute } from 'next';
import { buildSitemap } from '@/lib/seo';
import { getBaseUrl } from '@/lib/site-url';

/** `/sitemap.xml`: one entry per language with `hreflang` alternates (criterion 4.6). */
export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemap(getBaseUrl());
}
