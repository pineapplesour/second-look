CARD = """<html><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#fff;font-family:-apple-system,Segoe UI,sans-serif;color:#191f28">
<div style="max-width:1040px;padding:40px">%s</div></body></html>"""
TITLE = CARD % """<div style="font-size:26px;font-weight:700;color:#3182f6;margin-bottom:24px">Second Look</div>
<div style="font-size:60px;font-weight:800;line-height:1.15;letter-spacing:-.03em">Not sure about a message?<br><span style="color:#3182f6">See where it really goes.</span></div>
<div style="font-size:22px;color:#6b7684;margin-top:26px">Checks a message on your device. Never opens the link.</div>"""
PHONE = CARD % """<div style="display:flex;gap:60px;align-items:center">
<div style="width:360px;background:#f2f4f6;border-radius:40px;padding:36px 22px 60px">
<div style="text-align:center;color:#6b7684;font-size:15px;margin-bottom:18px">Text Message · Today 9:41</div>
<div style="background:#e5e8eb;border-radius:20px 20px 20px 6px;padding:14px 16px;font-size:18px;line-height:1.45">USPS: Your package is on hold because of an incomplete address. Pay the $1.99 redelivery fee within 24 hours: <span style="color:#1b64da;text-decoration:underline">https://usps.com-trackparcel.top/us</span></div></div>
<div style="font-size:44px;font-weight:800;line-height:1.2;letter-spacing:-.03em;max-width:520px">It starts with <span style="color:#3182f6">usps.com</span>.<br>Is that where it goes?<div style="font-size:20px;color:#6b7684;font-weight:500;margin-top:18px">Fictional example. The domain is made up.</div></div></div>"""
def table(rows):
    return "".join(f"<tr style='border-top:1px solid #e5e8eb'><td style='padding:13px 22px'>{a}</td><td style='padding:0 18px'>{b}</td><td style='padding:0 18px;font-weight:700'>{c}</td></tr>" for a, b, c in rows)
EVID = CARD % ("""<div style="font-size:40px;font-weight:800;letter-spacing:-.02em;margin-bottom:8px">Tested on public data</div>
<div style="font-size:21px;color:#6b7684;margin-bottom:24px">Rules tuned on a 20% dev split. Numbers below are the untouched 80% test split.</div>
<table style="font-size:23px;border-collapse:collapse;width:100%%;background:#f2f4f6;border-radius:18px"><tr style="color:#6b7684;font-size:18px"><td style="padding:14px 22px">Test set</td><td>Count</td><td>Got any warning</td></tr>""" + "%s</table>")
LIMIT = CARD % """<div style="font-size:40px;font-weight:800;letter-spacing:-.02em;margin-bottom:22px">What it can't do</div>
<div style="font-size:25px;line-height:1.5">A brand-new, plain domain with calm wording passes as "No known tricks".<br><span style="color:#6b7684">So the advice never changes: if you didn't expect it, open the company's app yourself.</span></div>
<div style="font-size:21px;line-height:1.6;color:#4e5968;margin-top:34px;background:#f2f4f6;border-radius:18px;padding:20px 24px">
<b>Built during SafeSpace Hacks:</b> all code, rules, tests and evaluation.<br>
<b>Reused:</b> Public Suffix List (MPL 2.0), Unicode confusables (Unicode License).<br>
<b>Data for testing only:</b> SMS Phishing Dataset (Mishra &amp; Soni 2022), PhiUSIIL (Prasad &amp; Chandra 2024), CC BY 4.0.<br>
<b>AI help:</b> Claude assisted with code and text. Narration is synthetic.</div>"""
CLOSE = CARD % """<div style="font-size:26px;font-weight:700;color:#3182f6;margin-bottom:24px">Second Look</div>
<div style="font-size:54px;font-weight:800;line-height:1.2;letter-spacing:-.03em">Read the link from the right.<br>Or let Second Look do it.</div>
<div style="font-size:23px;color:#6b7684;margin-top:26px">secondlook-check.pages.dev · github.com/pineapplesour/second-look<br>Hyeongbin Park, Yonsei University</div>"""
