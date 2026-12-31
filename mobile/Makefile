# The app's commands.

.PHONY: packages start test lint coverage secrets audit copy check screenshots prototype check-map build-map render-map update

# Packages are installed once, for the whole repo.
packages:
	@$(MAKE) --no-print-directory -C .. packages

# Start the app for Expo Go: scan the QR code, or press i for the simulator.
start: packages
	npx expo start --go

test: packages
	npx jest

# Check the code against the lint rules, including our own in lint/.
lint: packages
	npm run lint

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

# Make a throwaway copy of the whole repo, to try code changes in. The @ keeps make from
# printing the command, so the first line is the copy's path.
copy: packages
	@python3 scripts/project_copy.py

# Check that everything still works. `make check` at the top of the repo runs this too.
check: packages
	python3 scripts/check.py

# Take a picture of each screen.
screenshots: packages
	python3 scripts/screenshots.py

# Show today's app in a browser, beside any prototypes named after it, such as
# `make prototype one.html two.html`. They're looked for in prototypes/.
prototype: packages
	python3 scripts/prototype.py $(ideas)

# Make reads those names as more things to build, so give each one nothing to do.
ifeq (prototype,$(firstword $(MAKECMDGOALS)))
ideas := $(wordlist 2,$(words $(MAKECMDGOALS)),$(MAKECMDGOALS))
$(eval $(ideas):;@:)
endif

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
