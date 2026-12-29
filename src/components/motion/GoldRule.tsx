import { Reveal } from './Reveal';

export interface GoldRuleProps {
  className?: string;
  delay?: number;
}

/** Thin decorative gold line that widens from scaleX(0) when it enters the viewport. */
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
