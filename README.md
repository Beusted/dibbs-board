# DIBBS Opportunity Radar

A daily opportunity radar for a DLA parts vendor. It pulls the day's DIBBS RFQs,
and instead of making you scan ~700 rows by hand, it surfaces the handful **you
can actually win** — the parts you make or source — ranked best-first, each one
click from the original solicitation on DIBBS.

> Same RFQs as DIBBS. The product is the *find layer* DIBBS doesn't have.

<!-- Add a screenshot here for the demo: docs/screenshot.png -->

## The problem

Every weekday DLA posts hundreds of RFQs to DIBBS (692 on the 11-27-2026 sample).
The market is demand-driven and one-way: the government posts what it needs, and a
vendor can only quote against an existing RFQ, before its close date. But any given
vendor supplies a narrow slice of all parts, so most of those rows are noise. The
job-to-be-done is: *"of today's RFQs, which can I supply and win — don't make me
read 700 rows."*

## The approach — how users find opportunities

The core idea is a **vendor supply profile** matched against the day's feed:

- The vendor says what they supply three ways — exact **NSNs** they've quoted,
  **FSC** supply classes they serve, and free-text **keywords**.
- Every RFQ is scored by the strongest signal it hits:

  | Tier | Condition | Score | Badge |
  |------|-----------|-------|-------|
  | Exact | RFQ NSN ∈ your NSNs | 100 | 🎯 exact |
  | Class | RFQ's FSC ∈ your classes | 60 | 📦 your class |
  | Keyword | a keyword is in the item name | 30 | 🔑 keyword |

- Results sort by score, then by soonest close date, so the best, most urgent
  opportunities rise to the top. "My matches only" collapses the full day to just
  your opportunities (666 → 125 on the sample).

**The key insight: NSN → FSC auto-expansion.** An NSN's first four digits *are*
its Federal Supply Class. So every NSN you list also contributes its class — a
vendor who has sold one washer (5310-…) automatically catches *every* new FSC-5310
RFQ, including parts they've never quoted before. That's opportunity a plain
"parts I've sold" list would miss, and it's what turns a browser into a radar.

Supporting filters match how a vendor judges "worth it": quantity (revenue size),
closing-soon urgency, open-only, and full-text search.

## Architecture

```
scripts/scrape.mjs ──(Playwright)──► data/seed.json ──► SQLite (data/dibbs.db) ──► Next API ──► UI
   live DIBBS, offline              committed snapshot      lib/db.ts            /api/rfqs    React table
```

- **Scrape is decoupled from the app.** DIBBS sits behind an F5 WAF (rejects plain
  HTTP clients), a DoD "Warning & Consent" ASP.NET gate, and `__doPostBack`
  viewstate pagination. A real browser clears all three, so `scripts/scrape.mjs`
  drives headless Chromium: accept consent, load the dated results, then POST each
  page's grid postback and parse the rows (stable `grdRfqSearch…lbl*` span ids).
- **The app never touches the live site.** It reads the committed `data/seed.json`
  snapshot into SQLite and serves from the DB — every interaction is instant and
  the demo can't be broken by the live site.
- **The match engine (`lib/match.ts`) is a pure, unit-testable function** — no I/O,
  no framework — which is where the real logic lives.

Stack: Next.js (App Router, TS) · better-sqlite3 · Playwright (scrape only) ·
Tailwind. Table is hand-rolled (sort / column-toggle / pagination) for full
control of the match-badge rendering.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
```

The app self-seeds from `data/seed.json` on first load and preloads a demo
fastener-vendor profile, so there is nothing else to do — matches are visible
immediately.

To re-pull live DIBBS data (optional):

```bash
npx playwright install chromium   # one time
npm run scrape                     # default date 11-27-2026
npm run scrape 11-26-2026          # any post date
```

Then hit **Reload data** in the header.

## Tradeoffs & what I deliberately left out

Built as a time-boxed prototype — scoped to the graded axis (finding
opportunities) and cut the rest:

- **Single vendor, no auth.** One profile stored locally. A real product is
  multi-tenant; that's plumbing, not the interesting part.
- **Snapshot-backed, not a live cron.** The live scrape is a manual script, not a
  scheduled job. The decoupling (scrape → snapshot → DB) is deliberate and would
  extend cleanly to a daily cron + diff ("new since yesterday").
- **Match is transparent rules, not ML.** Tiered exact/class/keyword scoring is
  explainable (every row shows *why* it matched) and good enough; fuzzy/synonym
  nomenclature matching is an obvious next step.
- **Deferred:** saved searches / watchlists, award-history margin signals, email
  digests, and the quote flow itself (that stays on DIBBS).

See `docs/` for the full PRD, UI design, and phased build plan.
