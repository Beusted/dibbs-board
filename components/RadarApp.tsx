"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Profile, ScoredRfq } from "@/lib/types";
import ProfilePanel from "./ProfilePanel";
import RfqTable from "./RfqTable";

type Feed = {
  rows: ScoredRfq[];
  profile: Profile;
  meta: { count: number; postDate: string | null };
};

function dateMs(s: string): number {
  const m = (s?.trim() ?? "").match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return Number.MAX_SAFE_INTEGER;
  return new Date(+m[3], +m[1] - 1, +m[2]).getTime();
}

export default function RadarApp() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // find-controls
  const [search, setSearch] = useState("");
  const [matchesOnly, setMatchesOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [minQty, setMinQty] = useState("");
  const [closingDays, setClosingDays] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/rfqs", { cache: "no-store" });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setFeed(data as Feed);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const profileActive = useMemo(() => {
    const p = feed?.profile;
    return !!p && (p.nsns.length || p.fscs.length || p.keywords.length);
  }, [feed]);

  const filtered = useMemo(() => {
    if (!feed) return [];
    const q = search.trim().toLowerCase();
    const minQtyN = minQty ? Number(minQty) : null;
    const closingN = closingDays ? Number(closingDays) : null;
    const now = Date.now();
    return feed.rows.filter((r) => {
      if (matchesOnly && r.match.score === 0) return false;
      if (openOnly && !/open/i.test(r.status)) return false;
      if (minQtyN != null && (r.qty ?? 0) < minQtyN) return false;
      if (closingN != null) {
        const ms = dateMs(r.returnBy);
        if (ms === Number.MAX_SAFE_INTEGER) return false;
        const days = Math.round((ms - now) / 86_400_000);
        if (days > closingN) return false;
      }
      if (q) {
        const hay = `${r.solicitation} ${r.nsn} ${r.nomenclature}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [feed, search, matchesOnly, openOnly, minQty, closingDays]);

  const matchCount = useMemo(
    () => feed?.rows.filter((r) => r.match.score > 0).length ?? 0,
    [feed],
  );

  async function reload() {
    await fetch("/api/scrape", { method: "POST" });
    await load();
  }

  const inputCls =
    "rounded-none border border-line-strong bg-white px-3 py-2 text-sm text-ink placeholder:text-neutral-400 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      {/* header */}
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <div className="label mb-2">DLA / SOURCING RADAR</div>
          <h1 className="text-4xl font-bold tracking-tight text-ink">
            Opportunity Radar
          </h1>
          <p className="mt-2 max-w-md text-sm text-neutral-500">
            Today&rsquo;s DLA RFQs, ranked for the parts you supply.
          </p>
        </div>
        <div className="flex items-center gap-5">
          <div className="flex flex-col items-end gap-0.5">
            <div className="text-2xl font-bold tabular-nums text-ink">
              {feed?.meta.count ?? "—"}
            </div>
            <div className="label">RFQs · {feed?.meta.postDate ?? "—"}</div>
          </div>
          <button
            onClick={reload}
            className="rounded-none border border-ink bg-ink px-4 py-2.5 font-mono text-[11px] uppercase tracking-widest text-white transition-colors hover:bg-neutral-700"
          >
            Reload data
          </button>
        </div>
      </header>

      <div className="mb-6">
        {feed && <ProfilePanel profile={feed.profile} onSaved={() => load()} />}
      </div>

      {/* toolbar */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search NSN, solicitation #, item…"
          className={`${inputCls} w-72`}
        />
        <button
          onClick={() => setMatchesOnly((v) => !v)}
          disabled={!profileActive}
          className={`rounded-none px-4 py-2 font-mono text-[11px] uppercase tracking-widest transition-colors disabled:opacity-40 ${
            matchesOnly
              ? "bg-accent text-white"
              : "border border-line-strong bg-white text-ink hover:border-ink"
          }`}
        >
          ★ Matches only{profileActive ? ` (${matchCount})` : ""}
        </button>
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          <input
            type="checkbox"
            checked={openOnly}
            onChange={(e) => setOpenOnly(e.target.checked)}
            className="accent-accent"
          />
          Open only
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          Qty ≥
          <input
            value={minQty}
            onChange={(e) => setMinQty(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            placeholder="0"
            className={`${inputCls} w-20 px-2 py-1.5`}
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          Closing ≤
          <input
            value={closingDays}
            onChange={(e) => setClosingDays(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            placeholder="days"
            className={`${inputCls} w-20 px-2 py-1.5`}
          />
        </label>
        {(search || matchesOnly || openOnly || minQty || closingDays) && (
          <button
            onClick={() => {
              setSearch("");
              setMatchesOnly(false);
              setOpenOnly(false);
              setMinQty("");
              setClosingDays("");
            }}
            className="font-mono text-[11px] uppercase tracking-widest text-neutral-400 underline-offset-4 hover:text-ink hover:underline"
          >
            clear
          </button>
        )}
      </div>

      {/* body */}
      {loading && (
        <p className="label py-16 text-center">Loading…</p>
      )}
      {error && (
        <p className="py-16 text-center text-sm text-red-600">
          Failed to load: {error}
        </p>
      )}
      {feed && !loading && (
        <RfqTable rows={filtered} showMatch={!!profileActive} />
      )}
    </div>
  );
}
