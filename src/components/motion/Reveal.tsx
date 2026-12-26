'use client';

import {
  useEffect,
  useRef,
  type CSSProperties,
  type ElementType,
  type HTMLAttributes,
  type ReactNode,
} from 'react';

/**
 * - `rise`: fade-in + slide-up di 32px (0.9s, cubic-bezier(.22,1,.36,1));
 * - `rule`: linea che si allarga da scaleX(0);
 * - `pop`: scala 0.7 → 1 con overshoot.
 */
export type RevealVariant = 'rise' | 'rule' | 'pop';

export interface RevealProps extends HTMLAttributes<HTMLElement> {
  /** Elemento da generare (default `div`). */
  as?: 'div' | 'li' | 'span' | 'b' | 'header' | 'section' | 'p';
  variant?: RevealVariant;
  /** Ritardo in secondi, per gli ingressi a cascata. */
  delay?: number;
  children?: ReactNode;
}

/**
 * Anima l'elemento la prima volta che entra nel viewport, poi smette di osservarlo.
 * Lo stato iniziale nascosto è applicato in `globals.css` solo con JavaScript attivo e senza
 * `prefers-reduced-motion`, quindi il contenuto resta sempre visibile negli altri casi.
 */
export function Reveal({
  as = 'div',
  variant = 'rise',
  delay = 0,
  style,
  children,
  ...rest
}: Readonly<RevealProps>) {
  const ref = useRef<HTMLElement>(null);

  // `data-shown` è scritto direttamente sul nodo (React non lo gestisce): nessun re-render.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const show = () => element.setAttribute('data-shown', '');
    if (typeof IntersectionObserver === 'undefined') {
      show();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          show();
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const Tag = as as ElementType;
  const delayStyle = delay ? ({ '--reveal-delay': `${delay}s` } as CSSProperties) : undefined;

  return (
    <Tag
      ref={ref}
      data-reveal={variant}
      style={delayStyle || style ? { ...delayStyle, ...style } : undefined}
      {...rest}
    >
      {children}
    </Tag>
  );
}
