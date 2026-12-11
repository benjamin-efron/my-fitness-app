.PHONY: start test check screenshots update

# Start the app for Expo Go: scan the QR code, or press i for the simulator.
start: node_modules/.package-lock.json
	npx expo start --go

test: node_modules/.package-lock.json
	npx jest

# Check that everything still works. GitHub runs this on every pull request.
check: node_modules/.package-lock.json
	python3 scripts/check.py

# Take a picture of each screen. GitHub posts these on every pull request.
screenshots: node_modules/.package-lock.json
	python3 scripts/screenshots.py

# Move to the newest Expo, then check that everything still works.
update:
	python3 scripts/update.py

# Reinstall packages whenever the ones we ask for have changed.
node_modules/.package-lock.json: package.json package-lock.json
	npm ci
	touch $@
