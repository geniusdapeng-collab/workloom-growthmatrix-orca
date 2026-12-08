# WorkLoom 获客用增系统 · 本仓专属规则

> 本文件只适用于 geniusdapeng-collab/workloom-growthmatrix-orca 隔离副本。
> 开始实质性工作前，必须先完整阅读根级 `AGENTS.md` 与 `WORKLOOM_PRODUCT_CONTEXT.md`；
> 本文件只补充本仓的运行、验证与目录约定，**不替代、也不放宽**共享安全不变量与产品边界。

## 一、视频工位：内置角色资产（新接手最容易踩的一条）

接到视频需求后先完整读取 [内置 AI 工作台视频调用指南](docs/ai-video-workbench-guide.md)，
或调用 `node scripts/workloom-agent.mjs invoke growth.video.workbench.guide`（MCP 同名能力，空输入）。
保留完整 brief 原文与声音/时长/授权等约束；`core.task.dispatch.title` 只有 120 字符，不能替代完整原稿。
本仓 Studio 当前构建 30 秒意图；非 30 秒请求须核对并在冲突时停止。Matrix 未包含 Growthtest 的
命名 native standard-post 机制。成功渲染镜头直接进入本仓正式后期，voice 默认沿用原节目音，
不做渲后品质审核、不自动 ASR/TTS；统一旁白须用户明确要求。复用须核对真实任务和源字节，
旧品质失败记录不可改写；实际加工与最终请求导出错误仍如实失败。

**本仓自带默认模特「陈卓」（`chen-zhuo`），开箱即用——不要以为"仓库里没有人物资产"而重复建档。**

- 资产位置：`bundles/ai-video/library/characters/`（`registry.json` + `model-01-chen-zhuo/`，8 角度定妆照随仓分发）。
- 默认规则：镜头卡**不写** `character` / `characters` 时，出片链路自动使用 `registry.json#defaultModel`；
  运行日志会打印 `未显式指定模特 → 使用系统默认模特：陈卓（chen-zhuo，1 号）`。
- 装载方式：`scripts/tools/full-chain-film.mts` 固定装载 `bundles/ai-video/library/characters/**`
  （再叠加 `--library` 指向的项目自有档案），因此**无需额外参数**。
- 真人边界：真人肖像只能走平台授权通道（火山方舟「私域真人人像库」→ `asset://<asset ID>`）；
  **直传真人照片会被平台隐私闸拦**（`InputImageSensitiveContentDetected.PrivacyInformation`），本仓不提供绕过手段。
- 读到这里的动作清单：先看 `docs/character-registry.md`（规则 + 常见问题），再看
  `bundles/ai-video/library/characters/README.md`（目录内说明）；改档案/加模特后跑
  `node scripts/verify-builtin-character-assets.mjs`。

> 这条声明由自检脚本守护：`node scripts/verify-builtin-character-assets.mjs` 校验默认模特可解析、
> 四角度定妆照齐备（>50KB），且声明在 README / `docs/character-registry.md` / `docs/capability-map.md` /
> `bundles/ai-video/library/characters/README.md` 四处同步——声明被删会直接红灯。
> （把它接进流水线需按协议 §3 人审后在 `.cnb.yml` 的 static-gate 加一行调用。）

## 二、本仓运行与验证约定（摘要，详情见 docs/capability-map.md）

- 首启：按 README 迁移空库、开通管理员，再用 `pnpm preview:all` 启动 PC 4540、B 移动 4541 和签名入场的 C 端 4542。。
- 能力自检：`pnpm agent:tour`；全量能力清单：`docs/capability-map.md`。
- 改能力面（脚本 / 包 / 技能 / 演示页）→ 必须 `pnpm capabilities` 重新生成人类版导览，再 `pnpm capabilities:check`。
- UI 改动必须用仓内 browser/computer-use 能力打开真实页面截图核对，不能只看 curl 与日志。
- 发布前 `pnpm release:gate` 全过（硬性门禁）；任务号与提交规范见 `docs/DEVELOPMENT-PROTOCOL.md`。

## 认证真人素材：先建档再出镜（T-2026-0929-0007）

新生成使用 `asset://` 认证真人 ID 时，先从客户或已有授权证据取得属性（性别/年龄段/授权/有效期）并建主档 `bundles/ai-video/library/real-person-assets/<assetId>/profile.json`；新镜头卡（含代词）与主档一致（G-RP1 门 fail-closed）。成功渲染镜头默认接受，不跑 canary 身份比对，也不由人物、服装、动作、原始规格、音频、台词或口型结论触发重生成。细则见 `docs/real-person-asset.md`。
