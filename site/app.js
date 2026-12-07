import { analyse, MAX } from "./engine/analyze.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Fictional examples. None of these addresses belong to a real scam we know of; they are never opened.
const EXAMPLES = {
  parcel: "USPS: Your package is on hold because of an incomplete address. Pay the $1.99 redelivery fee within 24 hours: https://usps.com-trackparcel.top/us",
  bank: "PayPal: unusual sign-in detected. Your account will be limited. Confirm your details here: http://www.paypa1.com/signin",
  real: "Your Amazon order of \"USB-C cable, 2 m\" has shipped. Track it in Your Orders: https://www.amazon.com/gp/css/order-history",
  family: "Hi Mum, I dropped my phone and this is my new number. Can you send me £280 for the repair today? I'll pay you back on Friday x",
};

// Trusted sites live only in this browser (localStorage). Nothing is synced or sent.
const KEY = "secondlook.trusted";
const loadTrusted = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { return new Set(); } };
const saveTrusted = (s) => { try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch {} };
let trusted = loadTrusted();
let last = null;

const msg = $("#msg"), go = $("#go");
msg.addEventListener("input", () => { setGo(!msg.value.trim()); $("#hint").textContent = ""; });
msg.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && msg.value.trim()) run(); });
function setGo(off) { go.classList.toggle("off", off); go.setAttribute("aria-disabled", String(off)); }
go.addEventListener("click", () => {
  if (!msg.value.trim()) { $("#hint").textContent = "Paste or type a message first."; msg.focus(); return; }
  run();
});
$("#paste").addEventListener("click", async () => {
  try { const t = await navigator.clipboard.readText(); if (t) { msg.value = t; setGo(false); msg.focus(); } }
  catch { msg.focus(); toastSheet("Paste", "Your browser didn't allow reading the clipboard. Long-press (or Ctrl+V) in the box to paste instead."); }
});
document.querySelectorAll("[data-ex]").forEach((b) => b.addEventListener("click", () => { msg.value = EXAMPLES[b.dataset.ex]; setGo(false); run(); }));
// Shared from another app (Android "Share" -> Second Look, when installed). The service worker answers this
// from the device's cache; the text is moved into the box and removed from the address bar and history.
if (location.pathname.endsWith("/share")) {
  const q = new URLSearchParams(location.search);
  const shared = [q.get("title"), q.get("text"), q.get("url")].filter(Boolean).join("\n").trim();
  history.replaceState(null, "", "./");
  if (shared) { msg.value = shared; setGo(false); setTimeout(() => run(), 0); }
}
$("#again").addEventListener("click", reset);
$("#home").addEventListener("click", reset);
$("#open-how").addEventListener("click", showHow);
$("#scrim").addEventListener("click", closeSheet);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });

function reset() {
  $("#result").hidden = true; $("#check").hidden = false; msg.value = ""; setGo(true); last = null;
  history.replaceState(null, "", location.pathname); window.scrollTo(0, 0); msg.focus();
}

function run(keepScroll = false) {
  const text = msg.value;
  last = analyse(text, { trusted });
  render(last);
  $("#check").hidden = true; $("#result").hidden = false;
  if (!keepScroll) { window.scrollTo(0, 0); $("#verdict").focus({ preventScroll: true }); }
}

const LEVEL = { high: "Strong sign", medium: "Warning sign", low: "Worth knowing", good: "Good sign" };

function verdictCopy(r) {
  const n = r.links.flatMap((l) => l.findings.filter((f) => !f.dismissed && (f.level === "high" || f.level === "medium"))).length + r.cues.length;
  if (r.verdict === "stop") return {
    tag: "Likely a scam", h: r.links.length ? "Don't tap this link." : "Don't reply or pay.",
    p: n === 1 ? "1 sign below matches a common scam trick." : `${n} signs below match common scam tricks.`,
  };
  if (r.verdict === "careful") return {
    tag: "Be careful", h: "Take a careful look first.",
    p: "Some things here are often used in scams. Check them before you act.",
  };
  const minor = r.cues.length || r.links.some((l) => l.findings.some((f) => !f.dismissed && f.level === "low"));
  return {
    tag: "No known tricks", h: minor ? "No strong scam signs found." : "No known tricks found.",
    p: "That's not a guarantee. Scams can use new sites Second Look has never seen.",
  };
}

function render(r) {
  const v = verdictCopy(r);
  const box = $("#verdict");
  box.className = "verdict v-" + r.verdict;
  box.innerHTML = `<span class="tag"><i></i>${v.tag}</span><h1>${esc(v.h)}</h1><p>${esc(v.p)}</p>`
    + (r.otherLanguage ? `<p class="note">Second Look reads English wording only. The address check still works, but scam words in other languages are not checked.</p>` : "")
    + (r.truncated ? `<p class="note">Only the first ${MAX.toLocaleString("en")} characters were checked. Paste the part with the link to check it.</p>` : "");
  const anyItem = r.cues.length || r.links.some((l) => l.findings.length);
  $("#reasons-h").textContent = r.verdict !== "clear" ? "Why" : anyItem ? "What we noticed" : "What we checked";

  // Link x-ray: one card per link (max 3 shown)
  $("#links").innerHTML = "";
  r.links.slice(0, 3).forEach((l, i) => $("#links").appendChild(xray(l, i)));
  if (r.links.length > 3) $("#links").insertAdjacentHTML("beforeend", `<p class="hint">${r.links.length - 3} more link(s) were checked; the reasons below include them.</p>`);

  // Reasons: link findings first, then message cues
  const items = [];
  for (const l of r.links) for (const f of l.findings) items.push({ ...f, where: l.ownerShown });
  for (const c of r.cues) items.push({ level: c.weight >= 2 ? "medium" : "low", title: c.title, detail: c.detail, quote: c.hits[0].text, cue: true });
  if (r.verdict !== "clear") for (const it of items) if (it.cue && ["code", "money"].includes(r.cues.find((c) => c.title === it.title)?.id)) it.level = "high";
  const order = { high: 0, medium: 1, low: 2, good: 3 };
  items.sort((a, b) => (a.dismissed ? 1 : 0) - (b.dismissed ? 1 : 0) || order[a.level] - order[b.level]);
  $("#reasons").innerHTML = items.map((it, i) => `<li class="l-${it.level}${it.dismissed ? " off" : ""}">
    <button aria-expanded="false" aria-controls="m${i}"><span class="dot" aria-hidden="true"></span><span class="t">${esc(it.title)}</span><span class="lvl">${it.dismissed ? "You trust this site" : LEVEL[it.level]}</span></button>
    <div class="more" id="m${i}" hidden>${esc(it.detail)}${it.quote ? `<br><mark>"${esc(it.quote.trim())}"</mark>` : ""}</div></li>`).join("")
    || `<li class="l-low"><button disabled><span class="dot"></span><span class="t">${r.links.length ? "No tricks found in the link or the words." : "No link, and none of the pressure tricks Second Look looks for."}</span></button></li>`;
  $("#reasons").querySelectorAll("li > button").forEach((b) => b.addEventListener("click", () => {
    const m = b.nextElementSibling; if (!m) return; m.hidden = !m.hidden; b.setAttribute("aria-expanded", String(!m.hidden)); if (!m.hidden) m.classList.add("pop");
  }));
  // open the strongest reason by default
  const first = $("#reasons li:not(.off) > button"); if (first && r.verdict !== "clear") first.click();

  $("#steps-h").textContent = r.verdict === "clear" ? "Before you tap" : "What to do instead";
  $("#steps").innerHTML = r.steps.map((s) => `<li>${esc(s)}</li>`).join("");
  $("#quoted").innerHTML = highlight(r);
}

// Split the visible link into parts a person can tap: scheme, hidden user part, front words, owner, rest.
function linkParts(l) {
  const raw = l.raw; const out = [];
  const m = raw.match(/^([a-z]+:\/\/)?([^/?#]*)(.*)$/i);
  const scheme = m[1] || "", auth = m[2], rest = m[3];
  if (scheme) out.push({ t: scheme, k: "scheme" });
  let hostport = auth;
  const at = auth.lastIndexOf("@");
  if (at >= 0) { out.push({ t: auth.slice(0, at + 1), k: "user" }); hostport = auth.slice(at + 1); }
  const pm = hostport.match(/^(.*?)(:\d+)?$/); const host = pm[1], port = pm[2] || "";
  const nOwner = l.owner.split(".").length;
  const labels = host.split(".");
  const k = Math.max(0, labels.length - nOwner);
  if (k > 0) out.push({ t: labels.slice(0, k).join(".") + ".", k: "sub" });
  out.push({ t: labels.slice(k).join("."), k: "own" });
  if (port) out.push({ t: port, k: "port" });
  if (rest) out.push({ t: rest, k: "path" });
  return out;
}

function partExplain(k, l) {
  const own = l.ownerShown;
  return {
    scheme: ["How the page connects", l.raw.toLowerCase().startsWith("https") ? "https means the connection is encrypted. It does not mean the site is honest: scam sites use https too." : "http means nothing you type is encrypted. Real sign-in pages use https."],
    user: l.kind === "email" ? ["The name before the @", "Anyone can pick this part. \"support\" or \"security\" here proves nothing."] : ["Ignored by your browser", "Anything before an @ is not where you go. It is there to make the link look like someone else's."],
    sub: ["Decoration", `These words are chosen freely by whoever owns ${own}. They can say anything, including a company's name.`],
    own: ["The owner: this decides where you go", `Read from the right: the ending (.${l.suffix || own.split(".").pop()}) and the name just before it. ${l.officialFor ? `${own} belongs to ${l.officialFor.name}.` : l.isIPOwner ? "" : `Only whoever registered ${own} controls this page.`}`],
    port: ["Port number", "A number after a colon is rare on normal websites."],
    path: ["A page on the owner's site", `Everything after the first / is picked by the owner of ${own}. Brand names here prove nothing.`],
  }[k];
}

function xray(l, i) {
  const el = document.createElement("div");
  el.className = "xray";
  const lvl = l.level;
  const cls = lvl === "high" ? "bad" : l.officialFor && (lvl === "none" || lvl === "low") ? "good" : "";
  const punyNote = l.ownerShown !== l.owner ? ` <span class="hint">(really written ${esc(l.owner)})</span>` : "";
  const parts = linkParts(l);
  const label = l.via ? `Then ${esc(l.via)} passes you on to` : l.kind === "email" ? "This e-mail address really belongs to" : "This link really goes to";
  const unknownNote = last && last.verdict === "clear" && !l.officialFor && !l.trusted
    ? `<p class="hint strong">Only continue if you know ${esc(l.ownerShown)} and expected this message.</p>` : "";
  el.innerHTML = `<div class="lbl">${label}</div>
    <div class="owner ${cls}">${esc(l.ownerShown)}${punyNote}</div>
    <div class="url" role="group" aria-label="The link, split into parts">${parts.map((p, j) => `<button class="part${p.k === "own" ? " own" : ""}" data-k="${p.k}" data-j="${j}">${esc(p.t)}</button>`).join("")}</div>
    ${unknownNote}<p class="hint">Tap any part of the ${l.kind === "email" ? "address" : "link"} to see what it means.</p>
    <div class="explain" hidden></div>
    <div class="linkacts"></div>`;
  const ex = el.querySelector(".explain");
  el.querySelectorAll(".part").forEach((b) => b.addEventListener("click", () => {
    el.querySelectorAll(".part").forEach((x) => x.classList.toggle("on", x === b && !x.classList.contains("on")));
    const on = b.classList.contains("on");
    const [h, d] = partExplain(b.dataset.k, l);
    ex.hidden = !on; ex.innerHTML = `<b>${esc(h)}</b>${esc(d)}`; ex.classList.remove("pop"); void ex.offsetWidth; ex.classList.add("pop");
  }));
  const acts = el.querySelector(".linkacts");
  if (!l.officialFor) {
    const b = document.createElement("button"); b.className = "soft";
    b.textContent = l.trusted ? `Stop trusting ${l.ownerShown}` : "I know this site";
    b.addEventListener("click", () => (l.trusted ? untrust(l.owner) : askTrust(l)));
    acts.appendChild(b);
  }
  return el;
}

function highlight(r) {
  const spans = [];
  for (const l of r.links) spans.push({ s: l.start, e: l.end, tag: "u", cls: l.level === "high" || l.level === "medium" ? "bad" : "" });
  for (const c of r.cues) for (const h of c.hits) spans.push({ s: h.start, e: h.end, tag: "mark" });
  spans.sort((a, b) => a.s - b.s);
  let out = "", pos = 0;
  for (const sp of spans) {
    if (sp.s < pos) continue;
    out += esc(r.text.slice(pos, sp.s)) + `<${sp.tag}${sp.cls ? ` class="${sp.cls}"` : ""}>${esc(r.text.slice(sp.s, sp.e))}</${sp.tag}>`; pos = sp.e;
  }
  return out + esc(r.text.slice(pos));
}

// ---- sheets ----
let lastFocus = null;
function openSheet(html) {
  lastFocus = document.activeElement;
  $("#sheet-body").innerHTML = html; $("#sheet").hidden = false; $("#scrim").hidden = false; $("#sheet").scrollTop = 0;
  const h = $("#sheet-h"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } else $("#sheet").focus();
}
function closeSheet() { $("#sheet").hidden = true; $("#scrim").hidden = true; if (lastFocus) lastFocus.focus(); }
function toastSheet(h, p) { openSheet(`<h2 id="sheet-h">${esc(h)}</h2><p>${esc(p)}</p><div class="btns"><button class="primary" id="ok">OK</button></div>`); $("#ok").onclick = closeSheet; }

function askTrust(l) {
  const look = l.findings.find((f) => ["lookalike", "brandinname", "brandinsub", "mismatch", "ending"].includes(f.id));
  openSheet(`<h2 id="sheet-h">Trust ${esc(l.ownerShown)}?</h2>
    <p>Second Look will stop warning about this site's address on this device. Warnings about the message's wording still apply. You can undo this any time.</p>
    ${look ? `<p class="warn">Careful: ${esc(look.detail)}</p>` : ""}
    <div class="btns"><button class="second" id="no">Cancel</button><button class="primary" id="yes">Trust it</button></div>`);
  $("#no").onclick = closeSheet;
  $("#yes").onclick = () => { trusted.add(l.owner); saveTrusted(trusted); closeSheet(); run(true); };
}
function untrust(owner) { trusted.delete(owner); saveTrusted(trusted); run(true); }

function showHow() {
  const t = [...trusted];
  openSheet(`<h2 id="sheet-h">How Second Look works</h2>
    <p>It reads the message on your device and checks it against known scam tricks. It never opens the link, so the sender can't tell you looked.</p>
    <div class="row"><span>Link owner</span><span>Finds the part of the address that decides where you go</span></div>
    <div class="row"><span>Lookalikes</span><span>paypa1.com, раураl.com, brand-secure-login.com</span></div>
    <div class="row"><span>Pressure tricks</span><span>Deadlines, threats, codes, gift cards, prizes</span></div>
    <div class="row"><span>Your data</span><span>Never leaves this page. The site is served with <code>connect-src 'none'</code>, so the page cannot send anything to any server.</span></div>
    <div class="row"><span>Offline</span><span>Works without a connection after the first visit</span></div>
    <h2 class="gap">What it can't do</h2>
    <p>It can't know every scam site. A brand-new domain with a plain name and no pressure words will pass. If a message is unexpected, open the company's app yourself, whatever the result here.</p>
    <p>It is not a replacement for your bank, your carrier's spam filter, or emergency services.</p>
    <h2 class="gap">Sites you trust on this device</h2>
    ${t.length ? t.map((d) => `<div class="row"><span>${esc(d)}</span><span><button class="soft" data-un="${esc(d)}">Remove</button></span></div>`).join("") : "<p>None yet.</p>"}
    <div class="btns"><button class="primary" id="ok">Done</button></div>`);
  $("#ok").onclick = closeSheet;
  $("#sheet").querySelectorAll("[data-un]").forEach((b) => b.addEventListener("click", () => { trusted.delete(b.dataset.un); saveTrusted(trusted); showHow(); if (last) run(true); }));
}

if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});
msg.focus();
