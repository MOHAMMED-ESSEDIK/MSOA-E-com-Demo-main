#!/usr/bin/env bash
# Lab PKI: one internal CA, one server certificate, two trusted clients, one rogue client.
set -euo pipefail
cd "$(dirname "$0")"
umask 077

ca() { openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=$2" \
        -keyout "$1.key" -out "$1.crt" 2>/dev/null; }

# issue <name> <CN> <ca> <extensions>
issue() {
  openssl req -newkey rsa:2048 -nodes -subj "/CN=$2" -keyout "$1.key" -out "$1.csr" 2>/dev/null
  openssl x509 -req -in "$1.csr" -CA "$3.crt" -CAkey "$3.key" -CAcreateserial -days 90 \
    -extfile <(printf '%b' "$4") -out "$1.crt" 2>/dev/null
  rm "$1.csr"
}

ca ca msoa-internal-ca
ca rogue-ca rogue-ca
issue catalog  catalog-service ca "extendedKeyUsage=serverAuth\nsubjectAltName=DNS:catalog-service,DNS:catalog,DNS:localhost,IP:127.0.0.1"
issue orders   orders   ca       "extendedKeyUsage=clientAuth"
issue shipping shipping ca       "extendedKeyUsage=clientAuth"
issue rogue    orders   rogue-ca "extendedKeyUsage=clientAuth"
mkdir -p server && cp catalog.key server/tls.key && cp catalog.crt server/tls.crt && cp ca.crt server/ca.crt
echo "Certificates created in $(pwd)"
