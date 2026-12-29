// Pure functions for SEO metadata (Next.js Metadata API). The base URL is always passed as an
// argument: no access to `process.env`.
import type { Metadata, MetadataRoute } from 'next';
import { ADMIN_PAGE } from './gift-card-admin-auth';
import { defaultLocale, locales, ogLocales, SITE_NAME, type Locale } from './i18n/config';
import type { Dictionary } from './i18n/get-dictionary';
import { pagePath, pages, type PageKey } from './i18n/paths';
import { absoluteUrl } from './site-url';

/** Public path of the Open Graph image. */
const OG_IMAGE_PATH = '/og-image.png';
const OG_IMAGE_WIDTH = 1200;
const OG_IMAGE_HEIGHT = 630;

/** Absolute URL of a page for each supported language. */
function localizedUrls(base: string, page: PageKey): Record<Locale, string> {
  return Object.fromEntries(
    locales.map((locale) => [locale, absoluteUrl(base, pagePath(locale, page))]),
  ) as Record<Locale, string>;
}

/** Metadata of a page in the given language, with canonical and `hreflang` alternates. */
export function buildPageMetadata(
  locale: Locale,
  page: PageKey,
  dict: Dictionary,
  base: string,
): Metadata {
  const { title, description } = dict.meta[page];
  const urls = localizedUrls(base, page);
  const canonical = urls[locale];

  return {
    metadataBase: new URL(base),
    title,
    description,
    alternates: {
      canonical,
      languages: { ...urls, 'x-default': urls[defaultLocale] },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
      locale: ogLocales[locale],
      siteName: SITE_NAME,
      images: [
        {
          url: absoluteUrl(base, OG_IMAGE_PATH),
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
        },
      ],
    },
    icons: { icon: '/icon.png', apple: '/apple-icon.png' },
  };
}

/** Sitemap with one entry per page and language, each with its `hreflang` alternates. */
export function buildSitemap(base: string): MetadataRoute.Sitemap {
  return pages.flatMap((page) => {
    const urls = localizedUrls(base, page);
    return locales.map((locale) => ({
      url: urls[locale],
      alternates: { languages: { ...urls } },
    }));
  });
}

/**
 * Robots: crawling allowed for everyone except restricted pages and APIs, with an absolute sitemap.
 */
export function buildRobots(base: string): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', ADMIN_PAGE] },
    sitemap: absoluteUrl(base, '/sitemap.xml'),
  };
}
