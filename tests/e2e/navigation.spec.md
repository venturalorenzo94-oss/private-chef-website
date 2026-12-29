# navigation.spec.ts

**Test:** [navigation.spec.ts](navigation.spec.ts) · **Cases:** 6, each on desktop and mobile · **Network:** simulated, see [how they work](README.md)

## Cases

| Case | Action | Expected result |
| --- | --- | --- |
| the root leads to the browser language | request to `/` with `Accept-Language: en-GB` | 307 to `/en` |
| | request to `/` with `de-DE` (not supported) | to `/it`, the default language |
| the switcher leads to the same page in the other language | from `/it/preventivo`, click on the language switcher | `/en/quote`, with `lang="en"` |
| | click again | `/it/preventivo` |
| menu | from `/it`, click on the menu button | menu visible, `aria-expanded="true"` |
| | Esc key | menu hidden, focus back on the button |
| | reopens it and chooses Gift card | `/it/gift-card`, with the right title |
| page not found (3 cases) | `/it/pagina-inesistente`, `/en/preventivo`, `/fr` | 404 with the page title; the home link leads to `/it` |

## What is not covered

- The language change on the other pages and the other menu links.
- The 404 page is always in Italian, even under `/en`: the test takes this for granted.
- Full keyboard navigation.
