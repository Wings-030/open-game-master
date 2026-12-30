// Compare real character and Hand readers with and without the Chinese catalog.
// The text may change, but the sheet and the actions a client sends must not.
import assert from "node:assert/strict";
import fs from "node:fs";
import { register } from "node:module";

register("./lib/register-alias.mjs", import.meta.url);
const { loadCatalog } = await import("../src/lib/i18n/catalog-loader.ts");
const { classFeatureName } = await import("../src/lib/content/names.ts");
const { describeFeature } = await import("../src/lib/help/index.ts");
const { AUTHORED_SUBCLASS_ENTRIES, subclassBlurb } = await import("../src/lib/srd/features.ts");
const { RESOURCE_DEFS } = await import("../src/lib/srd/class-resources.ts");
const { resourceDisplayName, resourceGuidance } = await import("../src/lib/srd/class-resources-fr.ts");
const { optionWords } = await import("../src/lib/srd/option-display.ts");
const { poolKind } = await import("../src/lib/srd/workshop-pools.ts");
const read = (name) => JSON.parse(fs.readFileSync(new URL(`../src/lib/srd/${name}.json`, import.meta.url), "utf8"));
const { classes } = read("class-features");
const { options } = read("options");

function labels(locale) {
  const rows = {};
  for (const [id, entry] of Object.entries(classes)) {
    for (const sub of [{ name: "", levels: entry.levels }, ...entry.subclasses, ...(AUTHORED_SUBCLASS_ENTRIES[id] ?? [])]) {
      if (sub.name) rows[`${id}/${sub.name}`] = [subclassBlurb(id, sub.name, locale)];
      for (const name of new Set(Object.values(sub.levels).flat().map((f) => f.n ?? f))) {
        rows[`${id}/${sub.name}/${name}`] = [classFeatureName(id, name, locale), describeFeature(id, sub.name, name, locale)];
      }
    }
  }
  for (const { id } of RESOURCE_DEFS) {
    rows[id] = [resourceDisplayName(id, locale), resourceGuidance(id, locale)];
  }
  for (const option of options) {
    const { label, description, requirement } = optionWords(option, locale);
    rows[`${option.k}/${option.n}`] = [label, description, ...(option.req ? [requirement] : [])];
  }
  return rows;
}

const others = ["en", "fr", "de", "es", "ru", "tr"];
for (const locale of others) await loadCatalog(locale);
const before = others.map(labels);
await loadCatalog("zh");
for (const [key, values] of Object.entries(labels("zh"))) {
  for (const value of values) assert.match(value, /\p{Script=Han}/u, key);
}
assert.deepEqual(others.map(labels), before);
assert.match(describeFeature("warlock", "The Hexblade", "Invocation: Agonizing Blast", "zh"), /魔能爆.*魅力.*魔能爆/);
// The SRD spell rename also changed the English keys of these descriptions.
assert.match(describeFeature("warlock", "The Fathomless", "Grasping Tentacles", "zh"), /黑触手.*法术位.*专注/);
const lunar = describeFeature("sorcerer", "Lunar Sorcery", "Lunar Embodiment", "zh");
assert.match(lunar, /满月.*心灵联结.*新月.*弦月/);
assert.doesNotMatch(lunar, /拉瑞/);
const custom = { ...options[0], k: poolKind("author") };
assert.deepEqual(optionWords(custom, "zh"), { label: custom.n, description: custom.d, requirement: custom.req });
assert.equal(subclassBlurb("warlock", "Original patron", "zh"), subclassBlurb("warlock", "Original patron"));
const { translate } = await import("../src/lib/i18n/translate.ts");
const { attunementProblem } = await import("../src/lib/srd/magic-items.ts");
const { attunementRefusal } = await import("../src/lib/dm/usage-rules.ts");
const { changePreparation } = await import("../src/lib/srd/spell-prep.ts");
const t = Object.assign((key, vars) => translate("zh", key, vars), { locale: "zh" });
const fighter = { name: "Kara", class: "fighter", equipment: [{ name: "Berserker Axe", attuned: true }] };
assert.match(attunementProblem({ name: "Staff of Power" }, [], fighter, t), /威能法杖.*术士、邪术师或法师.*Kara/);
assert.match(attunementRefusal(fighter, { "Berserker Axe": { attuned: false } }, t), /狂战斧.*诅咒/);
const wizard = { style: "spellbook", cantrips: ["Light"] };
assert.match(changePreparation(wizard, "prepare", "Light", { t, spellLabel: "光亮术" }).error, /光亮术.*戏法/);
assert.equal(changePreparation(wizard, "prepare", "Light", {}).error, "Light is a cantrip: always ready, never prepared.");
console.log("Class features, subclass blurbs, options and resources passed in seven locales");
