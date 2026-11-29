// Pure tiered match engine — the core "find opportunities" logic.
//
// A vendor profile (NSNs + FSC codes + keywords) is scored against each RFQ.
// Highest-matching tier wins:
//
//   exact   RFQ NSN is one the vendor has supplied          -> 100
//   class   RFQ is in a supply class (FSC) the vendor serves ->  60
//   keyword a profile keyword appears in the nomenclature    ->  30
//   none    no signal                                        ->   0
//
// Key insight — NSN -> FSC auto-expansion: an NSN's first 4 digits ARE its FSC,
// so every NSN the vendor lists also contributes its supply class. A vendor who
// has sold one washer (5310-...) thereby catches *every* new FSC-5310 RFQ,
// including parts they have never quoted before. That is opportunity the vendor
// could not surface by exact-part matching alone.

import type { Profile, MatchResult, Rfq, ScoredRfq } from "./types";

export const SCORE = { exact: 100, class: 60, keyword: 30, none: 0 } as const;

const BADGE = {
  exact: "exact",
  class: "your class",
  keyword: "keyword",
} as const;

/** First 4 digits of an NSN = its Federal Supply Class. "" if indeterminate. */
export function fscOf(nsn: string): string {
  const digits = (nsn ?? "").replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(0, 4) : "";
}

/** Normalize a profile into fast lookup structures, with NSN -> FSC expansion. */
function indexProfile(profile: Profile) {
  const nsns = new Set(profile.nsns.map(normalizeNsn).filter(Boolean));
  const fscs = new Set(profile.fscs.map((f) => f.trim()).filter(Boolean));
  // auto-expand: each profile NSN contributes its supply class
  for (const nsn of nsns) {
    const fsc = fscOf(nsn);
    if (fsc) fscs.add(fsc);
  }
  const keywords = profile.keywords
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  return { nsns, fscs, keywords };
}

/** Strip punctuation/whitespace so "5310-01-143-6564" == "5310011436564". */
function normalizeNsn(nsn: string): string {
  return (nsn ?? "").replace(/\D/g, "");
}

/** Score a single RFQ against a vendor profile. Pure — no external state. */
export function scoreRfq(rfq: Rfq, profile: Profile): MatchResult {
  const { nsns, fscs, keywords } = indexProfile(profile);

  if (nsns.size && nsns.has(normalizeNsn(rfq.nsn))) {
    return { tier: "exact", score: SCORE.exact, badge: BADGE.exact };
  }
  const fsc = rfq.fsc || fscOf(rfq.nsn);
  if (fscs.size && fsc && fscs.has(fsc)) {
    return { tier: "class", score: SCORE.class, badge: BADGE.class };
  }
  if (keywords.length) {
    const hay = rfq.nomenclature.toLowerCase();
    if (keywords.some((k) => hay.includes(k))) {
      return { tier: "keyword", score: SCORE.keyword, badge: BADGE.keyword };
    }
  }
  return { tier: "none", score: SCORE.none, badge: "" };
}

/** Score + sort a list: best match first, then soonest close date. */
export function scoreAndRank(rfqs: Rfq[], profile: Profile): ScoredRfq[] {
  return rfqs
    .map((rfq) => ({ ...rfq, match: scoreRfq(rfq, profile) }))
    .sort((a, b) => {
      if (b.match.score !== a.match.score) return b.match.score - a.match.score;
      return closeKey(a.returnBy) - closeKey(b.returnBy);
    });
}

/** MM-DD-YYYY -> sortable number; unparseable dates sort last. */
function closeKey(returnBy: string): number {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(returnBy?.trim() ?? "");
  if (!m) return Number.MAX_SAFE_INTEGER;
  const [, mm, dd, yyyy] = m;
  return Number(`${yyyy}${mm}${dd}`);
}
