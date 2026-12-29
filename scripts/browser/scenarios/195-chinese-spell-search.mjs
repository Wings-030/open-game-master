// Exercise the real search box and the badges that distinguish two spell
// levels when a previous Chinese title now belongs to a different spell.
import { check } from "../lib.mjs";

export default {
  name: "chinese-spell-search",
  viewports: ["desktop", "phone"],
  async run(t) {
    const { page, root } = t;
    await t.open("/reference");
    const response = await page.evaluate(async () => {
      const result = await fetch("/api/content/spells?all=1&limit=1");
      return result.json();
    });
    if (!response.packInstalled) return;
    await page.evaluate(() => {
      window.localStorage.setItem("odm.locale", "zh");
      document.cookie = "odm_locale=zh; path=/; max-age=3600; SameSite=Lax";
    });
    await t.open("/reference");
    await t.tap(page.locator(root + '[role="tab"]').filter({ hasText: /^法术$/ }));
    const query = page.locator(root + 'input[placeholder="搜索法术"]');
    const rowFor = (title) => page.locator(root + "button").filter({ has: page.getByText(title, { exact: true }) }).first();
    for (const [word, titles] of [
      ["复生术", [["回生术", 3], ["复生术", 7]]],
      ["巧舌如簧", [["巧舌如簧", 2], ["花言巧语", 8]]],
      ["Revivify", [["回生术", 3]]],
    ]) {
      await query.fill(word);
      for (const [title, level] of titles) {
        const row = rowFor(title);
        await row.waitFor({ state: "visible", timeout: 15_000 });
        const badges = await row.locator(".ref-badge").allTextContents();
        check(badges.includes(level + " 环法术"), title + " level: " + badges);
        check(badges.length >= 2 && badges.at(-1).trim(), title + " has a source");
      }
    }
    await t.shot("bilingual-search");
  },
};
