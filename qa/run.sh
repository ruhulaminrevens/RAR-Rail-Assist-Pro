#!/bin/bash
# Browser QA of the side panel on the local FICTIONAL mock site (no real railway site, login, ticket or payment).
# usage: qa/run.sh <label> [ENV=value ...]      e.g.  qa/run.sh retry SCEN=retry SEQ=1 RELEASE_AFTER=2
# Needs: Node 20+, Playwright with Chromium (PLAYWRIGHT=/path/to/playwright if not resolvable), openssl, and the right to
# listen on 127.0.0.1:443 (the test browser maps eticket.railway.gov.bd to 127.0.0.1). Output: qa/out-<label>/.
set -e
label=${1:?label}; shift
here="$(cd "$(dirname "$0")" && pwd)"
certs="$(mktemp -d)"
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj "/CN=eticket.railway.gov.bd" \
  -keyout "$certs/key.pem" -out "$certs/cert.pem" >/dev/null 2>&1
env QA_CERT_DIR="$certs" "$@" node "$here/mock-site.cjs" > "$here/mock-$label.log" 2>&1 & MPID=$!
sleep 1
env "$@" timeout 150 node "$here/sidepanel-e2e.cjs" "$here/../extension" "$here/out-$label" || true
kill $MPID 2>/dev/null; wait $MPID 2>/dev/null || true
rm -rf "$certs"
