# DIBBS Solicitation Browser — Working Notes

Scratch doc. Ideas + open questions as we read the assignment. Living file.

---

## The assignment (recap)

Build full-stack web app that:
1. Pulls daily DIBBS RFQs — min fields: **solicitation #** + **NSN** (more welcome)
2. Lets user **browse** solicitations
3. Lets user **find the opportunities they care about** ← main graded axis
4. **Open each row** back to its original DIBBS page

Constraints: any stack, AI tools OK, git repo + live demo, **50 min**, MVP > polish.

Graded on: find-approach & why, problem-solving, judgment/tradeoffs, product sense.

---

## Domain context (so we build the right thing)

- **DLA** = military supply-chain buyer. Buys small parts, consumables, spares.
- **RFQ** = low-dollar automated buy. Vendor quotes a price; low-price-acceptable wins.
- **NSN** = 13-digit unique part ID. The join key — tells vendor exactly which part.
- **Vendors** = manufacturers, distributors, approved sources. They bid only on parts they can supply.
- **"Worth quoting"** = (can I supply it?) + (is money/terms good enough?). #1 lever = match day's NSNs against what the vendor sells.

---

## Ideas (raw, as they come)

### Tech stack — fast DB + clean frontend
- Want quick querying + clean UI, fast to stand up.
- Candidates:
  - **Next.js (React) + Postgres (or SQLite)** — one repo, API routes + UI together. Fast.
  - SQLite good enough for 50-min MVP (hundreds of rows/day). Zero setup. Can swap to Postgres later.
  - Frontend: React table lib (TanStack Table) → gives sort/filter/column-visibility for free.
- Decision pending → see Open Questions.

### Selectable columns
- Table always shows the 2 required: **solicitation #** + **NSN**.
- User can toggle extra columns on/off (item name, FSC, qty, close date, set-aside, etc.).
- TanStack Table column-visibility handles this cleanly.

---

## Open questions (answering as we go)

### Q: "Browsing solicitations" — what does that mean?
A paginated/sortable **table** of the day's RFQs. One row per solicitation. Each row =
solicitation #, NSN, + optional columns. User scrolls, sorts, pages through, searches text.
It's the default view: "here's everything posted today." Browse = explore the full set without
a goal yet. (vs. "find" = narrow to what matters.)

### Q: How do we "find the opportunities they're interested in"?
This is the core feature + the differentiator. Options (cheap → rich):
1. **Text search / filter** — search box over solicitation #, NSN, item name. Column filters
   (FSC, qty range, close date). Cheapest, table-stakes.
2. **Vendor profile match** — user enters what they supply (list of NSNs, or FSC/FSG codes,
   or keywords). App flags/ranks matching RFQs. This is the real product. Mirrors how a vendor
   actually decides "worth it."
3. **Saved searches / watchlist** — persist a vendor's criteria, re-run against each day's pull.
4. **Relevance ranking** — score each RFQ by match strength (exact NSN > FSC match > keyword),
   sort best-first.
- MVP plan: ship #1 + a simple version of #2 (keyword/FSC match → highlight + sort). That hits
  the graded axis with "out-of-box" thinking inside 50 min.

### Q: "Open each row back on its original page on DIBBS" — what does that mean?
Each DIBBS RFQ has its own permanent URL on dibbs.bsm.dla.mil keyed by solicitation #.
Every table row gets a link/button → opens that exact solicitation page on DIBBS in a new tab.
So the vendor can read full detail / start a quote on the official site. We just deep-link out;
we don't rebuild the detail page. Need to confirm the URL pattern when we scrape.

---

## Open decisions (need to pick)

- [ ] Stack: Next.js + SQLite?  (leaning yes)
- [ ] Data source: live scrape vs. cached sample JSON fallback (scraping risk could eat 50 min)
- [ ] How vendor expresses "what I supply": NSN list vs FSC codes vs keywords vs all
- [ ] Confirm DIBBS RFQ URL pattern + which fields are actually scrapeable

---

## Risks

- DIBBS may be JS-rendered / need session / rate-limit → scraping eats the clock.
  Mitigation: grab a sample once, cache to JSON/DB, build UI against that. Live pull = bonus.
- 50 min is tight → cut ruthlessly. Must-haves: pull → table → one smart filter → deep-link out.
