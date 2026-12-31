# F 阶段 · 整体验收

[返回总计划](chinese-table-language-plan.zh-CN.md) · [云端回归](#云端自动化验收) · 旧档恢复与记忆检索已实测，App 未验证

## 验收进度

**尚未通过。真实中文长团在 T33 等待模型服务恢复。** 云端 20 个验收 Job 已通过，覆盖全部 1,757 个测试文件及 11 个网页场景。旧档升级、完整备份恢复、独立进程读回、跨章召回与关键词降级已有实测记录。

## 真实中文长团

2026-12-31 · 529ffe4b7 · [实录](silent-bell-acceptance.zh-CN.md) · [逐轮 JSON](silent-bell-engine.zh-CN.json) · [问题](silent-bell-issues.zh-CN.md) · [体验](silent-bell-review.zh-CN.md)

已验证建团、中文对话与任务、拒绝和明确施法、一次完整战斗及短弓丢弃和回收、同库重载。218 条记录中同语言 story_translation 为 0。T22 原模型 429 后按房主要求切换模型，首次续接 503，随后成功完成 T22–27。T28 移动后上游 401，续接 503，恢复后仅治疗一次。T30 战斗结束，T33 再遇 401 和 503，保留未决行动。尚未完成冒险，无闭章摘要及跨章回查，未验证消耗品和奖励闭环。13 项观察中 P0 为环境阻塞，另有 P1 三项、P2 五项、P3 四项。保留原检查项待整场复核。原始日志独立私下交付。

用真实剧情模型在同一场简体中文战役中连续游玩，所有读者使用中文。记录模型名称、可获取的版本、关键回合和实际工具结果。D 阶段短测与模拟测试单独列出。

- [ ] 用中文完成建团、开场和 NPC 对话，核对任务、章节摘要与存档中的剧情原文。
- [ ] 用自然语言提出行动和拒绝，检查 GM 是否理解意图。经历战斗、施法和物品使用，核对法术位、库存等资源变化。
- [ ] 跨章节找回早先的线索，保存并重新载入战役，确认剧情能延续、角色与资源状态一致。
- [ ] 按调用类型核对全中文同语言消息的 `story_translation` 请求数为 **0**。记录连续游玩中的稳定性、体验、失败案例和已知限制。

以上检查通过并留存脱敏记录后，A～F 功能验收完成。上游 PR 整理与提交属于验收后的交付工作。

## 云端自动化验收

本轮仅在 Fork 的 `feat/spacing-independent-text` 上验收 0.53.0。使用 [Phase F 工作流](../../.github/workflows/phase-f.yml) 和 [已注册的手动入口](https://github.com/Wings-030/open-game-master/actions/workflows/dependency-audit.yml)。默认分支未改动，Actions 列表里显示为 `dependency-audit`。用下列命令选择分支和验收模式，未传 `phase_f=true` 时保留原依赖审计行为。

```sh
gh workflow run dependency-audit.yml -R Wings-030/open-game-master --ref feat/spacing-independent-text -f phase_f=true
```

- 采用上游 Linux smoke 的 GitHub 托管 `ubuntu-latest`、Node 24、`npm ci` 和 `ONNXRUNTIME_NODE_INSTALL=skip`。全量 Vitest 分 12 片，每片最多 3 个 worker，关闭矩阵快速失败。各套件使用仓库原有隔离目录、脚本模型和测试替身。保留空运行保护，按测试文件计数，专项与全量有重叠。
- [原语言对照](../../scripts/phase-f-languages.mjs)在两个进程中分别加载已合并的 0.53.0（`1c0f539dc`）与本分支。比较顺序、语言名称与标签、旗帜、区域映射、提示词、模型选择、停用词，以及 16 × 8 条探测句的词干、分词和对同语言 8 个候选的评分。仅读取模型配置。
- 在同一 Runner 上先完成生产构建，再用这份构建跑 Chromium。临时建库、模拟服务器能力和翻译数据，禁用真实推理。`embedding-language` 走模型不可用分支。仅发布测试世界的语言场景 PNG 和筛选后的 `report.json`，不发布数据库、密钥、会话、服务器日志、环境文件或 `.next`。网页证据保留 14 天，检查和构建日志保留 7 天。

### 2026-12-31 运行记录

| GitHub Actions 运行 | 验收提交 | 全量文件通过 | 静态检查与专项 | 网页 |
|---|---|---:|---|---|
| [第一轮](https://github.com/Wings-030/open-game-master/actions/runs/52928893491) | `fedc8eefe` | 1,755/1,757 | Knip 报 1 个未识别的入口，其余通过 | 构建成功，[11/11、73 张截图与报告](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/artifacts/18315052436) |
| [第二轮](https://github.com/Wings-030/open-game-master/actions/runs/52929584207) | `7af3c857e` | 1,755/1,757 | 包含 Knip 在内全部通过 | 构建成功，[11/11、73 张截图与报告](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/artifacts/18316335708) |
| [第三轮 · 最终成功](https://github.com/Wings-030/open-game-master/actions/runs/52930954306) | `ded567967` | **1,757/1,757** | 全部通过 | 构建成功，[11/11、73 张截图与报告](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/artifacts/18318111748) |

第三轮 Node 24.24.0、Vitest 5.0.3。12 个分片的 `Test Files` 合计覆盖所有 `scripts/test-*.mjs`，0 失败、0 跳过。脚本以顶层执行和自有断言判定成败，Vitest 输出的 `Tests no tests` 是未注册 Vitest 原生用例，不能据此换算断言数。

| 独立检查 | 第三轮结果 |
|---|---|
| ESLint | 0 错误、504 条警告，与上游警告数相同 |
| TypeScript | `tsc --noEmit --incremental false` 全项目通过 |
| 死代码 | `npm run dead-code` 严格未用符号及不可达代码检查、Knip 均通过 |
| 源码审计 | 名称查找 4/4、文本比较 12/12 |
| 中文专项 | 21/21 个文件通过，覆盖分词、施法与恢复、桌语言、翻译、语音、设置和能力协商等 |
| 原语言兼容 | 16/16 种语言、128/128 条样句一致 |

### 各 Job 结果与耗时

单位为分:秒，取 GitHub 记录的 Job 开始至结束时间，包含检出、安装和归档，不含排队。链接指向各轮实际执行的 Job。只有入口原有的 `audit` 按分派模式跳过，它是 npm 依赖安全审计，与必跑的两项源码审计分开。

| Job | 第一轮 | 第二轮 | 第三轮 |
|---|---|---|---|
| ESLint | [通过 4:54](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866626996) | [通过 4:01](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868861965) | [通过 2:28](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374385) |
| TypeScript | [通过 2:51](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866626982) | [通过 1:49](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868861907) | [通过 1:55](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374188) |
| dead-code | [失败 3:08](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627221) | [通过 1:51](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868862112) | [通过 2:04](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374295) |
| name-lookups | [通过 2:19](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627166) | [通过 1:11](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868861558) | [通过 1:24](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374265) |
| text-comparisons | [通过 1:56](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627065) | [通过 1:14](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868861928) | [通过 1:04](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374357) |
| Chinese | [通过 2:36](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627114) | [通过 1:27](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868861985) | [通过 1:27](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374335) |
| languages-16 | [通过 1:20](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866626934) | [通过 1:03](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868861997) | [通过 0:51](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374336) |
| Vitest (1/12) | [通过 147/147 · 5:57](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627209) | [通过 147/147 · 7:10](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868861869) | [通过 147/147 · 7:36](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374726) |
| Vitest (2/12) | [通过 147/147 · 10:43](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627193) | [通过 147/147 · 6:01](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868861844) | [通过 147/147 · 6:51](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374473) |
| Vitest (3/12) | [通过 147/147 · 12:58](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627056) | [通过 147/147 · 11:49](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868861883) | [通过 147/147 · 19:17](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374328) |
| Vitest (4/12) | [通过 147/147 · 18:34](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627313) | [通过 147/147 · 14:51](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868862014) | [通过 147/147 · 16:59](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374348) |
| Vitest (5/12) | [通过 147/147 · 9:07](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627028) | [通过 147/147 · 10:19](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868862082) | [通过 147/147 · 6:32](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374578) |
| Vitest (6/12) | [通过 146/146 · 9:50](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627174) | [通过 146/146 · 7:36](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868862159) | [通过 146/146 · 11:52](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374538) |
| Vitest (7/12) | [通过 146/146 · 10:02](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627163) | [通过 146/146 · 9:28](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868862055) | [通过 146/146 · 7:38](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374379) |
| Vitest (8/12) | [通过 146/146 · 6:22](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627295) | [通过 146/146 · 8:06](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868862230) | [通过 146/146 · 7:34](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374521) |
| Vitest (9/12) | [失败 145/146 · 9:39](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627102) | [失败 145/146 · 5:03](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868862023) | [通过 146/146 · 8:49](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374572) |
| Vitest (10/12) | [通过 146/146 · 10:45](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627172) | [通过 146/146 · 10:16](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868861996) | [通过 146/146 · 9:12](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374263) |
| Vitest (11/12) | [失败 145/146 · 10:42](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627561) | [失败 145/146 · 8:07](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868862051) | [通过 146/146 · 10:38](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374299) |
| Vitest (12/12) | [通过 146/146 · 13:32](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627222) | [通过 146/146 · 12:28](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868862097) | [通过 146/146 · 12:34](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873374546) |
| Next.js build and Phase E web | [通过 12:49](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866626686) | [通过 9:36](https://github.com/Wings-030/open-game-master/actions/runs/52929584207/job/163868862102) | [通过 12:37](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163889079231) |
| audit | 跳过 | 跳过 | 跳过 |

### E 阶段网页复验

使用 `node scripts/browser/run.mjs --only server-language,embedding-language,story-language,interface-language,rulebook-language`，通过 `--out` 将运行目录定向到 Runner 临时区。第一、二轮均为 Next.js 16.4.6、20/20 静态页面、28 条 Turbopack 警告。第二轮警告的文件及行列位置与上游 Linux 构建逐一一致。

两轮均完整通过 11 个场景。建团页在日夜主题下用 Home 键把焦点移入菜单首行，检查中文选中态、国旗、宽度和 axe，再模拟缺少中文能力的旧服务器，确认仅 16 项且不显示简体中文。手机使用 412 × 892 的触屏网页视口，桌面为 1920 × 1080。

第三轮[首次网页 Job](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163873373872)（27 分 38 秒）的构建步骤被标为失败，`always()` 摘要和归档、Chromium 安装均被标为跳过，浏览器步骤仍显示运行。其余 19 项全部完成后，停止失去进展的网页 Job。GitHub 日志接口返回 `BlobNotFound`，没有可核对的编译错误或退出码，原因未定。第二轮至第三轮仅修改两个测试和构建摘要匹配规则。以相同提交单独重跑网页，保留其余 19 项实测结果。

第三轮[第一次单独重试](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163886167586)用时 5 分 17 秒。Turbopack 编译成功，进入 TypeScript 阶段后托管 Runner 收到关机信号（`The runner has received a shutdown signal`），以 143 退出，后续网页步骤跳过。该次记录属于执行环境中断，日志未给出关机原因。没有关闭构建内的类型检查。

[相同提交的最终网页复验](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/job/163889079231)通过，整轮 20 个验收 Job 成功、0 失败，入口的依赖审计跳过。[生产构建](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/artifacts/18316848512)用时 7 分 13 秒，20/20 个静态页面生成，28 条警告的文件及行列位置仍与上游一致。浏览器步骤用时 4 分 14 秒，11 项通过、0 失败、0 跳过。下表为最终场景计时（秒）。[网页截图与报告](https://github.com/Wings-030/open-game-master/actions/runs/52930954306/artifacts/18318111748)保留至 2027-01-14 09:12 UTC。

| 场景 | 桌面 | 手机 |
|---|---:|---:|
| embedding-language | 13.129 | 6.911 |
| server-language | 13.461 | 7.759 |
| rulebook-language | 3.036 | 未定义 |
| **server-language-creator** | **61.170** | **50.464** |
| interface-language | 19.100 | 10.574 |
| story-language | 27.716 | 15.800 |

### 失败归属与处理

[上游 0.53.0 的 Linux smoke](https://github.com/Lebbitheplow/open-game-master/actions/runs/52923236457) 在同一基准提交上 11 个 Job 全部通过。比对 `1c0f539dc` 和本分支的源码，以下三项均由本分支新增的测试入口或兼容代码触发。修订范围为工具配置与验收测试，没有改动 `src/` 或刷新源码审计清单。

| 首轮失败项 | 根因与处理 |
|---|---|
| [Knip](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627221) | D 阶段 `bd1616c0b` 新增的 `check-chinese-restore.mjs` 由 `test-chinese-play.mjs` 用 `execFileSync` 按路径启动。Knip 看不到静态导入。`7af3c857e` 在 `knip.jsonc` 的 `entry` 中与同类子进程并列登记，仍检查脚本内容。 |
| [分片 9 · Workshop 导入重试](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627102) | E 阶段 `68ff09e1b` 在 `if (!campaignId)` 内、POST 之前增加能力探测与语言过滤。旧正则要求下一行立即发请求。`ded567967` 核对两条前置语句、唯一的创建请求、POST 方法和过滤后的提交草稿，保留重试使用原战役 ID 与失败提示检查。 |
| [分片 11 · 服务器能力标记](https://github.com/Wings-030/open-game-master/actions/runs/52928893491/job/163866627561) | 语言选择器改用 `visibleTableLanguages` 后，原扫描只识别引号包裹的标记，漏掉直接读取的 `turkishTableLanguage` 和 `chineseTableLanguage`。`ded567967` 逐个检查注册标记，核对选择器调用和属性读取，分别开关对应能力并比较整个语言列表，确认仅增减指定语言。 |

## 可选验证与已知边界

以下项目均不影响本次功能验收。

- **App 未验证**。手机视口仅覆盖移动网页。旧独立客户端连接新服务器的兼容风险见 [E 阶段记录](phase-e-compatibility.zh-CN.md)。
- **生产 HTTP 服务重启未单独验证**。已有两次独立进程打开和读回恢复库的记录。长团只需验证存档重新载入后可继续游玩。
- **英文读者与英文桌对照可省略**。双读者翻译和在线切换已有网页场景覆盖。未实测同场景英文桌的耗时与费用，不给出量化节省结论。

## 0.53.0 本机历史回归与恢复记录

本轮在 `feat/spacing-independent-text` 的 `49221dbbb` 上验证。Windows，Node 22.24.0，Vitest 5.0.3。所有存档、玩家和剧情均为隔离测试数据。本机证据目录为 `.theme-preview/f-49221/`，不提交数据库、密钥和原始日志。

### 2026-12-31 暂停时的进度

| 检查 | 结果 |
|---|---|
| 全项目 ESLint | 0 错误、504 条警告。分支涉及文件中的 6 条对应上游已有代码 |
| 源码分类审计 | 名称查找 4/4、文本比较 12/12 通过，未修改分类清单 |
| 依赖审计 | Windows 上 `audit:check` 未能启动 npm。单独运行 `npm audit --json` 并复用仓库判定逻辑，2 条公告涉及 7 个中风险依赖项，0 高危、0 严重 |
| 全量 Vitest | 手动中止，日志记录 113 个文件通过，共 1,757 个文件，未取得全量结论 |
| TypeScript、死代码与网页生产构建 | 网页编译完成，在类型检查阶段因内存压力中止。未运行 `npm run dead-code`。原构建已被覆盖，当前 `.next` 缺少 `BUILD_ID` |
| E 阶段 | 本轮未复跑网页。沿用上轮 9/11 的历史记录，建团页桌面与手机待验。App 未构建、未验证 |
| 服务重启 | 禁用模型后，用 `scripts/lib/boot-server-db.mjs` 依次启动两个独立进程。每次只打开一次恢复库，17 个战役的语言、六章消息与摘要、六条场景的 ID 和向量长度、法术位均通过。见 `boot-db1.log` 和 `boot-db2.log`。未完成生产 HTTP 服务器重启验证 |

当时已按要求停止本机构建、测试和排队任务，后续自动化转到云端。本机未调用真实剧情大模型，未开展实团与英文对照。

### 原有 16 种跑团语言

用上游 0.53.0（`1c0f539dc`）和开发分支分别读取原来的英语、丹麦语、荷兰语、芬兰语、法语、德语、匈牙利语、印尼语、爱尔兰语、意大利语、挪威语、葡萄牙语、俄语、西班牙语、瑞典语、土耳其语。逐项比较顺序、名称、标签、旗帜、区域映射、完整跑团提示词、默认向量模型及停用词表，16/16 一致。每种语言用仓库自带的 8 条探测句交叉检索，128 条样句的词干、分词和对同语言 8 条候选的关键词评分全部一致。结果见本机 `matrix.log`。这轮对照覆盖语言处理和检索，未评估各语言的真人对话体验。

### 旧档、备份与模型切换

1. 用 `v0.51.1`（`2d9e91a4f`）的建团与数据库代码生成加密旧档。16 个原语言战役各保留一种语言，另一个法语战役保存六章中文原文和摘要，第七章处于开启状态。用 `odm-backup.mjs` 打包，再用 `odm-restore.mjs` 恢复到新目录。
2. 用本分支打开恢复副本，确认新增的 `encounters.prepared_source`、`factions.reach` 和 `private_entries_told` 标记从无到有。将法语战役切到简体中文，服务器仍为英语。前后逐项核对其余 16 个战役语言、角色 ID、装备存储值、三环法术位（已用 1/2）、消息 ID、原文、章节 ID、摘要和开放章节。数据库完整性和外键检查通过。当前内容包会在读取时补齐匕首和施法材料包的重量，存档中的装备 JSON 没有变化。
3. 先用真实 `Xenova/all-MiniLM-L6-v2@fp32` 索引六章，再将服务器语言设为简体中文，按启动流程切换为 `Xenova/multilingual-e5-small@q8`。旧模型的六条摘要向量和六条场景向量全部清空，随后重建 12/12，待补数为 0。场景 ID 与原文不变，每条场景向量 384 维、1536 字节。
4. 升级后再次打包并恢复到另一空目录。两轮恢复均返回 `integrity=ok campaigns=17 users=1 messages=6`。核对升级后备份的加密配置、上传、生成图片、生成音频和模型目录的样本文件。模型权重使用项目本地缓存，备份包中模型目录以样本文件验证。新进程重读恢复库，重复角色、语言、章节、向量标记和场景检查。证据见 `old.log`、`up3.log`、`pack.log` 和 `online.log`。

### 第七章回查历史

用恢复库调用 `searchScenes` 和 `handleRecallStory`，候选还包括第一章修船、第三章卖面粉。四个改写问题对六章标题和摘要的关键词评分全为零，真实模型中文探测返回 `reads`。四次首条结果均命中预期章节，序号、场景正文和工具返回原文一致。下表只列测试消息 ID 的前八位，完整章节、消息和场景 ID 见本机 `online.log` 与 `offline.log`。

| 语义问题 | 首条结果及消息 ID 前缀 | 余弦相似度 | 离线关键词 |
|---|---|---:|---|
| 开门的金属物件放在哪家旅店的地窖？ | 第 2 章 · `6dcbee67` · 铁匠把黄铜钥匙锁进酒馆地下室的木箱里。 | 0.8932 | 黄铜钥匙 |
| 谁负责救治受伤的军人？ | 第 4 章 · `fc89889e` · 医师用草药止血，给负伤的士兵包扎伤口。 | 0.8966 | 医师止血 |
| 演奏音乐时谁在起舞？ | 第 5 章 · `6883135b` · 乐手在广场上拉起小提琴，孩子们跟着跳舞。 | 0.8892 | 小提琴 |
| 野兽留下的爪印通往何处？ | 第 6 章 · `e03bf7d8` · 猎人在雪地辨认出狼群的足迹，沿着山谷追赶。 | 0.8655 | 狼群足迹 |

另起进程使用空模型目录并禁止远程下载，实际发生 `ModelFileNotFoundError`，中文探测返回 `unavailable`。上表四组关键词各只返回对应场景，相似度均为 0。无关词「月球飞船」返回无匹配。在事务内移除场景索引，四组关键词又都命中正确的章节摘要。回滚后六条场景仍在。测试使用固定中文样本，未调用剧情大模型。

## 验收后交付

- **名称审计**。运行 `test-name-lookups.mjs` 和 `test-text-comparisons.mjs`。新增或减少匹配点时，逐项核对 `scripts/name-lookups.json`、`scripts/text-comparisons.json` 的分类和差异。不能只为通过测试批量刷新计数。

- **提交范围**。核对 A～F 的功能和测试差异，排除独立汉化、Fork 专用工作流、计划与实测日志。复核 [translation.md](../translation.md) 和 [engines.md](../engines.md)。
- **上游 PR**。按 [贡献指南](../../.github/CONTRIBUTING.md)、[PR 模板](../../.github/pull_request_template.md) 和 [AGENTS.md](../../AGENTS.md) 整理一个 PR。用英文说明用途、默认值、兼容边界和回退步骤，附选择器截图，分列真实长团与模拟测试结果，关联 [#1728](https://github.com/Lebbitheplow/open-game-master/issues/1728)。提交和回链另行安排。

## 备份与回退

上线前备份测试世界并验证恢复。回退到不支持中文枚举的版本前，在新版本中将使用中文的服务器、战役和个人建团默认值换回旧版支持的语言，或恢复升级前备份。回退不删除或翻译已经写入的中文剧情。若服务器默认模型随语言改变，按存储文档验证索引重建和关键词降级。
