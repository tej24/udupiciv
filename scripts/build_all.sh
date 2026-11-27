#!/usr/bin/env bash
# Rebuild data.json and index.html from the source files in ../source (see README).
set -euo pipefail
cd "$(dirname "$0")"
export SRC="${SRC:-../source}" OUT="${OUT:-../build}" SITE="${SITE:-..}"
python3 parse_census.py
python3 geo.py
python3 geo2.py
python3 build_page.py
