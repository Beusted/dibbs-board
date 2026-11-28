# Implementation Plan — DIBBS Opportunity Radar

Stack: **Next.js (App Router, TypeScript) + SQLite (better-sqlite3) + TanStack
Table + cheerio**. One repo, one language. Reads from the local DB; the live
site is only touched by the scrape step.

Budget: ~50 minutes. Phases are ordered so that **each phase leaves a working,
demoable product** — if time runs out mid-plan, the last completed phase still
ships. Cut from the bottom, never the middle.

---

## Phase 0 — Scaffold (≈5 min)
Goal: an app that boots.
- `create-next-app` (TS, App Router, no extra bloat).
- Add deps: `better-sqlite3`, `cheerio`, `@tanstack/react-table`.
- `lib/db.ts` — open/create SQLite file, run schema DDL (`rfqs` table + a
  `profile` single-row/JSON store).
- Confirm dev server runs.

**Exit:** blank page renders, DB file created on boot.

---

## Phase 1 — Scrape + cache (≈12 min) ← highest risk, do early
Goal: real DIBBS rows in the DB.
- `lib/scrape.ts` — fetch the RFQ-by-post-date results page; `cheerio`-parse the
  results table; map each row to the `rfqs` schema (solicitation, nsn, derive
  fsc = nsn.slice(0,4), nomenclature, qty, purchase_request, issued, return_by,
  status, tech_docs, mil_spec, absolute url for the solicitation link).
- Handle pagination (page 1..Last) OR cap to first N pages if time-pressed
  (log the cap — no silent truncation).
- `app/api/scrape/route.ts` (GET) — run scrape, upsert into DB (key: solicitation
  + purchase_request), return `{count, date}`.
- **Risk hedge:** the moment a real pull succeeds, save its parsed output to
  `data/seed.json`. If live DIBBS blocks/flakes later, a `--seed` path loads from
  that file so the demo never depends on the live site.

**Exit:** hitting `/api/scrape` fills the DB with a real day's RFQs; seed snapshot
saved.

---

## Phase 2 — Browse table (≈12 min)
Goal: the data is visible and browsable — a complete, shippable MVP on its own.
- `app/api/rfqs/route.ts` (GET) — query DB, return rows as JSON (de-duped by
  solicitation for the browse view).
- `app/page.tsx` + `components/RfqTable.tsx` — TanStack Table.
  - Locked columns: Solicitation #, NSN.
  - Optional columns (default-on: Nomenclature, Qty, Return By; off: FSC, Issued,
    Mil-Spec, Tech Docs) via a Columns menu.
  - Column header sorting; client pagination (page size 25).
  - Trailing **Open on DIBBS ↗** link per row (new tab, `url`).
- Header with record count + post-date + Re-scrape button.

**Exit:** clean, sortable, column-toggleable table of real RFQs, each row links
out to DIBBS. This alone satisfies all four assignment requirements minimally.

---

## Phase 3 — Profile + match engine (≈12 min) ← the differentiator
Goal: the find layer that makes it a product.
- `lib/match.ts` — pure function `scoreRfq(rfq, profile) -> {tier, score, badge}`.
  - exact NSN → 100 🎯; FSC/class (incl. FSCs derived from profile NSNs) → 60 📦;
    keyword in nomenclature → 30 🔑; else 0.
  - Unit-testable in isolation (plain inputs/outputs).
- `app/api/profile/route.ts` (GET/PUT) — read/save the single profile.
- Wire match into `/api/rfqs`: accept profile, attach score/badge, sort by score
  desc then return-by asc.
- UI: **Profile panel** (3 comma-separated inputs: NSNs, FSCs, keywords; Save
  re-ranks), **Match column** (badge + score), **"My matches only"** toggle,
  matched-row accent border.
- Seed a demo fastener profile (FSC 5305/5310, keywords washer/bolt/screw).

**Exit:** toggling "my matches" collapses the full day to a ranked, badged short
list. Full demo story works.

---

## Phase 4 — Filters + polish (≈7 min, cut first if time-short)
Goal: the "worth it" levers and visual finish.
- Toolbar filters: text search (solicitation/NSN/nomenclature), Status=Open,
  Qty ≥ N, Closing ≤ N days.
- Empty / no-profile / loading states.
- Spacing, typography, match accent colors, number formatting.
- README: what it is, how to run, the approach + tradeoffs for the walkthrough.

**Exit:** polished, demo-ready, documented.

---

## Build order rationale
- **Scrape first (Phase 1)** — it's the only step that can fail for reasons
  outside our control (site structure, blocking). Surface that risk early while
  there's time to pivot to the seed snapshot.
- **Browse before match (Phase 2 before 3)** — a browsable table is a valid MVP
  that meets every requirement; the match engine is upside on top of a working
  base, not a prerequisite for shipping.
- **Filters/polish last (Phase 4)** — pure enhancement; safe to trim under time
  pressure without breaking the demo.

## Definition of done (MVP)
- `npm run dev`, hit `/api/scrape` once → real RFQs in DB.
- Table browses real data with column toggles, sort, pagination.
- Demo profile collapses the day to a ranked, badged match list.
- Every row opens its correct DIBBS solicitation page.
- README explains the approach, tradeoffs, and what was deliberately cut.

## Risks & mitigations
| Risk | Mitigation |
|---|---|
| DIBBS needs a session/cookie or blocks bots | seed.json snapshot; UI never hits live site |
| HTML structure differs from the screenshot | parse defensively; log unmatched rows, don't crash |
| Pagination costs too much time | cap to first N pages, log the cap |
| `better-sqlite3` native build hiccup on-site | fallback to in-memory JSON store behind the same `lib/db` interface |
| Time overrun | phases are independently shippable; cut Phase 4, then trim Phase 3 to match-only-no-filters |
