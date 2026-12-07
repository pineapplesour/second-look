# Second Look

**Paste a message you're unsure about. See where its links really go, and why it looks risky, without sending anything anywhere.**

Live: https://secondlook-check.pages.dev (works offline after the first visit)

Built during [SafeSpace Hacks](https://safespace-hacks.devpost.com/) (2026) by Hyeongbin Park (solo), Yonsei University, Biomedical Engineering.

## Who it's for and the moment it helps

A text says your parcel is on hold, your account is locked, or your child has a new number. The person reading it, often a parent, grandparent or a busy student, has a few seconds to decide whether to tap. The trick they can't see is in the address: in `https://usps.com-trackparcel.top/us` the words `usps.com` are decoration, and the site really belongs to `com-trackparcel.top`.

Second Look makes that visible:

1. **Where it really goes.** The owner of each link (its registrable domain, found with the Public Suffix List) is shown in large type. The link is split into parts you can tap: scheme, hidden `user@` part, front words, owner, path. Each part explains itself in one sentence.
2. **Why.** Each warning is a short, plain reason you can expand: a lookalike (`paypa1.com`, Cyrillic `раураl.com`, `amaz0n-orders.com`), a brand name or a whole fake domain used as decoration (`parking.cityofnewyork.us.pay-ticket.top`), a message that names one company but links to another, a link that forwards you somewhere else (the destination is checked too), a short link that hides the destination, a free page anyone can make, pressure words (deadline, threat, a request for a security code, gift cards, prizes, "new number", "your computer has a virus", easy-money job offers). E-mail addresses in the message are checked the same way (`support@paypa1.com`, or a "bank" writing from Gmail).
3. **What to do instead.** Concrete steps: don't tap, open the company's own app or type its real domain, never share a code, call family on the number you already have, forward the text to 7726 (US, UK and most Canadian carriers).
4. **No copy and paste on Android.** Once added to the home screen, Second Look appears in the phone's Share menu. Once the app has been opened online (installing it does this), the shared text is answered by the service worker from the phone's own cache, so it does not go over the network; if that cache is missing, the worker shows a short note instead of contacting the server. The text is also removed from the address bar and history.
5. **You can disagree.** "I know this site" stops address warnings for that site on this device only (with a clear warning first if it is a lookalike), and can be undone from *How it works*.

## Privacy and safety by design

- **Nothing leaves the page.** All checks run in the browser. The site is served with `Content-Security-Policy: connect-src 'none'`, so the page's scripts cannot open network connections (fetch, XHR, WebSocket, beacons); `img-src 'self'` stops remote images, and the app has no code that navigates away. The end-to-end test confirms that a `fetch()` from the page is blocked. The only requests are the browser loading the app's own files (and the offline service worker re-fetching those same files from the same site); what you paste is never part of them.
- **It never opens the link.** Expanding a short link or loading the page would tell the sender you clicked. Second Look only reads the text.
- **Links are never clickable** in the app, so you can't open one by accident.
- **Works offline** (service worker), so it still helps on a bad connection.
- **No account, no analytics, no cookies.** The only thing stored is your own "trusted sites" list, in this browser's local storage.
- **It says what it can't do.** "No known tricks" is never presented as "safe": for an unknown link it says *"Only continue if you know this site and expected this message."*
- **It doesn't nag about safe habits.** Normal security-code texts ("Your code is 482913. Never share it.") are not flagged; only requests to *send* a security code are.

## How it works

Plain JavaScript modules, no build step and no dependencies at runtime.

| File | Role |
|---|---|
| `site/engine/domain.js` | Public Suffix List lookup (owner of a host), punycode decoding, lookalike "skeletons" from Unicode confusables, edit distance |
| `site/engine/links.js` | Finds links in text (including defanged `hxxp://x[.]com` and broken `http:/` links) and explains each one |
| `site/engine/analyze.js` | Pressure-word patterns, brand mismatch, one verdict (`stop`, `careful`, `clear`) and the next steps |
| `site/data/brands.js` | 58 often-impersonated brands with their real domains, link shorteners, free hosting platforms, free e-mail providers (hand-written) |
| `site/data/psl.js`, `confusables.js` | Generated from the Public Suffix List and Unicode `confusables.txt` by `tools/build_data.py` |
| `site/app.js`, `app.css` | The interface |

Verdict rules, in order: a strong link sign (lookalike, brand or fake domain as decoration, brand-glued name, hidden `@`, message names a brand but links elsewhere) or a request for a security code or an untraceable payment gives **stop**. A prize, threat, login request, tech-support story or job offer combined with a link, a call-back number or a short code also gives **stop**. Weaker signs (short link, redirect, free host, regional domain not on the list, several pressure words) give **careful**. Bank-alert wording that real banks also use ("did you make this purchase? Reply YES or NO", "security alert") is only a note unless a second sign joins it. Otherwise **clear**, with a reminder that this is not a guarantee.

No machine-learning model is used. Every warning comes from a rule that can be read and explained, which is what lets the app tell people *why*.

## Does it work? Evaluation on public data

`eval/run.mjs` runs the same engine on two public datasets. Each row is assigned to a **dev** split (20%) or a **test** split (80%) by a hash of its text. Rules were only adjusted while looking at dev examples; the test numbers below were not used to tune anything. Only aggregate counts are saved (`eval/results-test.json`); no messages or URLs are copied into this repository.

**Messages** (SMS Phishing Dataset, Mishra & Soni 2022), test split:

| Real label | n | "Likely a scam" | "Likely a scam" or "Be careful" |
|---|---|---|---|
| Normal personal messages (ham) | 3,828 | 0 (0.0%, 95% CI 0.0-0.1%) | 20 (0.5%, CI 0.3-0.8%) |
| Smishing (fraud) | 512 | 207 (40.4%, CI 36.3-44.7%) | 301 (58.8%, CI 54.5-63.0%) |
| Spam (marketing) | 389 | 13 (3.3%) | 31 (8.0%) |

On the dev split the smishing catch rate was 69.0%, so the rules fit the examples they were tuned on better than new ones. The test number is the honest one.

A trade-off I chose and measured: since version 3, a single strong pressure sign (for example *"your account is locked"* or *"you have won"*) is enough for "Be careful", so the result never shows a warning reason under a green verdict. On the test split (measured at version 3) this raised catches from 48.2% to 58.8% and false "Be careful" results on normal texts from 3 to 20 (0.1% to 0.5%). No normal text got "Likely a scam" in either version.

**Links alone** (PhiUSIIL Phishing URL Dataset, Prasad & Chandra 2024), test split, each URL checked with no message around it:

| Real label | n | "Likely a scam" | "Likely a scam" or "Be careful" |
|---|---|---|---|
| Legitimate sites | 107,428 | 21 (0.02%) | 50 (0.05%) |
| Phishing sites | 80,361 | 1,796 (2.2%) | 24,008 (29.9%) |

What this means:

- **False alarms are rare on this data.** No normal text got "Likely a scam"; 20 of 3,828 got "Be careful". 50 of 107,428 normal sites got any warning. One of the 21 called a scam is a real university site, `vision.in.tum.de`, where `vision.in` looks like a fake domain in front (a rule added after a review asked to catch `laposte.fr.suivi-colis.top`).
- **About 6 in 10 scam texts get a warning**, 4 in 10 as "Likely a scam".
- **A link on its own is hard.** Only 2.2% of phishing URLs get "Likely a scam"; the 29.9% with any warning are mostly pages on free hosting platforms ("Be careful"). Most phishing URLs in PhiUSIIL use plain new domains with no brand name, which an address-only check cannot tell apart from a small business. That is why every result, including "No known tricks", ends with the same advice: if you didn't expect it, open the company's app yourself.

Caveats, honestly:

**False alarms on real bank, delivery and 2FA texts with links are not well measured by this data** (see the first point), which is why the scenarios and the blind holdout below exist.

- The SMS dataset is mostly older UK and Indian messages. Only 12 of the 3,828 normal texts contain a link or e-mail address, so false alarms on *real links in normal texts* (bank alerts, delivery notices, 2FA codes) are not well measured by it.
- To cover that gap a little, `test/scenarios.test.mjs` has 52 present-day messages I wrote (26 scams such as toll, parcel, gift-card, tech-support, refund-callback, mailbox, bank-code, "send it to me" code, Apple call-back, "safe wallet", country-ending decoy, job, landlord and redirect scams; 26 legitimate look-alikes such as real delivery, bank-alert, two bank alerts with their real phone numbers, bank-footer, Google sign-in, Google Maps link, regional shop, renewal, refund receipt, school prize, school and 2FA texts). Result: 25 of 26 scams "Likely a scam", 1 "Be careful" (a toll text with only a short link); 23 of 26 legitimate messages "No known tricks" and 3 "Be careful" (two real bank alerts that end with a phone number, because the app cannot tell a real number from a fake one, and a real school-raffle prize text on a `.edu` site). These are regression tests written by the author, not independent evidence.
- **Blind holdout.** Because my own scenarios share my blind spots, a separate model session (Claude Opus in a fresh session, never shown the rules; the same model family that helped write the code, so it is not fully independent) invented 80 present-day messages in the scam types that FTC, FBI IC3 and Action Fraud warn about (the wording is the model's, not the agencies'): 40 scams and 40 legitimate look-alikes (`eval/holdout-messages.json`, prompt in `eval/holdout-prompt.md`). The set was committed before its first run, and no rule was tuned on it (`node eval/holdout.mjs`). First run (version 4 rules):

  | Holdout | n | "Likely a scam" | "Be careful" | "No known tricks" |
  |---|---|---|---|---|
  | Scams | 40 | 24 | 10 | 6 |
  | Legitimate | 40 | 1 | 1 | 38 |

  34 of 40 scams got a warning. The 6 missed: a "sent you money by mistake, please send it back" Venmo text, a crypto-investment tip from an "uncle", two "wrong number" openers (the first step of pig-butchering scams, with no request yet), a romance "customs fee" story and a marketplace buyer asking for a verification code in friendly wording. The 2 wrong warnings on legitimate texts: a real recruiter text that mentions LinkedIn and links to `careers.datadoghq.com` got "Likely a scam" (the company is not in the brand list, so "LinkedIn named, link goes elsewhere" fired), and a real Barclays text explaining that the bank never asks you to move money to a "safe account" got "Be careful". The holdout was written by an AI model, not collected from real phones, so it is a check against my own blind spots, not a field measurement. After that first run, rules were changed because of findings from outside the holdout: reviews found that real bank alerts (*"Did you attempt a purchase of $54.20? Reply YES or NO."*) and a real Google sign-in alert got "Be careful". "Reply YES or NO", "did you make this purchase?" and "security alert" are now only a note ("Looks like a bank alert": answer in your bank's app) unless another sign is present, such as a request for a code, a number to call, or "our team will call you". Re-running the unchanged holdout with the current rules: scams 23 "Likely a scam" / 10 "Be careful" / 7 "No known tricks", legitimate 1 / 1 / 38. The price is visible: one holdout scam, a fake "Chase Fraud Alert: did you attempt a $1,249 purchase? Reply YES or NO" that says "a fraud specialist will call you", is now "No known tricks". Its only difference from a real alert is that phrase, which my rules don't list; I did not add it, because that would be tuning on the holdout. Its result still says to answer in the bank's app or call the number on the card.
- PhiUSIIL's legitimate URLs are mostly home pages of established sites, which are easier than real-world links.
- No study with real users (for example parents) has been done yet.

## Limitations

- A brand-new domain with a plain name and calm wording will pass (see the "known failure" test).
- Slow, friendly openers with no request yet ("wrong number", romance, investment tips) are mostly missed; the warning only comes once money or a code is asked for.
- The brand list is short and English-first. A brand that isn't listed can't be recognised as impersonated.
- Rules are tuned for English text. Other languages get the link checks but few of the wording checks.
- It can be wrong the other way too: an unusual but real message can be flagged. "I know this site" handles a wrong address warning; wording warnings stay, so check in the company's app.
- The 7726 reporting number works in the US and UK and with most Canadian carriers; elsewhere the app also suggests the phone's own "Report junk".
- It only sees what you paste. It does not see the sender's number, e-mail headers or the page behind the link.
- A legitimate regional site (e.g. `barclays.de`) gets "Be careful" because it is not on the list, and so does a real personal page on a free host (e.g. a `github.io` portfolio): the app cannot tell who made a free page, so it says so.
- A scam that copies a real bank alert word for word can get "No known tricks"; the result then still says to answer in the bank's app. The other way round, a real bank alert that ends with the bank's real phone number gets "Be careful", because the app cannot check whether a number is the bank's own.
- Messages that are mostly not English get a note above the result: the address checks still apply, the wording checks do not.
- It is a prototype, not a replacement for a carrier's spam filter, a bank's fraud team or emergency services.

## Run it yourself

```bash
# any static server works; this one also applies site/_headers (the CSP) like Cloudflare Pages does
python3 tools/serve.py 8080          # then open http://localhost:8080

node --test test/*.test.mjs          # unit + scenario tests: normal, confusing and known-failure cases (Node 20+)
python3 e2e/smoke.py http://localhost:8080 shots/   # Playwright, desktop + phone, incl. offline and CSP checks

# evaluation (download the two datasets first, links below)
node eval/run.mjs Dataset_5971.csv PhiUSIIL_Phishing_URL_Dataset.csv --split test
```

## Built during the event vs. reused

Everything in this repository (engine, interface, tests, evaluation script, brand list) was written during SafeSpace Hacks. Reused, unmodified third-party material:

- **Public Suffix List** (Mozilla Public License 2.0), https://publicsuffix.org, converted to `site/data/psl.js`.
- **Unicode confusables.txt** 18.0.0 (Unicode License v3), converted to `site/data/confusables.js`.
- **SMS Phishing Dataset**: Mishra, S. & Soni, D. (2022), Mendeley Data V1, doi:10.17632/f45bkkt8pr.1, CC BY 4.0. Used only for evaluation; not included.
- **PhiUSIIL Phishing URL Dataset**: Prasad, A. & Chandra, S. (2024), UCI Machine Learning Repository, https://archive.ics.uci.edu/dataset/967, CC BY 4.0, paper doi:10.1016/j.cose.2023.103545. Used only for evaluation; not included.
- **AI assistance**: Claude (Anthropic) was used as a coding assistant for writing and reviewing code and text. All rules, results and claims were checked by running the tests and the evaluation.

All example messages in the app and tests are fictional. Domains in them are made up to show a trick; Second Look never opens them.

## License

MIT for the code in this repository. Third-party data keeps its own license (see above).
