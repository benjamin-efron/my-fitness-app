# The app's commands. The ones for the whole repo are in the Makefile above this folder.

.PHONY: packages start test lint coverage check screenshots prototype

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
	python3 ../scripts/coverage.py changed

# Check only the app. `make check` at the top of the repo checks everything.
check: packages
	python3 ../scripts/check.py mobile

# Take a picture of each screen.
screenshots: packages
	python3 ../scripts/screenshots.py

# Show today's app in a browser, beside any prototypes named after it, such as
# `make prototype one.html two.html`. They're looked for in prototypes/, at the top of the repo.
prototype: packages
	python3 ../scripts/prototype.py $(ideas)

# Make reads those names as more things to build, so give each one nothing to do.
ifeq (prototype,$(firstword $(MAKECMDGOALS)))
ideas := $(wordlist 2,$(words $(MAKECMDGOALS)),$(MAKECMDGOALS))
$(eval $(ideas):;@:)
endif
