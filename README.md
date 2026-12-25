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
| `micro.json` | 11 vitamins and minerals per 100 g, made by `tools/make-foods.py` |
| `plan.js` | Maths of the calorie plan and the check-in. It must give the same first guess as `nutriPlan()` in gym-log |
| `app.js` | Screens: Today, Food, Meals, Me |
| `foods.json` | 8,826 generic foods per 100 g (UK government tables first, then USDA), made by `tools/make-foods.py` |
| `sw.js` | Offline use. Run `node tools/stamp.js` after a change to an app file. |

## Run the tests

`node tests/run.js` and `node tests/pics.js` run every test. `node tests/run.js roundTrip` runs one group. The tests need Playwright and use a fake Google Sheet. A new setting, or a new window, needs a line in `tests/gates.js`: the group `gates` fails without it.

## The sheet

The app adds six tabs to the person's sheet: `Kitchen log`, `Kitchen foods`, `Kitchen meals`, `Kitchen weights`, `Kitchen plan` and `Kitchen prices`. In the gym app's sheet it also reads the morning weights (`Daily`) and the calorie target (`Targets`), and never writes there. Each tab is a list that only grows. A change adds a row with the same id, and the newest row wins. This makes a repeated request harmless and lets a person sort the tabs.

## Shared address with the gym app

Both apps are on `lemizalifts.github.io`, so they share browser storage. This app uses keys that start with `gk.` and caches that start with `kitchen-`, an IndexedDB database with the name `kitchen`, and never changes the gym app's.

## Before the first public release

- Add `https://lemizalifts.github.io/gym-nut-kitchen/` to the redirect addresses of the Google client.
- In gym-log, make `sw.js` delete only its own old caches. Now it deletes every cache on the address, so each gym app update also removes this app's offline copy.
