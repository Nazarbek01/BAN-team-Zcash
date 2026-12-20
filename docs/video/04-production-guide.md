# 04. Production guide: from zero to the Telegram post

Total time if nothing goes wrong: about 6–7 hours. Start Sunday morning, aim to have the final
file at **16:00 Astana**, post by **18:00 Astana** at the latest.

| Step | What | Time |
|---|---|---|
| 0 | Set up tools and folders | 20 min |
| 1 | Voice-over in ElevenLabs | 45 min |
| 2 | Intro footage (scene 0) | 45 min |
| 3 | Record the real DevTools proof (scene 3) | 30 min |
| 4 | Build the HTML stage page with GPT Astra (scenes 1–9) | 2 h |
| 5 | Record the stage page with OBS | 30 min |
| 6 | Edit: picture, voice, music, effects, subtitles | 1.5 h |
| 7 | Review with the team, fix, export | 45 min |
| 8 | Post in Telegram | 10 min |

## Ground rules (read first)

- **The mainnet viewing key (starts with `uview1`) must never be visible**: not in a field,
  not in DevTools, not in the address bar, not in a file name, not in a chat with an AI.
  If unsure about a frame, blur it.
- **Nothing fake.** Hackathon rules say mocks must not be presented as working. Every number
  and every screen must come from the real site. Rebuilding a screen in HTML for smooth zooms is
  fine as long as it shows exactly the real data from our screenshots.
- **Don't touch the product code.** This package lives in `docs/video/` only.

## Assets

`docs/video/screens/` (all safe, no key):

All site screenshots show the current **"Saldo" design** (live commit 24dac09), English UI,
taken at 2× (3840 px wide for a 1920 window), so they stay sharp up to 2× zoom.

| File | Use in scene | Content |
|---|---|---|
| `start-en-1920.png` | 2 | Start page as seen in a 1920×1080 window: headline, key field (placeholder only), example transaction |
| `start-en-full.png` | 2, 3 | Whole start page including the *Who sees what* diagram |
| `hero-change-example.png` | 4 | The example breakdown: Note spent, **Change, not income** (yellow), Left the wallet, Expense, Network fee, Total in the books |
| `who-sees-what.png` | 3 | Block server → Your browser ← Rates, with who sees what |
| `sample-ledger-en-1920.png` | 4 | Ledger on *Sample data*, first screen, with the open *How it was counted* breakdown |
| `sample-ledger-en-full.png` | 4, 5 | Whole ledger page on *Sample data*, incl. the `Internal` row, totals block, pending, open *Tax summary* |
| `sample-currency-menu.png` | 5 | Currency list open (USD, EUR, GBP, RUB, KZT, UAH, TRY, INR…) |
| `sample-ledger-kzt-1920.png` | 5 | Ledger in tenge (KZT on top, USD under it) |
| `sample-ledger-kzt-full.png` | 5 | Whole ledger page in tenge |
| `excel-journal.png` | 6 | Excel export, journal sheet (sample data) |
| `excel-tax.png` | 6 | Excel export, tax sheet |
| `mainnet-*.png` | 4, 5 | **Coming:** real mainnet ledger in the new design (being re-taken). Until they land, rebuild the mainnet rows in HTML with the values below |

Sample-data shots must keep the *Sample data* banner visible (or a small `Sample data` label).
For push-ins beyond 2× and for the count-up in scene 5, rebuild those parts as HTML in the
stage page with exactly the same values and the site's look (05-style-and-craft.md).
Real values are listed in 02-script.md and here:

| | ZEC | USD | KZT |
|---|---|---|---|
| Income, 19 Dec 2026, memo `for something`, pool Ironwood, block 3693867, txid `1f5b…a2f2` | +0.01550000 | $10.63 | ₸4,920.71 |
| Expense, 19 Dec 2026, memo `Оплата за дизайн`, pool Ironwood, block 3693878, txid `223d…ef70` | −0.00100000 | $0.69 | ₸317.47 |
| Fee (paid by this wallet) | 0.00002000 | $0.01 | ₸6.35 |
| Net for the period | +0.01448000 | $9.93 | ₸4,596.89 |

Other materials: logo `public/logo.svg` (repo root), live site https://ban-team-zcash.netlify.app,
reference stills in `docs/video/reference/`.

---

## Step 0. Tools and folders

Free tools that are enough:
- **OBS Studio** (recording), **CapCut desktop** or **DaVinci Resolve** (editing), **Chrome**.
- **ElevenLabs** account (voice).
- A video generator for the intro if available (Runway, Kling, Sora, Higgsfield…). Not required.
- Music: **YouTube Audio Library** (filter "Attribution not required"), **Pixabay Music**, or
  ElevenLabs Music if the plan has it. Search words: `cinematic ambient tech`, `minimal
  electronic corporate`, `inspiring technology`. 100–115 BPM, no vocals, with a calm 10–15 s
  start and a clear build. Save the licence page or a screenshot of it.

Folder on the laptop:
```
zcash-ledger-video/
  00-reference/   (Zeno video + stills)
  01-vo/          vo-01.mp3 … vo-09.mp3
  02-intro/       intro footage
  03-devtools/    devtools-raw.mp4
  04-stage/       stage.html + assets (logo.svg, screens/)
  05-recordings/  OBS output
  06-music-sfx/   music + whoosh/click/tick
  07-project/     editor project
  08-export/      final mp4
```

## Step 1. Voice-over

Follow [03-voiceover.md](03-voiceover.md): choose the voice with Nazar using VO-01, generate all
nine lines, keep the best takes, name them `vo-01.mp3` … `vo-09.mp3`. Measure the real length of
each file; if a line is over its budget, tell Astra so the scene timing can be adjusted by a
second or two (the total must stay under 3:00).

## Step 2. Intro footage (scene 0)

Use the prompt in 02-script.md scene 0. Generate 2–4 clips of 5–8 s, pick the best, slow it to
fill 0:00–0:10 if needed (50–80 % speed with frame blending looks fine for light). Text and the
real logo are added in the editor. No generator: use the fallback in the script.

## Step 3. Record the real DevTools proof (scene 3)

Who: anyone with the mainnet key on their laptop (Nazar). If the key cannot be used safely,
record the same thing with the **testnet test key from README §6** (birthday 4761683) and say
nothing about mainnet in that shot.

1. Chrome, new window, 1920×1080, zoom 100 %. Open https://ban-team-zcash.netlify.app.
2. Open DevTools (F12) docked **bottom**, tab **Network**, tick **Preserve log**, clear the list.
3. Paste the key into the field **before** recording. Make sure the field shows dots or
   `uview1…` only (do not press *Show*). Enter the birthday.
4. Start OBS (Display capture or Window capture of Chrome), 1920×1080, 60 fps.
5. Press **Scan privately**. Record until the report appears. Do not click any request in the
   list (details could show data you don't want on screen). Do not open the Console.
6. Stop recording. Then **watch the whole recording** frame by frame where the key field is
   visible. If any characters of the key are readable, blur that area in the editor.
7. In the edit, only the Network list is used (crop it), sped up 4–8× with a small label
   `4× speed`. The list should show requests to `zjs.zec.rocks` and the site's own files only.

## Step 4. Build the HTML stage page (scenes 1–9)

The reference product scenes are motion graphics, not screen recordings. The easiest way to get
that look: one HTML page that plays all the scenes by itself, recorded with OBS.

Ask GPT Astra to build `stage.html` with this spec:

- One file, plain HTML + CSS + a little JavaScript. No frameworks, no build step, no internet:
  fonts and images are local files next to it. Font: **Golos Text** (Google Fonts); colours:
  the tokens in 05-style-and-craft.md §2, copied from the site's `src/style.css`.
- Canvas exactly **1920×1080**, `body { margin:0; overflow:hidden; background:#000 }`.
  Open it in Chrome full screen (F11) on a 1920×1080 display, or in a 1920×1080 window.
- Scenes as `<section>` elements; a timeline object lists each scene's start and length in
  seconds (copy from 02-script.md). One master clock; nothing moves by itself outside it.
- Controls: `Space` play/pause, `→`/`←` next/previous scene, `R` restart, number keys `1`–`9`
  jump to a scene, `?scene=4` in the URL starts at that scene. Hide all controls during play.
- Scene 0 is a placeholder (black) because the intro footage is added in the editor. The page
  can also show the intro text and logo on top if we want to composite in the editor.
- Shared components (styles in 05-style-and-craft.md):
  - chapter header (label, headline, grey line, 1 px ink rule under it) and the chapter
    pager top right;
  - browser window mockup (1 px ink border, radius 4 px, no shadow, three small grey circles,
    address `ban-team-zcash.netlify.app`) holding a screenshot or an HTML rebuild;
  - "camera": a wrapper with `transform: translate() scale()` animated by the clock with an
    ease-in-out curve, so push-ins and pans are smooth;
  - callouts as in 05-style-and-craft.md §5: yellow highlighter sweep, 2 px ink box
    (radius 4 px), small ink toast; no glow;
  - count-up number in the site's style (Golos Text, tabular figures, ZEC with 8 decimals,
    trailing zeros dimmed, right aligned);
  - PASS line list and the green result bar (scene 3);
  - node diagram with moving dots (SVG `stroke-dashoffset` or dots on a path) for scene 3.
- Leave a 1080×560 dark area in scene 3's right panel where the DevTools recording will be
  placed in the editor (or play `devtools.mp4` inside a `<video>` there).
- Leave the bottom 140 px free of important content: subtitles go there.
- Timing: transitions 300–500 ms, camera moves 2–4 s, callouts hold at least 2 s.
- Test it: play the whole page twice, check no text overflows, no callout is misplaced, the
  total length matches the script.

Workflow with Astra: one scene at a time. After each scene, take a screenshot and compare it
with the matching reference still; ask for fixes until it matches the quality.

## Step 5. Record the stage page with OBS

- OBS Settings → Video: Base and Output 1920×1080, **60 fps**.
- Output → Recording: format **MKV** (safe if OBS crashes; remux to MP4 after), encoder
  hardware (NVENC on the ROG laptop), quality "Indistinguishable" or CQP 16–18.
- Source: Window capture of Chrome (or Display capture), crop exactly to the 1920×1080 canvas.
- Turn off notifications (Windows Focus assist), hide the mouse unless a scene uses the cursor
  (the stage page should draw its own cursor).
- Record each scene separately or the whole page in one go; record twice and keep the smoother
  take. Check for dropped frames in OBS stats (should be 0).

## Step 6. Edit

Timeline (CapCut or DaVinci), 1920×1080, 60 fps:

| Track | Content |
|---|---|
| V1 | intro footage (0:00–0:12), stage recording (0:12–2:50) |
| V2 | DevTools recording inside scene 3's panel; blur masks if needed |
| V3 | intro text and logo (scene 0), any fixes on top |
| V4 | subtitles |
| A1 | voice `vo-01` … `vo-09` at the times in 03-voiceover.md |
| A2 | music |
| A3 | sound effects: whoosh (push-ins, scene changes), click (buttons), tick (PASS lines, numbers) |

1. Lay the music first and mark the beats (in CapCut: Beat detection / Match cut; in DaVinci:
   add markers by ear). Move scene cuts to the nearest strong beat.
2. Place the voice lines; duck the music under them (see 03-voiceover.md, mix levels).
3. Add sound effects quietly (−20 to −25 dB); they should be felt, not noticed.
4. Subtitles: as in 03-voiceover.md. Check every product word.
5. Colour: no filters on UI shots (keep colours true). Intro footage can get a slight warm grade.
6. Watch full screen twice without stopping. Then watch once with sound off: the story must
   still be clear from the headlines.

## Step 7. Review and export

- Send a draft export (720p is fine) to the team chat; Nazar, Beka and Arsen approve or list
  fixes. Fix, then export the final.
- Export: MP4, H.264, 1920×1080, **60 fps**, bitrate **12–16 Mbps** (VBR), AAC 48 kHz 320 kbps.
  A 2:50 file is about 250–350 MB, which Telegram accepts (limit 2 GB).
- File name: `zcash-ledger-demo-BAN.mp4`.
- Run [06-checklist.md](06-checklist.md) on the exported file, not on the project.

## Step 8. Post in Telegram

Topic **Submit your project**: https://t.me/zcashkz/595 (group @zcashkz). Other teams post the
video with a short text. Upload the MP4 as a video (not as a file) with this caption, filling
in the commit hash Nazar gives you (the exact commit submitted in the form):

```text
Zcash Ledger: accountant-ready books from a Zcash viewing key
Team BAN (Kazakhstan): Beka, Arsen, Yerkhan, Nazar
Category: Payments, Finance & Commerce

Give your accountant a key that can see, but never spend. Shielded scanning runs in the browser (WebZjs + our patch), the key never leaves the device. Income / expense / fee / internal transfer, fiat value on the day (USD, KZT…), memo as invoice reference, Excel and CSV.

Live: https://ban-team-zcash.netlify.app
GitHub: https://github.com/Nazarbek01/BAN-team-Zcash
Commit: <40-character hash>
AI usage: built with Claude and GPT; details per file in the README.
```

After posting, copy the link to the message (right click → Copy message link) and send it to
Nazar: the submission form needs it.
