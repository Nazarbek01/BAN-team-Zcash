# Design directions for the UI redesign (round 2)

Two directions, rebuilt from scratch after the first three were rejected. Static mockups
only: nothing in the app changes until the team picks one. Numbers are sample data and
totals add up.

- Criteria, scores and the token plan: [CRITERIA.md](CRITERIA.md)
- Clickable preview: download `prototype/` and open `index.html` (works offline). Switch
  direction, screen (key entry, scan, ledger, incomplete rows, empty, error, sample) and
  width (desktop or phone 390).

![Both directions, all key screens](compare.png)

## «Сверка» (reconciliation), 9 of 10, recommended

The first screen reconciles one real shielded transaction as an equation: spent note 2,5
− change 0,4841 − fee 0,0004 = expense 2,0155 ZEC. That is our pitch, "change is never
income", shown instead of told; it plays once on load and is static under reduced motion.
Geologica with its sharpness axis on the headline and big numbers; white page, deep ink,
Kazakh sky blue only for internal moves and focus, Zcash gold only in the mark.

| 1920×1080 | Phone 390 |
|---|---|
| ![](screens/1-home-desk.png) | ![](screens/1-home-phone.png) |
| ![](screens/1-results-desk.png) | ![](screens/1-results-phone.png) |

Minus one point: the top right beside the headline is empty at 1920.

## «Бланк» (tax form), 8 of 10

The vernacular of a Kazakh tax return: numbered form sections and field codes, totals in
comb cells, one spot ink, finished with a violet "Shielded ZEC" stamp. Onest.

| 1920×1080 | Phone 390 |
|---|---|
| ![](screens/2-home-desk.png) | ![](screens/2-home-phone.png) |
| ![](screens/2-results-desk.png) | ![](screens/2-results-phone.png) |

Minus two: field codes add visual noise; the stamp is a little theatrical.

## Dropped: «Гроссбух» and «Ночная касса» (5 of 10 each)

Cream paper with a serif display and navy with amber are exactly the default looks the
design skills tell us to avoid.

## Skills used, and how

| Skill | Source | Used for |
|---|---|---|
| frontend-design | Anthropic | Process: token plan, check against generic defaults, one bold element, written critique each round. Rejected round 1 for its tells. |
| apple-design | emilkowalski/skills | Tracking −0.045em on display sizes, leading that tightens with size, one interruptible reveal, reduced-motion variant. |
| ui-ux-pro-max | nextlevelbuilder | Its search for an accounting tool returned "Swiss minimal" (Сверка); pre-delivery checklist (44px, contrast, focus, reduced motion). |
| minimalist-ui | Leonxlnx/taste-skill-classics | Pale semantic tags, no heavy shadows, no gradients. |
| data-dense-design | sickn33/agentic-awesome-skills | Tabular lining figures, right-aligned amounts, totals row with a heavy rule. |
| typography | bencium/bencium-marketplace | Real minus sign, non-breaking spaces before ₸ and $, ellipsis character in "Сканирую…". |
| design-audit | same repo | Audit dimensions used for each critique round (hierarchy, spacing, states, empty and error). |
| web-design-guidelines | Vercel | Labels, `aria-live` on progress, `autocomplete="off"` and `spellcheck=false` on the key, `text-wrap: balance`, no `transition: all`. |

## References seen live (19 Dec 2026)

Zodl (ZEC big, fiat as a chip under it), Mercury (one headline, one action), Ramp (live
tabular counters: our scan screen), Wise (the calculator that shows the fee: our
reconciliation), Puzzle, Linear (the product itself as the hero), Stripe Press. Their
screenshots are kept in the team's project files, not in git.

Fonts: Geologica and Onest, SIL Open Font License, self-hosted (the CSP allows no font CDN).
