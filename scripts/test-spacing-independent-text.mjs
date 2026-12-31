// Issue 1728. Test the shared reader with literal names, independently of
// any installed translations, model, database or selectable table language.
import assert from "node:assert/strict";
import { register } from "node:module";
import { suite } from "./lib/enforce-harness.mjs";

register("./lib/register-alias.mjs", import.meta.url);
const { asSentence, containsPhrase, namesPattern, phraseOffsets, searchWords, splitWords, textKey, words } =
  await import("../src/lib/language/text-logic.ts");
const { stems } = await import("../src/lib/language/language.ts");
const { test, finish } = suite("test-spacing-independent-text");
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

await test("A sentence without spaces yields multiple words without losing letters.", () => {
  const tokens = words("我去银月城找守卫。");
  // ICU versions can disagree about where the city name splits.
  assert.ok(tokens.length > 1, JSON.stringify(tokens));
  assert.equal(tokens.join(""), "我去银月城找守卫");
});

await test("An exact spell phrase can be found inside a continuous sentence.", () => {
  assert.equal(containsPhrase("我施放火球术。", "火球术"), true);
  assert.deepEqual(phraseOffsets("我施放火球术。", "火球术"), [3]);
});

await test("Known names survive segmentation and retain original UTF-16 offsets.", () => {
  assert.deepEqual(matches(line, names), [["黑曜石酒馆", 2], ["艾莉希娅", 9]]);
  assert.deepEqual(matches("🐉我去找玛拉", ["玛拉"]), [["玛拉", 5]]);
  assert.deepEqual(matches("我去银月城", ["银月", "银月城"]), [["银月城", 2]]);
});

await test("A Latin spell name can touch Han characters on both sides.", () => {
  assert.deepEqual(matches("我施放Fireball了", ["Fireball"]), [["Fireball", 3]]);
});

await test("Search retains two-character Han words in order, minus stop words.", () => {
  assert.deepEqual(searchWords("钥匙 酒馆 钥匙", new Set(["酒馆"])), ["钥匙", "钥匙"]);
});

await test("Search finds a keyword even without spaces in the query.", () => {
  assert.ok(searchWords("我去寻找钥匙。", new Set()).includes("钥匙"));
});

await test("Chinese sentence endings need no extra ASCII period.", () => {
  for (const text of ["我施放火球术。", "我可以施放火球术吗？", "快走！"]) {
    assert.equal(asSentence(text), text);
  }
});

await test("a view can reassemble mixed prose without shifting a quote or changing a name", () => {
  const text = "🐉「我找E\u0301lodie和O’Brien，掷2d6+3！」";
  const parts = splitWords(text);
  assert.equal(parts.join(""), text);
  const tokens = parts.filter((_, index) => index % 2);
  assert.ok(tokens.includes("E\u0301lodie"));
  assert.ok(tokens.includes("O’Brien"));
  assert.deepEqual(words("掷2d6+3 和 -2，don't t-uisce"), ["掷", "2d6", "3", "和", "-2", "don't", "t-uisce"]);
  assert.equal(textKey("我去银月城"), "我去银月城");
  assert.deepEqual(matches(text, ["Élodie", "O'Brien"]), [["E\u0301lodie", 5], ["O’Brien", 13]]);
  assert.equal(asSentence("「快走！」"), "「快走！」");
});

await test("the caller supplies the known names, independent of the dictionary", () => {
  assert.deepEqual(matches(line, []), []);
  assert.deepEqual(matches(line, ["", "  "]), []);
  assert.deepEqual(matches(line, ["黑曜石酒馆"]), [["黑曜石酒馆", 2]]);
  assert.deepEqual(searchWords("玛拉，钥匙，银月城，玛拉", new Set(), ["玛拉", "银月", "银月城"]),
    ["玛拉", "钥匙", "银月城", "玛拉"]);
  assert.deepEqual(matches("找阿(甲)和阿(甲)", ["阿(甲)"]), [["阿(甲)", 1], ["阿(甲)", 6]]);
  assert.deepEqual(matches("找Anna和Ann", ["Ann"]), [["Ann", 6]]);
  assert.deepEqual(phraseOffsets("我施放Fireball了，又施放Fireball。", "fireball"), [3, 16]);
  assert.equal(containsPhrase("找Anna", "Ann"), false);
  assert.equal(containsPhrase("我施放火，球术", "火球术"), false);
});

// Fresh modules keep each cached dictionary local to its simulated runtime.
for (const [mode, replacement] of [
  ["missing", undefined],
  ["unsupported", class { static supportedLocalesOf() { return []; } }],
]) {
  await test(`with a ${mode} segmenter only search uses overlapping pairs`, async () => {
    const original = Intl.Segmenter;
    try {
      Intl.Segmenter = replacement;
      const reader = await import(new URL(`../src/lib/language/text-logic.ts?${mode}`, import.meta.url).href);
      assert.deepEqual(reader.searchWords("找钥匙，酒馆 Fireball", new Set()), ["找钥", "钥匙", "酒馆", "fireball"]);
      assert.deepEqual(reader.searchWords("钥，匙", new Set()), []);
      assert.equal(reader.words("我去找玛拉").join(""), "我去找玛拉");
      assert.equal(reader.splitWords(line).join(""), line);
      assert.equal(reader.namesPattern(["玛拉"], "u").exec("我去找玛拉")?.index, 3);
      assert.ok(reader.containsPhrase("我施放火球术", "火球术"));
    } finally {
      Intl.Segmenter = original;
    }
  });
}

finish();
