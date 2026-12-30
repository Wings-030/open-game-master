// Read the public cards, then join and seat a hero through the real routes.
// The language of the preview must not make its way into an English save.
import assert from "node:assert/strict";
import { openWorld } from "./lib/enforce-world.mjs";

const world = await openWorld({ gameSettings: { voice: { enabled: false } } });
const { getCampaignById } = await import("../src/lib/db/campaigns.ts");
const { breakDown } = await import("../src/lib/dm/calendar.ts");
const { PREGENS, pregenById, pregenSummaries } = await import("../src/lib/starter/pregens.ts");
const { starterSeedFor, STARTER_ONE_SHOT } = await import("../src/lib/starter/one-shot.ts");
const { DM_STATUS_PHRASES, dmStatusPhrase } = await import("../src/app/campaigns/[campaignId]/dmStatusPhrases.ts");
const { isCompositionKey } = await import("../src/lib/composition-key.ts");
const { translate } = await import("../src/lib/i18n/translate.ts");
const han = /\p{Script=Han}/u;

function request(path, body, locale = "zh") {
  return new Request(`http://localhost/api/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "X-Odm-Locale": locale, "Accept-Language": "en", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

try {
  world.signIn(world.owner);
  const library = await world.route("characters/import");
  for (const [body, words] of [
    [{ kind: "other" }, /角色文件/],
    [{ kind: "odm.character", version: 42 }, /版本.*42/],
  ]) {
    const invalid = await library.POST(request("characters/import", body));
    assert.equal(invalid.status, 400);
    assert.match((await invalid.json()).error, words);
  }
  const voice = await world.route("campaigns/[campaignId]/voice/mesh/join");
  const unavailable = await voice.POST(request("voice/mesh/join", {}), {
    params: Promise.resolve({ campaignId: world.campaignId }),
  });
  assert.equal(unavailable.status, 403);
  assert.match((await unavailable.json()).error, /语音聊天/);
  const starter = await world.route("starter");
  const preview = await (await starter.GET(request("starter"))).json();
  assert.deepEqual(Object.keys(preview.oneShot).sort(), ["description", "id", "tagline", "title"]);
  assert.equal(preview.oneShot.title, "髓骨渡口的沉默之钟");
  assert.equal(preview.oneShot.title, translate("zh", STARTER_ONE_SHOT.title));
  assert.match(preview.oneShot.tagline, han);
  assert.match(preview.oneShot.description, /黄昏/);
  assert.doesNotMatch(JSON.stringify(preview), /食尸鬼|阿尔多|Aldo|ghoul/);
  assert.match(starterSeedFor("zh").outline, /食尸鬼/);
  assert.match(starterSeedFor("zh").theme, han);
  assert.equal(preview.pregens.length, 4);
  for (const hero of PREGENS) {
    const card = preview.pregens.find((p) => p.id === hero.id);
    assert.deepEqual(Object.keys(card).sort(), ["blurb", "class", "id", "name", "race", "tagline"]);
    assert.equal(card.name, hero.sheet.name);
    assert.match(card.tagline, han);
    assert.match(card.blurb, han);
    const { backstory, ...stats } = pregenById(hero.id, "zh").sheet;
    assert.match(backstory, han);
    assert.deepEqual({ ...stats, backstory: hero.sheet.backstory }, hero.sheet);
  }
  // Switching away from Chinese must restore both the public cards and
  // the stored premise. Only French and Turkish have their own starter saves.
  for (const locale of ["en", "fr", "es", "de", "tr", "ru"]) {
    const language = locale === "fr" || locale === "tr" ? locale : "en";
    const seed = starterSeedFor(language);
    const other = await (await starter.GET(request("starter", undefined, locale))).json();
    assert.equal(other.oneShot.title, seed.title, locale);
    assert.deepEqual(other.pregens, pregenSummaries(language), locale);
    assert.doesNotMatch(JSON.stringify(other), han, locale);
    const started = await starter.POST(request("starter", { solo: false }, locale));
    assert.equal(started.status, 201, locale);
    const saved = getCampaignById((await started.json()).campaign.id);
    for (const key of ["title", "description", "theme"]) assert.equal(saved[key], seed[key], locale);
    assert.equal(saved.dmOutline, seed.outline, locale);
  }
  const created = await starter.POST(request("starter", { solo: false }));
  const { campaign } = await created.json();
  assert.equal(created.status, 201);
  assert.ok(!("dmOutline" in campaign));
  const stored = getCampaignById(campaign.id);
  assert.equal(stored.gameSettings.tableLanguage, "english");
  for (const key of ["title", "description", "theme"]) assert.equal(stored[key], STARTER_ONE_SHOT[key]);
  assert.equal(stored.dmOutline, STARTER_ONE_SHOT.outline);
  assert.equal(breakDown(stored.clock.calendar, stored.clock.instant).hour, 18);

  const register = await world.route("auth/register");
  const invalid = await register.POST(request("auth/register", { username: "ab", password: "short" }));
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).error, /用户名/);
  const join = await world.route("campaigns/join");
  const pick = await world.route("campaigns/[campaignId]/sheet/pregen");
  const confirm = await world.route("campaigns/[campaignId]/sheet/preview");
  const params = Promise.resolve({ campaignId: campaign.id });
  for (const hero of PREGENS) {
    world.signIn(world.addUser());
    const bad = await join.POST(request("campaigns/join", { inviteCode: "!" }));
    assert.equal(bad.status, 400);
    assert.match((await bad.json()).error, /房间代码/);
    const joined = await join.POST(request("campaigns/join", { inviteCode: stored.inviteCode }));
    assert.equal(joined.status, 200);
    assert.equal((await joined.json()).campaign.title, stored.title);
    const checked = await confirm.POST(request("sheet/preview", { pregenId: hero.id }), { params });
    assert.equal((await checked.json()).preview.ok, true);
    const seated = await pick.POST(request("sheet/pregen", { id: hero.id }), { params });
    const { sheet } = await seated.json();
    assert.equal(seated.status, 201);
    for (const key of ["name", "race", "class", "abilities", "maxHp", "backstory"]) {
      assert.deepEqual(sheet[key], hero.sheet[key], hero.id + " " + key);
    }
  }

  for (const [status, pool] of Object.entries(DM_STATUS_PHRASES)) {
    const seen = new Set();
    for (let i = 0; i < 512 && seen.size < pool.length; i++) {
      const key = String(i);
      const original = dmStatusPhrase("en", status, key);
      const phrase = dmStatusPhrase("zh", status, key);
      assert.match(phrase, han, original);
      assert.equal(phrase, translate("zh", original));
      seen.add(original);
    }
    assert.deepEqual(seen, new Set(pool));
  }
  assert.equal(dmStatusPhrase("zh", "idle", "1"), "");
  assert.ok(isCompositionKey({ isComposing: true, keyCode: 13 }));
  assert.ok(isCompositionKey({ isComposing: false, keyCode: 229 }));
  assert.ok(!isCompositionKey({ isComposing: false, keyCode: 13 }));
  console.log("Chinese onboarding: public preview, English save, four seats and all GM status phrases passed.");
} finally {
  world.close();
}
