// Global 404 page (`experimental.globalNotFound` flag): handles URLs with no matching route,
// including unsupported `[lang]` segments and slugs. Next.js skips the layouts and returns this
// document directly, so global styles and fonts must be imported here. The text is always in
// Italian.
import './globals.css';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import logoMark from '@assets/logo_mark.webp';
import { GoldRule } from '@/components/motion/GoldRule';
import { fontVariables } from '@/lib/fonts';
import { defaultLocale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { localizedPath } from '@/lib/i18n/paths';
import styles from './global-not-found.module.css';

const { notFound } = getDictionary(defaultLocale);

export const metadata: Metadata = {
  title: notFound.title,
  description: notFound.description,
  icons: { icon: '/icon.png', apple: '/apple-icon.png' },
};

export default function GlobalNotFound() {
  return (
    <html lang={defaultLocale} className={fontVariables}>
      <body>
        <main className={styles.main}>
          <Image src={logoMark} alt="" className={styles.logo} />
          <p className="eyebrow">404</p>
          <h1 className={styles.title}>{notFound.title}</h1>
          <GoldRule className={styles.rule} />
          <p className={styles.description}>{notFound.description}</p>
          <Link href={localizedPath(defaultLocale)} className="btn">
            {notFound.backHome}
          </Link>
        </main>
      </body>
    </html>
  );
}
