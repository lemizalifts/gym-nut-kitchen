# Gym Nut Kitchen

The nutrition app in the Gym Nut family. A person logs meals, and the data stays on their device and in their own Google Sheet. There is no server.

| File | What it does |
|---|---|
| `config.js` | The app's name, version and Google client. Change the name here, then in `manifest.webmanifest` and `index.html` (a test compares them). |
| `food.js` | Food maths and search |
| `pics.js`, `pics/` | Which photo a plain food shows, and the photos, made by `tools/make-pics.py` from `tools/pics.tsv` |
| `onboard.js`, `onboard.css`, `onboard/` | The first questions of a new person, and their photos, from `tools/onboard-pics.tsv` |
| `store.js` | Saves on the device, then to the sheet. Google sign-in. |
| `brand.js` | Branded foods from Open Food Facts, and the barcode reader |
| `off/fixes.js` | Branded foods with wrong numbers at the source, and the proof for each group |
| `micro.json` | 11 vitamins and minerals per 100 g, made by `tools/make-foods.py` |
| `plan.js` | Maths of the calorie plan and the check-in. It must give the same first guess as `nutriPlan()` in gym-log |
| `app.js` | Screens: Today, Food, Meals, Me |
| `foods.json` | 8,826 generic foods per 100 g (UK government tables first, then USDA), made by `tools/make-foods.py` |
| `tools/live-check.js` | Checks the live app after each release |
| `sw.js` | Offline use. Run `node tools/stamp.js` after a change to an app file. |

## Run the tests

`node tests/run.js` and `node tests/pics.js` run every test. `node tests/run.js roundTrip` runs one group. The tests need Playwright and use a fake Google Sheet. A new setting, or a new window, needs a line in `tests/gates.js`: the group `gates` fails without it.

## Undo a release

GitHub publishes each push to `main` in about 50 seconds. Then the workflow "Live check" compares the live files with `main` and opens the app. If it is red, or a release does harm, take the change back with a pull request:

1. Read the change first. Stop, and repair forward, if it raised the number in `indexedDB.open` (the older code then cannot open the person's data) or changed what the app writes to the sheet or the device. An undo never removes rows that people already saved.
2. On a new branch from `main`: `git revert <the commit on main>`. If other releases came after it, `config.js` and `sw.js` clash. For these two: `git checkout --ours config.js sw.js`.
3. In `config.js`, set `version` to the next new number, never back to an old one, and keep the notes of the other versions. Add a note that says what was taken back.
4. `node tools/stamp.js`, then `git add -A` and `git revert --continue` (`git commit` if nothing clashed).
5. `node tests/run.js`, push, open the pull request with the title `Revert "..."` and the line `Reverts #N`: then it needs no proof of the four stacks (`tools/stacks.js`). Merge when `test` and `stacks` are green, then wait for a green "Live check".

A phone that has the app gets the undo like any new version: it downloads when the app opens and shows the next time.

## The sheet

The app adds seven tabs to the person's sheet: `Kitchen log`, `Kitchen foods`, `Kitchen meals`, `Kitchen weights`, `Kitchen plan`, `Kitchen prices` and `Kitchen days`. In the gym app's sheet it also reads the morning weights (`Daily`) and the calorie target (`Targets`). It writes there only when the person linked the two apps: the day totals and weights in `Daily`, and settings in `App settings` (`link.js`). Each Kitchen tab is a list that only grows. A change adds a row with the same id, and the newest row wins. This makes a repeated request harmless and lets a person sort the tabs.

## Shared address with the gym app

Both apps are on `lemizalifts.github.io`, so they share browser storage. This app uses keys that start with `gk.` and caches that start with `kitchen-`, an IndexedDB database with the name `kitchen`, and never changes the gym app's.

## Before the first public release

- Add `https://lemizalifts.github.io/gym-nut-kitchen/` to the redirect addresses of the Google client.
- In gym-log, make `sw.js` delete only its own old caches. Now it deletes every cache on the address, so each gym app update also removes this app's offline copy.
