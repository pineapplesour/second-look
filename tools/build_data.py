"""Build the bundled data modules from upstream sources.
usage: python3 tools/build_data.py PSL_FILE CONFUSABLES_FILE
  PSL: https://publicsuffix.org/list/public_suffix_list.dat (MPL 2.0)
  confusables: https://www.unicode.org/Public/security/latest/confusables.txt (Unicode License v3)
Writes site/data/psl.js and site/data/confusables.js (ES modules, no network needed at runtime)."""
import sys, json, os, re
psl, conf = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "site", "data")
icann, private, section, version = [], [], None, ""
for line in open(psl, encoding="utf-8"):
    s = line.strip()
    if "VERSION:" in s: version = s.split("VERSION:")[1].strip()
    if s.startswith("// ===BEGIN ICANN"): section = icann
    elif s.startswith("// ===BEGIN PRIVATE"): section = private
    elif s.startswith("// ===END"): section = None
    elif s and not s.startswith("//") and section is not None:
        section.append(s.split()[0].encode("idna").decode() if not s.startswith(("*", "!")) and not s.isascii() else s.split()[0])
def idna_rule(r):
    pre = "!" if r.startswith("!") else ""; r = r.lstrip("!")
    parts = [p if p == "*" or p.isascii() else p.encode("idna").decode() for p in r.split(".")]
    return pre + ".".join(parts)
icann = [idna_rule(r) for r in icann]; private = [idna_rule(r) for r in private]
with open(os.path.join(OUT, "psl.js"), "w") as f:
    f.write(f"// Generated from the Public Suffix List ({version}), https://publicsuffix.org, MPL 2.0\n")
    f.write("export const ICANN = " + json.dumps(" ".join(icann)) + ";\n")
    f.write("export const PRIVATE = " + json.dumps(" ".join(private)) + ";\n")
m, ver = {}, ""
for line in open(conf, encoding="utf-8"):
    if line.startswith("# Version"): ver = line.split(":")[1].strip()
    if line.startswith("#") or ";" not in line: continue
    src, tgt = [x.strip() for x in line.split(";")[:2]]
    src = "".join(chr(int(h, 16)) for h in src.split()); tgt = "".join(chr(int(h, 16)) for h in tgt.split())
    if len(src) == 1 and not src.isascii() and re.fullmatch(r"[a-z0-9]+", tgt.lower()) and len(tgt) <= 2:
        m[src] = tgt.lower()
with open(os.path.join(OUT, "confusables.js"), "w") as f:
    f.write(f"// Characters that look like ASCII letters/digits, from Unicode confusables.txt {ver}, Unicode License v3\n")
    f.write("export const CONFUSABLE = " + json.dumps(m, ensure_ascii=False) + ";\n")
print(len(icann), len(private), len(m), version, ver)
