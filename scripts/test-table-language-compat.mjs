// Client/server compatibility rules for Simplified Chinese table & server
// language (Phase E): picker visibility while capabilities load, preventing
// older hosts from ever receiving "chinese" (via setup auto-fill, personal
// defaults, or form submission), preserving an already-saved "chinese" value
// while capabilities are loading, and safe handling of unknown enum values.
import assert from "node:assert/strict";
import { register } from "node:module";

register("./lib/register-alias.mjs", import.meta.url);

const {
  hostAcceptsTableLanguage,
  sanitizeTableLanguageForHost,
  suggestSetupLanguage,
  tableLanguageForAdminSave,
  tableLanguageLabel,
  visibleTableLanguages,
} = await import("../src/lib/language/table-language-compat-logic.ts");
const { welcomePatch } = await import("../src/lib/setup/patches.ts");
const { draftFromConfig } = await import("../src/app/setup/draft.ts");
const { DEFAULT_DRAFT } = await import("../src/app/create-campaign/draft.ts");
const { withCapabilities } = await import("../src/app/create-campaign/capabilities.ts");
const { TABLE_LANGUAGES } = await import("../src/lib/schemas/game-settings-options.ts");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`ok: ${name}`);
}

const OLD_HOST_NO_FEATURES = { features: undefined };
const OLD_HOST_WITH_TURKISH = { features: { turkishTableLanguage: true } };
const NEW_HOST = { features: { turkishTableLanguage: true, chineseTableLanguage: true } };

test("hostAcceptsTableLanguage withholds chinese until positively confirmed, without changing older languages", () => {
  assert.equal(hostAcceptsTableLanguage(null, "chinese"), false);
  assert.equal(hostAcceptsTableLanguage(OLD_HOST_NO_FEATURES, "chinese"), false);
  assert.equal(hostAcceptsTableLanguage(OLD_HOST_WITH_TURKISH, "chinese"), false);
  assert.equal(hostAcceptsTableLanguage(NEW_HOST, "chinese"), true);

  // Turkish keeps the existing hostOffers semantics (null offers, absent flag hides).
  assert.equal(hostAcceptsTableLanguage(null, "turkish"), true);
  assert.equal(hostAcceptsTableLanguage(OLD_HOST_NO_FEATURES, "turkish"), false);
  assert.equal(hostAcceptsTableLanguage(OLD_HOST_WITH_TURKISH, "turkish"), true);

  // The original 15 languages are accepted everywhere.
  for (const lang of TABLE_LANGUAGES.filter((l) => l !== "chinese" && l !== "turkish")) {
    assert.equal(hostAcceptsTableLanguage(null, lang), true, lang);
    assert.equal(hostAcceptsTableLanguage(OLD_HOST_NO_FEATURES, lang), true, lang);
  }
});

test("visibleTableLanguages hides chinese while loading or on old hosts, but keeps an already-saved chinese value", () => {
  assert.equal(visibleTableLanguages(null, "english").includes("chinese"), false);
  assert.equal(visibleTableLanguages(OLD_HOST_WITH_TURKISH, "english").includes("chinese"), false);
  assert.equal(visibleTableLanguages(OLD_HOST_WITH_TURKISH, "english").length, 16);

  // Already saved on a new host, capabilities still loading: never hide or overwrite it.
  assert.equal(visibleTableLanguages(null, "chinese").includes("chinese"), true);
  assert.equal(visibleTableLanguages(NEW_HOST, "english").includes("chinese"), true);
  assert.equal(visibleTableLanguages(NEW_HOST, "english").length, 17);
});

test("sanitizeTableLanguageForHost and tableLanguageForAdminSave never leak chinese to an old or unconfirmed host", () => {
  assert.equal(sanitizeTableLanguageForHost("chinese", null), "english");
  assert.equal(sanitizeTableLanguageForHost("chinese", OLD_HOST_WITH_TURKISH), "english");
  assert.equal(sanitizeTableLanguageForHost("chinese", OLD_HOST_WITH_TURKISH, "french"), "french");
  assert.equal(sanitizeTableLanguageForHost("chinese", NEW_HOST), "chinese");
  assert.equal(sanitizeTableLanguageForHost("french", OLD_HOST_WITH_TURKISH), "french");

  assert.equal(tableLanguageForAdminSave(undefined, NEW_HOST), undefined);
  assert.equal(tableLanguageForAdminSave("chinese", null), undefined);
  assert.equal(tableLanguageForAdminSave("chinese", OLD_HOST_WITH_TURKISH), undefined);
  assert.equal(tableLanguageForAdminSave("chinese", NEW_HOST), "chinese");
  assert.equal(tableLanguageForAdminSave("french", OLD_HOST_WITH_TURKISH), "french");
});

test("setup wizard suggests chinese only on first run when host confirms it, and never overwrites an existing setup", () => {
  // Fresh server on English, Chinese browser, before capabilities arrive: stays english.
  assert.equal(
    suggestSetupLanguage({
      firstRun: true,
      savedLanguage: "english",
      currentLanguage: "english",
      touched: false,
      browserTag: "zh-CN",
      capabilities: null,
    }),
    "english",
  );
  // Old host without chineseTableLanguage: stays english.
  assert.equal(
    suggestSetupLanguage({
      firstRun: true,
      savedLanguage: "english",
      currentLanguage: "english",
      touched: false,
      browserTag: "zh-CN",
      capabilities: OLD_HOST_WITH_TURKISH,
    }),
    "english",
  );
  // New host confirms chineseTableLanguage while still on Welcome and untouched: upgrades to chinese.
  assert.equal(
    suggestSetupLanguage({
      firstRun: true,
      savedLanguage: "english",
      currentLanguage: "english",
      touched: false,
      browserTag: "zh-CN",
      capabilities: NEW_HOST,
    }),
    "chinese",
  );
  // Admin already chose a language: late capabilities never overwrite it.
  assert.equal(
    suggestSetupLanguage({
      firstRun: true,
      savedLanguage: "english",
      currentLanguage: "english",
      touched: true,
      browserTag: "zh-CN",
      capabilities: NEW_HOST,
    }),
    "english",
  );
  // Already-configured server (not firstRun): browser language never overwrites it.
  assert.equal(
    suggestSetupLanguage({
      firstRun: false,
      savedLanguage: "english",
      currentLanguage: "english",
      touched: false,
      browserTag: "zh-CN",
      capabilities: NEW_HOST,
    }),
    "english",
  );
});

test("draftFromConfig and welcomePatch guard chinese on old hosts and preserve already-saved chinese", () => {
  const baseConfig = {
    serverName: "My Table",
    serverLanguage: "english",
    signupMode: "open",
    publicUrl: "",
    text: { provider: "", localTextModel: "", customBaseUrl: "", customModel: "", hasCustomApiKey: false },
    images: { defaultBackend: "", comfyUrl: "", comfyCheckpoint: "", comfyWorkflowPreset: "checkpoint", openaiModel: "", hasOpenaiApiKey: false },
    speech: { ttsProvider: "", kokoroUrl: "", ttsVoice: "", ttsModel: "", sttModel: "", sttOpenaiModel: "", hasTtsApiKey: false },
    harness: { id: "", model: "", utilityModel: "", imagesVerifiedAt: "" },
  };
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { value: { language: "zh-CN" }, configurable: true });
  try {
    assert.equal(draftFromConfig(baseConfig, true, false).serverLanguage, "english", "old/loading host never pre-fills chinese");
    assert.equal(draftFromConfig(baseConfig, true, true).serverLanguage, "chinese", "confirmed new host pre-fills chinese on first run");
    assert.equal(draftFromConfig(baseConfig, false, true).serverLanguage, "english", "finished server never auto-switches from browser locale");
    assert.equal(draftFromConfig({ ...baseConfig, serverLanguage: "chinese" }, false, false).serverLanguage, "chinese", "saved chinese survives while capabilities load");
  } finally {
    if (prevNav) Object.defineProperty(globalThis, "navigator", prevNav);
    else delete globalThis.navigator;
  }

  // welcomePatch refuses to emit chinese unless acceptsChinese is confirmed.
  assert.equal(welcomePatch({ serverName: "My Table", serverLanguage: "chinese" }, { serverName: "My Table", serverLanguage: "english" }, { acceptsChinese: false }), null);
  assert.deepEqual(
    welcomePatch({ serverName: "My Table", serverLanguage: "chinese" }, { serverName: "My Table", serverLanguage: "english" }, { acceptsChinese: true }),
    { serverLanguage: "chinese" },
  );
  // Already-saved chinese on a new host while capabilities are still loading: no-op patch (does not overwrite).
  assert.equal(welcomePatch({ serverName: "My Table", serverLanguage: "chinese" }, { serverName: "My Table", serverLanguage: "chinese" }, { acceptsChinese: false }), null);
});

test("campaign creator withCapabilities strips unsupported chinese on old hosts and keeps it on new hosts", () => {
  const chineseDraft = { ...structuredClone(DEFAULT_DRAFT), tableLanguage: "chinese" };
  const oldHost = withCapabilities(chineseDraft, {
    story: { configured: true, reachable: true },
    images: { configured: true },
    tts: { configured: true },
    language: "french",
    features: { turkishTableLanguage: true },
  });
  assert.equal(oldHost.draft.tableLanguage, "french");
  assert.equal(oldHost.draft.ttsVoice, "ff_siwis");
  assert.equal("tableLanguage" in oldHost.wanted, false, "unsupported language is not saved back into defaults");

  const veryOldHost = withCapabilities(chineseDraft, {
    story: { configured: true, reachable: true },
    images: { configured: true },
    tts: { configured: true },
  });
  assert.equal(veryOldHost.draft.tableLanguage, "english");

  const newHost = withCapabilities(chineseDraft, {
    story: { configured: true, reachable: true },
    images: { configured: true },
    tts: { configured: true },
    language: "chinese",
    features: { chineseTableLanguage: true },
  });
  assert.equal(newHost.draft.tableLanguage, "chinese");
});

test("tableLanguageLabel resolves chinese and never throws on unknown future enum values", () => {
  assert.deepEqual(tableLanguageLabel("chinese"), { english: "Simplified Chinese", native: "简体中文" });
  assert.deepEqual(tableLanguageLabel("future_lang"), { english: "future_lang", native: "future_lang" });
});

console.log(`test-table-language-compat: ${passed} passed`);
