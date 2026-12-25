// The app's name lives here. manifest.webmanifest and index.html hold copies that tests/run.js compares with this file.
globalThis.KITCHEN = {
  name: "Gym Nut Kitchen",
  short: "Nut Kitchen",
  tagline: "Nuts about good food",
  version: "0.23.0",
  // The day of the Open Food Facts file that off/*.tsv was made from (tools/make-brands.js).
  brands: "2026-12-22", brandBlocks: 667,
  // What is new, newest first: version, day, what changed for the person. A line about something that a setting or age hides is [its name in NEED in app.js, text].
  notes: [
    ["0.23.0", "2026-12-24", ["Add your own photo to a food or a saved meal: open it and tap Add photo. The photo stays on this device only."]],
    ["0.22.0", "2026-12-24", ["The top of the app is white with round corners and a green line under it. The green band on the left is gone."]],
    ["0.21.1", "2026-12-24", ["With numbers off, or under 18, four more places now leave them out: What is new, the link with the Training app, Send feedback and About you."]],
    ["0.21.0", "2026-12-24", [["plan", "The vitamins tile on Today now changes with each food you add. Tap it for all 11, with your average of the week before."], ["plan", "It names the foods that have no vitamin figures. You can match a packet to a plain food like it, and its figures show as a striped estimate."]]],
    ["0.20.0", "2026-12-24", ["Photos of foods on the Food page. Tap the four squares beside Eaten lately to see pictures, or the lines to go back to the list. A food with no photo shows its name on a colour."]],
    ["0.19.1", "2026-12-24", ["A privacy page, on Me: what the app keeps, what leaves your phone, and an address to write to."]],
    ["0.19.0", "2026-12-24", [["plan", "Food against training on Progress: your sessions after a day with enough protein, next to the others. It needs the link with the Training app."]]],
    ["0.18.0", "2026-12-24", ["Share a recipe: show a code that the other phone scans, or send a link.", "A food name with commas stays one food when you type it in the search."]],
    ["0.17.0", "2026-12-24", ["Cook a recipe one step at a time, with big text, the foods for that step and a timer.", "Have it all ready at the same time: type how long each food cooks, and the app says when to start each one.", "How was it made: change the milk, the skin or the way of cooking with one tap, and add sugar to coffee or tea."]],
    ["0.16.0", "2026-12-24", ["In season now, at the end of Shop: tap a food and it goes on your list.", ["numbers", "Compare two foods: scan or search both, and see only the lines that differ, per 100 g."]]],
    ["0.15.1", "2026-12-24", ["With larger text, food names have their own line and no number covers them.", "No text is smaller than 12 px, and boxes and buttons line up on all screens.", "On a computer, the plus menu no longer breaks the page behind it.", "The Open Food Facts credit is one line under the food list."]],
    ["0.15.0", "2026-12-24", ["Type a whole meal in the search box, such as 2 eggs, toast, coffee with milk. Check the rows, then add all of them with one tap.", "A wide search asks one question back. For chicken: which part, then raw or cooked."]],
    ["0.14.1", "2026-12-24", [["plan", "When Hold progress is on in the Training app, the plan here also stays at the calories that hold your weight."]]],
    ["0.14.0", "2026-12-24", ["Fridge, on Meals: open a recipe and tap I cooked this. You see how many portions are left and until when to eat them.", "Build a meal from a main, a side and an extra. The foods are your own from the last 60 days.", ["plan", "Change the amounts of a meal with sliders: one food goes up, the others go down, and the calories stay the same."]]],
    ["0.13.0", "2026-12-24", ["Your water stands inside the big number. Move your finger over it to tilt it.", "All notices share one line under the top bar. It is there only when there is one: tap it to see them.", "New icons for the meals, the bottom bar, the scanner and saved meals."]],
    ["0.12.0", "2026-12-24", ["No time to log? Tap the plus, then Name it later. Today shows it until you say what it was.", ["plan", "What can I have? A tile on Today puts your saved meals that fit what is left at the top."], "Leave one bowl on the scale, and type what the scale shows after each food. The app works out each weight, also from a jar.", "Swap one food in a recipe for one time. Your saved recipe stays as it was.", "Your usual foods now know the day of the week. When you eat the same foods together 3 times, the app offers to save them as a meal."]],
    ["0.11.6", "2026-12-23", ["The app icon has a white background. An iPhone that already has the app can keep the old icon."]],
    ["0.11.5", "2026-12-23", [["plan", "Fat and carbs now follow the calories of your plan. With your own number, the fat was worked out from the app's guess."]]],
    ["0.11.4", "2026-12-23", [["plan", "The goals of the calorie plan are four buttons, all in view, and the app shows your goal again before you save."]]],
    ["0.11.3", "2026-12-23", [["plan", "The app never suggests less than 1,500 kcal a day, for anyone. If that is close to what you burn, your plan says so."], ["plan", "Your protein target no longer changes when you change your goal."]]],
    ["0.11.2", "2026-12-23", [["numbers", "Fibre has its own tile on Today: how much of the UK figure you have, and a tap shows the foods it came from."]]],
    ["0.11.1", "2026-12-23", ["The rolling blueberry on an empty day is gone, so your meals start higher on the page.", ["plan", "Vitamins is now a tile on Today that shows your result before you tap."], "Before training is now a tile on Today. With the Training app linked, it shows only on a day with a session."]],
    ["0.11.0", "2026-12-23", ["Your usual breakfast is on Today: swipe the row to the right, or tap its plus, to add all of it."]],
    ["0.10.0", "2026-12-23", ["Pull the scale to set the grams of a food.", "A food goes into its meal, a saved meal goes to the Meals tab, and a deleted food breaks into crumbs. Undo works at once.", ["numbers", "The bar at the bottom of Today shows how much of your energy came from protein, carbs and fat."]]],
    ["0.9.0", "2026-12-23", [["numbers", "Today is one table: each food with its calories, protein, fat and carbs, and what is left to eat at the bottom."], "The plus beside a food adds it with your last amount. Foods that you often eat at a meal are at the top.", "Meals are tiles, and the shopping list is in the order of the shop.", ["plan", "Progress shows your calories, protein and weight as charts. Tap the arrows to see older weeks."]]],
    ["0.8.0", "2026-12-23", ["A new bar at the top of every page: tap the date to choose a day, scan or search from anywhere, and find Me at the top right.", "A new bar at the bottom: the plus adds food, and Shop and Progress have their own pages.", "Pages, tabs, buttons and windows move as in the Training app. To stop it, set Motion to Less on Me, under Look and text size."]],
    ["0.7.1", "2026-12-23", [["plan", "When your plan is at the lowest number for your body and your weight does not go down, the check-in now says so. Before, it said that the plan fits your goal."]]],
    ["0.7.0", "2026-12-23", ["Me is now a short list, as in the Training app. Each row opens its own page, and you can search all settings."]],
    ["0.6.1", "2026-12-23", ["Bread by the slice, eggs by the egg, oil by the spoon: type how many, or the grams as before."]],
    ["0.6.0", "2026-12-23", ["Brands from every country: 1.5 million foods. Those of the country you are in come first. The list downloads one time in the background, about 50 MB, and then works with no signal, also for barcodes."]],
    ["0.5.0", "2026-12-23", [["plan", "Cardio that you log in the Training app now counts in your first calorie guess. A maintenance week or race week there shows here too, and the guess uses the sessions in your plan."], ["plan", "The check-in no longer gives you more food while your weight is not going down, or less while it is not going up. The app no longer raises your first guess by itself."]]],
    ["0.4.0", "2026-12-23", ["Search is one list and shows results as you type: your foods, plain foods and 149,000 UK branded foods. The search box stays at the top, so your keyboard does not cover the results."]],
    ["0.3.0", "2026-12-23", [["plan", "Your calorie plan can now use your steps, your cardio, a body fat scan, or the calories that you know hold your weight. All of them are optional."], ["plan", "An old first guess now changes to the new one by itself, also when Google has signed you out."], ["plan", "New: pick how much of your calories comes from fat. The pick is the same in both apps, also when you made it in the Training app first."], ["plan", "The check-in is steadier: one odd month moves your calories less."]]],
    ["0.2.2", "2026-12-23", [["plan", "A lower first calorie guess when you are new to lifting and have a higher body weight. Your own logged days still replace it."]]],
    ["0.2.1", "2026-12-23", [["plan", "The first calorie guess is lower and fits you better: only your real training time counts. With fat loss in your goal it starts at least 10% lower. Your own logged days still replace it."]]],
    ["0.2.0", "2026-12-22", [["plan", "Both apps share your numbers: type food, weight or water once, and see it in the Training app too. Tap Link both apps on Today."], ["plan", "Your calorie plan starts from your own logged days when you have them, and corrects itself."], "New on Me: dark mode, text size, an Update button, feedback, export and delete.", ["plan", "Weight in kg, lb or stone, on Me."], "A new phone finds the sheet you already have."]],
    ["0.1.0", "2026-12-22", [["plan", "The first version: food log, barcodes, branded foods, recipes, planned meals, shopping list, vitamins and minerals, cheap protein, calorie plan."]]]
  ],
  // The gym app's feedback form: when, version, screen, kind, note, name (never filled in).
  form: { id: "1FAIpQLSfzVc8FYSiKZl-bFrOnYT1WsoNK8iX-BRED4ZkWodRGW04Zew", entries: ["entry.1533243561", "entry.432235491", "entry.1113937583", "entry.866719734", "entry.843062622", "entry.192226022"] },
  // Public by design (not a secret). The same Google client as the gym app, so both apps can open the same sheet.
  clientId: "540297267904-dg1ugvr07lucp8d33gu139k73srqg3tl.apps.googleusercontent.com",
  redirectUri: "https://lemizalifts.github.io/gym-nut-kitchen/"
};
