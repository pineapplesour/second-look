"""End-to-end check in real Chromium, desktop (1440) and phone (390). Saves screenshots.
usage: python e2e/smoke.py BASE_URL OUT_DIR
Fails on: any console error, a wrong verdict for the built-in examples, the page being able to make a network request,
the trust/undo flow not changing the verdict, or the app not working offline after the first visit."""
import sys, os
from playwright.sync_api import sync_playwright

BASE, OUT = sys.argv[1].rstrip("/") + "/", sys.argv[2]
os.makedirs(OUT, exist_ok=True)
CHROME = os.path.expanduser("~/.cache/ms-playwright/chromium-1200/chrome-linux64/chrome")
errors, fails = [], []
def check(cond, what):
    print(("ok   " if cond else "FAIL ") + what); (None if cond else fails.append(what))

EXPECT = {"parcel": "stop", "bank": "stop", "real": "clear", "family": "stop"}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    for name, vp, mobile in [("desktop", {"width": 1440, "height": 900}, False), ("mobile", {"width": 390, "height": 844}, True)]:
        ctx = b.new_context(viewport=vp, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
        pg = ctx.new_page()
        pg.on("console", lambda m: m.type == "error" and errors.append(f"{name}: {m.text}"))
        pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
        pg.goto(BASE); pg.wait_for_load_state("networkidle")
        pg.screenshot(path=f"{OUT}/{name}-01-start.png")
        for i, (ex, want) in enumerate(EXPECT.items()):
            pg.click(f"[data-ex={ex}]"); pg.wait_for_selector("#result:not([hidden])")
            got = pg.get_attribute("#verdict", "class").split("v-")[1]
            check(got == want, f"{name} example {ex}: verdict {got} (want {want})")
            pg.screenshot(path=f"{OUT}/{name}-{i + 2:02d}-{ex}.png", full_page=not mobile)
            if ex == "parcel":
                pg.click(".part.own"); check(pg.is_visible(".explain"), f"{name} tapping the owner explains it")
                pg.screenshot(path=f"{OUT}/{name}-02b-parcel-tap.png")
                pg.click(".part[data-k=sub]"); check("Decoration" in pg.inner_text(".explain"), f"{name} tapping the front words says decoration")
            if ex == "bank" and not mobile:
                pg.click("text=I know this site"); pg.wait_for_selector("#sheet:not([hidden])")
                pg.wait_for_timeout(500); check("paypal.com" in pg.inner_text("#sheet"), "trust sheet warns paypa1.com is not paypal.com")
                pg.screenshot(path=f"{OUT}/{name}-03b-trust-sheet.png")
                pg.click("#yes"); got2 = pg.get_attribute("#verdict", "class")
                check("v-stop" not in got2 or "Confirm" in pg.inner_text("#reasons"), f"after trusting, link warnings are crossed out ({got2})")
                pg.click("text=Stop trusting"); check("v-stop" in pg.get_attribute("#verdict", "class"), "undo trust restores the warning")
            pg.click("#again")
        # free text, keyboard only
        pg.fill("#msg", "Your Chase account is locked. Call 1-800-555-0199 immediately to restore access.")
        pg.keyboard.press("Control+Enter"); check("v-stop" in pg.get_attribute("#verdict", "class"), f"{name} keyboard submit + callback scam")
        pg.click("#again")
        pg.click("#open-how"); pg.wait_for_selector("#sheet:not([hidden])"); pg.wait_for_timeout(500); pg.screenshot(path=f"{OUT}/{name}-07-how.png"); pg.keyboard.press("Escape")
        # an e-mail address and a redirect are traced to their real owner
        pg.fill("#msg", "Your account has been suspended. Contact support at support@paypa1.com"); pg.click("#go")
        check("v-stop" in pg.get_attribute("#verdict", "class") and "e-mail address" in pg.inner_text("#links"), f"{name} e-mail address checked")
        pg.click("#again")
        pg.fill("#msg", "DocuSign: you have a document to review. https://www.google.com/url?q=https://docs-sign-review.xyz/open"); pg.click("#go")
        check("passes you on to" in pg.inner_text("#links") and "v-stop" in pg.get_attribute("#verdict", "class"), f"{name} redirect traced to its destination")
        pg.screenshot(path=f"{OUT}/{name}-06-redirect.png", full_page=not mobile)
        pg.click("#again")
        pg.fill("#msg", "Your parcel update: https://www.teramill.com/track"); pg.click("#go")
        check("v-clear" in pg.get_attribute("#verdict", "class") and "Only continue if you know" in pg.inner_text("#links"), f"{name} unknown link: clear but asks if you know the owner")
        pg.screenshot(path=f"{OUT}/{name}-08-limit.png", full_page=not mobile)
        pg.click("#again")
        pg.click("#go", force=True)  # empty box (aria-disabled): a hint, not silence
        check("Paste or type" in pg.inner_text("#hint") and pg.evaluate("document.activeElement.id") == "msg", f"{name} empty check shows a hint and focuses the box")
        # page must not be able to send anything
        blocked = pg.evaluate("""async () => { try { await fetch('https://example.com/?leak=1'); return false } catch (e) { return true } }""")
        check(blocked, f"{name} page cannot make network requests (CSP connect-src 'none')")
        if not mobile:
            sw = pg.evaluate("navigator.serviceWorker.ready.then(() => true)")
            pg.reload(); pg.wait_for_load_state("networkidle")
            ctx.set_offline(True); pg.reload(); pg.click("[data-ex=parcel]")
            check(sw and "v-stop" in pg.get_attribute("#verdict", "class"), "works offline after first visit")
            ctx.set_offline(False)
            # Android share sheet: /share?text=... is answered by the service worker (offline here, so it cannot reach a server)
            ctx.set_offline(True); pg.goto(BASE + "share?text=Hi%20Mum%2C%20new%20number.%20Send%20me%20%C2%A3200%20today")
            pg.wait_for_selector("#verdict.v-stop", timeout=5000)
            check(pg.url.rstrip("/") == BASE.rstrip("/") and "Hi Mum" in pg.input_value("#msg"), "shared text opens offline and is removed from the address bar")
            ctx.set_offline(False)
        ctx.close()
    b.close()
errors = [e for e in errors if "example.com" not in e and "Content Security Policy" not in e or "leak" not in e]
errors = [e for e in errors if "leak=1" not in e and "Failed to fetch" not in e and "ERR_INTERNET_DISCONNECTED" not in e]
check(not errors, "no console errors" + ("" if not errors else ": " + " | ".join(errors[:5])))
sys.exit(1 if fails else 0)
