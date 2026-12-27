.PHONY: start test lint coverage copy check screenshots prototype check-map build-map render-map update

# Start the app for Expo Go: scan the QR code, or press i for the simulator.
start: node_modules/.package-lock.json
	cd mobile && npx expo start --go

test: node_modules/.package-lock.json
	npm test --workspace mobile

# Check the code against the lint rules, including our own in mobile/lint/.
lint: node_modules/.package-lock.json
	npm run lint --workspace mobile

# Show the lines changed since main that no test runs. It's information, not a check.
# For other code, run scripts/coverage.py directly.
coverage: node_modules/.package-lock.json
	python3 scripts/coverage.py changed

# Make a throwaway copy of the project, to try code changes in. The @ keeps make from
# printing the command, so the first line is the copy's path.
copy: node_modules/.package-lock.json
	@python3 scripts/project_copy.py

# Check that everything still works. GitHub runs this on every pull request.
check: node_modules/.package-lock.json
	python3 scripts/check.py

# Take a picture of each screen.
screenshots: node_modules/.package-lock.json
	python3 scripts/screenshots.py

# Show today's app in a browser, beside any prototypes named after it, such as
# `make prototype one.html two.html`. They're looked for in prototypes/.
prototype: node_modules/.package-lock.json
	python3 scripts/prototype.py $(ideas)

# Make reads those names as more things to build, so give each one nothing to do.
ifeq (prototype,$(firstword $(MAKECMDGOALS)))
ideas := $(wordlist 2,$(words $(MAKECMDGOALS)),$(MAKECMDGOALS))
$(eval $(ideas):;@:)
endif

# Check that the maps in design/ compile. `make check` runs this, and it needs no browser.
check-map: node_modules/.package-lock.json
	python3 scripts/maps.py check

# Check that the maps in design/ compile, and draw each one next to its D2 file.
# GitHub posts changed ones on pull requests.
build-map: node_modules/.package-lock.json
	python3 scripts/maps.py build

# Draw one map and open it in the browser, such as `make render-map MAP=program`.
# Without MAP, it's the app map.
render-map: node_modules/.package-lock.json
	python3 scripts/maps.py render $(MAP)

# Move to the newest Expo and OpenSpec, then check that everything still works.
update:
	python3 scripts/update.py

# Reinstall packages whenever the ones we ask for have changed.
node_modules/.package-lock.json: package.json mobile/package.json package-lock.json
	npm ci
	touch $@
