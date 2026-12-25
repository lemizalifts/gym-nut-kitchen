# Third-party notices

- Food data, UK foods: McCance and Widdowson's The Composition of Foods Integrated Dataset 2021 (CoFID), Public Health England. Crown copyright. Contains public sector information licensed under the Open Government Licence v3.0. Changed for this app: carbs are given by weight, alcoholic drinks (given per 100 ml) are used as per 100 g, some names are shorter. https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
- Food data, other foods: USDA FoodData Central, SR Legacy (April 2018). Public domain (CC0 1.0). U.S. Department of Agriculture, Agricultural Research Service. https://fdc.nal.usda.gov
- UK vitamin and mineral recommendations: Government Dietary Recommendations, Public Health England (2016), Open Government Licence v3.0. https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/618167/government_dietary_recommendations.pdf
- Fonts: Inter, Barlow Condensed and Dela Gothic One (SIL Open Font License 1.1, via Fontsource)
- Branded food data: Open Food Facts contributors, Open Database License (ODbL 1.0). The files in `off/` are products of the daily file of 22 Dec 2026, made by `tools/make-brands.js` (products with full and plausible numbers; outside the UK mostly those that somebody scanned). That list is a Derivative Database and is itself under the ODbL 1.0, free to copy from this repo: see `off/LICENSE.txt`. It is a separate database next to `foods.json`. Barcodes that are not in it, and searches with Look online, are read live from https://world.openfoodfacts.org.
- Food photos in `pics/` and `onboard/`: the WordPress Photo Directory, https://wordpress.org/photos/. Its license page puts every photo under CC0 1.0 (free to use and change, no credit needed): https://wordpress.org/photos/license/. `tools/pics.tsv` and `tools/onboard-pics.tsv` have the page, original, camera and cut of each photo, and `tools/make-pics.py` makes the files from them. Only photos with a camera name in the original file are used. That makes it likely, but does not prove, that the person who added a photo also took it. No reverse image search was done.
- Barcode reader: @zxing/library 0.23.0 (Apache License 2.0), `vendor/zxing.min.js`, license in `vendor/zxing-LICENSE.txt`
- Check-in method in `plan.js` (food eaten less the change in weight, a limit on each step, days that are not complete left out): after `adaptive-tdee.ts` of openCalory, https://github.com/nathanp278/opencalory, written again for this app. Its license is at the end of this file.
- Weight of a palm of meat or fish: British Nutrition Foundation, "Get portion wise" (2019), https://www.nutrition.org.uk/media/tfzieioa/bnf-1pp-a4-v5.pdf. Only the weight is used.

## openCalory license

```
MIT License

Copyright (c) 2026 openCalory Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
