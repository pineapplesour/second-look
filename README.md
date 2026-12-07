# Second Look

**Paste a message you're unsure about. See where its links really go, and why it looks risky, without sending anything anywhere.**

Live: https://secondlook-check.pages.dev (works offline after the first visit)

Built for [SafeSpace Hacks](https://safespace-hacks.devpost.com/) (December 2026) by Hyeongbin Park (solo), Yonsei University, Biomedical Engineering.

## Who it's for and the moment it helps

A text says your parcel is on hold, your account is locked, or your child has a new number. The person reading it, often a parent, grandparent or a busy student, has a few seconds to decide whether to tap. The trick they can't see is in the address: in `https://usps.com-trackparcel.top/us` the words `usps.com` are decoration, and the site really belongs to `com-trackparcel.top`.

Second Look makes that visible:

1. **Where it really goes.** The owner of each link (its registrable domain, found with the Public Suffix List) is shown in large type. The link is split into parts you can tap: scheme, hidden `user@` part, front words, owner, path. Each part explains itself in one sentence.
2. **Why.** Each warning is a short, plain reason you can expand: a lookalike (`paypa1.com`, Cyrillic `раураl.com`), a brand name used as decoration, a message that names one company but links to another, a short link that hides the destination, a free page anyone can make, pressure words (deadline, threat, code request, gift cards, prizes, "new number").
3. **What to do instead.** Concrete steps: don't tap, open the company's own app or type its real domain, never share a code, call family on the number you already have, forward the text to 7726.
4. **You can disagree.** "I know this site" stops address warnings for that site on this device only (with a clear warning first if it is a lookalike), and can be undone from *How it works*.

## Privacy and safety by design

- **Nothing leaves the page.** All checks run in the browser. The site is served with `Content-Security-Policy: connect-src 'none'`, so the page itself cannot make network requests. The end-to-end test confirms that a `fetch()` from the page is blocked.
- **It never opens the link.** Expanding a short link or loading the page would tell the sender you clicked. Second Look only reads the text.
- **Links are never clickable** in the app, so you can't open one by accident.
- **Works offline** (service worker), so it still helps on a bad connection.
- **No account, no analytics, no cookies.** The only thing stored is your own "trusted sites" list, in this browser's local storage.
- **It says what it can't do.** "No known tricks" is never presented as "safe".

## How it works

Plain JavaScript modules, no build step and no dependencies at runtime.

| File | Role |
|---|---|
| `site/engine/domain.js` | Public Suffix List lookup (owner of a host), punycode decoding, lookalike "skeletons" from Unicode confusables, edit distance |
| `site/engine/links.js` | Finds links in text (including defanged `hxxp://x[.]com` and broken `http:/` links) and explains each one |
| `site/engine/analyze.js` | Pressure-word patterns, brand mismatch, one verdict (`stop`, `careful`, `clear`) and the next steps |
| `site/data/brands.js` | 58 often-impersonated brands with their real domains, link shorteners, free hosting platforms (hand-written) |
| `site/data/psl.js`, `confusables.js` | Generated from the Public Suffix List and Unicode `confusables.txt` by `tools/build_data.py` |
| `site/app.js`, `app.css` | The interface |

Verdict rules, in order: a strong link sign (lookalike, brand as decoration, brand-glued name, hidden `@`, message names a brand but links elsewhere) or a request for a code or an untraceable payment gives **stop**. A prize, threat or login request combined with a link, a call-back number or a short code also gives **stop**. Weaker signs (short link, redirect, free host, regional domain not on the list, several pressure words) give **careful**. Otherwise **clear**, with a reminder that this is not a guarantee.

No machine-learning model is used. Every warning comes from a rule that can be read and explained, which is what lets the app tell people *why*.

## Does it work? Evaluation on public data

`eval/run.mjs` runs the same engine on two public datasets. Each row is assigned to a **dev** split (20%) or a **test** split (80%) by a hash of its text. Rules were only adjusted while looking at dev examples; the test numbers below were not used to tune anything. Only aggregate counts are saved (`eval/results-test.json`); no messages or URLs are copied into this repository.

**Messages** (SMS Phishing Dataset, Mishra & Soni 2022), test split:

| Real label | n | "Likely a scam" | "Likely a scam" or "Be careful" |
|---|---|---|---|
| Normal personal messages (ham) | 3,828 | 0 (0.0%, 95% CI 0.0-0.1%) | 3 (0.1%, CI 0.0-0.2%) |
| Smishing (fraud) | 512 | 216 (42.2%, CI 38.0-46.5%) | 242 (47.3%, CI 43.0-51.6%) |
| Spam (marketing) | 389 | 13 (3.3%) | 15 (3.9%) |

On the dev split the smishing catch rate was 58.7%, so the rules fit the examples they were tuned on better than new ones. The test number is the honest one.

**Links alone** (PhiUSIIL Phishing URL Dataset, Prasad & Chandra 2024), test split, each URL checked with no message around it:

| Real label | n | "Likely a scam" | "Likely a scam" or "Be careful" |
|---|---|---|---|
| Legitimate sites | 107,428 | 18 (0.02%) | 47 (0.04%) |
| Phishing sites | 80,361 | 831 (1.0%) | 23,490 (29.2%) |

What this means: Second Look rarely cries wolf (about 1 in 1,300 normal messages and 1 in 2,300 normal sites got any warning). It catches about half of the scam texts and about a third of phishing links on their own. Most phishing URLs in PhiUSIIL use plain new domains with no brand name in them, so an address-only check cannot tell them apart from a small business site. That is why every result, including "No known tricks", ends with the same advice: if you didn't expect it, open the company's app yourself.

Caveats: the SMS dataset is mostly older UK and Indian messages; today's toll-road and parcel texts are under-represented. PhiUSIIL's legitimate URLs are mostly home pages of established sites, which are easier than real-world links.

## Limitations

- A brand-new domain with a plain name and calm wording will pass (see the "known failure" test).
- The brand list is short and English-first. A brand that isn't listed can't be recognised as impersonated.
- Rules are tuned for English text. Other languages get the link checks but few of the wording checks.
- A legitimate regional site (e.g. `barclays.de`) gets "Be careful" because it is not on the list.
- It is a prototype, not a replacement for a carrier's spam filter, a bank's fraud team or emergency services.

## Run it yourself

```bash
# any static server works; this one also applies site/_headers (the CSP) like Cloudflare Pages does
python3 tools/serve.py 8080          # then open http://localhost:8080

node --test test/*.test.mjs          # unit tests: normal, confusing and known-failure cases (Node 20+)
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
