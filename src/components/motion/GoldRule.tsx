import { Reveal } from './Reveal';

export interface GoldRuleProps {
  className?: string;
  delay?: number;
}

/** Linea sottile dorata, decorativa, che si allarga da scaleX(0) quando entra nel viewport. */
export function GoldRule({ className, delay }: Readonly<GoldRuleProps>) {
  return (
    <Reveal
      as="span"
      variant="rule"
      delay={delay}
      className={className ? `gold-rule ${className}` : 'gold-rule'}
      aria-hidden="true"
    />
  );
}
