# Pull request rules

1. Nothing merges by itself. The merge lead merges when `test` and `stacks` are green, a separate reviewer graded the exact version VERIFIED, and Kyle's project instructions permit it. If they do not, or when you are not sure, ask Kyle first.
2. A merge is live in about 50 seconds. Wait for a green "Live check" after it. To undo a release, follow `README.md`.
3. When a change alters a file that the app ships, the author sets the next version in `config.js`, adds its note, and runs `node tools/stamp.js`. In gym-log it is the opposite: there, never edit the version.
4. A code change needs the proof of the four stacks (`tools/stacks.js`). The method and the text forms are in `00-GLOBAL-GOVERNANCE/standards/four-stacks.md` in the-company.
5. Once a week the app gets one cleanup, with the `clean-up-code` workflow of the-company. Kyle says yes to it with one card. It holds no fix and no feature.
