#!/bin/sh
# Runs every part of the experiment side by side and writes results.jsonl in a fixed order.
set -eu
cd "$(dirname "$0")"
blood build junction.main --release -o bin/junction >/dev/null
out=$(mktemp -d); trap 'rm -rf "$out"' EXIT
# Leave two cores free for the rest of the machine.
jobs=$(( $(getconf _NPROCESSORS_ONLN) - 2 )); [ "$jobs" -ge 1 ] || jobs=1
{
  echo "01 check correct"; echo "02 check no_safety"; echo "03 check no_whole_route"; echo "04 check no_yield"
  echo "05 induction"; echo "06 chance"
  for s in 1 2 3 4 5 6 7 8 9 10; do
    printf '1%02d campaign 1000 %d\n2%02d campaign 10000 %d\n' "$s" "$s" "$s" "$s"
  done
} | OUT="$out" xargs -P "$jobs" -L 1 sh -c 'n=$1; shift; ./bin/junction "$@" > "$OUT/$n"' _
cat "$out"/* > results.jsonl
echo "wrote results.jsonl ($(wc -l < results.jsonl | tr -d " ") lines)"
