import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AboutCard } from '@/components/home/AboutCard';
import { Doors } from '@/components/home/Doors';
import { Intro } from '@/components/home/Intro';
import { Services } from '@/components/home/Services';
import { SiteHeader } from '@/components/SiteHeader';
import { isLocale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { pagePath } from '@/lib/i18n/paths';
import { buildPageMetadata } from '@/lib/seo';
import { getBaseUrl } from '@/lib/site-url';

type HomeParams = Promise<{ lang: string }>;

export async function generateMetadata({ params }: { params: HomeParams }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return buildPageMetadata(lang, 'home', getDictionary(lang), getBaseUrl());
}

/**
 * Home page made of glass panels: hero with portrait, services, the two halves leading to Gift card
 * and Quote, and the card leading to the About page.
 */
export default async function HomePage({ params }: { params: HomeParams }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = getDictionary(lang);

  return (
    <>
      <SiteHeader lang={lang} page="home" labels={dict} />
      <main>
        <Intro
          content={dict.intro}
          quoteHref={pagePath(lang, 'quote')}
          aboutHref={pagePath(lang, 'about')}
        />
        <Services lang={lang} content={dict.services} />
        <Doors lang={lang} content={dict.doors} />
        <AboutCard lang={lang} content={dict.aboutCard} />
      </main>
    </>
  );
}
