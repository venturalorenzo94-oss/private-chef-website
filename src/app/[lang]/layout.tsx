import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { SiteBackdrop } from '@/components/SiteBackdrop';
import { SiteFooter } from '@/components/SiteFooter';
import { fontVariables } from '@/lib/fonts';
import { isLocale, locales } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { pagePath } from '@/lib/i18n/paths';
import '../globals.css';

/** Parameters of the `[lang]` segment: in Next.js 16 `params` is a Promise. */
type LangParams = Promise<{ lang: string }>;

/** Only `/it` and `/en` are generated at build time. */
export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

/** Any other value of the segment returns 404 through `global-not-found.tsx`. */
export const dynamicParams = false;

/**
 * Root layout shared by all pages: `<html lang>` in the page language and the footer. The header is
 * in the individual pages because the language switcher must know the current page.
 */
export default async function RootLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: LangParams;
}) {
  const { lang } = await params;
  // Extra safeguard on top of `dynamicParams = false`.
  if (!isLocale(lang)) notFound();
  const dict = getDictionary(lang);

  return (
    <html lang={lang} className={fontVariables}>
      <body>
        <SiteBackdrop />
        {children}
        <SiteFooter labels={dict.footer} privacyHref={pagePath(lang, 'privacy')} />
      </body>
    </html>
  );
}
