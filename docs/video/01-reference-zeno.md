# 01. The reference: "Zeno" hackathon demo

Nazar picked this video as the model for our style. It was made by another team for an earlier
Zcash hackathon (product: Zeno, private Zcash names over the Nym mixnet).

**Facts:** 77 seconds, 1920×1080, 60 fps. **No voice**, music only. Music hits line up with
scene changes. Stills: `reference/` (the number after `t` is the second).

## Second by second

| Time | What you see | Still |
|---|---|---|
| 0–7 s | Total darkness. A thin vertical slit of warm golden light, then it reveals itself as a gap in heavy dark fabric. Slow, calm. AI-generated footage, not UI. | `zeno-01-t2s`, `zeno-02-t6s` |
| 7–15 s | Manifesto. Cream marble wall with a golden vertical line. Serif words appear one at a time, centred: "Privacy" → "beyond" → "the chain." | `zeno-03-t10s`, `zeno-04-t14s` |
| 15–20 s | Title. Glass curtains part, "Zeno" in large serif, then an app icon and a small subtitle "Private Zcash Names · over Nym". Music drops out for a beat before the product starts. | `zeno-05-t18s` |
| 20–30 s | Chapter "Shielded on-chain. Private off-chain." Light background, the app in a window mockup. The camera slowly pushes in to the balance, then pans to the transaction list; a status pill gets a green glow. | `zeno-06-t22s`, `zeno-07-t26s` |
| 30–42 s | Chapter 01 on a dark background. Left panel: a live network diagram with moving dots. Right panel: a terminal "LIVE CAPTURED RUN", lines `[PASS] 1/6 … 6/6` appear one by one, then a green bar "ALL 6 … CHECKS PASSED". Then the network is cut: everything turns red, "Err(SenderExposed)", "0 CLEARNET LEAKS". | `zeno-08-t33s`, `zeno-09-t42s` |
| 42–50 s | Chapter 02, light again. History list with a blue outline around rows, detail panel on the right with a green outline around one field, a dark pill toast at the bottom ("ZNS VIA NYM · instant search…"). | `zeno-10-t46s` |
| 50–58 s | Chapter 03. A modal "Confirm Transaction" over the blurred, dimmed app; green verification box. Then the same modal on a dark red background with a red warning box and a red toast bottom right "CONFIRMATION LOCKED". | `zeno-11-t52s`, `zeno-12-t55s` |
| 58–67 s | Chapters 04–05: more modals, a code block with a purple outline, a petitions page. | `zeno-13-t61s`, `zeno-14-t66s` |
| 67–72 s | Proof. Dark screen, "Built for real shielded privacy. Tested end to end." and four big numbers with captions (2,268 / 60/60 / 36/36 / 6/6), each in its own colour, plus small chips. | `zeno-15-t70s` |
| 72–77 s | Outro. Dark gradient with one thin glowing curve. App icon, "Zeno" in serif, tagline, two GitHub links in monospace boxes, tiny letter-spaced line "ZCASH BUILD WEEKEND · … · TRACK". | `zeno-16-t75s` |

## What makes it look expensive

1. **The product is staged, not screen-recorded.** Real UI screenshots sit inside a clean
   window mockup on a soft background. The camera moves slowly (push-in, pan), never jumps.
2. **One header system for every chapter.** Top left: tiny monospace label with a coloured dot
   `● 02 / PAYMENT HISTORY`, under it a bold 3–6 word headline, under that one grey line of
   technical detail. Top right: a small chapter pager `ZENO × ZNS ● 01 02 03 04 05` with the
   current chapter lit.
3. **Callouts carry the story.** A 2 px rounded outline with a soft glow around the one thing
   that matters, sometimes with a small dark card or toast that names it. Green = good,
   red = danger, blue/purple = "look here".
4. **Background colour follows meaning.** Light for normal product, dark for "under the hood",
   dark red for the failure case.
5. **Proof instead of claims.** A real terminal run, PASS lines, test counts, "0 leaks".
6. **Very little text, no narrator.** Each chapter is understood from its headline in 2 seconds.
7. **Rhythm.** Scenes last 5–12 s; every cut lands on a music beat.

## What we take, what we change

Important: our site has its own design, **"Saldo"** (white paper, black ink, thin rules,
Golos Text, Zcash yellow only as a highlighter). We take Zeno's **structure, pace and camera
work**, not its glossy look (glass, glow, gradients). Our frames must look like our site.

| Take | Change |
|---|---|
| Cinematic AI intro with a slit of golden light (Zcash yellow fits perfectly) | The light floods into a white sheet of paper with a ledger rule; ends on our coin logo |
| Manifesto words one at a time | Our words, in Golos Text ink on paper: "Shielded money." "Real books." "Nothing leaves your device." |
| Chapter header + pager on every product scene | Pager reads `ZCASH LEDGER 01 … 06`; a 1 px ink rule under each header, like the site's sections |
| Window mockup, slow push-ins, coloured outlines, dark toasts | Square window (1 px ink border, no shadow); callouts are a yellow highlighter sweep or a 2 px ink box, toasts are small ink labels |
| Dark "live captured run" with PASS lines | Ours is the real **DevTools → Network** panel during a scan: proof that the key never leaves the browser |
| Proof screen with big numbers | Our real numbers on ink with one white ledger rule, no glow (02-script.md, scene 7) |
| Dark outro with links and the event line | Ours ends on white paper like the top of the site, with our headline, site and repo |
| — | **We add an English voice-over and subtitles.** Zeno could rely on visuals; our story (a freelancer, an accountant, a viewing key) needs words, and judges score Usefulness. |
| 77 s | We use about 2:50 of the 3:00 allowed, but keep the same pace: no scene longer than 25 s, a new visual every 3–5 s |
