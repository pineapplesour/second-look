// node --test test/   (Node 20+). Normal cases, confusing cases, and known failure cases.
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse } from "../site/engine/analyze.js";
import { splitHost, decodeHost, skeleton } from "../site/engine/domain.js";
import { findLinks } from "../site/engine/links.js";

const v = (t, o) => analyse(t, o).verdict;
const ids = (t) => analyse(t).links.flatMap((l) => l.findings.map((f) => f.id));

test("owner of a link follows the Public Suffix List", () => {
  assert.equal(splitHost("usps.com-trackparcel.top").registrable, "com-trackparcel.top");
  assert.equal(splitHost("www.bbc.co.uk").registrable, "bbc.co.uk");
  assert.equal(splitHost("a.b.example.com.au").registrable, "example.com.au");
  assert.equal(splitHost("liuy-9a930.web.app").registrable, "liuy-9a930.web.app"); // private suffix: each site is its own owner
});

test("punycode and lookalike skeletons", () => {
  assert.equal(decodeHost("xn--pypal-4ve.com"), "pаypal.com"); // Cyrillic а
  assert.equal(skeleton("paypa1"), skeleton("paypal"));
  assert.equal(skeleton("rnicrosoft"), skeleton("microsoft"));
});

test("normal: real brand links and chat are not flagged", () => {
  assert.equal(v("Your Amazon order has shipped: https://www.amazon.com/gp/css/order-history"), "clear");
  assert.equal(v("HMRC: see https://www.gov.uk/check-tax-refund"), "clear");
  assert.equal(v("hey are we still on for lunch tomorrow? lmk"), "clear");
  assert.equal(v("Your verification code is 482913. Don't share it with anyone."), "clear");
  assert.equal(v("Meet at the cafe at 3.30. Bring the U.S. papers, e.g. the forms."), "clear");
  assert.equal(v("I bought an apple and some steam cleaner"), "clear"); // ordinary words are not brands
});

test("scam links: brand as decoration, lookalikes, brand-glued names", () => {
  assert.ok(ids("https://usps.com-trackparcel.top/us").includes("brandinsub"));
  assert.ok(ids("http://www.paypa1.com/signin").includes("lookalike"));
  assert.ok(ids("https://xn--pypal-4ve.com/").includes("lookalike"));
  assert.ok(ids("netflix-billing-update.com").includes("brandinname"));
  assert.ok(ids("https://www.amazon.com@203.0.113.9/login").includes("userinfo"));
  assert.equal(v("Netflix: payment failed. Update billing at netflix-billing-update.com"), "stop");
});

test("message says one brand, link goes elsewhere", () => {
  const r = analyse("Your DHL parcel is on hold. Pay the redelivery fee: dhl-redelivery.info/pay");
  assert.equal(r.verdict, "stop");
  assert.ok(r.links[0].findings.some((f) => f.id === "mismatch"));
  assert.equal(r.brand.name, "DHL");
});

test("confusing: shorteners, redirects and free hosts are warnings, not verdicts of fraud", () => {
  assert.equal(v("see https://bit.ly/3xYzAbc"), "careful");
  assert.equal(v("https://www.google.com/url?q=https://evil-example.xyz/x"), "careful");
  assert.equal(v("our class page: https://my-class-notes.netlify.app"), "careful");
  assert.equal(v("Barclays Germany: https://www.barclays.de"), "careful"); // regional site not in the list
});

test("no-link scams: codes, family emergency, gift cards, callbacks", () => {
  assert.equal(v("Hi Mum, I lost my phone, this is my new number. Can you send me £300?"), "stop");
  assert.equal(v("This is support. Please send me the code we just texted you."), "stop");
  assert.equal(v("Pay the outstanding balance with Google Play gift cards today."), "stop");
  assert.equal(v("Your Chase account is locked. Call 1-800-555-0199 immediately to restore access."), "stop");
  assert.equal(v("WINNER!! You have been selected to receive a £900 prize. Call 09061701461 to claim."), "stop");
});

test("defanged and broken links are still read", () => {
  assert.equal(findLinks("hxxps://evil[.]example[.]com/x".replace("hxxps", "https").replace(/\[\.\]/g, ".")).length, 1);
  assert.ok(analyse("go to hxxp://paypa1[.]com now").links.some((l) => l.owner === "paypa1.com"));
  assert.ok(analyse("Log in via http:/95.141.32.7:81/default.aspx to avoid suspension").links.some((l) => l.findings.some((f) => f.id === "ip")));
});

test("trusting a site removes its address warnings but keeps message warnings", () => {
  const t = "PayPal: unusual sign-in detected. Verify your account: http://www.paypa1.com/login";
  assert.equal(v(t), "stop");
  const r = analyse(t, { trusted: new Set(["paypa1.com"]) });
  assert.notEqual(r.verdict, "stop");
  assert.ok(r.links[0].findings.every((f) => f.dismissed || f.level === "good"));
  assert.ok(r.cues.length > 0);
});

test("known failure: a plain new domain with calm wording passes", () => {
  // Second Look cannot know every scam site. This is documented as a limitation.
  assert.equal(v("Your parcel update: https://www.teramill.com/track"), "clear");
});

test("security-code warnings and everyday codes are not called scams", () => {
  assert.equal(v("Your WhatsApp code: 123-456. Don't share this code with others"), "clear");
  assert.equal(v("Your Uber code is 4821. Never share this code."), "clear");
  assert.equal(v("G-482913 is your Google verification code. Do not share it."), "clear");
  assert.equal(v("Hey can you send me the code for the wifi? lol"), "clear");
  assert.equal(v("Please send the PIN for the bike lock"), "clear");
  assert.equal(v("We sent a verification code to your phone by mistake. Please send it back to us."), "stop");
});

test("e-mail addresses are checked like links", () => {
  const r = analyse("Your account has been suspended. Contact support at support@paypa1.com");
  assert.equal(r.verdict, "stop");
  assert.equal(r.links[0].kind, "email");
  assert.equal(analyse("PayPal: email us at paypal.help.desk@gmail.com").verdict, "stop"); // brand writing from free mail
  assert.equal(v("email me the notes at jo.kim@gmail.com"), "clear");
});

test("digit swaps and decoy domains in front words", () => {
  assert.equal(v("Pay here: https://amaz0n-orders.com"), "stop");
  assert.equal(v("Pay your parking ticket: https://parking.cityofnewyork.us.pay-ticket.top"), "stop");
  assert.notEqual(v("https://uk.linkedin.com/in/someone"), "stop");
});

test("tech-support and job scams", () => {
  assert.equal(v("Hello, I'm with Microsoft tech support, your computer has a virus. Call us 1-888-555-0100"), "stop");
  assert.equal(v("Part-time job: earn $300 per day from home. Contact me on WhatsApp https://wa.me/15550100"), "stop");
});

test("very long input is cut, and the result says so", () => {
  const r = analyse("x ".repeat(12000) + "https://paypa1.com/login");
  assert.equal(r.truncated, true);
  assert.equal(analyse("x ".repeat(3000) + "https://paypa1.com/login").verdict, "stop"); // 6,000 characters is fine
});

test("family-emergency variants, bank fraud-team scripts, payment apps used as the payment method", () => {
  assert.equal(v("Mom my phone broke, this is my temp number. Can you help pay a bill?"), "stop");
  assert.equal(v("Bank of America: suspicious activity on your account. Call 1-888-555-0199 now"), "stop");
  assert.equal(v("Zelle Alert: did you attempt a $950 Zelle payment to Mike R? Reply YES or NO. If not, our team will call you"), "stop");
  const r = analyse("This is Deputy Harris. You missed jury duty and a warrant is issued. Pay $500 via Zelle today to clear it");
  assert.equal(r.verdict, "stop");
  assert.ok(!r.steps.some((s) => s.includes("open the Zelle app")));
  assert.equal(v("Chase: a payment of $42.10 was made with your card ending 1234. If this wasn't you, call the number on the back of your card."), "clear");
});
