#!/usr/bin/env bash
set -euo pipefail

: "${MONGO_INITDB_ROOT_USERNAME:?MongoDB root username is required}"
: "${MONGO_INITDB_ROOT_PASSWORD:?MongoDB root password is required}"
: "${MONGO_CATALOG_USERNAME:?Catalog app username is required}"
: "${MONGO_CATALOG_PASSWORD:?Catalog app password is required}"

mongosh --quiet \
  --username "$MONGO_INITDB_ROOT_USERNAME" \
  --password "$MONGO_INITDB_ROOT_PASSWORD" \
  --authenticationDatabase admin \
  --eval "
    const catalogDb = db.getSiblingDB('catalog_db');
    const existingUser = catalogDb.getUser('${MONGO_CATALOG_USERNAME}');
    if (existingUser) {
      print('Catalog application user already exists.');
    } else {
      catalogDb.createUser({
        user: '${MONGO_CATALOG_USERNAME}',
        pwd: '${MONGO_CATALOG_PASSWORD}',
        roles: [{ role: 'readWrite', db: 'catalog_db' }]
      });
      print('Created catalog application user with readWrite access to catalog_db.');
    }
  "
