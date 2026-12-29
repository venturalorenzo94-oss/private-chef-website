import Image from 'next/image';
import Link from 'next/link';
import logoMark from '@assets/logo_mark.webp';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { whatsappUrl } from '@/lib/whatsapp';
import styles from './SiteFooter.module.css';

export interface SiteFooterProps {
  /** Footer texts in the current language. */
  labels: Dictionary['footer'];
  /** Privacy page in the current language. */
  privacyHref: string;
}

/** Line icons (24×24, `currentColor`), decorative: the link text remains the accessible name. */
const icons = {
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  phone: (
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
  ),
  whatsapp: (
    <>
      <path d="M3.5 20.5 4.8 16.4A8.5 8.5 0 1 1 8 19.6z" />
      <path d="M9.2 8.6c.2 3.3 2.9 6 6.2 6.2l.9-1.6-2-1-.9.7a4 4 0 0 1-2.3-2.3l.7-.9-1-2z" />
    </>
  ),
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </>
  ),
  tiktok: (
    <>
      <path d="M14 3v10.5a3.5 3.5 0 1 1-3.4-3.5" />
      <path d="M14 3.6c.5 2.4 2.3 4.2 4.7 4.6" />
    </>
  ),
};

function Icon({ name }: Readonly<{ name: keyof typeof icons }>) {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {icons[name]}
    </svg>
  );
}

/**
 * Full-width footer with contacts and social links, and the monogram next to the copyright: email
 * (`mailto:`), phone (`tel:`), WhatsApp (`wa.me`, same number) and the Instagram and TikTok
 * profiles are links. Below the copyright, the company details and the link to the Privacy page.
 * The page is static, so the year is the one of the build.
 */
export function SiteFooter({ labels, privacyHref }: Readonly<SiteFooterProps>) {
  const year = new Date().getFullYear();
  const phoneHref = `tel:${labels.phone.replaceAll(/\s+/g, '')}`;
  const whatsappHref = whatsappUrl(labels.phone);

  return (
    <footer id="contatti" className={`band-tint ${styles.footer}`}>
      <div className={`wrap ${styles.grid}`}>
        <div>
          <h4 className={styles.title}>{labels.contactsTitle}</h4>
          <p>
            <a href={`mailto:${labels.email}`} className={styles.contact}>
              <Icon name="mail" />
              {labels.email}
            </a>
            <br />
            <span className={styles.contact}>
              <Icon name="phone" />
              <a
                href={whatsappHref}
                className={styles.iconLink}
                aria-label={labels.whatsapp}
                title={labels.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="whatsapp" />
              </a>
              <a href={phoneHref}>{labels.phone}</a>
            </span>
          </p>
        </div>
        <div>
          <h4 className={styles.title}>{labels.socialTitle}</h4>
          <p>
            <a
              href={labels.instagramUrl}
              className={styles.contact}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon name="instagram" />
              {labels.instagram}
            </a>
            <br />
            <a
              href={labels.tiktokUrl}
              className={styles.contact}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon name="tiktok" />
              {labels.tiktok}
            </a>
          </p>
        </div>
      </div>
      <div className="wrap">
        <div className={styles.bottom}>
          {/* Decorative: the name is already in the copyright text next to it. */}
          <Image src={logoMark} alt="" className={styles.mark} sizes="28px" />
          {/* Single string: no `<!-- -->` separator between year and text in the HTML. */}
          <p className={styles.copyright}>{`© ${year} ${labels.copyright}`}</p>
          <p className={styles.legal}>
            {/* Placeholder (in square brackets) highlighted while Marco's company details are
                missing. */}
            <span className={labels.legal.startsWith('[') ? styles.placeholder : undefined}>{labels.legal}</span>
            <span aria-hidden="true"> · </span>
            <Link href={privacyHref}>{labels.privacy}</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
