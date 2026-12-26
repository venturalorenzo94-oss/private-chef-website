import Image from 'next/image';
import Link from 'next/link';
import marco from '@assets/marco.webp';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { pagePath } from '@/lib/i18n/paths';
import { Reveal } from '../motion/Reveal';
import styles from './AboutCard.module.css';

export interface AboutCardProps {
  lang: Locale;
  content: Dictionary['aboutCard'];
}

/** Scheda in vetro verso la pagina «Chi sono», con la foto scontornata di Marco. */
export function AboutCard({ lang, content }: Readonly<AboutCardProps>) {
  return (
    <Link href={pagePath(lang, 'about')} className={`band ${styles.card}`}>
      <div className={`wrap ${styles.inner}`}>
        <Reveal className={styles.copy}>
          <h2 className={styles.title}>{content.title}</h2>
          <span className={styles.rule} aria-hidden="true" />
          <p className={styles.text}>{content.text}</p>
          <span className={styles.go}>
            {content.cta} <b aria-hidden="true">→</b>
          </span>
        </Reveal>
        <div className={styles.photo}>
          <Image src={marco} alt="" sizes="(max-width: 640px) 140px, 260px" />
        </div>
      </div>
    </Link>
  );
}
