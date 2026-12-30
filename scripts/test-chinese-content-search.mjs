// Display aliases belong to searches only. Even when two spells share a
// Chinese title, a picker still receives the same English rows as before.
import assert from "node:assert/strict";
import { hasPack } from "./lib/enforce-world.mjs";

await import("../src/lib/i18n/zh-catalog.ts");
const { bundledSpellRows, bundledItemRows } = await import("../src/lib/rulebook/catalog-rows.ts");
const { contentName, contentSearchNames } = await import("../src/lib/content/names.ts");
const { FORMER_SPELL_NAMES } = await import("../src/lib/characters/former-spell-names.ts");
const { searchSpells, searchItems, searchMonsters, listArchetypes, spellNameMatches } = await import("../src/lib/content/index.ts");

assert.deepEqual(contentSearchNames("spells", { source: "homebrew", name: "Revivify" }, true), ["Revivify"]);
assert.deepEqual(bundledSpellRows("复生术", true).slice(0, 2).map((row) => row.name).sort(), ["Resurrection", "Revivify"]);
assert.equal(bundledItemRows("魔豆之袋", true)[0].name, "Bag of Beans");
assert.equal(bundledSpellRows("回生术").length, 0);

// The checklist changed its English titles. A translated search must still
// select the same SRD record as the new title on a restored character.
for (const current of Object.values(FORMER_SPELL_NAMES)) {
  const label = contentName("spells", { name: current }, "zh");
  assert.match(label, /\p{Script=Han}/u, current);
  const english = bundledSpellRows(current).find((row) => row.name === current);
  assert.ok(english, current);
  assert.deepEqual(bundledSpellRows(label, true).find((row) => row.slug === english.slug), english, label);
}

if (hasPack) {
  const options = { chinese: true, unoffered: true };
  for (const [q, spells] of [
    ["复生术", [["Resurrection", 7], ["Revivify", 3]]],
    ["巧舌如簧", [["Gift of Gab", 2], ["Glibness", 8]]],
  ]) {
    const page = (offset) => searchSpells({ ...options, q, offset, limit: 1 })[0];
    const hits = [page(0), page(1)];
    for (const [name, level] of spells) {
      const match = hits.find((row) => row.name === name);
      assert.equal(match?.level, level, name);
      assert.ok(match.documentSlug, name);
      assert.deepEqual(match, searchSpells({ q: name, unoffered: true })[0]);
      assert.equal(spellNameMatches(match, q), false);
      assert.equal(searchSpells({ ...options, q, level, exactLevel: true })[0].slug, match.slug);
    }
  }
  assert.equal(searchSpells({ ...options, q: "回生术" })[0].name, "Revivify");
  assert.equal(searchItems({ ...options, q: "强酸（小瓶）" })[0].name.toLowerCase(), "acid (vial)");
  assert.equal(searchMonsters({ ...options, q: "甲虫群" })[0].name, "Swarm of Beetles");
  assert.equal(listArchetypes("warlock", { ...options, q: "咒剑宗主" })[0].name, "The Hexblade");
}
