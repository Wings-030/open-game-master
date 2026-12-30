// The Chinese names are a view over the same maps. In particular a player
// can name a placed prop "Barrel" without making it a translated catalogue entry.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("./lib/register-alias.mjs", import.meta.url);
await import("../src/lib/i18n/zh-catalog.ts");
const { translate, translateContext, translatePlural } = await import("../src/lib/i18n/translate.ts");
const { groupStamps, catalogueLabel, materialChoices, setLabel } = await import("../src/app/campaigns/[campaignId]/mapCatalogue.ts");
const { emptyObjects, listObjects, objectKindLabel } = await import("../src/lib/battlemap/objects.ts");
const { parseCharacterBundle, MAX_BUNDLE_BYTES } = await import("../src/lib/character-bundle.ts");
const { DICE_HAND_HINTS, ROLL_GROUP_HINTS } = await import("../src/lib/dice/dice-choice-words.ts");
const { beatCadence } = await import("../src/lib/dm/beat-cadence.ts");
const { COMPANY_LABEL, JOB_LABELS, SIZE_LABELS } = await import("../src/lib/worldforge/company.ts");
const { readReward } = await import("../src/lib/dm/quest-reward-logic.ts");
const reader = (locale) => Object.assign((key, vars) => translate(locale, key, vars), { locale });
const t = reader("zh");
const tp = (one, many, vars) => translatePlural("zh", one, many, vars);
const manifest = (dir) => JSON.parse(readFileSync(new URL(`../public/assets/${dir}/manifest.json`, import.meta.url), "utf8"));
const { objects } = manifest("props");
const tiles = Object.values(manifest("tiles").tiles);
const han = /\p{Script=Han}/u;

assert.equal(t(COMPANY_LABEL), "常规编队");
for (const label of Object.values(JOB_LABELS)) assert.match(t(label, { context: "workshop.company.job" }), han);
for (const label of Object.values(SIZE_LABELS)) assert.match(t(label, { context: "workshop.company.size" }), han);
assert.equal(t("Line", { context: "workshop.company.job" }), "前排");
assert.equal(t("Line", { context: "map.tool" }), "直线");
assert.equal(t("Line"), "线形");
assert.equal(t("Paid", { context: "quest pay" }), "已支付");
// The example is also valid input: dropping "each" would split one
// purse across the party, instead of promising the full sum to each hero.
assert.deepEqual(readReward(t("50 gp each from Mira")), { copper: 5000, each: true, from: "米拉" });

// "Log" is timber here, not the journal. "Light" is a lamp, not an armour
// weight. A missing map translation must never borrow either generic sense.
for (const locale of ["en", "fr", "es", "de", "tr", "ru"]) {
  if (locale !== "en") await import(`../src/lib/i18n/${locale}-catalog.ts`);
  const other = reader(locale);
  assert.equal(objectKindLabel("lights", locale), translateContext(locale, "Light", "map.object"), locale);
  assert.equal(catalogueLabel(other, "Log"), translateContext(locale, "Log", "map.catalogue"), locale);
  for (const entry of [...objects, ...tiles]) {
    assert.equal(catalogueLabel(other, entry.label), translateContext(locale, entry.label, "map.catalogue"), entry.id);
  }
  const logs = groupStamps(objects, [], "Log", other).flatMap((group) => group.objects);
  assert.ok(logs.some((item) => item.label === "Log"), locale);
  assert.deepEqual(groupStamps(objects, [], "木桶", other), [], locale);
  assert.deepEqual(materialChoices(tiles, ".", null, "cave", "花岗岩", other), [], locale);
}
assert.equal(catalogueLabel(t, "Log"), "原木");
assert.equal(objectKindLabel("lights", "zh"), "光源");
for (const entry of [...objects, ...tiles]) {
  assert.match(catalogueLabel(t, entry.label), han, entry.id);
}
for (const set of new Set(objects.flatMap((item) => item.sets))) {
  assert.match(catalogueLabel(t, setLabel(set)), han, set);
}
const ids = (query) => groupStamps(objects, [], query, t).flatMap((group) => group.objects.map((item) => item.id));
assert.ok(ids("木桶").includes("barrel"));
assert.ok(ids("barrel").includes("barrel"));
assert.equal(groupStamps(objects, [], "酒馆", t).find((group) => group.set === "tavern")?.label, "酒馆");
assert.equal(objects.find((item) => item.id === "barrel").label, "Barrel");
for (const word of ["花岗岩", "granite", "flagstone-granite"]) {
  const matches = materialChoices(tiles, ".", null, "cave", word, t).flatMap((group) => group.tiles);
  assert.ok(matches.some((tile) => tile.id === "flagstone-granite"), word);
  assert.ok(matches.every((tile) => tile.category === "floor"));
}
const placed = {
  ...emptyObjects(),
  labels: [{ x: 1, y: 2, text: "Light", dmOnly: true, ref: { kind: "lore", id: "l" } }],
  props: [{ x: 2, y: 3, kind: "prop", name: "Barrel" }],
  lights: [{ x: 4, y: 6, brightRadius: 2, dimRadius: 4 }],
  doors: { "2,1": "locked" },
  zones: [{ x0: 1, y0: 1, x1: 2, y1: 3, kind: "light", ambient: "dim" }],
  drawings: [{ id: "a", kind: "arrow", tone: "gold", points: [{ x: 1, y: 2 }, { x: 3, y: 4 }], dmOnly: false }],
};
const en = listObjects(placed);
const zh = listObjects(placed, t);
assert.deepEqual(zh.map(({ ref, dmOnly }) => [ref, dmOnly]), en.map(({ ref, dmOnly }) => [ref, dmOnly]));
assert.deepEqual(zh.slice(0, 2).map((row) => row.name), ["Light", "Barrel"]);
assert.equal(en[2].name, "Light 10 ft");
assert.match(zh[2].name, /光源.*10 尺/);
assert.match(zh[2].detail, /20 尺/);
for (const row of zh) assert.match(row.detail, han);
for (const row of zh.slice(2)) assert.match(row.name, han);
assert.deepEqual(listObjects(placed), en);

const oversized = parseCharacterBundle({}, MAX_BUNDLE_BYTES + 1, t);
assert.equal(oversized.status, 413);
assert.match(oversized.error, /超过.*12 MB/);
assert.equal(parseCharacterBundle({}, 2, t).status, 400);

const activity = { messages: [], rolls: [{ createdAt: "t1" }, { createdAt: "t2" }], threshold: { messages: 1, rolls: 1 }, now: "t3" };
assert.match(beatCadence({ ...activity, tp }).reason, /掷骰 2 次/);
assert.match(beatCadence(activity).reason, /^2 rolls/);
assert.match(beatCadence({ ...activity, rolls: [], messages: [{ authorType: "player", createdAt: "t1" }], tp }).reason, /行动 1 次/);
for (const line of [
  ...Object.values(DICE_HAND_HINTS),
  ...Object.values(ROLL_GROUP_HINTS),
  "Voice chat is switched off on this server.",
  "Voice chat is switched off for this campaign.",
  "Connection dropped, reconnecting",
  "The connection idled too long and the call let you go. Join again.",
  "That turn is waiting on dice. Submit the roll to continue.",
  "Could not load the campaign.",
  "The party acts together",
  "Checking the new order",
  "Character file is not valid JSON.",
  "The party lead has muted you at this table.",
]) assert.match(t(line), han, line);
console.log("Chinese table UI: bilingual map search, object identity, reminders and connection errors passed.");
