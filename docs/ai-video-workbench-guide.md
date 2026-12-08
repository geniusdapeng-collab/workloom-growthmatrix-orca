---
guideVersion: 2026-12-09.1
productId: workloom-growthmatrix-orca
repository: geniusdapeng-collab/workloom-growthmatrix-orca
---

# Matrix 内置 AI 工作台：把视频需求交给系统

本指南供本仓内置 AI 工作台、数字员工及连接本仓的外部 Agent 使用。接到视频需求后，先读完整指南，再保留完整需求、选择入口、检查依赖，最后调用既有工位并核对回执。指南可被 CLI 和 MCP 读取，读取本身只访问本仓固定文件，不启动服务、不调模型、不生成媒体。

本仓是 Matrix 隔离实验副本。本指南按 Matrix 当前代码编写；不可拿 Growthtest 的 `film-standard-post.mts`、`standard-post-contract.ts` 或 native standard-post 修复当成本仓已有能力。

**当前出片口径：供应商成功渲染的镜头默认接受，直接进入本仓正式后期。** 不再对已成功源片做人物、服装、动作、黑画面、原始帧率/尺寸/精确时长、音频、对白、口型、canary 或模型/人类二次品质放行，也不由这类结论触发重渲染、ASR 或 TTS。保留真实项目/镜头/taskId/源请求与文件摘要，旧品质失败记录原样留存；代码配方变了不代表必须再花钱生成。文件缺失、摘要被改、供应商真实失败、实际加工失败与最终请求的导出合同仍如实失败。

## 1. 首先读取这份指南

源码目录下：

```bash
node scripts/workloom-agent.mjs list
node scripts/workloom-agent.mjs describe growth.video.workbench.guide
node scripts/workloom-agent.mjs invoke growth.video.workbench.guide
```

MCP 工具名为 `workloom_growth_video_workbench_guide`，参数只能是 `{}`。CLI 返回 `result.content` 为本文件完整 UTF-8 正文，另含固定路径、产品标识、版本、字节数和 SHA-256；保存或传给下一位员工时应核对摘要。缺文件、文档版本不符、非法 UTF-8、符号链接、错产品或超过 512 KiB 都会失败，不能把错误或截断文本当成指南。

安装客户使用随安装目录提供的 Node 和 `runtime/scripts/workloom-agent.mjs`，产品根是同目录的 runtime；完整指南随运行载荷分发。旧载荷若没有此能力，或调用报固定指南缺失，先更新载荷，再读取本仓文档；不能改调任意文件读取或借用别仓指南。`WORKLOOM_VIDEO_ARTIFACT_ROOT` 仅调整生产产物读取根，不改变指南固定位置。外部工作台接入详见 [CLI/MCP](agent-cli-mcp.md) 和 [Agent 客户端](AGENT-CLIENTS.md)。

## 2. 把用户的完整需求保留下来

**按每条短片重新规划，不把成功样片变成固定模板。**总时长遵循用户明确要求；用户未指定时，由视频管线结合目标平台、内容和预算提出方案，并标明这是系统规划。镜头数、逐镜时长和镜头编排由正式视频管线按叙事、商品展示、台词、节奏、可用素材及当前生成能力自主拆分；只有用户明确指定的项才作为作业固定项。工作台不得沿用上次的「6 镜」「每镜 5 秒」或镜头顺序替管线做决定。版本数按本次需求和所选正式交付入口核对。

先把需求原文和结构化约束写入项目档案 `brief.json`，并记录其 SHA-256。没有用户给出的信息写「未提供」，不得自动补成事实。至少保留：

| 字段 | 必须留下的内容 | 下游核对位置 |
|---|---|---|
| `requestOriginal` | 用户完整原话及后续修订 | 原稿档案、冻结 document、交付说明 |
| `durationSec` / `aspectRatio` / `resolution` / `platform` | 时长、比例、尺寸、投放平台 | 项目意图、逐镜时长、媒体实测 |
| `title` / `subtitle` / `dialogue` | 标题、字幕语言/方式、台词原文与说话人 | 镜头卡、字幕、音轨核查 |
| `character` / `authorization` / `product` | 角色/真人 ID、授权期限、商品锚点与素材来源 | 角色/真人/商品档案、引用及镜头卡 |
| `soundPolicy` | 原生对白是否必须保留，是否允许配音/TTS、音乐及音效偏好 | 执行前能力检查、音轨与交付清单 |
| `style` / `mustInclude` / `mustNotInclude` | 画面偏好、必须出现和禁止改动的内容 | 分镜与交付逐项核对 |
| `maxBudgetCny` / `deliverables` | 预算、母版/字幕/封面/变体要求 | 服务工位预算、台账、文件回执 |

示例档案（数字是用户明确要求的例子，不能作为其他项目默认）：

```json
{
  "requestOriginal": "用我已授权的角色拍一支27秒竖屏品牌故事，保留片段原生对白，中文字幕，轻快配乐，交母版和封面。",
  "durationSec": 27,
  "aspectRatio": "9:16",
  "platform": "抖音",
  "soundPolicy": {"preserveNativeDialogue": true, "allowTts": false},
  "deliverables": ["master", "subtitles", "cover"],
  "authorization": "待从现有角色档案核对"
}
```

短标题只用于路由和展示，不能取代完整档案。尤其不要把长需求裁到 `core.task.dispatch.title` 的 120 字符以内后声称约束已经完整传入；该接口没有 brief/document 字段，`goalRef` 也不是任意文件读取入口。

## 3. 三个常见场景，选对入口

| 场景 | 入口与动作 | 必须停止的条件 |
|---|---|---|
| 新做一条有明确商品的营销片 | 内置视频 Studio 建项目，分流营销；核对商品档案和 G1，再形成镜头卡 | 商品来源/授权缺失、分流待澄清、预算或依赖未就绪 |
| 已有叙事项目和冻结镜头卡，需要继续后期或取件 | `video.film.start` 运行固定阶段；同一 `invocationId` 查 `video.film.receipt`、`video.film.artifact` | 原稿/阶段/文件摘要不符、项目不属当前成员、未知执行状态 |
| 成功渲染镜头继续剪辑，保留源节目音轨并禁止自动 ASR/TTS | 用同仓成功任务与字节证据复用源片，运行本仓默认正式后期；voice 默认保留源音 | 来源证据不符、文件不可读取或实际加工/请求导出失败；不得自动统一旁白或重生成 |

通用岗位问询可用 `core.task.dispatch` 自动选岗或指定 `presetKey`，它适合职责、缺口及短目标问询。调用视频生成时应使用视频专用入口并保留完整原稿。岗位名称、一次工具成功、CLI 退出码 0 都不能证明整片已经交付。

## 4. 内置视频 Studio：新项目与预生产

PC 入口为 `/ai-video/assets?tab=studio`。服务端过程是 `video.studio.start`（不是现有 CLI/MCP 清单里的能力 ID）。它接收 `intent`（1–2000 字符）、可选 `metadata`、`projectId` 与 `route=auto|marketing|narrative`；完整 brief 可放进 `metadata.brief`，用户原文也要留在档案。此 metadata 的传输不代表每个下游约束都会自动执行，必须逐项核对。

重要现存限制：Studio 的新项目和补跑分支都调用 `buildPipelineIntent(..., {durationSec: 30, ...})`。因此「27 秒」等非 30 秒需求不能靠在 title/metadata 写一遍就算完成。启动前要明确这个差异，预生产后核对形成的意图、文稿和镜头卡；发现被改成 30 秒时停止，不得未经授权静默接受或花钱渲染。需使用能显式保存该请求的已有项目/冻结 document/CLI 镜头卡路径，并验证真实时长；不能本次擅自修改这段管线机制。

默认 `auto` 进行营销/叙事/口播分流。返回 `kind=clarify` 时保留 `question/missing/signals`，补齐必须信息后再继续；不能用强塞 `route` 替用户决定商品信息。返回 `kind=routed` 后保留 `projectId/runId/pipeline`。口播解说片会给出 `shotbookId` 与下一步 `video.explainer.saveScript/shotbook/submit/finalize`，按该专用链执行，不塞入叙事影片工位。

预生产核对点：商品/角色/授权档案、剧本与逐镜卡、镜头时长、对白和声音政策、平台与比例、预算、定妆验收。真人参考只用受授权 `asset://` 通道；不得直传真人照片绕过平台。默认陈卓是本仓随附角色，只有用户未指定角色且适用时才沿用，不能替换用户指定的真实人物。G5 定妆放行由人类验收，机器像不像结论只留证；不能代签。

## 5. 服务端固定影片工位：已存在的项目

先 `describe video.film.start` 读取当前契约。本人成员已有的叙事/营销项目、完整 JSON document（含 `shots[]`，最多 4 MiB）、固定 stages、idempotencyKey 必须具备；不能用任意脚本、shell 或输出路径代替工位输入。options 的真实白名单在 `normalizeFilmJobRequest`，未知选项会拒绝。

在受控客户端把已验收的完整镜头卡装入 document，准备 `film-request.json`，再调用：

```bash
node scripts/workloom-agent.mjs describe video.film.start
node scripts/workloom-agent.mjs invoke video.film.start --input-file film-request.json
node scripts/workloom-agent.mjs invoke video.film.receipt --input-file receipt-request.json
node scripts/workloom-agent.mjs invoke video.film.artifact --input-file artifact-request.json
```

请求结构如下；示意文字必须换成真实项目和镜头卡，不能原样提交：

```json
{
  "projectId": "VID-已有项目编号",
  "document": {"brief": {"requestOriginal": "完整需求原文"}, "shots": ["替换为完整真实镜头对象"]},
  "stages": ["spec", "compose", "color", "subtitle", "bgm", "cover", "mux", "master"],
  "options": {"routeKind": "narrative", "subtitleMode": "both", "reviewPolicy": "off"},
  "maxBudgetCny": 100,
  "idempotencyKey": "该次逻辑请求的稳定唯一键"
}
```

`maxBudgetCny=100` 只是结构示例，应替换成用户实际批准预算；缺预算不代表无限费用。新生成保留预生产规范、授权、预算与支付要求；有真实成功源片时直接续用后期，不重做生成资格或源片品质放行。服务端已接线 `FullChainFilmWorker`：冻结原稿和摘要，运行固定 CLI 工位，通过父通道处理受限组件调用、期限与预算；后期接收只读取实际文件与技术回执，不调用品质模型，也不为品质评审预留费用。它不是任意本地 shell 代理。

回执输入为 `{"invocationId":"真实调用 UUID"}`；取件输入再加 `"index":0`，索引必须来自实际回执。保存 `result.artifact.base64` 前核对 MIME、长度与 SHA-256。pending 继续查原调用；超时或状态未知保留原幂等键，不再派一次。相同键相同参数重查原请求，同键异参会拒绝。`core.task.cancel` 不提供影片异步作业或外部动作的假回滚。

服务工位默认保持 `dataMode=unverified`；来源可核对不等于用户业务结果已验收。固定阶段成功后仍要检查最终文件和需求。

## 6. 有终端的 Agent：沿用本仓 CLI

需要本仓锁定的 Node/pnpm、完整工作区依赖、ffmpeg/ffprobe、素材和授权。先读 [ai-video runbook](../bundles/ai-video/README.md) 和 [交付规范](video-delivery-and-revision.md)。密钥从既有受控环境/密钥文件读取，不写入 brief、命令文本、日志或提交。

```bash
pnpm video:doctor
pnpm exec tsx scripts/tools/route-video.mts --title "本次需求的短标题" --brief work/film/brief.json --out work/route.json
node scripts/workloom-agent.mjs invoke growth.video.production.plan --input-file plan-request.json
```

分流前核对 brief 文件确实存在且是合法 JSON（当前 route CLI 的缺文件路径不会替你保留 brief）。上面的规则分流不带 `--llm`；只有明确授权且需要仲裁时才启用它。`production.plan` 是预览，返回本指南锚点、前置检查和建议命令，不生成分镜/视频，也不保留其 title 以外的全部需求。复制建议命令后，把原始 `--brief` 和真实 `--shots` 路径保留下来。

- 已成功但旧品质失败的原片保留原记录，真实来源/当前字节通过后直接正式后期；新生成只限缺失或用户明确授权改变的点名镜。
- 镜头级清晰度/去雾在共享归一化层执行：默认 `--clarity auto`，只有黑位与细节共同支持“发灰/发糊”时才进入 `light/medium/strong`；2026-10-18 起强档半径收到 7×7、CAS 0.25，变体最终 look 不再叠加旧的固定 `conservative` 锐化。逐镜计划写入交付清单，显式 `--clarity off|light|medium|strong` 可覆盖自动判定。
- 同时请求字幕与弹幕时，两者合并进同一份 ASS、只编码一次，输出 `*.burned.danmaku.mp4`；字幕与弹幕 proof 绑定同一输出 SHA。1080P 文字层使用 `libx264 medium/CRF16`，UHD 使用 `medium/CRF14`。
- `edit:fastlane` 默认只执行各变体自己的调色；`--segment-color` 改为显式请求，避免“共享分段 LUT + 变体 look”两层创作调色叠加。
- 原节目音频默认保留，静音/黑帧/低分辨率/不同帧率源片不被品质阈值拒绝；工具实际解码、拼接、混音或导出失败必须返回错误。
- 显式提供音轨/分轨必须真实四角色、来源和签章授权齐备；null/false/空或非法结构不能静默当成省略。返修同理。
- 字幕默认完整文本与条目，弹幕没有默认 20 字/8 并发抽稀；有效限制只在用户明确请求时生效并如实报告。
- Color 的 best/match 和封面按明确方案一次本地执行；调色批次完整回传每项，有失败时 CLI 非零退出。没有默认残差、像素差、身份或整图模型品质裁决。
- 后期包与 HTTP 技术凭据只核对真实加工、来源/权限、版本和请求导出。历史签章保持可验证兼容，不要求重新补画面/声音质量证据。

固定执行形式见 runbook，核心参数是：

```bash
pnpm exec tsx scripts/tools/full-chain-film.mts \
  --shots work/film/shotlist.json --brief work/film/brief.json --project VID-真实项目 \
  --work-dir work/vm-VID-真实项目 --out work/out-VID-真实项目 \
  --route work/route.json --platform 抖音 --fps 24 \
  --subtitle-mode burn --review-policy off
```

新生成会使用用户已配置供应商/组件并可能产生费用；读取指南和计划并未授予费用权限。新营销片先确认商品档案/G1，真人先确认授权和清单；新逐镜卡通过 spec 后才提交。已成功镜头按真实 taskId、源请求与原文件 SHA-256 复用，即使旧品质分为 0 或历史记录为 failed 也直接进入后期；供应商 rejected/failed 或文件被改不属于成功复用。不删除旧失败记录，不因组件版本变化重生成；同一成功素材续跑不要求重新配置图片/视频生成或品质模型密钥。

## 7. 声音、后期和既有素材的真实边界

本仓普通链默认是 `voice → compose → color → subtitle（烧录）→ bgm → cover（烧封面）→ mux → master` 的单母版。`deliver` 多版本与 danmaku/sfx 都只在显式请求时加入。**voice 默认沿用成功片段的节目音轨，不核听、不做 ASR/口型/对白品质审核、不自动补 TTS。** 仅用户明确要求统一旁白时，服务 options `unifiedNarration` 或 CLI `--unified-narration` 才调用实际配音加工；工具失败如实失败，不偷偷改用口播片。无音轨的成功片段也可进入后期，所需无声时间轴由实际合成工位产生，不能声称它原本有人声。

Matrix 没有 Growthtest 的命名入口 `film-standard-post.mts` 或其 `standard-post-contract.ts`。本仓现有默认正式后期已可接收成功源片并保留原节目音作为加工来源；是否最终满足用户逐项要求，应看本仓实际回执与导出。`sourceAudioPreserved`/`original-program-bytes` 表示使用原节目音作来源，不是逐字节不变的最终音频承诺；剪辑、混音或编码会生成新文件，不能冒充签章独立分轨。

手工提供的已有片段 `post-only` 仍声明 `assembly-mode=post-only` 与至少 8 字的 `assembly-reason`；来源不属于成功任务缓存时，组装卡按入口合同核对。成功任务续跑不重做源片品质审查。调色、字幕、弹幕、配乐、封面与变体各按请求实际加工一次；不抽样评分、选优或根据像素/音频分数自动返修。字幕实际 ASS/font/timeline、文件摘要、请求尺寸、软轨、实际编码与取件失败保留，`qualityReviewed=false` 不等于「品质已验收」。

配乐没有显式分轨输入时默认按原节目音混音，回执为 `sourceAuthority=original-program-bytes`、`stemsVerified=false`；不要求签发密钥。无音轨时如实建立无声底轨；短配乐先生成有限长度材料，实际混音结束后取件。有显式签章分轨输入时校验租户、项目、签名、时限和文件字节，错误直接失败，不能因旧 `--declared-program-mix` 开关丢掉分轨引用；两种声明冲突也报错。用户禁止配乐时使用 `--no-music`，不偷偷加音乐。普通 AI 全链默认不产变体；显式加入 `deliver` 后按完整三版合同执行。清单保留真实配方与文件，风格差异指标为 `null`，不做品质差异放行。

## 8. 时间、失败和续跑

下面的「30 秒、6 镜、五版本」仅是本次历史样本的计时条件，不是生产默认参数或通用交付数量，也不参与拆镜决策。新作业按管线实际镜头数、逐镜时长、生成类型和所需版本重新估时；17–30 分钟及 25 分钟不作为全局超时或验收闸。第 4 节列出的 Studio 固定 30 秒是本仓已有入口限制，本次没有新增该限制，也不能将它推广成视频创作规则。

本轮跨仓参考估算（D 级，未在 Matrix 本轮实测、非 SLA）：30 秒/6 镜、五版本，素材授权齐备、热环境、单轮通过，且没有欠费、等待人验收或返修时，从完整指令到前期提示词、渲染、后期、QA 打包建议 **17–30 分钟**，排期可留约 **25 分钟**；已有素材只跑后期建议 **6–12 分钟**。拆分参考为前期 2–5 分钟、逐镜云端 8–10 分钟、取片检查 0.5–2 分钟、后期 5–8 分钟、QA 1–3 分钟，合计 16.5–28 分钟再留余量。本仓不保证这个范围，五版本能力也须按本仓真实机制和请求核对，不能套用 Growthtest 的 native 五版合同。

依据为本轮 Growthtest 留证的六个供应商视频任务：created→updated 单任务约 66–82 秒，总和 435 秒，其中两任务有重叠，活动区间并集 391 秒；不能把含等待/返修的最早→最晚 2 小时 24 分钟当正常耗时。最终已有素材后期 31 条工位 ms 合计 285697（4 分 45.697 秒），没有完整 start/end wall clock，不能称端到端实测。上述是其他隔离仓样本对本仓排期的参考推断，没有移植其生产机制。

本仓历史 [交付规范](video-delivery-and-revision.md) 的 2026-09-24 记录另有 3×9 秒已有片段的三变体后期包 68 秒、字幕约 2.4 秒、配乐约 4.5 秒；这是旧机器/旧输入样本，本次未重跑，不包含新片预生产和视频生成。工位每镜约 19 分钟及全作业 3 小时是失败超时上限，不是正常平均时间。实际更新应从本项目阶段账本、job 和调用回执计算，说明阶段、输入、硬件与模型。

| 失败或未知状态 | 处理方式 |
|---|---|
| 分流 clarify、商品/授权/原稿缺失、30 秒意图与请求冲突 | 保留原请求，停止进入生产，补齐必要事实或报告路径缺口 |
| 固定指南不存在/错版本/符号链接/旧载荷 | 报缺失并更新同仓载荷，不能返回空指南或借用别仓 |
| 未登录/无权限/跨成员或工作区 | 使用本机受控身份；按 401/403/404 原样失败，不代换身份 |
| 模型未配置、quota/AccountOverdue、预算不够 | 停止提交，报告实际错误；不得盲目重试、换模型或借账户 |
| 请求超时、pending、终态未知 | 查同一 invocation/job 与事件；不换幂等键重复提交 |
| 文件缺失/源摘要变了/实际加工失败/最终请求导出不符 | 保留失败证据，只修对应工位；不重生成成功源片，不把旧文件标成新完成 |

## 9. 最终交付与如实汇报

1. 核对完整 brief 每一项：时长、比例、角色/授权、商品、原对白/声音政策、字幕、封面、变体和预算。
2. 服务调用核对 `video.film.receipt` 中 job、阶段、预算、失败、产物；CLI 调用核对 `growth.video.production.status` 与 `growth.video.delivery.inspect`。本地 SHA-256 完整只能证明文件未被换，不能证明画面好看或对白没变。
3. 从真实清单取母版、字幕/softsub、封面、所需变体及台账；文件名与实测时长一致，解码取件后复算 SHA-256。请求不需要的附件不得冒充必需交付。
4. 汇报实际完成/未完成、来源与摘要、模型/组件真实调用、费用或缺登记、等待与失败、需求偏差及其原因。完整需求未满足就不能报告「整片已完成」。

## 10. 实现依据与版本复核

本指南基于本仓实际接口；以下是复核入口，当前 `describe` 与服务严格校验优先于历史示例：

- 固定发现与调用：[行业清单](../bundles/geo-growthmatrix/agent-capabilities.json)、[本地模块](../bundles/geo-growthmatrix/capabilities/workbench-guide.mjs)、[CLI](../scripts/workloom-agent.mjs)、[MCP](../scripts/workloom-agent-mcp.mjs)。
- 岗位/影片契约：[核心清单](../scripts/agent-capabilities.core.json)、[agentRouter](../apps/server/src/trpc/agent-router.ts)、[filmRouter](../apps/server/src/video/film-router.ts)、[工位服务](../apps/server/src/video/film-worker.ts)。
- Studio 的 intent/metadata 与 30 秒构建：[videoRouter](../apps/server/src/video/router.ts) 的 `studioRouter.start`。
- 阶段、options、父通道：[normalizeFilmJobRequest / FullChainFilmWorker](../packages/video-studio/src/film-worker-runtime.ts)。
- 成功源片与后期技术接收：[post-render-acceptance](../packages/video-studio/src/post-render-acceptance.ts)、[producer-gate](../packages/video-studio/src/producer-gate.ts)；CLI、HTTP 与 worker 共用默认接受策略。
- CLI 分流与旧出片：[route-video](../scripts/tools/route-video.mts)、[full-chain-film](../scripts/tools/full-chain-film.mts)。
- 打包固定指南：[product-runtime-assets](../scripts/product-runtime-assets.mjs)，单独白名单此文档并登记 RUNTIME_ASSETS.json 摘要，不包含整个 docs 目录。

读取能力的成功仅证明本次拿到完整指南。本次指南更新未调用模型、供应商、TTS、ASR 或媒体生成；生产可用性和客户设备上完整出片另用真实需求与回执验收。

## AI 生成普通全链的默认单母版（2026-10-18）

普通 `full-chain-film.mts` 默认只交付一支母版：保留渲染素材的创作色彩，`color` 阶段记为 `preserve`；字幕默认烧录，封面默认烧进片头，BGM 默认混入。弹幕只有显式提供条目或传 `--auto-danmaku` 时执行。`deliver` 不进入缺省阶段，因此不会隐式生成调色变体或多版本。

需要多风格版本时，调用方必须在 `--stages` 中显式加入 `deliver`：

| 顺序 / ID | 实际处理 | 用途 |
|---|---|---|
| 1 / `original` | 从未做创作调色的共同源直接复制，调色次数为 0；后续按请求封装声音和字幕 | 保留渲染时已经形成的颜色 |
| 2 / `warm-story` | `warm-film`，`intensity=0.3`，关闭自动调整，不叠第二层暖 LUT | 收敛后的轻暖调 |
| 3 / `content-auto` | 依据分镜声明的题材、光线、人物等属性及镜头时长选择一个克制的全片配方 | 给出可以复核依据的内容调色版本 |

这三个显式变体分别从同一份未调色、未混配乐的共同源派生；不从暖调母版继续叠加滤镜。`content-auto` 在商品颜色准确性、夜景、人像、美食、风光、运动及混合题材之间选择，并在 `colorDecision` 留下属性、时长权重、原因和局限；缺属性时保守处理并明确未判定。它没有像素分析、实体分割或艺术评分，也不保证每个镜头的观感都是最优。

显式母版调色需同时设置 `--color-mode grade` 与 `--color-profile` / `--color-intensity`；保留原有显式 `best` 请求。母版的选择不会改变三个变体的共同源。默认不沿用旧的已调色缓存；策略、参数和源摘要均参与恢复核验。显式 `--variants` 仍支持旧 ID `cool-tech,warm-film,punchy-social`，未知或重复 ID 明确失败。

交付清单记录 `colorPolicy`、共同源 SHA-256、每个版本的 profile / LUT / intensity 和自动方案依据；技术验收追踪实际加工链，原色版须为 0 次调色，其它两版各 1 次，且输入绑定共同源。渲染片段及旧账本保持只读。

素材剪辑 `edit-post.mts` / package 的既有首推 `warm-story` 仍采用同一套 D 配方。Growthtest 中显式 `--standard-post` 的版本清单与一句话导演的独立作品合同继续服从各自已提交设置；本节描述普通生成全链，多版本只按显式请求执行，不把不同入口的交付数量混为一谈。

## 所有 AI 工作台共用的交付技术检查（2026-10-14）

当前正式 package/reedit 与本仓已接通的生成后期出口，在实际加工后检查当前媒体与真实加工链。七环节为 cover / bgm / subtitles / danmaku / transitions / color / resolution；明确未请求的环节记录 not_applicable 和具体理由。硬切也是剪辑选择。默认按源片实测显示宽高保持原生画布，旋转先解释；明确降采样或换画幅须有对应策略。

后期质检员 `post-quality-inspector` 使用 `postread.quality`（`delivery_dir` 为当前后期包）；也可使用 `node bundles/ai-video/connectors/post-bridge/cli.mjs quality --delivery-dir <目录>`。外部工作台统一调用 `growth.video.post.quality`：输入 `projectId`、产物根内相对 `outDir`、`kind=auto|post|generation`；CLI `node scripts/workloom-agent.mjs invoke growth.video.post.quality --input-file quality-input.json`，MCP 工具为 `workloom_growth_video_post_quality`。对生成 HD 的 `outDir` 或 UHD 的 `outDir/uhd` 自动读取不可变 release 的 `current.json`；返回 `complete=true` 只表示本次当前文件技术验收，`artisticQuality=unverified`。

`growth.video.delivery.inspect` 保留字节清单检查，不能单独证明完整后期。实际解码、原生画布、请求层或凭证失败须本地返修；删除文件、改字节、传 skip_verify 或旧 passed 均不能代替检查。音频默认 report 记录实际响度/真峰值，明确 block 合同按其目标阻断。主机本地加工凭证不是防任意文件系统写权限攻击的加密签章。

快剪先声明实际源区间、保护台词/动作和快段、hold/breath，再按 1x 截取；不加速口播凑节奏。impact/whoosh 按声明做本地声音加工，BPM 标签不等于实测节拍。新生成的电影摄影契约先冻结目的、景别、空间层次、光线、动作、动机机位、艺术与声音连续性；已成功素材不因新字段重复付费。详见 [节奏与电影摄影](video-rhythm-cinematic.md)、[实体调色](ai-video-entity-color.md)、[后期质检技能](../bundles/ai-video/skills/post-quality-inspection/SKILL.md)。
