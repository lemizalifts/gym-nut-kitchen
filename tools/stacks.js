/* The lock on the four stacks (Kyle 28 Dec): a code change goes live only with the proof that astack, mstack, pstack with
   ponytail, and gstack were used. The method: 00-GLOBAL-GOVERNANCE/standards/four-stacks.md in the-company.
   The same file is in gym-log and gym-nut-kitchen. GitHub proves mstack (check "red-green") and asks for the separate review with its pstack and gstack lines.
   The other parts are the words of the builder, and the reviewer answers for them. It stops mistakes, not a person with write
   access who wants to go around it. An undo needs no proof: title Revert "...", text "Reverts #N" or "This reverts commit".
   Run: R=<owner/repo> node tools/stacks.js <pull request> [--status]   (needs gh; --status writes the commit status "stacks") */
const { execFileSync } = require("child_process");
const CODE = /\.([cm]?js|json|webmanifest|css|html|sh|py|ya?ml|toml)$|^\.github\//i, TESTED = /^(?!(config|sw)\.js$)[^/]+\.js$/, T = "(\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d)Z";
const LINE = new RegExp(`^Stacks: astack [^|\\s<][^|]*\\| mstack [^|\\s<][^|]*\\| pstack\\+ponytail loaded ${T}, first edit ${T}, [^|\\s<][^|]*\\| gstack in the review`);
const GSTACK = /^gstack: \d+ findings?, 0 open\. The Stacks line is true\.\s*$/m, NO_RED = /^No red test: [^\s<].+/m, AGREED = /^No red test: agreed, [^\s<].+/m;
const PSTACK = /^pstack: safe because [^\s<].*; proof: (?!unproven)[^\s<].+/mi;   // the reviewer used pstack blast-radius
const LATE = /^Loaded late: [^\s<].+/m, LATE_OK = /^Loaded late: agreed, [^\s<].+/m;   // the honest way out when the order was missed: it stays visible
const RULES = /^\.github\/|^tools\/stacks\.js$/, RULES_OK = /^Rules change: agreed, [^\s<].+/m, RUNS = ["missing", "queued", "in_progress", "waiting", "pending", "requested"];
// a hidden or fenced line is an example, not a proof
const plain = s => (s || "").replace(/\r/g, "").replace(/<!--[^]*?(-->|$)/g, "").replace(/^ *(```|~~~)[^]*?(^ *\1.*$|$(?![^]))/gm, "");
// the undo of an undo brings the change back, so it needs the proof
const undo = (title, text) => /^(\w+: )?revert "(?!(\w+: )?revert ")[^]*"( \(#\d+\))?$/i.test(title) && /^(Reverts (\S+)?#\d+|This reverts commit [0-9a-f]{7,40})/mi.test(text);
const isCode = files => files.some(f => CODE.test(f)), needsRed = files => files.some(f => TESTED.test(f));
// the newest run of a check that decided something: another label starts one that is skipped
const newest = (runs, name) => { const c = runs.filter(x => x.name === name && x.app && x.app.slug === "github-actions" && x.conclusion !== "skipped").sort((a, b) => b.id - a.id)[0]; return c ? c.conclusion || c.status : "missing"; };
/* What is missing, [] = nothing. wait = it can still come by itself: the review, or a check that runs */
const judge = ({ title = "", body, comments, sha, files, redGreen, owner = "lemizalifts" }) => {
  const out = [], add = (why, wait = false) => out.push({ why, wait }), text = plain(body);
  if (!isCode(files) || undo(title, text)) return out;   // an undo is never slower
  const m = LINE.exec(text.split("\n").filter(l => l.startsWith("Stacks:")).pop() || "");   // a corrected line comes last
  if (!m) add("the pull request text has no complete Stacks line");
  const review = comments.filter(c => c.user && c.user.login === owner && sha.startsWith(((/^\W*review\W+(?:of\s+)?([0-9a-f]{7,40})\b/i.exec(c.body) || [])[1] || "none").toLowerCase())).sort((a, b) => b.id - a.id)[0], said = plain(review && review.body);
  if (!review) add("no separate review of this version", true); else if (!said.startsWith(`REVIEW ${sha} VERIFIED`)) add("the review found a fault"); else if (!GSTACK.test(said) || /^gstack: \d+ findings?, [1-9]/m.test(said)) add('the review has no line "gstack: N findings, 0 open. The Stacks line is true."');
  else if (!PSTACK.test(said)) add('the review has no line "pstack: safe because <fact>; proof: <run and result>"');
  if (m && m[1] > m[2] && !(LATE.test(text) && LATE_OK.test(said))) add("pstack and ponytail were loaded after the first edit");
  if (files.some(f => RULES.test(f)) && review && !RULES_OK.test(said)) add('the change edits the checks, and the review has no line "Rules change: agreed, <reason>"');
  if (needsRed(files) && redGreen !== "success" && !(NO_RED.test(text) && AGREED.test(said))) add(redGreen === "failure" ? "no changed test fails on the old code and passes on the new code" : `the check red-green is ${redGreen} (the label red-green starts it again)`, RUNS.includes(redGreen));
  return out; };
module.exports = { judge, isCode, undo, newest };

if (require.main === module) {
  const R = process.env.R, n = process.argv[2]; if (!/^[\w.-]+\/[\w.-]+$/.test(R || "") || !/^\d+$/.test(n || "")) throw new Error("R or the number is not set");
  const gh = (...a) => execFileSync("gh", ["api", ...a], { encoding: "utf8", maxBuffer: 1 << 28 }), get = q => JSON.parse(gh(`repos/${R}/${q}`));
  const all = q => { const list = []; let k = 1, more; do list.push(...(more = get(`${q}?per_page=100&page=${k++}`))); while (more.length === 100); return list; };
  const p = get("pulls/" + n), sha = p.head.sha, files = all(`pulls/${n}/files`).flatMap(f => [f.filename, f.previous_filename || f.filename]);
  const out = judge({ title: p.title, body: p.body, comments: all(`issues/${n}/comments`), sha, files, redGreen: newest(get(`commits/${sha}/check-runs?check_name=red-green&filter=all&per_page=100`).check_runs, "red-green") });
  const state = !out.length ? "success" : out.every(o => o.wait) ? "pending" : "failure", why = out.map(o => o.why).join("; ") || (isCode(files) ? "all four stacks have their proof" : "no code changed");
  console.log(`${state} #${n} ${sha.slice(0, 7)}: ${why}`);
  // a status belongs to a commit: a copy of it in another repository must not set it
  if (process.argv.includes("--status")) { if (p.base.ref === "main" && p.head.repo && p.head.repo.full_name === R) gh("-X", "POST", `repos/${R}/statuses/${sha}`, "-f", "context=stacks", "-f", "state=" + state, "-f", "description=" + why.slice(0, 139)); } else if (state !== "success") process.exitCode = 1;
}
