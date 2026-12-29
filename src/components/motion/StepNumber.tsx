import { Reveal } from './Reveal';

export interface StepNumberProps {
  /**
   * Zero-based index: the number shown is `index + 1` with two digits, the delay `index × 0.12s`.
   */
  index: number;
  className?: string;
}

/** Step number ("01", "02", …) that enters with scale 0.7 → 1 and a slight overshoot. */
export function StepNumber({ index, className }: Readonly<StepNumberProps>) {
  return (
    <Reveal
      as="b"
      variant="pop"
      delay={index * 0.12}
      className={className ? `step-number ${className}` : 'step-number'}
    >
      {String(index + 1).padStart(2, '0')}
    </Reveal>
  );
}
