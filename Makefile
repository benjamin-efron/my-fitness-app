# Commands for the whole repo. Each project, such as mobile/, has a Makefile with its own.

.PHONY: packages copy check check-map build-map render-map update

# Install every project's packages, if the ones we ask for have changed.
packages: node_modules/.package-lock.json
	@:

node_modules/.package-lock.json: package.json mobile/package.json package-lock.json
	npm ci
	touch $@

# Make a throwaway copy of the project, to try code changes in. The @ keeps make from
# printing the command, so the first line is the copy's path.
copy: packages
	@python3 scripts/project_copy.py

# Check that everything still works, in every project. GitHub runs this on every pull request.
check: packages
	python3 scripts/check.py

# Check that the maps in design/ compile. `make check` runs this, and it needs no browser.
check-map: packages
	python3 scripts/maps.py check

# Check that the maps in design/ compile, and draw each one next to its D2 file.
# GitHub posts changed ones on pull requests.
build-map: packages
	python3 scripts/maps.py build

# Draw one map and open it in the browser, such as `make render-map MAP=program`.
# Without MAP, it's the app map.
render-map: packages
	python3 scripts/maps.py render $(MAP)

# Move to the newest Expo and OpenSpec, then check that everything still works.
update:
	python3 scripts/update.py
