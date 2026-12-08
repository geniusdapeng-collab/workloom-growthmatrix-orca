# WorkLoom GrowthMatrix ORCA · 内容与平台增长矩阵

给内容策划和增长运营团队使用的独立实验工作区。在视频 Studio 把产品素材做成短片，管理渲染、后期和成片，再用同一选题组织短视频社媒营销和面向生成式搜索的 GEO 作业。

团队在同一工作区核对岗位、任务和交接。增长包提供内容、线索和复盘的流程设计，真实平台发布、能见度监测与线索归因需要配置对应连接器和业务数据。

[上游源码](https://github.com/geniusdapeng-collab/workloom-growthmatrix) · [ORCA 设计](docs/ORCA.md) · [Orca 工作区](orca.yaml) · [产品身份](product.manifest.json) · [代码入口导览](docs/capabilities.auto.md) · [开发指引](AGENTS.md) · [Apache-2.0](LICENSE)

> 本页按当前源码说明“有什么、从哪里进入、还依赖什么”，不把岗位或技能数量当作已交付能力数，也不把模拟结果当作生产效果。旧方案、截图和演示 PPT 可帮助理解背景；发生差异时，以 manifest、当前路由和实际执行代码为准。

## 给首次接手团队的阅读顺序

1. 产品经理先看“使用场景”和“功能状态”，区分产品目标、已经有代码的链路与尚待接通的外部动作。
2. 技术团队先看“系统架构”“行业包组合”和“快速开始”，再沿源码入口追到实际执行器、数据库与回执。
3. 准备交付时，以真实环境的输入、产物、费用、失败恢复和外部回执验收；本页不提供未经实测的容量、延迟或经营收益承诺。
4. 内置 AI 工作台接视频需求先读 [视频调用指南](docs/ai-video-workbench-guide.md)，或调用 `growth.video.workbench.guide`（CLI/MCP 空输入，只读）。指南说明完整需求保存、真实入口、现存 30 秒意图限制、成功镜头直接正式后期与默认保留源音轨的范围；明确请求统一旁白时才配音。

## 使用场景与产品边界

| 使用者 | 具体场景 | 系统中的工作方式 | 当前边界 |
|---|---|---|---|
| 内容策划与视频制作人员 | 把产品资料做成短片，管理脚本、渲染、返修与交付 | 在视频工位创建制作作业，分阶段推进预生产、渲染和后期，保留素材与成片记录 | 模型、媒体引擎、供应商账户与后期环境需要配置；公开发布另走授权链 |
| 企业负责人、项目负责人 | 看清任务交给谁、交付什么、哪里待决定 | 工作台、任务线程、协作契约与组合看板组织交接和状态 | 看板和事件存在不等于营收归因已接通；演示订单不能当实际收入 |
| 增长策略与渠道运营人员 | 同一选题用于社媒内容与 GEO，并积累可复用作业规范 | `geo-growthmatrix` 声明岗位、技能、围栏和管线，复用视频与视觉制作能力 | query 采集、能见度监测、线索评分和分发等专用工具仍需逐项接线与验收 |

产品标识为 `workloom-growthmatrix-orca`，默认行业包为 `geo-growthmatrix`。本实验环境独立运行，基座资产与实验改动均按 `none-in-none-out` 策略隔离。酒店行业包提供可组合的行业能力。真实 PMS、OTA、支付和经营数据需按运行实例接入。 [产品清单](product.manifest.json) · [GrowthMatrix 行业包](bundles/geo-growthmatrix/bundle.json)

## 功能状态：代码做到哪里

下表的“有实现”指已能定位代码链路；“依赖外部”意味着还需要引擎、账户、数据源或驱动。“声明/SOP”描述预期作业方式，不能据此认定已经自动执行。

| 模块 | 当前实现与入口 | 使用前需要知道 |
|---|---|---|
| 通用问答与任务 | [runtime](packages/runtime/src/) 实现 Ask、Agent、Quest；Ask 读取工作区事实，Quest 规划步骤、检查围栏并调用工具 | 无模型时可回退规则答复。真实数据态下，缺执行器的声明工具返回 `connector-required` 与 `receipt.synced=false` |
| 岗位与协作 | PC `/agents` 查看岗位；`/portfolio` 聚合任务契约、交接和待决定事项。实现见 [协作服务](apps/server/src/service/collaboration.ts) | 组织与状态链路已存在；增长北极星等数据投影仍有待接字段 |
| 视频工位 | 自然语言任务派遣或制片 API 启动前期；`/ai-video/assets?tab=studio` 消费已有脚本进行生成。实现见 [视频路由](apps/server/src/video/router.ts) 与 [生产 worker](apps/server/src/video/studio-worker.ts) | 默认按阶段推进。预生产完成不等于渲染完成，后期另由工位生成交付包；内部部分关卡默认自动，具体业务门按策略处理 |
| 视频媒资与交付 | `/ai-video/media` 管理媒资，`/ai-video/assets?tab=delivery` 查看交付；另有商品档案、合集与成片历史。实现见 [媒资模块](apps/server/src/video/media/) | 支持媒体与制作记录管理；需要文件、数据库和对应作业产物，不能把空目录当作已交付成片 |
| 白板、口播解释片 | [白板服务](apps/server/src/video/whiteboard/)、[口播解释片服务](apps/server/src/video/explainer/) 与 CLI 工具 | 有专用制作链；需要 TTS、渲染与后期依赖。当前没有独立 React 可视编辑页 |
| GEO 与增长作业 | [主包岗位/技能/管线](bundles/geo-growthmatrix/) 声明双域情报、内容、能见度、线索与复盘流程 | 多项工具尚无专用执行实现；先把声明映射到执行器、数据源和真实回执 |
| 视觉制作桥 | [visual-bridge](bundles/geo-growthmatrix/connectors/visual-bridge/executor.ts) 提供白名单视觉动作、幂等标识与端点调用 | 桥接代码存在；真实工位端点、认证和供应商额度仍需配置与联调 |
| 平台发布 | [发布服务](apps/server/src/video/gen/publish.ts) 与 [浏览器适配层](packages/base/publish-rpa/) | 默认是 `dry-run` 演练。部分平台只有参考适配器，部分明确未接；不承诺六平台可直接自动发布 |
| 获客经营报表 | [acquisition-router](apps/server/src/trpc/acquisition-router.ts) 提供只读聚合 | 测试订单聚合仅在显式开启的专用回归库内使用。真实交易、支付和收入归因需另外接入 |
| 客户 H5 前台 | 对话、服务、工单、消息、我的；[服务网关](apps/server/src/service/) | 工单有持久化链路；当前通知存在 mock/pending 路径。增长包关闭身份绑定，不能当完整会员/订单系统 |
| 模型、账号与治理 | 模型路由、会话、角色权限、围栏、审批后端、事件账本和组织记忆 | 真实短信/微信账号通道未全部接入；模型目录存在不代表供应商就绪。费用累计、取消与失败恢复需按实际调用链验收 |

**当前 PC 通用审批、服务前台、成员管理、伙伴授权和个人账号管理入口已移除。** 底层 API 和业务专用关卡可以继续存在，但旧 `/approvals`、`/service` 等截图不再代表当前产品入口。具体路由与权限以 [App.tsx](apps/web/src/App.tsx)、[NavigationAccess.tsx](apps/web/src/shell/NavigationAccess.tsx) 和 [视频行业路由](apps/web/src/extensions/ai-video/routes.tsx) 为准。

## 产品架构

```mermaid
flowchart TB
  People[负责人、内容团队、增长运营] --> Workbench[目标、任务、岗位与组合看板]
  Workbench --> Video[视频生产与交付工位]
  Workbench --> Growth[GEO 与增长作业规范]
  Workbench --> Collaboration[协作契约与交接回执]
  Video --> Assets[脚本、素材、作业、成片与交付记录]
  Growth -.专用工具逐项接入.-> External[采集、监测、线索、平台分发]
  Collaboration --> Decisions[责任、状态与待决定事项]
  Workbench --> Shared[身份、模型、围栏、事件、记忆与评测]
```

社媒与 GEO 共用工作空间和制作能力，但“获客五环”是产品目标模型。只有采集、制作、分发、承接、订单与归因分别有真实数据和回执，才能宣称某一客户的经营链路已经闭合。

## 系统架构与关键调用链

这是 TypeScript monorepo 中的模块化单体：三端 Web 和 Electron 壳消费 Hono/tRPC 服务；PostgreSQL 保存业务数据与事件；媒体文件与外部制作/浏览器工位承担文件和长耗时动作。

```mermaid
flowchart TB
  PC[PC：apps/web] --> API[Hono 与 tRPC]
  Mobile[员工移动：apps/webb] --> API
  Customer[客户 H5：apps/webc] --> Gateway[C 端网关 /c]
  Desktop[Electron 桌面壳] --> PC
  API --> Access[会话、当前成员权限、工作区上下文]
  Access --> Runtime[Ask / Agent / Quest]
  Access --> Studio[视频专用生产链]
  Bundle[行业 Bundle：岗位、技能、围栏、投影] --> Runtime
  Bundle --> Studio
  Runtime --> Fence[围栏与业务审批]
  Fence --> Executor[部署工具执行器]
  Studio --> Station[模型、媒体引擎与后期工位]
  Executor --> Station
  Runtime --> Ledger[WorkData 事件网关]
  Studio --> Ledger
  Ledger --> DB[(PostgreSQL + pgvector)]
  API --> DB
  Gateway --> DB
  Station --> Media[媒体文件与签名访问]
```

| 研发关心的问题 | 从哪里追代码 | 关键边界 |
|---|---|---|
| 请求怎样进入系统 | [server/index.ts](apps/server/src/index.ts)、[tRPC context](apps/server/src/trpc/context.ts) | JWT 会话与当前成员/租户权限共同决定访问；数据库 scope 与 RLS 仍需沿调用链检查 |
| 自然语言怎样变成动作 | [intent.ts](packages/runtime/src/intent.ts) → [assembly.ts](packages/runtime/src/assembly.ts) → [loop.ts](packages/runtime/src/loop.ts) | 通用 Quest 与视频专用 worker 是两条路径；声明工具必须有真实执行器 |
| 外部工具怎样接入 | [tool-executor.ts](apps/server/src/runtime/tool-executor.ts)、[ToolExecutor/receipt](packages/runtime/src/tools.ts) | 补齐参数校验、租户范围、授权、幂等、超时、重试和回执；不能只返回“成功”字符串 |
| 事件怎样留痕 | [workdata/gateway.ts](packages/base/workdata/gateway.ts)、[events.ts](packages/base/workdata/events.ts) | 账本追加与哈希链保护不等于所有业务表不可变，也不等于外部动作 exactly-once |
| 模型怎样选择和记费 | [service/llm.ts](apps/server/src/service/llm.ts)、[model-router](packages/base/model-router/) | 策略能力与每个调用点是否传入套餐、累计预算和取消信号要分开验证 |
| 数据表在哪里定义 | [SQL migrations](packages/db/migrations/)、[连接池与 scope](packages/db/src/client.ts) | SQL 迁移为 DDL 事实源；不要只读早期类型镜像推断当前 schema |

NATS/Redis 的事件总线库可在源码中找到，但当前主业务入口未见创建接线；不要据此把它画成已经运行的消息骨干。通用 Quest 的计划固定、未核实回执后的恢复、审批编辑与在途取消仍是接手时应优先验证的边界。目录与代码不构成高可用、零丢失或生产 SLA 证明。

## 行业包组合

[`geo-growthmatrix`](bundles/geo-growthmatrix/bundle.json) 是主包，按精确版本依赖 [`hotel`](bundles/hotel/bundle.json) 与 [`ai-video`](bundles/ai-video/bundle.json)。岗位、技能、围栏、对象、阶段、模型策略和 UI 投影随包声明；[装配器](packages/base/bundles/assembly.ts) 负责依赖、完整性和同名归属。

同名岗位由主包 `composition.presetOwners` 裁决：`ads-optimizer`、`publish-operator`、`review-analyst` 归 `geo-growthmatrix`，`company-ceo` 归 `hotel`。下方数量从 manifest 和岗位标识自动派生，避免手工维护另一套总数。当前三包均为 `candidate`；稳定包签名校验能力的存在不能变成“这些候选包已经完成生产验收”的结论。

<!-- CAPABILITIES:BEGIN -->
<!-- 本区块由 scripts/generate-capabilities.mjs 自动生成（2026-12-08），请勿手改；重跑 pnpm capabilities 更新 -->

## 代码与资产速览（自动生成）

本导览检查 manifest、脚本和文件入口。目录可发现、实际可调用、结果已验证分别记录；缺少同提交独立运行证据时后两项为未验证。岗位、技能与管线数是声明资产数，不是生产实测通过数。

- 🖥 **三端应用入口**：PC 工作台 · 员工移动工作台 · 客户 H5 服务前台
- 📦 **行业包声明资产**：bundles/ai-video/ · bundles/geo-growthmatrix/ · bundles/hotel/
- 🧑‍💼 **岗位与交互入口**：数字员工中心（`/agents`） · 织伴数字人组件 · 语音与口型引擎
- 🔗 **系统与岗位 CLI / MCP**：系统目标与指定岗位 · 影片固定工位
- 🖐 **电脑操作接口**：浏览器与桌面驱动接口 · HTTP / MCP 工位入口
- ⚙ **共享基础模块（目录存在性）**：围栏判定 · 技能分发组件 · 任务编排基础组件 · 夜班状态与调度 · 模型路由与用量记录 · 发布适配层（默认演练） 等 15 项
- 🎬 **内容生产专用入口**：视频工位 · 媒资与交付 · 白板与口播解释片
- ✅ **验证与维护命令**：环境安装脚本 · 主测试套件 · GEO 域套件 · 酒店域套件 · 发布门禁 · 五元事件验链 等 8 项
- 📚 **演示与说明资产**：静态演示原型 ×12 · 官网静态页面 · official 技能目录 ×9 · 历史能力导览 PPT · 模拟数据说明

本仓 manifest 共声明 **89 条岗位定义、95 项技能路径、12 条管线**；岗位按 `preset_key` 去重为 **85 个不同标识**。实际组合以主包与装配器为准。

完整来源与边界见 [自动导览](docs/capabilities.auto.md) 和 [机器清单](docs/capabilities.auto.json)；首次体验按下文“快速开始”准备隔离环境。
<!-- CAPABILITIES:END -->

## 内置角色：陈卓 `chen-zhuo`

仓库自带默认模特陈卓的角色档案与定妆照，入口是 [`characters/registry.json`](bundles/ai-video/library/characters/registry.json)，默认标识为 `chen-zhuo`。在使用该角色库的出片链路中，镜头未显式指定角色时按 registry 的默认选角规则处理；需要换人或多人时再提供角色名/档案，无需重复建立默认角色。

**认证真人（客户在火山方舟「私域人像库」认证的真人素材，`asset://…`）怎么用**：素材在客户账号里，本地没有原图，
标准流程是「客户给一张**资产详情页截图** → 清单对账 → Agent 判读缩略图角度 → 两段式出**专业定妆照** → 机器像不像校验 → 装档」。
完整 SOP 见 [`docs/real-person-portrait-set.md`](docs/real-person-portrait-set.md)，速查见
[`bundles/ai-video/README.md`](bundles/ai-video/README.md) §6/§6.1；工具：`scripts/tools/real-person-assets.mts`（清单对账，不猜角度）、
`scripts/tools/portrait-set-from-asset.mts`（两段式出图 + 机器校验）、`scripts/tools/portrait-set-install.mts`（装档 + 写后复核）。

**角色资产随仓存在，不等于克隆后即可生成成片。** 出片仍需要对应模型或媒体供应商、授权素材通道、渲染引擎与后期依赖。真人肖像应按供应商授权路径使用，不能把仓库内参考图视为绕过平台授权检查的方式。

- [角色规则与 FAQ](docs/character-registry.md)
- [角色库目录说明](bundles/ai-video/library/characters/README.md)
- 自检：`node scripts/verify-builtin-character-assets.mjs`；该检查要求在 Git checkout 根目录运行，并校验默认角色、必需角度资产与各处声明。

## 快速开始

使用 Node.js **≥24.0.0**、pnpm 和 Docker Compose。Node 22 的历史运行记录仅供兼容性参考，支持范围以 [package.json](package.json) 为准。原生 Orca 工作区按 [orca.yaml](orca.yaml) 安装锁定依赖；也可在终端执行下列命令。

```bash
git clone https://github.com/geniusdapeng-collab/workloom-growthmatrix-orca.git
cd workloom-growthmatrix-orca
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
docker compose up -d postgres
```

将 `.env` 的 `JWT_SECRET` 与 `PII_SALT` 各设为本机随机值，可分别运行 `openssl rand -hex 32`。默认 PostgreSQL 端口为 6180。首次迁移只建立表结构。

```bash
pnpm db:migrate
read -rs WORKLOOM_ORCA_OWNER_PASSWORD
printf '\n'
WORKLOOM_ORCA_OWNER_PASSWORD="$WORKLOOM_ORCA_OWNER_PASSWORD" pnpm orca:owner growth-team owner@example.com '矩阵工作区'
unset WORKLOOM_ORCA_OWNER_PASSWORD
LLM_PROVIDER=mock pnpm preview:all
```

开通时交互输入密码。管理员用邮箱、密码和工作区识别码 `growth-team` 登录。开通会装配本仓的 GEO、视频和行业岗位能力。助手任务、工单、订单和视频交付从空白开始。设置目录与文件权限按部署环境管理。

| 入口 | 地址 | 使用方法 |
|---|---|---|
| PC | http://127.0.0.1:4540 | 正式邮箱密码登录；使用 Studio 续办时需提供已授权原片或已有作业回执 |
| 员工移动 | http://127.0.0.1:4541 | 使用 PC 的账号和工作区识别码 |
| 客户 H5 | http://127.0.0.1:4542 | 部署方设置 `SERVICE_C_WORKSPACE_ID`、`SERVICE_C_H5_ENTRY_SECRET` 和站点键 `SERVICE_C_PUBLIC_WORKSPACE_KEY=workloom-growthmatrix-orca`，再从受信入口签发 |
| API | http://127.0.0.1:9640/health | 检查服务进程是否就绪 |

源码桌面入口为 `pnpm app`。安装包的首启页面可开通本地管理员。独立测试可通过 `WORKLOOM_TEST_FIXTURES=1` 在名称以 `workloom_growthmatrix_orca_test_` 开头的回环数据库显式装载夹具。

真实采集、GEO、媒体生成与渠道发布分别读取对应授权和连接器配置。后期须以用户允许使用的原片、声音与作业为输入，使用仓内生产链输出可核对的成片与回执。入口、凭据和媒体目录见 [环境模板](.env.example) 与 [视频调用指南](docs/ai-video-workbench-guide.md)。

本仓的原声复用、来源校验和矩阵平台规格见 [视频指南](docs/ai-video-workbench-guide.md) 与 [行业包](bundles/geo-growthmatrix/)。

## 目录与文档索引

| 路径 | 接手用途 |
|---|---|
| [`apps/server`](apps/server/) | Hono/tRPC、服务前台与视频专用链路 |
| [`apps/web`](apps/web/)、[`apps/webb`](apps/webb/)、[`apps/webc`](apps/webc/) | PC、员工移动与客户 H5 |
| [`packages/runtime`](packages/runtime/) | 意图、问答、岗位装配、通用任务循环和工具回执 |
| [`packages/base`](packages/base/) | 账号、围栏、事件、模型、协作、夜班等共享模块 |
| [`packages/db`](packages/db/)、[`packages/industry-contract`](packages/industry-contract/) | 数据迁移与连接、行业包契约 |
| [`packages/video-studio`](packages/video-studio/) | 视频制作引擎适配与制作数据结构 |
| [`bundles`](bundles/) | 岗位、技能、围栏、对象、管线、UI 投影、内容库与连接器资产 |
| [`scripts`](scripts/) | 初始化、种子、开发、制作 CLI、校验和文档生成 |
| [`docs/demo`](docs/demo/)、[`apps/site`](apps/site/) | 静态演示与网站资产，不能替代当前路由事实 |

- **当前入口与统计**：[自动导览](docs/capabilities.auto.md)、[结构化清单](docs/capabilities.auto.json)、[产品 manifest](product.manifest.json)。
- **视频与角色**：[内置 AI 工作台视频调用指南](docs/ai-video-workbench-guide.md)、[角色库与默认模特](docs/character-registry.md)、[视频交付与返修](docs/video-delivery-and-revision.md)、[口播解释片](docs/talkcraft-explainer.md)、[白板引擎](docs/whiteboard-engine.md)。
- **桌面 Agent 接入（Codex / DeepSeek Harness）**：[客户端接入指南](docs/AGENT-CLIENTS.md)（5 分钟接入 + MCP 配置 + 视频能力清单 + 安全边界）。
- **接入与运行**：[电脑工位指南](docs/computer-use-production.md)、[连接器退出 mock 的约定](docs/connectors-mock-exit.md)、[发布清单](docs/release-checklist.md)。
- **系统与指定数字员工调用**：[CLI / MCP 指南](docs/agent-cli-mcp.md)（目标派遣、指定岗位、持久回执与取件）。
- **产品方案背景**：[社媒与 GEO 融合方案](docs/geo-fusion-plan.md)、[获客方案](docs/plan-acquisition.md)。这些文档含目标与历史设计，不能单独证明当前运行能力。
- **开发治理**：[AGENTS.md](AGENTS.md)、[本仓规则](AGENTS.repo.md)、[全景认知](WORKLOOM_PRODUCT_CONTEXT.md)、[开发协作协议](docs/DEVELOPMENT-PROTOCOL.md)。

## 贡献与验证

修改前读取仓库指引，记录分支、HEAD 和已有改动；按协议建立任务卡、独立分支与 PR。只提交本次路径，不修改受控共享副本来绕过治理。

文档生成链修改的最小验证命令是：

```bash
node --check scripts/generate-capabilities.mjs
pnpm capabilities
pnpm capabilities:check
node scripts/verify-builtin-character-assets.mjs
node scripts/secret-scan.mjs --staged
git diff --check
```

同时核对本地链接、manifest 数字和生成区块。业务修改再按影响运行相关类型检查、单测、数据库/场景套件；UI 修改实际打开页面核对；发布前执行仓库发布门禁。检查命令存在或文档检查通过，都不能代替对应生产场景的验证结果。

## 产品理念与长期目标

下面是 WorkLoom 体系共享的自主经营纲领引用，描述理念与终态目标。它是受控内容，**不作为上表各功能已经生产可用的证明**；本仓实际范围以本页实现状态及源码为准。

<!-- WORKLOOM-AUTONOMOUS-OPERATIONS:BEGIN -->
## 🧭 理论纲领 · AI 自主经营模式

> **客户购买的不是工具，而是一家正在运行的公司。**
> 本仓是 WorkLoom「AI 自主经营」体系的一部分；完整纲领《AI 自主经营纲领——论一个新经营范式的诞生》见 **[AI-AUTONOMOUS-OPERATIONS.md](AI-AUTONOMOUS-OPERATIONS.md)**。

- **成本结构翻转**：人类公司的管理动作，是为"人不可靠"支付的三种对冲税（激励 / 层级 / 监督）；AI 自治退掉这笔税，转而为 **边界定义 + 持续评测** 付费。
- **三个翻转**：管理对象从动机 → **边界**；经营动作从传递信息 → **分配注意力**；行业 knowhow 从"人在经验在" → **可计量资产**。
- **责任不可自动化**：AI 不能坐牢、不能赔钱。围栏 / 人审 / 汇报 / 事件账本构成的治理层，是自治的**对价**，不是限制器。
- **终态判据**：没有客户操作，这件事还会不会发生？"开箱即用"不够——终态是 **没开箱就在运营**：首次登录看到的是已经跑出来的业务进展与第一份汇报。
- **自治权是挣来的**：观察 → 请示后执行 → 汇报后执行 → 全权自治，按决策域用回测证据升降档；汇报透明是自治的价格标签。
- **度量即货币**：自治率、客户干预率、回测命中率三条曲线决定自治权扩张；模拟成功不计入自治率。
<!-- WORKLOOM-AUTONOMOUS-OPERATIONS:END -->

## 许可证

主仓许可证见 [Apache-2.0 LICENSE](LICENSE)。第三方组件与 vendor 资产分别遵循其许可证和使用条件；清单见 [OPEN_SOURCE_COMPONENTS.md](docs/OPEN_SOURCE_COMPONENTS.md) 与 [oss-components.json](oss-components.json)。
