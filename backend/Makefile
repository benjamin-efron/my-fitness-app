# The backend's commands.

.PHONY: packages start up down test lint coverage types specs check

# Packages are installed once, for the whole repo.
packages:
	@$(MAKE) --no-print-directory -C .. packages

# Run the backend on this computer, and restart it when the code changes.
# Its docs are at /docs.
start: packages
	DOCS=on node --watch src/index.ts

# Run the backend in Docker, and wait until it's healthy. Docker has to be running.
up:
	docker compose up --build --detach --wait

down:
	docker compose down

test: packages
	npx vitest run

lint: packages
	npx eslint . --max-warnings 0

# Show the lines changed since main that no test runs. It's information, not a check.
# For other code, run scripts/coverage.py directly.
coverage: packages
	python3 scripts/coverage.py changed

types: packages
	npx tsc

specs: packages
	npx openspec validate --all --strict

# Check that everything still works. `make check` at the top of the repo runs this too.
check: types lint test specs
