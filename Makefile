SVC := shopware
PORT := 8067

.PHONY: help setup run up down seed cache-clear plugin-install admin-build admin-watch e2e-test

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

up: ## Start Docker environment
	docker compose up -d $(SVC)

down: ## Stop Docker environment
	docker compose stop $(SVC)
	docker compose rm -f $(SVC)

setup: ## Full setup: start, install, activate plugin, seed data
	./scripts/setup.sh $(SVC) $(PORT)

run: setup ## Setup and run Shopware with plugin ready
	@echo ""
	@echo "Shopware 6.7 is running at http://localhost:$(PORT)/admin"
	@echo "Login: admin / shopware"
	@echo "Plugin: Settings > Tax Export"
	@echo ""
	@echo "Showing logs (Ctrl+C to detach, container keeps running)..."
	docker compose logs -f $(SVC)

seed: ## Seed test data
	docker compose exec -T $(SVC) php bin/console od:tax-export:seed

cache-clear: ## Clear Shopware cache
	docker compose exec -T $(SVC) php bin/console cache:clear

plugin-install: ## Refresh and install/activate plugin
	docker compose exec -T $(SVC) php bin/console plugin:refresh
	docker compose exec -T $(SVC) php bin/console plugin:install OdTaxExport --activate
	docker compose exec -T $(SVC) php bin/console cache:clear

admin-build: ## Build admin JS assets
	docker compose exec -T $(SVC) php bin/console bundle:dump
	docker compose exec -T $(SVC) bin/build-administration.sh

admin-watch: ## Watch admin JS for hot-reload
	docker compose exec $(SVC) bin/watch-administration.sh

e2e-test: ## Run E2E tests
	./scripts/e2e-test.sh
