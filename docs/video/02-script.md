# 02. Script: 10 scenes, 2:50

The site now uses the **"Saldo" design**: a white sheet of paper, black ink, thin black rules,
one font (Golos Text), big numbers whose trailing zeros are dimmed, green for income, red for
expense, and Zcash yellow used **only** as a highlighter marker (on "Change, not income" and
the "Internal" tag) and in the logo. The video follows it: it should feel like an
accountant's ledger come alive. Style rules: [05-style-and-craft.md](05-style-and-craft.md).

Format of every scene:
- **Picture**: what is on screen and where it comes from
- **Camera**: moves with timestamps
- **On-screen text**: exact text (English, judges are international)
- **VO**: voice-over line id from [03-voiceover.md](03-voiceover.md) (subtitles = the same text)
- **Sound**: music and effects
- **Transition** to the next scene

Brand: paper `#FFFFFF`, ink `#111418`, grey `#5A6069`, dimmed zeros `#666B73`, hairline
`#D5D8DC`, green `#067647`, red `#B3141B`, Zcash yellow `#F4B728`. Font: Golos Text.
Logo: yellow coin with a Z (`public/logo.svg` in the repo).

| # | Scene | Time | Length |
|---|---|---|---|
| 0 | Cinematic intro | 0:00–0:12 | 12 s |
| 1 | The problem | 0:12–0:32 | 20 s |
| 2 | 01 / Viewing key | 0:32–0:46 | 14 s |
| 3 | 02 / Local scan (live proof) | 0:46–1:10 | 24 s |
| 4 | 03 / Books: change is not income | 1:10–1:34 | 24 s |
| 5 | 04 / Fiat on the day | 1:34–1:52 | 18 s |
| 6 | 05 / Export | 1:52–2:06 | 14 s |
| 7 | 06 / Proof numbers | 2:06–2:20 | 14 s |
| 8 | Honest limits + team | 2:20–2:36 | 16 s |
| 9 | Outro | 2:36–2:50 | 14 s |

---

## Scene 0. Cinematic intro (0:00–0:12)

**Picture.** Total darkness. A thin vertical slit of warm yellow light (`#F4B728`) slowly
opens, like in `reference/zeno-01-t2s.jpg`. The light spreads into a white sheet of paper; a
thin black rule draws itself across it, like the first line of a ledger.

**On-screen text** (Golos Text, ink on the white paper, left-aligned like the site's headline,
one phrase per music hit):
- 0:03 `Shielded money.`
- 0:05.5 `Real books.`
- 0:08 `Nothing leaves your device.`
- 0:10 the yellow coin logo and `Zcash Ledger` appear top left exactly as in the site header.

**VO.** None.

**Sound.** Quiet atmospheric pad, a low swell. A soft pen-on-paper tick on each phrase.

**How to make the footage.** Generator (Runway, Kling, Sora, Higgsfield…):
`cinematic, total darkness, a thin vertical slit of warm golden light slowly opens and floods
into a clean white sheet of paper, soft volumetric light, macro, slow push-in, minimal, 4k, no
text, no people`. Text and logo are added in the editor or the stage page.
Fallback with no generator: black → a yellow 2 px vertical bar widens with a blurred glow →
wipes to white paper; the black rule draws left to right in 600 ms.

**Transition.** The white paper becomes the background of scene 1 (no cut).

---

## Scene 1. The problem (0:12–0:32)

**Picture.** White paper. Like a page of the ledger: a heading and three rows separated by
thin hairlines, each row appearing on a beat. Each row: a label on the left, a short
explanation in grey, a verdict on the right in big type.

| Row | Label | Grey text | Verdict |
|---|---|---|---|
| 1 | `Seed phrase` | `Gives the power to spend everything.` | red `✕ No` |
| 2 | `Wallet history export` | `Lists transfers. Change looks like income.` | red `✕ No` |
| 3 | `Viewing key` | `Sees the history. Cannot spend.` | ink `✓ Yes`, the label gets the yellow highlighter sweep |

**On-screen text.** Heading (48 px, bold): `A freelancer in Almaty is paid in shielded ZEC.`
Under it (grey, 0:16): `Her accountant needs income, expenses and fees in tenge, on the day.`

**Camera.** Static until 0:27, rows appear at 0:19, 0:22, 0:25. At 0:27 rows 1 and 2 fade to
30 %, the yellow marker sweeps across `Viewing key` (400 ms, left to right), slow push-in on row 3.

**VO.** `VO-01`.

**Sound.** Beat starts softly. A dull "thud" on each red ✕, a bright "tick" on the ✓.

**Transition.** Match cut: the words `Viewing key` slide into place as the field label of the site → scene 2.

---

## Scene 2. Chapter 01 / Viewing key (0:32–0:46)

**Header** (see 05, §4): `01 / VIEWING KEY` · `A key that can see, never spend.` ·
`Unified Full Viewing Key · Orchard + Sapling · works with any Zcash wallet`

**Picture.** Browser window mockup (address bar `ban-team-zcash.netlify.app`) with
`screens/start-en-1920.png`. The site's own headline already says our pitch:
*"Books from a key that can see, but never spend"*. The key field must show only the
placeholder `uview1…` (never a real key).

**Camera.**
- 0:32 wide shot of the window.
- 0:35 slow push-in to the headline; the yellow marker sweeps under `never spend`.
- 0:38 pan down to the form: black 2 px box around the `Viewing key  UFVK` field; toast
  `THE KEY STAYS IN THIS TAB`.
- 0:41 pan to the right column (the example transaction with the yellow
  `Change, not income` line). Hold 1 s: it teases scene 4.
- 0:43 back to the black button `Scan privately`; a cursor clicks it (button scales 0.97 for 120 ms).

**VO.** `VO-02`.

**Sound.** Whoosh on the push-in, click on the button.

**Transition.** Fast push into the black button (8 frames) → ink-black scene 3.

---

## Scene 3. Chapter 02 / Local scan, live proof (0:46–1:10)

Our version of Zeno's terminal scene, and our strongest privacy proof.

**Header** (light text on ink): `02 / LOCAL SCAN` · `Scanned in your browser.` ·
`librustzcash → WebAssembly (WebZjs) · runs in this tab · public lightwalletd`

**Picture.** Ink background `#111418`, two panels with 1 px light-grey borders, square corners
(like the site's boxes, radius 4 px).

Left panel `WHO SEES WHAT`: rebuild the site's own diagram (`screens/who-sees-what.png`) in
white lines on ink, and animate it:
- three boxes: `Block server · lightwalletd` → `Your browser · key, decryption, books` ← `Rates · one shared rates file`
- `Your browser` has a thicker border and a small yellow dot: that's where the key lives
- small dots travel along the two arrows into the browser (data comes in, nothing goes out)
- under the boxes, one line each (grey, white for the bold part):
  `Sees your IP and which txids you download. Never sees the key.` ·
  `Everything is computed here.` · `Gets none of your data.`
- three mini figures at the bottom: `WebZjs patch · 619 lines` · `Unit tests · 125 passing` ·
  `Servers that see the key · 0`

Right panel: window titled `Chrome DevTools · Network` with a green dot `LIVE CAPTURED RUN`.
Inside: the **real screen recording** of the Network tab during a scan (how to record it
safely: 04-production-guide.md, step 3). Then over it, lines appear one by one
(`[PASS]` in a green that reads on dark, `#3BB273`):

```
[PASS] Viewing key decoded locally (mainnet)
[PASS] Compact blocks scanned inside this tab
[PASS] Notes decrypted in WASM: Orchard, Sapling
[PASS] Our WebZjs patch: memos, outgoing notes, fees
[PASS] Only other host contacted: zjs.zec.rocks
```
Then a bar at the bottom with a white 1 px border: `✓ 0 requests contain your viewing key.`

**Camera.** 0:46 panels fade in. 0:48 dots start moving. 0:52–1:03 PASS lines, one every 2 s.
1:04 result bar. 1:06 slow push-in to the bar.

**VO.** `VO-03`.

**Sound.** Music goes a little more technical (filter opens). Soft tick on each PASS line,
a rising chime on the result bar.

**Transition.** Wipe to white paper from the result bar → scene 4.

---

## Scene 4. Chapter 03 / Books: change is not income (1:10–1:34)

The heart of the video: the thing wallet builders on the jury check first.

**Header.** `03 / BOOKS` · `Change is not income.` ·
`Income · Expense · Network fee · Internal · memo as invoice reference`

**Picture and camera.**
- 1:10 window mockup with `screens/sample-ledger-en-1920.png` (*Sample data*, the banner says
  so). Push-in to the row `2026-10-20 · Expense · Coworking rent October` and its open
  breakdown *How it was counted*.
- 1:13 the breakdown, rebuilt in HTML at large size from `screens/hero-change-example.png`
  (exact values), lines appear one by one:
  `Note spent −2.50000000` →
  `Change, not income +1.69985000` (the yellow highlighter sweeps across it) →
  `Left the wallet −0.80015000` → rule →
  `In the books` · `Expense −0.80000000` (red) · `Network fee −0.00015000` →
  double rule → `Total in the books −0.80015000`.
  Trailing zeros dimmed, exactly like the site.
- 1:20 the grey sentence fades in under it:
  `Many wallets show −0.80015000 ZEC as one line. In the books it is two lines: expense and fee.`
- 1:23 back to the ledger, pan down to the row `2026-10-28 · Internal · Move between shielded
  pools` with its yellow `Internal` tag; toast `NOT IN THE TOTALS. ITS FEE IS.`
- 1:26 cut to the **real mainnet ledger** (new screenshot, see 04 §Assets): black box around the
  Income row `+0.01550000 · for something · Ironwood`, then the Expense row
  `−0.00100000 · Оплата за дизайн` ("Payment for design"); toast `MEMO = INVOICE REFERENCE`.
- 1:31 pan to the total; toast `MAINNET · MATCHES THE WALLET TO THE ZATOSHI`.

**VO.** `VO-04`.

**Sound.** Soft pen ticks as each breakdown line appears, a whoosh on the pans.

**Transition.** Vertical slide (like a scroll) → scene 5.

---

## Scene 5. Chapter 04 / Fiat on the day (1:34–1:52)

**Header.** `04 / FIAT` · `Fiat value on the day.` ·
`Daily ZEC close · USD, KZT, EUR and more · monthly tax summary`

**Picture and camera.**
- 1:34 the totals line at the top of the ledger (`Income · Expense · Network fees = Net`),
  rebuilt in HTML so the numbers can count up. Use the **mainnet** values:
  `+0.01550000`, `−0.00100000`, `−0.00002000`, `= Net +0.01448000 ZEC`, with `$10.63`,
  `$0.69`, `$0.01`, `$9.93` under them.
- 1:39 the currency control (`Currency: $ USD US Dollar`) opens its list
  (`screens/sample-currency-menu.png` or the new mainnet one); the cursor picks `KZT Kazakhstani Tenge`.
- 1:42 the same totals now show tenge on top: `₸4,920.71`, `₸317.47`, `₸6.35`, `₸4,596.89`
  (dollars stay underneath, smaller), like `screens/sample-ledger-kzt-1920.png`.
- 1:46 the *Tax summary* opens (▸ turns ▾): table `Period · Transactions · Income · Expense ·
  Fees · Net after fees`, `Monthly | Yearly` switch; black box around the month row; toast
  `READY FOR THE TAX RETURN`.

**VO.** `VO-05`.

**Sound.** Light ticks during the count-up, click on the menu.

**Transition.** Push-in to the `Download Excel` button → scene 6.

---

## Scene 6. Chapter 05 / Export (1:52–2:06)

**Header.** `05 / EXPORT` · `One file for the accountant.` ·
`CSV · Excel · Print / PDF · generated in the browser`

**Picture and camera.**
- 1:52 the buttons top right of the ledger: `Download ledger (CSV)` (black) and
  `Download Excel` (outlined). The cursor clicks `Download Excel`; a small `.xlsx` file icon drops down.
- 1:55 Excel window (`screens/excel-journal.png`) slides up in a window mockup; slow pan across
  the columns (date, type, amount, fee, rate, USD, memo, txid, block, pool).
- 2:00 cross-fade to `screens/excel-tax.png`, push-in to the total; black box; toast
  `TOTALS MATCH THE SCREEN`. Small grey line: `The file contains txids. Share it only with your accountant.`

**VO.** `VO-06`.

**Sound.** Click, a soft drop for the file.

**Transition.** Fade to ink → scene 7.

---

## Scene 7. Chapter 06 / Proof numbers (2:06–2:20)

**Picture.** Like `reference/zeno-15-t70s.jpg`, but in our language: ink background, one thin
horizontal white rule across the screen (a ledger line), nothing glossy.

**On-screen text.** Title: `Built for real shielded payments. Verified on mainnet.`
Four big numbers in the site's number style, each with a two-line caption:

| Number | Caption | Colour |
|---|---|---|
| `0` | servers that see your key | white |
| `2 / 2` | mainnet payments match the wallet | yellow `#F4B728` |
| `125` | unit tests passing (re-check with `npm test` on the submitted commit) | white |
| `619` | lines in our WebZjs patch | white |

Small text under them: `Orchard · Sapling · Ironwood` · `USD · KZT · EUR …` · `RU · EN` · `MIT licence`.

**VO.** `VO-07`.

**Sound.** Build-up in the music; a hit on each number.

**Transition.** The numbers slide up and fade → scene 8 (same background).

---

## Scene 8. Honest limits + team (2:20–2:36)

**Picture.** Ink background, two columns separated by a thin rule.

Left `Honest limits` (grey text, a small yellow dot before each line):
- `The block server sees your IP and which transactions are yours`
- `Today's price is provisional until the day closes`
- `Shielded pools only: transparent funds are not counted`

Right `Team BAN · Kazakhstan`, written like ledger rows (name left, role right, hairline under each):
- `Beka` · `scanner & WebZjs`
- `Arsen` · `interface`
- `Yerkhan` · `ledger, tests, video`
- `Nazar` · `captain, wallet, deploy`

**VO.** `VO-08`.

**Transition.** Wipe to white paper → scene 9.

---

## Scene 9. Outro (2:36–2:50)

**Picture.** White paper, like the top of the site. Yellow coin logo and `Zcash Ledger`, then
the headline in big bold ink: `Books from a key that can see, but never spend.` with the
yellow marker under `never spend`. Under a thin black rule, two links in the site's small
underlined style:
`ban-team-zcash.netlify.app` · `github.com/Nazarbek01/BAN-team-Zcash`
Bottom, small grey caps, letter-spaced: `ZCASH BUILD WEEKEND · PAYMENTS, FINANCE & COMMERCE`

**VO.** `VO-09` at 2:38.

**Sound.** Music resolves and fades; the last 1.5 s are silent on the final frame.
