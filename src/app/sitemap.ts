import type { MetadataRoute } from 'next';
import { buildSitemap } from '@/lib/seo';
import { getBaseUrl } from '@/lib/site-url';

/** `/sitemap.xml`: una voce per lingua con alternativi `hreflang` (criterio 4.6). */
export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemap(getBaseUrl());
}
