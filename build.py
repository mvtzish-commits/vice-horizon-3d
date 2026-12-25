#!/usr/bin/env python3
"""Rebuild game.js from ordered module files (01_*.js .. 12_*.js) with sync & integrity verification.

Usage:
  python3 build.py          # rebuild game.js and run checks
  python3 build.py --check  # verify game.js is in sync with source modules without writing
"""
import argparse, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_FILE = os.path.join(ROOT, "game.js")
INDEX_FILE = os.path.join(ROOT, "index.html")


def load_modules():
    files = sorted(f for f in os.listdir(ROOT) if re.match(r'^\d{2}_.*\.js$', f))
    if not files:
        print("ERROR: No module files (NN_*.js) found.")
        sys.exit(1)
    prefixes = [int(f[:2]) for f in files]
    if len(prefixes) != len(set(prefixes)):
        print(f"ERROR: Duplicate module prefix detected in {files}")
        sys.exit(1)
    expected = list(range(prefixes[0], prefixes[0] + len(prefixes)))
    if prefixes != expected:
        print(f"WARNING: Non-contiguous module numbering: {prefixes}")
    parts = []
    for fn in files:
        with open(os.path.join(ROOT, fn), "r", encoding="utf-8") as f:
            parts.append(f.read())
    return files, "".join(parts)


def check_index_refs():
    if not os.path.isfile(INDEX_FILE):
        return
    with open(INDEX_FILE, "r", encoding="utf-8") as f:
        html = f.read()
    local_refs = re.findall(r'(?:src|href)="(?!https?://|data:|#)([^"]+)"', html)
    missing = [r for r in sorted(set(local_refs)) if not os.path.isfile(os.path.join(ROOT, r))]
    if missing:
        print(f"ERROR: Missing local files referenced by index.html: {missing}")
        sys.exit(1)
    print(f"index.html refs: OK ({len(set(local_refs))} local files verified)")


def main():
    parser = argparse.ArgumentParser(description="Build and verify VICE HORIZON 3D bundle.")
    parser.add_argument("--check", action="store_true", help="Verify sync without overwriting game.js")
    args = parser.parse_args()

    files, combined = load_modules()

    if args.check:
        if not os.path.isfile(OUT_FILE):
            print("ERROR: game.js does not exist. Run python3 build.py first.")
            sys.exit(1)
        with open(OUT_FILE, "r", encoding="utf-8") as f:
            existing = f.read()
        if existing != combined:
            print("ERROR: game.js is out of sync with source modules (01_*.js .. 12_*.js).")
            sys.exit(1)
        print(f"sync check: OK (game.js matches {len(files)} modules, {len(combined):,} chars)")
    else:
        with open(OUT_FILE, "w", encoding="utf-8") as f:
            f.write(combined)
        print(f"Built {OUT_FILE} from {len(files)} modules ({len(combined):,} chars)")

    check_index_refs()

    if subprocess.call(["which", "node"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) == 0:
        res = subprocess.run(["node", "--check", OUT_FILE], capture_output=True, text=True)
        if res.returncode != 0:
            print("SYNTAX ERROR:\n" + res.stderr)
            sys.exit(1)
        print("node --check: OK")


if __name__ == "__main__":
    main()
