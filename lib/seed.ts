// Loads the committed scrape snapshot (data/seed.json) into SQLite.
//
// Architecture note: the live DIBBS site sits behind an F5 WAF + an ASP.NET
// "DoD Warning and Consent" gate + viewstate pagination, so the actual scrape
// runs offline in a real browser (scripts/scrape.mjs -> writes data/seed.json).
// The app never touches the live site; it only ever reads this snapshot into the
// DB. That keeps every page load fast and the demo immune to the live site.

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import type { Rfq } from "./types";
import { upsertRfqs, rfqCount } from "./db";
import { fscOf } from "./match";

const SEED_PATH = path.join(process.cwd(), "data", "seed.json");

type SeedRow = {
  nsn: string;
  nomenclature: string;
  solicitation: string;
  url?: string;
  packageUrl?: string;
  pdfUrl?: string;
  purchaseRequest: string;
  qty: number | null;
  techDocs: boolean;
  milSpec: boolean;
  status: string;
  issued: string;
  returnBy: string;
};

type Seed = { postDate: string; count: number; rows: SeedRow[] };

export function readSeed(): Seed | null {
  if (!existsSync(SEED_PATH)) return null;
  return JSON.parse(readFileSync(SEED_PATH, "utf8")) as Seed;
}

function toRfq(r: SeedRow): Rfq {
  return {
    solicitation: r.solicitation,
    nsn: r.nsn,
    fsc: fscOf(r.nsn),
    nomenclature: r.nomenclature,
    qty: r.qty,
    purchaseRequest: r.purchaseRequest,
    issued: r.issued,
    returnBy: r.returnBy,
    status: r.status,
    techDocs: !!r.techDocs,
    milSpec: !!r.milSpec,
    url: r.packageUrl || r.url || r.pdfUrl || "",
  };
}

/** Load the snapshot into the DB. Returns {count, postDate}. */
export function seedFromSnapshot(): { count: number; postDate: string } {
  const seed = readSeed();
  if (!seed) throw new Error("data/seed.json not found — run `npm run scrape`");
  upsertRfqs(seed.rows.map(toRfq), seed.postDate);
  return { count: rfqCount(), postDate: seed.postDate };
}

/** Seed once if the DB is empty (lazy bootstrap on first request). */
export function ensureSeeded(): void {
  if (rfqCount() === 0) seedFromSnapshot();
}
