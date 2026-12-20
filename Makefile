.PHONY: start test check screenshots prototype d2-check d2-render update

# Start the app for Expo Go: scan the QR code, or press i for the simulator.
start: node_modules/.package-lock.json
	npx expo start --go

test: node_modules/.package-lock.json
	npx jest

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

# Check that the maps of the app in design/ compile. `make check` does this too.
d2-check: node_modules/.package-lock.json
	python3 scripts/maps.py check

# Draw the maps, next to their D2 files. GitHub posts changed ones on pull requests.
d2-render: node_modules/.package-lock.json
	python3 scripts/maps.py render

# Move to the newest Expo and OpenSpec, then check that everything still works.
update:
	python3 scripts/update.py

# Reinstall packages whenever the ones we ask for have changed.
node_modules/.package-lock.json: package.json package-lock.json
	npm ci
	touch $@
