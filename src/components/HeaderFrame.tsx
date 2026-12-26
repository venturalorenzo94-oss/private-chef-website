'use client';

import { useEffect, useState, type ReactNode } from 'react';

export interface HeaderFrameProps {
  className: string;
  children: ReactNode;
}

/** Scorrimento oltre il quale l'intestazione passa alla versione compatta. */
const THRESHOLD = 24;

/**
 * `<header>` che espone `data-scrolled` quando la pagina non è più in cima:
 * il cambio di aspetto (altezza, ombra, filetto dorato) è una transizione CSS.
 */
export function HeaderFrame({ className, children }: Readonly<HeaderFrameProps>) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > THRESHOLD);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  return (
    <header className={className} data-scrolled={scrolled ? '' : undefined}>
      {children}
    </header>
  );
}
