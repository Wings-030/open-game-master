# A 阶段 · 建立测试基线

[返回总计划](chinese-table-language-plan.zh-CN.md) · 已复现 7 个问题 · `52a142cc2`

## 阶段目标

建立原有 16 种语言的回归基线，复现中文处理问题。

## 具体任务

1. 固定上游版本和运行环境，记录 Node、ICU、测试框架版本及既有测试结果。
2. 为每种已有语言保留检索样例，补充外文名称边界和带分隔符的中文对照组。
3. 用最小输入分别复现分词、短语、专名、中英边界、短词搜索、连续文本搜索及句末标点问题。用 `gap()` 保存预期结果。

**完成标准**　既有测试和对照组通过，七个问题在基线上可重复触发。每个问题都有独立编号和修复后可直接沿用的断言。

## 基线实测

Windows 上使用 Node v22.24.0、ICU 78.3、Vitest 5.0.3。分支起点 `1ed7100e7` 的引擎与上游 `4110523da` 一致。17 个既有测试文件全部通过，覆盖语言、翻译、设置、Unicode、检索、施法及两项源码审计。没有启动游戏或调用真实模型。

新增 [共享文本测试](../../scripts/test-spacing-independent-text.mjs) 的 18 个正常样例通过，其中 16 个逐一记录原有语言的检索词干，另两个验证外文边界与分隔符明确的中文专名。以下 7 项按仓库的 `gap()` 机制记录，测试套件通过表示成功复现。修好一项后相应测试会报告 CLOSED，届时将其改为 `test()` 并保留断言。

| 测试编号 | 0.52.0 实测现象 |
|---|---|
| `han-words` | `words` 把「我去银月城找守卫。」读成一个词 |
| `han-phrase` | `containsPhrase` 在「我施放火球术。」中找不到「火球术」 |
| `han-names` | 给出两个完整名字后，`namesPattern` 在「我去黑曜石酒馆寻找艾莉希娅。」中仍然一个都找不到 |
| `han-latin-boundary` | 「我施放Fireball了」中找不到 Fireball |
| `han-short-search` | 即使停用词表为空，「钥匙 酒馆」的搜索词也为空 |
| `han-running-search` | 「我去寻找钥匙。」的搜索词只有整句，不能单独命中「钥匙」 |
| `han-sentence-end` | `asSentence` 给「快走！」补成「快走！.」，句号、问号也有同样问题 |

本机 `Intl.Segmenter` 能切出「酒馆」「寻找」，也会把「玛拉」拆成两个字。B 阶段先修分词、检索、短语和专名，保留原文位置。句末标点与施法意图分开验证。D 阶段先用实际链路验证现有模型和规则，仅修复能复现的兼容问题。

复测命令（前两行覆盖 18 个测试文件，第三行只检查新增脚本）：

```sh
npx vitest run scripts/test-language.mjs scripts/test-language-dictionary.mjs scripts/test-server-language.mjs scripts/test-table-language.mjs scripts/test-settings-table-language.mjs scripts/test-stt-language.mjs scripts/test-table-language-calls.mjs scripts/test-story-language.mjs scripts/test-story-translation.mjs scripts/test-i18n-gettext.mjs scripts/test-name-lookups.mjs scripts/test-text-comparisons.mjs scripts/test-embedding-language.mjs scripts/test-lore-selection.mjs scripts/test-slotless-cast.mjs
npx vitest run scripts/test-unicode-text.mjs scripts/test-unicode-lookups.mjs scripts/test-spacing-independent-text.mjs --maxWorkers=2
npx eslint scripts/test-spacing-independent-text.mjs
```

[查看修复与性能对照](phase-b-text.zh-CN.md)
