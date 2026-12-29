# accessibility.spec.ts

**Test:** [accessibility.spec.ts](accessibility.spec.ts) · **Cases:** 21, each on desktop and mobile · **Tool:** [axe-core](https://github.com/dequelabs/axe-core)

## Cases

| Input | Expected result |
| --- | --- |
| the site's 10 pages in Italian and English, plus `/it/pagina-inesistente` | no violations of the WCAG 2.1 level A and AA rules |

Each address is a separate case. The rules cover contrast, field labels, names of links and buttons, headings, page language and ARIA attributes. If something is wrong, the test lists rule, severity and elements involved.

Animations are disabled (`reducedMotion`), otherwise elements fading in would be measured halfway.

The first run found small gold text below 4.5:1 on the glass panels: the color was darkened in `globals.css` and `Doors.module.css`.

## What is not covered

- axe finds about **a third** of the problems: keyboard and screen reader must be tested by hand.
- Pages are checked **as soon as they open**: not with the menu open, form errors, city suggestions or confirmation messages.
- Marco's management page.
