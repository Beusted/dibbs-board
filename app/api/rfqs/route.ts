// Serves the browse feed: all RFQs scored + ranked against the saved profile.
// Seeds the DB from the snapshot on first call so the app works on a clean clone
// with no manual step.
//
// `connection()` defers to request time — required because better-sqlite3 is a
// synchronous embedded DB and Cache Components would otherwise try to prerender
// this handler at build time.

import { connection } from "next/server";
import { getRfqs, getProfile, latestPostDate, rfqCount } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { scoreAndRank } from "@/lib/match";


export async function GET() {
  await connection();
  try {
    ensureSeeded();
    const profile = getProfile();
    const rows = scoreAndRank(getRfqs(), profile);
    return Response.json({
      rows,
      profile,
      meta: { count: rfqCount(), postDate: latestPostDate() },
    });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
}
