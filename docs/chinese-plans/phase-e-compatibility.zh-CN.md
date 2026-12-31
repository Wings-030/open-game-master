# E 阶段 · 界面与版本兼容

[返回总计划](chinese-table-language-plan.zh-CN.md) · 代码修复、单测与部分网页实测完成（待生产构建复跑其余网页场景；App 缺构建未验证） · `68ff09e1b`

## 阶段目标

在网页与 App 验证语言选择、在线切换和新旧服务器兼容。

## 具体任务

1. 逐一检查安装向导、管理后台、建团页、个人默认值和桌内设置。核对快速开始预览、战役种子语言和权限。
2. 交叉测试新旧客户端与服务器，覆盖能力信息加载中、刷新、重连、提交设置和不支持中文时的回写。
3. 在旧战役中切换中英文，包含翻译尚未返回的情况。检查历史原文和资源，追踪阿弗纳斯战后两条英文消息的显示来源。
4. 运行网页与 App 场景，保存日夜主题和手机宽度截图，更新 [跑团语言说明](../translation.md)。

**完成标准**　受支持的服务器可保存中文，旧服务器不会收到未知值，普通玩家无法替房主改语言。切换不改写历史，网页与 App 各有实测记录，缺少构建时明确标为未验证。

## 入口、权限与版本兼容实测与修复

### 能力协商与全入口排查

- **共享兼容纯逻辑**：新增 [table-language-compat-logic.ts](../../src/lib/language/table-language-compat-logic.ts) 与单测 [test-table-language-compat.mjs](../../scripts/test-table-language-compat.mjs)（7 项通过）。保留全局 `hostOffers(null, ...)` 原语义不变，在各语言入口与提交边界统一按 `hostAcceptsTableLanguage` 拦截未确认或旧服务器上的 `chinese`，同时保留已保存的 `chinese` 值不被加载中的能力状态隐藏或覆盖。
- **安装向导**（[SetupWizard.tsx](../../src/app/setup/SetupWizard.tsx)、[draft.ts](../../src/app/setup/draft.ts)、[patches.ts](../../src/lib/setup/patches.ts)）：修复首次安装时 `/api/capabilities` 晚于首屏挂载返回导致漏掉中文浏览器预填的竞态；`welcomePatch` 未确认 `acceptsChinese: true` 时不发送 `serverLanguage: "chinese"`，且已保存值不变时返回 `null` 不覆盖。
- **管理后台**（[AdminSettingsPanel.tsx](../../src/app/admin/AdminSettingsPanel.tsx)）：保存前若草稿为 `chinese` 且能力尚未返回，先等待 `loadCapabilities()`，再经 `tableLanguageForAdminSave` 过滤——旧服不发送未知枚举，新服能力未就绪时省略该键以保留原有值。
- **建团页与个人默认值**（[CreateCampaignDialog.tsx](../../src/app/CreateCampaignDialog.tsx)、[capabilities.ts](../../src/app/create-campaign/capabilities.ts)、[game-settings-options.ts](../../src/lib/schemas/game-settings-options.ts)）：`ServerCapabilities` 补齐 `features` 并收紧 `tts.provider` 联合类型；旧服在 `withCapabilities` 中剥离不支持的 `chinese` 且不记入 `wanted`；创建战役（`POST /api/campaigns`）与保存个人默认值（`PUT /api/profile/campaign-defaults`）提交前均按主机能力清理。同步 `TABLE_LANGUAGE_HELP` 为六国词库已有译文。
- **快速开始预览与战役种子**（[one-shot.ts](../../src/lib/starter/one-shot.ts)、[pregens.ts](../../src/lib/starter/pregens.ts)、[StarterDialog.tsx](../../src/app/home/StarterDialog.tsx)、[PregenPicker.tsx](../../src/app/campaigns/[campaignId]/PregenPicker.tsx)）：新增中文快速开始冒险《髓渡村的无声钟》及预设英雄中文介绍（保留英文 SRD 规则名），`locale === "zh"` 创建快速开始战役时自动设置 `tableLanguage: "chinese"`；修复切换界面语言后弹窗缓存不重新请求 `/api/starter` 的问题。确认 `runStorySetup` 已统一包裹 `withLanguage`。
- **桌内设置与探测**（[GameSettingsPanel.tsx](../../src/app/campaigns/[campaignId]/GameSettingsPanel.tsx)、[use-embedding-warning.ts](../../src/lib/use-embedding-warning.ts)）：桌内提交新语言前校验主机能力，未确认时不向旧服发送 `chinese`；嵌入模型探测等待主机确认后再请求 `?language=chinese`，避免旧服返回 400。
- **权限核验**（[test-settings-table-language.mjs](../../scripts/test-settings-table-language.mjs)，7 项通过）：管理接口要求管理员权限（未登录 401，普通用户 403）；战役设置接口要求 `requireStoryAuthority`（普通玩家返回 403 且语言不变，AI 团仅房主/队长、人类 GM 团仅 GM 可修改）。
- **旧客户端连新服务器评估**：未升级旧客户端收到 `chinese` 时，`Select.tsx` 安全回落为占位符且不改动已保存值，但 `VoicePicker.tsx`（`NarratorLanguageNote`）与 `EmbeddingLanguageLine.tsx` / `embedding-language-text.ts` 直接读取 `TABLE_LANGUAGE_NAMES[language].english` 在触发对应提示时会抛出 `TypeError`。本分支客户端已统一改用 `tableLanguageLabel()` 容错；若需兼容尚未升级的旧版独立客户端，需另在客户端仓库补充同类空值回退。
- **关联界面抽查**：角色卡技能名、战斗地图标签、导出（含 CJK 字体回退）与中文规则书搜索（`searchChinese`）均无回归。

## 在线切换与战后系统消息追踪

### 阿弗纳斯两条战后系统消息

两条消息均以 `authorType: "system"` 写入数据库，不经过剧情翻译（`isStoryText` 为假），网页与 App 统一经 `SystemMessage` → `translateSystemNote`（[MessageParts.tsx](../../src/app/campaigns/[campaignId]/MessageParts.tsx)）渲染：

| 存档原文 | 排查结论 | 修复与玩家实际所见（中文界面） |
|---|---|---|
| `The fight is over.` | 由 [encounter-logic.ts](../../src/lib/dm/encounter-logic.ts) 写入英文原文，[MessageParts.tsx](../../src/app/campaigns/[campaignId]/MessageParts.tsx) 与 [zh.json](../../src/lib/i18n/zh.json) 原本已有精确翻译规则 | 无需改动，中文玩家界面已渲染为「**战斗结束了。**」 |
| `Found on the fallen: 14 金币.` | 由 [hoard.ts](../../src/lib/dm/hoard.ts) 生成时，币种已按 `zh.json` 格式化为 `14 金币`，但 5 条战利品模板键在六国词库和 `translateSystemNote` 中均缺失，导致退回英文前缀并直接落库与显示 | 在六国词库（`fr/es/de/zh/tr/ru.json`）补齐 5 条战利品键，并在 `MessageParts.tsx` 补上渲染期规则：新中文桌直接存「**在倒下的敌人身上找到：14 金币。**」，已有阿弗纳斯旧档与英文桌存档在中文界面也显示为「**在倒下的敌人身上找到：14 金币。**」 |

### 旧战役在线切换中英文与在途翻译竞态

验证 `PATCH /api/campaigns/[campaignId]/settings` 只更新 `game_settings_json`（及未手选时的旁白音色），不改写历史消息原文、已关闭章节摘要、角色 ID、物品、金币或法术位；重载后按新语言重新判定读者视图（中文桌中文读者 `story_translation` 为 0，切回英文后恢复翻译）。同时修复 4 处在线切换竞态：

1. **新桌语言待翻译队列继续调用模型**（[story-translation.ts](../../src/lib/dm/story-translation.ts)）：新增 `onTableLanguageChanged` 清空已成为当前桌语言的排队任务，并在 `translateMessage` 入口校验 `menuLocaleOf(tableLanguage) === locale`。
2. **在途 `makeTranslation` 切语言后仍写库/推送**（[story-translation.ts](../../src/lib/dm/story-translation.ts)）：在 `making()` 键中纳入 `tableLanguage`，模型返回后复核 `current.gameSettings.tableLanguage === startedLanguage`，已切换则丢弃过期译文。
3. **在途 `lineForTable` 切语言后写入旧语言译文**（[story-translation.ts](../../src/lib/dm/story-translation.ts)）：模型返回后复核当前桌语言，已切换则回退保留玩家原话。
4. **客户端在线语言状态与译文缓存残留**（[settings/route.ts](../../src/app/api/campaigns/[campaignId]/settings/route.ts)、[useCampaignStream.ts](../../src/app/campaigns/[campaignId]/useCampaignStream.ts)）：切换语言后服务端实时广播 `story_languages`；前端 `campaignReducer` 在 `storyLocaleOf` 变化时清空 `translating` 加载态并清除不匹配 locale 的旧译文视图。

## 自动化验证记录

- **类型与代码检查**：全项目 `npx tsc --noEmit` 通过（0 错）；所有改动文件 `npx eslint` 0 错。
- **源码审计**：`node scripts/test-name-lookups.mjs`（4/4 通过）、`node scripts/test-text-comparisons.mjs`（12/12 通过；在 `name-lookups.json` 与 `text-comparisons.json` 登记了 `MessageParts.tsx` 新增 2 处战利品系统行展示规则，并移除了 `CreateCampaignDialog.tsx` 已收紧为联合类型的 1 条旧 `str-eq`）。
- **单测与集成测试（22 个套件全部通过）**：
  - 兼容与入口：`test-table-language-compat`（7）、`test-settings-table-language`（7）、`test-starter`、`test-setup-wizard`（21）、`test-campaign-defaults`（12）、`test-campaign-creator-flow`、`test-create-campaign-options`、`test-server-language`、`test-table-language`、`test-embedding-language`、`test-rulebook`
  - 翻译、切换与系统消息：`test-i18n-gettext`（含 `localeOfServerLanguage("chinese") === "zh"`）、`test-untranslated-text`（8）、`test-reader-distances`（9）、`test-story-language`（8）、`test-story-translation`（19）、`test-table-language-calls`（10）、`test-system-lines`（8）、`test-enforce-treasure`（9）、`test-enforce-fight-end-line`（7）、`test-campaign-reducer`（29）

## 浏览器与 App 实测清单

已更新 [docs/translation.md](../translation.md)（补充在线切换历史不变及能力协商说明），并更新 5 个浏览器场景脚本（`140-server-language`、`141-server-language-creator`、`140-embedding-language`、`141-rulebook-language`、`176-story-language`）与 [scripts/browser/lib.mjs](../../scripts/browser/lib.mjs)（`newContext` 固定 `locale: "en-US"`，避免中文系统默认以中文界面启动导致英文基线断言误判）。

| 范围 | 场景 | 状态 | 说明 |
|---|---|---|---|
| 网页（`next dev` + 隔离库 + Chromium 159） | `server-language-desktop` | **已通过**（26.9s） | 17 种语言、日/夜主题默认与展开 `简体中文` 及选中记忆提示截图、键盘聚焦、`#admin-language` axe 无障碍通过 |
| 网页（`next dev` + 隔离库 + Chromium 159） | `server-language-phone` | **已通过**（10.5s） | 手机宽度日/夜截图、触发器与选项行 ≥ 40px、无截断、axe 无障碍通过 |
| 网页（`next dev` + 隔离库 + Chromium 159） | `rulebook-language-desktop` | **已通过**（8.2s） | `Accept-Language: zh-CN` 返回中文火球术页面与 `/api/rulebook/search?q=火球` 命中 |
| 网页（生产构建 `next start`） | `embedding-language`、`server-language-creator`、`interface-language`、`story-language` | **待生产构建复跑** | 场景中文用例、旧服隐藏 16 项检查、日/夜+手机截图与在线切换断言均已编写并 lint 通过；本次未执行 `npm run build`，开发模式存在首页 hydration 检测差异，留待 F 阶段生产构建后统一通过 `next start` 全量跑通并归档截图 |
| App（`--app <client>/mobile/www`） | 全部语言场景 | **未验证（缺少客户端构建）** | 本地无 `open-game-master-client` / `mobile/www` 构建，本次仅验证网页端 |

[浏览器与 App 检查命令](phase-f-acceptance.zh-CN.md)
