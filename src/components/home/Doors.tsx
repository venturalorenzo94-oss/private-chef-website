import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { pagePath } from '@/lib/i18n/paths';
import { Reveal } from '../motion/Reveal';
import styles from './Doors.module.css';

export interface DoorsProps {
  lang: Locale;
  content: Dictionary['doors'];
}

/**
 * Due metà a tutta larghezza: Gift card (nero) e Preventivo (crema). Il blocco colorato è
 * fermo, entra solo il contenuto, allineato alla colonna `.wrap` delle altre sezioni.
 */
export function Doors({ lang, content }: Readonly<DoorsProps>) {
  const doors = [
    { key: 'gift', href: pagePath(lang, 'giftCard'), text: content.giftCard, style: styles.gift },
    { key: 'quote', href: pagePath(lang, 'quote'), text: content.quote, style: styles.quote },
  ];

  return (
    <section className={styles.doors}>
      {doors.map(({ key, href, text, style }, index) => (
        <Link key={key} href={href} className={`${styles.door} ${style}`}>
          <Reveal className={styles.inner} delay={index * 0.12}>
            <div>
              <span className={`eyebrow ${styles.eyebrow}`}>{text.eyebrow}</span>
              <h2 className={styles.title}>{text.title}</h2>
              <span className={styles.rule} aria-hidden="true" />
            </div>
            <p className={styles.text}>{text.text}</p>
            <span className={styles.go}>
              {text.cta} <b aria-hidden="true">→</b>
            </span>
          </Reveal>
        </Link>
      ))}
    </section>
  );
}
