# P4.4 暂保留原文的条目（已清零）

基线为本地 0.51.1（`cf127b732` → `04d77b8fa` → P4.4 完成提交）。本清单原记录的所有 P4.4 核心待译条目已全部翻译、按原文字段指纹接入 `src/lib/content/reading-zh/` 并通过自动校验。

## 完成汇总

| 类别 | 接续前待译 | 本轮新增 | 当前覆盖 | 说明 |
| --- | ---: | ---: | ---: | --- |
| 资料包魔法物品（`wotc-srd`） | 145 | 145 | 237 / 237 | 全部含非空 `desc` 的核心魔法物品已覆盖（含 `orb-of-dragonkind` 与所有随机表、充能、诅咒及同调规则）；另 205 条 `srd-2014` 普通物品已覆盖，其余 63 条无独立正文 |
| 内置规则书魔法物品（`wotc-srd:srd:`） | 144 | 144 | 239 / 239 | 全部内置 SRD 魔法物品已按各自原文指纹覆盖；`srd:deck-of-many-things` 完整保留并翻译了内置版独有的「死亡化身」数据块 |
| 核心怪物分段（`wotc-srd`） | 560（200 种） | 560（含补齐 13 种缺档怪物） | 1,472 / 1,472（322 / 322 种） | 全部 322 种 SRD 怪物的 46 段简介、传奇动作引导语及 1,472 条特性、动作、反应与传奇动作分段齐全 |
| 核心子职复核（任务 C） | — | 修订 1 处 | 12 / 12 | 补齐 `wotc-srd:life-domain`「至高治疗」的 `2d6` 规则示例；核对 `classes`、`archetypes`、`races`、`backgrounds`、`feats`、`conditions`、`spells` 与 `items` 的 UI 读取路径与术语一致性（统一 `黯蚀`、`受擒`、禁止 `DM`/公制换算） |

## 校对与特殊处理备注

- **`copper-dragon-wyrmling`（缓慢吐息）**：Open5e 英文原文存在 OCR 错字 `1 5-foot cone`。中文译文按 SRD 5.1 规则译为「15 尺锥形」，并在 `scripts/test-chinese-readings.mjs` 的数字序列断言中显式归一化该处原文错字。
- **`bag-of-beans` 与 `wand-of-wonder`**：英文资料包源码中个别 Markdown 表格行发生合并，译文中已整理为完整独立的 Markdown 表格行，完整保留全部 `d100` 区间、骰式与效应。
- **`srd:deck-of-many-things`**：内置规则书版本在「骷髅」牌后附带「死亡化身」完整数据块（资料包版不含），两条路径已分别按对应原文与 `sourcePrint` 独立匹配。
- **未纳入本清单的附加字段**：职业等级表（`table`）、背景性格建议（`suggested_characteristics`）等不经 `describeContentEntry` 展示的原始字段仍按原约定保留英文；资料包其余扩展来源归属 P5，待指示后再开展。
