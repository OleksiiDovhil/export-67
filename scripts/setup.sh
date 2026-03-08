#!/usr/bin/env bash
set -euo pipefail

SVC="${1:?Usage: setup.sh <service-name> <port>}"
PORT="${2:?Usage: setup.sh <service-name> <port>}"

PLUGIN_ROOT="/var/www/html/custom/plugins/OdTaxExport"

echo "=== Starting $SVC ==="
docker compose up -d "$SVC"

echo "=== Verifying container is running ==="
if ! docker compose ps "$SVC" --format '{{.State}}' | grep -q "running"; then
    echo "ERROR: Container $SVC is not running!"
    exit 1
fi

echo "=== Waiting for Shopware to be ready (timeout: 120s) ==="
WAIT=0
until docker compose exec -T "$SVC" php bin/console system:is-installed > /dev/null 2>&1; do
    WAIT=$((WAIT + 5))
    if [ "$WAIT" -ge 120 ]; then
        echo "ERROR: Shopware did not become ready within 120s."
        exit 1
    fi
    echo "Waiting for Shopware... (${WAIT}s)"
    sleep 5
done

echo "=== Creating symlinks for backend PHP source ==="
docker compose exec -T "$SVC" bash -c "
    ln -sfn ${PLUGIN_ROOT}/backend/src/OdTaxExport.php ${PLUGIN_ROOT}/src/OdTaxExport.php
    ln -sfn ${PLUGIN_ROOT}/backend/src/Controller ${PLUGIN_ROOT}/src/Controller
    ln -sfn ${PLUGIN_ROOT}/backend/src/Command ${PLUGIN_ROOT}/src/Command
    ln -sfn ${PLUGIN_ROOT}/backend/src/Service ${PLUGIN_ROOT}/src/Service
    ln -sfn ${PLUGIN_ROOT}/backend/src/Resources/config ${PLUGIN_ROOT}/src/Resources/config
    ln -sfn ${PLUGIN_ROOT}/src/Resources/app ${PLUGIN_ROOT}/backend/src/Resources/app
"

echo "=== Installing plugin dependencies ==="
docker compose exec -T "$SVC" bash -c "cd /var/www/html && composer require phpoffice/phpspreadsheet --no-interaction"

echo "=== Refreshing plugin list ==="
docker compose exec -T "$SVC" php bin/console plugin:refresh

echo "=== Installing and activating OdTaxExport ==="
docker compose exec -T "$SVC" php bin/console plugin:install OdTaxExport --activate

echo "=== Clearing cache ==="
docker compose exec -T "$SVC" php bin/console cache:clear

echo "=== Building admin assets ==="
docker compose exec -T "$SVC" php bin/console bundle:dump
docker compose exec -T "$SVC" bin/build-administration.sh

echo "=== Seeding test data ==="
docker compose exec -T "$SVC" php bin/console od:tax-export:seed

echo ""
echo "=== Setup complete ==="
echo "Admin:    http://localhost:${PORT}/admin"
echo "Login:    admin / shopware"
echo "Plugin:   Settings > Tax Export"
