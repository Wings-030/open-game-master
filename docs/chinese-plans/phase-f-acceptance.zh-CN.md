# F 阶段 · 整体验收与提交

[返回总计划](chinese-table-language-plan.zh-CN.md) · 待开展

## 阶段目标

完成全量检查、真实中文长团和英文桌对照，整理一个上游 PR。

## 具体任务

1. 运行名称审计、全量测试、静态检查和生产构建。复核 E 阶段网页与 App 截图，记录失败和跳过的场景。
2. 用测试世界验证旧档升级、完整备份包恢复和重启。接入真实多语言向量服务，核对跨章召回的记录 ID 和内容，再验证关键词降级。
3. 用真实模型跑完下方中文团流程，加入英文读者。对相同场景运行英文桌加中文翻译，逐轮记录耗时、用量、翻译次数和实际工具结果。
4. 核对 A～F 的功能和测试差异，排除独立汉化、Fork 计划与日志。整理英文说明、已知限制、截图和回退步骤，关联 [#1728](https://github.com/Lebbitheplow/open-game-master/issues/1728)。

**完成标准**　全量检查与构建通过，恢复和真实跑团有可核对的记录，模拟与真实结果分列。D 阶段短测不能替代完整实团。最终只提交一个覆盖 A～F 的上游 PR。

## 自动化与构建

- **名称审计**。运行 `test-name-lookups.mjs` 和 `test-text-comparisons.mjs`。新增或减少匹配点时，逐项核对 `scripts/name-lookups.json`、`scripts/text-comparisons.json` 的分类和差异。不能只为通过测试批量刷新计数。

完整实现后在本地执行下列检查。浏览器场景使用隔离数据，App 检查需要用本分支构建的客户端 `mobile/www`。命令中的 `<client>` 需替换为实际客户端目录。

```sh
npx vitest run scripts/test-language.mjs scripts/test-table-language.mjs scripts/test-table-language-calls.mjs scripts/test-i18n-gettext.mjs
npx vitest run scripts/test-story-language.mjs scripts/test-story-translation.mjs scripts/test-slotless-cast.mjs scripts/test-lore-selection.mjs
npm run lint
npm run dead-code
npm test
npm run build
node scripts/browser/run.mjs --only server-language,embedding-language,story-language,interface-language,rulebook-language
node scripts/browser/run.mjs --app "<client>/mobile/www" --only server-language,embedding-language,story-language,interface-language,rulebook-language
```

截图与交互按 [E 阶段清单](phase-e-compatibility.zh-CN.md)核验，逐项列出通过、失败和跳过的场景。

## 提交前必须完成的真实中文跑团

用真实大模型实际跑完至少一次中文团。在 PR 的英文说明中写明模型名称、可获取的版本、实际场景、表现、失败案例与已知限制。模拟模型结果单列。若实团尚未完成，保留开发分支，暂不提交 PR。

使用测试存档，关闭图片和朗读，先完成开场、对话、拒绝、施法、任务生成、跨章检索、重启恢复，再加一个英文读者。对照现有英文桌加中文翻译，使用同一模型、同一场景和近似长度的行动。记录翻译次数、首次看到可读中文的耗时、任务与摘要语言、实际工具结果。用多轮样本说明波动，不承诺固定比例的费用下降。没有真实环境或客户端构建时，分别标记未验证项。

## 提交检查

更新 [translation.md](../translation.md) 的跑团语言说明，复核 [engines.md](../engines.md) 的语言处理说明。用英文说明选项用途、默认值、兼容边界及测试结果，附选择器截图。遵守 [贡献指南](../../.github/CONTRIBUTING.md)、[PR 模板](../../.github/pull_request_template.md) 和 [AGENTS.md](../../AGENTS.md)。排除独立汉化改动，开出后在 Issue 回链。

## 备份与回退

上线前备份测试世界并验证恢复。回退到不支持中文枚举的版本前，在新版本中将使用中文的服务器、战役和个人建团默认值换回旧版支持的语言，或恢复升级前备份。回退不删除或翻译已经写入的中文剧情。若服务器默认模型随语言改变，按存储文档验证索引重建和关键词降级。
