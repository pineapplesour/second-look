// Find links in a message and explain where each one really goes. No network access: nothing is opened or fetched.
import { splitHost, decodeHost, decodeLabel, skeleton, scripts, editDistance, TLDS } from "./domain.js";
import { BRANDS, SHORTENERS, FREE_HOSTS, FREE_MAIL } from "../data/brands.js";

const OFFICIAL = new Map(); // registrable domain -> brand
const SUFFIX_OFFICIAL = []; // brand domains that are public suffixes themselves (gov.uk): match by ending
for (const b of BRANDS) for (const d of b.domains) {
  if (splitHost(d).registrable) OFFICIAL.set(d, b); else SUFFIX_OFFICIAL.push([d, b]);
}
const officialBrand = (owner, host) => OFFICIAL.get(owner) || SUFFIX_OFFICIAL.find(([d]) => host === d || host.endsWith("." + d))?.[1];
const SHORT = new Set(SHORTENERS);
// Name parts of official domains that are distinctive enough to look for inside other domains.
const BRAND_TOKENS = [];
// Official names that are also ordinary words: never used to call another domain a lookalike.
const GENERIC = new Set(["live", "office", "cash", "meta", "outlook", "hotmail", "squareup", "a", "g", "fb", "wa", "bofa", "att", "vzw", "citi", "goo"]);
// Words scammers glue onto a brand name: paypalsecure, securepaypal, amazonrefund...
const GLUE = /^(secure|security|login|log|signin|verify|verification|support|account|accounts|help|helpdesk|update|service|services|pay|payment|center|centre|alert|alerts|billing|id|team|desk|auth|care|track|tracking|delivery|redelivery|parcel|post|online|web|app|mail|notice|refund|refunds|gift|prize|reward|rewards|bonus|claim|check|confirm|unlock|recovery|member|members|customer|official|my|access|safe|info|cs|kr|us|uk|order|orders|shop|store|deal|deals|sale|bill|bills|invoice|status|tracking|toll|tolls|wallet|bank|banking|card|cards|returns?)$/;
for (const b of BRANDS) for (const d of b.domains) {
  const name = splitHost(d).name;
  if (name && name.length >= 4 && !GENERIC.has(name) && !BRAND_TOKENS.some((t) => t.token === name)) BRAND_TOKENS.push({ token: name, brand: b, domain: d });
}

// Undo common "defanging" so hxxp://evil[.]com is still analysed.
export function refang(text) {
  return text.replace(/\bhxxp(s?):\/\//gi, "http$1://").replace(/\s?\[\s?\.\s?\]\s?|\(\.\)|\[dot\]/gi, ".");
}

const DECOY_TLD = /^(com|net|org|gov|edu|us|co|info|io|biz|mil)$/;
// Country endings used as decoration (laposte.fr.suivi-colis.top, gov.uk.tax-refund.top). Stricter than DECOY_TLD,
// because real sites do use short region words in front (shop.uk.example.com).
const DECOY_CC = /^(uk|fr|de|ca|au|jp|kr|es|it|nl|ie|nz|in|be|ch|at|se|no|dk|pl|pt|br|mx|sg|hk)$/;
const CC_SECOND = /^(gov|co|com|org|gouv|gob|go|ac|net)$/;
const PLAIN_SUB = /^(www\d?|web|mail|en|m|mobile|app|api|cdn|static|img|news|blog|shop|store|my|portal|secure|login)$/;
const PAY_WORD = /^(parking|toll|tolls|tollpay|citation|citations|fine|fines|ticket|tickets|tax|taxes|refund|customs|penalty)$/;
const AUTH_WORD = /^(irs|dmv|ezpass|gov|govt|government|city|cityof[a-z]+|state|stateof[a-z]+|county|countyof[a-z]+|police|court|hmrc|dvla|usps|nyc|uscis|medicare)$/;
const GOV_SUFFIX = /(^|\.)(gov|mil|gov\.[a-z]{2}|go\.kr|gc\.ca|gouv\.fr|gob\.[a-z]{2}|govt\.nz)$/;
const TRAIL = /[.,;:!?)\]}'"»”’>]+$/;
// scheme links, www. links, or bare domains like "usps-redelivery.top/abc"
const CANDIDATE = /\b(?:https?:\/\/?[^\s<>"']+|www\.[^\s<>"']+|(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+[\p{L}]{2,24}(?::\d{2,5})?(?:\/[^\s<>"']*)?)/giu;

export function findLinks(text) {
  const out = [];
  for (const m of text.matchAll(CANDIDATE)) {
    let raw = m[0].replace(TRAIL, "");
    const start = m.index, len = raw.length;
    if (start > 0 && text[start - 1] === "@") {
      // e-mail address: analyse its domain like a link (who really owns the address?)
      let ls = start - 1; while (ls > 0 && /[\p{L}\p{N}._%+-]/u.test(text[ls - 1])) ls--;
      if (ls === start - 1 || raw.includes("/")) continue;
      let url; try { url = new URL("http://" + raw); } catch { continue; }
      if (!TLDS.has(url.hostname.split(".").pop())) continue;
      out.push({ raw: text.slice(ls, start) + raw, start: ls, end: start + len, url, host: url.hostname, isIP: false, hasScheme: false, kind: "email" });
      continue;
    }
    if (/^[\p{L}\p{N}._%+-]+@/u.test(raw)) continue;
    raw = raw.replace(/^(https?):\/(?!\/)/i, "$1://");
    const hasScheme = /^https?:\/\//i.test(raw);
    let url;
    try { url = new URL(hasScheme ? raw : "http://" + raw); } catch { continue; }
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const isIP = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":");
    const tld = host.split(".").pop();
    if (!isIP && !TLDS.has(tld)) continue; // "file.txt", "e.g.", "3.5" are not links
    if (!hasScheme && !/^www\./i.test(raw) && !isIP) {
      // bare word.word: require something that makes it look like a web address, to avoid "end.Then"
      const looksLikeWeb = raw.includes("/") || /^(com|net|org|info|top|xyz|io|co|me|ly|app|site|online|live|shop|link|click|vip|icu|cc|us|uk|kr|de|ru|cn|gov|edu)$/.test(tld) || host.split(".").length > 2;
      if (!looksLikeWeb) continue;
    }
    out.push({ raw, start, end: start + len, url, host, isIP, hasScheme, kind: "url" });
  }
  return out;
}

// Look for a well-known brand name in text (word boundaries; short, ordinary words need a capital letter).
const WEAK = new Set(["apple", "chase", "meta", "steam", "nitro", "hermes", "att", "ssa", "citi", "ups", "irs", "outlook", "epost"]);
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const MENTION = BRANDS.flatMap((b) => b.words.map((w) => ({ b, w, re: new RegExp(`(^|[^\\p{L}\\p{N}])(${esc(w)})(?=$|[^\\p{L}\\p{N}])`, "giu") })));
export function brandsMentioned(text) {
  const found = [];
  for (const { b, w, re } of MENTION) {
    for (const m of text.matchAll(re)) {
      const hit = m[2];
      if (b.caseSensitive && hit !== hit.toUpperCase()) continue;
      if (WEAK.has(w) && !(hit[0] === hit[0].toUpperCase() && hit[0] !== hit[0].toLowerCase())) continue;
      found.push({ brand: b, start: m.index + m[1].length, end: m.index + m[1].length + hit.length, text: hit });
    }
  }
  return found.sort((x, y) => x.start - y.start);
}

const OFFICIAL_LIST = [...OFFICIAL].map(([dom, brand]) => ({ dom, brand, off: splitHost(dom) }))
  .filter((x) => x.off.name && x.off.name.length >= 3 && !GENERIC.has(x.off.name)).map((x) => ({ ...x, offSk: skeleton(x.off.name) }));
function lookalike(name, registrable) {
  // Compare the owner name (e.g. "paypa1" of paypa1.com) with every official domain name.
  const sk = skeleton(name);
  let best = null;
  for (const { dom, brand, off, offSk } of OFFICIAL_LIST) {
    if (registrable === dom) return null;
    let kind = null;
    if (name === off.name) kind = "ending";               // paypal.co instead of paypal.com
    else if (sk === offSk) kind = "lookalike"; // раураl, paypa1, rnicrosoft
    else if (off.name.length >= 6) {
      const d = editDistance(name, off.name, 2);
      if (d === 1 || (d === 2 && off.name.length >= 10)) kind = "typo";
    }
    if (kind && (!best || kind !== "ending")) best = { kind, brand, domain: dom };
    if (best && best.kind !== "ending") break;
  }
  return best;
}

function nested(url) {
  // A link that carries another full link inside it (redirect), e.g. ...?url=https://other.site
  for (const [, v] of url.searchParams) if (/^https?:\/\//i.test(v)) { try { return new URL(v); } catch {} }
  return null;
}

// Analyse one link. Returns { parts, owner, findings[] } where each finding has a level: "high" | "medium" | "low" | "good".
export function analyseLink(link, trusted = new Set()) {
  const { url, host, isIP } = link;
  const f = [];
  const shown = decodeHost(host);
  const split = isIP ? { host, registrable: host, sub: "", name: host, suffix: "", kind: "ip" } : splitHost(host);
  const suffixOfficial = SUFFIX_OFFICIAL.find(([d]) => host === d || host.endsWith("." + d));
  const owner = suffixOfficial?.[0] || split.registrable || host;
  const email = link.kind === "email";
  const freeMail = email && FREE_MAIL.includes(owner);
  const brand = freeMail ? null : officialBrand(owner, host);
  const fh = FREE_HOSTS.find((d) => host === d || host.endsWith("." + d));
  const res = { kind: link.kind || "url", raw: link.raw, host, shown, owner, ownerShown: decodeHost(owner), sub: split.sub, suffix: split.suffix, path: url.pathname + url.search, brand: brand?.name, officialFor: fh ? null : brand, findings: f, trusted: trusted.has(owner), url };

  if (freeMail) f.push({ level: "low", id: "freemail", title: "A free e-mail address", detail: `Anyone can create an address at ${owner}. Companies and agencies write from their own domain.` });
  if (!email && (url.username || url.password || /^[^/]*@/.test(link.raw.replace(/^https?:\/\//i, "")))) {
    f.push({ level: "high", id: "userinfo", title: "Hidden address after an @", detail: `Everything before the @ is ignored by the browser. This link really opens ${shown}.` });
  }
  if (isIP) f.push({ level: "medium", id: "ip", title: "A bare number instead of a name", detail: "Real companies use their name in links. A numeric address hides who runs the site." });
  if (fh) f.push({ level: brand ? "low" : "medium", id: "freehost", title: "A free page anyone can create", detail: brand ? `${fh} is run by ${brand.name}, but anyone can publish a page or form there. It does not tell you who made this one.` : `Anyone can make a page under ${fh} in minutes and choose the name in front. It does not tell you who is behind it.` });
  else if (brand) f.push({ level: "good", id: "official", title: `This is ${brand.name}'s real domain`, detail: `${owner} belongs to ${brand.name}. Still, if the message pressures you, open the app yourself instead.` });
  if (SHORT.has(owner) && !/\.app\.goo\.gl$/.test(host)) f.push({ level: "medium", id: "shortener", title: "A short link hides the destination", detail: `${owner} forwards you to another site you cannot see here. Second Look does not open it, because opening it can tell the sender you clicked.` });

  if (!isIP && !brand && !freeMail && !SHORT.has(owner)) {
    const ownerLabel = decodeLabel(split.name);
    const sc = scripts(ownerLabel);
    const look = lookalike(ownerLabel, owner) || (ownerLabel !== split.name ? lookalike(skeleton(ownerLabel), owner) : null);
    if (look) {
      const how = look.kind === "ending" ? `same name, different ending than ${look.domain}`
        : look.kind === "lookalike" ? `built from characters that look like ${look.domain}`
        : `one or two letters away from ${look.domain}`;
      if (look.kind === "ending") f.push({ level: "medium", id: "ending", brand: look.brand.name, title: `${look.brand.name}'s name with a different ending`, detail: `${decodeHost(owner)} is not on Second Look's list of ${look.brand.name} sites (${look.domain}). Big companies own some country endings, and scammers buy others. Check it in the official app.` });
      else f.push({ level: "high", id: "lookalike", brand: look.brand.name, title: `Looks like ${look.brand.name}, but isn't`, detail: `${decodeHost(owner)} is ${how}. ${look.brand.name}'s real address is ${look.domain}.` });
    } else if (sc.size > 1 || (ownerLabel !== split.name && !sc.has("Hangul") && !sc.has("Han"))) {
      f.push({ level: "medium", id: "mixedscript", title: "Unusual letters in the address", detail: `The name mixes alphabets (${[...sc].join(" + ")}). That is a common way to make a fake address look normal.` });
    }
    // brand name used inside someone else's domain
    // words in a name: split on . - _ and on digits that don't look like letters ("apple2history" -> apple, history)
    const tokens = (s) => s.split(/[.\-_]+/).flatMap((t) => t.split(/[24679]+/)).filter(Boolean);
    const digitLook = (t) => t.replace(/[01358]/g, (d) => ({ 0: "o", 1: "l", 3: "e", 5: "s", 8: "b" })[d]); // amaz0n -> amazon
    const ownerTokens = tokens(split.name);
    const subTokens = tokens(split.sub);
    const pathTokens = tokens(url.pathname.toLowerCase());
    const glued = (x, t) => (x.startsWith(t) && GLUE.test(x.slice(t.length))) || (x.endsWith(t) && GLUE.test(x.slice(0, -t.length)));
    const match = (x, t) => x === t || glued(x, t) || digitLook(x) === t || glued(digitLook(x), t);
    const hit = (toks) => BRAND_TOKENS.find((t) => toks.some((x) => match(x, t.token)));
    const ownerHit = !look && hit(ownerTokens);
    const others = ownerHit ? ownerTokens.filter((x) => !match(x, ownerHit.token)) : [];
    const inOwner = ownerHit && others.every((x) => GLUE.test(x) || x.length <= 2) ? ownerHit : null;
    if (ownerHit && !inOwner) f.push({ level: "low", id: "brandword", brand: ownerHit.brand.name, title: `Contains the word "${ownerHit.token}"`, detail: `${owner} is not ${ownerHit.brand.name}'s site. It may be unrelated, or a copy. ${ownerHit.brand.name}'s real address is ${ownerHit.domain}.` });
    const inSub = hit(subTokens);
    // the front words spell out a domain of their own: parking.cityofnewyork.us.pay-ticket.top, usps.com-track.top
    const subLabels = split.sub ? split.sub.split(".") : [];
    const spelled = (() => {
      for (let i = 1; i < subLabels.length; i++) if (DECOY_TLD.test(subLabels[i]) && subLabels[i - 1].length >= 3 && !DECOY_TLD.test(subLabels[i - 1]) && !PLAIN_SUB.test(subLabels[i - 1])) return subLabels[i - 1] + "." + subLabels[i];
      for (let i = 1; i < subLabels.length; i++) if (DECOY_CC.test(subLabels[i])) {
        const prev = subLabels[i - 1];
        if (CC_SECOND.test(prev)) return (i >= 2 && !PLAIN_SUB.test(subLabels[i - 2]) ? subLabels[i - 2] + "." : "") + prev + "." + subLabels[i];
        if (prev.length >= 5 && !PLAIN_SUB.test(prev)) return prev + "." + subLabels[i];
      }
      const m = split.name.match(new RegExp("^(" + DECOY_TLD.source.slice(1, -1) + ")-"));
      if (m && subLabels.length && subLabels[subLabels.length - 1].length >= 3 && !PLAIN_SUB.test(subLabels[subLabels.length - 1])) return subLabels[subLabels.length - 1] + "." + m[1];
      return null;
    })();
    // a name that sounds official (parking, toll, irs, cityof...) on a domain that is not a government domain
    const allTok = [...ownerTokens, ...subTokens];
    const payTok = allTok.find((x) => PAY_WORD.test(x)), authTok = allTok.find((x) => AUTH_WORD.test(x));
    if (payTok && authTok && !GOV_SUFFIX.test(owner) && !inOwner && !inSub && !look) f.push({ level: "medium", id: "officialword", title: `"${authTok}" and "${payTok}" make it sound official`, detail: `Fines, tolls and tax payments are a favourite scam story. Check that ${owner} really is the agency's site: in the US most government services end in .gov.` });
    if (spelled && !inSub && !inOwner) f.push({ level: "high", id: "fakedomain", title: `"${spelled}" is decoration here`, detail: `The front of this link spells ${spelled}, but that is not where it goes. The real owner is ${owner}.` });
    if (inOwner) f.push({ level: "high", id: "brandinname", brand: inOwner.brand.name, title: `Uses the name "${inOwner.token}" but isn't ${inOwner.brand.name}`, detail: `Anyone can register a name like ${owner}. ${inOwner.brand.name}'s real address is ${inOwner.domain}.` });
    else if (inSub) f.push({ level: "high", id: "brandinsub", brand: inSub.brand.name, title: `"${inSub.token}" is decoration here`, detail: `The words in front don't decide where you go. The owner of this link is ${owner}, not ${inSub.brand.name}.` });
    else if (!look && hit(pathTokens)) {
      const p = hit(pathTokens);
      f.push({ level: "medium", id: "brandinpath", brand: p.brand.name, title: `Mentions ${p.brand.name} after the domain`, detail: `The text after the first / is chosen by the site owner. This page is on ${owner}, not ${p.brand.name}.` });
    }
    if (split.sub && split.sub.split(".").length >= 3) f.push({ level: "low", id: "deepsub", title: "Many words before the real name", detail: "Long chains of words in front of the domain are often used to push the real owner out of view on a phone screen." });
  }
  const inner = nested(url);
  if (inner) {
    const innerOwner = splitHost(inner.hostname).registrable || inner.hostname;
    if (innerOwner !== owner) {
      const ok = f.findIndex((x) => x.id === "official"); if (ok >= 0) f.splice(ok, 1); // the real owner only forwards you here
      f.push({ level: "medium", id: "redirect", title: "Passes you on to another site", detail: `This link forwards to ${decodeHost(innerOwner)}. That is where you would actually end up.`, nested: inner.href });
    }
  }
  if (url.protocol === "http:" && link.hasScheme) f.push({ level: "low", id: "http", title: "Not encrypted (http)", detail: "Anything you type on this page could be read on the way. Real login pages use https." });
  if (url.port && !["80", "443"].includes(url.port)) f.push({ level: "low", id: "port", title: "Unusual port number", detail: `:${url.port} after the name is rare for normal websites.` });
  if (res.trusted) for (const x of f) if (x.level !== "good") x.dismissed = true;
  return res;
}
