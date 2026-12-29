import { Cormorant_Garamond, DM_Serif_Display, Jost } from 'next/font/google';

/**
 * Site fonts, defined once and shared by the layout and the 404 page. The CSS variables are set on
 * `<html>` and used in `globals.css`.
 */

/** Headings: Cormorant Garamond (variable, used at weight 300). */
const display = Cormorant_Garamond({
  subsets: ['latin'],
  variable: '--font-cormorant',
  display: 'swap',
});

/** Text: Jost (variable, weight 300 for the body). */
const body = Jost({
  subsets: ['latin'],
  variable: '--font-jost',
  display: 'swap',
});

/** Only the h1 of the home page hero. */
const hero = DM_Serif_Display({
  subsets: ['latin'],
  weight: '400',
  style: 'normal',
  variable: '--font-dm-serif',
  display: 'swap',
});

/** Classes to apply to `<html>` to make the font variables available. */
export const fontVariables = `${display.variable} ${body.variable} ${hero.variable}`;
