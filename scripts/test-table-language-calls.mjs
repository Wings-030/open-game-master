// The table language reaches every model call that writes for people, and
// none that only a machine reads. Prose calls are run against a fake model
// for an Italian and an English table and the system prompt they sent is
// read back; a source scan then holds every model call site in the code to
// a classification, so a call added later has to be put on one side.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { openWorld } from "./lib/enforce-world.mjs";
import { suite } from "./lib/enforce-harness.mjs";
import { call, fakeModel, reply, settleQueue } from "./lib/enforce-narrator.mjs";

const { test, finish } = suite("test-table-language-calls");

// A stand-in embedder: every text the same vector, so the assist shortlist is
// the catalog's first entries in order, and no model is loaded from disk.
const sameVector = (texts) => Promise.resolve({ tolist: () => texts.map(() => [1, ...new Array(383).fill(0)]) });
globalThis.__odmEmbedderPromise = Promise.resolve(sameVector);
const italian = await openWorld({ gameSettings: { ttsEnabled: false, tableLanguage: "italian" } });
const english = await openWorld({ gameSettings: { ttsEnabled: false } });

const { languageDirective } = await import("../src/lib/dm/table-language-logic.ts");
const { suggestAdjudication, generateRollTable } = await import("../src/lib/dm/assist.ts");
const { suggestNpcField } = await import("../src/lib/dm/npc-suggest.ts");
const { describeOverworld } = await import("../src/lib/dm/overworld-describe.ts");
const { readClaims } = await import("../src/lib/dm/claims.ts");
const { guardOutcomes } = await import("../src/lib/dm/engine-boundary.ts");
const { runAsk } = await import("../src/lib/dm/ask.ts");
const { setHouseRules } = await import("../src/lib/db/rules.ts");
const { forgeFromNotes, askTheWorld, draftEntry } = await import("../src/lib/dm/world-ai.ts");
const { createWorldEntity } = await import("../src/lib/db/world-forge.ts");

const DIRECTIVE = languageDirective("italian");
const system = (request) => request.messages[0].content;

// Runs `fn` for each table against its own fake model and returns the
// system prompts each sent.
async function prompts(fn) {
  const out = {};
  for (const [name, world] of [["italian", italian], ["english", english]]) {
    const model = await fakeModel();
    model.pointAt(world);
    model.script(Array.from({ length: 4 }, () => reply({ text: '{"name":"request_roll","args":{},"why":"x"}' })));
    await fn(world.campaign());
    out[name] = [...model.requests, ...model.readerRequests].map(system);
    model.close();
  }
  return out;
}

const entryRefs = new Map(
  [italian, english].map((world) => [world.campaignId, createWorldEntity(world.campaignId, { typeId: "t_location", name: "Porto Grigio" }).entity.ref]),
);

await test("Prose calls carry the directive at an Italian table and read exactly as before at an English one.", async () => {
  const calls = {
    "assist suggestion": (campaign) => suggestAdjudication(campaign, "I search the room for traps", { inEncounter: false }),
    "roll table": (campaign) => generateRollTable(campaign, { prompt: "incontri al porto", rows: 3 }),
    "npc suggestion": (campaign) => suggestNpcField(campaign, { field: "trait", name: "Bruno" }),
    "overworld description": (campaign) => describeOverworld(campaign, "Una valle di nebbie e torri."),
    "WorldForge forge": (campaign) => forgeFromNotes(campaign, "Bruno, il fabbro di Porto Grigio.", ""),
    "WorldForge ask": (campaign) => askTheWorld(campaign, "Chi governa Porto Grigio?"),
    "WorldForge draft": (campaign) => draftEntry(campaign, entryRefs.get(campaign.id), ""),
  };
  for (const [label, fn] of Object.entries(calls)) {
    const sent = await prompts(fn);
    assert.ok(sent.italian.length > 0, `${label}: no call was made`);
    for (const prompt of sent.italian) {
      assert.ok(prompt.endsWith(`\n\n${DIRECTIVE}`), `${label}: no directive at the Italian table`);
    }
    for (const prompt of sent.english) {
      assert.ok(!prompt.includes("TABLE LANGUAGE"), `${label}: a directive at the English table`);
    }
    assert.deepEqual(
      sent.italian.map((prompt) => prompt.slice(0, -`\n\n${DIRECTIVE}`.length)),
      sent.english,
      `${label}: the Italian prompt is not the English one plus the directive`,
    );
  }
});

await test("The claims reader, which only a machine reads, never carries the directive.", async () => {
  const sent = await prompts((campaign) =>
    readClaims(campaign, {
      label: "test",
      text: "Tirate per l'iniziativa!",
      kinds: ["fight_start"],
      outcomes: guardOutcomes([], null, "english"),
      sheets: [],
    }),
  );
  assert.equal(sent.italian.length, 1);
  assert.ok(!sent.italian[0].includes("TABLE LANGUAGE"));
});

await test("a Chinese table stores the player and GM in Chinese without a translation call", async () => {
  const world = await openWorld({ gameSettings: { tableLanguage: "chinese", storyTranslation: true, ttsEnabled: false } });
  const hero = world.addHero({ name: "玛拉" });
  const guest = world.addUser();
  world.addHero({ name: "铁匠", user: guest });
  const second = world.addUser();
  world.addHero({ name: "守卫", user: second });
  const model = await fakeModel();
  const params = () => ({ params: Promise.resolve({ campaignId: world.campaignId }) });
  const headers = { cookie: "odm_locale=zh", "accept-language": "zh-CN", "Content-Type": "application/json" };
  const { subscribe } = await import("../src/lib/events.ts");
  const leave = [world.owner, guest].map((user) => subscribe(world.campaignId, () => {}, user.id));
  const action = "我走到门边，仔细听里面的动静。";
  const answer = "门后传来一阵轻轻的脚步声。";
  try {
    await model.pointAt(world);
    model.script([reply({ text: answer })]);
    const snapshot = await world.route("campaigns/[campaignId]");
    const page = async (user, locale = "zh") => {
      world.signIn(user);
      const response = await snapshot.GET(new Request("http://test/", { headers: { cookie: `odm_locale=${locale}` } }), params());
      assert.equal(response.status, 200);
      const data = await response.json();
      assert.equal(data.storyLanguage.reader.locale, locale);
      return data.messages;
    };
    await page(guest);
    await page(world.owner);
    const actions = await world.route("campaigns/[campaignId]/actions");
    const sent = await actions.POST(new Request("http://test/", {
      method: "POST", headers, body: JSON.stringify({ characterId: hero.id, kind: "do", content: action }),
    }), params());
    assert.equal(sent.status, 202, await sent.text());
    await settleQueue(world.campaignId);
    assert.ok(model.requests.some(({ messages }) =>
      messages.some(({ content }) => content?.includes(languageDirective("chinese"))) &&
      messages.some(({ content }) => content?.includes(action))));
    for (const user of [world.owner, guest, guest]) {
      const messages = await page(user);
      for (const content of [action, answer]) {
        const message = messages.find((row) => row.content === content);
        assert.ok(message, content);
        assert.ok(!message.original && !message.translation);
      }
    }
    assert.equal(model.translationRequests.length, 0);

    // Only a reader who explicitly switches to English needs a translation.
    const { translationsUnderWay, lineForTable } = await import("../src/lib/dm/story-translation.ts");
    const { getCampaignById } = await import("../src/lib/db/campaigns.ts");
    const { upsertNpc } = await import("../src/lib/db/npcs.ts");
    const { insertKnownLocation, setLocationHidden } = await import("../src/lib/db/locations.ts");
    const { campaignId } = world;
    upsertNpc({ campaignId, name: "黑曜密使" });
    // A hidden name that happens to occur in the prose must not be
    // identified as a proper name in the translator's instructions.
    upsertNpc({ campaignId, name: "脚步" });
    const secret = insertKnownLocation({ campaignId, name: "密使地窖" });
    setLocationHidden(campaignId, secret.id, true);
    const englishAnswer = "Soft footsteps sound behind the door.";
    model.translator((text, language) => language === "Simplified Chinese" ? "我打开门。" :
      text === answer ? englishAnswer : "I listen at the door.");
    await page(guest, "en");
    for (let i = 0; i < 400 && translationsUnderWay(world.campaignId, "en").length; i++) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    const history = await page(guest, "en");
    assert.equal(history.find((m) => m.content === answer)?.translation?.content, englishAnswer);
    const requests = model.translationRequests.length;
    assert.ok(requests > 0);
    assert.equal((await page(second, "en")).find((m) => m.content === answer)?.translation?.content, englishAnswer);
    assert.equal(model.translationRequests.length, requests, "the second English seat reads the existing translation");
    assert.equal((await page(world.owner)).find((m) => m.content === answer)?.translation, undefined);
    const translated = await lineForTable(getCampaignById(world.campaignId), guest.id, "I open the door.");
    assert.doesNotMatch(JSON.stringify(model.translationRequests), /黑曜密使|密使地窖/);
    for (const request of model.translationRequests) assert.doesNotMatch(request.messages[0].content, /脚步/);
    assert.deepEqual(translated, { content: "我打开门。", original: { content: "I open the door.", locale: "en" } });
  } finally {
    for (const unsubscribe of leave) unsubscribe();
    model.close();
  }
});

await test("switching an existing campaign english -> chinese -> english switches new GM turns without mutating history", async () => {
  const world = await openWorld({ gameSettings: { tableLanguage: "english", storyTranslation: true, ttsEnabled: false } });
  const hero = world.addHero({
    name: "Severin",
    class: "wizard",
    level: 5,
    gold: 42,
    equipment: [{ name: "Quarterstaff", qty: 1, equipped: true }, { name: "Component Pouch", qty: 1 }],
    spellcasting: { ability: "int", saveDc: 15, attackBonus: 7, slots: { 3: { max: 2, used: 0 } } },
  });
  const model = await fakeModel();
  const params = () => ({ params: Promise.resolve({ campaignId: world.campaignId }) });
  const actions = await world.route("campaigns/[campaignId]/actions");
  const settings = await world.route("campaigns/[campaignId]/settings");
  const snapshot = await world.route("campaigns/[campaignId]");
  const { ensureOpenChapter, closeChapterRow, listChaptersForSnapshot } = await import("../src/lib/db/chapters.ts");
  const { listRecentMessages } = await import("../src/lib/db/messages.ts");
  const zhHeaders = { cookie: "odm_locale=zh", "accept-language": "zh-CN", "Content-Type": "application/json" };
  const enHeaders = { "accept-language": "en-US", "Content-Type": "application/json" };
  try {
    await model.pointAt(world);
    model.translator((text) => `${"译".repeat(20)} ${text}`);
    world.signIn(world.owner);

    // Turn 1: English table (no TABLE LANGUAGE directive).
    model.script([reply({ text: "Cold mist clings to the ferry dock." })]);
    const turn1 = await actions.POST(new Request("http://test/", {
      method: "POST", headers: enHeaders, body: JSON.stringify({ characterId: hero.id, kind: "do", content: "I inspect the ferry dock." }),
    }), params());
    assert.equal(turn1.status, 202);
    await settleQueue(world.campaignId);
    assert.ok(model.requests.length > 0);
    assert.equal(model.requests[0].messages[0].content.includes("TABLE LANGUAGE"), false, "english turn carries no directive");

    const ch1 = ensureOpenChapter(world.campaignId);
    closeChapterRow(ch1.id, { title: "Ferry Crossing", summary: "Severin inspected the dock.", highlights: ["Inspected dock"], seqEnd: listRecentMessages(world.campaignId, 50).at(-1).seq });
    const historyBeforeSwitch = listRecentMessages(world.campaignId, 50).map((m) => ({ id: m.id, content: m.content }));
    const chaptersBefore = listChaptersForSnapshot(world.campaignId);
    const sheetBefore = world.sheet(hero.id);

    // Switch english -> chinese.
    const toZh = await settings.PATCH(new Request("http://test/", {
      method: "PATCH", headers: enHeaders, body: JSON.stringify({ tableLanguage: "chinese" }),
    }), params());
    assert.equal(toZh.status, 200);
    assert.equal((await toZh.json()).gameSettings.tableLanguage, "chinese");

    // Refresh as Chinese reader: 0 story_translation calls, new turn uses Chinese directive.
    const transBeforeZh = model.translationRequests.length;
    const snapZh = await (await snapshot.GET(new Request("http://test/", { headers: { cookie: "odm_locale=zh" } }), params())).json();
    assert.equal(snapZh.campaign.gameSettings.tableLanguage, "chinese");
    model.script([reply({ text: "渡口的木板在灰雾里嘎吱作响。" })]);
    const turn2 = await actions.POST(new Request("http://test/", {
      method: "POST", headers: zhHeaders, body: JSON.stringify({ characterId: hero.id, kind: "do", content: "我走向石墙后的骑士。" }),
    }), params());
    assert.equal(turn2.status, 202);
    await settleQueue(world.campaignId);
    assert.ok(model.requests.length > 0);
    assert.ok(model.requests.some(({ messages }) => messages.some(({ content }) => content?.includes(languageDirective("chinese")))));
    assert.equal(model.translationRequests.length, transBeforeZh, "no story_translation call for zh reader on chinese table");

    // Switch back chinese -> english.
    const toEn = await settings.PATCH(new Request("http://test/", {
      method: "PATCH", headers: enHeaders, body: JSON.stringify({ tableLanguage: "english" }),
    }), params());
    assert.equal(toEn.status, 200);
    assert.equal((await toEn.json()).gameSettings.tableLanguage, "english");

    model.script([reply({ text: "The chains rattle in the fog." })]);
    const turn3 = await actions.POST(new Request("http://test/", {
      method: "POST", headers: enHeaders, body: JSON.stringify({ characterId: hero.id, kind: "do", content: "I step back to the wall." }),
    }), params());
    assert.equal(turn3.status, 202);
    await settleQueue(world.campaignId);
    assert.ok(model.requests.length > 0);
    assert.equal(model.requests[0].messages[0].content.includes("TABLE LANGUAGE"), false, "english turn after switch back carries no directive");

    // Historical messages, chapter summary, hero id, equipment, gold, and spell slots are intact.
    const finalMessages = listRecentMessages(world.campaignId, 50);
    for (const saved of historyBeforeSwitch) {
      assert.equal(finalMessages.find((m) => m.id === saved.id)?.content, saved.content);
    }
    assert.ok(finalMessages.some((m) => m.content === "我走向石墙后的骑士。"));
    assert.ok(finalMessages.some((m) => m.content === "渡口的木板在灰雾里嘎吱作响。"));
    assert.deepEqual(listChaptersForSnapshot(world.campaignId), chaptersBefore);
    assert.deepEqual(world.sheet(hero.id), sheetBefore);
  } finally {
    model.close();
    world.close();
  }
});

await test("A Turkish player message reaches the narrator and both seats read it as written", async () => {
  const world = await openWorld({ gameSettings: { tableLanguage: "turkish", ttsEnabled: false } });
  const hero = world.addHero({ name: "Işıl" });
  const guest = world.addUser();
  world.addHero({ name: "Çağrı", user: guest });
  const { campaignId } = world;
  const model = await fakeModel();
  const send = (body, headers = {}) => new Request("http://test/", {
    method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
  });
  const params = (more = {}) => ({ params: Promise.resolve({ campaignId, ...more }) });
  const action = "Işıl, güçlü bir büyüyle kapıyı açıyor.";
  const answer = "Kapının ardında mavi bir ışık titreşiyor.";
  try {
    model.pointAt(world);
    model.script([reply({ text: answer })]);
    world.signIn(world.owner);
    const actions = await world.route("campaigns/[campaignId]/actions");
    const sent = await actions.POST(send({ characterId: hero.id, kind: "do", content: action }, { "X-Odm-Locale": "tr" }), params());
    assert.equal(sent.status, 202, await sent.text());
    await settleQueue(campaignId);
    assert.ok(model.requests.some((request) => request.messages.some((message) => message.content?.includes(languageDirective("turkish")))));
    assert.ok(model.requests.some((request) => request.messages.some((message) => message.content?.includes(action))));

    const threads = await world.route("campaigns/[campaignId]/side-chat");
    const threadResponse = await threads.POST(send({ kind: "dm", memberUserIds: [guest.id] }), params());
    assert.equal(threadResponse.status, 201);
    const { thread } = await threadResponse.json();
    const side = await world.route("campaigns/[campaignId]/side-chat/[threadId]/messages");
    const privateLine = "Çığlık duydun mu, Çağrı?";
    const privateSent = await side.POST(send({ content: privateLine }), params({ threadId: thread.id }));
    assert.equal(privateSent.status, 201);

    world.signIn(guest);
    const fromEnglish = new Request("http://test/", { headers: { "X-Odm-Locale": "en" } });
    const historyRoute = await world.route("campaigns/[campaignId]/messages");
    const history = await (await historyRoute.GET(fromEnglish, params())).json();
    assert.ok(history.messages.some((message) => message.content === action));
    assert.ok(history.messages.some((message) => message.content === answer));
    assert.ok(!history.messages.some((message) => message.content === privateLine));
    const inbox = await (await side.GET(fromEnglish, params({ threadId: thread.id }))).json();
    assert.ok(inbox.messages.some((message) => message.content === privateLine));
  } finally {
    model.close();
  }
});

await test("An Italian question needs no English word to reach the rules, the sheet and the archive.", async () => {
  const model = await fakeModel();
  model.pointAt(italian);
  italian.addHero({ name: "Kara", class: "fighter", level: 3 });
  setHouseRules(italian.campaignId, "## Riposo breve\nIl riposo breve dura dieci minuti e restituisce metà dei dadi vita.");
  const ask = (question, replies) => {
    model.script(replies);
    return runAsk({ campaignId: italian.campaignId, userId: italian.owner.id, question, scope: "auto" });
  };

  const rules = await ask("Come funziona il riposo breve?", [
    reply({ text: '{"answer":"Dura dieci minuti.","scope":"rules","citations":[]}' }),
  ]);
  assert.equal(rules.scope, "rules");
  const evidence = model.requests[0].messages.at(-1).content;
  assert.match(evidence, /house rules[\s\S]*Il riposo breve dura dieci minuti/, "the house rule never reached the answer");
  assert.match(evidence, /\[sheet\] Your character/, "the asker's sheet never reached the answer");
  assert.ok(model.requests[0].messages[0].content.endsWith(DIRECTIVE));

  // The archive is the model's to search: it is offered, and searched when asked.
  const recall = await ask("Cosa ci aveva promesso Marla al porto?", [
    reply({ calls: [call("search_campaign_records", { query: "promessa di Marla al porto" })] }),
    reply({ text: '{"answer":"Nulla di registrato.","scope":"story","citations":[]}' }),
  ]);
  assert.equal(recall.scope, "story");
  assert.ok(model.requests[0].tools.some((tool) => tool.function.name === "search_campaign_records"));
  assert.ok(model.requests[1].messages.some((message) => message.role === "tool"), "the search never ran");
  model.close();
});

await test("The assist's model picks from every action with each pick list's values, its pick leads the shortlist, and a pick this moment does not allow is dropped.", async () => {
  // Resting and camping share a direction; everything else shares another.
  const restful = (texts) =>
    Promise.resolve({ tolist: () => texts.map((text) => (/take rest|accampiamo/i.test(text) ? [1, 0, ...new Array(382).fill(0)] : [0, 1, ...new Array(382).fill(0)])) });
  globalThis.__odmEmbedderPromise = Promise.resolve(restful);
  globalThis.__odmAssistCatalogVectors = undefined;
  const model = await fakeModel();
  model.pointAt(italian);
  const { ADJUDICATIONS } = await import("../src/lib/dm/invoke-catalog.ts");
  const available = ADJUDICATIONS.filter((entry) => !entry.needsEncounter);
  try {
    model.script([reply({ text: '{"name":"take_rest","args":{"kind":"short"},"why":"riposano"}' })]);
    const result = await suggestAdjudication(italian.campaign(), "Ci accampiamo per la notte", { inEncounter: false });
    assert.equal(result.suggestions[0].name, "take_rest");
    assert.deepEqual(result.suggestions[0].args, { kind: "short" });
    assert.ok(result.suggestions.length <= 5);
    const offered = model.requests[0].messages.at(-1).content.split("\n").filter((line) => line.startsWith("- "));
    assert.equal(offered.length, available.length, "the model was not shown every action");
    assert.match(model.requests[0].messages.at(-1).content, /kind \(select, required: short\|long\)/, "a pick list's values were not shown");
    // A fight tool with no fight running is not trusted.
    const fightOnly = ADJUDICATIONS.find((entry) => entry.needsEncounter);
    model.script([reply({ text: JSON.stringify({ name: fightOnly.name, args: {}, why: "x" }) })]);
    const dropped = await suggestAdjudication(italian.campaign(), "Ci accampiamo per la notte", { inEncounter: false });
    assert.equal(dropped.picked, null);
    assert.equal(dropped.suggestions[0].name, "take_rest");
  } finally {
    globalThis.__odmEmbedderPromise = Promise.resolve(sameVector);
    globalThis.__odmAssistCatalogVectors = undefined;
    model.close();
  }
});

await test("An embedder that fails is logged: the model's pick still answers, and with no model the DM is told suggestions are unavailable.", async () => {
  const failing = Promise.reject(new Error("the embedding model could not be loaded"));
  failing.catch(() => {});
  globalThis.__odmEmbedderPromise = failing;
  const model = await fakeModel();
  model.pointAt(italian);
  const errors = [];
  const original = console.error;
  console.error = (...parts) => errors.push(parts.join(" "));
  try {
    const offline = await suggestAdjudication(italian.campaign(), "Cerco trappole", { inEncounter: false, useModel: false });
    assert.match(offline.error, /unavailable/);
    model.script([reply({ text: '{"name":"request_roll","args":{},"why":"cerca"}' })]);
    const picked = await suggestAdjudication(italian.campaign(), "Cerco trappole", { inEncounter: false });
    assert.deepEqual(picked.suggestions.map((entry) => entry.name), ["request_roll"]);
    // With nothing ranked, the model still picks from everything.
    const { ADJUDICATIONS } = await import("../src/lib/dm/invoke-catalog.ts");
    const offered = model.requests.at(-1).messages.at(-1).content.split("\n").filter((line) => line.startsWith("- ")).length;
    assert.equal(offered, ADJUDICATIONS.filter((entry) => !entry.needsEncounter).length);
  } finally {
    console.error = original;
    globalThis.__odmEmbedderPromise = Promise.resolve(sameVector);
    model.close();
  }
  assert.ok(errors.some((line) => line.includes("[assist] the embedder failed")), errors.join("\n"));
});

await test("A system line keeps the icon its writer stored; one written before icons were stored has none.", async () => {
  const { insertCampaignMessage, getCampaignMessage } = await import("../src/lib/db/messages.ts");
  const { allocateSeq } = await import("../src/lib/db/campaigns.ts");
  const { getDatabase } = await import("../src/lib/db/core.ts");
  const line = insertCampaignMessage({
    campaignId: italian.campaignId,
    seq: allocateSeq(italian.campaignId),
    authorType: "system",
    glyph: "cue-death",
    content: "Kara muore per le ferite.",
  });
  assert.equal(getCampaignMessage(line.id).glyph, "cue-death");
  getDatabase().prepare("UPDATE campaign_messages SET glyph = NULL WHERE id = ?").run(line.id);
  assert.equal(getCampaignMessage(line.id).glyph, undefined);
});

// ---- every call site, classified ----

const root = path.resolve(import.meta.dirname, "..");
const CALL = /\b(?:requestUtilityMessage|requestDmMessage|arcModelCall)\(/g;

// Every file under src/ that makes a model call, and how many of its calls
// write for people (they must carry the directive, through withLanguage or
// the DM's own system prompt) and how many only a machine reads.
const CLASSIFIED = {
  // The DM turn and everything that replays its conversation: the system
  // prompt is buildDmSystem's, which carries the directive.
  // Direct NPC dialogue is prose in the inherited table-language context,
  // as is the one tool-free correction of narration that slipped into English.
  "src/lib/dm/turn.ts": { prose: 5, machine: 0 },
  // The answer to a question put to the GM out of character, on the turn's
  // own prompt (turn-open.ts builds it, directive included).
  "src/lib/dm/ooc-turn.ts": { prose: 1, machine: 0 },
  // The per-turn readers' one call and its second ask (askReader), JSON the
  // server parses every time: the claims reader's claim list (claims.ts),
  // the read of an exchange for things and money changing hands (issue 1097,
  // item-claims.ts), the body-state read of a narration (who the prose
  // holds, frees or downs: npc-state-guard.ts), the read of a player's own
  // words (player-word-read.ts), and the read of the players' words for
  // whether the party parts (party-split.ts readParting; the one text it
  // keeps, the place the others go to, is the players' own words).
  "src/lib/dm/reader-call.ts": { prose: 0, machine: 2 },
  "src/lib/dm/continue-scene.ts": { prose: 1, machine: 0 },
  "src/lib/dm/renarrate.ts": { prose: 1, machine: 0 },
  "src/lib/dm/narration-guard.ts": { prose: 1, machine: 0 },
  // A delegated monster turn's narration (buildDmSystem) and its decision,
  // a JSON pick of action and target.
  "src/lib/dm/delegate.ts": { prose: 1, machine: 1 },
  // The saga's plan, the arc passes (arcModelCall: its declaration, its one
  // model call and its seven callers, the course check among them: its
  // answers are listed values, and its note is read at the table when an
  // act's recap falls back on it; one of the seven is askPlanner's, which
  // the opening act, the waypoint fill, the extension, the upgrade, the act
  // detail and the re-plot all go through) and the act recap.
  "src/lib/dm/arc.ts": { prose: 11, machine: 0 },
  // The beat judge: a yes or no and the line of play that shows it.
  "src/lib/dm/beat-judge.ts": { prose: 0, machine: 1 },
  // A recap read against the record and put right: the table reads the text
  // that comes back.
  "src/lib/dm/recap-record.ts": { prose: 1, machine: 0 },
  "src/lib/dm/ask.ts": { prose: 2, machine: 0 },
  "src/lib/dm/assist.ts": { prose: 2, machine: 0 },
  "src/lib/dm/beats.ts": { prose: 1, machine: 0 },
  // The chapter summary, and the span accounts a long chapter is condensed
  // into first (in the table's language, since the summary is built on them).
  // Written behind play since the chapter is sealed at once.
  "src/lib/dm/chapter-upkeep.ts": { prose: 2, machine: 0 },
  "src/lib/dm/compaction.ts": { prose: 2, machine: 0 },
  "src/lib/dm/lore-check.ts": { prose: 1, machine: 0 },
  "src/lib/dm/npc-suggest.ts": { prose: 1, machine: 0 },
  // The coach's reason for a pick and its drafts for the message box are
  // read by the player (issue 1410).
  "src/lib/dm/suggest.ts": { prose: 1, machine: 0 },
  // A new name, a look and a trait for something in the workshop.
  "src/lib/dm/describe-change.ts": { prose: 1, machine: 0 },
  // A drafted creature's name, look and trait, read by the GM; the picks
  // beside them are checked against the catalogue.
  "src/lib/bestiary/creature-draft.ts": { prose: 1, machine: 0 },
  "src/lib/dm/overworld-describe.ts": { prose: 1, machine: 0 },
  "src/lib/dm/recap.ts": { prose: 1, machine: 0 },
  // The Discord session recap: the players read it in their channel.
  // The session recap (its parts, the party's recap and each player's own),
  // read by the table in its own language.
  "src/lib/dm/session-recap.ts": { prose: 1, machine: 0 },
  "src/lib/dm/setup.ts": { prose: 1, machine: 0 },
  // The party backstory's draft button: a draft the players edit.
  "src/lib/dm/party-draft.ts": { prose: 1, machine: 0 },
  // The AI-drafted pregens: names, concepts and backstories the players read,
  // in a JSON shape the engine reads (src/lib/dm/pregen-draft.ts).
  "src/lib/dm/pregen-draft.ts": { prose: 1, machine: 0 },
  "src/lib/dm/world-arc.ts": { prose: 1, machine: 0 },
  // WorldForge's forge, ask and draft, through one helper.
  "src/lib/dm/world-ai.ts": { prose: 1, machine: 0 },
  // The waypoint judge: a list of step numbers.
  "src/lib/dm/waypoint-tick.ts": { prose: 0, machine: 1 },
  // The quest check at a chapter close: the numbers it answers are read by
  // code, and the job it writes down is read on the party's quest log.
  "src/lib/dm/quest-check.ts": { prose: 1, machine: 0 },
  // The image rewrite: English for an image model, never the table's language.
  "src/lib/image-english.ts": { prose: 0, machine: 1 },
  // A story message put into one player's language, or a player's line put
  // into the table's: its prompt names the language itself, which the
  // directive (write in the table's) would contradict.
  "src/lib/dm/story-translation.ts": { prose: 0, machine: 1 },
  // The rules desk has no campaign, so no table language.
  "src/lib/reference/desk.ts": { prose: 0, machine: 1 },
  // An addon's sampling request: the addon writes the whole prompt and reads
  // the reply as data (a stat block's fields, say), often for a workshop
  // import that has no table yet.
  "src/lib/addons/sampling.ts": { prose: 0, machine: 1 },
  // The next turn's rules sent ahead (src/lib/dm/turn-warmup.ts): its reply
  // is thrown away, and the rules are the turn's own, directive included.
  "src/lib/dm/turn-warmup.ts": { prose: 0, machine: 1 },
  // Test backend's test turn (src/lib/backend-trial.ts): the server only
  // checks what came back, a tool called and narration streamed; nobody
  // reads the reply.
  "src/lib/backend-trial.ts": { prose: 0, machine: 1 },
  // An adventure PDF import (src/lib/pdf-import/job.ts): each piece of the
  // book read into JSON records in the book's own words, and each creature's
  // SRD 5.1 equivalent picked from a list. Both are read by the importer,
  // and what lands keeps the book's language, not the table's.
  "src/lib/pdf-import/job.ts": { prose: 0, machine: 2 },
  // A played session written up from its recording or notes, one story
  // beat a stretch: prose the table reads in the story.
  "src/lib/session-upload/job.ts": { prose: 1, machine: 0 },
  // The routers themselves.
  "src/lib/dm/model.ts": { prose: 0, machine: 0, router: true },
};

await test("Every model call site in the code is classified, and every file with a prose call reaches the directive.", () => {
  const found = {};
  const src = path.join(root, "src");
  for (const file of fs.readdirSync(src, { recursive: true }).map((entry) => path.join(src, String(entry))).filter((entry) => /\.tsx?$/.test(entry))) {
    const source = fs.readFileSync(file, "utf8");
    const count = source.match(CALL)?.length ?? 0;
    if (count) {
      found[path.relative(root, file).split(path.sep).join("/")] = { count, source };
    }
  }
  for (const [file, { count, source }] of Object.entries(found)) {
    const entry = CLASSIFIED[file];
    assert.ok(entry, `${file} makes a model call nobody classified as prose or machine-read`);
    if (entry.router) {
      continue;
    }
    assert.equal(count, entry.prose + entry.machine, `${file} has ${count} model calls; classify the new one`);
    if (entry.prose) {
      assert.ok(
        /withLanguage\(|buildDmSystem\(|\.conversation\b/.test(source),
        `${file} writes for people but never reaches the table-language directive`,
      );
    }
  }
  for (const file of Object.keys(CLASSIFIED)) {
    assert.ok(found[file], `${file} is classified but makes no model call any more`);
  }
});

italian.close();
english.close();
finish();
