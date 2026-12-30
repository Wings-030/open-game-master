// A translated rulebook entry should be recognizable on a character sheet.
// Read the bundled rows, leaving homebrew and the stored English names alone.
import assert from "node:assert/strict";
import fs from "node:fs";
import { register } from "node:module";

register("./lib/register-alias.mjs", import.meta.url);
const { backgroundFeatureLabel, backgroundFeatureName, classFeatureName, contentName, previousSpellTitle, subclassName, trainingLanguageLabel } =
  await import("../src/lib/content/names.ts");
const { skillLabel } = await import("../src/lib/srd/skill-labels.ts");
const read = (file) => JSON.parse(fs.readFileSync(new URL("../src/lib/" + file + ".json", import.meta.url), "utf8"));

const samples = [
  () => classFeatureName("fighter", "Second Wind", "de"),
  () => backgroundFeatureName("Shelter of the Faithful (Acolyte)", "es"),
  () => subclassName("cleric", "Life Domain", "fr"),
  () => skillLabel("arcana", "es"),
];
const otherLocales = ["en", "fr", "de", "es", "tr", "ru"];
for (const locale of otherLocales) {
  samples.push(() => contentName("spells", "Animal Friendship", locale));
  samples.push(() => contentName("monsters", "Goblin", locale));
}
for (const locale of otherLocales) if (locale !== "en") await import("../src/lib/i18n/" + locale + "-catalog.ts");
const before = samples.map((sample) => sample());
assert.equal(contentName("monsters", "Goblin", "zh"), "Goblin");
await import("../src/lib/i18n/zh-catalog.ts");
assert.deepEqual(samples.map((sample) => sample()), before);
const oldTitle = previousSpellTitle("Animal Friendship", "zh");
assert.equal(oldTitle, "动物交友术");
for (const locale of otherLocales) {
  assert.notEqual(previousSpellTitle("Animal Friendship", locale), oldTitle, locale);
}

assert.equal(contentName("species", "Goblin", "zh"), "地精");
assert.equal(trainingLanguageLabel("Goblin", "zh"), "地精语");
assert.equal(contentName("species", "Orc", "zh"), "兽人");
assert.equal(trainingLanguageLabel("Orc", "zh"), "兽人语");
// One ruleset: an old hero's 2024 row reads as the 2014 Goliath it plays as.
assert.equal(contentName("species", { slug: "srd-2024-goliath", name: "Goliath" }, "zh"), contentName("species", "Goliath", "zh"));
assert.equal(contentName("items", "Shield", "zh"), "盾牌");
assert.equal(contentName("spells", "Shield", "zh"), "护盾术");
assert.equal(contentName("monsters", { name: "Goblin", source: "homebrew" }, "zh"), "Goblin");
assert.equal(contentName("monsters", "My Goblin", "zh"), "My Goblin");
assert.equal(classFeatureName("custom", "Second Wind", "zh"), "Second Wind");
assert.equal(classFeatureName("fighter", "Second Wind", "zh"), "回气");
assert.equal(subclassName("cleric", "life", "zh"), "生命领域");
assert.equal(backgroundFeatureName("Shelter of the Faithful (Acolyte)", "zh"), "信众庇护 (侍僧)");

const { speciesAndClassWords, speciesNameFor } = await import("../src/lib/characters/class-words.ts");
const { resourceDisplayName } = await import("../src/lib/srd/class-resources-fr.ts");
const { cardDisplayName } = await import("../src/lib/battlemap/hand-display.ts");
const hero = { class: "warlock", level: 1, race: "half_elf", raceLabel: "Half-Elf" };
assert.equal(speciesAndClassWords(hero, "zh"), "半精灵 邪术师 1");
assert.equal(speciesNameFor({ race: "homebrew:1", raceLabel: "Half-Elf" }, "zh"), "Half-Elf");
assert.equal(contentName("species", { slug: "homebrew:1", name: "Elf" }, "zh"), "Elf");
assert.equal(subclassName("warlock", "hexblade", "zh"), "咒剑宗主");
assert.equal(classFeatureName("warlock", "Hexblade's Curse", "zh"), "咒剑诅咒");
assert.equal(resourceDisplayName("sub_hexblades_curse", "zh"), "咒剑诅咒");
assert.equal(resourceDisplayName("custom", "zh"), null);
for (const [id, name, label] of [
  ["feature:sub_hexblades_curse", "Hexblade's Curse", "咒剑诅咒"],
  ["spell:revivify", "Revivify", "回生术"],
  ["spell:gift-of-gab", "Gift of Gab", "巧舌如簧"],
  ["attack:weapon", "Weapon +2", "武器+2"],
]) {
  const card = Object.freeze({ id, name });
  assert.equal(cardDisplayName(card, "zh"), label);
  assert.equal(cardDisplayName(card, "en"), name);
}
assert.equal(contentName("items", "Acid", "zh"), "强酸");
assert.equal(contentName("items", "Acid (vial)", "zh"), "强酸（小瓶）");
assert.equal(contentName("items", "Shield +3", "zh"), "盾牌+3");
assert.equal(contentName("monsters", "Ancient Red Dragon", "zh"), "远古红龙");
assert.equal(contentName("monsters", "Adult Red Dragon", "zh"), "成年红龙");
for (const [swarm, label] of [["Beetles", "甲虫群"], ["Centipedes", "蜈蚣群"], ["Spiders", "蜘蛛群"], ["Wasps", "黄蜂群"]]) {
  assert.equal(contentName("monsters", "Swarm of " + swarm, "zh"), label);
}

// The Survival skill keeps one name: the sheet's, inside a sentence too.
const survival = Object.entries(read("i18n/zh").messages).filter(([english]) => english.includes("(Survival)"));
assert.ok(survival.length > 0);
for (const [english, chinese] of survival) assert.ok(chinese.includes("（" + skillLabel("survival", "zh") + "）"), english);

function translated(original, label) {
  assert.match(label, /\p{Script=Han}/u, original);
  assert.doesNotMatch(label, /[a-z]{3,}/i, original);
}

for (const { name, feature } of read("srd/backgrounds").backgrounds) {
  translated(name, contentName("backgrounds", name, "zh"));
  translated(feature, backgroundFeatureLabel(name, feature, "zh"));
}
const extra = read("srd/subclasses").classes;
for (const [id, row] of Object.entries(read("srd/class-features").classes)) {
  for (const entry of [row, ...row.subclasses, ...(extra[id] ?? [])]) {
    if (entry.name) translated(entry.name, subclassName(id, entry.name, "zh"));
    for (const feature of Object.values(entry.levels).flat()) {
      const name = feature.n ?? feature;
      translated(name, classFeatureName(id, name, "zh"));
    }
  }
}
for (const { name } of read("srd/authored-feats").feats) translated(name, contentName("feats", name, "zh"));
for (const { name, attacks } of read("srd/srd-creatures").creatures) {
  translated(name, contentName("monsters", name, "zh"));
  for (const attack of attacks ?? []) translated(attack.name, contentName("actions", attack.name, "zh"));
}

const pages = read("rulebook/srd-5.1").pages;
const byId = new Map(read("rulebook/srd-5.1-zh").pages.map((page) => [page.id, page]));
for (const page of pages) {
  const local = byId.get(page.id);
  if (page.kind === "spell" || page.kind === "item") {
    const table = page.kind === "spell" ? "spells" : "magicitems";
    assert.equal(contentName(table, page.title, "zh"), local.title, page.id);
  }
  if (page.kind === "spell") {
    assert.match(local.md, /^\*(?:\d 环)?\p{Script=Han}+系(?:戏法)?(?:（仪式）)?\*/u, page.id);
    for (const field of ["施法时间", "施法距离", "法术成分", "持续时间"]) {
      assert.ok(local.md.includes("**" + field + "：** "), page.id);
    }
    const components = page.md.match(/^\*\*Components:\*\* ([VSM, ]+)/m)[1].trim();
    assert.ok(local.md.includes("**法术成分：** " + components.replaceAll(", ", "、")), page.id);
  }
  if (page.kind === "class") {
    const die = page.md.match(/\*\*Hit Dice:\*\* (1d\d+)/)[1];
    assert.ok(local.md.includes("等级 " + die), page.id);
    assert.match(local.md, /^\| 20 级 \| \+6 \|/m, page.id);
  }
}
console.log("Chinese names and rulebook labels agree with bundled content and leave other locales unchanged.");
