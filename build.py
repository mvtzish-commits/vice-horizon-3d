#!/usr/bin/env python3
"""Rebuild game.js from ordered module files (01_*.js .. 12_*.js) in this folder and validate syntax."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_FILE = os.path.join(ROOT, "game.js")

files = sorted(f for f in os.listdir(ROOT) if re.match(r'^\d{2}_.*\.js$', f))
parts = []
for fn in files:
    with open(os.path.join(ROOT, fn), "r", encoding="utf-8") as f:
        parts.append(f.read())

with open(OUT_FILE, "w", encoding="utf-8") as f:
    f.write("".join(parts))

print(f"Built {OUT_FILE} from {len(files)} modules ({sum(len(p) for p in parts):,} chars)")

if subprocess.call(["which", "node"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) == 0:
    res = subprocess.run(["node", "--check", OUT_FILE], capture_output=True, text=True)
    if res.returncode != 0:
        print("SYNTAX ERROR:\n" + res.stderr)
        sys.exit(1)
    print("node --check: OK")
