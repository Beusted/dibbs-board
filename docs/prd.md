# PRD — DIBBS Opportunity Radar

## 1. Problem

Every weekday the U.S. Defense Logistics Agency (DLA) posts hundreds of new
Requests for Quotation (RFQs) to DIBBS (https://www.dibbs.bsm.dla.mil/). A
single post-date commonly carries **600–700 RFQs**. Each RFQ is a public
solicitation tied to a part (identified by an NSN — National Stock Number) that
a vendor can submit a priced quote against before a close date.

The market is **demand-driven and one-way**: the government posts what it needs,
then vendors respond. A vendor cannot list parts speculatively — they can only
quote against an existing RFQ, and only before its return-by date. Winner is
**Lowest Price, Technically Acceptable** among qualified suppliers.

The pain: a vendor supplies a narrow slice of all parts. Of ~700 daily RFQs,
only a handful match what they can actually make, source, or win. Today they
hunt that handful manually through DIBBS's 1990s-era paginated table. Tedious,
slow, easy to miss one before it closes.

## 2. Goal

Give a vendor a fast "radar" over the day's DIBBS RFQs that surfaces only the
opportunities they can realistically win, ranked best-first, with one click back
to DIBBS to quote.

Same RFQs as DIBBS, same source — but filtered to *this* vendor and presented
cleanly. The value is the **find layer DIBBS lacks**, not a reskin.

## 3. Users

A **bid manager / estimator / small-business owner** at a small-to-mid defense
parts supplier. Flavors:
- **Manufacturer** — makes a narrow set of parts; cares about their supply
  classes (FSCs) and specific NSNs.
- **Distributor / dealer** — stocks or sources many parts; wide NSN/keyword net.
- **Approved source** — pre-qualified for controlled parts; watches specific NSNs.

Non-technical. Time-boxed by close dates. Lives in the DIBBS grind every morning.

**Job to be done:** *"Of today's new RFQs, which can I supply and win? Don't make
me read 700 rows."*

## 4. Scope

### In scope (MVP)
1. **Pull data from DIBBS** — scrape the RFQ-by-post-date results page, parse the
   HTML table, cache to a local DB. Re-runnable.
2. **Browse** — a clean, sortable, paginated table of the day's RFQs with
   selectable columns.
3. **Find** — a saved vendor supply profile (NSNs + FSC codes + keywords) that
   matches, scores, ranks, and badges RFQs the vendor can win.
4. **Open on DIBBS** — each row deep-links to its original solicitation document.

### Out of scope (named as "next", not built)
- Authentication / multi-vendor accounts (MVP = single vendor profile).
- Multiple saved profiles / watchlists.
- Automated daily cron scrape + email digest.
- Award-history / past-price margin signals.
- Fuzzy synonym matching on nomenclature.
- Writing or submitting quotes (that stays on DIBBS).

## 5. Data

Source: DIBBS RFQ search results, filtered by post date
(`RFQs where Post Dates: <date>`). Public data, plain HTML table.

Fields captured per RFQ (confirmed present on the live page):

| Field | Source column | Notes |
|---|---|---|
| `solicitation` | Solicitation | **required**; primary key; drives deep-link |
| `nsn` | NSN/Part Number | **required**; 13-digit part id |
| `fsc` | derived | first 4 digits of NSN = Federal Supply Class |
| `nomenclature` | Nomenclature | item name; keyword-search target |
| `qty` | Purchase Request (QTY) | revenue-size signal |
| `purchase_request` | Purchase Request | PR number |
| `issued` | Issued | post date |
| `return_by` | Return By | close date; urgency signal |
| `status` | RFQ/Quote Status | e.g. Open |
| `tech_docs` | Technical Documents | has specs (bool) |
| `mil_spec` | NSN tag | Mil-Spec flag (bool) |
| `url` | Solicitation link href | deep-link to original DIBBS doc |

Data quirk: the same solicitation can appear on multiple rows (different purchase
requests). De-dupe by solicitation for the browse view; keep PR detail available.

## 6. The find mechanism (core feature)

Vendor profile: `{ nsns: string[], fscs: string[], keywords: string[] }`.
Single profile, persisted locally.

Per RFQ, compute a match tier (highest wins):

| Tier | Condition | Score | Badge |
|---|---|---|---|
| Exact | RFQ NSN ∈ profile NSNs | 100 | 🎯 exact |
| Class | RFQ FSC ∈ profile FSCs **or** RFQ FSC ∈ FSCs derived from profile NSNs | 60 | 📦 your class |
| Keyword | any profile keyword ∈ nomenclature (case-insensitive) | 30 | 🔑 keyword |
| None | — | 0 | — |

**NSN → FSC auto-expansion:** every profile NSN contributes its FSC (first 4
digits) to the class set. A vendor who has sold one washer (NSN 5310-…) thereby
catches *all* new FSC-5310 RFQs — parts they could supply but have never quoted.
This is the differentiating insight: opportunity beyond repeat parts.

Results sort by score desc, then return-by asc (closing-soon first). A "my
matches only" toggle hides score-0 rows.

## 7. Success criteria

- Scrape yields a real day's RFQs into the DB (hundreds of rows).
- A seeded fastener-vendor profile collapses ~700 rows to a ranked short list
  with correct badges.
- Every row opens its correct original DIBBS solicitation page.
- Table is clean, sortable, with working column toggles and search.
- End-to-end demo runs in ~30 seconds without touching the live site mid-demo.

## 8. Constraints

- ~50 minutes build budget — rapid prototype, not production.
- Live DIBBS must never be in the UI hot path (scrape → cache → serve from DB).
- Single language / single repo to minimize setup glue.
