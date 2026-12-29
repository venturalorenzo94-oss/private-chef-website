'use client';

import { useEffect, useState, type ReactNode } from 'react';

export interface HeaderFrameProps {
  className: string;
  children: ReactNode;
}

/** Scroll distance beyond which the header switches to its compact version. */
const THRESHOLD = 24;

/**
 * `<header>` that exposes `data-scrolled` when the page is no longer at the top: the change of look
 * (height, shadow, gold rule) is a CSS transition.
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
