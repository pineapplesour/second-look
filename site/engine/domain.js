// Domain helpers: Public Suffix List lookup, punycode decoding, lookalike skeletons.
import { ICANN, PRIVATE } from "../data/psl.js";
import { CONFUSABLE } from "../data/confusables.js";

const RULES = new Map();
for (const r of ICANN.split(" ")) RULES.set(r, "icann");
for (const r of PRIVATE.split(" ")) if (!RULES.has(r)) RULES.set(r, "private");
export const TLDS = new Set([...RULES.keys()].filter((r) => !r.includes(".") && !r.startsWith("!") && r !== "*"));

// Split a hostname into owner (registrable domain = eTLD+1) and the rest, per the PSL algorithm.
export function splitHost(host) {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".");
  let best = null; // { len, kind }
  for (let i = 0; i < labels.length; i++) {
    const cand = labels.slice(i).join(".");
    const wild = ["*", ...labels.slice(i + 1)].join(".");
    if (RULES.has("!" + cand)) { best = { len: labels.length - i - 1, kind: RULES.get("!" + cand) }; break; }
    const kind = RULES.get(cand) || (labels.length - i > 1 ? RULES.get(wild) : undefined);
    if (kind && (!best || labels.length - i > best.len)) best = { len: labels.length - i, kind };
  }
  if (!best) best = { len: 1, kind: "unknown" }; // implicit "*" rule
  const suffixLen = Math.min(best.len, labels.length);
  const suffix = labels.slice(labels.length - suffixLen).join(".");
  if (labels.length <= suffixLen) return { host, suffix, registrable: null, sub: "", name: "", kind: best.kind };
  const name = labels[labels.length - suffixLen - 1];
  return {
    host, suffix, name, kind: best.kind,
    registrable: name + "." + suffix,
    sub: labels.slice(0, labels.length - suffixLen - 1).join("."),
  };
}

// RFC 3492 punycode decoder (for showing xn-- labels the way the browser might display them).
export function decodeLabel(label) {
  if (!label.startsWith("xn--")) return label;
  const input = label.slice(4), base = 36, tmin = 1, tmax = 26, skew = 38, damp = 700;
  let n = 128, i = 0, bias = 72, out = [];
  const b = input.lastIndexOf("-");
  if (b > 0) out = [...input.slice(0, b)];
  const adapt = (delta, num, first) => {
    delta = first ? Math.floor(delta / damp) : delta >> 1; delta += Math.floor(delta / num); let k = 0;
    while (delta > ((base - tmin) * tmax) >> 1) { delta = Math.floor(delta / (base - tmin)); k += base; }
    return k + Math.floor(((base - tmin + 1) * delta) / (delta + skew));
  };
  const digit = (c) => { const x = c.charCodeAt(0); return x - 48 < 10 ? x - 22 : x - 65 < 26 ? x - 65 : x - 97 < 26 ? x - 97 : base; };
  try {
    for (let p = b > 0 ? b + 1 : 0; p < input.length;) {
      const old = i;
      for (let w = 1, k = base; ; k += base) {
        if (p >= input.length) return label;
        const d = digit(input[p++]); if (d >= base) return label;
        i += d * w; const t = k <= bias ? tmin : k >= bias + tmax ? tmax : k - bias;
        if (d < t) break; w *= base - t;
      }
      bias = adapt(i - old, out.length + 1, old === 0); n += Math.floor(i / (out.length + 1)); i %= out.length + 1;
      out.splice(i++, 0, String.fromCodePoint(n));
    }
  } catch { return label; }
  return out.join("");
}
export const decodeHost = (h) => h.split(".").map(decodeLabel).join(".");

// Reduce a label to a "skeleton": what it looks like, not what it is (раураl -> paypal, paypa1 -> paypal).
const DIGIT_LOOK = { 0: "o", 1: "l", 3: "e", 5: "s", 8: "b" };
export function skeleton(label) {
  let s = "";
  for (const ch of label.normalize("NFKC").toLowerCase()) s += CONFUSABLE[ch] ?? ch;
  return s.replace(/[01358]/g, (d) => DIGIT_LOOK[d]).replace(/rn/g, "m").replace(/vv/g, "w").replace(/[il|]/g, "l");
}

// Scripts used in a label (to spot Latin mixed with Cyrillic/Greek, a classic lookalike trick).
export function scripts(label) {
  const set = new Set();
  for (const ch of label) {
    if (/[a-z0-9-]/i.test(ch)) set.add("Latin");
    else if (/\p{Script=Cyrillic}/u.test(ch)) set.add("Cyrillic");
    else if (/\p{Script=Greek}/u.test(ch)) set.add("Greek");
    else if (/\p{Script=Latin}/u.test(ch)) set.add("Latin");
    else if (/\p{Script=Hangul}/u.test(ch)) set.add("Hangul");
    else if (/\p{Script=Han}/u.test(ch)) set.add("Han");
    else set.add("Other");
  }
  return set;
}

// Optimal string alignment distance (Damerau-Levenshtein with adjacent swaps).
export function editDistance(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const c = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
