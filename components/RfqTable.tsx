"use client";

import { useEffect, useMemo, useState } from "react";
import type { ScoredRfq } from "@/lib/types";

type SortDir = "asc" | "desc";
type Primitive = string | number;

type Col = {
  key: string;
  label: string;
  locked?: boolean; // always visible (Solicitation #, NSN per spec)
  defaultOn: boolean;
  align?: "left" | "right" | "center";
  sortable?: boolean;
  value: (r: ScoredRfq) => Primitive; // used for sorting
  render: (r: ScoredRfq) => React.ReactNode;
};

const PAGE_SIZE = 25;

/** MM-DD-YYYY -> epoch ms; NaN-safe (unparseable sorts last / no countdown). */
function dateMs(s: string): number {
  const m = (s?.trim() ?? "").match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return Number.MAX_SAFE_INTEGER;
  return new Date(+m[3], +m[1] - 1, +m[2]).getTime();
}
function daysLeft(returnBy: string): number | null {
  const ms = dateMs(returnBy);
  if (ms === Number.MAX_SAFE_INTEGER) return null;
  return Math.round((ms - Date.now()) / 86_400_000);
}

function tierStyle(tier: string): string {
  if (tier === "exact") return "border-l-accent";
  if (tier === "class") return "border-l-blue-400";
  if (tier === "keyword") return "border-l-neutral-400";
  return "border-l-transparent";
}

function tierText(tier: string): string {
  if (tier === "exact") return "text-accent";
  if (tier === "class") return "text-blue-500";
  if (tier === "keyword") return "text-neutral-500";
  return "text-neutral-400";
}

/** Thin line icon per match tier — matches the blueprint aesthetic. */
function MatchIcon({ tier }: { tier: string }) {
  const common = {
    width: 14,
    height: 14,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (tier === "exact") {
    // crosshair / target — exact NSN hit
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="7" />
        <line x1="12" y1="2" x2="12" y2="5" />
        <line x1="12" y1="19" x2="12" y2="22" />
        <line x1="2" y1="12" x2="5" y2="12" />
        <line x1="19" y1="12" x2="22" y2="12" />
        <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (tier === "class") {
    // package / cube — supply class
    return (
      <svg {...common}>
        <path d="M12 3 20 7.5V16.5L12 21 4 16.5V7.5Z" />
        <path d="M4 7.5 12 12l8-4.5" />
        <line x1="12" y1="12" x2="12" y2="21" />
      </svg>
    );
  }
  if (tier === "keyword") {
    // key — keyword match
    return (
      <svg {...common}>
        <circle cx="8" cy="8" r="4" />
        <line x1="11" y1="11" x2="20" y2="20" />
        <line x1="17" y1="17" x2="19" y2="15" />
        <line x1="20" y1="20" x2="18" y2="22" />
      </svg>
    );
  }
  return null;
}

export default function RfqTable({
  rows,
  showMatch,
}: {
  rows: ScoredRfq[];
  showMatch: boolean;
}) {
  const cols: Col[] = useMemo(() => {
    const base: Col[] = [
      {
        key: "solicitation",
        label: "Solicitation #",
        locked: true,
        defaultOn: true,
        sortable: true,
        value: (r) => r.solicitation,
        render: (r) => (
          <span className="font-mono text-[13px] font-medium text-ink">
            {r.solicitation}
          </span>
        ),
      },
      {
        key: "nsn",
        label: "NSN",
        locked: true,
        defaultOn: true,
        sortable: true,
        value: (r) => r.nsn,
        render: (r) => (
          <span className="font-mono text-[13px] text-neutral-500">{r.nsn}</span>
        ),
      },
      {
        key: "nomenclature",
        label: "Nomenclature",
        defaultOn: true,
        sortable: true,
        value: (r) => r.nomenclature,
        render: (r) => <span className="text-neutral-700">{r.nomenclature}</span>,
      },
      {
        key: "qty",
        label: "Qty",
        defaultOn: true,
        align: "right",
        sortable: true,
        value: (r) => r.qty ?? -1,
        render: (r) => (
          <span className="font-mono tabular-nums text-neutral-700">
            {r.qty == null ? "—" : r.qty.toLocaleString()}
          </span>
        ),
      },
      {
        key: "returnBy",
        label: "Return By",
        defaultOn: true,
        align: "center",
        sortable: true,
        value: (r) => dateMs(r.returnBy),
        render: (r) => {
          const d = daysLeft(r.returnBy);
          const urgent = d != null && d <= 2;
          return (
            <span className="whitespace-nowrap">
              <span className="font-mono text-[13px] text-neutral-500">
                {r.returnBy}
              </span>
              {d != null && (
                <span
                  className={`ml-2 rounded-none px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide ${
                    urgent
                      ? "bg-red-50 text-red-600"
                      : "bg-neutral-100 text-neutral-500"
                  }`}
                >
                  {d < 0 ? "closed" : `${d}d`}
                </span>
              )}
            </span>
          );
        },
      },
      {
        key: "fsc",
        label: "FSC",
        defaultOn: false,
        align: "center",
        sortable: true,
        value: (r) => r.fsc,
        render: (r) => (
          <span className="font-mono text-[13px] text-neutral-500">{r.fsc}</span>
        ),
      },
      {
        key: "issued",
        label: "Issued",
        defaultOn: false,
        align: "center",
        sortable: true,
        value: (r) => dateMs(r.issued),
        render: (r) => (
          <span className="font-mono text-[13px] text-neutral-500">
            {r.issued}
          </span>
        ),
      },
      {
        key: "milSpec",
        label: "Mil-Spec",
        defaultOn: false,
        align: "center",
        sortable: true,
        value: (r) => (r.milSpec ? 1 : 0),
        render: (r) =>
          r.milSpec ? (
            <span className="rounded-none border border-accent/30 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-accent">
              Mil-Spec
            </span>
          ) : (
            <span className="text-neutral-300">—</span>
          ),
      },
      {
        key: "techDocs",
        label: "Tech Docs",
        defaultOn: false,
        align: "center",
        sortable: true,
        value: (r) => (r.techDocs ? 1 : 0),
        render: (r) => (
          <span className={r.techDocs ? "text-neutral-700" : "text-neutral-300"}>
            {r.techDocs ? "✓" : "—"}
          </span>
        ),
      },
    ];
    if (showMatch) {
      base.unshift({
        key: "match",
        label: "Match",
        defaultOn: true,
        sortable: true,
        value: (r) => r.match.score,
        render: (r) =>
          r.match.score > 0 ? (
            <span
              className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] ${tierText(
                r.match.tier,
              )}`}
            >
              <MatchIcon tier={r.match.tier} />
              {r.match.badge}
            </span>
          ) : (
            <span className="text-neutral-300">—</span>
          ),
      });
    }
    return base;
  }, [showMatch]);

  const [visible, setVisible] = useState<Record<string, boolean>>({});
  // (re)initialize visibility whenever the column set changes
  useEffect(() => {
    setVisible((prev) => {
      const next: Record<string, boolean> = {};
      for (const c of cols) next[c.key] = prev[c.key] ?? c.defaultOn;
      return next;
    });
  }, [cols]);

  const [sort, setSort] = useState<{ key: string; dir: SortDir } | null>(null);
  const [page, setPage] = useState(0);
  const [colMenu, setColMenu] = useState(false);

  // incoming rows already arrive scored+ranked; only override on explicit sort
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = cols.find((c) => c.key === sort.key);
    if (!col) return rows;
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = col.value(a);
      const bv = col.value(b);
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return 0;
    });
  }, [rows, sort, cols]);

  useEffect(() => setPage(0), [rows, sort]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const pageRows = sorted.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const shownCols = cols.filter((c) => visible[c.key]);

  function toggleSort(c: Col) {
    if (!c.sortable) return;
    setSort((s) =>
      s?.key === c.key
        ? { key: c.key, dir: s.dir === "asc" ? "desc" : "asc" }
        : { key: c.key, dir: c.key === "match" ? "desc" : "asc" },
    );
  }

  return (
    <div>
      {/* column visibility */}
      <div className="relative mb-3 flex items-center justify-between">
        <div className="label">{sorted.length.toLocaleString()} shown</div>
        <div className="relative">
          <button
            onClick={() => setColMenu((v) => !v)}
            className="rounded-none border border-line-strong bg-white px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest text-ink hover:border-ink"
          >
            Columns ▾
          </button>
          {colMenu && (
            <div className="absolute right-0 z-10 mt-1 w-52 rounded-none border border-line-strong bg-white p-2 shadow-lg">
              {cols.map((c) => (
                <label
                  key={c.key}
                  className={`flex items-center gap-2 px-2 py-1 text-[13px] ${
                    c.locked ? "text-neutral-400" : "text-neutral-700"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={!!visible[c.key]}
                    disabled={c.locked}
                    onChange={() =>
                      setVisible((v) => ({ ...v, [c.key]: !v[c.key] }))
                    }
                    className="accent-accent"
                  />
                  {c.label}
                  {c.locked && (
                    <span className="label ml-auto normal-case">locked</span>
                  )}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="overflow-x-auto border border-line-strong bg-white">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line-strong bg-panel text-left">
              {shownCols.map((c) => (
                <th
                  key={c.key}
                  onClick={() => toggleSort(c)}
                  className={`label px-4 py-3 ${
                    c.sortable ? "cursor-pointer select-none hover:text-ink" : ""
                  } ${c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left"}`}
                >
                  {c.label}
                  {sort?.key === c.key && (sort.dir === "asc" ? " ↑" : " ↓")}
                </th>
              ))}
              <th className="label px-4 py-3 text-right">Link</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((r) => (
              <tr
                key={`${r.solicitation}-${r.purchaseRequest}`}
                className={`border-l-2 border-t border-line ${tierStyle(
                  r.match?.tier ?? "none",
                )} hover:bg-panel`}
              >
                {shownCols.map((c) => (
                  <td
                    key={c.key}
                    className={`px-4 py-3 ${
                      c.align === "right"
                        ? "text-right"
                        : c.align === "center"
                          ? "text-center"
                          : "text-left"
                    }`}
                  >
                    {c.render(r)}
                  </td>
                ))}
                <td className="px-4 py-3 text-right">
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="whitespace-nowrap rounded-none border border-line-strong bg-white px-2.5 py-1 font-mono text-[11px] uppercase tracking-wide text-ink hover:border-accent hover:text-accent"
                  >
                    Open ↗
                  </a>
                </td>
              </tr>
            ))}
            {pageRows.length === 0 && (
              <tr>
                <td
                  colSpan={shownCols.length + 1}
                  className="px-4 py-16 text-center text-sm text-neutral-400"
                >
                  No RFQs match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* pagination */}
      <div className="mt-4 flex items-center justify-between">
        <span className="label">
          Page {page + 1} / {pageCount}
        </span>
        <div className="flex gap-2">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="rounded-none border border-line-strong bg-white px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest text-ink disabled:opacity-40 enabled:hover:border-ink"
          >
            ‹ Prev
          </button>
          <button
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            disabled={page >= pageCount - 1}
            className="rounded-none border border-line-strong bg-white px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest text-ink disabled:opacity-40 enabled:hover:border-ink"
          >
            Next ›
          </button>
        </div>
      </div>
    </div>
  );
}
