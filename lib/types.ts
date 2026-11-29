// Shared domain types for the DIBBS Opportunity Radar.

/** One RFQ row as scraped from DIBBS and stored in SQLite. */
export interface Rfq {
  solicitation: string; // e.g. "SPE1C1-26-T-1666" — deep-link key
  nsn: string; // 13-digit National Stock Number
  fsc: string; // Federal Supply Class = first 4 digits of the NSN
  nomenclature: string; // item name, e.g. "WASHER, FLAT"
  qty: number | null; // purchase-request quantity (revenue-size signal)
  purchaseRequest: string; // PR number
  issued: string; // post / issue date (MM-DD-YYYY as shown on DIBBS)
  returnBy: string; // close date (MM-DD-YYYY)
  status: string; // e.g. "Open"
  techDocs: boolean; // has technical documents
  milSpec: boolean; // Mil-Spec flagged
  url: string; // absolute URL to the original solicitation document
}

/** What a vendor supplies. Drives the match engine. */
export interface Profile {
  nsns: string[];
  fscs: string[];
  keywords: string[];
}

export type MatchTier = "exact" | "class" | "keyword" | "none";

/** Result of scoring one RFQ against a profile. */
export interface MatchResult {
  tier: MatchTier;
  score: number;
  badge: string; // short tier label, "" when tier === "none"
}

/** An RFQ enriched with its match result for the UI. */
export type ScoredRfq = Rfq & { match: MatchResult };

export const EMPTY_PROFILE: Profile = { nsns: [], fscs: [], keywords: [] };
