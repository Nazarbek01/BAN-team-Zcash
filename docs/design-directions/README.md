# Design directions for the UI redesign

Three visual directions for Zcash Ledger, proposed by role C (UI) for the team to choose from.
These are static mockups only. Nothing in the app changes until the team picks one.

Colors are placeholders: each direction keeps its palette in a few CSS variables and the
logo in one file (`mockups/logo.svg`), so the team's own colors and logo can be dropped in.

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

Honesty note: the build sandbox cannot open these sites in a browser and the Chrome
connection failed, so **none were seen live as screenshots**. Pages marked "read" were
fetched as text on 19 Dec 2026; the rest are from articles or memory.

| Site | Seen how | Taken into the directions |
|---|---|---|
| [Wise](https://wise.com/) | read | The calculator spells out "you send / fee / recipient gets". Direction B now shows the same breakdown under the big amount: received, change (not income), NBK rate. |
| [Mercury](https://mercury.com/) | read | Very short hero headline + one field + one primary button; big numbers with plain units. |
| [Puzzle](https://puzzle.io/) | read | Accounting product: stat tiles (Cash, Burn, Runway) above the detail. Our tiles: Income, Expense, Fee, Net. |
| [Ramp](https://ramp.com/), [Stripe](https://stripe.com/), [Revolut](https://www.revolut.com/) | article ([Blend](https://www.blendb2b.com/blog/best-fintech-website-examples)) | Show the real product UI in the hero instead of illustrations; generous white space; one accent colour reserved for actions. |
| [Algorand](https://algorand.co/) | article (Blend) | Live chain numbers as proof; strict grid. Idea for later: show current block height while scanning. |
| Stripe Press, Linear, Klim Type Foundry | memory | Type as the hero, one accent, exact grid. |
| z.cash / Zashi (now [Zodl](https://zodl.com/zashi-is-becoming-zodl)) | memory | Zcash gold as the single recognisable accent. |

The mockup HTML is `mockups/body.html` with one of `a.css`, `b.css`, `c.css`; fonts are not
committed here, so it falls back to system fonts if opened directly.
