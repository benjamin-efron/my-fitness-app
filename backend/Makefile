# The backend's commands.

.PHONY: packages start types specs check

# Packages are installed once, for the whole repo.
packages:
	@$(MAKE) --no-print-directory -C .. packages

start: packages
	node src/index.ts

types: packages
	npx tsc

specs: packages
	npx openspec validate --all --strict

# Check that everything still works. `make check` at the top of the repo runs this too.
check: types specs
