#!/usr/bin/env bash
set -euo pipefail

PROJECT="sw67"
PORT=9067
SVC="shopware-test"
COMPOSE="docker compose -f docker-compose.test.yml"

echo "=== E2E Test: project=$PROJECT port=$PORT ==="

echo "=== Building test image ==="
$COMPOSE build

echo "=== Starting test container ==="
$COMPOSE up -d "$SVC"

cleanup() {
    echo "=== Cleaning up ==="
    $COMPOSE down --remove-orphans 2>/dev/null || true
}
trap cleanup EXIT

echo "=== Waiting for Shopware (timeout: 180s) ==="
WAIT=0
until curl -sf "http://localhost:${PORT}/admin" -o /dev/null 2>/dev/null; do
    WAIT=$((WAIT + 5))
    if [ "$WAIT" -ge 180 ]; then
        echo "ERROR: Shopware did not become ready within 180s."
        $COMPOSE logs "$SVC" --tail=50
        exit 1
    fi
    echo "Waiting... (${WAIT}s)"
    sleep 5
done
echo "Shopware is ready."

echo "=== Setting up plugin ==="
$COMPOSE exec -T "$SVC" bash -c "
    PLUGIN_ROOT=/var/www/html/custom/plugins/OdTaxExport
    ln -sfn \${PLUGIN_ROOT}/backend/src/OdTaxExport.php \${PLUGIN_ROOT}/src/OdTaxExport.php
    ln -sfn \${PLUGIN_ROOT}/backend/src/Controller \${PLUGIN_ROOT}/src/Controller
    ln -sfn \${PLUGIN_ROOT}/backend/src/Command \${PLUGIN_ROOT}/src/Command
    ln -sfn \${PLUGIN_ROOT}/backend/src/Service \${PLUGIN_ROOT}/src/Service
    ln -sfn \${PLUGIN_ROOT}/backend/src/Resources/config \${PLUGIN_ROOT}/src/Resources/config
    ln -sfn \${PLUGIN_ROOT}/src/Resources/app \${PLUGIN_ROOT}/backend/src/Resources/app
"
$COMPOSE exec -T "$SVC" bash -c "cd /var/www/html && composer require phpoffice/phpspreadsheet --no-interaction"
$COMPOSE exec -T "$SVC" php bin/console plugin:refresh
$COMPOSE exec -T "$SVC" php bin/console plugin:install OdTaxExport --activate
$COMPOSE exec -T "$SVC" php bin/console cache:clear

echo "=== Building admin assets ==="
$COMPOSE exec -T "$SVC" php bin/console bundle:dump
$COMPOSE exec -T -e NODE_OPTIONS='--max-old-space-size=2048' "$SVC" bin/build-administration.sh

echo "=== Seeding test data ==="
$COMPOSE exec -T "$SVC" php bin/console od:tax-export:seed

echo "=== Running Playwright tests (project=$PROJECT) ==="
cd tests/e2e
npm install
npx playwright install chromium
TICKET="${TICKET:-}" npx playwright test --project="$PROJECT"
TEST_EXIT=$?
cd ../..

if [ $TEST_EXIT -eq 0 ]; then echo "=== E2E PASSED ==="; else echo "=== E2E FAILED ==="; fi
exit $TEST_EXIT
