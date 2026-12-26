// Funzioni pure per i metadati SEO (Metadata API di Next.js).
// L'URL_Base viene sempre passato come argomento: nessun accesso a `process.env`.
import type { Metadata, MetadataRoute } from 'next';
import { ADMIN_PAGE } from './gift-card-admin-auth';
import { defaultLocale, locales, ogLocales, SITE_NAME, type Locale } from './i18n/config';
import type { Dictionary } from './i18n/get-dictionary';
import { pagePath, pages, type PageKey } from './i18n/paths';
import { absoluteUrl } from './site-url';

/** Percorso pubblico dell'immagine Open Graph. */
const OG_IMAGE_PATH = '/og-image.png';
const OG_IMAGE_WIDTH = 1200;
const OG_IMAGE_HEIGHT = 630;

/** URL assoluto di una pagina per ciascuna Lingua_Supportata. */
function localizedUrls(base: string, page: PageKey): Record<Locale, string> {
  return Object.fromEntries(
    locales.map((locale) => [locale, absoluteUrl(base, pagePath(locale, page))]),
  ) as Record<Locale, string>;
}

/** Metadati di una pagina nella lingua indicata, con canonical e alternativi `hreflang`. */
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

/** Sitemap con una voce per pagina e lingua, ciascuna con gli alternativi `hreflang`. */
export function buildSitemap(base: string): MetadataRoute.Sitemap {
  return pages.flatMap((page) => {
    const urls = localizedUrls(base, page);
    return locales.map((locale) => ({
      url: urls[locale],
      alternates: { languages: { ...urls } },
    }));
  });
}

/** Robots: scansione consentita a tutti tranne pagine riservate e API, con sitemap assoluta. */
export function buildRobots(base: string): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', ADMIN_PAGE] },
    sitemap: absoluteUrl(base, '/sitemap.xml'),
  };
}
