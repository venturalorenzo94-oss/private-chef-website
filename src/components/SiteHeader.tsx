import Image from 'next/image';
import Link from 'next/link';
import logoMark from '@assets/logo_mark.webp';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { pagePath, type PageKey } from '@/lib/i18n/paths';
import { HeaderFrame } from './HeaderFrame';
import { LanguageSwitcher } from './LanguageSwitcher';
import { SiteMenu, type SiteMenuItem } from './SiteMenu';
import styles from './SiteHeader.module.css';

export interface SiteHeaderProps {
  lang: Locale;
  /** Current page: the language switcher leads to the same page in the other language. */
  page: PageKey;
  labels: Pick<Dictionary, 'header' | 'nav' | 'languageSwitcher'>;
}

/**
 * Fixed header: MR monogram (link to the home page) on the left, language switcher and drop-down
 * menu on the right. Becomes compact on scroll. Services and Contacts are anchors; About, Quotes
 * and Gift card are pages.
 */
export function SiteHeader({ lang, page, labels }: Readonly<SiteHeaderProps>) {
  const home = pagePath(lang, 'home');
  const items: SiteMenuItem[] = [
    { href: home, label: labels.nav.home },
    { href: pagePath(lang, 'about'), label: labels.nav.about },
    { href: `${home}#servizi`, label: labels.nav.services },
    { href: pagePath(lang, 'quote'), label: labels.nav.quote },
    { href: pagePath(lang, 'giftCard'), label: labels.nav.giftCard },
    { href: '#contatti', label: labels.nav.contacts },
  ];

  return (
    <HeaderFrame className={styles.header}>
      <div className={styles.bar}>
        <Link href={home} className={styles.mark} aria-label={labels.header.homeLabel}>
          <Image src={logoMark} alt="" className={styles.logo} preload />
        </Link>
        <div className={styles.controls}>
          <LanguageSwitcher lang={lang} page={page} labels={labels.languageSwitcher} />
          <SiteMenu items={items} label={labels.header.menu} navLabel={labels.header.navLabel} />
        </div>
      </div>
    </HeaderFrame>
  );
}
