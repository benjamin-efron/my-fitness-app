# Commands for the whole repo. Each project, such as mobile/, has a Makefile with its own.

.PHONY: packages check

# Install every project's packages, if the ones we ask for have changed.
packages: node_modules/.package-lock.json
	@:

node_modules/.package-lock.json: package.json mobile/package.json package-lock.json
	npm ci
	touch $@

# Check that everything still works, in every project. GitHub runs this on every pull request.
check:
	$(MAKE) -C mobile check
