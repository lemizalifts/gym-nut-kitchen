/* node tools/stamp.js   Writes the build code into sw.js. Run it after every change to an app file; tests/run.js checks it. */
const fs = require("fs"), path = require("path"), { createHash } = require("crypto"), ROOT = path.resolve(__dirname, "..");
const sha = b => createHash("sha256").update(b).digest("hex");
exports.build = () => { const shell = eval(/const SHELL = (\[[\s\S]*?\]);/.exec(fs.readFileSync(ROOT + "/sw.js", "utf8"))[1]); return sha(shell.map(f => sha(fs.readFileSync(path.join(ROOT, f)))).join("")).slice(0, 12); };
/* The code of the photos in pics/, for the name of their cache. */
exports.pics = () => { const d = ROOT + "/pics"; return sha(fs.readdirSync(d).sort().map(f => f + sha(fs.readFileSync(path.join(d, f)))).join("")).slice(0, 12); };
if (require.main === module) { const f = ROOT + "/sw.js", b = exports.build(); fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/const BUILD = ".*?"/, `const BUILD = "${b}"`).replace(/const PICS = ".*?"/, `const PICS = "kitchen-pics-${exports.pics()}"`)); console.log("build " + b); }
