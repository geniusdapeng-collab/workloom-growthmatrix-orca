/**
 * 宿主摄影技能准入：技能必须服务原镜头的主体、情绪和运镜。
 * vendor 索引与技法仍是内容来源；这里只修路由契约与可核验的文本边界。
 * 文本检查不代表生成画面通过摄影质量验收。
 */
import { createHash } from "node:crypto";
import { createRequire } from "node:module";

export type CinematicSkillStatus = "passed" | "failed" | "unverified" | "not_applicable";
type Card = Record<string, unknown>;

export class CinematicSkillError extends Error {
  constructor(readonly code: string, message: string, readonly status: CinematicSkillStatus = "failed") {
    super(`${code}: ${message}`);
    this.name = "CinematicSkillError";
  }
}

export interface SkillSubject {
  hasPerson: boolean;
  faceVisible: boolean;
  shotScale: "close" | "medium" | "wide" | "unknown";
}

export interface CinematicDirective {
  file: string;
  skill_id: string;
  domain: string;
  field: "director_instruction";
  instruction: string;
  techniqueTitle: string;
  line: number;
  techniqueHash: string;
  kind: string;
  cameraMode: string;
}

export interface CinematicSkillEntry {
  skill_id?: string;
  file: string;
  domain: string;
  emotions: string[];
  camera_modes: string[];
  type?: string;
  director?: string;
  oneLiner?: string;
  [key: string]: unknown;
}

export interface RankedCinematicSkill {
  skill: CinematicSkillEntry;
  score: number;
  reasons?: string[];
  fallback?: boolean;
  excluded?: string;
  adaptation?: {
    instruction: string; kind: string; title: string; line: number; exactMode: boolean; rhythm: string;
    evidence: { title: string; line: number; action: string; beats: Array<{ start: number; end: number; text: string }>; check: string };
  };
}

export interface SkillQCEntry {
  file: string;
  qc: string[];
  forbidden: string[];
}

export interface CinematicSkillRouter {
  assignFilmDirector(blueprint: Card): { director: string; source: string };
  normalizeShotMeta(shot: Card, options: Card): Card;
  matchSkillsV2(meta: Card, options: Card): RankedCinematicSkill[];
  buildSkillContextText(matches: RankedCinematicSkill[], options: Card): string;
  getSkillQCBlocks(files: string[]): SkillQCEntry[];
}

export interface CinematicSkillPlan {
  shotId: string;
  status: CinematicSkillStatus;
  reason: string;
  sourceHash: string;
  contextHash: string;
  contextText: string;
  subject: SkillSubject;
  cameraMode: string;
  director: string;
  directorSource: string;
  router: "host-semantic" | "host-deterministic" | "no-candidates";
  candidateCount: number;
  selectorCalled: boolean;
  filtered: Record<string, number>;
  camera: Card;
  directives: CinematicDirective[];
  directiveHash: string;
  matched: Array<{ file: string; skill_id: string; score: number; reasons: string[]; domain: string; techniqueHash?: string; llmReason?: string }>;
  qcEntries: SkillQCEntry[];
}

/** 稳定哈希绑定本次源卡/蓝图/上下文；无法序列化的输入不是一个可复核镜头。 */
export function cinematicSkillHash(value: unknown): string {
  const serialized = JSON.stringify(value, (_key, item: unknown) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      return Object.fromEntries(Object.entries(item as Card).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
    }
    return item;
  });
  if (serialized === undefined) throw new CinematicSkillError("SKILL_INPUT_INVALID", "输入不能序列化");
  return createHash("sha256").update(serialized).digest("hex");
}

/** 同一份无副作用的主体判断供原生和宿主使用，避免两处对否定、机位与脸部可见性的判断分叉。 */
const intent = createRequire(import.meta.url)("../../../vendor/supermickey/hyperreality-system/skills/hollywood-cinematography/shot-intent.js") as {
  affirmativeSkillText: (raw: string) => string;
  cameraOperationConflict: (axis: string, camera: Card, movement: string, instruction: string) => "" | "axis" | "speed";
  visibleReflection: (text: string) => boolean;
  cameraIntent: (movement: string, scene: string) => { direction: string; support: string; speed: string; focus: string; conflicting: boolean };
  normalizeCinematicSkillShot: (shot: Card) => { shot: Card; subject: SkillSubject };
};
export const { affirmativeSkillText, normalizeCinematicSkillShot } = intent;

/** Import only an unambiguous movement axis, never timing, measurements,
 * focal distance or stale objects from a previous cinematographer's notes. */
export function revisionCameraDirection(value: unknown): string {
  if (typeof value !== "string") return "";
  const camera = intent.cameraIntent(affirmativeSkillText(value), "");
  if (camera.conflicting) return "";
  return camera.direction || camera.support;
}

/** 选卡原件独立保留。后续环节只能取回本镜、本次选中的原指令，不能重路由或用名字代替正文。 */
export function bindCinematicPlan(shot: Card, plan: CinematicSkillPlan): Card {
  if (String(shot.shotId ?? shot.shot_id) !== plan.shotId) {
    throw new CinematicSkillError("SKILL_PLAN_MISMATCH", "选卡计划不属于本镜");
  }
  const { directives, qcEntries: _qc, ...evidence } = plan;
  const { _workloomFusion: _previousReceipt, ...source } = shot;
  return {
    ...source, _workloomSkillPlan: evidence, _skillMatched: plan.matched, _skillContext: plan.contextText,
    _cinematicDirectives: directives.map(item => ({ ...item })), _appliedSkills: [], _skillForbidden: "",
  };
}

export function readCinematicDirectives(shot: Card): CinematicDirective[] {
  const plan = shot._workloomSkillPlan as Partial<CinematicSkillPlan> | undefined;
  const receipt = shot._workloomFusion as Card | undefined;
  const raw = shot._cinematicDirectives;
  if (raw === undefined && !plan?.directiveHash && !receipt?.directiveHash) return [];
  const invalid = (): never => {
    throw new CinematicSkillError("SKILL_DIRECTIVE_INVALID", "摄影动作、镜号、所选卡或正文摘要不一致，需重做融合");
  };
  if (!plan || String(shot.shotId ?? shot.shot_id) !== plan.shotId || !Array.isArray(raw) || raw.length > 2
      || !Array.isArray(plan.matched) || plan.matched.length !== raw.length
      || plan.status !== (raw.length ? "passed" : "not_applicable")
      || plan.directiveHash !== cinematicSkillHash(raw) || typeof plan.contextText !== "string"
      || plan.contextHash !== cinematicSkillHash(plan.contextText)
      || (receipt?.directiveHash !== undefined && receipt.directiveHash !== plan.directiveHash)) return invalid();
  const files = new Set<string>();
  return raw.map((entry: unknown, index: number) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return invalid();
    const d = entry as CinematicDirective;
    const original = plan.matched![index]!;
    if (!original || d.file !== original.file || d.domain !== original.domain || d.skill_id !== original.skill_id
        || !d.kind || !original.reasons?.includes("technique:" + d.kind) || d.cameraMode !== plan.cameraMode
        || !/^[a-f0-9]{64}$/.test(d.techniqueHash) || d.techniqueHash !== original.techniqueHash
        || !d.file || !d.skill_id || files.has(d.file) || !["cinematography", "acting"].includes(d.domain)
        || (d.domain === "acting" && !plan.subject?.faceVisible) || d.field !== "director_instruction"
        || !Number.isSafeInteger(d.line) || d.line < 1 || typeof d.techniqueTitle !== "string" || !d.techniqueTitle.trim()
        || typeof d.instruction !== "string" || !d.instruction.trim() || d.instruction.length > 150
        || !plan.contextText!.includes(d.instruction) || /[\r\n【】]|CINEMATIC_SKILL/.test(d.instruction)) return invalid();
    files.add(d.file);
    return { ...d };
  });
}

export interface CinematicConflict {
  field: "camera_movement" | "action" | "lighting" | "composition" | "character";
  skill_id: string;
  reason: string;
}

/**
 * Inspect only the new structured fields. Stale top-level aliases, the
 * director's own instructions and transitions are never independent evidence.
 * A transferred optical operation can survive a change of rig. A prescribed
 * camera movement cannot survive an opposite direction.
 */
export function inspectCinematicConflicts(shot: Card, fields: Card): CinematicConflict[] {
  const directions = readCinematicDirectives(shot);
  if (!directions.length) return [];
  const normalized = normalizeCinematicSkillShot({ fields });
  const shown = String(normalized.shot.visibleCues ?? "");
  const rawCamera = String(fields.camera_movement ?? "");
  const camera = intent.cameraIntent(String(normalized.shot.cameraMovement ?? ""), String(normalized.shot.cinematicCues ?? ""));
  const physical = [fields.action, fields.scene, fields.composition, fields.character].map(v => String(v ?? "")).join("；");
  const issues: CinematicConflict[] = [];
  for (const d of directions) {
    const add = (field: CinematicConflict["field"], reason: string) => issues.push({field, skill_id:d.skill_id, reason});
    if (d.kind === "camera" || d.kind === "geometry") {
      const conflict = intent.cameraOperationConflict(d.cameraMode, camera, String(normalized.shot.cameraMovement ?? ""), d.instruction);
      if (conflict === "axis") add("camera_movement", "改写后的机位与已选运动方向或支撑方式相冲突");
      if (conflict === "speed") add("camera_movement", "改写后的速度与已选摄影动作相冲突");
    }
    if (d.kind === "focus" && /全程锁焦|全程固定焦点|焦点(?:全程|始终|保持)?不变|禁止(?:移焦|转焦|拉焦)/.test(rawCamera + "；" + fields.depth_of_field)) {
      add("camera_movement", "已选移焦动作与锁焦要求冲突");
    }
    if ((d.domain === "acting" || d.kind === "attention" || d.kind === "withdrawal")
        && !normalized.subject.faceVisible && /无人(?!机)|空镜|无角色|不露脸|背影|背对|遮挡|仅有双手|只有双手|看不清脸|全景|远景|no face|no person/i.test(physical)) {
      add("character", "已选面部表演与空镜或不可见面部冲突");
    }
    if (d.kind === "reflection" && !intent.visibleReflection(shown)) {
      add("composition", "镜内没有可见的倒影依据，光线反射和邻镜倒影都不能替代");
    }
    if (d.kind === "light" && /全黑|无光源|不透光|没有透光|完全遮光|不透明/.test(String(fields.lighting) + "；" + physical)
        && /透亮|穿过|透光/.test(d.instruction)) add("lighting", "透光动作与明确的遮光条件冲突");
    if (d.kind === "wind" && /(?:全程|四周|完全|始终)?无风|没有风|风平浪静|空气静止|禁止风吹/.test(physical)
        && !/阵风|微风|风起|起风|风吹|随风|风[从自由]|气流/.test(shown)) add("action", "风向动作与无风状态冲突");
    if (d.kind === "ripple" && /全程静止|始终平静|不起涟漪|没有波纹|无涟漪|无波纹/.test(physical)
        && !/扩散|散开|推开|荡开/.test(shown)) add("action", "扩散动作与静止表面冲突");
    if (d.kind === "impact" && /水面/.test(d.instruction) && !/水面|水中|落水|坠水|坠入水|涟漪|水纹|波纹/.test(shown)) {
      add("action", "原技法需要水面受力，改写后的画面缺少这一依据");
    }
  }
  return issues;
}

export function applyCinematicDirectives(shot: Card, fields: Card): string {
  const original = typeof fields.director_instruction === "string" ? fields.director_instruction : "";
  const added = new Set<string>();
  for (const { instruction } of readCinematicDirectives(shot)) {
    if (!original.includes(instruction)) added.add(instruction);
  }
  return [original, ...added].filter(Boolean).join(" ");
}

/** 仅在融合草稿阶段写入。G6 与已审批内容使用原稿校验，禁止事后补写。 */
export function applyCinematicFusion(shot: Card, plan: CinematicSkillPlan): Card {
  const bound = bindCinematicPlan(shot, plan);
  if (!plan.matched.length) return bound;
  const fields = bound.fields && typeof bound.fields === "object" && !Array.isArray(bound.fields)
    ? { ...bound.fields as Card } : {};
  const original = String(bound.prompt ?? "");
  const marker = /【(?:导演意图|导演指令|导演指导|director_instruction)】/i;
  const label = original.match(marker);
  const value = label ? original.slice(label.index! + label[0].length).split(/(?:\r?\n|\s*(?:\d{1,2}\.\s*)?【|\s*\|)/, 1)[0]?.trim() : "";
  fields.director_instruction ??= bound.director_instruction ?? value ?? "";
  const director = applyCinematicDirectives(bound, fields);
  const missing = plan.directives.filter(d => !value?.includes(d.instruction)).map(d => d.instruction);
  const prompt = !missing.length ? original : label
    ? original.replace(marker, tag => tag + missing.join(" ") + " ")
    : "【导演意图】" + director + "\n" + original;
  return { ...bound, prompt, promptCharCount: Array.from(prompt).length, directorInstruction: director, director_instruction: director, fields: { ...fields, director_instruction: director } };
}

/** 完整行取舍，长单条舍弃，不把“禁止”或动作截成半句话。 */
export function boundCinematicSkillContext(context: string, budget = 1800): string {
  if (!Number.isInteger(budget) || budget <= 0) throw new CinematicSkillError("SKILL_CONTEXT_BUDGET_INVALID", "上下文预算必须为正整数");
  const lines: string[] = [];
  let length = 0;
  for (const raw of context.split("\n")) {
    const line = raw.trim();
    if (!line || length + line.length + (lines.length ? 1 : 0) > budget) continue;
    lines.push(line);
    length += line.length + (lines.length > 1 ? 1 : 0);
  }
  return lines.join("\n");
}

function validCandidate(candidate: RankedCinematicSkill, meta: Card, subject: SkillSubject): boolean {
  const skill = candidate?.skill;
  if (!skill || !skill.file || !Number.isFinite(candidate.score) || candidate.excluded || candidate.fallback) return false;
  if (!Array.isArray(skill.emotions) || !Array.isArray(skill.camera_modes)) throw new CinematicSkillError("SKILL_INDEX_INVALID", "技能索引缺情绪或运镜数组", "unverified");
  if (skill.domain === "acting" && !subject.faceVisible) return false;
  const reasons = candidate.reasons ?? [];
  // Native candidates carry a sourced operation checked against this camera
  // and subject. Never use a card-level movement to replace that operation.
  if (candidate.adaptation && reasons.includes("technique:" + candidate.adaptation.kind)) {
    return skill.domain === "acting" ? subject.faceVisible && reasons.includes("emotion")
      : reasons.includes("transfer") || reasons.includes("camera");
  }
  if (!reasons.includes("emotion") && !reasons.includes("camera")) return false;
  // 摄影库中的情绪专属条目不能仅凭导演/运镜命中：战争史诗不能成为商品微距的默认风格。
  if (skill.emotions.length && !skill.emotions.includes(String(meta.emotion ?? ""))) return false;
  const cameraMode = String(meta.cameraMode ?? "any");
  if (cameraMode !== "any" && skill.camera_modes.length && !skill.camera_modes.includes("any") && !skill.camera_modes.includes(cameraMode)) return false;
  return true;
}

function operation(candidate: RankedCinematicSkill): string {
  const kind = candidate.adaptation?.kind;
  return kind === "geometry" ? "camera" : kind ?? candidate.skill.file;
}

function parseSelection(raw: unknown, candidates: RankedCinematicSkill[]): Array<{ file: string; reason: string }> {
  let value = raw;
  if (typeof raw === "string") {
    const json = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    try { value = JSON.parse(json); } catch { throw new CinematicSkillError("SKILL_SELECTION_INVALID", "技能精选没有返回合法 JSON", "unverified"); }
  }
  if (!value || typeof value !== "object" || !Array.isArray((value as Card).picks)) {
    throw new CinematicSkillError("SKILL_SELECTION_INVALID", "技能精选缺 picks 数组", "unverified");
  }
  const picks = (value as { picks: unknown[] }).picks;
  if (picks.length > 2) throw new CinematicSkillError("SKILL_SELECTION_INVALID", "每镜最多选择两个技能", "unverified");
  const allowed = new Map(candidates.map(candidate => [candidate.skill.file, operation(candidate)]));
  const seen = new Set<string>();
  return picks.map((pick) => {
    if (!pick || typeof pick !== "object") throw new CinematicSkillError("SKILL_SELECTION_INVALID", "技能选择条目无效", "unverified");
    const { file, reason } = pick as Card;
    if (typeof file !== "string" || !allowed.has(file) || seen.has(allowed.get(file)!) || typeof reason !== "string" || !reason.trim()) {
      throw new CinematicSkillError("SKILL_SELECTION_INVALID", "技能选择包含未知/重复技能或缺依据", "unverified");
    }
    seen.add(allowed.get(file)!);
    return { file, reason: reason.trim().slice(0, 240) };
  });
}

export async function planCinematicSkills(
  shots: Card[], blueprint: Card, router: CinematicSkillRouter,
  options: { llmCaller?: (prompt: string) => Promise<unknown>; beforeExternalCall?: () => void; registryHash?: string; noCast?: boolean } = {}
): Promise<Map<string, CinematicSkillPlan>> {
  const assignment = router.assignFilmDirector(blueprint);
  const director = assignment.source === "default" ? "" : assignment.director;
  const plan = new Map<string, CinematicSkillPlan>();
  const counts: Record<string, number> = {};
  for (const shot of shots) {
    const shotId = String(shot.shotId ?? shot.shot_id ?? "").trim();
    if (!shotId || plan.has(shotId)) throw new CinematicSkillError("SKILL_SHOT_ID_INVALID", "镜头 id 必须非空且唯一");
    const normalized = normalizeCinematicSkillShot(shot);
    if (options.noCast) normalized.subject = { ...normalized.subject, hasPerson: false, faceVisible: false };
    const meta: Card = {
      ...router.normalizeShotMeta(normalized.shot, { assignedDirector: director, filmGenre: blueprint.genre ?? blueprint.type ?? "" }),
      subject: normalized.subject,
    };
    const filtered: Record<string, number> = {};
    const usedSkillRatio = Object.fromEntries(Object.entries(counts).map(([file, count]) => [file, count / shots.length]));
    const ranked = router.matchSkillsV2(meta, { limit: Number.MAX_SAFE_INTEGER, minScore: 5, filtered, usedSkillRatio, includeAlternatives: Boolean(options.llmCaller) });
    const compatible = ranked.filter((candidate) => validCandidate(candidate, meta, normalized.subject));
    // Differentiate alternatives before spending the selector budget. Keep a
    // diverse first pass, then one additional card per operation if it differs.
    const first = new Map<string, RankedCinematicSkill>();
    const second = new Map<string, RankedCinematicSkill>();
    for (const candidate of compatible) {
      const key = operation(candidate);
      const primary = first.get(key);
      if (!primary) first.set(key, candidate);
      else if (!second.has(key) && (candidate.adaptation?.instruction !== primary.adaptation?.instruction
          || candidate.adaptation?.rhythm !== primary.adaptation?.rhythm)) second.set(key, candidate);
    }
    const shortlist = [...first.values(), ...second.values()];
    const camera = meta.camera as Card | undefined;
    if (camera?.direction && !camera.conflicting) {
      // A stronger light/texture match on the very same card can conceal
      // its spatial exercise. Re-examine that operation without fabricating
      // a different card or spending an extra selector call.
      const movement = first.get("camera") ?? router.matchSkillsV2(meta, {
        limit: Number.MAX_SAFE_INTEGER, minScore: 5, usedSkillRatio, motionOnly: true, includeAlternatives: true,
      }).find(c => operation(c) === "camera" && validCandidate(c, meta, normalized.subject)
        && c.skill.file !== shortlist[0]?.skill.file);
      if (movement && movement !== shortlist[0]) {
        const prior = shortlist.findIndex(c => c.skill.file === movement.skill.file);
        if (prior >= 0) shortlist.splice(prior, 1);
        shortlist.splice(1, 0, movement);
      }
    }
    const candidates = shortlist.slice(0, 8);
    if (ranked.length > compatible.length) filtered.policy = ranked.length - compatible.length;
    if (compatible.length > candidates.length) filtered.shortlist = compatible.length - candidates.length;
    const selectorCalled = Boolean(candidates.length && options.llmCaller);
    let selected = candidates.slice(0, 2).map((candidate) => ({ file: candidate.skill.file, reason: "" }));
    if (candidates.length && options.llmCaller) {
      options.beforeExternalCall?.();
      selected = parseSelection(await options.llmCaller([
        "为原镜头选择最多两个摄影/表演技能。只选与主体、景别、动作、情绪、运镜相容的技法；不能新增人物、动作、道具、光源或场景。",
        "对照 evidence 中的原文、相对节拍和质检，核实 summary 的动作能否在本镜执行。原卡的故事、机位、人物、专名和示例只供比对，禁止引入。主辅互补，同一 operation 只选一次，主项节拍须兼容本镜。",
        "已有清楚的运镜或固定机位且有可兼容的 camera 操作时，优先将它与本镜最重要的主体变化配成一组。方向、速度、焦点或客户要求不合时放弃该项。禁止为了采用技法改动原机位。",
        "如果没有合适项，返回 {\"picks\":[]}，这表示不适用；不得为凑数选择。每个选择须含 file 和 reason。",
        `原镜头：${JSON.stringify({
          shotId, duration: shot.duration, subject: normalized.subject, scene: normalized.shot.description,
          camera: normalized.shot.cameraMovement, mood: normalized.shot.mood, lighting: (shot.fields as Card)?.lighting ?? shot.lighting, depth: (shot.fields as Card)?.depth_of_field ?? shot.depth_of_field,
        })}`,
        `候选：${JSON.stringify(candidates.map(candidate => ({
          file: candidate.skill.file, domain: candidate.skill.domain, operation: operation(candidate),
          summary: candidate.adaptation?.instruction ?? candidate.skill.oneLiner ?? "", reasons: candidate.reasons,
          rhythm: candidate.adaptation?.rhythm, evidence: candidate.adaptation?.evidence,
        })))}`,
        '输出格式：{"picks":[{"file":"候选完整文件名","reason":"具体适用依据"}]}',
      ].join("\n")), candidates);
    }
    const matches = selected.map(({ file }) => candidates.find(({ skill }) => skill.file === file)!);
    // vendor 会整块舍弃超预算的第二技能；逐项取正文，确保每个 matched 真正进入融合输入。
    const perSkillBudget = matches.length ? Math.floor((1560 - (matches.length - 1) * 2) / matches.length) : 0;
    const directives: CinematicDirective[] = [];
    const content = matches.map((candidate, roleIndex) => {
      const label = candidate.adaptation ? "" : `技能来源：${candidate.skill.file}\n`;
      const body = boundCinematicSkillContext(router.buildSkillContextText([candidate], {
        shotScale: normalized.subject.shotScale, duration: Number(shot.duration ?? 0),
        budget: perSkillBudget - label.length, roleIndex,
      }), perSkillBudget - label.length);
      if (!body) throw new CinematicSkillError("SKILL_CONTEXT_MISSING", `${shotId} 的 ${candidate.skill.file} 没有可用上下文`, "unverified");
      const { skill, adaptation } = candidate;
      if (adaptation) {
        const instruction = adaptation.instruction + (roleIndex === 0 ? adaptation.rhythm : "");
        const source = adaptation.evidence;
        if (!skill.skill_id || !body.includes(instruction) || !body.includes("时间轴:")
            || !source?.action || !source.check || !source.beats?.length
            || source.title !== adaptation.title || source.line !== adaptation.line) {
          throw new CinematicSkillError("SKILL_CONTEXT_MISSING", "入选技法缺少来源、动作或节拍", "unverified");
        }
        directives.push({
          file: skill.file, skill_id: skill.skill_id, domain: skill.domain, field: "director_instruction",
          kind: adaptation.kind, cameraMode: String(meta.cameraMode ?? "any"),
          instruction, techniqueTitle: adaptation.title, line: adaptation.line, techniqueHash: cinematicSkillHash(source),
        });
      }
      counts[skill.file] = (counts[skill.file] ?? 0) + 1;
      return label + body;
    }).join("\n\n");
    const contextText = content ? "适用边界：原镜头的主体、人数、动作、时段、光源、构图和运镜优先。技能中的情节示例不得新增为镜头内容；只融合相容技法。\n" + content : "";
    const qcEntries = router.getSkillQCBlocks(matches.map(({ skill }) => skill.file));
    if (matches.some(({ skill }) => !qcEntries.some(({ file }) => file === skill.file))) {
      throw new CinematicSkillError("SKILL_QC_MISSING", `${shotId} 已选择技能缺质检条目`, "unverified");
    }
    plan.set(shotId, {
      shotId,
      status: matches.length ? "passed" : "not_applicable",
      reason: matches.length ? "技能通过主体、情绪、运镜适用性选择；尚不代表画面通过" : selectorCalled ? "精选明确空选，保留原意" : "无兼容候选，未调用精选",
      sourceHash: cinematicSkillHash({ shot, blueprint, registryHash: options.registryHash ?? null }),
      contextHash: cinematicSkillHash(contextText), contextText,
      subject: normalized.subject, cameraMode: String(meta.cameraMode ?? "any"),
      director: String(meta.director ?? director), directorSource: director ? assignment.source : "none",
      router: !candidates.length ? "no-candidates" : selectorCalled ? "host-semantic" : "host-deterministic",
      camera: meta.camera as Card ?? {}, filtered, selectorCalled, candidateCount: candidates.length,
      directives, directiveHash: cinematicSkillHash(directives),
      matched: matches.map((candidate) => ({
        ...(candidate.adaptation ? { techniqueHash: cinematicSkillHash(candidate.adaptation.evidence) } : {}),
        file: candidate.skill.file, skill_id: candidate.skill.skill_id ?? candidate.skill.file, score: candidate.score, reasons: candidate.reasons ?? [], domain: candidate.skill.domain,
        ...(selected.find(({ file }) => file === candidate.skill.file)?.reason ? { llmReason: selected.find(({ file }) => file === candidate.skill.file)!.reason } : {}),
      })),
      qcEntries,
    });
  }
  return plan;
}

/** 机械禁词检查只针对肯定描述；画面/物理/表演检查仍需独立视觉证据。 */
export function checkCinematicSkillCompliance(text: string, entries: SkillQCEntry[]): Array<{ skill: string; term: string }> {
  const positive = affirmativeSkillText(text);
  const violations: Array<{ skill: string; term: string }> = [];
  for (const entry of entries) {
    if (!Array.isArray(entry.forbidden)) throw new CinematicSkillError("SKILL_QC_INVALID", "质检禁词数组无效", "unverified");
    for (const raw of entry.forbidden) {
      const term = String(raw).split(/[：:]/)[0]!.replace(/^[\s*\-\[\]]+|[\s*]+$/g, "").trim();
      if (term.length >= 2 && positive.toLowerCase().includes(term.toLowerCase())) violations.push({ skill: entry.file, term });
    }
  }
  return violations;
}
