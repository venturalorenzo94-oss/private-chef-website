import { Reveal } from './Reveal';

export interface StepNumberProps {
  /** Indice da 0: il numero mostrato è `index + 1` su due cifre, il ritardo `index × 0.12s`. */
  index: number;
  className?: string;
}

/** Numero di passo («01», «02», …) che entra con scala 0.7 → 1 e un leggero overshoot. */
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
