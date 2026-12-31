# The backend's commands.

.PHONY: packages start local up down apm traces test lint coverage secrets audit copy types specs check

# Packages are installed once, for the whole repo.
packages:
	@$(MAKE) --no-print-directory -C .. packages

# Run the backend on this computer, and restart it when the code changes.
# Its docs are at /docs, and `make apm` shows its traces. It needs to know which user pool to trust,
# from the environment or .env.
start: packages
	DOCS=on OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318 node --env-file-if-exists=.env --watch src/index.ts

# Run the backend with Moto, a stand-in for AWS, to try signing in with made-up people. Docker has
# to be running. Moto keeps running until `make down`.
local: packages
	docker compose --profile local up moto --detach --wait
	OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318 node --watch local/index.ts

# Run the backend in Docker, and wait until it's healthy. Docker has to be running.
up:
	docker compose up --build --detach --wait

# Stop everything that `up`, `apm` and `local` started.
down:
	docker compose --profile apm --profile local down

# Start Grafana, which receives the backend's traces, at http://127.0.0.1:3001.
apm:
	docker compose --profile apm up apm --detach --wait

# Print the latest requests from Grafana, or everything about one with `make traces ID=...`.
traces:
	@python3 scripts/traces.py $(ID)

test: packages
	npx vitest run

lint: packages
	npx eslint . --max-warnings 0

# Show the lines changed since main that no test runs. It's information, not a check.
# For other code, run scripts/coverage.py directly.
coverage: packages
	python3 scripts/coverage.py changed

# Look for secrets in what changed since main, in the whole repo.
secrets:
	@$(MAKE) --no-print-directory -C .. secrets

# Show the packages added or changed since main, and their known security holes.
audit:
	@$(MAKE) --no-print-directory -C .. audit

# Make a throwaway copy of the whole repo, to try code changes in. The app's script does it.
# The @ keeps make from printing the command, so the first line is the copy's path.
copy: packages
	@python3 ../mobile/scripts/project_copy.py

types: packages
	npx tsc

specs: packages
	npx openspec validate --all --strict

# Check that everything still works. `make check` at the top of the repo runs this too.
check: types lint test specs
