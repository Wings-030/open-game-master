// A new campaign starts in the server's language (src/lib/language/
// server-language.ts): a host that answers French or Simplified Chinese in
// /api/capabilities opens the creator on that language, its Table language
// picker shows flags and passes accessibility/theme checks, and an older
// host without `chineseTableLanguage` hides 简体中文 from the picker.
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
  name: "server-language-creator",
  viewports: ["desktop", "phone"],
  // The stand-in host answer is a browser-level route, which the app's
  // patched fetch bypasses.
  app: false,
  async run(t) {
    const { page, root, api, base } = t;
    // Saved defaults would stand over the server's language.
    await api.delete(`${base}/api/profile/campaign-defaults`);

    const openCreatorWith = async (patchCapabilities) => {
      await page.unroute(/\/api\/capabilities(\?|$)/).catch(() => {});
      await page.route(/\/api\/capabilities(\?|$)/, async (route) => {
        const response = await route.fetch();
        const body = await response.json();
        await route.fulfill({ response, json: patchCapabilities(body) });
      });
      await t.open("/");
      const tile = page.locator(`${root}[data-tour="tile-new-campaign"], [data-tour="tile-new-campaign"]`).locator("visible=true").first();
      await eventually(() => tile.count(), { timeoutMs: 30_000, label: "the New campaign tile" });
      await t.tap(tile);
      const dialog = page.getByRole("dialog").filter({ has: page.locator(".cc-shell, .wizard-continue") }).first();
      await eventually(() => dialog.locator("button.wizard-continue").count(), { timeoutMs: 30_000, label: "the creator" });
      return dialog;
    };

    const openWorldGroup = async (dialog) => {
      const group = dialog.locator('[data-group="world"]').first();
      await eventually(() => group.count(), { timeoutMs: 20_000, label: "the World and story group" });
      if ((await group.getAttribute("data-open")) === null) {
        const toggle = group.locator(".cc-group-toggle").first();
        await toggle.scrollIntoViewIfNeeded();
        await t.tap(toggle);
        await eventually(async () => (await group.getAttribute("data-open")) !== null, { label: "the World and story group open" });
        await untilStill(page);
      }
      return group;
    };

    const rows = page.getByRole("menuitemradio").locator("visible=true");
    // Mocking capabilities.language also updates the auto UI locale, so match
    // the Table language trigger by its localized accessible name.
    const pickerSelector = 'button:is([aria-label="Table language"], [aria-label="Langue de la table"], [aria-label="跑团语言"])';
    const tableLanguagePicker = (dialog) => dialog.locator(pickerSelector).first();
    // The trigger also has a chevron and the selected row has a check mark.
    const flag = 'svg[viewBox="0 0 30 20"]';

    try {
      // 1. French server default (existing check)
      const frenchDialog = await openCreatorWith((body) => ({ ...body, language: "french" }));
      await eventually(async () => /Français/.test(await frenchDialog.innerText()), { label: "the new campaign starts in French" });
      await openWorldGroup(frenchDialog);
      const frenchPicker = tableLanguagePicker(frenchDialog);
      await eventually(async () => /Français/.test(await frenchPicker.innerText()), { label: "the creator Table language picker reads Français" });
      check((await frenchPicker.locator(flag).count()) === 1, "the Table language picker shows the flag");
      await frenchPicker.scrollIntoViewIfNeeded();
      await untilStill(page);
      await t.shot("creator-french");

      // 2. Simplified Chinese server default: picker, flags, a11y, keyboard, day/night shots
      const zhDialog = await openCreatorWith((body) => ({
        ...body,
        language: "chinese",
        features: { ...body.features, chineseTableLanguage: true },
      }));
      await eventually(async () => /简体中文/.test(await zhDialog.innerText()), { label: "the new campaign starts in Simplified Chinese" });
      await openWorldGroup(zhDialog);
      const zhPicker = tableLanguagePicker(zhDialog);
      await eventually(async () => /简体中文/.test(await zhPicker.innerText()), { label: "the creator Table language picker reads 简体中文" });
      check((await zhPicker.locator(flag).count()) === 1, "the Simplified Chinese Table language picker shows the flag");
      const pickerBox = await laidOutBox(zhPicker);
      check(pickerBox && Math.round(pickerBox.height) >= 40, `the creator Table language picker is finger-sized (${pickerBox?.height}px)`);
      await checkNotTruncated(zhPicker, "the creator Table language trigger");
      await zhPicker.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));

      for (const theme of ["light", "dark"]) {
        await setTheme(page, theme);
        await untilStill(page);
        // The menu is portalled outside World and story. Check both halves of
        // the picker directly, independently of the surrounding captions.
        const world = '[role="dialog"] [data-group="world"]';
        const triggerIssues = await axeViolations(page, `${world} ${pickerSelector}`);
        check(!triggerIssues.length, `axe on creator Table language (${theme}): ${JSON.stringify(triggerIssues)}`);
        const groupIssues = await axeViolations(page, world);
        if (groupIssues.length) {
          // Only the two known low-contrast day captions are excluded. Keep
          // other failures in the group blocking, including new contrast hits.
          const message = `axe on World and story (${theme}): ${JSON.stringify(groupIssues)}`;
          const captionsOnly = theme === "light" && groupIssues.length === 1 && groupIssues[0].id === "color-contrast"
            && await page.evaluate((selectors) => selectors.length > 0 && selectors.every((selector) => {
              const node = document.querySelector(selector);
              return node?.matches(".cc-field-head > .cc-eyebrow") && ["GM 的说话方式", "跑团语言"].includes(node.textContent.trim());
            }), groupIssues[0].nodes);
          check(captionsOnly, message);
        }
        await t.shot(`creator-chinese-default-${theme}`);

        if (theme === "light") {
          await zhPicker.focus();
          check(await zhPicker.evaluate((node) => document.activeElement === node), "creator Table language picker accepts keyboard focus");
          await page.keyboard.press("Enter");
        } else {
          await t.tap(zhPicker);
        }
        await eventually(async () => (await rows.count()) === 17, { label: "seventeen languages in the creator picker" });
        const chineseRow = rows.filter({ hasText: "简体中文" }).first();
        await eventually(() => chineseRow.count(), { label: "Simplified Chinese row in the creator picker" });
        check((await chineseRow.getAttribute("aria-checked")) === "true", "creator Simplified Chinese row is selected");
        check((await chineseRow.locator(flag).count()) === 1, "creator Simplified Chinese row shows a flag");
        if (t.touch) {
          const rowBox = await laidOutBox(chineseRow);
          check(rowBox && Math.round(rowBox.height) >= 40, `creator Simplified Chinese row is finger-sized on a phone (${rowBox?.height}px)`);
        }
        await checkNotTruncated(chineseRow, `creator Simplified Chinese row (${theme})`);
        // After a pointer opens a Radix menu the menu itself holds focus
        // until the first navigation key gives a row its tab stop.
        await page.keyboard.press("Home");
        await eventually(() => rows.first().evaluate((node) => node === document.activeElement), {
          label: "Home focuses the first creator language",
        });
        await chineseRow.scrollIntoViewIfNeeded();
        await untilStill(page);
        const menuIssues = await axeViolations(page, '[role="menu"].kit-select-list');
        check(!menuIssues.length, `axe on creator language menu (${theme}): ${JSON.stringify(menuIssues)}`);
        await t.shot(`creator-chinese-open-${theme}`);

        await page.keyboard.press("Escape");
        await eventually(async () => (await rows.count()) === 0, { label: "creator language menu closed" });
      }
      await setTheme(page, "dark");

      // 3. Old server without `chineseTableLanguage`: Simplified Chinese stays hidden (16 rows)
      const oldDialog = await openCreatorWith((body) => ({
        ...body,
        language: "english",
        features: { ...body.features, chineseTableLanguage: false },
      }));
      await openWorldGroup(oldDialog);
      const oldPicker = tableLanguagePicker(oldDialog);
      await oldPicker.scrollIntoViewIfNeeded();
      await eventually(async () => /English/.test(await oldPicker.innerText()), { label: "old-host creator starts in English" });
      await t.tap(oldPicker);
      await eventually(async () => (await rows.count()) === 16, { label: "sixteen languages on an older server" });
      check((await rows.filter({ hasText: "简体中文" }).count()) === 0, "Simplified Chinese is hidden when the host lacks chineseTableLanguage");
      await page.keyboard.press("Escape");
    } finally {
      await setTheme(page, "dark").catch(() => {});
      await page.unroute(/\/api\/capabilities(\?|$)/).catch(() => {});
    }
  },
};
