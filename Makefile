# Commands for the whole repo. Each project, such as mobile/ or backend/, has a Makefile with its own.

.PHONY: packages check secrets audit

TURN_ON_HOOKS = [ "$$(git config core.hooksPath)" = .githooks ] || git config core.hooksPath .githooks

# Install every project's packages, if the ones we ask for have changed. This also turns on the
# Git hooks in .githooks/, since every project's commands run it.
packages: node_modules/.package-lock.json
	@$(TURN_ON_HOOKS)

node_modules/.package-lock.json: package.json mobile/package.json backend/package.json package-lock.json
	npm ci
	touch $@

# Check that everything still works, in every project. GitHub runs this on every pull request.
check:
	$(MAKE) -C mobile check
	$(MAKE) -C backend check

# Look for secrets in what changed since main, including work that isn't committed. The Git
# hooks and GitHub look too. For every commit, run scripts/secrets.py directly.
secrets:
	@$(TURN_ON_HOOKS)
	@python3 scripts/secrets.py changed

# Show the packages that were added or changed since main, and their known security holes. It's
# information, not a check.
audit:
	@python3 scripts/audit.py
