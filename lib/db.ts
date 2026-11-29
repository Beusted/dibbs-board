// SQLite access layer. One file-backed DB holds scraped RFQs and the single
// vendor profile. Everything the UI reads comes from here — the live DIBBS site
// is only ever touched by the scrape step, never in the request hot path.

import Database from "better-sqlite3";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { Rfq, Profile } from "./types";
import { EMPTY_PROFILE } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "dibbs.db");
const PROFILE_KEY = "vendor";

let _db: Database.Database | null = null;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS rfqs (
    solicitation     TEXT NOT NULL,
    purchase_request TEXT NOT NULL,
    nsn              TEXT,
    fsc              TEXT,
    nomenclature     TEXT,
    qty              INTEGER,
    issued           TEXT,
    return_by        TEXT,
    status           TEXT,
    tech_docs        INTEGER DEFAULT 0,
    mil_spec         INTEGER DEFAULT 0,
    url              TEXT,
    post_date        TEXT,
    PRIMARY KEY (solicitation, purchase_request)
  );
  CREATE TABLE IF NOT EXISTS kv (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`;

/** Lazily open (and initialize) the singleton DB connection. */
export function db(): Database.Database {
  if (_db) return _db;
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });

  const conn = new Database(DB_PATH);
  conn.pragma("journal_mode = WAL");
  conn.exec(SCHEMA);
  _db = conn;
  return conn;
}

/** Insert or replace a batch of RFQs. Returns the number written. */
export function upsertRfqs(rows: Rfq[], postDate: string): number {
  const stmt = db().prepare(`
    INSERT INTO rfqs
      (solicitation, purchase_request, nsn, fsc, nomenclature, qty,
       issued, return_by, status, tech_docs, mil_spec, url, post_date)
    VALUES
      (@solicitation, @purchaseRequest, @nsn, @fsc, @nomenclature, @qty,
       @issued, @returnBy, @status, @techDocs, @milSpec, @url, @postDate)
    ON CONFLICT(solicitation, purchase_request) DO UPDATE SET
      nsn=excluded.nsn, fsc=excluded.fsc, nomenclature=excluded.nomenclature,
      qty=excluded.qty, issued=excluded.issued, return_by=excluded.return_by,
      status=excluded.status, tech_docs=excluded.tech_docs,
      mil_spec=excluded.mil_spec, url=excluded.url, post_date=excluded.post_date
  `);
  const tx = db().transaction((items: Rfq[]) => {
    for (const r of items) {
      stmt.run({
        solicitation: r.solicitation,
        purchaseRequest: r.purchaseRequest,
        nsn: r.nsn,
        fsc: r.fsc,
        nomenclature: r.nomenclature,
        qty: r.qty,
        issued: r.issued,
        returnBy: r.returnBy,
        status: r.status,
        techDocs: r.techDocs ? 1 : 0,
        milSpec: r.milSpec ? 1 : 0,
        url: r.url,
        postDate,
      });
    }
  });
  tx(rows);
  return rows.length;
}

type RfqRow = {
  solicitation: string;
  purchase_request: string;
  nsn: string;
  fsc: string;
  nomenclature: string;
  qty: number | null;
  issued: string;
  return_by: string;
  status: string;
  tech_docs: number;
  mil_spec: number;
  url: string;
};

function toRfq(row: RfqRow): Rfq {
  return {
    solicitation: row.solicitation,
    purchaseRequest: row.purchase_request,
    nsn: row.nsn,
    fsc: row.fsc,
    nomenclature: row.nomenclature,
    qty: row.qty,
    issued: row.issued,
    returnBy: row.return_by,
    status: row.status,
    techDocs: !!row.tech_docs,
    milSpec: !!row.mil_spec,
    url: row.url,
  };
}

/** All RFQs, de-duped to one row per solicitation (the browse view). */
export function getRfqs(): Rfq[] {
  const rows = db()
    .prepare(`SELECT * FROM rfqs GROUP BY solicitation ORDER BY return_by ASC`)
    .all() as RfqRow[];
  return rows.map(toRfq);
}

/** Most recent post_date present in the DB, or null if empty. */
export function latestPostDate(): string | null {
  const row = db()
    .prepare(`SELECT post_date FROM rfqs ORDER BY post_date DESC LIMIT 1`)
    .get() as { post_date: string } | undefined;
  return row?.post_date ?? null;
}

export function rfqCount(): number {
  const row = db()
    .prepare(`SELECT COUNT(DISTINCT solicitation) AS n FROM rfqs`)
    .get() as { n: number };
  return row.n;
}

export function getProfile(): Profile {
  const row = db()
    .prepare(`SELECT value FROM kv WHERE key = ?`)
    .get(PROFILE_KEY) as { value: string } | undefined;
  if (!row) return EMPTY_PROFILE;
  try {
    return JSON.parse(row.value) as Profile;
  } catch {
    return EMPTY_PROFILE;
  }
}

export function saveProfile(profile: Profile): void {
  db()
    .prepare(
      `INSERT INTO kv (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    )
    .run(PROFILE_KEY, JSON.stringify(profile));
}
