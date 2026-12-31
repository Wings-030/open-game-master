// The server's language (issue #919, mcerina's point there: a non-English
// table needs the embedding model changed): Admin > Settings picks it by its
// flag, every row shows a flag beside the language's own name, and picking
// one says what saving will do to the GM's memory. The rig does not save:
// switching models would download the multilingual one in the background.
import { axeViolations, check, eventually, laidOutBox, untilStill } from "../lib.mjs";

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
  name: "server-language",
  viewports: ["desktop", "phone"],
  async run(t) {
    const { page, root } = t;
    await t.open("/admin");
    const section = page.locator(`${root}#admin-language`).first();
    await eventually(() => section.count(), { timeoutMs: 30_000, label: "the Language section" });
    const trigger = section.locator('button[aria-label="Server language"]').first();
    // The sticky Save bar can cover a trigger Chromium considers in view.
    const capturePicker = async (name) => {
      await trigger.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
      await untilStill(page);
      await t.shot(name);
    };
    check(/English/.test(await trigger.innerText()), "the server plays in English to start");
    check((await trigger.locator("svg").count()) >= 1, "the chosen language shows its flag");
    const box = await laidOutBox(trigger);
    check(box && Math.round(box.height) >= 40, `the picker is finger-sized (${box?.height}px)`);
    await checkNotTruncated(trigger, "the default Server language trigger");

    const rows = page.getByRole("menuitemradio").locator("visible=true");
    try {
      for (const theme of ["light", "dark"]) {
        await setTheme(page, theme);
        await untilStill(page);
        const foundDefault = await axeViolations(page, `${root}#admin-language`);
        check(!foundDefault.length, `axe on #admin-language (${theme}): ${JSON.stringify(foundDefault).slice(0, 600)}`);
        await capturePicker(`language-default-${theme}`);

        if (theme === "light") {
          await trigger.focus();
          check(await trigger.evaluate((node) => document.activeElement === node), "Server language trigger accepts keyboard focus");
          await page.keyboard.press("Enter");
        } else {
          await t.tap(trigger);
        }
        await eventually(async () => (await rows.count()) === 17, { label: "seventeen languages in the list" });
        const chinese = rows.filter({ hasText: "简体中文" }).first();
        await eventually(() => chinese.count(), { label: "Simplified Chinese row in the list" });
        check(/Simplified Chinese/.test(await chinese.innerText()), "Simplified Chinese row names the language in English too");
        check((await chinese.locator("svg").count()) === 1, "Simplified Chinese row carries a flag");
        if (t.touch) {
          const rowBox = await laidOutBox(chinese);
          check(rowBox && Math.round(rowBox.height) >= 40, `Simplified Chinese row is finger-sized on a phone (${rowBox?.height}px)`);
        }
        await checkNotTruncated(chinese, `Simplified Chinese row (${theme})`);
        await chinese.scrollIntoViewIfNeeded();
        await untilStill(page);
        await t.shot(`language-open-${theme}`);

        await t.tap(chinese);
        await eventually(async () => /简体中文/.test(await trigger.innerText()), { label: `Simplified Chinese chosen (${theme})` });
        await eventually(async () => /Saving switches memory search to a model that reads every language/.test(await section.innerText()), {
          label: "the section says what saving Simplified Chinese does to the GM's memory",
        });
        await checkNotTruncated(trigger, `Server language trigger with Simplified Chinese (${theme})`);
        await untilStill(page);
        const foundChinese = await axeViolations(page, `${root}#admin-language`);
        check(!foundChinese.length, `axe on #admin-language with Simplified Chinese (${theme}): ${JSON.stringify(foundChinese).slice(0, 600)}`);
        await capturePicker(`language-chinese-${theme}`);

        if (theme === "light") {
          await t.tap(trigger);
          await eventually(async () => (await rows.count()) === 17, { label: "seventeen languages to reset to English" });
          await t.tap(rows.filter({ hasText: /^English$/ }).first());
          await eventually(async () => /English/.test(await trigger.innerText()), { label: "English restored before dark theme shot" });
        }
      }

      // Keep the French verification as well so the existing 16 languages remain covered.
      await t.tap(trigger);
      await eventually(async () => (await rows.count()) === 17, { label: "seventeen languages in the list for French" });
      const french = rows.filter({ hasText: "Français" }).first();
      check(/French/.test(await french.innerText()), "a row names the language in English too");
      check((await french.locator("svg").count()) === 1, "each row carries a flag");
      await t.tap(french);

      await eventually(async () => /Français/.test(await trigger.innerText()), { label: "French chosen" });
      await eventually(async () => /Saving switches memory search to a model that reads every language/.test(await section.innerText()), {
        label: "the section says what saving does to the GM's memory",
      });
      await untilStill(page);
      await t.shot("language-french");
    } finally {
      await setTheme(page, "dark").catch(() => {});
    }
  },
};
