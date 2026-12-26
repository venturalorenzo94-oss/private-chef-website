import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AboutPage } from '@/components/about/AboutPage';
import { GiftCardPage } from '@/components/gift-card/GiftCardPage';
import { PrivacyPage } from '@/components/privacy/PrivacyPage';
import { QuotePage } from '@/components/quote/QuotePage';
import { ServicePage } from '@/components/services/ServicePage';
import { SiteHeader } from '@/components/SiteHeader';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { isServicePage, pageFromSlug, pageSlugs, type SubPageKey } from '@/lib/i18n/paths';
import { buildPageMetadata } from '@/lib/seo';
import { getBaseUrl } from '@/lib/site-url';

type SubPageParams = Promise<{ lang: string; slug: string }>;

/** Sottopagine con slug localizzati: `/it/preventivo`, `/en/quote`, `/it/cena-privata`, … */
export function generateStaticParams({ params }: { params: { lang: string } }) {
  if (!isLocale(params.lang)) return [];
  const lang = params.lang;
  return Object.values(pageSlugs).map((slugs) => ({ slug: slugs[lang] }));
}

/** Slug non previsti (anche quelli dell'altra lingua) producono 404. */
export const dynamicParams = false;

async function resolvePage(params: SubPageParams): Promise<{ lang: Locale; page: SubPageKey }> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const page = pageFromSlug(lang, slug);
  if (!page) notFound();
  return { lang, page };
}

export async function generateMetadata({ params }: { params: SubPageParams }): Promise<Metadata> {
  const { lang, page } = await resolvePage(params);
  return buildPageMetadata(lang, page, getDictionary(lang), getBaseUrl());
}

export default async function SubPage({ params }: { params: SubPageParams }) {
  const { lang, page } = await resolvePage(params);
  const dict = getDictionary(lang);

  return (
    <>
      <SiteHeader lang={lang} page={page} labels={dict} />
      <main className="page-main">
        {page === 'about' && <AboutPage lang={lang} dict={dict} />}
        {page === 'quote' && <QuotePage lang={lang} dict={dict} />}
        {page === 'giftCard' && <GiftCardPage lang={lang} dict={dict} />}
        {isServicePage(page) && <ServicePage lang={lang} page={page} dict={dict} />}
        {page === 'privacy' && <PrivacyPage lang={lang} dict={dict} />}
      </main>
    </>
  );
}
