# 简体中文资料正文

本批对应 `feat/chinese-table-language` 的本地 0.51.1 基线（`cf127b732`），已完成 P4.1～P4.4 全部核心 5e 规则正文接入。按种类懒加载。范围和验收状态见[汉化方案](../../../../docs/chinese-plans/chinese-localization-plan.zh-CN.md)，P4.4 缺口清零记录见[P4.4 清单](../../../../docs/chinese-plans/p4-remaining.zh-CN.md)。

## 来源

- 核心规则使用项目内 SRD 5.1 英文、已有中文规则书和界面译稿，对照本地资料包翻译、核对和校订。名称沿用 `../names-zh.json`。译稿有 AI 辅助，仍需人工核对，尤其是长段规则、随机表格、限制条件及术语。
- 776 条法术记录包括 319 条资料包核心法术、319 条内置规则书对应法术，以及 138 条扩展法术。扩展按资料包来源分为 `a5e` 10、`dmag-e` 11、`dmag` 59、`odm-expanded` 25、`spells-that-dont-suck` 20、`toh` 10 和 `warlock` 3。书名、作者及许可沿用来源记录和[项目署名](../../../../docs/LICENSES.md)。
- 物品的 681 条记录分为 `srd-2014` 205 条普通物品、`wotc-srd` 资料包 237 条魔法物品与内置规则书 `srd:` 239 条魔法物品（覆盖全部有独立 `desc` 正文的核心物品；其余 63 条资料包物品无独立正文，按结构化属性呈现）。其中内置规则书的 `srd:deck-of-many-things` 保留了独立的死亡化身数据块。不能把两个入口的相同物品重复计为不同译品。
- 核心职业（12）、子职（12）、种族及亚种（13）、背景（1）、专长（1）与状态（15）对应资料包详情字段。
- 怪物的 322 条记录覆盖全部核心 SRD 怪物，包含 46 段非空简介、全部传奇动作引导语及 1,472/1,472 条特性、动作、反应和传奇动作分段。`copper-dragon-wyrmling` 原文中的 OCR 错字 `1 5-foot` 在译文中按 SRD 5.1 原意校正为 `15 尺锥形`。不同入口使用不同结构。

## 修改和检查

1. 按实际返回的 `documentSlug:slug` 和英文名选择记录。内置行的标识含 `srd:` 前缀。法术 `blindnessdeafness`、`enlargereduce`、`antipathysympathy` 与规则书的对应关系在专项测试中显式列出。
2. `fields` 中每条记录使用字段路径、原文的 `sourcePrint` 及对应译文。源字段改变后先重新校对，再更新指纹。未译字段、来源不一致及自制条目沿用原文。使用 `contentReadingData` 取得展示副本。机制请求保留 `mechanics=1`，需要同时展示译文时附加 `reading=1`。
3. 怪物分段在 `printed.sources` 与 `printed.translated` 中逐项配对，保留来源、`abilityPrint` 与 `engine`。部分翻译时只收录已匹配的能力，未匹配的能力由原文补全。通过 `readingPrinted` 验证打印卡，通过列表模式验证参考页。避免把中文动作写回解析器或存档。
4. 在仓库根目录逐条运行以下检查。无资料包模式可在单独进程中把 `CONTENT_DB_PATH` 指向不存在的临时 SQLite 路径，再运行专项脚本。

```sh
node --no-warnings scripts/reading-prints.mjs --check
node --no-warnings scripts/test-chinese-readings.mjs
npx vitest run scripts/test-i18n-gettext.mjs scripts/test-chinese-content-names.mjs scripts/test-option-descriptions.mjs scripts/test-reader-distances.mjs scripts/test-shared-localization.mjs scripts/test-rulebook-crosswalk.mjs --maxWorkers=1 --no-file-parallelism
```

专项脚本检查已登记条目的原文字段、法术及魔法物品骰式、全部 322 种怪物 1,472 条分段的数值一致性、语言切换和自制内容回退。规则效果的语义、截图和各端展示仍需人工验收。
