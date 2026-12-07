// Brands that scam messages most often pretend to be, with the registrable domains they really use.
// Hand-written for this project. "words" are matched as whole words in the message (case-insensitive).
// "domains" are registrable domains (eTLD+1); any subdomain of these is treated as the brand's own.
// Keep this list conservative: a missing official domain causes a false alarm, so only well-known ones are listed.
export const BRANDS = [
  // Parcels and post
  { name: "USPS", words: ["usps", "us postal service", "postal service"], domains: ["usps.com", "usps.gov"] },
  { name: "UPS", words: ["ups"], domains: ["ups.com"], caseSensitive: true },
  { name: "FedEx", words: ["fedex"], domains: ["fedex.com"] },
  { name: "DHL", words: ["dhl"], domains: ["dhl.com", "dhl.de", "dhl.co.uk"] },
  { name: "Royal Mail", words: ["royal mail", "royalmail"], domains: ["royalmail.com", "royalmail.co.uk"] },
  { name: "Evri", words: ["evri", "hermes"], domains: ["evri.com"] },
  { name: "Canada Post", words: ["canada post"], domains: ["canadapost.ca", "canadapost-postescanada.ca"] },
  { name: "Australia Post", words: ["australia post", "auspost"], domains: ["auspost.com.au"] },
  { name: "Korea Post", words: ["korea post", "epost"], domains: ["epost.go.kr", "koreapost.go.kr"] },
  { name: "CJ Logistics", words: ["cj logistics", "cj대한통운", "대한통운"], domains: ["cjlogistics.com"] },
  // Big tech and shopping
  { name: "Apple", words: ["apple", "apple id", "icloud", "itunes"], domains: ["apple.com", "icloud.com", "apple.co", "apple"] },
  { name: "Microsoft", words: ["microsoft", "outlook", "office 365", "microsoft 365", "onedrive", "hotmail"], domains: ["microsoft.com", "live.com", "office.com", "outlook.com", "microsoftonline.com", "office365.com", "onedrive.com", "hotmail.com", "sharepoint.com"] },
  { name: "Google", words: ["google", "gmail"], domains: ["google.com", "gmail.com", "youtube.com", "goo.gl", "g.co", "youtu.be", "google"] },
  { name: "Amazon", words: ["amazon", "prime video", "amazon prime"], domains: ["amazon.com", "amazon.co.uk", "amazon.ca", "amazon.de", "amazon.co.jp", "amazon.com.au", "amazon.in", "amazon.fr", "amazon.es", "amazon.it", "a.co", "amzn.to", "primevideo.com"] },
  { name: "PayPal", words: ["paypal"], domains: ["paypal.com", "paypal.me"] },
  { name: "Netflix", words: ["netflix"], domains: ["netflix.com"] },
  { name: "Facebook", words: ["facebook", "meta"], domains: ["facebook.com", "fb.com", "meta.com", "fb.me"] },
  { name: "Instagram", words: ["instagram"], domains: ["instagram.com"] },
  { name: "WhatsApp", words: ["whatsapp"], domains: ["whatsapp.com", "wa.me"] },
  { name: "LinkedIn", words: ["linkedin"], domains: ["linkedin.com", "lnkd.in"] },
  { name: "Spotify", words: ["spotify"], domains: ["spotify.com"] },
  { name: "eBay", words: ["ebay"], domains: ["ebay.com", "ebay.co.uk"] },
  { name: "Walmart", words: ["walmart"], domains: ["walmart.com"] },
  { name: "Costco", words: ["costco"], domains: ["costco.com"] },
  { name: "Steam", words: ["steam"], domains: ["steampowered.com", "steamcommunity.com"] },
  { name: "Roblox", words: ["roblox"], domains: ["roblox.com"] },
  { name: "Discord", words: ["discord", "nitro"], domains: ["discord.com", "discord.gg", "discordapp.com"] },
  { name: "DocuSign", words: ["docusign"], domains: ["docusign.com", "docusign.net"] },
  { name: "Dropbox", words: ["dropbox"], domains: ["dropbox.com"] },
  { name: "Adobe", words: ["adobe"], domains: ["adobe.com"] },
  { name: "Naver", words: ["naver", "네이버"], domains: ["naver.com"] },
  { name: "Kakao", words: ["kakao", "kakaotalk", "카카오"], domains: ["kakao.com", "kakaocorp.com"] },
  { name: "Coupang", words: ["coupang", "쿠팡"], domains: ["coupang.com"] },
  // Payments and crypto
  { name: "Venmo", words: ["venmo"], domains: ["venmo.com"] },
  { name: "Cash App", words: ["cash app", "cashapp"], domains: ["cash.app", "cash.me", "squareup.com"] },
  { name: "Zelle", words: ["zelle"], domains: ["zellepay.com"] },
  { name: "Coinbase", words: ["coinbase"], domains: ["coinbase.com"] },
  { name: "Binance", words: ["binance"], domains: ["binance.com"] },
  // Banks
  { name: "Chase", words: ["chase", "jpmorgan"], domains: ["chase.com", "jpmorganchase.com"] },
  { name: "Bank of America", words: ["bank of america", "bofa"], domains: ["bankofamerica.com", "bofa.com"] },
  { name: "Wells Fargo", words: ["wells fargo", "wellsfargo"], domains: ["wellsfargo.com"] },
  { name: "Citi", words: ["citibank", "citi"], domains: ["citi.com", "citibank.com"] },
  { name: "Capital One", words: ["capital one", "capitalone"], domains: ["capitalone.com"] },
  { name: "HSBC", words: ["hsbc"], domains: ["hsbc.com", "hsbc.co.uk"] },
  { name: "Barclays", words: ["barclays"], domains: ["barclays.co.uk", "barclays.com"] },
  { name: "Lloyds", words: ["lloyds"], domains: ["lloydsbank.com", "lloydsbank.co.uk"] },
  { name: "NatWest", words: ["natwest"], domains: ["natwest.com"] },
  { name: "Santander", words: ["santander"], domains: ["santander.com", "santander.co.uk", "santanderbank.com"] },
  // Government and tolls
  { name: "IRS", words: ["irs", "internal revenue service"], domains: ["irs.gov"] },
  { name: "GOV.UK", words: [], domains: ["gov.uk"] },
  { name: "HMRC", words: ["hmrc"], domains: ["gov.uk"] },
  { name: "DVLA", words: ["dvla"], domains: ["gov.uk"] },
  { name: "E-ZPass", words: ["e-zpass", "ezpass"], domains: ["e-zpassny.com", "ezpassnj.com", "ezpassva.com", "e-zpassiag.com"] },
  { name: "Social Security", words: ["social security", "ssa"], domains: ["ssa.gov"] },
  // Telecoms
  { name: "Verizon", words: ["verizon"], domains: ["verizon.com", "vzw.com"] },
  { name: "AT&T", words: ["at&t", "att"], domains: ["att.com", "att.net"] },
  { name: "T-Mobile", words: ["t-mobile", "tmobile"], domains: ["t-mobile.com"] },
  { name: "Vodafone", words: ["vodafone"], domains: ["vodafone.com", "vodafone.co.uk"] },
];

// Link shorteners: the visible text tells you nothing about where you end up.
export const SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "rebrand.ly", "cutt.ly", "shorturl.at", "rb.gy", "t.ly", "tiny.cc", "s.id", "bl.ink", "short.io", "v.gd", "qrco.de", "lnkd.in", "han.gl", "me2.do", "vo.la", "url.kr", "bitly.com", "x.gd", "shorturl.asia", "tr.ee"];

// Free website builders and hosts: anyone can make a page under these in minutes, with any name in front.
export const FREE_HOSTS = ["web.app", "firebaseapp.com", "pages.dev", "workers.dev", "github.io", "gitlab.io", "netlify.app", "vercel.app", "glitch.me", "herokuapp.com", "blogspot.com", "wixsite.com", "weebly.com", "000webhostapp.com", "ngrok.io", "ngrok-free.app", "ngrok.app", "repl.co", "replit.app", "replit.dev", "webflow.io", "framer.app", "framer.website", "azurewebsites.net", "appspot.com", "square.site", "mystrikingly.com", "godaddysites.com", "carrd.co", "wordpress.com", "jimdosite.com", "tiiny.site", "surge.sh", "onrender.com", "fly.dev", "r2.dev", "ipfs.io", "dweb.link", "webredirect.org", "duckdns.org", "ddns.net", "hopto.org", "zapto.org", "sytes.net", "myftp.org", "serveo.net", "loca.lt", "trycloudflare.com", "s3.amazonaws.com", "storage.googleapis.com", "web.core.windows.net", "blob.core.windows.net", "myshopify.com", "wix.com", "yolasite.com", "site123.me", "webnode.page", "mobirisesite.com", "google.site", "sites.google.com", "forms.gle", "docs.google.com", "1drv.ms", "notion.site", "typedream.app", "glide.page", "bubbleapps.io", "softr.app", "framer.ai"];

// Free e-mail providers: anyone can make an address here, so a company "writing" from one is a warning sign.
export const FREE_MAIL = ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "ymail.com", "aol.com", "icloud.com", "me.com", "proton.me", "protonmail.com", "gmx.com", "gmx.de", "mail.com", "yandex.ru", "zoho.com", "naver.com", "daum.net", "hanmail.net", "qq.com", "163.com"];
