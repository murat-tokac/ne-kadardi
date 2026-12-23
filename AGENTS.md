# AGENTS.md — rules for AI agents working on this repo

This file is the single source of truth for any agent (Gemini/Antigravity, Claude, Codex).
Read it fully before changing anything. If a request conflicts with a HARD RULE, stop and ask Murti.

## Project

**Ne Kadardı?** — a static, mobile-first browser game. The player sees a product and a date
("Ocak 2012 · Benzin · 1 litre · İstanbul"), types a price guess, then sees a receipt-style
result: guess, real price, how many times off ("2,7 kat az"), today's price and the source.

- Owner: Murti (Murat Tokaç, GitHub `murat-tokac`). Backend student, learning frontend.
  When you make a non-obvious decision, explain *what* and *why* in 1–2 sentences.
- Hosting: GitHub Pages from `main`, repo root. Live URL: https://murat-tokac.github.io/ne-kadardi/

## HARD RULES

### 1. Data integrity (most important)
- **Never invent, estimate, interpolate or "remember" a price.** Every price in
  `data/prices.json` with `"status": "verified"` must have a real, checkable source
  (`title`, `https` `url`, `accessed` date; add `archive_url` from web.archive.org when possible).
- If you cannot verify a value from a source you actually opened, leave `"price": null`,
  `"status": "todo"` and write `TODO: kaynak gerekli` in a `note`. A missing price is fine;
  a wrong price destroys the game's credibility.
- Do not compute derived prices (e.g. gram gold from ounce × USD) unless the method and both
  sources are documented in the entry's `note` and in `docs/DATA.md`.
- Units and regions must match the source exactly. If the unit changed over time (bread
  grams), override `unit` per entry.
- Before adding data, read `docs/DATA.md`. After adding data, run `npm test`
  (`tests/data.test.js` enforces the policy) and list every added value with its source
  in your summary so Murti can spot-check.
- Prices before 2005 are out of scope (different currency unit after the redenomination).

### 2. Tech constraints
- Plain HTML + CSS + JavaScript (ES modules). **No framework, no bundler, no build step,
  no runtime npm dependencies.** GitHub Pages serves the files as they are.
- No backend, no accounts, no analytics or trackers, no cookies. `localStorage` is allowed
  for per-device conveniences (stats, last year filter) and must be wrapped in try/catch.
- External assets: only Google Fonts (optional). No other CDNs.
- Keep logic pure and testable: `js/format.js` (parsing/formatting) and `js/game.js`
  (selection/scoring) must not touch the DOM. DOM code lives in `js/main.js`
  (split into more UI modules if it grows).
- Scoring is ratio-based on a log scale (see `scoreGuess`). Do not switch to difference-based.
- Turkish number input must keep working: `"4,5"`, `"1.250"`, `"1.250,75"`. Covered by tests.
- `onGuess` ignores a second submit for the same question object (`lastScoredQuestion`, reset in `nextQuestion`).
- Home menu redraws itself on a new day (`refreshHomeIfNewDay`).
- Search aliases live in `js/search.js` `ALIASES`, matched from the start of a word; tests enforce real product IDs (`tests/search.test.js`).

### 3. Language
- **Game UI text: Turkish.** Use correct Turkish characters (ı, ğ, ş, ç, ö, ü, İ).
- **Code, comments, README, commit messages, PR texts: English.**
- Comments explain *why*, not *what*. Keep them short.

### 4. Quality bar
- Mobile first: design and test at 360–390 px width first, then desktop (max content ~480 px).
- Accessible: semantic HTML, labels for inputs, visible focus, `aria-live` for results,
  contrast ≥ 4.5:1, works with keyboard only. Respect `prefers-color-scheme`; animations
  are the same for everyone, do not add `prefers-reduced-motion` checks (owner's decision, 2026-10-26).
- Entrance animations on elements that also have `:active`/`:hover` transforms must animate the separate `translate` property, not `transform` (so presses/taps register during entrance).
- One-shot result animations must not replay on revisit: `#result-screen` gets class `.revisit` (CSS animation durations zeroed); WAAPI ones must only start from the fresh print path.
- `npm test` must pass before every commit.
- Check the page in a browser via a local server (`npm start` → http://localhost:8000).
  Opening `index.html` directly (`file://`) does not work because `fetch` is blocked.

### 5. Git workflow
- Work on a feature branch (`feature/<short-name>`), commit small logical steps,
  open a PR with `gh pr create`. **Merging to `main` is Murti's decision.**
- Stage files explicitly: `git add <path>`. Never `git add .`, `git add -A` or `git commit -a`.
- Before pushing: `git status` and `git diff --cached --stat`. If an unexpected file
  appears, do not push; ask Murti.
- Commit messages in English, imperative mood ("Add receipt result screen").
- Do not write temp files (logs, screenshots, scratch scripts, Stitch captures) into the repo.
  Use the OS temp folder. Leave no untracked files when you finish.
- Headless agent runs (`agy`): give agents "ONLY file tools, no shell command".
- Version: bump `package.json` `version` and add a `CHANGELOG.md` entry per PR
  (feature/design → minor, fix → patch).

## Design workflow (Google Stitch)

The `stitch` CLI is installed and logged in. Design direction: `docs/DESIGN-BRIEF.md`.
1. Create a Stitch project named "Ne Kadardı" and generate the screens from the brief.
2. Generate 2–3 variants for the key screens (question, result receipt) and **show them to
   Murti; Murti picks**. Do not choose on Murti's behalf in this project.
3. Stitch outputs Tailwind HTML. Treat it as a reference: re-implement it in `css/style.css`
   with CSS custom properties. Do not add Tailwind or copy Stitch's CDN scripts.
4. Do not keep invented content from Stitch (fake stats, fake users, fake prices).
5. Extract the final design rules into `docs/DESIGN.md`.

## Roadmap

Done (details in `CHANGELOG.md`):

- [x] v0.1 Skeleton: data schema, parsing, scoring, basic UI, tests, CI.
- [x] v0.2 Design: receipt theme, dark mode.
- [x] v0.3–v0.37 Data: 34 playable products (40 by v0.62), verified prices from 2010 where sources exist, `current` prices,
      source type label (`source.kind`).
- [x] v0.4 Polish: session stats, share text, context line, Open Graph, favicon.
- [x] v0.10 Price archive screen (first called "Zaman makinesi"). v0.11 Shareable result image (canvas).
- [x] v0.38–v0.43 Modes and UI: cashier comment, quick-add buttons, "Hangisi Pahalı?",
      "Yıllık fiş", hint, home menu with named modes, theme toggle, "Sepet Kurma".
- [x] v0.44–v0.48 Menu stats, year receipt image, basket over-budget penalty, July minimum wages,
      offline PWA, preload, accessibility.
- [x] v0.49–v0.56 Extra modes and data gaps (the extra modes were removed again in v0.57).
- [x] v0.57 Single-mode cleanup (Murti's decision, 2026-10-16): only "Fiyat Tahmini" plus "Fiyat Arşivi"
      remain; the other modes were deleted from the code, they are in git history before v0.57.
- [x] v0.58–v0.61 Archive categories, tappable note links, sound with mute toggle, contextual cashier
      banter, aged receipt paper, score stamp on the share image; new data: aile cüzdanı, Milli Piyango
      yılbaşı çeyrek bilet.
- [x] v0.67 Receipt printer animation, recorded CC0 sounds, question counter, clearer "Sonraki soru";
      removed the quick-add buttons, aged paper, receipt number and POS lines; darker light-mode page.
- [x] v0.70 UI refresh: price history chart (result + archive), archive search and compact chips, home fact card,
      big-number readout, receipt stamp, SVG header icons, focus and disclosure polish.
- [x] v0.71 First-visit how-to steps, category on the question card, till-style price roll, score explainer,
      off-chart guess marker, contrast fix from an axe pass.
- [x] v0.72 Explorable chart points, share image preview dialog, offline badge, icon pop.
- [x] v0.73 Purchasing power bars, chart/table link in the archive, "Devam et" on the menu, skip note.
- [x] v0.74-v0.78 Stitch A redesign, new products, plain-language pass (Murti's rule: readable for his parents,
      born 1971), sound latency fix, one flow from guess to a torn, floating receipt.
- [x] v0.126-v0.135 Chart finger scrubbing, price box thousands grouping and kuruş readout, compact archive (newest 8 rows) with random chip, Günün Fişi review ("Fişini gör"), skipped answer reveal, header house button; new products (yemek kartı, İstanbul öğrenci bileti; 82 products total).

Open:

- Product rule: do not add new game modes. Keep the core guessing game simple.
- [ ] More products only when a fixed definition and sourced series exist. Tried and not added
      (definition or sources break): tea, Coca-Cola, rakı, civil servant pay, LPG cylinder, national
      team tickets and jerseys, Süper Lig tickets, damacana water, barber, YHT, PTT cargo, Ramazan
      pidesi (weight changes), fuel prices before 2016 (only one January 2015 point found, not the
      EPDK definition). Added in v0.66 with a looser definition: simit (Istanbul, 6 values),
      cinema (national average ticket from Box Office Türkiye, not the full ticket), Fiat Egea
      (1.4 Fire Easy list price, 9 values).

## Commands

```
npm test      # node --test, no dependencies
npm start     # python -m http.server 8000
```

## Releasing

- Bump the version in `package.json`, `js/version.js` and `sw.js` (the footer shows it; `tests/version.test.js` fails if they differ), add a CHANGELOG entry, tag `vX.Y.Z` after merging.
