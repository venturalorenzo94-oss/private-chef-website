import Image from 'next/image';
import bg from '@assets/bg.webp';

/**
 * Fixed photo behind the whole site (from the original draft): the "glass" sections above let it
 * show through blurred, and it stays visible between one section and the next. Decorative.
 */
export function SiteBackdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <Image src={bg} alt="" fill sizes="100vw" quality={70} placeholder="blur" className="backdrop-image" />
    </div>
  );
}
