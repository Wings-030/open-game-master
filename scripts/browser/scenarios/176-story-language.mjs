// One table, two languages (src/lib/dm/story-translation.ts): the player
// whose menus are Chinese reads the GM's passage and their own line in
// Chinese, the lead reads both in English, and each finds the other version
// a press away. The model bills the lead, so nothing is translated until
// their switch says so; the switch shows because someone here reads another
// language. The seed's "Two Languages" tables, whose model never answers: a
// translation that fails leaves the table's words and a way to try again.
import { axeViolations, check, eventually, laidOutBox, newContext, openPanelTab, openSettingsGroup, signIn, untilStill } from "../lib.mjs";

const PASSAGE = { en: "The gate groans open. Beyond it lies a cold hall.", zh: "大门吱呀一声打开了，门后是一座寒冷的大厅。" };
// What the Hand wrote for the lead's card, and its first words in Chinese.
const CARD = { en: "I cast Cure Wounds on Li Wei using a level 1 slot.", zh: "我施展" };
const LINE = { en: "I raise my lantern and step inside.", zh: "我举起提灯，走了进去。" };

const setTheme = (page, mode) =>
  page.evaluate((choice) => {
    window.localStorage.setItem("odm.theme", choice);
    document.documentElement.dataset.theme = choice;
    document.documentElement.style.colorScheme = choice;
  }, mode);

const checkNotTruncated = async (locator, label) => {
  const clipped = await locator.evaluate((node) => {
    const nodes = [...node.querySelectorAll("span")].filter((el) => el.childElementCount === 0 && (el.textContent ?? "").trim().length > 0);
    return nodes
      .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
      .map((el) => `${el.textContent?.trim()} (${el.scrollWidth}/${el.clientWidth})`);
  });
  check(clipped.length === 0, `${label} is not truncated: ${clipped.join(", ")}`);
};

export default {
  name: "story-language",
  viewports: ["desktop", "phone"],
  async run(t) {
    const { page, root, api, base, ids, viewport } = t;
    const { id: campaignId } = ids.storyLanguages[viewport];
    const shows = (where, text) => where.getByText(text, { exact: true }).locator("visible=true").first();
    const clean = async (where, selector, label) => {
      const found = await axeViolations(where, selector);
      check(!found.length, `axe on ${label}: ${JSON.stringify(found).slice(0, 600)}`);
    };

    // ---- the player, in Chinese ----
    const seat = await newContext(page.context().browser(), viewport, { app: false });
    try {
      // As Settings > Language leaves them (src/lib/locale.tsx).
      await seat.addCookies([{ name: "odm_locale", value: "zh", url: base }]);
      await seat.addInitScript(() => localStorage.setItem("odm.locale", "zh"));
      await signIn(seat, base, ids.player, ids.password);
      const theirs = await seat.newPage();
      const errors = [];
      theirs.on("pageerror", (error) => errors.push(String(error)));
      await theirs.goto(`${base}/campaigns/${campaignId}`, { waitUntil: "networkidle", timeout: 120_000 });
      await eventually(() => shows(theirs, PASSAGE.zh).count(), { timeoutMs: 30_000, label: "the passage in Chinese" });
      check((await shows(theirs, PASSAGE.en).count()) === 0, "and not in English beside it");
      check((await shows(theirs, LINE.zh).count()) === 1, "their own line is as they wrote it");
      check((await theirs.getByRole("button", { name: "翻译", exact: true }).count()) === 0, "nothing to ask for while the lead has not said yes");
      const played = theirs.locator(".session-bubble").filter({ hasText: CARD.zh }).locator("visible=true").first();
      check((await played.count()) === 1 && /Li Wei/.test((await played.textContent()) ?? ""), "the lead's card reads in Chinese, with no model asked");
      check((await shows(theirs, CARD.en).count()) === 0, "and not in the English the engine reads");
      await untilStill(theirs);
      await theirs.screenshot({ path: t.shotPath("chinese") });
      if (viewport === "desktop") {
        await theirs.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(base).origin });
        await played.hover();
        await played.locator("xpath=ancestor-or-self::*[.//button[@aria-label='复制这条消息的文本']][1]").getByRole("button", { name: "复制这条消息的文本" }).first().click();
        await eventually(async () => (await theirs.evaluate(() => navigator.clipboard.readText())).startsWith(CARD.zh), { label: "Copy takes the words shown" });
      }

      const original = theirs.getByRole("button", { name: "查看原文", exact: true }).locator("visible=true").first();
      const box = await original.boundingBox();
      check(box && (!t.touch || box.height >= 24), `the way to the original can be pressed (${box?.height}px)`);
      await original.focus();
      await theirs.keyboard.press("Enter");
      await eventually(() => shows(theirs, PASSAGE.en).count(), { label: "the original, by keyboard" });
      await theirs.getByRole("button", { name: "查看译文", exact: true }).locator("visible=true").first().click();
      await eventually(() => shows(theirs, PASSAGE.zh).count(), { label: "and back" });

      // ---- the lead, in English ----
      await t.open(`/campaigns/${campaignId}`);
      await eventually(() => shows(page, LINE.en).count(), { timeoutMs: 30_000, label: "the player's line in English" });
      check((await shows(page, PASSAGE.en).count()) === 1, "the passage as the GM told it");
      const turn = page.locator(root || "body").first().getByRole("button", { name: "Show original", exact: true }).locator("visible=true");
      check((await turn.count()) === 1, `only the translated line says so (${await turn.count()})`);
      await t.tap(turn.first());
      await eventually(() => shows(page, LINE.zh).count(), { label: "the player's own words" });
      await untilStill(page);
      await t.shot("english");

      // ---- the lead's switch ----
      await openPanelTab(t, "settings");
      await openSettingsGroup(t, "world");
      const row = page.locator(`${root}[data-settings-row="story-translation"]`).locator("visible=true").first();
      await eventually(() => row.count(), { timeoutMs: 30_000, label: "the switch" });
      await row.scrollIntoViewIfNeeded();
      check(/Read at this table: .*Chinese/.test((await row.textContent()) ?? ""), "it names the language read here");
      for (const theme of ["light", "dark"]) {
        await page.evaluate((mode) => (document.documentElement.dataset.theme = mode), theme);
        await untilStill(page);
        await t.shot(`switch-${theme}`);
        await clean(page, `${root}[data-settings-row="story-translation"]`, `the switch, ${theme}`);
      }
      check((await row.getByRole("switch", { name: "Translate the story for players who read another language" }).getAttribute("aria-checked")) === "false", "a named switch, off to start");
      // The words beside a switch press it too: the whole line is the target.
      const line = row.locator("label").first();
      const target = await line.boundingBox();
      check(target && target.height >= (t.touch ? 40 : 28), `finger-sized on a phone (${target?.height}px)`);
      await t.tap(line);
      await eventually(async () => (await (await api.get(`${base}/api/campaigns/${campaignId}`)).json()).campaign.gameSettings.storyTranslation === true, { label: "the yes saved" });

      // The older passage is asked for at once, and its model does not answer.
      await eventually(() => theirs.getByText("这条消息未能翻译。").locator("visible=true").count(), { timeoutMs: 60_000, label: "the failure said to the player" });
      check((await theirs.getByRole("button", { name: "重试", exact: true }).locator("visible=true").count()) >= 1, "with a way to try again");
      check((await shows(theirs, "Rain has fallen on the pass since noon.").count()) === 1, "and the GM's own words meanwhile");
      // The harness reserves "failed" for an actual scenario failure.
      await theirs.screenshot({ path: t.shotPath("translation-retry") });

      // ---- the chronicle beside the board, at the same table in a fight ----
      if (viewport === "desktop") {
        await theirs.goto(`${base}/campaigns/${ids.storyLanguages.board.id}`, { waitUntil: "networkidle", timeout: 120_000 });
        const log = theirs.locator(".cine-chronicle-log").locator("visible=true").first();
        const text = async () => ((await log.count()) ? ((await log.textContent()) ?? "") : "");
        await eventually(async () => (await text()).includes(CARD.zh), { timeoutMs: 30_000, label: "the card in Chinese on the chronicle" });
        const told = await text();
        for (const [what, words] of [["the GM's passage", PASSAGE], ["their own line", LINE]]) {
          check(told.includes(words.zh) && !told.includes(words.en), `${what} is in Chinese there too`);
        }
        check(!told.includes(CARD.en), "and the card's English is not");
        await untilStill(theirs);
        await theirs.screenshot({ path: t.shotPath("chronicle-chinese") });
      }

      // ---- live switch English -> Simplified Chinese -> English ----
      const langRow = page.locator(`${root}[data-settings-row="table-language"]`).locator("visible=true").first();
      await eventually(() => langRow.count(), { timeoutMs: 20_000, label: "the Table language row" });
      await langRow.scrollIntoViewIfNeeded();
      const langPicker = langRow.locator('button[aria-label="Table language"]').first();
      check(/English/.test(await langPicker.innerText()), "Table language starts on English");
      check((await langPicker.locator("svg").count()) >= 1, "Table language trigger shows its flag");
      const pickerBox = await laidOutBox(langPicker);
      check(pickerBox && Math.round(pickerBox.height) >= (t.touch ? 40 : 30), `Table language trigger is finger-sized on a phone (${pickerBox?.height}px)`);
      await checkNotTruncated(langPicker, "Table language trigger");

      const menuRows = page.getByRole("menuitemradio").locator("visible=true");
      for (const theme of ["light", "dark"]) {
        await setTheme(page, theme);
        await untilStill(page);
        await clean(page, `${root}[data-settings-row="table-language"]`, `the table language picker, ${theme}`);
        await t.shot(`table-language-default-${theme}`);

        if (theme === "light") {
          await langPicker.focus();
          check(await langPicker.evaluate((node) => document.activeElement === node), "Table language trigger accepts keyboard focus");
          await page.keyboard.press("Enter");
        } else {
          await t.tap(langPicker);
        }
        await eventually(async () => (await menuRows.count()) === 17, { label: "seventeen languages in table settings" });
        const chineseRow = menuRows.filter({ hasText: "简体中文" }).first();
        await eventually(() => chineseRow.count(), { label: "Simplified Chinese row in table settings" });
        check(/Simplified Chinese/.test(await chineseRow.innerText()), "table settings Simplified Chinese row shows English hint");
        check((await chineseRow.locator("svg").count()) === 1, "table settings Simplified Chinese row shows a flag");
        if (t.touch) {
          const rowBox = await laidOutBox(chineseRow);
          check(rowBox && Math.round(rowBox.height) >= 40, `table settings Simplified Chinese row is finger-sized on a phone (${rowBox?.height}px)`);
        }
        await checkNotTruncated(chineseRow, `table settings Simplified Chinese row (${theme})`);
        await chineseRow.scrollIntoViewIfNeeded();
        await untilStill(page);
        await t.shot(`table-language-open-${theme}`);

        if (theme === "light") {
          await page.keyboard.press("Escape");
          await eventually(async () => (await menuRows.count()) === 0, { label: "table language menu closed after light shot" });
        } else {
          await t.tap(chineseRow);
        }
      }

      await eventually(async () => /简体中文/.test(await langPicker.innerText()), { label: "Table language switched to 简体中文" });
      await eventually(
        async () => (await (await api.get(`${base}/api/campaigns/${campaignId}`)).json()).campaign.gameSettings.tableLanguage === "chinese",
        { label: "tableLanguage saved as chinese" },
      );
      for (const theme of ["dark", "light"]) {
        await setTheme(page, theme);
        await untilStill(page);
        await checkNotTruncated(langPicker, `Table language with Simplified Chinese (${theme})`);
        await t.shot(`table-language-chinese-${theme}`);
      }

      // On a Chinese table, a Chinese reader reads messages directly without a
      // translation toggle, and historical messages remain intact across reload.
      await theirs.goto(`${base}/campaigns/${campaignId}`, { waitUntil: "networkidle", timeout: 120_000 });
      await eventually(() => shows(theirs, PASSAGE.en).count(), { timeoutMs: 30_000, label: "historical DM passage preserved after switching to Chinese" });
      check((await shows(theirs, LINE.zh).count()) === 1, "player's own Chinese line preserved after switching to Chinese");
      check((await theirs.getByRole("button", { name: "查看原文", exact: true }).count()) === 0, "no Show original toggle for Chinese reader on a Chinese table");
      check((await theirs.getByRole("button", { name: "翻译", exact: true }).count()) === 0, "no Translate button for Chinese reader on a Chinese table");
      check((await theirs.getByRole("button", { name: "重试", exact: true }).count()) === 0, "no Retry button for Chinese reader on a Chinese table");
      await untilStill(theirs);
      await theirs.screenshot({ path: t.shotPath("chinese-table-reader") });

      // Live switch back to English restores Chinese reader translations.
      await t.tap(langPicker);
      await eventually(async () => (await menuRows.count()) === 17, { label: "seventeen languages to switch back to English" });
      await t.tap(menuRows.filter({ hasText: /^English$/ }).first());
      await eventually(
        async () => (await (await api.get(`${base}/api/campaigns/${campaignId}`)).json()).campaign.gameSettings.tableLanguage === "english",
        { label: "tableLanguage restored to english" },
      );
      await theirs.reload({ waitUntil: "networkidle", timeout: 120_000 });
      await eventually(() => shows(theirs, PASSAGE.zh).count(), { timeoutMs: 30_000, label: "Chinese translation returns after switching back to English" });
      check((await shows(theirs, PASSAGE.en).count()) === 0, "and English is hidden beside it again");

      check(!errors.length, `no page error for the player: ${errors.join(" | ")}`);
    } finally {
      await api.patch(`${base}/api/campaigns/${campaignId}/settings`, { data: { tableLanguage: "english", storyTranslation: false } }).catch(() => {});
      await setTheme(page, "dark").catch(() => {});
      await seat.close();
    }
  },
};
