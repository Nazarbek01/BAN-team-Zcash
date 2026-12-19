# Design directions for the UI redesign

Three visual directions for Zcash Ledger, proposed by role C (UI) for the team to choose from.
These are static mockups only. Nothing in the app changes until the team picks one.

Colors are placeholders: each direction keeps its palette in a few CSS variables and the
logo in one file (`mockups/logo.svg`), so the team's own colors and logo can be dropped in.

## Clickable preview

`prototype/index.html` shows every screen in all three directions with a switcher:
direction, screen (key entry, scan with live counters, ledger, incomplete rows, empty,
error, sample data) and width (desktop or phone 390). Download the folder and open
`index.html` in a browser; it works offline. All numbers are sample data; totals add up.

![All screens compared](compare.png)

## B. «Выписка» (statement), recommended

White page, one grotesk (Golos Text), a very large headline and one large KZT amount as the
hero of the screen. Pale green and red tags for income and expense, 1px borders, 6px radius,
one staggered fade-in that is switched off under `prefers-reduced-motion`.

Why recommended: the design skills point to it (see below), it has the best contrast,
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

## More skills found and read (beyond Arsen's list)

| Skill | Source | What we took | Safety |
|---|---|---|---|
| data-dense-design | [sickn33/agentic-awesome-skills](https://github.com/sickn33/agentic-awesome-skills/tree/HEAD/plugins/agentic-awesome-skills-claude/skills/design-it/data-dense-design) | Tabular lining numerals so digits align, right-aligned amounts, 1px rules, muted red and green. Its tiny 11px type and dark-only advice were rejected (DESIGN-RULES needs ≥ 14px and contrast). | Text only |
| typography | [bencium/bencium-marketplace](https://github.com/bencium/bencium-marketplace) (after Butterick's *Practical Typography*) | Real minus sign for negatives, non-breaking space before ₸ and $, no all caps, one space after punctuation. | Text only |
| design-audit | same repo | Phased audit plan for the implementation pass. | Text only |
| hue | [dominikmartn/hue](https://github.com/dominikmartn/hue) | Method: write the chosen direction down as a design spec so every session draws the same UI. | Text only, has its own prompt-injection note |
| AccessLint | [accesslint/claude-marketplace](https://github.com/accesslint/claude-marketplace) | Contrast and keyboard checks after implementation. | Runs an npx MCP server: **not installed**, we use Playwright checks instead |

Overview article used to find them: [Snyk, top Claude skills for UI/UX](https://snyk.io/articles/top-claude-skills-ui-ux-engineers/).

## References and what each gave

Seven sites were opened **live** in Chrome on 19 Dec 2026 and screenshotted (screenshots are
kept in the team's project files, not in git, since they are other companies' pages).

| Site | Seen how | What we saw | Taken into the directions |
|---|---|---|---|
| [Zodl (ex-Zashi)](https://zodl.com/) | live | Zcash wallet: balance as a huge "ⓩ10.123" with the dollar value in a small chip under it; one purple accent. | ZEC amount big, fiat small and secondary, in every direction. The Zcash ecosystem itself uses this hierarchy, so judges will read it instantly. |
| [Mercury](https://mercury.com/) | live | Huge centred grotesk headline on a dark gradient, one-line email field with the button inside it, quiet secondary button. | B: one short headline, one primary action, the second action visually quieter. |
| [Ramp](https://ramp.com/) | live | Warm off-white, short centred headline, a single lime button, and a live ticker of counters with tabular figures along the bottom. | B: tabular figures everywhere; scan progress shown as live counters (blocks scanned, transactions found) instead of a percentage. |
| [Wise](https://wise.com/) | live | Heavy condensed display in caps, lime green, the real calculator as the hero, "you send / fee / recipient gets". | B: the breakdown under the big amount (received, change is not income, NBK rate). We avoid all caps (typography skill). |
| [Puzzle](https://puzzle.io/) | live | Accounting product: off-white, plain sans headline, a small mono "eyebrow" tag, one lavender accent. | Calm accounting tone; tiles Income, Expense, Fee, Net above the detail. |
| [Linear](https://linear.app/) | live | Dark, the real product UI as the hero, small white pill buttons. | C: dark direction shows the actual ledger as the hero, not an illustration. |
| [Stripe Press](https://stripe.press/) | live | Editorial serif italics in a moving title strip, mono labels in brackets, paper tone. | A: serif headings and a bookish feel for the ledger direction. |
| [Stripe](https://stripe.com/), [Revolut](https://www.revolut.com/), [Algorand](https://algorand.co/) | article ([Blend](https://www.blendb2b.com/blog/best-fintech-website-examples)) | Not opened. | Show the real product in the hero; live chain numbers as proof. |

The mockup HTML is `mockups/body.html` with one of `a.css`, `b.css`, `c.css`; fonts are not
committed here, so it falls back to system fonts if opened directly.
