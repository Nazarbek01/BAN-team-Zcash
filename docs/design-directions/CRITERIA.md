# Design criteria and plan (round 2)

Every direction is scored 0–10, one point per criterion. Nothing under 8 is shown.

1. **10-second test.** A new visitor can say what it does and that the key stays on the device.
2. **One memorable thing** (frontend-design): boldness spent in one place, the rest quiet.
3. **Subject, not generic fintech:** Zcash facts visible on the first screen (notes, change, fee, pool), not just "a dashboard".
4. **Type** (apple-design, typography, data-dense-design): a deliberate face that covers Kazakh; a clear scale; negative tracking on display sizes; tabular lining figures; real minus sign; non-breaking space before ₸ and $.
5. **Grid:** one column system; edges line up; no empty holes at 1920×1080.
6. **Numbers:** ZEC first with 8 decimals, fiat second (Zodl); amounts right-aligned; totals equal the sum of rows.
7. **States** (design-audit): scan, empty, error, incomplete, sample are designed and each gives a next step.
8. **No AI tells** (frontend-design, minimalist-ui): no cream + serif, no navy/black + amber or neon, no identical card grid with one shadow, no caps eyebrows, no middle-dot meta strings, no mono small labels, no arrows in buttons, numbering only for real sequences.
9. **Accessibility** (web-design-guidelines, ui-ux-pro-max): contrast ≥ 4.5:1, targets ≥ 44px, visible focus, labels, `aria-live` on progress, reduced motion.
10. **Phone 390×844:** the primary button is above the fold; nothing overflows; the table scrolls.

Benchmarks (seen live 19 Dec): Zodl (ZEC big, fiat chip), Mercury (one headline, one action), Ramp (live tabular counters), Wise (calculator that shows the fee), Linear (product as hero, exact grid).

## Dropped

- **A. Гроссбух**: cream-adjacent paper + serif display is trope 1 in frontend-design.
- **C. Ночная касса**: navy + amber is listed as a default look to avoid. Both scored 5/10.

## Direction 1. «Сверка» (reconciliation)

- Idea: the hero is a real Zcash transaction reconciled on screen, as an equation:
  spent note 2,5 − change 0,4841 − fee 0,0004 = expense 2,0155. This is the product's whole
  point ("change is never income") shown, not told. One orchestrated reveal on load.
- Color: paper #FFFFFF, ink #0C1A2B, slate #556070, rule #E2E5EA, sky #00708F (Kazakh
  sky blue darkened for AA, used for internal moves and focus), gold #F4B728 (Zcash mark
  and the result line only), in #1D6E40, out #A8342A.
- Type: Geologica (variable, sharpness axis). Display 600 with SHRP 100 for cut corners;
  body 400; numbers with `tnum`.
- Layout: 12 columns, 1240 max. Left 5: headline, key, actions. Right 7: the equation.

## Direction 2. «Бланк» (tax form)

- Idea: the vernacular of a Kazakh tax return (form 910/270): a numbered form with
  sections, field codes and totals in comb cells, finished with a violet "shielded" stamp.
  Numbering is a real sequence here (form sections).
- Color: form paper #F1F6F4, spot ink #0B5A53 (one ink for all print), ink text
  #10241F, stamp violet #5B3FB8 (one accent, Zodl's ecosystem purple), in #1D6E40, out #A8342A.
- Type: Onest (made for Cyrillic, Kazakh covered), tabular figures in cells.
- Layout: one sheet, 1240 max, form header with code, sections down the page.
