import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { SiteBackdrop } from '@/components/SiteBackdrop';
import { SiteFooter } from '@/components/SiteFooter';
import { fontVariables } from '@/lib/fonts';
import { isLocale, locales } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { pagePath } from '@/lib/i18n/paths';
import '../globals.css';

/** Parametri del segmento `[lang]`: in Next.js 16 `params` è una Promise. */
type LangParams = Promise<{ lang: string }>;

/** Solo `/it` ed `/en` vengono generate in Build. */
export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

/** Ogni altro valore del segmento produce 404 tramite `global-not-found.tsx`. */
export const dynamicParams = false;

/**
 * Root layout comune a tutte le pagine: `<html lang>` nella lingua della pagina e piè di
 * pagina. L'intestazione è nelle singole pagine perché il
 * Selettore_Lingua deve conoscere la pagina corrente.
 */
export default async function RootLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: LangParams;
}) {
  const { lang } = await params;
  // Difesa aggiuntiva oltre a `dynamicParams = false`.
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
