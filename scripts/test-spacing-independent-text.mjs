// Issue 1728. Test the shared reader with literal names, independently of
// any installed translations, model, database or selectable table language.
import assert from "node:assert/strict";
import { register } from "node:module";
import { suite } from "./lib/enforce-harness.mjs";

register("./lib/register-alias.mjs", import.meta.url);
const { asSentence, containsPhrase, namesPattern, phraseOffsets, searchWords, words } =
  await import("../src/lib/language/text-logic.ts");
const { stems } = await import("../src/lib/language/language.ts");
const { test, gap, finish } = suite("test-spacing-independent-text");
const where = (fn) => `src/lib/language/text-logic.ts ${fn}`;
const matches = (text, names) =>
  [...text.matchAll(namesPattern(names, "giu"))].map((hit) => [hit[0], hit.index]);
const line = "我去黑曜石酒馆寻找艾莉希娅。";
const names = ["酒馆", "黑曜石酒馆", "艾莉希娅"];

// The stems used for retrieval on 0.52.0, including the existing accent
// handling. These are deliberately independent of the selectable languages.
for (const [language, line, expected] of [
  ["english", "silver keys", "silver key"],
  ["danish", "gamle nøgler", "gaml nøgl"],
  ["dutch", "oude sleutels", "oude sleutel"],
  ["finnish", "vanhat avaimet", "vanh avaim"],
  ["french", "vieilles clés", "vieil clé"],
  ["german", "alte Schlüssel", "alt schlussel"],
  ["hungarian", "régi kulcsok", "rég kulcs"],
  ["indonesian", "kunci lama", "kunci lama"],
  ["irish", "sean eochair", "sean eochair"],
  ["italian", "vecchie chiavi", "vecc chi"],
  ["norwegian", "gamle nøkler", "gaml nøkl"],
  ["portuguese", "chaves antigas", "chav antig"],
  ["russian", "старые ключи", "стар ключ"],
  ["spanish", "llaves antiguas", "llav antigu"],
  ["swedish", "gamla nycklar", "gaml nyckl"],
  ["turkish", "eski anahtarlar", "eski anahtar"],
]) {
  await test(`${language} retains its search stems`, () => {
    assert.deepEqual(stems(line, language), expected.split(" "));
  });
}

await test("Latin names still need boundaries and the longest spelling wins", () => {
  assert.deepEqual(matches("Anna met Ann Lee.", ["Ann", "Ann Lee"]), [["Ann Lee", 9]]);
  assert.equal(containsPhrase("Joséphine", "José"), false);
  assert.deepEqual(searchWords("an apple an apple", new Set()), ["apple", "apple"]);
});

await test("separated names already match at their original offsets", () => {
  assert.deepEqual(matches("黑曜石酒馆，艾莉希娅。", names), [["黑曜石酒馆", 0], ["艾莉希娅", 6]]);
  assert.deepEqual(phraseOffsets("去 火球术", "火球术"), [2]);
});

await gap("han-words", {
  rule: "A sentence without spaces yields multiple words without losing letters.",
  where: where("words"), severity: "medium",
}, () => {
  const tokens = words("我去银月城找守卫。");
  // ICU versions can disagree about where the city name splits.
  assert.ok(tokens.length > 1, JSON.stringify(tokens));
  assert.equal(tokens.join(""), "我去银月城找守卫");
});

await gap("han-phrase", {
  rule: "An exact spell phrase can be found inside a continuous sentence.",
  where: where("phraseOffsets"), severity: "medium",
}, () => {
  assert.equal(containsPhrase("我施放火球术。", "火球术"), true);
  assert.deepEqual(phraseOffsets("我施放火球术。", "火球术"), [3]);
});

await gap("han-names", {
  rule: "Known names survive segmentation and retain original UTF-16 offsets.",
  where: where("namesPattern"), severity: "medium",
}, () => {
  assert.deepEqual(matches(line, names), [["黑曜石酒馆", 2], ["艾莉希娅", 9]]);
  assert.deepEqual(matches("🐉我去找玛拉", ["玛拉"]), [["玛拉", 5]]);
  assert.deepEqual(matches("我去银月城", ["银月", "银月城"]), [["银月城", 2]]);
});

await gap("han-latin-boundary", {
  rule: "A Latin spell name can touch Han characters on both sides.",
  where: where("namesPattern"), severity: "medium",
}, () => {
  assert.deepEqual(matches("我施放Fireball了", ["Fireball"]), [["Fireball", 3]]);
});

await gap("han-short-search", {
  rule: "Search retains two-character Han words in order, minus stop words.",
  where: where("searchWords"), severity: "medium",
}, () => {
  assert.deepEqual(searchWords("钥匙 酒馆 钥匙", new Set(["酒馆"])), ["钥匙", "钥匙"]);
});

await gap("han-running-search", {
  rule: "Search finds a keyword even without spaces in the query.",
  where: where("searchWords"), severity: "medium",
}, () => {
  assert.ok(searchWords("我去寻找钥匙。", new Set()).includes("钥匙"));
});

await gap("han-sentence-end", {
  rule: "Chinese sentence endings need no extra ASCII period.",
  where: where("asSentence"), severity: "low",
}, () => {
  for (const text of ["我施放火球术。", "我可以施放火球术吗？", "快走！"]) {
    assert.equal(asSentence(text), text);
  }
});

finish();
