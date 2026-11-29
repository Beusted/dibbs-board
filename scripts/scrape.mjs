// Live DIBBS scraper. Writes data/seed.json for a single post date.
//
// DIBBS defends with an F5 WAF (rejects plain HTTP clients by fingerprint) and a
// DoD "Warning and Consent" ASP.NET gate, and paginates via __doPostBack
// viewstate. A real browser clears all three, so we drive Chromium via
// Playwright: accept consent, load the dated results, then walk every page by
// POSTing the grid's postback from inside the page (the browser carries the
// consent cookie + viewstate for us).
//
// Usage:  node scripts/scrape.mjs [MM-DD-YYYY]   (default 11-27-2026)
// One-time setup:  npx playwright install chromium

import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const DATE = process.argv[2] || "11-27-2026";
const RESULTS_URL = `https://www.dibbs.bsm.dla.mil/RFQ/RfqRecs.aspx?category=post&TypeSrch=dt&Value=${DATE}`;
const OUT = path.join(process.cwd(), "data", "seed.json");

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  // 1. Hit the dated URL -> bounced to the consent page. Accept it.
  await page.goto(RESULTS_URL, { waitUntil: "domcontentloaded" });
  if (/Warning and Consent/i.test(await page.title())) {
    await page.click("#butAgree");
  }
  // 2. Consent redirect drops the date params, so re-load the dated URL (now
  //    the consent cookie is set and it renders the real results).
  await page.goto(RESULTS_URL, { waitUntil: "domcontentloaded" });

  // 3. Parse page 1, then POST each subsequent page's grid postback. The RFQ
  //    grid uses stable span ids: ctl00_cph1_grdRfqSearch_ctlNN_lbl*.
  const result = await page.evaluate(async () => {
    const trim = (s) => (s || "").trim();

    function parseDoc(doc) {
      const out = [];
      for (const ns of doc.querySelectorAll('span[id*="_lblNsn"]')) {
        const m = ns.id.match(/^(.*_ctl\d+)_lblNsn$/);
        if (!m) continue;
        const p = m[1];
        const q = (suf) => doc.getElementById(p + suf);
        const solSpan = q("_lblSolicitation");
        const anchors = solSpan ? [...solSpan.querySelectorAll("a")] : [];
        const solA = anchors[0] || null;
        const pkgA = anchors.find((a) => /rfqrec\.aspx\?sn=/i.test(a.href));
        const prText = q("_lblPr")?.textContent || "";
        const qtyM = prText.match(/QTY:\s*([\d,]+)/i);
        const stEl = q("_lblStatus");
        const nsnTd = ns.closest("td");
        out.push({
          nsn: trim(ns.textContent),
          nomenclature: trim(q("_lblNomenclature")?.textContent),
          solicitation: solA ? trim(solA.textContent) : trim(solSpan?.textContent),
          url: pkgA ? pkgA.href : solA ? solA.href : "",
          packageUrl: pkgA ? pkgA.href : "",
          pdfUrl: solA ? solA.href : "",
          purchaseRequest: (prText.match(/\d{6,}/) || [""])[0],
          qty: qtyM ? Number(qtyM[1].replace(/,/g, "")) : null,
          techDocs: /tech/i.test(trim(q("_lblTechnicalDocuments")?.textContent)),
          milSpec: nsnTd ? /Mil-?Spec/i.test(nsnTd.textContent) : false,
          status: stEl ? (stEl.textContent.match(/Open|Closed|Cancel\w*/i) || ["Open"])[0] : "Open",
          issued: trim(q("_lblIssued")?.textContent),
          returnBy: trim(q("_lblReturnBy")?.textContent),
        });
      }
      return out;
    }

    function formData(doc) {
      const fd = new URLSearchParams();
      doc.querySelectorAll("input, select").forEach((el) => {
        if (!el.name || el.type === "submit" || el.type === "button") return;
        fd.append(el.name, el.value || "");
      });
      return fd;
    }

    const recM = document.body.innerText.match(/Records Found:\s*([0-9,]+)/i);
    const total = recM ? Number(recM[1].replace(/,/g, "")) : 0;
    const pages = Math.max(1, Math.ceil(total / 50));
    let doc = document;
    const all = parseDoc(doc);
    const seen = new Set(all.map((r) => r.solicitation + "|" + r.purchaseRequest));
    for (let n = 2; n <= pages; n++) {
      const fd = formData(doc);
      fd.set("__EVENTTARGET", "ctl00$cph1$grdRfqSearch");
      fd.set("__EVENTARGUMENT", "Page$" + n);
      fd.delete("butAgree");
      const res = await fetch(location.href, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: fd.toString(),
      });
      doc = new DOMParser().parseFromString(await res.text(), "text/html");
      for (const r of parseDoc(doc)) {
        const k = r.solicitation + "|" + r.purchaseRequest;
        if (!seen.has(k)) { seen.add(k); all.push(r); }
      }
    }
    return { total, pages, count: all.length, rows: all };
  });

  await browser.close();

  mkdirSync(path.dirname(OUT), { recursive: true });
  const payload = {
    scrapedAt: new Date().toISOString(),
    postDate: DATE,
    total: result.total,
    pages: result.pages,
    count: result.count,
    rows: result.rows,
  };
  writeFileSync(OUT, JSON.stringify(payload, null, 2));
  console.log(`Scraped ${result.count}/${result.total} RFQs for ${DATE} -> ${OUT}`);
}

main().catch((e) => {
  console.error("Scrape failed:", e?.message || e);
  process.exit(1);
});
