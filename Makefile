.PHONY: start update

# Start the app for Expo Go: scan the QR code, or press i for the simulator.
start: node_modules/.package-lock.json
	npx expo start --go

# Move to the newest Expo, then check that everything still works.
update:
	python3 scripts/update.py

# Reinstall packages whenever the ones we ask for have changed.
node_modules/.package-lock.json: package.json package-lock.json
	npm ci
	touch $@
