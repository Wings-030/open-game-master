// Run once per checkout in separate Node processes so aliases, module caches
// and global state cannot carry over from the 0.53.0 reference to the fork.
import assert from "node:assert/strict";
import fs from "node:fs";
import { register } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [mode, root, snapshot] = process.argv.slice(2);
register(pathToFileURL(path.resolve(root, "scripts/lib/register-alias.mjs")));
const load = (file) => import(pathToFileURL(path.resolve(root, "src/lib", file + ".ts")));
const { TABLE_LANGUAGES, TABLE_LANGUAGE_NAMES, TABLE_LANGUAGE_LABELS } = await load("schemas/game-settings-options");
const { languageDirective } = await load("dm/table-language-logic");
const { PROBE_ENGLISH, PROBE_SENTENCES } = await load("language/probe-sentences");
const { stems, stopWordsFor } = await load("language/language");
const { LANGUAGE_FLAGS, embeddingModelFor, languageFromLocale } = await load("language/server-language");
const { lexicalScores, tokenize } = await load("dm/fusion-logic");

const locales = "en da nl fi fr de hu id ga it no pt ru es sv tr".split(" ");
const languages = TABLE_LANGUAGES.filter((language) => language !== "chinese");
assert.equal(languages.length, 16);
assert.equal(new Set(languages).size, 16);
assert.equal(TABLE_LANGUAGES.length, mode === "baseline" ? 16 : 17);
const readings = languages.map((language, i) => {
  assert.equal(languageFromLocale(locales[i]), language);
  const samples = language === "english" ? PROBE_ENGLISH : PROBE_SENTENCES[language];
  assert.equal(samples.length, 8);
  return {
    language,
    name: TABLE_LANGUAGE_NAMES[language],
    label: TABLE_LANGUAGE_LABELS[language],
    flag: LANGUAGE_FLAGS[language],
    directive: languageDirective(language),
    model: embeddingModelFor(language, { model: "", dtype: "" }),
    stop: [...stopWordsFor(language)].sort(),
    probes: samples.map((s) => [s, stems(s, language), tokenize(s, language), lexicalScores(s, samples, language)]),
  };
});
if (mode === "baseline") {
  fs.writeFileSync(snapshot, JSON.stringify(readings));
} else {
  assert.equal(mode, "compare");
  const original = JSON.parse(fs.readFileSync(snapshot, "utf8"));
  assert.equal(original.length, readings.length);
  for (const [i, entry] of readings.entries()) {
    assert.deepEqual(entry, original[i]);
    console.log(entry.language, "8/8 probes passed");
  }
  console.log("16/16 languages and 128/128 probes match 0.53.0");
}
