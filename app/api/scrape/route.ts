// Loads the latest scrape snapshot (data/seed.json) into the DB. The UI's
// "Reload data" button hits this. The live DIBBS scrape itself runs offline via
// `npm run scrape` (see scripts/scrape.mjs) — this endpoint never touches the
// live site, so it is always fast and demo-safe.

import { connection } from "next/server";
import { seedFromSnapshot } from "@/lib/seed";
import { getProfile, saveProfile } from "@/lib/db";
import { DEMO_PROFILE } from "@/lib/demo";


export async function POST() {
  await connection();
  try {
    const { count, postDate } = seedFromSnapshot();
    // On a fresh DB, preload the demo persona so matches are visible immediately.
    const p = getProfile();
    if (!p.nsns.length && !p.fscs.length && !p.keywords.length) {
      saveProfile(DEMO_PROFILE);
    }
    return Response.json({ ok: true, count, postDate });
  } catch (e) {
    return Response.json({ ok: false, error: String(e) }, { status: 500 });
  }
}

// GET allowed too, for quick manual seeding from the browser.
export const GET = POST;
