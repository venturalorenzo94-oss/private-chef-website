import Image from 'next/image';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import ritratto from '@assets/ritratto.webp';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import styles from './Intro.module.css';

export interface IntroProps {
  content: Dictionary['intro'];
  /** Path of the Quote page in the current language. */
  quoteHref: string;
  /** Path of the About page in the current language. */
  aboutHref: string;
}

/** Position in the entrance cascade (delay calculated in CSS). */
const step = (index: number) => ({ '--i': index }) as CSSProperties;

/**
 * Full-height hero: text on the left with a cascading entrance (CSS only, no waiting for
 * JavaScript), Marco's portrait on the right with a gold frame and the "Scroll" hint.
 */
export function Intro({ content, quoteHref, aboutHref }: Readonly<IntroProps>) {
  return (
    <section className={`band ${styles.hero}`} id="chi-sono">
      <div className={`wrap ${styles.grid}`}>
        <div className={styles.copy}>
          <span className={`eyebrow enter`} style={step(0)}>
            {content.eyebrow}
          </span>
          <h1 className={`${styles.title} enter`} style={step(1)}>
            {content.title}
          </h1>
          <span className={styles.rule} style={step(2)} aria-hidden="true" />
          <p className={`${styles.text} enter`} style={step(3)}>
            {content.text}
          </p>
          <div className={`actions enter`} style={step(4)}>
            <Link className="btn" href={quoteHref}>
              {content.ctaQuote}
            </Link>
            <a className="btn btn-outline-dark" href="#servizi">
              {content.ctaServices}
            </a>
            <Link className="btn btn-outline-dark" href={aboutHref}>
              {content.ctaAbout}
            </Link>
          </div>
        </div>
        <div className={`${styles.media} enter`} style={step(2)}>
          <div className={styles.photo}>
            {/* Main image of the home page: loaded immediately (LCP). */}
            <Image
              src={ritratto}
              alt={content.photoAlt}
              sizes="(max-width: 860px) 420px, 460px"
              placeholder="blur"
              preload
            />
          </div>
        </div>
      </div>
      <span className={styles.scroll} aria-hidden="true">
        {content.scroll}
      </span>
    </section>
  );
}
