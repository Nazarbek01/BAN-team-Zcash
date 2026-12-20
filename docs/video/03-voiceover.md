# 03. Voice-over (ElevenLabs)

English, calm and confident, like a good product film, not an advert. About 270 words for
2:50, so there is room to breathe: music carries the gaps.

## The lines

Each line is a separate ElevenLabs generation and a separate file (`vo-01.mp3` …). "Budget" is
the most the line may last; if it runs longer, raise the speed slightly or trim words, never
squeeze the scene.

| Id | Scene | Starts at | Budget | Text to show in subtitles |
|---|---|---|---|---|
| VO-01 | 1 | 0:13 | 17 s | Aigerim is a freelancer in Almaty. Her clients pay her in shielded ZEC. Her accountant needs every payment in tenge, on the day it arrived. A seed phrase could spend her money. A wallet export can't tell change from income. But a viewing key can see, and never spend. |
| VO-02 | 2 | 0:33 | 12 s | Zcash Ledger is just a website. She pastes the viewing key, sets the wallet's birthday block, and presses Scan. Any Zcash wallet works. |
| VO-03 | 3 | 0:47 | 21 s | The scan runs inside her browser. We compiled librustzcash to WebAssembly with WebZjs, and patched it to read memos, outgoing payments and fees. The server only hands out blocks. Open DevTools and check: the key never leaves the device. |
| VO-04 | 4 | 1:11 | 22 s | Seconds later, she has real books. Here, two and a half ZEC left the wallet, but most of it came back as change. Change is not income. In the books it is one expense and one network fee. The memo becomes the invoice reference, and real mainnet payments match the wallet to the zatoshi. |
| VO-05 | 5 | 1:35 | 14 s | Every payment is valued at that day's rate, in dollars or in tenge. Monthly and yearly totals are ready for the tax return. |
| VO-06 | 6 | 1:53 | 11 s | One click, and the accountant gets Excel or CSV, with totals that match the screen. No account, no server, no database. |
| VO-07 | 7 | 2:07 | 11 s | We checked it on mainnet: every number matched the wallet. And the code is open source, under the MIT licence. |
| VO-08 | 8 | 2:21 | 14 s | To be honest about the limits: the block server sees your IP and which transactions are yours, and today's price stays provisional until the day closes. We are team BAN, from Kazakhstan. |
| VO-09 | 9 | 2:38 | 6 s | Zcash Ledger. Give your accountant a key that can see, but never spend. |

## Text to paste into ElevenLabs (with pronunciation fixes)

Paste these versions, not the subtitle versions: the spelling helps the voice say the words
right. Subtitles always use the normal spelling from the table above.

```text
VO-01: Aigerim is a freelancer in Almaty. Her clients pay her in shielded Zee-E-See. Her accountant needs every payment in tenge, on the day it arrived. A seed phrase could spend her money. A wallet export can't tell change from income. But a viewing key... can see, and never spend.

VO-02: Zee-cash Ledger is just a website. She pastes the viewing key, sets the wallet's birthday block, and presses Scan. Any Zee-cash wallet works.

VO-03: The scan runs inside her browser. We compiled lib-rust-zee-cash to WebAssembly with Web-Z-J-S, and patched it to read memos, outgoing payments, and fees. The server only hands out blocks. Open DevTools and check: the key never leaves the device.

VO-04: Seconds later, she has real books. Here, two and a half Zee-E-See left the wallet, but most of it came back as change. Change... is not income. In the books, it is one expense and one network fee. The memo becomes the invoice reference, and real mainnet payments match the wallet to the zah-toe-shee.

VO-05: Every payment is valued at that day's rate, in dollars or in tenge. Monthly and yearly totals are ready for the tax return.

VO-06: One click, and the accountant gets Excel or C-S-V, with totals that match the screen. No account. No server. No database.

VO-07: We checked it on mainnet: every number matched the wallet. And the code is open source, under the M-I-T licence.

VO-08: To be honest about the limits: the block server sees your I-P and which transactions are yours, and today's price stays provisional until the day closes. We are team BAN, from Kazakhstan.

VO-09: Zee-cash Ledger. Give your accountant a key that can see... but never spend.
```

Pronunciation notes: Zcash = "zee-cash" (US). ZEC = "Z-E-C" letter by letter is safest.
zatoshi = "zah-TOE-shee". tenge = "TEN-geh". BAN is said as a word, "ban". If a word still sounds
wrong, try another spelling or use the pronunciation dictionary in ElevenLabs.

## ElevenLabs settings

The ElevenLabs interface changes often; if a slider has a new name, pick the closest one.

1. **Model:** *Eleven Multilingual v2* (most stable for narration). *Eleven v3* is more
   expressive; use it only if v2 sounds flat, and keep its stability on "Natural" or "Robust".
2. **Voice:** Voice Library → search `narration` or `documentary`, English, calm, mid-low,
   adult. Listen to 3–5 voices with VO-01 and pick one together with Nazar. Avoid "trailer",
   "radio host" or very young voices. Use **one voice** for the whole video.
3. **Settings** (start here, then adjust by ear):
   - Stability: **50–60 %** (lower = more emotion but more random)
   - Similarity: **75 %**
   - Style exaggeration: **0–15 %**
   - Speaker boost: **on**
   - Speed: **1.0** (0.95 if a line sounds rushed; up to 1.05 if a line is over budget)
4. Generate each line **2–3 times** and keep the best take. Listen for wrong stress on
   product words and for a rising "question" tone at the end of statements.
5. **Download** as MP3 44.1 kHz 192 kbps (or WAV if your plan allows), name `vo-01.mp3` … `vo-09.mp3`.

Credit budget: the whole text is about 1,700 characters; three takes each is about 5,000
characters, which fits a free or starter plan.

## Cutting and placing the voice

1. In the editor, put all `vo-NN` files on one audio track named "VO", each at its "Starts at" time.
2. Trim silence at the start and end of each file to about 0.15 s.
3. If a line is slightly long, first move its start 0.5 s earlier; only then speed it up (max 5 %).
4. Keep 0.5–1 s of no voice before and after every scene change, so cuts land on music.
5. Do not let any line cross into the next scene, except VO-01 → scene 2 by up to 0.5 s.

## Mix levels

- Voice: around **−16 LUFS** for the voice alone, peaks below −3 dB. Light compression, a
  high-pass filter at 80 Hz.
- Music under the voice: **−12 to −15 dB below the voice** (duck it with keyframes or
  auto-ducking). Music alone in the intro and outro can be louder.
- Final mix: about **−14 LUFS integrated**, true peak **−1 dB**. In CapCut: Audio → Normalize
  loudness; in DaVinci: Fairlight → Loudness meter.

## Subtitles

- Burned in, bottom centre, white text on a dark translucent pill (`rgba(11,15,20,0.72)`),
  Golos Text Medium 32 px, max 2 lines, max ~42 characters per line.
- Split each VO line into short phrases that follow the voice exactly.
- Subtitles must not cover a callout; if they do, move the callout or the subtitle up.
- CapCut can create them automatically (Text → Auto captions → English): always correct the
  product words after (Zcash, ZEC, WebZjs, zatoshi, Aigerim, Almaty, tenge).
