// A fresh process, using only the isolated snapshot and its inherited test key.
import assert from "node:assert/strict";
import { register } from "node:module";

register("./register-alias.mjs", import.meta.url);
const [campaignId, heroId, chapterId, clue] = process.argv.slice(2);
const load = (file) => import("../../src/lib/" + file + ".ts");
const { getCampaignById, updateGameSettings } = await load("db/campaigns");
const { getSheetById } = await load("db/sheets");
const { getChapter, getOpenChapter } = await load("db/chapters");
const { handleRecallStory } = await load("dm/recall");
const { searchScenes } = await load("dm/memory-index");
const campaign = getCampaignById(campaignId);
assert.equal(campaign.gameSettings.tableLanguage, "chinese");
assert.equal(getSheetById(heroId).spellcasting.slots[3].used, 1);
const saved = getChapter(chapterId);
assert.equal(saved.summary, clue);
assert.equal(getOpenChapter(campaignId).index, saved.index + 1);
globalThis.__odmEmbedderPromise = Promise.resolve(async (texts) => ({ tolist: () => texts.map(() => [1, ...new Array(383).fill(0)]) }));
const [hit] = await searchScenes(campaignId, "那件东西放在哪里？");
assert.ok(hit.similarity > 0.99);
assert.equal(hit.chapterIndex, saved.index);
assert.ok(hit.text.includes(clue));
assert.ok(hit.witnesses.includes("阿黛尔"), JSON.stringify(hit.witnesses));
globalThis.__odmEmbedderPromise = Promise.resolve(async () => { throw new Error("offline"); });
const failures = [];
const original = console.error;
console.error = (tag) => failures.push(tag);
const result = await handleRecallStory(campaign, JSON.stringify({ query: "那把钥匙藏在哪儿？" }));
console.error = original;
assert.ok(failures.some((tag) => tag.includes("embedding failed")));
assert.equal(result.scenes[0]?.chapter, saved.index);
assert.ok(result.scenes[0].transcript.includes(clue));

// Changing the table language affects future play, never the stored scene.
const hero = getSheetById(heroId);
for (const tableLanguage of ["english", "chinese", "english"]) {
  updateGameSettings(campaignId, { tableLanguage });
  assert.equal(getCampaignById(campaignId).gameSettings.tableLanguage, tableLanguage);
  assert.equal(getChapter(chapterId).summary, clue);
  const reloaded = getSheetById(heroId);
  assert.equal(reloaded.id, hero.id);
  assert.deepEqual(reloaded.equipment, hero.equipment);
  assert.deepEqual(reloaded.spellcasting, hero.spellcasting);
}
