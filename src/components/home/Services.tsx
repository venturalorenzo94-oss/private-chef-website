import Image from 'next/image';
import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { pagePath, servicePages } from '@/lib/i18n/paths';
import { GoldRule } from '../motion/GoldRule';
import { Reveal } from '../motion/Reveal';
import { servicePhotos } from '../services/servicePhotos';
import styles from './Services.module.css';

export interface ServicesProps {
  lang: Locale;
  content: Dictionary['services'];
}

/** Lista editoriale dei servizi: ogni voce porta alla pagina del servizio (stesso ordine). */
export function Services({ lang, content }: Readonly<ServicesProps>) {
  return (
    <section className={`band-tint ${styles.services}`} id="servizi">
      <div className="wrap">
        <Reveal className={styles.head}>
          <div className={styles.heading}>
            <h2>{content.title}</h2>
            <GoldRule delay={0.2} />
          </div>
        </Reveal>
        <ul className={styles.list} style={{ borderTop: 'none' }}>
          {content.items.map((item, index) => (
            <Reveal as="li" key={item.title} delay={index * 0.08}>
              <Link className={styles.item} href={pagePath(lang, servicePages[index])}>
                <Image
                  src={servicePhotos[servicePages[index]]}
                  alt=""
                  sizes="(max-width: 640px) 108px, 220px"
                  className={styles.photo}
                />
                <div className={styles.text}>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
                <span className={styles.arrow} aria-hidden="true">
                  {content.more} →
                </span>
              </Link>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
