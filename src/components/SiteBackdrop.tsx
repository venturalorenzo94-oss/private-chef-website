import Image from 'next/image';
import bg from '@assets/bg.webp';

/**
 * Foto fissa dietro tutto il sito (dalla bozza originale): le sezioni «vetro» sopra la lasciano
 * intravedere sfocata, e tra una sezione e l'altra resta visibile. Decorativa.
 */
export function SiteBackdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <Image src={bg} alt="" fill sizes="100vw" quality={70} placeholder="blur" className="backdrop-image" />
    </div>
  );
}
