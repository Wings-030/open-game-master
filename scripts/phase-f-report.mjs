// Publish only known viewport results and their screenshots. The same scratch
// directory also contains the database, key, sign-in details and server log.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const [source, dest] = process.argv.slice(2);
const read = (file) => fs.readFileSync(path.join(source, file), "utf8").trim();
const { app, results } = JSON.parse(read("report.json"));
assert.equal(app, false);
const expected = ["embedding-language", "server-language", "server-language-creator", "interface-language", "story-language"]
  .flatMap((name) => [name + "-desktop", name + "-phone"]);
expected.push("rulebook-language-desktop");

const ids = JSON.parse(read("ids.json"));
const privateValues = [read("key"), ids.password, ids.lead, ids.player].filter(Boolean);
function describe(error) {
  let line = String(error).split("\n")[0];
  for (const value of privateValues) line = line.replaceAll(value, "[redacted]");
  return line.replace(/https?:\/\/\S+|[\w-]{24,}|(?:cookie|authorization|password|token|secret|api.?key).*/gi, "[redacted]").slice(0, 400);
}

fs.mkdirSync(dest, { recursive: true });
const clean = results.map(({ tag, ms, ok, error }) => {
  assert.ok(expected.includes(tag) && typeof ok === "boolean" && Number.isFinite(ms));
  const entry = { tag, ok, ms };
  if (!ok) entry.error = describe(error);
  console.log(tag, ok ? "PASS" : "FAIL", ms, "ms", entry.error ?? "");
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `| ${tag} | ${ok ? "Pass" : "Fail"} | ${ms} |\n`);
  return entry;
});
fs.writeFileSync(path.join(dest, "report.json"), JSON.stringify({ app, results: clean }, null, 2));
const shots = fs.readdirSync(source, { withFileTypes: true }).filter((file) =>
  file.isFile() && /^[a-z-]+\.png$/.test(file.name) && expected.some((tag) => file.name.startsWith(tag + "-")),
);
for (const { name } of shots) fs.copyFileSync(path.join(source, name), path.join(dest, name));
console.log(shots.length, "screenshots");
assert.deepEqual(clean.map(({ tag }) => tag).sort(), expected.sort());
assert.ok(shots.length > 0);
assert.ok(clean.every(({ ok }) => ok), "One or more web scenarios failed");
