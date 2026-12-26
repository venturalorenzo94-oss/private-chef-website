import Image from 'next/image';
import Link from 'next/link';
import logoMark from '@assets/logo_mark.webp';
import type { Dictionary } from '@/lib/i18n/get-dictionary';
import { whatsappUrl } from '@/lib/whatsapp';
import styles from './SiteFooter.module.css';

export interface SiteFooterProps {
  /** Testi del piè di pagina nella lingua corrente. */
  labels: Dictionary['footer'];
  /** Pagina Privacy nella lingua corrente. */
  privacyHref: string;
}

/** Icone a tratto (24×24, `currentColor`), decorative: il testo del link resta il nome accessibile. */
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
 * Piè di pagina a tutta larghezza con contatti e social, e il monogramma accanto al copyright:
 * e-mail (`mailto:`), telefono (`tel:`), WhatsApp (`wa.me`, stesso numero) e profili Instagram
 * e TikTok sono link. Sotto il copyright i dati aziendali e il link alla pagina Privacy. La pagina è
 * statica, quindi l'anno è quello della generazione in Build.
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
          {/* Decorativo: il nome è già nel testo del copyright accanto. */}
          <Image src={logoMark} alt="" className={styles.mark} sizes="28px" />
          {/* Stringa unica: nessun separatore `<!-- -->` tra anno e testo nell'HTML. */}
          <p className={styles.copyright}>{`© ${year} ${labels.copyright}`}</p>
          <p className={styles.legal}>
            {/* Segnaposto (tra parentesi quadre) evidenziato finché mancano i dati aziendali di Marco. */}
            <span className={labels.legal.startsWith('[') ? styles.placeholder : undefined}>{labels.legal}</span>
            <span aria-hidden="true"> · </span>
            <Link href={privacyHref}>{labels.privacy}</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
