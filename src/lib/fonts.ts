import { Cormorant_Garamond, DM_Serif_Display, Jost } from 'next/font/google';

/**
 * Font del sito, definiti una sola volta e condivisi da layout e pagina 404.
 * Le variabili CSS vengono impostate su `<html>` e usate in `globals.css`.
 */

/** Titoli: Cormorant Garamond (variabile, usato a peso 300). */
const display = Cormorant_Garamond({
  subsets: ['latin'],
  variable: '--font-cormorant',
  display: 'swap',
});

/** Testo: Jost (variabile, peso 300 per il corpo). */
const body = Jost({
  subsets: ['latin'],
  variable: '--font-jost',
  display: 'swap',
});

/** Solo il titolo h1 dell'hero in Home. */
const hero = DM_Serif_Display({
  subsets: ['latin'],
  weight: '400',
  style: 'normal',
  variable: '--font-dm-serif',
  display: 'swap',
});

/** Classi da applicare a `<html>` per rendere disponibili le variabili dei font. */
export const fontVariables = `${display.variable} ${body.variable} ${hero.variable}`;
