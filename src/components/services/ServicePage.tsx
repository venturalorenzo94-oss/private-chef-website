import Image from 'next/image';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { pagePath, type ServicePageKey } from '@/lib/i18n/paths';
import { quotePathForService } from '@/lib/quote-service';
import { GoldRule } from '../motion/GoldRule';
import { Reveal } from '../motion/Reveal';
import { servicePhotos } from './servicePhotos';
import { TravelFee } from './TravelFee';
import styles from './ServicePage.module.css';

export interface ServicePageProps {
  lang: Locale;
  page: ServicePageKey;
  dict: Dictionary;
}

/** Menu list with price per person (Private dinner page). */
function Menus({ content }: Readonly<{ content: Dictionary['servicePage']['menus'] }>) {
  return (
    <section className={styles.menus} aria-labelledby="menus-title">
      <Reveal className={styles.menusHead}>
        <h2 id="menus-title">{content.title}</h2>
        <GoldRule delay={0.2} />
      </Reveal>
      <ul className={styles.menuList} style={{ borderTop: 'none' }}>
        {content.items.map((menu, index) => (
          <Reveal as="li" key={menu.name} delay={index * 0.08} className={styles.menu}>
            <span className={styles.menuNumber} aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div className={styles.menuText}>
              <h3>{menu.name}</h3>
              <p>{menu.text}</p>
            </div>
            <p className={styles.price}>
              {/* Same figure in both currencies: "95 € / CHF"; otherwise "95 € · 90 CHF". */}
              {menu.price === menu.priceChf ? (
                <>
                  <span className={styles.amount}>{menu.price}</span>
                  <span className={styles.currency}>{content.currency}</span>
                </>
              ) : (
                <>
                  <span className={styles.amount}>{menu.price}</span>
                  <span className={styles.currency}>€</span>
                  <span className={styles.currency} aria-hidden="true">
                    ·
                  </span>
                  <span className={styles.amount}>{menu.priceChf}</span>
                  <span className={styles.currency}>CHF</span>
                </>
              )}
              <span className={styles.perPerson}>{content.perPerson}</span>
            </p>
          </Reveal>
        ))}
      </ul>
      <p className={styles.note}>{content.included}</p>
      <p className={styles.note}>{content.versions}</p>
    </section>
  );
}

/** Service page: header with photo, optional price list and invitation to request a quote. */
export function ServicePage({ lang, page, dict }: Readonly<ServicePageProps>) {
  const common = dict.servicePage;
  const content = common.pages[page];
  // Pages with only the quote button: holiday and corporate events.
  const ctaText = page !== 'holidayChef' && page !== 'corporateEvents';

  return (
    <section className={`band ${styles.page}`}>
      <div className="wrap">
        <Link className="back" href={`${pagePath(lang, 'home')}#servizi`}>
          {dict.backHome}
        </Link>
        <div className={styles.grid}>
          {/* CSS-only entrance: content visible when the page opens, without waiting for
              JavaScript. */}
          <div className="enter">
            <span className="eyebrow">{common.eyebrow}</span>
            <h1 className={styles.title}>{content.title}</h1>
            <GoldRule className={styles.rule} delay={0.4} />
            <p className="lede">{content.lede}</p>
          </div>
          <div className={`${styles.media} enter`} style={{ '--i': 2 } as CSSProperties}>
            <Image
              src={servicePhotos[page]}
              alt=""
              className={styles.image}
              sizes="(max-width: 820px) 100vw, 520px"
              placeholder="blur"
              loading="eager"
            />
          </div>
        </div>

        {page === 'privateChef' && (
          <>
            <Menus content={common.menus} />
            <TravelFee
              lang={lang}
              content={common.travel}
              location={dict.quote.location}
              currency={common.menus.currency}
            />
          </>
        )}

        {/* Holiday chef and corporate events: only the button, without title or text. */}
        <Reveal className={ctaText ? styles.cta : `${styles.cta} ${styles.ctaButtonOnly}`}>
          {ctaText && (
            <>
              <h2>{content.ctaTitle ?? common.ctaTitle}</h2>
              <p>{common.ctaText}</p>
            </>
          )}
          <Link className="btn" href={quotePathForService(lang, page)}>
            {common.cta}
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
