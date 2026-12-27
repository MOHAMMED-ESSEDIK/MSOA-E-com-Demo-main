#!/usr/bin/env bash
# Usage: ./certs/test-mtls.sh [https://localhost:8443]
cd "$(dirname "$0")"
URL="${1:-https://localhost:8443}/products/1"

run() {
  echo "=== $1"; shift
  curl -sS --cacert ca.crt -w '\nHTTP %{http_code}\n' "$@" "$URL" 2>&1
  echo "curl exit code: $?"
}

run "A. trusted client (orders)"             --cert orders.crt   --key orders.key
run "B. no client certificate"
run "C. untrusted client (rogue CA)"         --cert rogue.crt    --key rogue.key
run "D. trusted but not allowed (shipping)"  --cert shipping.crt --key shipping.key
