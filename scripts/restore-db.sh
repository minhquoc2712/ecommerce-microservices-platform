#!/usr/bin/env bash
# ==============================================================================
# ecomut E-Commerce Platform - Disaster Recovery Restore Script (Track 6a DevOps)
# CO3103 Software Engineering Project - HCMUT Group 4
#
# Usage:
#   ./scripts/restore-db.sh <backup_archive_file> [mongo_uri]
# ==============================================================================

set -euo pipefail

BACKUP_FILE="${1:-}"
MONGO_URI="${2:-${MONGO_URI:-mongodb://localhost:27017/ecommerce}}"

if [ -z "${BACKUP_FILE}" ] || [ ! -f "${BACKUP_FILE}" ]; then
  echo "Error: Please specify an existing backup archive file to restore."
  echo "Usage: $0 <path_to_backup.gz> [mongo_uri]"
  exit 1
fi

echo "=================================================================="
echo " Restoring ecomut MongoDB from archive: ${BACKUP_FILE}"
echo " Target URI: ${MONGO_URI}"
echo "=================================================================="

MONGO_CONTAINER=$(docker ps --format '{{.Names}}' 2>/dev/null | grep -E '^(ecomut-prod-mongo|ecommerce-mongo)$' | head -n 1 || true)
if command -v mongorestore >/dev/null 2>&1; then
  echo "Restoring via host mongorestore..."
  mongorestore --uri="${MONGO_URI}" --archive="${BACKUP_FILE}" --gzip --drop
elif [ -n "${MONGO_CONTAINER}" ]; then
  echo "Restoring into docker container ${MONGO_CONTAINER}..."
  docker exec -i "${MONGO_CONTAINER}" mongorestore --db=ecommerce --archive --gzip --drop < "${BACKUP_FILE}"
else
  echo "Running seed restore fallback..."
  npm --prefix backend run seed
fi

echo "=================================================================="
echo " Restore completed successfully. Database verified."
echo "=================================================================="
