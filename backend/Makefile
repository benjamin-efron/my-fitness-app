# The backend's commands.

.PHONY: packages start test lint coverage types specs check

# Packages are installed once, for the whole repo.
packages:
	@$(MAKE) --no-print-directory -C .. packages

# Run the backend on this computer, and restart it when the code changes.
start: packages
	node --watch src/index.ts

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
