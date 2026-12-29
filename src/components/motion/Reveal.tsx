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
 * - `rise`: fade-in + 32px slide-up (0.9s, cubic-bezier(.22,1,.36,1));
 * - `rule`: line that widens from scaleX(0);
 * - `pop`: scale 0.7 → 1 with overshoot.
 */
export type RevealVariant = 'rise' | 'rule' | 'pop';

export interface RevealProps extends HTMLAttributes<HTMLElement> {
  /** Element to render (default `div`). */
  as?: 'div' | 'li' | 'span' | 'b' | 'header' | 'section' | 'p';
  variant?: RevealVariant;
  /** Delay in seconds, for cascading entrances. */
  delay?: number;
  children?: ReactNode;
}

/**
 * Animates the element the first time it enters the viewport, then stops observing it. The initial
 * hidden state is applied in `globals.css` only with JavaScript on and without
 * `prefers-reduced-motion`, so in all other cases the content is always visible.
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

  // `data-shown` is written directly on the node (React does not manage it): no re-render.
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
