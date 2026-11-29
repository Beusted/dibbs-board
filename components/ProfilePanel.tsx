"use client";

import { useState } from "react";
import type { Profile } from "@/lib/types";

/**
 * The vendor supply profile — the heart of the "find" experience. Three plain
 * comma/newline-tolerant inputs: the parts (NSNs) and supply classes (FSCs) the
 * vendor can make or source, plus free-text keywords. Saving re-ranks the feed.
 */
export default function ProfilePanel({
  profile,
  onSaved,
}: {
  profile: Profile;
  onSaved: (p: Profile) => void;
}) {
  const [open, setOpen] = useState(true);
  const [nsns, setNsns] = useState(profile.nsns.join(", "));
  const [fscs, setFscs] = useState(profile.fscs.join(", "));
  const [keywords, setKeywords] = useState(profile.keywords.join(", "));
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nsns, fscs, keywords }),
      });
      const data = await res.json();
      if (data.ok) onSaved(data.profile as Profile);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="border border-line-strong bg-panel">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
      >
        <span className="label">Your supply profile</span>
        <span className="font-mono text-[11px] uppercase tracking-widest text-neutral-400">
          {open ? "collapse −" : "expand +"}
        </span>
      </button>

      {open && (
        <div className="grid gap-5 border-t border-dashed border-line-strong px-5 py-5 md:grid-cols-3">
          <Field
            label="NSNs you supply"
            hint="We also match any new RFQ in the same supply class as these."
            value={nsns}
            onChange={setNsns}
            placeholder="5310-01-143-6564, 5305-00-…"
          />
          <Field
            label="FSC supply classes"
            hint="4-digit classes, e.g. 5305 screws, 5310 washers."
            value={fscs}
            onChange={setFscs}
            placeholder="5305, 5310, 5330"
          />
          <Field
            label="Keywords"
            hint="Matched against the item nomenclature."
            value={keywords}
            onChange={setKeywords}
            placeholder="washer, bolt, screw"
          />
          <div className="md:col-span-3">
            <button
              onClick={save}
              disabled={saving}
              className="rounded-none bg-accent px-5 py-2.5 font-mono text-[11px] uppercase tracking-widest text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save profile & re-rank"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={2}
        className="mt-2 w-full resize-y rounded-none border border-line-strong bg-white px-3 py-2 font-mono text-[13px] text-ink placeholder:text-neutral-400 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
      />
      <span className="mt-1.5 block text-[11px] leading-relaxed text-neutral-500">
        {hint}
      </span>
    </label>
  );
}
