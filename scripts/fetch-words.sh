#!/usr/bin/env bash
# Lädt die Rohquellen nach data/raw (nicht im Repo, da groß).
set -euo pipefail
cd "$(dirname "$0")/../data/raw" 2>/dev/null || { mkdir -p "$(dirname "$0")/../data/raw"; cd "$(dirname "$0")/../data/raw"; }
B=https://raw.githubusercontent.com/wooorm/dictionaries/main/dictionaries/de
curl -fsS -O $B/index.dic -O $B/index.aff -O $B/license
curl -fsS -o de_full.txt https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/de/de_full.txt
