# 02. Script: 10 scenes, 2:50

Format of every scene:
- **Picture**: what is on screen and where it comes from
- **Camera**: moves with timestamps
- **On-screen text**: exact text (English, judges are international)
- **VO**: voice-over line id from [03-voiceover.md](03-voiceover.md) (subtitles = the same text)
- **Sound**: music and effects
- **Transition** to the next scene

Brand: Zcash gold `#f4b728`, ink `#0b0f14`, light page `#f6f8fa`, green `#16a34a`,
red `#dc2626`. Logo: gold coin with a Z (`public/logo.svg` in the repo).
All numbers below are real (mainnet, 19 Dec 2026, checked against the wallet).

| # | Scene | Time | Length |
|---|---|---|---|
| 0 | Cinematic intro | 0:00–0:12 | 12 s |
| 1 | The problem | 0:12–0:32 | 20 s |
| 2 | 01 / Viewing key | 0:32–0:46 | 14 s |
| 3 | 02 / Local scan (live proof) | 0:46–1:10 | 24 s |
| 4 | 03 / Books | 1:10–1:34 | 24 s |
| 5 | 04 / Fiat on the day | 1:34–1:52 | 18 s |
| 6 | 05 / Export | 1:52–2:06 | 14 s |
| 7 | 06 / Proof numbers | 2:06–2:20 | 14 s |
| 8 | Honest limits + team | 2:20–2:36 | 16 s |
| 9 | Outro | 2:36–2:50 | 14 s |

---

## Scene 0. Cinematic intro (0:00–0:12)

**Picture.** Total darkness. A thin vertical slit of warm golden light (`#f4b728`) slowly opens,
like in `reference/zeno-01-t2s.jpg`. Light falls on a dark surface and a gold coin with a Z (our
logo) emerges from it and turns to face the camera.

**On-screen text** (serif, white, centred, one phrase per music hit, each fades in over 400 ms
and out before the next):
- 0:02 `Shielded money.`
- 0:05 `Real books.`
- 0:08 `Nothing leaves your device.`
- 0:10 the coin settles above `Zcash Ledger` (large), with `Private books for shielded money` under it (small, grey).

**VO.** None.

**Sound.** Quiet atmospheric pad, a low swell. A soft hit on each phrase.

**How to make the footage.** Image-to-video or text-to-video generator (Runway, Kling, Sora,
Higgsfield, whatever Yerkhan has). Prompt:
`cinematic, total darkness, a thin vertical slit of warm golden light slowly opens, soft
volumetric light, a gold coin with the letter Z emerges from the light and turns to camera,
macro, shallow depth of field, slow push-in, 4k, no text, no people`.
Add the text in the editor, never in the generator. If the coin's Z looks wrong, use the
footage only for the light, then fade our real `logo.svg` in on top.
Fallback with no generator: black background, a gold vertical bar 2 px wide that widens with a
blurred glow (CSS or editor), then the logo scales 0.92 → 1.0 with fade.

**Transition.** The light flares to white (6 frames) → scene 1.

---

## Scene 1. The problem (0:12–0:32)

**Picture.** Dark background `#0b0f14`. Top line of text, then three cards appear left to right,
one per beat (each card: dark glass, 1 px border, 16 px radius, icon, title, caption).

| Card | Title | Caption | Mark |
|---|---|---|---|
| 1 | `Seed phrase` | `Can spend everything` | red ✕ |
| 2 | `Wallet history export` | `Transfers, not books. Change looks like income.` | red ✕ |
| 3 | `Viewing key` | `Can see. Never spend.` | gold ✓ |

**On-screen text.** Top: `A freelancer in Almaty is paid in shielded ZEC.`
Under it (grey, appears at 0:16): `Her accountant needs income, expenses and fees in tenge, on the day.`

**Camera.** 0:12–0:24 static, cards appear at 0:19, 0:22, 0:25. At 0:27 cards 1 and 2 dim to
30 %, card 3 gets a gold outline and glow and moves forward (scale 1.0 → 1.08).

**VO.** `VO-01`.

**Sound.** Beat starts softly. A dull "thud" on the two red crosses, a bright "tick" on the gold check.

**Transition.** Card 3 grows to fill the screen and turns into the viewing-key field of the site
(match cut) → scene 2.

---

## Scene 2. Chapter 01 / Viewing key (0:32–0:46)

**Header.** `● 01 / VIEWING KEY` · `A key that can see, never spend.` ·
`Unified Full Viewing Key · Orchard + Sapling · works with any Zcash wallet`

**Picture.** Window mockup (address bar `ban-team-zcash.netlify.app`) with
`screens/start-screen-en.png`. The key field must show only `uview1••••••••••••` (draw a masked
value on top of the field; never paste a real key).

**Camera.**
- 0:32 wide shot of the whole window.
- 0:35 slow push-in (scale 1.0 → 1.6 over 3 s) to the right card. Gold outline around
  `Your key never leaves this device.`; small dark toast at the bottom: `KEY STAYS IN THIS TAB`.
- 0:39 pan left to the chips `Orchard · Sapling · Unified viewing key · Any Zcash wallet`, green outline.
- 0:43 pan to the black button `Scan privately`; a cursor clicks it (button scales 0.97 for 120 ms).

**VO.** `VO-02`.

**Sound.** Whoosh on the push-in, click on the button.

**Transition.** Fast zoom into the button (8 frames) → dark scene 3.

---

## Scene 3. Chapter 02 / Local scan, live proof (0:46–1:10)

This is our version of Zeno's terminal scene, and our strongest privacy proof.

**Header.** `● 02 / LOCAL SCAN` · `Scanned in your browser.` ·
`librustzcash → WebAssembly (WebZjs) · web worker · public lightwalletd`

**Picture.** Dark background, two panels side by side like `reference/zeno-08-t33s.jpg`.

Left panel `LIVE DATA FLOW` (draw in HTML/SVG):
- node `Your browser` with sub-label `WebZjs WASM · viewing key 🔒` (gold border)
- node `lightwalletd` with sub-label `zjs.zec.rocks` (grey border)
- arrow server → browser labelled `compact blocks`, arrow browser → server labelled
  `block range · txids`; small dots run along the lines
- under the browser node: `key stays here`
- badge top right: `KEY: LOCAL ONLY` (green)
- three mini tiles at the bottom: `WebZjs patch · 619 lines` · `Unit tests · N passing`
  (N = the number printed by `npm test`; 96 on 19 Dec) · `Servers that see the key · 0`

Right panel: window titled `Chrome DevTools · Network` with a green dot `LIVE CAPTURED RUN`.
Inside: the **real screen recording** of the Network tab during a scan (how to record it
safely: 04-production-guide.md, step 3). Then, over the recording, lines appear one by one
(monospace, `[PASS]` in green):

```
[PASS] Viewing key decoded locally (mainnet)
[PASS] Compact blocks scanned in a web worker
[PASS] Notes decrypted in WASM: Orchard, Sapling
[PASS] Our WebZjs patch: memos, outgoing notes, fees
[PASS] Only other host contacted: zjs.zec.rocks
```
Then a green bar at the bottom: `✓ 0 requests contain your viewing key.`

**Camera.** 0:46 both panels fade in. 0:48 dots start moving. 0:52–1:03 PASS lines, one every
2 s. 1:04 green bar. 1:06 slow push-in to the green bar.

**VO.** `VO-03`.

**Sound.** Music goes a little more technical (filter opens). Soft "tick" on each PASS line, a
rising chime on the green bar.

**Transition.** The green bar expands to a white screen → scene 4.

---

## Scene 4. Chapter 03 / Books (1:10–1:34)

**Header.** `● 03 / BOOKS` · `Books, not transfers.` ·
`Income · Expense · Fee · Internal transfer · memo as invoice reference`

**Picture.** Window mockup with `screens/mainnet-3-journal-usd.png`.

**Camera and callouts.**
- 1:10 wide shot of the table.
- 1:13 push-in to the Income row: green outline on `+0.01550000`; toast `INCOME · POOL IRONWOOD · BLOCK 3693867`.
- 1:17 pan to MEMO: gold outline on `for something`; toast `MEMO = INVOICE REFERENCE`.
- 1:20 Expense row: red outline on `−0.00100000` and `Оплата за дизайн` ("Payment for design");
  toast `EXPENSE`.
- 1:23 FEE column: outline on `0.00002000`; toast `FEE ONLY WHEN THIS WALLET PAID IT`.
- 1:26 quick cross-fade to `screens/sample-full-page-en.png` (sample data, the Transaction journal
  part), push-in to the row `⇄ Internal · no balance change` (Oct 28); gold outline; toast
  `CHANGE IS NEVER INCOME`.
  Small grey label in the corner: `Sample data`.
- 1:30 back to the mainnet journal, gold outline on the black total row; toast
  `MATCHES THE WALLET TO THE ZATOSHI`.

**VO.** `VO-04`.

**Sound.** Soft whoosh on each pan.

**Transition.** Vertical slide (like a scroll) → scene 5.

---

## Scene 5. Chapter 04 / Fiat on the day (1:34–1:52)

**Header.** `● 04 / FIAT` · `Fiat value on the day.` ·
`Daily ZEC close · USD, KZT, EUR and more · monthly and yearly tax summary`

**Picture and camera.**
- 1:34 `screens/mainnet-1-totals-usd.png`. The four tiles count up (rebuild the numbers as HTML
  text on top so they can animate): `+0.01550000`, `−0.00100000`, `−0.00002000`, `0.01448000 ZEC`;
  USD under them `$10.63`, `$0.69`, `$0.01`, `$9.93`. The black Net result tile glows gold.
- 1:39 `screens/mainnet-4-currency-menu.png`: the currency menu opens, the cursor picks
  `KZT Kazakhstani Tenge`.
- 1:43 cross-fade to `screens/mainnet-5-totals-kzt.png`; outline on `₸4,920.71` and `₸4,596.89`.
- 1:47 cross-fade to `screens/mainnet-6-tax-summary-kzt.png`; outline on the month row and on
  `Net after fees`; toast `READY FOR THE TAX RETURN`.

**VO.** `VO-05`.

**Sound.** Light "count" ticks during the count-up, click on the menu.

**Transition.** Push-in to the `Excel` button → scene 6.

---

## Scene 6. Chapter 05 / Export (1:52–2:06)

**Header.** `● 05 / EXPORT` · `One file for the accountant.` ·
`CSV · Excel · Print / PDF · generated in the browser`

**Picture and camera.**
- 1:52 cursor clicks the black `Excel` button (gold text). A small `.xlsx` file icon flies out
  and down.
- 1:55 Excel window (`screens/excel-journal.png`) slides up in a window mockup; slow pan left to
  right across the columns (date, type, amount, fee, rate, USD, memo, txid, block, pool).
- 2:00 cross-fade to `screens/excel-tax.png`, push-in to the total; green outline; toast
  `TOTALS MATCH THE SCREEN`.

**VO.** `VO-06`.

**Sound.** Click, a soft "whoosh-drop" for the file.

**Transition.** Fade to dark → scene 7.

---

## Scene 7. Chapter 06 / Proof numbers (2:06–2:20)

**Picture.** Like `reference/zeno-15-t70s.jpg`: dark gradient `#0b0f14` → deep blue, one thin
glowing curve across the screen.

**On-screen text.** Title: `Built for real shielded payments. Verified on mainnet.`
Four big numbers that count up one after another, each with a two-line caption:

| Number | Caption | Colour |
|---|---|---|
| `0` | servers that see your key | green |
| `2 / 2` | mainnet payments match the wallet | gold |
| `96` | unit tests passing (re-check with `npm test` on the submitted commit) | white |
| `619` | lines in our WebZjs patch | blue |

Chips under them: `Orchard · Sapling` · `USD · KZT · EUR …` · `RU · EN` · `MIT licence`.

**VO.** `VO-07`.

**Sound.** Build-up in the music; a hit on each number.

**Transition.** Numbers slide up and fade → scene 8 (same background).

---

## Scene 8. Honest limits + team (2:20–2:36)

**Picture.** Same dark background, two columns.

Left `Honest limits` (grey text, small amber dot before each line):
- `The block server sees your IP and which transactions are yours`
- `Today's price is provisional until the day closes`
- `Shielded pools only: transparent funds are not counted`

Right `Team BAN · Kazakhstan` (four cards with an initial in a circle; no photos unless all four agree):
- `Beka · scanner & WebZjs`
- `Arsen · interface`
- `Yerkhan · ledger, tests, video`
- `Nazar · captain, wallet, deploy`

**VO.** `VO-08`.

**Transition.** Cards fade, the gold coin rises from the centre → scene 9.

---

## Scene 9. Outro (2:36–2:50)

**Picture.** Like `reference/zeno-16-t75s.jpg`. Dark gradient, one thin glowing curve, gold coin
logo in the centre, `Zcash Ledger` under it (large), tagline
`Give your accountant a key that can see, never spend.`
Two link boxes in monospace:
`ban-team-zcash.netlify.app` · `github.com/Nazarbek01/BAN-team-Zcash`
Bottom, tiny, letter-spaced caps: `ZCASH BUILD WEEKEND · PAYMENTS, FINANCE & COMMERCE`

**VO.** `VO-09` at 2:38.

**Sound.** Music resolves and fades; the last 1.5 s are silent on the final frame.
