# 05. Style and craft rules ("skills" for the model)

The site uses the **"Saldo" design** (an accountant's paper ledger). The video must look like
the same product: if a frame of the video and a screenshot of the site sit side by side, they
should feel like one brand. From the reference (Zeno) we take the **structure and motion**
(intro, chapters, slow camera, callouts, proof screen, outro), not its glossy look.

## 1. The look in one paragraph

A clean white sheet with black ink. Thin black rules instead of cards and shadows. Big, calm
numbers. Green means money in, red means money out, and Zcash yellow is a highlighter pen that
marks the single most important thing on screen. Dark ink scenes are used only for "under the
hood" (scene 3) and for proof and team (scenes 7–8). Every screen says one thing.

## 2. Colour (exact site tokens from `src/style.css`)

| Token | Value | Use |
|---|---|---|
| paper | `#FFFFFF` | light scene background |
| ink | `#111418` | text, rules, primary buttons, dark scene background |
| ink-2 | `#5A6069` | secondary text, captions |
| ink-3 | `#666B73` | dimmed trailing zeros in numbers |
| hair | `#D5D8DC` | row hairlines |
| green | `#067647` | income (on dark use `#3BB273` so it reads) |
| red | `#B3141B` | expense (on dark use `#E5484D`) |
| Zcash yellow | `#F4B728` | **only** the highlighter marker, the `Internal` tag, the logo, one accent number in scene 7 |

- Income is always green, expense always red, internal transfer uses the yellow tag. Never swap.
- No gradients, no glow, no glass, no drop shadows on UI. The only soft thing allowed is the
  intro light (scene 0).
- Yellow is rare on purpose: at most one yellow thing per frame.

## 3. Type

- One family: **Golos Text** (Google Fonts, free). Weights 400, 500, 700.
- Headlines: 48–60 px, bold, tight line height (1.05), sentence case, no full stop needed
  (the site's headline has none; chapter headlines may end with a full stop like Zeno).
- Chapter label: 14 px, caps, letter-spacing 0.12em, ink-2: `03 / BOOKS`.
- Sub-line: 18 px, ink-2, middle dots `·` between items.
- Numbers: tabular figures (`font-variant-numeric: tabular-nums`), ZEC always with
  **8 decimals**, the trailing zeros after the last significant digit in ink-3
  (`−0.80015`**`000`** → `000` dimmed), right-aligned, a thin space before `ZEC`.
- Big numbers (breakdown, totals): 56–60 px, like the site's example panel.

## 4. Layout

- Canvas 1920×1080. Margins 80 px left/right, 64 px top, **140 px bottom** (subtitles).
- Chapter header top left: label, headline, sub-line, then a **1 px ink rule** across the full
  width under it (the site separates every section with such a rule).
- Chapter pager top right: `ZCASH LEDGER  01 02 03 04 05 06`, 14 px; the current number is
  ink and underlined 2 px, the others ink-3.
- Browser window mockup: white, **1 px ink border, radius 4 px**, no shadow; top bar 40 px with
  three small grey circles and the address `ban-team-zcash.netlify.app`. Behind it plain paper.
- Grid: multiples of 8 px. One main object per scene, or a clear 2-column split.

## 5. Callouts (our version of Zeno's glowing outlines)

Three kinds, used in this order of preference:

1. **Highlighter sweep**: a `#F4B728` band behind the text, drawn left to right in 400 ms,
   slightly taller than the text (like the site's `Change, not income`). For the single most
   important thing in the scene.
2. **Ink box**: 2 px `#111418` rectangle, radius 4 px, 6–8 px outside the element, drawn in by
   fade + scale 1.03 → 1.0 in 250 ms. For "look here".
3. **Toast**: a small ink rectangle (radius 4 px) with white caps text 13–14 px, letter-spacing
   0.08em, placed next to the box or bottom centre above subtitles. 2–6 words: it names the
   thing, it does not explain.

- One callout at a time. Hold at least 2 s. Never cover the number you point at.
- On dark scenes, the box is white 1 px and the toast is white with ink text.

## 6. Motion

- Easing: `cubic-bezier(0.22, 1, 0.36, 1)` for entrances, `ease-in-out` for the camera.
- Camera: push-in max 1.6× on HTML rebuilds, max 1.25× on 1× screenshots; the `screens/`
  files taken at 2× (3840 px wide) stay sharp up to 2×. Pans 2–4 s. Never zoom and pan
  in opposite directions at once.
- Lines of a ledger appear top to bottom, one by one, 250–400 ms apart, like an accountant
  writing them. Rules draw left to right in 300–600 ms.
- Scene transitions 300–500 ms: cut on beat, wipe, slide, or a match cut. No spins, flips,
  glitch, zoom blur, page curls.
- A new visual event every 3–5 s, but nothing moves just to move.
- Cuts land on music beats. The voice starts 0.3–0.5 s after a cut, never exactly on it.

## 7. Writing on screen

- Accountant words, same as the site: Income, Expense, Network fee, Internal, Net, Total in the books.
- Say "viewing key" on screen, "UFVK" only in small grey technical lines.
- No claims we cannot prove ("military-grade", "100 % anonymous", "the best").
- Honesty wins points: keep the limits scene.

## 8. Things that make a video look cheap (avoid)

- Mouse wandering around a screen recording; scrolling by hand.
- Typewriter text with clacking sound.
- Stock footage: hackers in hoodies, globes, matrix code, raining coins.
- Glow, neon, gradients, glass, drop shadows: they fight the paper look.
- Several fonts, emoji in titles, coloured backgrounds behind numbers (except the yellow marker).
- Music louder than the voice, or with vocals.
- Browser bookmarks, other tabs, notifications or the Windows taskbar in a frame.
- Ending without the links on screen long enough to read (keep the outro ≥ 6 s).

## 9. How to check a scene (do this for every scene)

1. Pause on the middle frame. In 2 seconds, can you say what the scene is about? If not, cut.
2. Put the frame next to a site screenshot from `screens/`: same colours, font, rules, number style?
3. Put it next to the closest reference still: same calm and pace?
4. Edges: 80 px margins, nothing in the subtitle zone.
5. Numbers equal 04-production-guide.md ("Real values"). No key visible.
