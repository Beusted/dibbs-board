// Read / save the single vendor supply profile.

import { connection } from "next/server";
import { getProfile, saveProfile } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import type { Profile } from "@/lib/types";


export async function GET() {
  await connection();
  ensureSeeded();
  return Response.json(getProfile());
}

// Accepts either string[] fields or raw comma/newline-separated strings.
function toList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v === "string")
    return v.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
  return [];
}

export async function PUT(req: Request) {
  try {
    const body = (await req.json()) as Partial<Record<keyof Profile, unknown>>;
    const profile: Profile = {
      nsns: toList(body.nsns),
      fscs: toList(body.fscs),
      keywords: toList(body.keywords),
    };
    saveProfile(profile);
    return Response.json({ ok: true, profile });
  } catch (e) {
    return Response.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
