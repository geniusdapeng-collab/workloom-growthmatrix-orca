import { createRequire } from "node:module";
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  applyCinematicDirectives, applyCinematicFusion, checkCinematicSkillCompliance,
  cinematicSkillHash, inspectCinematicConflicts, planCinematicSkills, readCinematicDirectives, revisionCameraDirection,
  type CinematicSkillRouter, type CinematicSkillEntry, type RankedCinematicSkill,
} from "./cinematic-skill-policy.js";

type Data = Record<string, unknown>;
type SourceCard = CinematicSkillEntry & {
  skill_id: string;
  techniques: Array<{ line: number; title: string; action: string }>;
  beats: Array<{ start: number; end: number; text: string }>;
  blocks: { timeline: string; qc: string[] };
};
type Candidate = { file: string; operation: string; summary: string; evidence: NonNullable<RankedCinematicSkill["adaptation"]>["evidence"] };
type Observed = { status: string; visualReview: string; skills: Array<{ file: string; retained: boolean; techniqueHash: string }> };
type Report = { details: Observed[]; skillsUsed: string[]; enhancedShots: number };
type Scoring = {
  _score(shots: Data[]): number;
  optimize(shots: Data[]): Promise<{score: number; improved: boolean; status: string; iterations: number; scope: string; visualReview: string}>;
};
const req = createRequire(import.meta.url);
const vendor = "../../../vendor/supermickey/hyperreality-system/";
const root = vendor + "skills/hollywood-cinematography/";
const { skills } = req(root + "skills-compiled.json") as {skills: SourceCard[]};
const router = req(root + "cinematography-skill-router.js") as CinematicSkillRouter & {
  inspectSkillEvidence(shot: Data): Observed;
  recordSkillUsage(dir: string, runId: string, evidence: Observed[], approved: boolean): void;
  routeAndEnhance(shots: Data[]): { enhancedShots: Data[]; report: Report };
  injectSkillEnhancement(shot: Data, matches: RankedCinematicSkill[]): Data;
  scaleSkillTimeline(source: string, seconds: number): string;
};
const { DirectorOptimizationAgent } = req(vendor + "engines/enhancers/director-optimization-agent.js") as {
  DirectorOptimizationAgent: new(options?: Data) => Scoring;
};
const roster = (prompt: string): Candidate[] => JSON.parse(prompt.split("候选：").at(-1)!.split("\n")[0]!);
const sourceShot = {
  shotId: "test-1", duration: 6, mood: "静谧", genre: "documentary",
  fields: {
    director_instruction: "保持原有观察位置。", scene: "无人山谷的清晨空镜。", camera_movement: "固定低机位，焦点锁定近处。",
    action: "阵风从左向右掠过，树叶翻起露出叶背，再顺着风向落回原处。", composition: "近景保留前景。",
    timeline: "0-3秒起风，3-6秒停留。", lighting: "远处天光照亮山坡。", audio: "只保留环境风声。", consistency: "同一片树林。"
  },
};
function promptFor(fields: Data) {
  return Object.entries(fields).map(([key, value], i) => String(i + 1).padStart(2, "0") + ".【" + (key === "director_instruction" ? "导演意图" : key) + "】" + String(value)).join("\n");
}
async function draft() {
  const shot = { ...sourceShot, prompt: promptFor(sourceShot.fields) };
  const [plan] = (await planCinematicSkills([shot], {}, router)).values();
  return applyCinematicFusion(shot, plan!);
}

describe("单一摄影计划与实际交付证据", () => {
  it("原动作、相对节拍和原卡 QC 供精选使用，原卡示例不进入导演字段", async () => {
    const shot = { ...sourceShot, prompt: promptFor(sourceShot.fields) };
    const raw = structuredClone(shot);
    const llmCaller = vi.fn(async (input: string) => {
      const cards = roster(input);
      const wind = cards.find(c => c.operation === "wind")!;
      expect(wind.evidence.action).toContain("稻浪");
      expect(wind.evidence.beats[0]?.start).toBe(0);
      expect(wind.evidence.beats.at(-1)?.end).toBe(1);
      expect(wind.evidence.check).toBeTruthy();
      return { picks: [{file: wind.file, reason: "已有阵风掀动叶背，按风向分出前后层。"}] };
    });
    const [plan] = (await planCinematicSkills([shot], {}, router, { llmCaller, noCast: true })).values();
    const authored = applyCinematicFusion(shot, plan!);
    const [directive] = readCinematicDirectives(authored);
    expect(llmCaller).toHaveBeenCalledTimes(1);
    expect(directive?.instruction).toContain("叶背");
    expect(plan!.contextText).toContain("6秒");
    expect(plan!.contextText + authored.prompt).not.toMatch(/稻浪|农人|黑泽明|\.md|CINEMATIC_SKILL/);
    expect(shot).toEqual(raw);
    const fields = authored.fields as Data;
    expect(applyCinematicDirectives(authored, fields)).toBe(fields.director_instruction);
    expect(applyCinematicDirectives(authored, { director_instruction: "改写后的原句。" })).toContain(directive!.instruction);
    expect(applyCinematicFusion(authored, plan!)).toEqual(authored);
    const { enhancedShots, report } = router.routeAndEnhance([authored]);
    expect(enhancedShots[0]).toBe(authored);
    expect(report.details[0]).toMatchObject({ status: "passed", visualReview: "unverified" });
    expect(report.details[0]!.skills[0]!.techniqueHash).toBe(directive!.techniqueHash);
    expect(report.skillsUsed).toEqual([directive!.file]);
  });

  it("空选无法被旧后置器翻案，历史数据没有计划时明确留为未验证", async () => {
    const shot = { ...sourceShot, prompt: promptFor(sourceShot.fields) };
    const [plan] = (await planCinematicSkills([shot], {}, router, { llmCaller: async () => ({picks: []}) })).values();
    const authored = applyCinematicFusion(shot, plan!);
    const ranked = router.matchSkillsV2(router.normalizeShotMeta(shot, {}), {});
    expect(ranked.length).toBeGreaterThan(0);
    expect(router.injectSkillEnhancement(authored, ranked)).toBe(authored);
    expect(router.inspectSkillEvidence(authored).status).toBe("not_applicable");
    expect(router.inspectSkillEvidence(shot).status).toBe("unverified");
    expect(router.routeAndEnhance([shot, authored]).report.enhancedShots).toBe(0);
  });

  it("同一动作不能从两个源卡重复投放，失效模型结果不回退乱选", async () => {
    const shot = { shotId: "solo", action: "女子面部近景，注视门外。", mood: "惊讶" };
    await expect(planCinematicSkills([shot], {}, router, { llmCaller: async input => ({
      picks: roster(input).filter(c => c.operation === "performance").slice(0, 2).map(c => ({ file:c.file, reason:"同一反应" })),
    }) })).rejects.toThrow(/SKILL_SELECTION_INVALID/);
  });

  it("镜号互换、正文丢失、摘要漂移、越过导演字段均会被发现", async () => {
    const authored = await draft();
    const plan = authored._workloomSkillPlan as Data;
    const directives = readCinematicDirectives(authored);
    for (const forged of [
      { ...authored, shotId: "other" },
      { ...authored, _cinematicDirectives: [] },
      { ...authored, _workloomSkillPlan: { ...plan, contextText: "旧版本" } },
      { ...authored, _workloomFusion: {directiveHash:"0".repeat(64)} },
      { ...authored, _cinematicDirectives: directives.map(d => ({...d, techniqueHash: "0".repeat(64)})) },
    ]) {
      expect(() => readCinematicDirectives(forged)).toThrow("SKILL_DIRECTIVE_INVALID");
      expect(router.inspectSkillEvidence(forged).status).not.toBe("passed");
    }
    const shifted = { ...authored, prompt: "【导演意图】旧文本。\n【负面约束】" + directives.map(d => d.instruction).join("") };
    expect(router.inspectSkillEvidence(shifted).status).toBe("failed");
    expect(router.inspectSkillEvidence({ ...authored, fields: sourceShot.fields }).status).toBe("failed");
  });

  it("记录只保留指纹与追溯字段，重复执行追加两行，拒绝写入软链接", async () => {
    const dir = mkdtempSync(join(tmpdir(), "direction-probe-"));
    try {
      const rows = [router.inspectSkillEvidence(await draft())];
      const usage = join(dir, "skill-usage.jsonl");
      router.recordSkillUsage(dir, "run-1", rows, true);
      router.recordSkillUsage(dir, "run-2", rows, false);
      const body = readFileSync(usage, "utf8");
      expect(body).not.toContain(sourceShot.fields.action);
      expect(body.trim().split("\n").map(line => JSON.parse(line).promptApproved)).toEqual([true, false]);
      const fenced = join(dir, "fenced.txt");
      writeFileSync(fenced, "untouched");
      rmSync(usage);
      symlinkSync(fenced, usage);
      expect(() => router.recordSkillUsage(dir, "run-3", rows, true)).toThrow();
      expect(readFileSync(fenced,"utf8")).toBe("untouched");
    } finally {
      rmSync(dir, {recursive:true,force:true});
    }
  });

  it("并发的空镜与人物镜头保持隔离，禁用演员项目可覆盖不可信的人脸描述", async () => {
    const shot = { shotId:"1", action:"女子面部近景，眼神略微发紧", mood:"强忍怒火", camera_movement:"手持缓推" };
    const [a, b] = await Promise.all([
      planCinematicSkills([shot], {}, router), planCinematicSkills([shot], {}, router, {noCast:true}),
    ]);
    expect(a.get("1")!.matched.some(c => c.domain === "acting")).toBe(true);
    expect(b.get("1")!.matched.some(c => c.domain === "acting")).toBe(false);
  });
});

describe("机位、情绪与主体证据", () => {
  it.each([
    ["锁定机位", "static"], ["固定低机位", "static"], ["推近", "push"], ["缓慢向前推进", "push"],
    ["拉远", "pull"], ["后拉", "pull"], ["pull_back", "pull"], ["dolly-in", "push"],
    ["斯坦尼康", "steadicam"], ["手持", "handheld"], ["空中航拍", "aerial"], ["无人机", "aerial"],
    ["横移", "lateral"], ["平移", "lateral"], ["环绕", "orbit"], ["右向横摇", "pan"], ["俯仰摇", "tilt"],
    ["跟拍", "tracking"], ["定场", "establishing"],
  ])("%s 进入 %s 并生成同向动作", async (camera_movement, mode) => {
    const shot = { shotId:"new",action:"无人公路上，车队沿公路向前行驶。",camera_movement,mood:"清润疏朗" };
    const [plan] = (await planCinematicSkills([shot], { genre:"documentary" }, router)).values();
    expect(plan!.cameraMode).toBe(mode);
    expect(plan!.directives.length).toBeGreaterThan(0);
    expect(plan!.directives.every(d => d.domain === "cinematography")).toBe(true);
    if (mode === "static") expect(plan!.contextText).not.toMatch(/手持|摇镜|跟拍|推进|拉远/);
  });

  it.each([["缓慢前推", "push", "后拉"], ["沿轴线拉远", "pull", "缓推"], ["固定机位", "static", "缓慢拉远"]])(
    "主体动作丰富时仍为 %s 保留同向候选，精选空选例外", async (camera_movement, mode, conflict) => {
      const fields = { action:"微风掠过，光线透过玻璃，水面倒影被涟漪推开，波纹逐层向外扩散。", camera_movement };
      const shot = { shotId:"intent", mood:"静谧", fields };
      const plan = (await planCinematicSkills([shot], {genre:"documentary"}, router)).get("intent")!;
      expect(plan.cameraMode).toBe(mode);
      expect(plan.directives).toHaveLength(2);
      const moves = plan.directives.filter(d => ["camera","geometry"].includes(d.kind));
      expect(moves).toHaveLength(1);
      const written = applyCinematicFusion(shot,plan);
      expect(inspectCinematicConflicts(written,fields)).toEqual([]);
      const opposite = { ...fields, camera_movement:conflict };
      expect(inspectCinematicConflicts(written,opposite)).toContainEqual(expect.objectContaining({field:"camera_movement"}));
      const changed = { ...fields, camera_movement:camera_movement+"，随后"+conflict };
      expect(inspectCinematicConflicts(written,changed)).toContainEqual(expect.objectContaining({field:"camera_movement"}));
      const select = async (take: boolean) => planCinematicSkills([shot], {genre:"documentary"}, router, {
        llmCaller: async input => {
          const candidates = roster(input);
          const pair = candidates.slice(0,2);
          expect(pair.map(c=>c.operation)).toContain("camera");
          expect(new Set(pair.map(c=>c.operation)).size).toBe(2);
          return { picks:take ? pair.map(c=>({file:c.file,reason:"以原有机位观察主体变化"})) : [] };
        },
      });
      expect((await select(true)).get("intent")!.directives.some(d => ["geometry","camera"].includes(d.kind))).toBe(true);
      expect((await select(false)).get("intent")!.directives).toHaveLength(0);
    });

  it("快速透光推进不强加减速，固定焦点不锁定机位", async () => {
    for (const camera_movement of ["快速推进", "全程固定焦点，快速推进", "全程固定焦距，快速推进"]) {
      const fields = {camera_movement, scene:"街道", action:"一名男子从阳光穿透的树叶间跑过"};
      const shot = {shotId:"sun", duration:6, mood:"romantic", genre:"sci-fi", fields};
      const plan = (await planCinematicSkills([shot], {genre:shot.genre}, router)).get("sun")!;
      const motion = plan.directives.find(d => ["camera","geometry"].includes(d.kind))!;
      expect(motion.cameraMode).toBe("push");
      expect(motion.instruction).toContain("受光边缘");
      expect(motion.instruction).not.toMatch(/缓慢|极慢|减速/);
      const built = applyCinematicFusion(shot,plan);
      expect(inspectCinematicConflicts(built,fields)).toEqual([]);
      expect(inspectCinematicConflicts(built,{...fields, camera_movement:"锁定机位"}))
        .toContainEqual(expect.objectContaining({field:"camera_movement"}));
    }
  });

  it.each([
    ["rainy-night", "手持", "机位停住"],
    ["tender", "斯坦尼康", "位移压至极小"],
  ])("已选 %s 的变速指令不能混入恒速重写", async (mood, camera_movement, expected) => {
    const fields = {camera_movement, scene:"街道", action:"一名男子从阳光穿透的树叶间跑过"};
    const shot = {shotId:"pace", duration:6, mood, genre:"comedy", fields};
    const plan = (await planCinematicSkills([shot], {genre:shot.genre}, router)).get("pace")!;
    const built = applyCinematicFusion(shot,plan);
    expect(plan.directives.some(d => d.instruction.includes(expected))).toBe(true);
    expect(inspectCinematicConflicts(built,fields)).toEqual([]);
    expect(inspectCinematicConflicts(built,{...fields, camera_movement:"禁止全程匀速，保持"+camera_movement})).toEqual([]);
    for (const pace of ["全程匀速", "恒速", "速度保持不变", "每秒一米", "constant speed "]) {
      expect(inspectCinematicConflicts(built,{...fields,camera_movement:pace+camera_movement}))
        .toContainEqual(expect.objectContaining({field:"camera_movement",reason:expect.stringContaining("速度")}));
    }
  });

  it("方向、支撑和速度组合经初选或精选回写时不得与同一份原字段冲突", async () => {
    const movements = ["前推", "后拉", "横移", "跟拍", "斯坦尼康", "手持", "航拍", "稳定器环绕", "手持前推"];
    const speeds = ["快速", "缓慢", "全程匀速", "每秒一米"];
    const ambiguous = ["锁定机位并推进", "手持固定机位", "稳定器全程静止", "先前推再后拉"];
    const cameras = [...movements.flatMap(m => speeds.map(s => s+m)), ...ambiguous, "全程固定机位", "全程固定焦点，前推"];
    const seen = new Set<string>();
    for (const [genre, mood] of [["sci-fi","romantic"], ["comedy","rainy-night"], ["comedy","tender"]] as const) {
      for (const camera_movement of cameras) {
        const fields = {camera_movement, scene:"街道", action:"一名男子从阳光穿透的树叶间跑过"};
        const shot = {shotId:"matrix", duration:6, genre, mood, fields};
        for (const select of [false,true]) {
          const plan = (await planCinematicSkills([shot],{genre},router,select ? {llmCaller:async input => {
            const candidates = roster(input).filter(c=>c.operation === "camera");
            const alternate = candidates.at(-1);
            return {picks:alternate ? [{file:alternate.file, reason:"保持原机位及规定速度。"}] : []};
          }} : {})).get("matrix")!;
          const motion = plan.directives.find(d=>["camera","geometry"].includes(d.kind));
          if (ambiguous.includes(camera_movement)) expect(motion,camera_movement).toBeUndefined();
          if (motion) {
            seen.add(motion.cameraMode);
            expect(motion.techniqueHash).toMatch(/^[a-f0-9]{64}$/);
            if (/匀速|每秒/.test(camera_movement)) expect(motion.instruction).not.toMatch(/提速|减速|停住机位|机位停住|缓入|缓出|近乎静止|收放速度/);
          }
          const built = applyCinematicFusion(shot,plan);
          expect(inspectCinematicConflicts(built,fields),[genre,mood,camera_movement,select].join("/")).toEqual([]);
        }
      }
    }
    expect([...seen]).toEqual(expect.arrayContaining(["push","pull","handheld","steadicam","static"]));
  }, 30_000);

  it("历史时码与速度不进入新稿，冲突轴和独立的定焦要求不能当作机位依据", () => {
    expect(revisionCameraDirection("T00:00-00:02 机位静止。T00:02-00:05 以每秒十厘米缓慢后拉")).toBe("pull");
    expect(revisionCameraDirection("镜头缓推，随后后拉")).toBe("");
    expect(revisionCameraDirection("全程固定，先前推")).toBe("");
    expect(revisionCameraDirection("焦点固定，固定曝光")).toBe("");
  });

  it.each(["女子远景", "女子背影", "男子面部被遮挡", "女子只有双手入画", "无人机俯瞰的空镜", "无人物的办公桌，禁止出现人脸", "女子走过街道", "只有一双鞋", "empty room, no person"])(
    "%s 不用表演", (scene) => {
      const meta = router.normalizeShotMeta({ scene, mood:"暴怒" }, {});
      expect(meta.subject).toMatchObject({ faceVisible:false });
      expect(router.matchSkillsV2(meta, {limit:300}).every(c => c.skill.domain !== "acting")).toBe(true);
    }
  );

  it.each([["强忍怒火", "愤怒克制"], ["怒火爆发", "愤怒_暴烈"], ["惊讶", "惊讶"], ["心碎", "破碎"], ["喜悦", "幸福"], ["压抑喜悦", "压抑喜悦"]])(
    "%s 与 %s 的身体反应相符", (mood, expected) => {
      const meta = router.normalizeShotMeta({scene:"男子面部近景",mood}, {});
      const acting = router.matchSkillsV2(meta, {limit:8}).find(c => c.skill.domain === "acting");
      expect(acting?.skill.file).toContain(expected);
    }
  );

  it("英文单词边界、否定词、器材与运动轴、拉焦与拉远分离", () => {
    expect(router.normalizeShotMeta({scene:"warm sunset, no war"}, {}).type).not.toBe("war");
    const meta = router.normalizeShotMeta({scene:"无人机俯拍",camera_movement:"斯坦尼康缓推，不要手持，保持焦点从近处移至远处。",mood:"不要愤怒，但安静"}, {});
    expect(meta.camera).toMatchObject({direction:"push",support:"steadicam",speed:"slow",focus:"transfer"});
    expect(meta.emotions).toEqual(["oriental-restraint"]);
    expect(router.normalizeShotMeta({camera_movement:"拉焦"}, {}).cameraMode).toBe("any");
    expect(router.normalizeShotMeta({camera_movement:"不要拉远，固定机位"}, {}).cameraMode).toBe("static");
    expect(router.normalizeShotMeta({scene:"空镜，无人入画，前景有薄雾"}, {}).cues).toContain("薄雾");
  });

  it("没有跟拍对象时不捏造动作，真实移动主体能匹配跟随技法", () => {
    const fixed = router.normalizeShotMeta({scene:"无人湖面空镜",mood:"诗意",camera_movement:"跟拍"}, {});
    const moving = router.normalizeShotMeta({scene:"空镜，白鹭沿水面飞行",mood:"诗意",camera_movement:"跟拍"}, {});
    expect(router.matchSkillsV2(fixed, {})).toHaveLength(0);
    expect(router.matchSkillsV2(moving, {}).some(c => /跟上|跟随/.test(c.adaptation?.instruction ?? ""))).toBe(true);
  });

  it.each([
    ["camera", "车队沿公路行驶。", "缓推", {camera_movement:"稳定后拉"}, "camera_movement"],
    ["wind", "阵风从左向右掀起树叶。", "固定机位", {action:"空气静止，全程无风。"}, "action"],
    ["reflection", "水面倒影随涟漪偏移。", "固定机位", {action:"水面泛起涟漪。",transition:"上镜水面倒影",lighting:"灯光反射"}, "composition"],
    ["impact", "石子竖直坠入水面，激起一圈水纹。", "后拉", {action:"石子落在石阶上。",transition:"下镜水面"}, "action"],
    ["light", "晨光透过半透明花瓣，先点亮边缘。", "缓推", {lighting:"完全遮光，材质不透明"}, "lighting"],
    ["performance", "女子面部近景，默默忍住眼泪。", "固定机位", {action:"女子背影，不露脸。"}, "character"],
  ] as const)("重写冲突只读新镜头，拒绝旧值与邻镜自证 %s", async (kind,action,camera_movement,change,field) => {
    const source = { shotId:"Revised", action, fields:{action,camera_movement}, mood:kind === "performance" ? "悲伤" : "静谧" };
    const plans = await planCinematicSkills([source],{genre:"documentary"},router,{llmCaller:async input => {
      const choice = roster(input).find(c => c.operation === kind);
      expect(choice).toBeDefined();
      return {picks:[{file:choice!.file,reason:"只执行本镜已有的物理变化。"}]};
    }});
    const authored = applyCinematicFusion(source,plans.get(source.shotId)!);
    expect(inspectCinematicConflicts(authored,source.fields)).toEqual([]);
    expect(inspectCinematicConflicts(authored,{...source.fields,...change})).toContainEqual(expect.objectContaining({field}));
  });

  it("普通光线反射、转场文字及前镜倒影不触发本镜倒影动作", async () => {
    const shot = { shotId:"drop", fields: {action:"水珠从边缘坠落，水面有一圈微弱波纹。",lighting:"右上角反射光勾勒边缘",
      scene:"接上镜水面的倒影，此时只见石壁上的水珠。",transition:"上个镜头有倒影",director_instruction:"倒影轻颤"} };
    const meta = router.normalizeShotMeta(shot,{});
    expect(router.matchSkillsV2(meta,{limit:300}).map(c=>c.adaptation?.kind)).not.toContain("reflection");
  });

  it("支持不同措辞的透光与坠水，辅助动作不擅自改起落幅", async () => {
    const rows = [
      {shotId:"a",fields:{action:"微风掠过，细沙沿路滚动，几粒坠水激起涟漪。"}},
      {shotId:"b",fields:{action:"晨光渐强，光线斜穿窗帘，外层由暗变成半透明。微风自左向右吹过，边缘回摆。"}},
      {shotId:"c",fields:{action:"圆环向外扩开，水面涟漪变宽变浅。"}},
    ];
    const plan = await planCinematicSkills(rows, {}, router, { noCast:true });
    expect(plan.get("a")?.contextText).toContain("触水一瞬");
    expect(plan.get("b")?.directives[0]?.instruction).toContain("透亮");
    expect(plan.get("c")?.contextText).toContain("扩散方向");
  });

  it("执行时可以从另一片种借物理关系，不能借用原片的角色、设备或情绪", async () => {
    const shots = [
      {shotId:"A",action:"花瓣透光，边缘变成半透明，微风掠过。",camera_movement:"缓推",mood:"tense/epic"},
      {shotId:"B",action:"水面的倒影被涟漪推开，一圈波纹向外扩散。",camera_movement:"后拉",mood:"静谧"},
      {shotId:"C",action:"一颗小石子坠落到水面，激起一圈波纹，随后散开。",camera_movement:"极慢后拉",mood:"serene/tender"},
    ];
    const plans = await planCinematicSkills(shots, {genre:"documentary"}, router, {noCast:true});
    expect(plans.get("A")?.contextText).toContain("透亮");
    expect(plans.get("B")?.contextText).toContain("倒影偏折");
    expect(plans.get("C")?.contextText).toContain("落点");
    for (const p of plans.values()) {
      expect(p.contextText).not.toMatch(/巨兽|兽群|航拍|手持|斯坦尼康|眼神|泪光|对白|地质/);
      expect(p.contextText).not.toMatch(/\d+秒/);
    }
  });
});

describe("文本完整度独立于观感", () => {
  it("空提示词、删计划、仅留旧标题、删字段、无优化器均不能冒领画面高分", async () => {
    const good = await draft();
    const scorer = new DirectorOptimizationAgent();
    expect(scorer._score([{...good, prompt:""}])).toBe(0);
    expect(scorer._score([{...good, prompt:"[CINEMATIC_SKILL] 空标题"}])).toBe(0);
    expect(scorer._score([{...good, fields:{}}])).toBeLessThan(1);
    expect(scorer._score([{...good, _workloomSkillPlan:null}])).toBeLessThan(scorer._score([good]));
    const score = await scorer.optimize([{...good,prompt:""}]);
    expect(score).toMatchObject({score:0,iterations:0,improved:false,status:"no-optimizer",scope:"draft-text-only",visualReview:"unverified"});
  });

  it("同分、只改标签或越界改时长，不计改进", async () => {
    const low = [{shotId:"p",duration:6,prompt:"",fields:{}}];
    const score = await new DirectorOptimizationAgent({revise:async () => [{...low[0], sceneType:"大片"}]}).optimize(low);
    expect(score).toMatchObject({score:0,status:"unchanged",improved:false,iterations:0});
    await expect(new DirectorOptimizationAgent({revise:async () => [{...low[0],duration:7}]}).optimize(low)).rejects.toThrow("DIRECTOR_REVISION_INVALID");
  });
});

describe("摄影卡原意与动作方向", () => {
  const {adaptTechnique} = req(root + "cinematic-actions.js") as {
    adaptTechnique(skill:SourceCard, meta:Data):RankedCinematicSkill["adaptation"] | null;
  };
  const card = (technique:string) => skills.find(s=>s.techniques.some(t=>t.title===technique))!;
  const source = (title:string,body:string) => ({
    ...card("速度纪律"), camera_modes:["steadicam"], emotions:["tender"], type:"drama",
    techniques:[{line:45,title,action:body}],
  });
  const metadata = (camera_movement:string) => router.normalizeShotMeta({
    mood:"tender", camera_movement, action:"一名男子沿街走向前方",
  },{});

  it.each(["永不加速","禁止任何突然的加速","不得提速","拒绝情绪化加速","避免突然加速"])(
    "原卡含有 %s 时，不得转成加速指令", limit => {
      const skill = source("速度纪律","起幅缓慢，"+limit+"，全程保持原方向");
      const operation = adaptTechnique(skill,metadata("斯坦尼康"));
      expect(operation?.instruction).toContain("原来的速度");
      expect(operation?.instruction).not.toMatch(/提速|加速/);
      expect(adaptTechnique(skill,metadata("斯坦尼康加速"))).toBeNull();
    }
  );

  it("正向提速、恒速和禁止减速各按正文决定，禁令先于变速分段", () => {
    const adapt = (body:string) => adaptTechnique(source("速度纪律",body),metadata("斯坦尼康"))?.instruction;
    expect(adapt("前段极慢，主体出现时允许一次加速")).toContain("提速一次");
    expect(adapt("全程缓慢且恒定，永不加速")).toContain("小而均等");
    expect(adapt("动作段速度真实，后段速度不减")).toContain("仍按原来的速度");
    expect(adapt("动作段速度真实，后段不做减速跟拍")).not.toContain("收小位移");
  });

  it("短跟后停与全程等距互斥，手持起伏的阶段依正文保留", () => {
    const follow = skills.find(s=>s.skill_id==="doc_boyle_absurd_handheld")!;
    const observe = (camera_movement:string) => adaptTechnique(follow,router.normalizeShotMeta({
      action:"男子奔跑向前，始终保持同样步伐",mood:follow.emotions[0],genre:follow.type,camera_movement,
    },{}));
    expect(observe("跟拍")?.instruction).toMatch(/只跟住.*机位停住/);
    for (const movement of ["全程跟拍","同速跟拍","等距跟拍","匀速跟拍"]) expect(observe(movement)).toBeNull();
    const handheld = skills.find(s=>s.skill_id==="doc_mann_tense_handheld")!;
    expect(adaptTechnique(handheld,router.normalizeShotMeta({
      action:"男子奔跑向前",mood:handheld.emotions[0],genre:handheld.type,camera_movement:"手持",
    },{}))?.instruction).toMatch(/接近静止.*轻微起伏.*动作增强/);
  });

  it("取证不依赖同名标题，遮住嘴角时不选单侧嘴角动作", () => {
    const target = skills.find(s=>s.skill_id==="microexpression_contempt_scorn")!;
    const meta = (action:string)=>router.normalizeShotMeta({action,mood:target.emotions[0]}, {});
    const clear = meta("女子面部近景，微微抬起一侧嘴角");
    expect(adaptTechnique(target,clear)?.instruction).toContain("一侧嘴角");
    const changed = {...target,techniques:target.techniques.map(t=>({...t,action:"只有双眼沿原方向移动"}))};
    expect(adaptTechnique(changed,clear)).toBeNull();
    const covered = meta("女子面部近景，戴口罩，双眼直视前方");
    expect(covered.subject).toMatchObject({faceVisible:true});
    expect(adaptTechnique(target,covered)).toBeNull();
  });

  it("未捂嘴时不添加一只手，具备遮挡动作时才能使用手部反应", () => {
    const target = card("捂嘴确认");
    const evaluate = (action:string)=>adaptTechnique(target,router.normalizeShotMeta({
      action,mood:"压抑喜悦",
    },{}));
    expect(evaluate("女子面部近景，强忍笑意")?.title).toBe("泪光悬空");
    expect(evaluate("女子面部近景，抬手捂住嘴，强忍笑意")?.title).toBe("捂嘴确认");
  });
});

describe("全库逐卡可达性", () => {
  it("每张卡保留整段时间轴，双卡均可在预算内展开，极小预算拒绝残句", () => {
    for (const [i, skill] of skills.entries()) {
      const peer = skills[(i+1)%skills.length]!;
      const pair: RankedCinematicSkill[] = [{skill, score:10}, {skill:peer,score:9}];
      const context = router.buildSkillContextText(pair, {budget:1560,duration:6});
      expect(context.length).toBeLessThanOrEqual(1560);
      for (const card of [skill, peer]) {
        const scaled = router.scaleSkillTimeline(card.blocks.timeline,6);
        expect(context, card.file).toContain(scaled);
        expect(scaled).toContain("6秒");
        const prose = (v: string) => v.replace(/（\d+(?:\.\d+)?-\d+(?:\.\d+)?秒）/g, "").replace(/\d+(?:\.\d+)?\s*[-–—~至]\s*\d+(?:\.\d+)?\s*秒/g, "");
        expect(prose(scaled)).toBe(prose(card.blocks.timeline));
      }
      expect(router.buildSkillContextText(pair,{budget:10})).toBe("");
    }
  });

  it("203 张正例逐张经过真实初筛、模拟精选、融合、指纹与最终字段校验", async () => {
    expect(skills).toHaveLength(203);
    const examples = new Map<string, {action:string; camera_movement:string}>();
    for (const [camera_movement, action, ids] of probes) {
      for (const id of ids.split(" ")) {
        expect(examples.has(id), id).toBe(false);
        examples.set(id, {camera_movement, action});
      }
    }
    expect(examples.size).toBe(skills.length);
    const hashes = new Set<string>();
    for (const card of skills) {
      const {action, camera_movement} = examples.get(card.skill_id)!;
      const mood = card.file.includes("微表情_战栗") ? "战栗" : (card.file.startsWith("微表情_压抑") ? "压抑" : "") + card.emotions[0];
      const fields = {action, camera_movement, director_instruction:"保持上游原意。"};
      const shot = {shotId:card.skill_id, duration:6, genre:card.type, director:card.director, mood, fields, prompt:promptFor(fields)};
      let called = false;
      const [plan] = (await planCinematicSkills([shot], {}, router, {llmCaller:async input => {
        called = true;
        const candidates = roster(input);
        expect(candidates.length).toBeLessThanOrEqual(8);
        const entry = candidates.find(c => c.file === card.file)!;
        expect(entry, card.file).toBeDefined();
        const src = card.techniques.find(t => t.line === entry.evidence.line)!;
        expect(entry.evidence.action).toBe(src.action);
        expect(entry.evidence.title).toBe(src.title);
        expect(entry.evidence.beats).toEqual(card.beats);
        expect(card.blocks.qc).toContain(entry.evidence.check);
        hashes.add(cinematicSkillHash(entry.evidence));
        return {picks:[{file:card.file,reason:"核对该摄影操作的来源与交付字段"}]};
      }})).values();
      expect(called, card.file).toBe(true);
      const authored = applyCinematicFusion(shot,plan!);
      const [directive] = readCinematicDirectives(authored);
      const source = card.techniques.find(t=>t.line===directive!.line)!;
      if (/速度纪律/.test(source.title) && /恒定|永不加速|不加速|禁止[^，。；]{0,12}加速/.test(source.action)) {
        expect(directive!.instruction,card.file).not.toMatch(/加速|提速|轻快的移动/);
      }
      if (/速度纪律/.test(source.title) && /速度不减|不做减速/.test(source.action)) {
        expect(directive!.instruction,card.file).not.toMatch(/减速|收缓|收小位移/);
      }
      const targets: Record<string,RegExp> = {
        单侧特写:/一侧嘴角.*另一侧/, 分区特写:/眉头.*嘴角.*并存/, 单通道特写:/只取一处变化/,
        归零特写:/张力.*消退/, 鼻翼特写:/鼻翼.*张开再收回/, 皱鼻特写:/鼻梁.*横向/,
        上白特写:/上眼睑.*眼白/, 三开定格:/抬眉.*睁眼.*张口.*峰值.*停住/,
        断电时序:/目光.*嘴角.*整张脸/, 泪光悬空:/下眼睑.*悬住/, 决堤特写:/下眼睑.*第一滴泪/,
      };
      if (targets[source.title]) expect(directive!.instruction,card.file).toMatch(targets[source.title]!);
      expect(hashes.has(directive!.techniqueHash)).toBe(true);
      expect(authored.prompt).toContain(directive!.instruction);
      expect((authored.fields as Data).director_instruction).toContain(directive!.instruction);
      expect(router.inspectSkillEvidence(authored).status).toBe("passed");
      expect(inspectCinematicConflicts(authored, fields),card.file).toEqual([]);
      expect(checkCinematicSkillCompliance(plan!.matched[0]!.reasons.includes("transfer") ? directive!.instruction : String(authored.prompt), plan!.qcEntries), card.file).toEqual([]);
    }
    expect(hashes.size).toBe(skills.length);
  }, 30_000);
});

// Positive routing probes for the catalog. Reuse each card's declared genre,
// mood and director. These are contract fixtures, not a rendered quality test.
const probes: [string,string,string][] = [
  ["handheld","男子奔跑向前，始终保持同样步伐","drama_cameron_emotional_handheld drama_cameron_tense_handheld drama_lucas_tense_handheld drama_kubrick_farewell_handheld"],
  ["handheld","男子奔跑向前，始终保持同样步伐","drama_kubrick_lonely_handheld drama_kubrick_redemption_handheld drama_kubrick_rainy_night_handheld drama_spielberg_farewell_handheld"],
  ["handheld","男子奔跑向前，始终保持同样步伐","action_boyle_dance_handheld action_cameron_tense_handheld action_lucas_epic_handheld action_kubrick_emotional_handheld"],
  ["handheld","男子奔跑向前，始终保持同样步伐","comedy_cameron_lonely_handheld comedy_cameron_romantic_handheld comedy_kubrick_absurd_handheld comedy_spielberg_epic_handheld"],
  ["handheld","男子奔跑向前，始终保持同样步伐","comedy_spielberg_romantic_handheld comedy_villeneuve_romantic_handheld comedy_nolan_epic_handheld comedy_nolan_tense_handheld"],
  ["handheld","男子奔跑向前，始终保持同样步伐","war_cameron_epic_handheld scifi_lucas_epic_handheld sci-fi_lucas_tense_handheld sci-fi_kubrick_suspense_handheld"],
  ["handheld","男子奔跑向前，始终保持同样步伐","scifi_spielberg_tense_handheld scifi_fincher_claustrophobic_handheld scifi_fincher_relief_handheld sci-fi_nolan_suspense_handheld"],
  ["handheld","男子奔跑向前，始终保持同样步伐","doc_cassavetes_grief_handheld doc_cassavetes_joy_handheld doc_cassavetes_tender_handheld doc_mann_tense_handheld"],
  ["handheld","男子奔跑向前，始终保持同样步伐","doc_fincher_mysterious_handheld"],
  ["steadicam","男子奔跑向前，始终保持同样步伐","drama_lucas_farewell_steadicam drama_lucas_emotional_steadicam drama_lucas_redemption_steadicam drama_lucas_rainy_night_steadicam"],
  ["steadicam","男子奔跑向前，始终保持同样步伐","drama_kubrick_emotional_steadicam drama_kubrick_tender_steadicam drama_spielberg_epic_steadicam drama_spielberg_tender_steadicam"],
  ["steadicam","男子奔跑向前，始终保持同样步伐","action_cameron_romantic_steadicam action_kubrick_tense_steadicam comedy_cameron_epic_steadicam comedy_cameron_redemption_steadicam"],
  ["steadicam","男子奔跑向前，始终保持同样步伐","comedy_cameron_tense_steadicam comedy_cameron_rainy_night_steadicam comedy_lucas_romantic_steadicam comedy_kubrick_romantic_steadicam"],
  ["steadicam","男子奔跑向前，始终保持同样步伐","comedy_spielberg_romantic_steadicam comedy_villeneuve_epic_steadicam comedy_nolan_farewell_steadicam comedy_nolan_romance_steadicam"],
  ["steadicam","男子奔跑向前，始终保持同样步伐","comedy_nolan_tender_steadicam horror_kubrick_horror_steadicam horror_villeneuve_tense_steadicam horror_nolan_tense_steadicam"],
  ["steadicam","男子奔跑向前，始终保持同样步伐","thriller_scorsese_mystery_steadicam thriller_fincher_fear_steadicam scifi_cameron_epic_steadicam sci-fi_cameron_tense_chase_steadicam"],
  ["steadicam","男子奔跑向前，始终保持同样步伐","sci-fi_kubrick_horror_steadicam sci-fi_spielberg_tense_steadicam scifi_villeneuve_suspense_steadicam scifi_villeneuve_tense_steadicam"],
  ["steadicam","男子奔跑向前，始终保持同样步伐","sci-fi_nolan_suspense_steadicam scifi_nolan_romantic_steadicam"],
  ["establishing","男孩跑过走廊，镜头穿过遮挡的前景","drama_lucas_lonely_establishing sci-fi_lucas_epic_establishing doc_kurosawa_tense_static"],
  ["handheld","青年在转角处追赶却错过，与另一名男子擦肩而过","drama_spielberg_lonely_handheld drama_sorkin_dance_handheld fantasy_cameron_tense_handheld horror_villeneuve_suspense_handheld"],
  ["handheld","青年在转角处追赶却错过，与另一名男子擦肩而过","suspense_nolan_tense_handheld thriller_lynch_mystery_handheld"],
  ["handheld","男子和女子在雨中相拥，手指慢慢松开","drama_spielberg_emotional_handheld drama_villeneuve_tender_handheld drama_nolan_tender_handheld doc_boyle_grateful_handheld"],
  ["tracking","男子奔跑向前，始终保持同样步伐","drama_spielberg_redemption_handheld comedy_lucas_tender_handheld fantasy_jonze_joy_handheld suspense_kubrick_mysterious_steadicam"],
  ["tracking","男子奔跑向前，始终保持同样步伐","thriller_hitchcock_tense_steadicam thriller_fincher_mystery_handheld war_lucas_epic_handheld war_kubrick_emotional_steadicam"],
  ["tracking","男子奔跑向前，始终保持同样步伐","war_spielberg_emotional_steadicam war_nolan_emotional_steadicam war_nolan_tense_handheld scifi_cameron_fear_handheld"],
  ["tracking","男子奔跑向前，始终保持同样步伐","doc_boyle_absurd_handheld doc_spielberg_awe_steadicam"],
  ["handheld","男子面部近景，雨水打在眉眼上","drama_spielberg_rainnight_handheld"],
  ["orbit","男子奔跑向前，始终保持同样步伐","drama_scorsese_dance_steadicam drama_tarantino_dance_handheld drama_nolan_lonely_steadicam action_cameron_epic_aerial"],
  ["orbit","男子奔跑向前，始终保持同样步伐","action_nolan_epic_steadicam"],
  ["steadicam","女子坐在前景，背景有大片留白","drama_villeneuve_farewell_steadicam"],
  ["handheld","女子坐在前景，背景有大片留白","drama_villeneuve_lonely_handheld"],
  ["steadicam","女子在天际线下转身，拉焦至远处的地平线","drama_villeneuve_emotional_steadicam"],
  ["steadicam","男子在门框边走远后离场，阳光穿过窗框","drama_villeneuve_redemption_steadicam fantasy_jonze_grief_steadicam fantasy_spikejonze_tender_steadicam fantasy_jonze_relief_steadicam"],
  ["steadicam","男子面部近景，雨水打在眉眼上","drama_villeneuve_rainnight_steadicam doc_kurosawa_tender_steadicam"],
  ["handheld","男子握住旧手表，指尖轻触表盘","drama_nolan_farewell_handheld"],
  ["handheld","女工在台前反复雕刻，手工工艺的手部细节","drama_nolan_emotional_handheld drama_nolan_mystery_handheld doc_boyle_warm_handheld"],
  ["push","男子奔跑向前，始终保持同样步伐","drama_nolan_redemption_handheld horror_kubrick_tense_handheld sci-fi_villeneuve_suspense_handheld doc_spielberg_emotional_steadicam"],
  ["handheld","男子奔跑，水珠坠落，水面上的倒影被一圈涟漪推开，向外扩散","drama_nolan_rainnight_handheld action_nolan_tense_handheld"],
  ["steadicam","女子面部对镜，镜面映出男子身影，焦点渐渐越过她的肩膀","drama_chazelle_dance_steadicam"],
  ["lateral","男子奔跑向前，始终保持同样步伐","drama_wesanderson_dance_handheld fantasy_anderson_tender_steadicam"],
  ["handheld","男子站在巨大岩石前，尺度对照清晰","action_villeneuve_epic_handheld"],
  ["handheld","一名工人站在成排的车队旁，远处车流正在沿公路行驶","comedy_lucas_emotional_handheld war_villeneuve_tense_handheld doc_cassavetes_longing_handheld"],
  ["static","男子奔跑向前，始终保持同样步伐","fantasy_boyle_absurd_handheld fantasy_spikejonze_lonely_handheld fantasy_spielberg_mysterious_static fantasy_anderson_absurd_static"],
  ["static","男子奔跑向前，始终保持同样步伐","scifi_nolan_tense_static"],
  ["handheld","女子走近圆桌又退后，再次靠近又退开","fantasy_cameron_tender_handheld"],
  ["aerial","男子奔跑向前，始终保持同样步伐","fantasy_lucas_awe_aerial sci-fi_villeneuve_epic_aerial_imax scifi_fincher_lonely_aerial doc_cassavetes_lonely_aerial"],
  ["aerial","男子奔跑向前，始终保持同样步伐","doc_villeneuve_awe_aerial"],
  ["aerial","男子奔跑，水珠坠落，水面上的倒影被一圈涟漪推开，向外扩散","fantasy_villeneuve_awe_aerial"],
  ["steadicam","青年在转角处追赶却错过，与另一名男子擦肩而过","fantasy_fincher_tense_steadicam"],
  ["establishing","男子转身走远，微风吹过，薄雾散开，近处轮廓透光","fantasy_nolan_awe_static fantasy_kurosawa_epic_static doc_kurosawa_poetic_static"],
  ["establishing","女子坐在前景，背景有大片留白","fantasy_anderson_lonely_static"],
  ["establishing","女子从近处走向远处，画面正中轴对称，保持纵深","fantasy_anderson_tender_static"],
  ["establishing","女子面部近景，周围仍有笑声，她已经收起笑容","loneliness_midnight_awakening loneliness_in_the_midst_of_noise loneliness_mirror_stranger"],
  ["static","女子的眼神在沉默对峙中静止，面部近景","microexpression_gaze_silent_standoff"],
  ["static","女子面部近景，安静地看向对方","performance_style_cassavetes_raw microexpression_suppressed_joy microexpression_suppressed_sadness microexpression_disgust_contempt"],
  ["static","女子面部近景，安静地看向对方","microexpression_farewell_reluctance_and_resolution microexpression_complex_mixed performance_style_okassam_vintage microexpression_loneliness_silence_of_no_response"],
  ["static","女子面部近景，安静地看向对方","microexpression_happiness_joy performance_style_denero_method microexpression_fugue_memory_flashback microexpression_fear_terror"],
  ["static","女子面部近景，安静地看向对方","microexpression_grief_sorrow microexpression_surprise_shock microexpression_anger_rage microexpression_restrained_anger"],
  ["static","女子面部近景，安静地看向对方","microexpression_shudder_ominous performance_style_spike_jones_neurotic performance_style_scorsese_passionate performance_style_mann_tense"],
  ["static","女子面部近景，安静地看向对方","microexpression_shattered_heartbreak microexpression_void_emptiness microexpression_suffocation_choking performance_style_sorkin_talky"],
  ["static","女子面部近景，安静地看向对方","performance_style_fincher_clinical microexpression_contempt_scorn microexpression_lightning_sudden_revelation performance_style_kurosawa_eastern"],
  ["orbit","女子面部近景，安静地看向对方","microexpression_disgust_nose_wrinkle microexpression_farewell_silent_departure microexpression_fear_trembling microexpression_surprise_frozen"],
  ["orbit","女子面部近景，安静地看向对方","microexpression_trance_transcendental"],
  ["tracking","女子面部近景，安静地看向对方","microexpression_loneliness_soul_walking_alone"],
  ["static","女子面部近景，雨水打在眉眼上","microexpression_rainy_night_endless_rain"],
  ["pan","男子奔跑向前，始终保持同样步伐","horror_nolan_epic_handheld"],
  ["establishing","男子奔跑向前，始终保持同样步伐","suspense_lynch_mysterious_static war_lucas_tense_established doc_cassavetes_awe_static doc_nolan_awe_static"],
  ["establishing","女子在天际线下转身，拉焦至远处的地平线","suspense_hitchcock_unease_static"],
  ["tilt","男子奔跑向前，始终保持同样步伐","suspense_hitchcock_mystery_steadicam"],
  ["handheld","女子在天际线下转身，拉焦至远处的地平线","suspense_fincher_unease_handheld"],
  ["establishing","青年在街上奔跑，掠过窗框和门廊","thriller_lynch_dread_static doc_kurosawa_legacy_static"],
  ["establishing","远处队列整齐地与镜头平行前进","war_cameron_epic_establishing"],
  ["steadicam","远处队列整齐地与镜头平行前进","war_lucas_epic_steadicam"],
  ["establishing","一名工人站在成排的车队旁，远处车流正在沿公路行驶","war_kubrick_epic_establishing doc_mann_epic_static"],
  ["steadicam","一名工人站在成排的车队旁，远处车流正在沿公路行驶","war_nolan_epic_steadicam war_nolan_romantic_steadicam"],
  ["handheld","男子转身走远，微风吹过，薄雾散开，近处轮廓透光","scifi_villeneuve_mystery_handheld"],
  ["establishing","男子在门框边走远后离场，阳光穿过窗框","scifi_nolan_lonely_static"],
  ["steadicam","男子和女子在雨中相拥，手指慢慢松开","doc_spielberg_farewell_steadicam"],
  ["aerial","女工在台前反复雕刻，手工工艺的手部细节","doc_mann_mysterious_aerial"],
];
