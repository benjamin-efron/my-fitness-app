# Prototypes

Rough, clickable HTML pages for comparing ideas before changing the app. The user finds it much easier to react to something they can tap than to describe what they want.

- **Make two or three that are really different,** in what's on each screen and where things lead, not in colors or spacing. Keep them rough.
- **Make them work enough to try.** Tapping, going back and changing things should behave, using the app's real exercises and the sample program.
- **Give the user a few things to do in each,** so they compare using them rather than looking at them.
- **Show them beside the real app** with `make prototype <names>`. Each idea gets its own phone, next to today's app. `scripts/prototype.py` says what a page can contain.
- **Load nothing from other sites,** such as fonts or scripts from a CDN. Pages are sent with the headers the app's database needs in a browser, which block them. Put what a page needs in its folder.

Put a feature's pages in a folder of their own, such as `prototypes/program/`. Git ignores them on purpose: they're for deciding, not for keeping. Once the user picks one, what it settled goes in the map and the spec, and the app is built from those. Don't copy a prototype's code into the app. Delete its folder once the feature is built.
