# Design directions for the UI redesign

Three visual directions for Zcash Ledger, proposed by role C (UI) for the team to choose from.
These are static mockups only. Nothing in the app changes until the team picks one.

Colors are placeholders: each direction keeps its palette in a few CSS variables and the
logo in one file (`mockups/logo.svg`), so the team's own colors and logo can be dropped in.

## B. «Выписка» (statement), recommended

White page, one grotesk (Golos Text), a very large headline and one large KZT amount as the
hero of the screen. Pale green and red tags for income and expense, 1px borders, 6px radius,
one staggered fade-in that is switched off under `prefers-reduced-motion`.

Why recommended: all five design skills point to it (see below), it has the best contrast,
reads well on video, and new colors and a logo drop in without redesign.

| 1920×1080 | Phone 390 |
|---|---|
| ![B 1920](b-1920.png) | ![B 390](b-390.png) |

## A. «Гроссбух» (ledger book)

Ruled ledger paper, a red double margin rule, a round "ZEC" stamp, serif headings
(Source Serif 4) with Golos Text for the interface. The most "accounting" and memorable look.

| 1920×1080 | Phone 390 |
|---|---|
| ![A 1920](a-1920.png) | ![A 390](a-390.png) |

## C. «Ночная касса» (night desk)

Dark navy desk, paper-sheet cards on top, gold accents. Strong on video, but the skills
advise care with dark themes (contrast of small text).

| 1920×1080 | Phone 390 |
|---|---|
| ![C 1920](c-1920.png) | ![C 390](c-390.png) |

## Where the rules come from

Skills chosen by Arsen, read in full (text and local Python only, no network calls or hooks):

- **frontend-design** (Anthropic): warm cream background + high-contrast serif is the most
  common "AI-generated" look, so the current design moves away from it; spend boldness in one
  place (here: the big amount).
- **apple-design** (emilkowalski/skills): negative tracking on large type, leading that
  tightens with size, one motion that respects reduced motion.
- **minimalist-ui** (Leonxlnx/taste-skill-classics): pale semantic tags, flat 1px borders,
  6px buttons, no heavy shadows.
- **ui-ux-pro-max** (nextlevelbuilder): its design-system search returned "Minimalism &
  Swiss Style" for a fintech/accounting tool. Its font suggestion Orbitron was dropped: it has
  no Kazakh letters.
- **web-design-guidelines** (Vercel): checklist for reviewing the implementation.

All directions keep `src/ui/DESIGN-RULES.md`: contrast ≥ 4.5:1, controls ≥ 44px, one primary
button per screen, key masked, Kazakh glyphs covered by the chosen fonts (Golos Text,
Source Serif 4, IBM Plex Mono; self-hosted, no font CDN because of the CSP).

References (described from knowledge, the sandbox could not open them): Wise (huge grotesk
headline, plain words), Mercury (calm banking palette, big numbers), Ramp and Puzzle (dense
clean accounting tables), Stripe Press (type as the hero), Linear (one accent, exact grid),
Klim Type Foundry (typography without decoration), z.cash and Zashi (Zcash gold accent).

The mockup HTML is `mockups/body.html` with one of `a.css`, `b.css`, `c.css`; fonts are not
committed here, so it falls back to system fonts if opened directly.
