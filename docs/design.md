# Frontend Design — DIBBS Opportunity Radar

Scope: the UI/UX only. Product rationale lives in `prd.md`; build order in
`implementation.md`.

## Design principles

1. **Table-first.** The vendor's mental model is a list of opportunities. The
   table is the product; everything else is a control surface around it.
2. **Collapse the firehose.** Default to showing the full day, but make "just my
   matches" one click away. The hero moment is 700 rows → a ranked short list.
3. **Zero learning curve.** Users are non-technical bid managers. No modals to
   learn, no wizard. Inputs are plain text fields; actions are obvious buttons.
4. **Honor the required contract.** Solicitation # and NSN are always visible and
   cannot be toggled off. Everything else is optional.
5. **One click back to DIBBS.** The tool finds; DIBBS transacts. Never trap the
   user — every row has a clear exit to the official page.
6. **Demo-safe speed.** UI reads the local DB, never the live site. Interactions
   (sort, filter, match) feel instant.

## Layout

Single page, three stacked regions inside a max-width container:

```
┌─────────────────────────────────────────────────────────────┐
│  HEADER                                                        │
│  DIBBS Opportunity Radar        [ Re-scrape ]  RFQs: 692 · 11-27│
├─────────────────────────────────────────────────────────────┤
│  PROFILE PANEL  (collapsible)                                  │
│  Your supply profile                          [ Save profile ] │
│  NSNs      [ 5310-01-143-6564, 5305-00-… ]                     │
│  FSC codes [ 5305, 5310 ]                                      │
│  Keywords  [ washer, bolt, screw ]                             │
├─────────────────────────────────────────────────────────────┤
│  TOOLBAR                                                        │
│  [🔍 search…]   [✓ My matches only]  [Status: Open ▾]          │
│  [Qty ≥ ___]  [Closing ≤ __ days]      Columns ▾               │
├─────────────────────────────────────────────────────────────┤
│  TABLE                                                         │
│  Match │ Solicitation │ NSN │ Nomenclature │ Qty │ Return By │ │
│  🎯100 │ SPE4A1-27-…  │ 5310… │ WASHER, FLAT │ 3334 │ 12-02 │↗│ │
│  📦 60 │ SPE4A1-27-…  │ 5305… │ STUD, PLAIN  │  131 │ 12-02 │↗│ │
│  …                                                             │
│  ‹ 1 2 3 … ›                                                   │
└─────────────────────────────────────────────────────────────┘
```

### Header
App name, a **Re-scrape** button (triggers `/api/scrape`, shows last-pull date +
record count), and the active post-date. Keeps the data provenance honest and
visible — the user always knows how fresh the feed is.

### Profile panel (the differentiator, given prominence)
Collapsible card near the top — present but foldable once set. Three text inputs:
**NSNs**, **FSC codes**, **Keywords** (comma-separated, forgiving parsing).
**Save** persists the profile and immediately re-ranks the table. A one-line
helper under NSNs explains the smart bit: *"We also match any new RFQ in the same
supply class as your NSNs."* Pre-seeded with a fastener-vendor profile so the
value is visible on first load.

### Toolbar
- **Search** — instant client-side filter over solicitation #, NSN, nomenclature.
- **My matches only** — primary toggle; hides score-0 rows. The firehose-collapse.
- **Status** — default Open.
- **Qty ≥** and **Closing ≤ N days** — the two "worth it" / urgency levers.
- **Columns ▾** — show/hide optional columns (NSN and Solicitation locked on).

### Table (TanStack Table)
- **Match column** — badge + score, present only when a profile is set. Gives the
  at-a-glance "why is this here." 🎯 exact / 📦 class / 🔑 keyword.
- **Locked columns** — Solicitation #, NSN (required by spec, never hidden).
- **Optional columns** — Nomenclature, Qty, FSC, Issued, Return By, Mil-Spec,
  Tech Docs. Default-on: Nomenclature, Qty, Return By. Default-off: the rest.
- **Sorting** — click any header. Default sort: match score desc, then Return By
  asc (closing-soon surfaces).
- **Row action** — trailing **↗ Open on DIBBS** opens the original solicitation
  doc in a new tab.
- **Pagination** — client-side; page size ~25.

## Visual language

- **Clean and dense, not flashy.** This is a working tool for someone who stares
  at it daily. Legible monospace-ish numerics for NSN/qty, comfortable row height,
  quiet neutral palette, one accent color for matches and primary actions.
- **Match emphasis via color, not noise.** Matched rows get a subtle left accent
  border keyed to tier; unmatched rows stay neutral. No rainbow.
- **Badges carry meaning, not decoration.** Each badge = a reason the row matters.
- **Deliberate contrast with DIBBS.** DIBBS is cramped 1990s HTML. Our win is
  breathing room, instant filter, and a single obvious "these are yours" signal.

## States

- **No profile set** — Match column hidden; table is pure browse; a gentle nudge
  in the profile panel ("Add what you supply to find your opportunities").
- **Profile set, matches exist** — ranked, badged, "My matches only" lights up.
- **Profile set, zero matches today** — empty-state message: "No RFQs match your
  profile for <date>. Try broadening FSC codes or keywords."
- **Loading / re-scraping** — button spinner + disabled state; table shows last
  cached data until the new pull lands.

## Responsiveness & accessibility

- Desktop-first (the real usage context). Table scrolls horizontally inside its
  own overflow container on narrow widths; page body never scrolls sideways.
- Real semantic table markup, keyboard-focusable controls, buttons not divs.
- Color is never the only signal — badges carry text/emoji too.

## Out of scope (UI)
Dark-mode toggle, multi-profile switcher, saved-view chips, charts/analytics,
per-row detail drawer. All deferred to "next."
