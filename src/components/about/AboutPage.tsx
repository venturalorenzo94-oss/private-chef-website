import Image from 'next/image';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import marco from '@assets/marco.webp';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { pagePath } from '@/lib/i18n/paths';
import { GoldRule } from '../motion/GoldRule';
import { Reveal } from '../motion/Reveal';
import styles from './AboutPage.module.css';

export interface AboutPageProps {
  lang: Locale;
  dict: Dictionary;
}

/** About page: introduction of Marco with a photo, then the invitation to request a quote. */
export function AboutPage({ lang, dict }: Readonly<AboutPageProps>) {
  const content = dict.aboutPage;
  const cta = dict.servicePage;
  const [first, ...rest] = content.paragraphs;

  return (
    <section className={`band ${styles.page}`}>
      <div className="wrap">
        <Link className="back" href={pagePath(lang, 'home')}>
          {dict.backHome}
        </Link>
        <div className={styles.grid}>
          {/* CSS-only entrance: content visible when the page opens, without waiting for
              JavaScript. */}
          <div className={`${styles.copy} enter`}>
            <span className="eyebrow">{content.eyebrow}</span>
            <h1 className={styles.title}>{content.title}</h1>
            <GoldRule className={styles.rule} delay={0.4} />
            <p className={styles.lead}>{first}</p>
            {rest.map((paragraph) => (
              <p key={paragraph} className={styles.text}>
                {paragraph}
              </p>
            ))}
          </div>
          <div className={`${styles.media} enter`} style={{ '--i': 2 } as CSSProperties}>
            <Image
              src={marco}
              alt={content.photoAlt}
              className={styles.image}
              sizes="(max-width: 820px) 360px, 440px"
              preload
            />
          </div>
        </div>

        <Reveal className={styles.cta}>
          <h2>{cta.ctaTitle}</h2>
          <p>{cta.ctaText}</p>
          <Link className="btn" href={pagePath(lang, 'quote')}>
            {cta.cta}
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
