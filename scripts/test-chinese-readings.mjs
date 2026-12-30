// A reader may change languages between the picker and the sheet. Neither
// the pack cache nor the row used for a spell attack may change with it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hasPack, openWorld } from "./lib/enforce-world.mjs";
import "./lib/enforce-campaign.mjs";

const { publicationCatalog } = await import("../src/lib/content/publication-catalogs.ts");
const { contentReadingData, readingPrinted } = await import("../src/lib/content/published-reading-logic.ts");
const { parseMonster } = await import("../src/lib/bestiary/statblock.ts");
const { allPackSpells, getEntryDetail, searchSpells } = await import("../src/lib/content/index.ts");
const { bundledSpellRows, bundledItemRows } = await import("../src/lib/rulebook/catalog-rows.ts");
const { describeContentEntry, spellSummary } = await import("../src/lib/help/index.ts");
const { translate } = await import("../src/lib/i18n/translate.ts");
await import("../src/lib/i18n/zh-catalog.ts");
const t = Object.assign((key, vars) => translate("zh", key, vars), { locale: "zh" });
const json = name => JSON.parse(readFileSync(new URL("../src/lib/" + name + ".json", import.meta.url), "utf8"));
const zh = publicationCatalog("zh");
const han = /\p{Script=Han}/u;
assert.ok(zh);
assert.equal(publicationCatalog("en"), undefined);
const spells = json("content/reading-zh/spells");
const pages = json("rulebook/srd-5.1-zh").pages.filter(page => page.kind === "spell");
const bundled = bundledSpellRows();
assert.equal(bundled.length, 319);
const special = {
  blindnessdeafness: "blindness-deafness",
  enlargereduce: "enlarge-reduce",
  antipathysympathy: "antipathy-sympathy",
};
const key = row => row.documentSlug + ":" + row.slug;
async function checkSpell(row) {
  const original = structuredClone(row.data);
  const entry = await zh.entry("spells", row);
  assert.equal(entry.data, row.data);
  assert.deepEqual(entry.data, original);
  const data = contentReadingData(entry);
  for (const field of ["desc", "higher_level", "material", "material_specified"]) {
    if (typeof original[field] === "string" && original[field].trim()) {
      assert.match(data[field], han, row.slug + " " + field);
    }
  }
  assert.equal(entry.reading?.fields.length, spells[key(row)].fields.length, row.slug);
  const text = describeContentEntry(data, undefined, t);
  const dice = str => str.match(/\d+d\d+/gi) ?? [];
  for (const die of dice(original.desc + " " + original.higher_level)) {
    assert.ok(dice(text).includes(die), row.slug + " lost " + die);
  }
  assert.doesNotMatch(spellSummary(original, t), /\b(?:feet|ft|reaction|action|hour|minute|touch|self)\b/i, row.slug);
  return text;
}
for (const row of bundled) {
  assert.ok(pages.some(page => page.id === row.rulebook));
  await checkSpell(row);
}

const fireball = bundled.find(row => row.name === "Fireball");
const fireText = await checkSpell(fireball);
assert.match(fireText, /敏捷豁免/);
assert.match(fireText, /8d6/);
assert.match(fireText, /蝙蝠/);
assert.match(fireText, /1d6/);
for (const change of [{ source: "homebrew" }, { documentSlug: "different" }, { name: "Other" }, { slug: "unknown" }]) {
  const copy = { ...fireball, ...change };
  assert.equal(await zh.entry("spells", copy), copy);
}
const changed = { ...fireball, data: { ...fireball.data, desc: "New effect" } };
const projected = contentReadingData(await zh.entry("spells", changed));
assert.equal(projected.desc, "New effect");
assert.match(projected.higher_level, han);
const old = await zh.entry("spells", fireball);
assert.equal(contentReadingData({ ...old, data: changed.data }).desc, "New effect");
assert.equal(await zh.entry("unregistered", fireball), fireball);

const items = bundledItemRows();
assert.equal(items.length, 239);
const diceOf = str => (str.match(/\d+d\d+/gi) ?? []).map(d => d.toLowerCase());
const itemsCatalog = json("content/reading-zh/items");
for (const row of items) {
  assert.ok(itemsCatalog[key(row)], "missing bundled item reading: " + key(row));
}
for (const [kind, total] of Object.entries({
  items: 681, conditions: 15, races: 13, classes: 12, archetypes: 12, backgrounds: 1, feats: 1, monsters: 322,
})) {
  const catalog = json("content/reading-zh/" + kind);
  assert.equal(Object.keys(catalog).length, total, kind);
  let translatedAbilities = 0;
  for (const [id, record] of Object.entries(catalog)) {
    const slug = id.slice(id.indexOf(":") + 1);
    if (!hasPack && !slug.startsWith("srd:")) continue;
    const row = slug.startsWith("srd:") ? items.find(i => i.slug === slug) : getEntryDetail(kind, slug);
    assert.ok(row, id);
    assert.equal(key(row), id);
    const original = structuredClone(row.data);
    const read = await zh.entry(kind, row);
    assert.deepEqual(row.data, original, id);
    assert.equal(read.reading?.fields.length, record.fields.length, id);
    for (const field of read.reading.fields) assert.match(field.translated, han, id);
    const data = contentReadingData(read);
    if (record.fields.length) {
      const text = describeContentEntry(data, undefined, t);
      assert.match(text, han, id);
      if (kind === "items" && typeof original.desc === "string") {
        const zhDice = new Set(diceOf(text));
        for (const die of diceOf(original.desc)) assert.ok(zhDice.has(die), id + " lost " + die);
      }
      if (kind === "classes" || kind === "backgrounds") assert.match(text, /起始装备/);
      if (slug === "dragonborn") assert.match(text, /吐息武器/);
      if (slug === "the-fiend") assert.match(text, /火球术/);
      if (slug === "life-domain") assert.match(text, /2d6/);
      if (slug.endsWith("potion-of-healing")) assert.match(text, /10d4 \+ 20/);
      if (slug === "srd:deck-of-many-things") assert.match(text, /死亡化身/);
      if (slug === "deck-of-many-things") assert.doesNotMatch(text, /#### 死亡化身/);
      if (slug.endsWith("wand-of-wonder")) assert.match(text, /98-100/);
      if (slug.endsWith("bag-of-beans")) assert.match(text, /木乃伊领主/);
    }
    if (!record.printed) continue;
    const block = parseMonster(original, original.cr).printed;
    block.source = { name: row.name, document: row.document };
    const printed = readingPrinted(block, read.reading);
    for (const section of ["traits", "actions", "bonus", "reactions", "legendary"]) {
      const before = block[section] ?? [], after = printed[section] ?? [];
      assert.equal(after.length, before.length, id);
      const changed = after.filter((ability, i) => {
        assert.equal(ability.engine, before[i].engine, id);
        if (ability.desc === before[i].desc) return false;
        assert.match(ability.name, han, id);
        assert.match(ability.desc, han, id);
        // Open5e's copper-dragon-wyrmling spells "15-foot" as "1 5-foot".
        const numbers = a => (a.name + " " + a.desc).replace(/\b1 5-foot\b/g, "15-foot").match(/\d+/g);
        assert.deepEqual(numbers(ability), numbers(before[i]), id);
        return true;
      });
      assert.equal(changed.length, before.length, id + " " + section);
      assert.equal(changed.length, record.printed.translated[section]?.length ?? 0, id);
      translatedAbilities += changed.length;
    }
    if (slug === "copper-dragon-wyrmling") {
      assert.match(printed.actions.find(a => a.name.includes("吐息")).desc, /15 尺锥形/);
    }
    if (slug === "lich") {
      assert.ok(printed.traits.some(a => a.name === "施法" && a.desc.includes("律令死亡")));
      assert.ok(printed.legendary.some(a => a.name.includes("扰乱生命")));
    }
    if (slug === "goblin" || /^swarm-of-(beetles|centipedes|spiders|wasps)$/.test(slug)) {
      assert.ok(printed.actions.length);
      const [entry] = await zh.entries(kind, [row], false, true);
      assert.deepEqual(entry.data, original);
      const actions = contentReadingData(entry).actions;
      assert.equal(actions[0].desc, printed.actions[0].desc);
      assert.match(actions[0].desc, /命中/);
      if (slug === "swarm-of-centipedes") assert.match(actions[0].desc, /麻痹/);
      const edited = structuredClone(block);
      edited.actions[0].desc = "Custom attack";
      assert.equal(readingPrinted(edited, read.reading).actions[0].desc, "Custom attack");
    }
  }
  if (hasPack && kind === "monsters") assert.equal(translatedAbilities, 1472);
}

if (hasPack) {
  const pack = allPackSpells();
  const core = pack.filter(row => row.documentSlug === "wotc-srd");
  assert.equal(core.length, 319);
  for (const row of core) {
    const page = special[row.slug] ?? row.slug;
    assert.equal(bundled.find(b => b.rulebook === page)?.name, row.name);
    await checkSpell(row);
  }
  for (const [level, total] of [[0, 56], [1, 92]]) {
    const choices = [];
    for (let offset = 0; offset <= total; offset += 40) {
      choices.push(...searchSpells({ classSlug: "warlock", level, exactLevel: true, limit: 40, offset }));
    }
    assert.equal(new Set(choices.map(key)).size, total);
    assert.equal(choices.filter(s => s.documentSlug === "wotc-srd").length, 7);
    for (const row of choices) await checkSpell(row);
  }
  const hexblade = json("srd/subclasses").classes.warlock.find(c => c.name === "The Hexblade");
  for (const name of Object.values(hexblade.expanded).flat()) {
    await checkSpell(pack.find(row => row.name === name));
  }
  assert.match(await checkSpell(getEntryDetail("spells", "blindnessdeafness")), /体质豁免/);
  assert.match(await checkSpell(getEntryDetail("spells", "avoid-grievous-injury")), /重击变为普通命中/);
  assert.match(await checkSpell(getEntryDetail("spells", "eldritch-blast")), /1d10/);
}

const world = await openWorld();
try {
  world.signIn(world.owner);
  const route = await world.route("content/[kind]/[slug]");
  const list = await world.route("content/[kind]");
  async function get(locale, slug, query = "") {
    const params = { kind: "spells", ...(slug ? { slug } : {}) };
    const url = "http://test/api/content/spells" + (slug ? "/" + encodeURIComponent(slug) : "") + "?" + query;
    const res = await (slug ? route : list).GET(new Request(url, { headers: { "X-Odm-Locale": locale } }), { params: Promise.resolve(params) });
    assert.equal(res.status, 200);
    const body = await res.json();
    return slug ? body.entry : body.results.find(row => row.name === "Fireball");
  }
  const slug = hasPack ? "fireball" : fireball.slug;
  for (const locale of ["zh", "en", "ru", "zh"]) {
    const row = await get(locale, slug);
    assert.match(row.data.desc, /bright streak/i);
    const text = contentReadingData(row).desc;
    if (locale === "zh") assert.match(text, /火焰伤害/);
    if (locale === "en") assert.equal(text, row.data.desc);
    if (locale === "ru") assert.match(text, /\p{Script=Cyrillic}/u);
  }
  const raw = await get("zh", null, "q=fireball&mechanics=1");
  assert.equal(raw.reading, undefined);
  const both = await get("zh", null, "q=fireball&mechanics=1&reading=1");
  assert.deepEqual(raw.data, both.data);
  assert.match(contentReadingData(both).desc, /火焰伤害/);
} finally {
  world.close();
}
console.log("Chinese readings preserve source fields, spell dice and locale isolation. Pack present:", hasPack);
