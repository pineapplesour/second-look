// Independent holdout: 80 messages (40 scam, 40 legitimate) written by a separate model instance (Claude Opus, fresh session)
// that never saw Second Look's rules, from public FTC / FBI IC3 / Action Fraud scam categories (prompt: eval/holdout-prompt.md).
// The set was frozen before it was first run, and no rule was changed after seeing its results.
// usage: node eval/holdout.mjs [--list]
import fs from "node:fs";
import { analyse } from "../site/engine/analyze.js";
const items = JSON.parse(fs.readFileSync(new URL("./holdout-messages.json", import.meta.url)));
const out = { scam: { n: 0, stop: 0, careful: 0, clear: 0 }, legit: { n: 0, stop: 0, careful: 0, clear: 0 } };
for (const it of items) {
  const r = analyse(it.text); out[it.label].n++; out[it.label][r.verdict]++;
  if (process.argv.includes("--list")) console.log(it.label.padEnd(6), r.verdict.padEnd(8), it.type.padEnd(28), it.text.slice(0, 90));
}
console.log(JSON.stringify(out));
