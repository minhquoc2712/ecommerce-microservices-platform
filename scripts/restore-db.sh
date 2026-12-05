#!/usr/bin/env bash
set -euo pipefail
if (( $# >= 2 )); then export MONGO_URI="$2"; fi
exec node "$(dirname "$0")/restore-db.js" "$1"
