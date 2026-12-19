# Demo video package: Zcash Ledger

Everything needed to make the 3-minute demo video for Zcash Build Weekend
(track **Payments, Finance & Commerce**), from an empty folder to the post in Telegram.

Owner: **Yerkhan** (with GPT Astra 6.3). Captain and final approval: **Nazar**.
Deadline: the video is posted in the Telegram topic **t.me/zcashkz/595** by
**Sunday, 18:00 Astana time (UTC+5)**. Plan to finish by 16:00 so there is room to fix things.

## Read in this order

| # | File | What it gives you |
|---|---|---|
| 1 | [01-reference-zeno.md](01-reference-zeno.md) | The reference video, second by second, and exactly what we copy from it |
| 2 | [02-script.md](02-script.md) | The script: 10 scenes with timing, picture, camera moves, on-screen text, voice line, transition |
| 3 | [03-voiceover.md](03-voiceover.md) | Full voice-over text ready for ElevenLabs, settings, pronunciation, how to cut the files |
| 4 | [04-production-guide.md](04-production-guide.md) | Step by step: tools, the HTML "stage" page, recording, editing, sound, export, upload |
| 5 | [05-style-and-craft.md](05-style-and-craft.md) | Design and motion rules (the "skills"): grid, type, colour, callouts, timing, anti-cheap rules |
| 6 | [06-checklist.md](06-checklist.md) | What must be true before the video is posted |

The site's look is the **"Saldo" design** (white paper, black ink, Golos Text, Zcash yellow
only as a highlighter). The video copies Zeno's structure and camera work but must look like
our site: see 05-style-and-craft.md.

Pictures:
- `reference/`: 16 stills from the reference video (`zeno-NN-tXXs.jpg`, the number after `t` is
  the second) and `zeno-contact-sheet.jpg` (one frame every 2.5 s, read left to right).
- `screens/`: our real screenshots, safe to use (no viewing key in any of them). The list is in
  [04-production-guide.md](04-production-guide.md#assets).

The reference video itself (`Zeno_Hackathon_Demo_v2.mp4`, 77 s, 43 MB) is not in git. Ask Nazar
for the file. The stills here are enough for the model to understand the style.

## Prompt to start GPT Astra

Paste this first, then attach or paste the six files above and the images from `reference/` and
`screens/`.

```text
You are the director, motion designer and editor of a 2:50 product demo video for a hackathon.
The product is Zcash Ledger (https://ban-team-zcash.netlify.app): a website that turns a Zcash
viewing key into accounting books (income, expense, fee, internal transfer, fiat value on the
day, memo as invoice reference, Excel and CSV export). Everything is computed in the browser;
the key never leaves the device.

I am attaching a package of six Markdown files and two folders of images. Read all of it before
answering. The package is the source of truth: follow the script, the timing, the texts and
the numbers exactly. Do not invent features, numbers, users or test counts.

Work in phases and stop after each phase so I can check:
1. Summarise in 10 lines what the video is and list any question you have.
2. Build the HTML stage page described in 04-production-guide.md (one file, no frameworks),
   scene by scene, so I can record it with OBS at 1920x1080, 60 fps.
3. Prepare the ElevenLabs lines from 03-voiceover.md and the cut list.
4. Give me the editing plan for the timeline (CapCut or DaVinci Resolve): tracks, cuts, music,
   sound effects, subtitles.
5. Go through 06-checklist.md with me before export.

Quality bar: it must look like the reference stills (calm, premium, motion-graphics style,
real product UI in a browser-window mockup with slow zooms and coloured callouts), not like a
screen recording. Rule above all: the mainnet viewing key (starts with "uview1") must never be
visible in any frame.
```

Tip for long sessions: keep Astra on the maximum continuity / long-context setting, and if it
starts to forget details, paste the relevant file again instead of retyping from memory.

## The one idea the video must leave

> Give your accountant a key that can see, but never spend. Zcash Ledger turns it into real books
> in your browser: change is never income, fiat value on the day, memo as invoice reference.

## Team BAN

- **Beka**: scanner, WebZjs and WASM
- **Arsen**: interface
- **Yerkhan**: ledger, tests, video
- **Nazar**: captain, wallet, deploy
