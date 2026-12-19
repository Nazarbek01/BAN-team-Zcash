# 05. Style and craft rules ("skills" for the model)

Rules collected from the reference, from our site's design decisions and from our team's
design guidelines, rewritten for video. When in doubt, choose the calmer option.

## 1. The look in one paragraph

Calm, premium, technical. Light product scenes on a cool grey page, dark scenes for
"under the hood" and for proof. One accent colour: Zcash gold. Real product UI is the hero;
decoration is almost absent. Every screen says one thing.

## 2. Colour

| Token | Value | Use |
|---|---|---|
| ink | `#0b0f14` | dark backgrounds, primary text on light |
| page | `#f6f8fa` | light scene background |
| card | `#ffffff` | windows, cards |
| gold | `#f4b728` | brand, "this is the point", pager active dot, net result |
| green | `#16a34a` | income, PASS, "safe", "matches" |
| red | `#dc2626` | expense, "danger", crossed-out options |
| blue | `#3b82f6` | neutral "look here" outline (use rarely) |
| grey text | `#64748b` on light, `#94a3b8` on dark | sub-lines, captions |

- Income is always green, expense always red, internal transfer neutral grey with a gold
  callout. Never swap them, even once.
- No gradients on UI. Allowed: very soft background gradients in dark scenes (ink → deep blue
  `#0f1a2e`) and one thin glowing curve, like the reference outro.
- No rainbow, no neon, no purple. No Kazakhstan flag colours (the site is for the whole Zcash world).

## 3. Type

- Headlines: **Inter** Bold/ExtraBold, 44–52 px, letter-spacing −0.02em, sentence case, end with a full stop like the reference (`Books, not transfers.`).
- Chapter label: **JetBrains Mono** (or any monospace) 13–14 px, caps, letter-spacing 0.12em, with a coloured dot: `● 03 / BOOKS`.
- Sub-line: Inter Regular 18 px, grey, middle dots `·` between items.
- Numbers: monospace, ZEC always with **8 decimals** (`0.01448000`), right-aligned in tables.
- Intro and outro title: a serif (e.g. *Source Serif*, *Playfair Display*, *Cormorant*), like the reference's "Zeno".
- Maximum 2 type families on one screen (plus monospace for numbers).

## 4. Layout

- Canvas 1920×1080. Safe margins: 80 px left/right, 64 px top, **140 px bottom** (subtitles).
- Header block top left at (80, 64). Pager top right, aligned to the header's first line.
- One main object per scene, centred or on a clear 2-column split (scene 3, scene 8).
- Window mockup takes 70–80 % of the width in wide shots.
- Equal spacing: use multiples of 8 px.

## 5. Callouts and toasts

- Outline: 2 px, radius 10 px, colour + soft outer glow (`box-shadow: 0 0 0 4px <colour>/15%,
  0 0 24px <colour>/35%`). It sits 6–8 px outside the element.
- Appears with fade + scale 1.04 → 1.0 in 300 ms, holds **at least 2 s**, fades out in 200 ms.
- One callout at a time (two only when comparing).
- Toast: dark pill `#0b0f14` at 92 % opacity, 12 px radius, coloured dot, caps monospace
  13 px text, placed near the callout or bottom centre above the subtitle area.
- Text in toasts: 2–6 words. It names the thing, it does not explain.

## 6. Motion

- Easing: `cubic-bezier(0.22, 1, 0.36, 1)` (ease-out) for entrances, `ease-in-out` for camera.
- Camera: push-in max 1.6× on HTML (sharp), max 1.25× on screenshots. Pans 2–4 s. Never
  zoom and pan in opposite directions at once.
- Scene transitions 300–500 ms: cross-fade, slide, or a match cut (an element grows into the
  next scene). No spins, flips, glitch, page curls, star wipes.
- A new visual event every 3–5 s (callout, pan, number), so the eye always has something,
  but nothing moves just to move.
- Cuts land on music beats. The voice never starts exactly on a cut: 0.3–0.5 s after.

## 7. Writing on screen

- Plain words an accountant understands: Income, Expense, Fee, Internal transfer, Net.
- Say "viewing key" on screen, not "UFVK" (except in a small grey technical line).
- No marketing claims we cannot prove ("military-grade", "100 % anonymous", "the best").
- Honesty wins points: keep the limits scene.

## 8. Things that make a video look cheap (avoid)

- Mouse wandering around a screen recording; scrolling by hand.
- Text that appears letter by letter with typewriter sound.
- Stock footage of hackers in hoodies, globes, matrix code, coins raining.
- Four different fonts, emoji in titles, drop shadows on text.
- Music that is louder than the voice, or with vocals.
- Callouts that cover the number they point at.
- A frame where the browser shows bookmarks, other tabs, notifications or the Windows taskbar.
- Ending without the links on screen long enough to read (keep the outro ≥ 6 s).

## 9. How to check a scene (do this for every scene)

1. Pause on the middle frame. In 2 seconds, can you say what the scene is about? If not,
   cut text or callouts.
2. Put the frame next to the closest reference still. Same calm? Same spacing? Same text sizes?
3. Look at the edges: 80 px margins, nothing touches the frame border, nothing in the subtitle zone.
4. Check numbers against 04-production-guide.md (table "Real values").
5. Check that no key is visible.
