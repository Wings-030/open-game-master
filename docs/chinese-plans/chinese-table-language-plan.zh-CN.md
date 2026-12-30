# 原生简体中文跑团实施方案

最初方案基于 `2761701df`，开发分支 `feat/chinese-table-language` 已同步至 `main` 的 `0.51.1`（`2d9e91a4f`）。A 阶段须在同步后的代码上重新记录基线。D 阶段覆盖新版法术别名和防剧透模式，确保剧情检索与翻译只使用该玩家可见的内容。下面的原生中文跑团验收项仍待实现和验证。

本文的 A～F 与[简体中文汉化方案](chinese-localization-plan.zh-CN.md)的 P0～P7 并行推进。从 P1 起即可开展 A、B。D 阶段复用 P1 的中英文名称和原始 ID 验证施法，E 阶段与 P2 核对快速开始的预览语言和战役种子语言。F 与 P4 共同验收第二版，覆盖中文建卡、施法、剧情检索和存档恢复。

## 1. 交付目标

房主在已有的「跑团语言」列表选择「简体中文」。玩家输入「我回银月城找铁匠」，GM 直接读这句话，用简体中文叙述。新剧情中的 NPC 对白、任务描述、章节摘要和笔记也用中文写入。中文玩家看到存档中的原文，英文玩家仍可按现有规则使用翻译视图。

**首版通过的标准**是全中文团从建团到恢复存档，能完成一次对话、检索一条旧线索、结算一次施法，后台没有为这些同语言消息发出任何 `story_translation` 请求。GM 决策、规则核对、摘要等已有调用仍然存在。请求数按任务类型核对，不能用总调用次数代替。

### 为什么要加这个选项

现有界面语言由每位读者选择，无法决定全团共享的剧情原文。现有翻译功能在开通后会转换玩家输入和公开叙事，任务、回顾和日志等仍用战役语言。全中文团因此要等待翻译，使用收费模型的房主还可能承担额外费用。房主和管理员需要能明确选择中文，同时英文团中的中文读者应能继续只改自己的界面。

复用现有选择器，只增加一个值。保留既有服务器、战役和个人默认值的优先级。保持已有战役不变，不给所有中文界面用户自动切换战役语言，不增加单独的中文模式开关。

### 范围与边界

| 本次交付 | 本次不做 |
|---|---|
| 简体中文作为服务器默认语言和战役语言，接入既有设置、提示词、检索、行动判断和翻译 | 重译整套 UI、规则书或历史剧情，另建繁体中文语言项 |
| 使用现有 SRD 5.1 中文名称，保留引擎的标准 ID、枚举、工具名、JSON 键和数值单位 | 改战斗公式、骰子、资源消耗规则、GM 回合调度或数据库结构 |
| 语音识别语言标签、对白标点、现有朗读后端兼容性 | 新建中文语音服务、保证所有语音后端都有中文音色 |
| 复用现有模型、客户端和服务端能力协商 | 新增翻译模型、分词服务、独立数据库或通用多语框架 |

## 2. 按什么顺序做

| 阶段 | 工作和完成条件 | 估算 |
|---|---|---:|
| A　建立基线 | 记录现有 16 种语言测试结果，用已有样例复现中文整句、专名和断句问题。准备隔离测试库和模拟模型 | 2–3 小时 |
| B　中文文本处理 | 完成独立的分词、标点、已知名称匹配和否定分句函数。先用纯函数测试验证，不改变现有 16 种语言 | 5–8 小时 |
| C　接入语言 | 同一批改动补齐所有必填语言表、服务器及战役设置、提示词、读者与翻译逻辑、语音标签、记忆探针。类型检查通过 | 5–8 小时 |
| D　接入实际玩法 | 验证剧情检索、NPC 与地点、法术名称、行动意图、对白及混合语言输入，覆盖真实存档读写路径 | 7–13 小时 |
| E　界面和兼容 | 在已有选择器显示中文，处理新旧服务器、浏览器初始语言及 App 默认值，补用户文档 | 2–4 小时 |
| F　验收和 PR | 双语自动化、旧档回归、浏览器与 App、真实模型抽查、截图及全量检查 | 5–12 小时 |
| **合计** | **单人约 26–48 小时，按每天 8 小时约 3–6 个工作日** | |

这是开发工时估算，未计等待外部 CI、上游评审或补齐客户端构建环境的时间。B 阶段跑通后再根据专名歧义和现有语言回归情况复估。A–D 为分支内的开发节点，完整验收前不发布中间版本。

## 3. 具体改动

以下路径相对仓库根目录。文件列出的是实现或复核位置，已有行为符合要求的只补测试。

### 3.1 中文文本处理与名称匹配

入口为 [language.ts](../../src/lib/language/language.ts) 和 [text-logic.ts](../../src/lib/language/text-logic.ts)。拟新增 `src/lib/language/chinese-logic.ts` 与 `src/lib/language/stop-words/chinese.ts`。

1. **检索分词。** 只在 `chinese` 分支调用内置的 `Intl.Segmenter`，使用 `zh-CN`、词级分割，复用分词器。单独保留英文单词、数字和已有规则记号。常用虚词用项目自编的小型停用词表过滤。中文词不做英文词干提取。保留「不」「没」「不能」等表达意图的词，行动判断始终读取原句。
2. **专名。** 已知的角色名、别名、地点和法术先从当前场景允许访问的候选表中查找，重叠时先考虑完整长名。例如有「银月」和「银月城」时，不能因玩家去银月城就判定提及了同名 NPC。单字、同名或重叠仍有歧义时只给候选，不自动决定对象。保留原文位置供高亮和引号归属使用。
3. **检索和结算分开。** 搜索世界资料可按切词、短语和局部匹配排序。执行工具必须使用已校验的 ID 或唯一完整名称。不能用子串、相似度、候选列表第一项直接选中要受伤、扣费或消耗资源的记录。
4. **控制影响范围。** 不全局替换 `words()`、`textKey()`、`containsPhrase()`、`namesPattern()`。在需要读取剧情的调用点传递语言和可见候选名。优先检查 `src/lib/dm/lore-selection.ts`、`advance-logic.ts`、`cast-foes-logic.ts` 和 `arc-logic.ts`。外文专名继续保持原有词边界，不能把 Ann 匹配到 Anna。
5. **降级。** 运行环境没有中文分词能力时，保留已知专名匹配，检索使用连续汉字段的相邻双字及原有外文分词。降级结果只参与搜索。用固定样例测试两条路径，避免测试绑定某个 ICU 版本的完整切词顺序。长文本不反复扫描整本规则书。

基线例子中，现有 `words("我去银月城找守卫。")` 返回一个词，`containsPhrase` 找不到「银月城」。本机内置分词则把「银月城」拆成「银 / 月 / 城」，把「火球术」拆成「火球 / 术」。验收看能否找回正确记录和排除混淆项。

### 3.2 语言注册、默认值与老版本兼容

| 位置 | 改法 |
|---|---|
| [game-settings-options.ts](../../src/lib/schemas/game-settings-options.ts) | 新增值 `chinese`，英文名 `Simplified Chinese`，原生名「简体中文」。更新只支持 Snowball 语言的注释。检查复用枚举的战役和全局 Zod 校验，保留未知值拒绝路径 |
| [server-language.ts](../../src/lib/language/server-language.ts)、[locale.ts](../../src/lib/i18n/locale.ts) | 映射 `chinese ↔ zh`，复用 `cn` 旗标和已有中文资源。沿用项目将语言标签归到主语言代码的规则，明确本功能输出简体中文 |
| [story-language-logic.ts](../../src/lib/story-language-logic.ts) | 将 `zh: null` 改为真实战役语言。显式选择、自动识别和多语言浏览器仍按原有优先级判断 |
| [LanguageSelect.tsx](../../src/components/LanguageSelect.tsx)、[capabilities.ts](../../src/lib/capabilities.ts)、[use-capabilities.ts](../../src/lib/use-capabilities.ts) | 参考土耳其语，拟加 `chineseTableLanguage` 能力标志。新客户端连接旧服务器时隐藏不支持的选项，能力尚在加载时不覆盖已保存的值 |
| [setup/draft.ts](../../src/app/setup/draft.ts)、创建战役及保存的个人默认值 | 首次安装可沿用浏览器语言建议，但在旧服务器上不能预填或提交不支持的 `chinese`。已完成设置的服务器不因浏览器语言变化而自动改配置。验证管理后台、建团页和桌内设置 |

战役语言已有持久化字段。新增枚举无需新增列。保留现有权限检查，普通玩家不能更改全团语言。`hostOffers(null, ...)` 当前会返回真，安装向导也会从浏览器预填默认值，因此还要测能力返回前就提交的情况。优先在选择和提交位置处理，不改全局能力判断。旧客户端连新服务器时检查未知值显示与回写，若有问题，再针对客户端开配套改动。中文界面已存在，不预设要重复提交一套客户端翻译。

### 3.3 GM 生成与翻译

- 在 [table-language-logic.ts](../../src/lib/dm/table-language-logic.ts) 复用现有指令，让玩家阅读的新文本使用简体中文。标题、任务、摘要和工具中的自由文本都要检查。英文系统指令、已有专名、规则标识、工具字段、绘图提示词的现有约定保持不变。英语桌仍应得到空语言指令。
- [story-translation-logic.ts](../../src/lib/story-translation-logic.ts) 中消除用 `null` 代表中文的特殊处理。统一判断 `chinese` 对应的汉字书写系统，检查 `wroteIn`、`foreignLanguageOf`、`targetName` 和译文校验。不能简单地把 `chinese` 首字母大写来代替准确的语言名。混入 Fire Bolt 等专名时不应把整句误判为外语。
- 复核 [story-translation.ts](../../src/lib/dm/story-translation.ts) 的输入、消息推送、页面补译和手动重试。沿用收费授权、按消息和语言缓存、译文失败保留原话及同语言共享译文的机制。中文桌的中文读者应自然跳过翻译，无需关闭整桌翻译功能。
- 混合团保留其他语言读者的能力。输入词表只用玩家已知的名字。不能把隐藏 NPC、秘密地点、私聊或秘密行动送入公开翻译流程。已保存的旧消息不重写，切语言时验证已打开页面重新判断读者语言，排队中的旧译文不覆盖新原文。

### 3.4 行动、法术与对白

**最需要验证的是否定句和疑问句。** 现有 `castAsked` 在确定性匹配未命中后还可能调用辅助模型。只改分词无法保证玩家说「我不施法」时不被扣法术位。

| 位置 | 工作 |
|---|---|
| [turned-down-logic.ts](../../src/lib/dm/turned-down-logic.ts)、[player-word-logic.ts](../../src/lib/dm/player-word-logic.ts) | 中文按分句识别否定、提问、条件和转折，处理「我不施放火球术，改用火焰箭」。先保护完整专名，避免误删名字内部的否定字 |
| [slotless-cast-logic.ts](../../src/lib/dm/slotless-cast-logic.ts)、[cast-asked.ts](../../src/lib/dm/cast-asked.ts)、[cast-words-logic.ts](../../src/lib/dm/cast-words-logic.ts) | 动作卡保留原有结构化路径。区分明确施法、明确拒绝和信息不足。明确拒绝或纯询问不能由辅助模型重新判成施法。含糊输入沿用既有澄清与校验，禁止靠命中名称直接扣资源 |
| [spell-table-names.ts](../../src/lib/content/spell-table-names.ts)、[names-zh.json](../../src/lib/content/names-zh.json) | 复用中文名称表补全法术反查。先查标准名称和自制内容，再走别名。对照实际内容包归一同一法术的多个 slug，例如「猎人印记」。不同法术同译名时拒绝自动选择，避免后写覆盖前写 |
| [narration-tidy-logic.ts](../../src/lib/dm/narration-tidy-logic.ts)、[quote-logic.ts](../../src/lib/dm/quote-logic.ts)、[delivery-logic.ts](../../src/lib/dm/delivery-logic.ts) | 中文桌的汉字不作为外来文字清除，正则缓存也要区分中文与其他语言。检查全角句末标点、冒号、中文双引号和角引号，以及「低声说」「大喊」对应的对白归属。保留英文桌已有的中文叙事兼容测试 |

同步检查直接询问 NPC、物品交付、任务查询和英文误输出重试。只补有复现样例的中文路径，不把整套自然语言理解硬编码成关键词清单。角色能否听懂精灵语等游戏内语言继续由原机制处理。

### 3.5 记忆和语音

- [probe-sentences.ts](../../src/lib/language/probe-sentences.ts) 按现有八条英文样本的顺序补中文，保留 6/8 检测阈值。用模拟向量测试读得懂、仅英文、不可用和无向量环境。另用真实多语言模型验证检索，模拟测试不能证明实际召回质量。
- **战役语言和服务器语言要分开。** 单个房间选中文不应切换全服模型。管理员设置中文作为服务器语言时，沿用现有多语言模型选择逻辑，显式配置优先。仅支持英文的模型应走现有提醒；不可用时验证关键词仍可召回。实际更换模型涉及全库重建向量索引，只在隔离库测试，见 [storage.md](../storage.md)。
- [stt-logic.ts](../../src/lib/stt-logic.ts) 补 `zh` 和 `zh-CN`。复核 [tts-voices.ts](../../src/lib/tts-voices.ts) 对无匹配音色的处理，保留用户自选音色。文本验收和语音后端实听分开记录。

## 4. 验收清单

### 4.1 模拟模型和隔离数据库

用 `openWorld()` 和 `fakeModel()` 准备一次性战役，记录模型请求、原始消息、译文、工具结果、资源变化与重新加载后的状态。每个行为变更要有改动前能失败的用例。

| 场景 | 必须观察到的结果 |
|---|---|
| 新建中文桌，玩家界面均为中文 | 关闭和开启翻译各测一遍。中文输入直接入库，GM 请求含简体中文指令，GM 原文与摘要为中文。同语言输入、回复、刷新、重连均为零次翻译 |
| 中文桌，两位主动选择英文的玩家 | 允许翻译时，一条新中文叙事成功生成一份共享英文译文。英文玩家输入转换为中文并保存原话。中文玩家看到中文原文 |
| 英文桌，中文玩家 | 现有双向翻译继续生效。收费翻译未启用时不自动发起，失败时保留原话，动作卡、秘密行动和私聊仍受原有边界保护 |
| 旧战役从英文切中文并切回 | 新回合使用新语言。历史原文、旧摘要、角色 ID、物品和资源不变。测试刷新、在线切换和翻译尚未完成时切换 |
| 「我去银月城找铁匠」 | 地点「银月城」在检索结果中优先于无关资料，不自动移动角色或把 NPC「银月」判为目标 |
| 「我对守卫施放火球术」 | 用具备法术位、合法施法范围和明确落点的测试场景检查工具和结算。需要补全目标时先澄清，结算时只扣一次法术位 |
| 「我没施放火球术」「我能施放火球术吗？」「如果我施放火球术会怎样？」 | 分别验证。即使模拟 GM 错误声称已施法，也不扣法术位、不扣血，不出现自动补施法 |
| 「我不施放火球术，改用火焰箭」「我施放 Fire Bolt」 | 仅识别最终明确选择，中文名和英文名解析为同一规则记录，不错误消耗高环法术位 |
| 「铁匠低声说：“钥匙在酒馆。”」「铁匠说：「快走！」」 | 汉字、引号、发言者和掷骰标记保留，句末不额外添加英文句号。英文、俄文桌原有清理逻辑仍正常 |
| 记忆跨章和重启 | 写入「铁匠把钥匙藏在酒馆地下室」，换章后问「那把钥匙藏在哪儿」。检查实际选入上下文的记录 ID 和内容。向量关闭时另测带「钥匙」的关键词查询 |
| 老服务器、手机和权限 | 不向旧服务器提交未知语言。管理员与房主能按现有权限保存，普通玩家无法代改。原 16 种语言继续可选、可保存 |

### 4.2 测试入口

- **语言与设置**。扩展 `scripts/test-language.mjs`、`test-server-language.mjs`、`test-table-language.mjs`、`test-settings-table-language.mjs`、`test-stt-language.mjs`。现有测试要求每种语言停用词超过 50 个，编制有实际用途的词表并测试否定词保留。提示词名称按语言名表断言，补简体中文专用断言，不能假定所有名称都等于 ID 的首字母大写形式。
- **界面与翻译**。调整 `test-i18n-gettext.mjs` 中 `localeOfServerLanguage("chinese")` 返回空值的旧预期。覆盖 `test-story-language.mjs`、`test-story-translation.mjs`、`test-table-language-calls.mjs`。复核角色卡、地图提示、导出和已有中文规则书搜索。
- **玩法与记忆**。扩展 `test-lore-selection.mjs`、`test-embedding-language.mjs`、`test-slotless-cast.mjs`、`test-enforce-question-no-roll.mjs`、`test-player-word-logic.mjs`、`test-delivery.mjs`、`test-narration-tidy.mjs`。用独立中文场景检查从玩家行动到存档的完整路径。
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

补充已有浏览器场景的中文用例，尤其是 `server-language-creator` 和 `story-language`。确认实际执行的场景清单，不能把跳过的场景标成已通过。网页与 App 各留日间、夜间、手机宽度截图，展示默认值和展开后的简体中文选项。核实键盘焦点、读屏名称、手机触控区域和长标签截断。

### 4.3 真实模型抽查

使用测试存档，关闭图片和朗读，先完成开场、对话、拒绝、施法、任务生成、跨章检索、重启恢复，再加一个英文读者。对照现有英文桌加中文翻译，使用同一模型、同一场景和近似长度的行动。记录翻译次数、首次看到可读中文的耗时、任务与摘要语言、实际工具结果。用多轮样本说明波动，不承诺固定比例的费用下降。没有真实环境或客户端构建时，分别标记未验证项。

## 5. 提交与回退

1. 分支内按中文文本处理、战役接入、玩法保障、界面及验收分批提交，测试跟随对应改动。共享语言枚举和所有必填表一起改，避免某一提交无法编译。保留本地已有的 `public/pdfjs/` 变更，不纳入本功能。
2. 推荐一个聚焦的 PR，目标为原仓库 `main`，标题可用 **Add Simplified Chinese as a table language**。用英文说明全中文团的现有痛点、为什么需要这个选项、兼容边界、测试和已知限制。若要修改全局名称匹配规则，先请维护者确认范围。已有 Issue 要先查看认领及关联 PR，独立功能不强制新开 Issue。
3. 同步 [translation.md](../translation.md) 的跑团语言说明和 [engines.md](../engines.md) 的语言处理说明。遵守 [贡献指南](../../.github/CONTRIBUTING.md)、[PR 模板](../../.github/pull_request_template.md) 和 [AGENTS.md](../../AGENTS.md)。这份中文开发计划单独留作本地参考，避免混进上游功能 PR。
4. 上线前备份测试世界并验证恢复。回退到不支持中文枚举的版本前，在新版本中将使用中文的服务器、战役和个人建团默认值换回旧版支持的语言，或恢复升级前备份。回退不删除或翻译已经写入的中文剧情。若服务器默认模型随语言改变，按存储文档验证索引重建和关键词降级。
