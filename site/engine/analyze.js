// Turn a pasted message into one verdict, the reasons behind it, and a safer next step.
// Everything here is deterministic and runs on the device. The same code runs in the browser and in the tests.
import { refang, findLinks, analyseLink, brandsMentioned } from "./links.js";
import { BRANDS } from "../data/brands.js";

// Pressure and request patterns. Each has a plain-language reason shown to the user.
export const CUES = [
  { id: "code", weight: 3, title: "Asks for a code", detail: "No real company asks you to send them a code they texted you. Whoever has the code can get into your account.",
    re: /\b(send|share|tell|give|forward|reply with|read|text|need|want|require|confirm)\b[^.!?\n]{0,40}\b(code|otp|pin|passcode)\b|\b(code|otp|pin|passcode)\b[^\n]{0,60}?\b(send (it|that|them)|share (it|that)|reply with (it|that)|read (it|that)|tell me (it|that|the number)|back to (me|us))\b/gi,
    // only when it is about a security code, and not the usual "never share this code" warning
    keep: (m, text) => !/\b(don'?t|do not|never|not|no one|nobody)\b/i.test(text.slice(Math.max(0, m.index - 25), m.index + m[0].length))
      && /\b(verification|security|login|sign-?in|one[- ]time|\d[- ]digit|otp|passcode|sms|2fa|authenticat\w*|by mistake|we (just )?sent|was sent|texted you|sent to your (phone|number))\b|\b(code|pin|otp) is:? ?[A-Z]?-?\d{4,8}\b/i.test(text) },
  { id: "login", weight: 2, title: "Wants you to log in or confirm details", detail: "Messages that send you to a page to sign in or 'confirm' details are how passwords and card numbers get stolen.",
    re: /\b(verify|confirm|update|validate|re-?validate|re-?activate|unlock|restore)\b[^.!?\n]{0,30}\b(account|mailbox|e-?mail|identity|details|information|info|password|payment|billing|card|address|kyc|login|id)\b|\b(log ?in|sign ?in)\b[^.!?\n]{0,20}\b(now|here|below|to (avoid|restore|keep|continue))\b|\bkyc\b/gi },
  { id: "threat", weight: 2, title: "Says something bad will happen", detail: "Threats like a locked account, a fine or a cancelled order are meant to make you act before you think.",
    re: /\b(account|card|access|service|membership|subscription|profile|wallet|apple id|number|sim|login|password|mailbox|e-?mail)\b[^.!?\n]{0,30}\b(suspend|lock|block|disabl|de-?activat|terminat|clos|restrict|frozen|freez|limit(ed|ation)|cancel)\w*|\b(suspend|lock|block|disabl|de-?activat|terminat|restrict|freez|limit)\w*\b[^.!?\n]{0,20}\b(your|the) (account|card|access|service|membership|number)\b|\b(penalt(y|ies)|late fee|fined|pay (a|the) fine|fine of|legal action|arrest(ed)?|warrant|missed jury duty|(mailbox|inbox|storage|quota) (is )?(full|almost full|exceeded|over quota)|lawsuit|unusual (activity|sign-?in|login)|suspicious (activity|sign-?in|login)|unauthori[sz]ed|failed (delivery|payment)|unable to deliver|could not be delivered|on hold|overdue|unpaid|outstanding (balance|toll|fee|payment))\b/gi,
    keep: (m) => !/\bold (one|account)\b/i.test(m[0]) },
  { id: "urgent", weight: 1, title: "Rushes you", detail: "A tight deadline is a pressure trick. Real problems can wait the few minutes it takes to check through the official app.",
    re: /\b(urgent(ly)?|immediately|right away|asap|act now|final (notice|warning|reminder)|last (chance|warning|notice)|expires? (today|soon|in)|within \d+ ?(h|hrs?|hours?|minutes?|mins?|days?)|in the next \d+|today only|valid \d+ (hours?|hrs?)|before midnight)\b/gi },
  { id: "money", weight: 2, title: "Asks for an unusual payment", detail: "Gift cards, crypto and wire transfers are almost impossible to get back. Real companies and agencies don't ask for them.",
    re: /\b(gift ?cards?|itunes cards?|google play cards?|steam cards?|bitcoin|btc|usdt|crypto(currency)?|wire (transfer|the money)|western union|moneygram|redelivery fee|small fee|customs fee|pay (a|the) (fee|fine|toll|balance))\b|\b(pay|send|transfer)\b[^.!?\n]{0,30}\b(via|with|by|through|using|on) (zelle|venmo|cash ?app|paypal friends|apple pay|apple cash)\b|\b(move|transfer|send)\b[^.!?\n]{0,20}\b(your|the|all)\b[^.!?\n]{0,12}\b(funds|money|savings|crypto|coins|balance)\b[^.!?\n]{0,25}\b(new|secure|safe|safer|protected|this)\b[^.!?\n]{0,12}\b(wallet|account)\b|\bhelp (me )?(pay|with) (a|the|my|this) (bill|invoice|fee)|\bneed (some )?(money|cash) (urgently|today|now|asap)|\b(send|transfer|lend|wire)( me| us)? (£|\$|€)\s?\d+|\b(wire|transfer|send|pay)\b[^.!?\n]{0,40}\b(new|different|updated) (bank )?(account|bank details|account details)\b|\b(new|changed|updated) (bank )?(account|bank details|account details)\b[^.!?\n]{0,40}\b(pay|payment|rent|invoice|deposit|transfer)\b/gi,
    // "you've been selected to receive a $500 gift card" is a prize, not a request to pay
    keep: (m, text) => !(/gift ?cards?|itunes|google play|steam cards?/i.test(m[0]) && /\b(receive|won|win|winner|claim|selected|reward|free|awarded)\b/i.test(text.slice(Math.max(0, m.index - 60), m.index))) },
  { id: "prize", weight: 2, title: "Offers money or a prize you didn't expect", detail: "Surprise prizes, refunds and rewards are bait. If you didn't enter anything, there is nothing to claim.",
    re: /\b(you|u|ur|your number|your mobile|you've|you have|you are|u r|u have)\b[^.!?\n]{0,25}\b(won|awarded|been selected|selected to receive|entitled to|due (a|for)|eligible for)\b|\b(winner|claim (your|now|a|it|code|this)|to claim|prizes?|reward|cash (prize|award)|award|guaranteed|await(s|ing)? (collection|you)|unclaimed|grant|compensation|bequest|beneficiary|tax refund|refund (is|of|available|pending)|free (gift|iphone|ipad|voucher|entry|camera|holiday|phone|mobile))\b/gi,
    // "your refund of $20 has been processed" is a receipt, not bait
    keep: (m, text) => !(/refund/i.test(m[0]) && /\b(has been|was|were) (processed|issued|credited|sent|refunded)\b/i.test(text.slice(m.index, m.index + 80))) },
  { id: "shortcode", weight: 1, title: "Asks you to text a short number", detail: "Texting a word to a short number can sign you up for paid messages. Real services don't need it.",
    re: /\b(text|txt|reply|send)\b[^.!?\n]{0,20}\bto\b\s*(no:?\s*)?\d{5,6}\b/gi },
  { id: "techsupport", weight: 2, title: "Says your device has a problem", detail: "Real companies don't text or call you about a virus on your computer. Tech-support scams want remote access or payment.",
    re: /\b(virus(es)?|malware|infected|hacked|compromised|spyware)\b[^.!?\n]{0,40}\b(computer|pc|device|phone|laptop|account)\b|\b(computer|pc|device|phone|laptop)\b[^.!?\n]{0,25}\b(virus|infected|hacked|compromised)\b|\b(remote access|anydesk|teamviewer|ultraviewer)\b/gi },
  { id: "job", weight: 2, title: "Offers easy money for little work", detail: "Unexpected job offers with high pay for simple tasks usually end with you paying a fee or moving money for someone.",
    re: /\b(work from home|part[- ]time (job|work|position)|earn (up to )?(\$|£|€)?\s?\d+[\d,]* ?(\/|per|a) ?(day|hour|week)|daily (pay|income|commission)|(job|work) (offer|opportunity)[^.!?\n]{0,30}\b(whatsapp|telegram)|(contact|message|add) (me|us) on (whatsapp|telegram))\b/gi },
  { id: "newnumber", weight: 2, title: "Someone says they have a new number", detail: "\"Hi Mum, I lost my phone\" is a known scam. Call the person on the number you already have before doing anything.",
    re: /\b((new|temp|temporary|other|different|friend'?s) (phone )?number|(lost|broke|dropped|smashed|cracked) my phone|my phone (is |got |was )?(broken|dead|lost|stolen|smashed)|phone (broke|died))\b/gi },
  // Real banks send these too, so on its own this is only a note; it counts together with other signs.
  { id: "bankalert", weight: 0, title: "Looks like a bank alert", detail: "Real banks do send \"did you make this purchase?\" alerts, and scammers copy them. To be sure, answer in your bank's app or call the number on your card, not a number or link in the message.",
    re: /\b(fraud|security|card) alert\b|\bdid you (attempt|authori[sz]e|make|request|send)\b[^!?\n]{0,50}\b(payment|transfer|purchase|charge|zelle|venmo)\b/gi },
  { id: "fraudteam", weight: 2, title: "Says it's the bank's fraud team", detail: "Banks don't text you to move money to \"protect\" it or to read them a code. Hang up and call the number on the back of your card.",
    re: /\b(fraud|security|card services) (team|department|dept|centre|center)\b|\b(we|our (team|agent|specialist)|an agent) will (call|contact) you\b|\b(safe|secure|protected) account\b/gi },
  { id: "bill", weight: 1, title: "Says you were charged for something", detail: "A surprise bill or renewal with a phone number to \"cancel\" is a refund scam. Check the charge in your own account or app, not by calling.",
    re: /\b(renew(s|ed|al)?|auto-?renew\w*|charged|debited|billed|invoice|order|purchase|subscription)\b[^.!?\n]{0,50}(\$|£|€)\s?\d{2,}|(\$|£|€)\s?\d{2,}[^.!?\n]{0,40}\b(renew(s|ed|al)?|charged|debited|billed|has been (processed|deducted))\b/gi,
    keep: (m, text) => /\+?\(?\d[\d\s()-]{8,}\d/.test(text) }, // only with a phone number to call
  { id: "callback", weight: 1, title: "Asks you to call a number in the message", detail: "The number in a scam message goes to the scammer. Use the number printed on your card or the official website.",
    re: /\b(call|ring|phone|contact|text|message|whatsapp|telegram|signal|dm)\b[^.!?\n]{0,25}\+?\(?\d[\d\s()-]{7,}\d|\+?\(?\d[\d\s()-]{8,}\d[^.!?\n]{0,15}\b(to claim|to cancel|to stop|immediately|now)\b/gi },
];

export const MAX = 20000; // characters checked; longer input is cut and the user is told
export function analyse(input, opts = {}) {
  const trusted = opts.trusted || new Set();
  const full = refang(String(input || ""));
  const text = full.slice(0, MAX);
  const links = [];
  for (const l of findLinks(text)) {
    const a = { ...analyseLink(l, trusted), start: l.start, end: l.end };
    links.push(a);
    // A link that forwards to another site: analyse the destination too, as if it were in the message.
    const fwd = a.findings.find((f) => f.id === "redirect");
    const inner = fwd && findLinks(fwd.nested)[0];
    if (inner) links.push({ ...analyseLink(inner, trusted), start: l.start, end: l.end, via: a.ownerShown });
  }
  // Same-length clean-up for matching only: W0N -> WON, F1VE -> FIVE, so highlights still line up with the text.
  const plain = text.replace(/(?<=\p{L})[01](?=\p{L})|(?<=\p{L}{2})[01]\b|\b[01](?=\p{L}{2})/gu, (d) => (d === "0" ? "o" : "i"));
  const blanked = links.reduce((t, l) => t.slice(0, l.start) + " ".repeat(l.end - l.start) + t.slice(l.end), plain);
  const cues = [];
  for (const c of CUES) {
    const hits = [...blanked.matchAll(c.re)].filter((m) => !c.keep || c.keep(m, blanked)).map((m) => ({ start: m.index, end: m.index + m[0].length, text: m[0] }));
    if (hits.length) cues.push({ id: c.id, weight: c.weight, title: c.title, detail: c.detail, hits });
  }
  const mentions = brandsMentioned(blanked);
  // A message that names a brand but links somewhere that brand doesn't own.
  const mismatch = [];
  for (const l of links) {
    if (l.officialFor || l.trusted) continue;
    const named = mentions.find((m) => !m.brand.domains.some((d) => l.host === d || l.host.endsWith("." + d)));
    if (named && !l.findings.some((x) => ["lookalike", "brandinname", "brandinsub", "ending"].includes(x.id) && x.brand === named.brand.name)) {
      mismatch.push({ link: l, brand: named.brand });
      l.findings.unshift({ level: "high", id: "mismatch", brand: named.brand.name, title: l.kind === "email" ? `Says ${named.brand.name}, but the address isn't theirs` : `Says ${named.brand.name}, links somewhere else`,
        detail: `The message talks about ${named.brand.name}, but this ${l.kind === "email" ? "e-mail address belongs to" : "link goes to"} ${l.ownerShown}. ${named.brand.name}'s own sites are ${named.brand.domains.slice(0, 2).join(" and ")}.` });
    }
  }

  const active = (l) => l.findings.filter((f) => !f.dismissed);
  const levelOf = (l) => (active(l).some((f) => f.level === "high") ? "high" : active(l).some((f) => f.level === "medium") ? "medium" : active(l).some((f) => f.level === "low") ? "low" : "none");
  for (const l of links) l.level = levelOf(l);
  const has = (id) => cues.some((c) => c.id === id);
  const unknownLink = links.some((l) => !l.officialFor && !l.trusted);
  const cueScore = cues.reduce((s, c) => s + c.weight, 0);
  const asks = has("code") || has("login") || has("money");
  // "We will never ask for your PIN. Questions? Call 1-800-..." is a normal footer, not a call-back trick.
  const reassures = /\b(will never|would never|never ask|don'?t share|do not share)\b/i.test(blanked);
  // "Your Apple ID was used on a new device. If this wasn't you, call 1-800-..." : a company alert that wants a call to a number in the text
  const signInAlert = /\b(new (device|sign-?in|log-?in)|signed in|logged in|was used to (sign|log) ?in|if (this|it) wasn'?t you|not you\?)/i.test(blanked);
  const newNumberClaim = cues.some((c) => c.id === "newnumber" && c.hits.some((h) => /number/i.test(h.text)));

  let verdict, why;
  if (links.some((l) => l.level === "high")) { verdict = "stop"; why = "link"; }
  else if (has("code") || has("money")) { verdict = "stop"; why = "ask"; }
  else if (unknownLink && asks && (has("threat") || has("urgent") || has("prize"))) { verdict = "stop"; why = "pattern"; }
  else if (has("techsupport") && (has("callback") || unknownLink || has("money"))) { verdict = "stop"; why = "pattern"; }
  else if (has("job") && (links.length || has("callback") || has("money"))) { verdict = "stop"; why = "pattern"; }
  else if (has("prize") && (has("callback") || has("shortcode") || links.some((l) => l.level === "high" || l.level === "medium") || (unknownLink && (asks || has("urgent") || links.some((l) => !l.officialFor && !l.trusted && !/\.(edu|gov|mil|k12\.[a-z]{2}\.us|ac\.[a-z]{2}|edu\.[a-z]{2}|gov\.[a-z]{2})$/.test(l.owner)))))) { verdict = "stop"; why = "pattern"; }
  else if (has("callback") && has("threat") && (has("urgent") || has("login"))) { verdict = "stop"; why = "pattern"; }
  else if (links.some((l) => l.level === "medium") && has("threat") && has("urgent")) { verdict = "stop"; why = "pattern"; }
  else if (has("fraudteam") && (has("callback") || has("money") || has("threat") || has("login") || has("bankalert") || cues.find((c) => c.id === "fraudteam").hits.length >= 2)) { verdict = "stop"; why = "pattern"; }
  else if (has("bankalert") && (has("money") || has("code") || (has("login") && unknownLink))) { verdict = "stop"; why = "pattern"; }
  else if (has("callback") && mentions.length && !reassures && signInAlert) { verdict = "stop"; why = "pattern"; }
  else if (has("bill") && has("callback") && mentions.length && !has("bankalert")) { verdict = "stop"; why = "pattern"; }
  else if (has("newnumber") && (has("money") || unknownLink)) { verdict = "stop"; why = "pattern"; }
  else if (has("callback") && has("threat") && mentions.length) { verdict = "stop"; why = "pattern"; }
  else if (links.some((l) => l.level === "medium") || (unknownLink && cueScore >= 2) || (cueScore >= 2 && !(cues.length === 1 && has("newnumber"))) || newNumberClaim || (has("callback") && mentions.length && !reassures)) { verdict = "careful"; why = links.some((l) => l.level === "medium") ? "link" : "pattern"; }
  else { verdict = "clear"; why = links.length ? "links-ok" : "no-links"; }

  const findingBrand = links.flatMap((l) => active(l)).find((f) => f.brand)?.brand;
  const brand = mismatch[0]?.brand || BRANDS.find((b) => b.name === findingBrand) || mentions[0]?.brand || links.find((l) => l.officialFor)?.officialFor || null;
  // Few common English words in a longer text: the wording checks will not apply, so the result says so.
  const words = blanked.match(/\p{L}+/gu) || [];
  const english = blanked.match(/\b(the|you|your|to|is|and|a|of|for|on|this|we|in|it|be|are|has|have|was|will|please|can|not|our)\b/gi) || [];
  const otherLanguage = words.length >= 6 && english.length / words.length < 0.08;
  return { text, truncated: full.length > MAX, otherLanguage, links, cues, mentions, verdict, why, brand, steps: nextSteps(verdict, cues, brand, links) };
}

// The safer thing to do, in order. Short sentences, one action each.
const PAY_APPS = new Set(["Zelle", "Venmo", "Cash App", "PayPal"]);
export function nextSteps(verdict, cues, brand, links) {
  const has = (id) => cues.some((c) => c.id === id);
  const steps = [];
  if (verdict === "clear") {
    steps.push(links.length ? "If you weren't expecting this, don't tap. Open the company's app or type its address yourself." : "If you weren't expecting this, check with the sender in a way you already trust before you act.");
    if (has("bankalert")) steps.push("If you're unsure about this alert, answer it in your bank's app or call the number on the back of your card.");
    if (has("callback")) steps.push("If you need to call, use the number on your card or the official website, not the one in the message.");
    steps.push("Nothing here matches the tricks Second Look knows. That is not a guarantee.");
    return steps;
  }
  if (links.some((l) => l.kind !== "email")) steps.push("Don't tap the link and don't reply.");
  else steps.push(links.length ? "Don't reply or write to the address in the message." : "Don't reply, and don't call any number in the message.");
  if (has("code")) steps.push("Never share a code that was sent to you, with anyone.");
  if (has("newnumber")) steps.push("Call the person on the number you already have for them.");
  if (has("bill") && has("callback")) steps.push("To check a charge, open your account in the company's app or website yourself. Don't call the number in the message.");
  if (has("fraudteam")) steps.push("Hang up or ignore it, then call the number on the back of your card yourself.");
  const payWith = brand && PAY_APPS.has(brand.name) && cues.some((c) => c.id === "money");
  if (payWith) steps.push(`Real agencies and companies never ask you to pay a fine, fee or "safe account" by ${brand.name}, gift cards or crypto. That request alone means it's a scam.`);
  else if (brand?.domains) steps.push(`To check, open the ${brand.name} app, or type ${brand.domains[0]} into your browser yourself.`);
  else if (!has("newnumber")) steps.push("To check, contact the company through its app or a number you already trust.");
  if (has("callback") && !has("newnumber")) steps.push("Don't call the number in the message. Real companies don't ask you to call a number in a text: use the one on your card, in the app or on the official website.");
  if (has("money") && !payWith) steps.push("Don't pay with gift cards, crypto or a wire transfer.");
  if (has("techsupport")) steps.push("Never let a caller install remote-access apps on your device.");
  steps.push(verdict === "stop" ? "Report it: forward scam texts to 7726 (US, UK, and most Canadian carriers) or use your phone's \"Report junk\", then delete."
    : "If it turns out to be a scam, forward it to 7726 (US, UK, and most Canadian carriers) or use your phone's \"Report junk\".");
  return steps;
}
