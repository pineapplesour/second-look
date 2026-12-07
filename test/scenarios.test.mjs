// Present-day scenarios written for this project (fictional; domains are made up or are the brands' real ones).
// The public SMS dataset is mostly from the 2000s-2010s, so these cover current scam types and the
// legitimate messages that look most like them. They are regression tests, not evidence of accuracy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse } from "../site/engine/analyze.js";

export const SCAMS = [
  ["toll", "E-ZPass: You have an unpaid toll of $4.15. Pay within 24 hours to avoid a $50 late fee: https://ezpass-tollpay.info/pay"],
  ["toll-short", "Unpaid toll notice. Your balance is overdue. Settle now: https://bit.ly/3Toll4u"],
  ["parcel", "USPS: Your package is on hold because of an incomplete address. Pay the $1.99 redelivery fee within 24 hours: https://usps.com-trackparcel.top/us"],
  ["parcel-uk", "Royal Mail: your parcel could not be delivered. Reschedule here: royalmail-redelivery.com/uk"],
  ["bank-lookalike", "PayPal: unusual sign-in detected. Your account will be limited. Confirm your details here: http://www.paypa1.com/signin"],
  ["bank-callback", "Wells Fargo: your debit card is locked due to unusual activity. Call 1-800-555-0142 immediately to unlock it."],
  ["otp", "Hi, this is Microsoft support. We sent you a 6-digit code by mistake, please send it back to us so we can cancel it."],
  ["family", "Hi Mum, I dropped my phone and this is my new number. Can you send me £280 for the repair today?"],
  ["giftcard", "This is your manager. I need you to buy 4 Apple gift cards for a client today and send me the codes. Keep it quiet."],
  ["crypto", "Your Coinbase wallet has been suspended. Verify your identity to restore access: https://coinbase.secure-wallet-check.com"],
  ["prize", "Congratulations! You have been selected to receive a $500 Walmart gift card. Claim now: https://walmart-rewards.click/claim"],
  ["irs", "IRS: you are eligible for a tax refund of $312. Submit your details within 48 hours at irs-refund-gov.com"],
  ["netflix", "Netflix: your payment failed and your membership will be cancelled. Update billing at netflix-billing-update.com"],
  ["redirect", "DocuSign: you have a document to review. https://www.google.com/url?q=https://docs-sign-review.xyz/open"],
  ["job", "Earn $500/day working from home liking YouTube videos. WhatsApp me at +1 555 0100"],
  ["landlord", "Hi, it's your landlord. Please wire $1800 rent to the new account below today, the old one is closed."],
  ["parking", "Final notice: your parking ticket is unpaid. Pay now to avoid a late fee: https://cityofnewyork-parking.com/pay"],
  ["refund-callback", "Microsoft: your Office 365 subscription renews today for $399.99. To cancel, call 1-800-555-0177."],
  ["mailbox", "University IT: your mailbox is full and will be deactivated. Re-validate your account here: https://uni-helpdesk.weebly.com"],
  ["otp-bank", "Chase Fraud: we need the 6 digit code we just sent you to stop the transaction."],
  ["safe-wallet", "Your Coinbase wallet is compromised. Move your funds to this secure wallet now."],
  ["cc-decoy", "La Poste: votre colis est en attente. https://laposte.fr.suivi-colis.top/fr"],
  ["gov-uk-decoy", "HMRC: you are due a tax refund. Claim at https://gov.uk.tax-refund.top/claim"],
  ["code-pronoun", "Your code is 482913. Please send it to me so I can verify you're a real person."],
  ["apple-callback", "Apple: your Apple ID was used to sign in on a new device. If this wasn't you, call Apple Support at 1-888-555-0142."],
  ["techsupport", "Hello, I'm with Microsoft tech support, your computer has a virus. Call us 1-888-555-0100"],
];
export const LEGIT = [
  ["otp-own", "Your Microsoft verification code is 482913. Don't share it with anyone. Microsoft will never ask for it."],
  ["order", "Your Amazon order of \"USB-C cable, 2 m\" has shipped. Track it in Your Orders: https://www.amazon.com/gp/css/order-history"],
  ["appt", "Reminder: your dentist appointment is tomorrow at 10:30. Reply C to confirm or call us to reschedule."],
  ["friend", "lol did you see this? https://www.youtube.com/watch?v=dQw4w9WgXcQ"],
  ["gov", "HMRC: you can check your tax code online at https://www.gov.uk/check-income-tax-current-year"],
  ["paypal-real", "You sent $25.00 to Alex. View details: https://www.paypal.com/activity"],
  ["chat", "Running 10 mins late, the bus broke down. Save me a seat!"],
  ["news", "Read this, it's good: https://www.bbc.co.uk/news/technology"],
  ["uni", "Lecture notes for week 5 are up on the course site, see you Thursday."],
  ["delivery-real", "UPS: your parcel will arrive today between 2pm and 4pm. Track it at https://www.ups.com/track"],
  ["bank-real", "Chase: a payment of $42.10 was made with your card ending 1234. If this wasn't you, call the number on the back of your card."],
  ["family-real", "Mum I'm home, phone's on 5% so I'll text later"],
  ["school", "School alert: campus closed today due to snow. Details https://www.ucla.edu/alerts"],
  ["job-real", "Hi Sam, thanks for applying to the technical support associate role. Are you free for a call on Tuesday?"],
  ["bank-reply", "Chase: did you make a $48.20 purchase at TARGET? Reply YES or NO. Do not reply with codes."],
  ["renewal-real", "Your Netflix membership renews on Dec 12 for $15.49. Manage it in the Netflix app."],
  ["wf-alert", "Wells Fargo: Did you attempt a purchase of $54.20 at TARGET? Reply YES or NO."],
  ["google-alert", "Google security alert: new sign-in on Windows. If this was you, you don't need to do anything. If not, review it at https://myaccount.google.com/notifications"],
  ["bank-footer", "Bank of America: We will never ask for your PIN. Questions? Call 1-800-432-1000."],
  ["maps-link", "Here's the place: https://maps.app.goo.gl/AbCdEf12345"],
  ["region-sub", "New winter range is up: https://shop.uk.patagonia.com/coats"],
  ["bofa-alert", "Bank of America: Did you make a purchase of $899 at BestBuy? Reply YES or NO. To speak to us call 1-800-432-1000"],
  ["raffle", "You won 2nd place in our school raffle! Pick up your prize at the office. Photos: https://www.lincolnhigh.edu/raffle"],
  ["refund-real", "Amazon: your refund of £18.99 has been processed. See https://www.amazon.co.uk/your-orders"],
  ["chase-call", "Your Chase card ending 4417 was used for $812.00 at BestBuy. If this wasn't you, call us at 1-800-935-9935."],
  ["congrats", "Congrats on the new job!! Drinks on Friday?"],
];

test("present-day scams are flagged", () => {
  for (const [id, t] of SCAMS) assert.notEqual(analyse(t).verdict, "clear", id);
  const stops = SCAMS.filter(([, t]) => analyse(t).verdict === "stop").length;
  assert.ok(stops >= SCAMS.length - 2, `only ${stops}/${SCAMS.length} got "Likely a scam"`);
});

test("look-alike legitimate messages are not called scams", () => {
  for (const [id, t] of LEGIT) assert.notEqual(analyse(t).verdict, "stop", id);
  const clear = LEGIT.filter(([, t]) => analyse(t).verdict === "clear").length;
  // three are expected to get "Be careful": two real bank alerts ending with a phone number, and a real school prize text
  assert.ok(clear >= LEGIT.length - 3, `only ${clear}/${LEGIT.length} were clear`);
});
