# SimpleFitnessApp

A personal workout app for iOS, built with Expo.

```bash
cd mobile
make start   # then scan the QR code to open it in Expo Go
```

The exercises come from RepDB: [Exercise data by RepDB (repdb.co)](https://repdb.co). Their free license allows using the data in an app, but not republishing it as a dataset, so don't copy `mobile/data/exercises.json` out of here for that.

The other commands are in [mobile/CLAUDE.md](mobile/CLAUDE.md#commands). A backend is being built in [backend/](backend/CLAUDE.md). So far the app only uses it to sign in, which is optional. See the roadmaps for where the [app](mobile/openspec/roadmap.md) and the [backend](backend/openspec/roadmap.md) are headed.
