// Measure Second Look on two public datasets. Only aggregate numbers are written; no messages or URLs are copied.
// usage: node eval/run.mjs SMS_CSV PHIUSIIL_CSV [--split dev|test|all]
//   SMS_CSV      Mishra & Soni (2022) SMS Phishing Dataset, Dataset_5971.csv (Mendeley Data, CC BY 4.0)
//   PHIUSIIL_CSV Prasad & Chandra (2024) PhiUSIIL Phishing URL Dataset (UCI ML Repository, CC BY 4.0)
// Split: each row goes to "dev" (20%) or "test" (80%) by a hash of its text. Rules were only ever tuned while looking at dev.
import fs from "node:fs";
import { createHash } from "node:crypto";
import { analyse } from "../site/engine/analyze.js";

const [smsPath, urlPath] = process.argv.slice(2);
const split = (process.argv.includes("--split") ? process.argv[process.argv.indexOf("--split") + 1] : "test");
const bucket = (s) => (createHash("sha1").update(s).digest()[0] % 5 === 0 ? "dev" : "test");
const keep = (s) => split === "all" || bucket(s) === split;

function parseCSV(text) {
  const rows = []; let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}
const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);
// Wilson 95% interval, in percent
function wilson(k, n) {
  if (!n) return null; const z = 1.96, p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d;
  return [Math.round(1000 * Math.max(0, c - h)) / 10, Math.round(1000 * Math.min(1, c + h)) / 10];
}
const out = { split, generated: new Date().toISOString().slice(0, 10) };

if (smsPath) {
  const rows = parseCSV(fs.readFileSync(smsPath, "utf8").replace(/^﻿/, "")).slice(1).filter((r) => r.length >= 2 && r[1]);
  const by = {}; const reasons = {};
  for (const [label, text] of rows) {
    if (!keep(text)) continue;
    const cls = label.toLowerCase(); const r = analyse(text);
    by[cls] ??= { n: 0, stop: 0, careful: 0, clear: 0, withLink: 0 };
    by[cls].n++; by[cls][r.verdict]++; if (r.links.length) by[cls].withLink++;
    if (r.verdict !== "clear") {
      reasons[cls] ??= {};
      for (const id of [...r.cues.map((c) => c.id), ...r.links.flatMap((l) => l.findings.filter((f) => f.level !== "good").map((f) => f.id))]) reasons[cls][id] = (reasons[cls][id] || 0) + 1;
    }
  }
  for (const [k, v] of Object.entries(by)) {
    v.stopPct = pct(v.stop, v.n); v.flaggedPct = pct(v.stop + v.careful, v.n);
    v.stopCI = wilson(v.stop, v.n); v.flaggedCI = wilson(v.stop + v.careful, v.n); v.reasons = reasons[k] || {};
  }
  out.sms = by;
}

if (urlPath) {
  const text = fs.readFileSync(urlPath, "utf8").replace(/^﻿/, "");
  const lines = text.split(/\r?\n/); const head = lines[0].split(",");
  const iu = head.indexOf("URL"), il = head.indexOf("label");
  const by = { phishing: { n: 0, stop: 0, careful: 0, clear: 0, ids: {} }, legitimate: { n: 0, stop: 0, careful: 0, clear: 0, ids: {} } };
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue;
    const cols = lines[i].split(","); // URL column contains no commas in this dataset; label is the last column
    const url = cols[iu], label = cols[cols.length - 1] === "1" ? "legitimate" : "phishing";
    if (!keep(url)) continue;
    const r = analyse(url); const b = by[label];
    b.n++; b[r.verdict]++;
    for (const id of new Set(r.links.flatMap((l) => l.findings.filter((f) => f.level !== "good").map((f) => f.id)))) b.ids[id] = (b.ids[id] || 0) + 1;
  }
  for (const v of Object.values(by)) { v.stopPct = pct(v.stop, v.n); v.flaggedPct = pct(v.stop + v.careful, v.n); v.stopCI = wilson(v.stop, v.n); v.flaggedCI = wilson(v.stop + v.careful, v.n); }
  out.urls = by;
}
console.log(JSON.stringify(out, null, 1));
