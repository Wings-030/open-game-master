// Even a mistaken GM tool call must respect what the caster actually wrote.
import { execFileSync } from "node:child_process";
import path from "node:path";
import assert from "node:assert/strict";
import { openWorld } from "./lib/enforce-world.mjs";
import { suite } from "./lib/enforce-harness.mjs";
import { combatKit } from "./lib/enforce-combat.mjs";
import { call, fakeModel, reply } from "./lib/enforce-narrator.mjs";

const { test, finish } = suite("test-chinese-play");

const world = await openWorld({ gameSettings: { tableLanguage: "chinese", ttsEnabled: false } });
const model = await fakeModel();
model.pointAt(world);
const kit = await combatKit(world);
const { findSpellByName } = await import("../src/lib/content/index.ts");
const { spellNamesAt, castAsked } = await import("../src/lib/dm/cast-asked.ts");
const { attributeSpeech, linesOf } = await import("../src/lib/dm/speech.ts");
const { activateLore } = await import("../src/lib/dm/lore-keys-logic.ts");
const { tokenize } = await import("../src/lib/dm/fusion-logic.ts");
const { planSpeech } = await import("../src/lib/tts-segments.ts");

const vex = world.addHero({
  name: "玛拉",
  class: "wizard",
  level: 5,
  maxHp: 30,
  abilities: { int: 17, dex: 14 },
  equipment: [{ name: "Dagger", qty: 1 }],
  spellcasting: {
    ability: "int",
    slots: { 1: { max: 4, used: 0 }, 2: { max: 3, used: 0 }, 3: { max: 2, used: 0 } },
    known: [],
    prepared: ["Fireball", "Burning Hands", "Thunderwave", "Lightning Bolt", "Scorching Ray", "Magic Missile", "Grease"],
    cantrips: ["Fire Bolt"],
    spellbook: ["Fireball", "Burning Hands", "Thunderwave", "Lightning Bolt", "Scorching Ray", "Magic Missile", "Grease"],
  },
});
await test("A Chinese name and its English original share one published row", () => {
  assert.ok(spellNamesAt(world.campaign(), "Fireball").includes("火球术"));
  if (world.hasPack) {
    for (const [local, original] of [["火球术", "Fireball"], ["猎人印记", "Hunter's Mark"], ["火焰箭", "Fire Bolt"]]) {
      assert.equal(findSpellByName(local)?.slug, findSpellByName(original).slug);
    }
  }
});

await test("The reader names the ally and the engine needs a unique sheet", async () => {
  const { readCastAsked } = await import("../src/lib/dm/cast-asked.ts");
  const { aimedAt } = await import("../src/lib/dm/cast-asked-logic.ts");
  const ally = { kind: "ally", id: "a", name: "小白" };
  model.castAsked([{ casts: true, on: "小白" }]);
  const reading = await readCastAsked(world.campaign(), { caster: vex.name, spell: "Bless" }, [{ content: "我对小白施放祝福术。" }], [ally.name]);
  assert.equal(reading?.casts, true);
  assert.equal(aimedAt(reading.on, vex, [ally], [], "chinese")?.id, ally.id);
  assert.equal(aimedAt(reading.on, vex, [ally, { ...ally, id: "b" }], [], "chinese"), null);
});

await test("A place is neither an NPC witness nor two glossary names", async () => {
  const { detectWitnesses } = await import("../src/lib/dm/witness-logic.ts");
  const { namesIn } = await import("../src/lib/story-translation-logic.ts");
  const text = "我去银月城找铁匠。";
  assert.deepEqual(detectWitnesses(text, [{ name: "银月" }, { name: "艾莉希娅", aliases: ["铁匠"] }], ["银月城"]), ["艾莉希娅"]);
  assert.deepEqual(namesIn(text, ["银月", "银月城", "铁匠"]), ["银月城", "铁匠"]);
});

await test("Two-character words survive the memory ranker", () => {
  assert.ok(tokenize("那把钥匙藏在哪儿？", "chinese").includes("钥匙"));
});

await test("The longer place wins, and a two-character alias still activates its entry", () => {
  const entries = ["银月", "银月城", "艾莉希娅"].map((title, i) => ({ id: String(i), title, aliases: i === 2 ? ["铁匠"] : [], priority: "normal", pinned: false, body: "" }));
  const text = { newest: "我去银月城找铁匠。", scene: "", recent: "" };
  assert.deepEqual(activateLore({ entries, text }).keyed.map(({ id }) => id), ["1", "2"]);
});

for (const [text, line, how] of [["铁匠低声说：“钥匙在酒馆。”", "钥匙在酒馆。", "whisper"], ["铁匠大喊：「快走！」", "快走！", "shout"]]) {
  await test(text, () => {
    const speaker = { kind: "npc", id: "smith", name: "铁匠" };
    const lines = linesOf(attributeSpeech(text, [speaker], { englishPronouns: false }));
    assert.equal(lines[0]?.speaker.id, speaker.id);
    const plan = planSpeech(text, { narratorVoice: "af_heart", cast: [{ name: speaker.name, voiceId: "bf_emma", speed: 1 }], lines, language: "chinese" });
    assert.ok(plan.some((part) => part.voice === "bf_emma" && part.text === line && part.how === how), JSON.stringify(plan));
  });
}

for (const [content, casts, reader] of [
  ["我施放火球术。", true, true],
  ["我不施放火球术。", false, true],
  ["我可以施放火球术吗？", false, true],
  ["我能施放火球术吗？", false, true],
  ["如果我施放火球术会怎样？", false, true],
  ["我不施放Fireball。", false, true],
  ["我没施放火球术。", false, true],
  ["如果敌人靠近，我施放火球术。", false, false],
  ["我昨天施放过火球术。", false, false],
  ["我对玛拉说：‘不要施放火球术。’", false, false],
  ["我不施放火球术，改用火焰箭。", false, true],
]) {
  await test(content, async () => {
    model.castAsked([{ casts: reader }]);
    assert.equal(await castAsked(world.campaign(), { caster: vex.name, spell: "Fireball" }, [{ content }], []), casts);
    if (!casts && reader) assert.equal(model.castAskedRequests.length, 0);
  });
}

for (const [line, spend, spell, reading = true] of [
  ["我不施放火球术。", 0, "Fireball"],
  ["我可以施放火球术吗？", 0, "Fireball"],
  ["我施放火球术。", 0, "Fireball"],
  ["如果它冲过来，我施放火球术。", 0, "Fireball", false],
  ["我昨天施放过火球术。", 0, "Fireball", false],
  ["我向 (10,5) 施放火球术。", 1, world.hasPack ? "火球术" : "Fireball"],
]) {
  await test("A model calls aoe_damage after " + line, async () => {
    await kit.endFight();
    await kit.fight(1);
    const [foe] = world.enemies();
    kit.setEnemy(foe.id, { maxHp: 200, currentHp: 200 });
    kit.place(vex.id, 2, 5);
    kit.place(foe.id, 10, 5);
    kit.giveTurn(vex.id);
    const used = () => world.sheet(vex.id).spellcasting.slots[3].used;
    const before = used();
    // The GM even invents a point for a player who supplied none.
    const point = { atX: 10, atY: 5 };
    model.words([{ acts: true, holds: false }]);
    model.castAsked([{ casts: reading }]);
    model.script([
      reply({ calls: [call("aoe_damage", { casterCharacterId: vex.id, spell, level: 3, ...point })] }),
      reply({ text: spend ? "火光照亮了荒野。" : "玛拉停下脚步，等待下一步指示。" }),
    ]);
    await model.turn(world, line, vex.id, vex.userId);
    const tools = model.requests.flatMap((request) => request.messages.filter((m) => m.role === "tool").map((m) => JSON.parse(m.content)));
    assert.equal(used() - before, spend, JSON.stringify(tools).slice(0, 500));
    assert.equal(world.enemies()[0].currentHp < 200, Boolean(spend));
    if (line === "我施放火球术。") assert.match(JSON.stringify(tools), /where to place/);
    assert.ok(tools.some((result) => Boolean(result.error) === !spend), JSON.stringify(tools));
  });
}

for (const line of ["我不施放火球术，改用火焰箭。", "我施放 Fire Bolt。"]) {
  await test("The cantrip resolves without a third-level slot: " + line, async () => {
    await kit.endFight();
    await kit.fight(1);
    const [foe] = world.enemies();
    kit.place(vex.id, 2, 5);
    kit.place(foe.id, 10, 5);
    kit.giveTurn(vex.id);
    model.words([{ acts: true, holds: false }]);
    model.castAsked([{ casts: true, on: foe.displayName }]);
    model.script([
      reply({ calls: [call("pc_attack", { characterId: vex.id, targetEnemyId: foe.id, spell: "Fire Bolt" })] }),
      reply({ text: "一道火光掠过战场。" }),
    ]);
    await model.turn(world, line, vex.id, vex.userId);
    const results = model.requests.flatMap(({ messages }) => messages.filter((m) => m.role === "tool").map((m) => JSON.parse(m.content)));
    assert.ok(results.some((result) => !result.error && JSON.stringify(result).includes("Fire Bolt")), JSON.stringify(results).slice(0, 400));
    assert.equal(world.sheet(vex.id).spellcasting.slots[3].used, 1);
  });
}

await test("Short names of later villains and locations stay out of quest teasers", async () => {
  const { spoilerTerms } = await import("../src/lib/dm/arc-logic.ts");
  const plan = { antagonist: "暗影", sketches: [{ act: 2, place: "迷雾塔", boss: { name: "幽兰" } }] };
  assert.deepEqual(spoilerTerms(plan, "幽兰曾在这里停留。"), ["暗影", "迷雾塔"]);
});

await test("Known names belong to this roster, and matching is unique", async () => {
  const { getNpcByName, npcNamedIn, upsertNpc, renameNpc, deleteNpc } = await import("../src/lib/db/npcs.ts");
  const { castForSeat, noteNamesHeard } = await import("../src/lib/dm/cast.ts");
  const campaignId = world.campaignId;
  const npc = upsertNpc({ campaignId, name: "艾莉希娅" });
  const other = upsertNpc({ campaignId, name: "银月" });
  const publicIds = () => castForSeat(campaignId, false).map(({ id }) => id);
  noteNamesHeard(campaignId, "我去银月城。");
  assert.ok(!publicIds().includes(other.id));
  noteNamesHeard(campaignId, "艾莉希娅低声说：“别出声。”", [{ line: "别出声。", speaker: { kind: "npc", id: npc.id, name: npc.name } }]);
  assert.ok(publicIds().includes(npc.id));
  renameNpc(npc.id, "阿黛尔", ["铁匠"]);
  assert.equal(getNpcByName(campaignId, "铁匠")?.id, npc.id);
  assert.equal(getNpcByName(campaignId, npc.name), null);
  assert.equal(getNpcByName("elsewhere", "铁匠"), null);
  assert.equal(deleteNpc(npc.id), true);
  assert.equal(getNpcByName(campaignId, "铁匠"), null);
  const twins = [npc, { ...npc, id: "second" }];
  assert.equal(npcNamedIn(twins, npc.name)?.id, undefined);
  assert.equal(npcNamedIn(twins.slice(0, 1), npc.name)?.id, npc.id);
});

await test("Homebrew precedes translation, and two active candidates never pick the last slug", async () => {
  const { publishedSpellNamed } = await import("../src/lib/content/spell-table-names.ts");
  const { createHomebrew } = await import("../src/lib/db/homebrew.ts");
  const brew = createHomebrew(world.owner.id, { kind: "spell", name: "火球术", data: { level: 1 } });
  assert.equal(findSpellByName("火球术", world.owner.id)?.slug, "homebrew:" + brew.id);
  assert.equal(findSpellByName("火球术")?.slug, world.hasPack ? "fireball" : undefined);
  assert.equal(publishedSpellNamed("猎人印记", () => [{ slug: "hunter-s-mark" }, { slug: "hunters-mark" }]), null);
});

await test("A new process reads the spent slot, campaign and old scene from a restored snapshot", async () => {
  const { getDatabase } = await import("../src/lib/db/core.ts");
  const { allocateSeq } = await import("../src/lib/db/campaigns.ts");
  const { insertCampaignMessage } = await import("../src/lib/db/messages.ts");
  const { ensureOpenChapter, closeChapterRow } = await import("../src/lib/db/chapters.ts");
  const { indexChapter } = await import("../src/lib/dm/memory-index.ts");
  const { upsertNpc, rememberNpcAlias } = await import("../src/lib/db/npcs.ts");
  const campaignId = world.campaignId;
  const smith = upsertNpc({ campaignId, name: "阿黛尔" });
  rememberNpcAlias(smith.id, "铁匠");
  const clue = "铁匠把钥匙藏在酒馆地下室。";
  // A competing chapter keeps a constant vector or a first-row answer
  // from passing for a successful recall.
  const previous = ensureOpenChapter(campaignId);
  const end = allocateSeq(campaignId);
  insertCampaignMessage({ campaignId, seq: end, authorType: "dm", content: "风暴逼近港口。" });
  closeChapterRow(previous.id, { title: "风暴", summary: "风暴逼近港口。", highlights: [], seqEnd: end });
  globalThis.__odmEmbedderPromise = Promise.resolve(async (texts) => ({
    tolist: () => texts.map((text) => Array.from({ length: 384 }, (_, i) => Number(i === (text.includes("钥匙") ? 0 : 1)))),
  }));
  await indexChapter(campaignId, previous.id);
  const chapter = ensureOpenChapter(campaignId);
  const seq = allocateSeq(campaignId);
  insertCampaignMessage({ campaignId, seq, authorType: "dm", content: clue });
  closeChapterRow(chapter.id, { title: "酒馆", summary: clue, highlights: [], seqEnd: seq });
  await indexChapter(campaignId, chapter.id);
  ensureOpenChapter(campaignId);
  const snapshot = path.join(world.dir, "restored.sqlite");
  getDatabase().prepare("VACUUM INTO ?").run(snapshot);
  execFileSync(process.execPath, [path.join(import.meta.dirname, "lib/check-chinese-restore.mjs"),
    campaignId, vex.id, chapter.id, clue], { env: { ...process.env, SQLITE_DB_PATH: snapshot }, stdio: ["ignore", "pipe", "inherit"] });
});

model.close();
await finish();
