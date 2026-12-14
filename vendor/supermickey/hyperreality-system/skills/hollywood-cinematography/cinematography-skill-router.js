const path = require('path');
const fs = require('fs');

// 技能库根目录（可根据实际项目调整）
const SKILL_LIB_ROOT = path.join(__dirname, '..', '..', 'skills', '好莱坞工业电影技能工厂', '技能系列', '镜头级专项');

// 检查技能库是否存在（开源版本：技能文件可选）
const SKILL_LIB_AVAILABLE = fs.existsSync(SKILL_LIB_ROOT);

if (!SKILL_LIB_AVAILABLE) {
  console.log('[SkillRouter] 技能库未配置，运行在无技能增强模式（可通过添加技能文件到 skills/好莱坞工业电影技能工厂/技能系列/镜头级专项/ 启用）');
}

// ============================================================
// 【v2.3.2】导演/情绪词表模块级唯一真源（V1 路由与 V2 normalize 共用）
// ============================================================
const SKILL_DIRECTOR_MAP = {
  '维伦纽瓦': 'villeneuve', '诺兰': 'nolan', '卡梅隆': 'cameron',
  '卢卡斯': 'lucas', '库布里克': 'kubrick', '斯皮尔伯格': 'spielberg',
  '斯科塞斯': 'scorsese', '昆汀': 'tarantino', '达米恩': 'chazelle',
  '韦斯安德森': 'anderson', '索金': 'sorkin', '博伊尔': 'boyle',
  '大卫林奇': 'lynch', '芬奇': 'fincher', '希区柯克': 'hitchcock',
  '卡萨维茨': 'cassavetes', '德尼罗': 'deniro', '曼': 'mann',
  '斯派克琼斯': 'spike-jonze', '黑泽明': 'kurosawa', '奥卡萨姆': 'aucon'
};

const SKILL_EMOTION_MAP = {
  '史诗': 'epic', '孤独': 'lonely', '情感': 'emotional',
  '紧张': 'tense', '浪漫': 'romantic', '告别': 'farewell',
  '救赎': 'redemption', '温情': 'tender', '雨夜': 'rainy-night',
  '舞蹈': 'dance', '神秘': 'mysterious', '悬疑': 'suspenseful',
  '荒诞': 'absurd', '压迫': 'oppressive', '紧张追逐': 'chase-tense',
  '史诗航拍': 'epic-aerial', '史诗手持': 'epic-handheld',
  '史诗斯坦尼康': 'epic-steadicam', '史诗定场': 'epic-establishing',
  '紧张斯坦尼康': 'tense-steadicam', '紧张手持': 'tense-handheld',
  '浪漫斯坦尼康': 'romantic-steadicam', '浪漫手持': 'romantic-handheld',
  '舞蹈斯坦尼康': 'dance-steadicam', '舞蹈手持': 'dance-handheld',
  '恐怖斯坦尼康': 'horror-steadicam', '悬疑手持': 'suspense-handheld',
  '悬疑斯坦尼康': 'suspense-steadicam', '史诗手持': 'epic-handheld',
  '紧张定场': 'tense-establishing',
  '粗粝真实': 'raw-real', '压抑喜悦': 'suppressed-joy',
  '压抑悲伤': 'suppressed-sadness', '厌恶': 'disgust', '嫌弃': 'scorn',
  '复杂情绪': 'complex', '复古优雅': 'vintage-elegant',
  '无人回应': 'no-response', '灵魂独行': 'soul-alone',
  '喜悦': 'joy', '方法演技': 'method-acting', '恍惚': 'trance',
  '恐惧': 'fear', '惊恐': 'panic', '恐惧颤抖': 'fear-shake',
  '哀伤': 'grief', '惊讶凝固': 'frozen-shock', '震惊': 'shocked',
  '愤怒克制': 'anger-suppressed', '暴烈': 'violent',
  '战栗': 'shiver', '神经质幽默': 'neurotic-humor',
  '热情外放': 'outgoing', '紧张内敛': 'tense-reserved',
  '破碎': 'broken', '心碎时刻': 'heartbreak', '空洞': 'hollow',
  '灵魂出窍': 'out-of-body', '窒息': 'suffocating',
  '话唠爆发': 'talking-burst', '冷峻逼近': 'cold-approach',
  '蔑视': 'contempt', '冷嘲': 'sarcasm', '迷醉': 'intoxicated',
  '超然状态': 'trance-state', '瞬间启示': 'flash-enlightenment',
  '无尽雨幕': 'endless-rain', '东方克制': 'oriental-restraint',
  '热闹中的寂静': 'quiet-in-chaos', '镜子里的陌生人': 'stranger-in-mirror',
  '午夜独醒': 'midnight-awake'
};

// ============================================================
// 技能索引构建
// ============================================================

let _skillIndex = null;
let _skillIndexBuildTime = 0;

function parseSkillFilename(filename) {
  const name = filename.replace('.md', '');
  const parts = name.split('_');
  
  const TYPE_MAP = {
    '剧情': 'drama', '动作': 'action', '喜剧': 'comedy', '恐怖': 'horror',
    '悬疑': 'suspense', '惊悚': 'thriller', '战争': 'war', '科幻': 'sci-fi',
    '孤独': 'loneliness', '微表情': 'micro-expression',
    '纪录': 'documentary', '奇幻': 'fantasy' // 【v2.4.0】新赛道片种
  };
  
  const DIRECTOR_MAP = SKILL_DIRECTOR_MAP;
  
  const EMOTION_MAP = SKILL_EMOTION_MAP;
  
  const type = parts[0] || '';
  let director = parts[1] || '';
  let rest = parts.slice(2);
  // 【v2.3.2】槽位感知：第二槽未注册为导演时，它是情绪类别槽
  // （如 微表情_压抑悲伤_无声落泪 / 微表情_孤独_灵魂独行），
  // 情绪取第二槽，其后具象修饰记入 emotionDetail，导演置空。
  // 修复前此类文件被错解为"导演=压抑悲伤"，与编译索引口径分裂。
  let emotionDetail;
  if (director && !DIRECTOR_MAP[director]) {
    const TAXA = (typeof TAXONOMY !== 'undefined' ? TAXONOMY.emotion_alias : {}) || {};
    if (EMOTION_MAP[director] || TAXA[director] || rest.length === 0) {
      // 情绪类别槽（如 压抑悲伤/凝视）：情绪取第二槽
      emotionDetail = rest.length > 0 ? rest.join('_') : undefined;
      rest = [director];
    } else if (EMOTION_MAP[rest[0]] || TAXA[rest[0]]) {
      // 风格修饰槽（如 闪电）：情绪取第三槽，第二槽记为风格修饰
      emotionDetail = director;
    } else {
      emotionDetail = rest.length > 0 ? rest.join('_') : undefined;
      rest = [director];
    }
    director = '';
  }
  
  let tech = '';
  let shotType = '';
  let emotion = '';
  
  const SHOT_IN_EMOTION = ['航拍', '斯坦尼康', '手持', '定场'];
  const TECH_TAGS_SET = new Set(['IMAX', 'VR', '3D']);
  
  for (const r of rest) {
    if (TECH_TAGS_SET.has(r)) { tech = r; continue; }
    let matched = false;
    for (const st of SHOT_IN_EMOTION) {
      if (r.includes(st) || st.includes(r)) {
        shotType = st;
        const remaining = r.replace(st, '');
        if (remaining) emotion = emotion ? emotion + '_' + remaining : remaining;
        matched = true;
        break;
      }
    }
    if (!matched) {
      emotion = emotion ? emotion + '_' + r : r;
    }
  }
  
  return {
    filename,
    type: TYPE_MAP[type] || type,
    type_zh: type,
    director: DIRECTOR_MAP[director] || director,
    director_zh: director,
    emotion: EMOTION_MAP[emotion] || emotion,
    emotion_zh: emotion,
    emotionDetail,
    shotType,
    tech
  };
}

function buildSkillIndex() {
  if (_skillIndex && Date.now() - _skillIndexBuildTime < 60_000) {
    return _skillIndex;
  }
  
  if (!fs.existsSync(SKILL_LIB_ROOT)) {
    console.warn(`[SkillRouter] 技能库目录不存在: ${SKILL_LIB_ROOT}`);
    return {};
  }
  
  const files = fs.readdirSync(SKILL_LIB_ROOT).filter(f => f.endsWith('.md'));
  const index = {};
  
  for (const file of files) {
    const meta = parseSkillFilename(file);
    
    const key1 = `${meta.type}_${meta.director}`;
    const key2 = `${meta.type}_${meta.emotion}`;
    const key3 = `${meta.type}_${meta.shotType}`;
    const key4 = `${meta.director}_${meta.emotion}`;
    const key5 = `${meta.type}_${meta.director}_${meta.shotType}`;
    const key6 = `${meta.type}_${meta.director}_${meta.emotion}`;

    const keys = [key1, key2, key3, key4, key5, key6];
    // 【v2.3.2】canonical 情绪键：taxonomy alias 归一值同名注册，精细/canonical 双向可达
    const canon = (TAXONOMY.emotion_alias || {})[meta.emotion_zh] || null;
    if (canon && canon !== meta.emotion) {
      keys.push(`${meta.type}_${canon}`);
      keys.push(`${meta.director}_${canon}`);
      keys.push(`${meta.type}_${meta.director}_${canon}`);
    }
    // 【v2.3.2】跨片种情绪键：情绪优先于片种（解决"孤独/动作既是情绪又是片种"的错配）
    if (meta.emotion) keys.push(`*_${meta.emotion}`);
    if (canon && canon !== meta.emotion) keys.push(`*_${canon}`);

    keys.forEach(k => {
      if (!index[k]) index[k] = [];
      index[k].push({ file, meta });
    });
  }
  
  _skillIndex = index;
  _skillIndexBuildTime = Date.now();
  return index;
}

// ============================================================
// Read only compiled techniques during production. The source Markdown and
// its digest are checked when the WorkLoom bridge installs the registry.
const { affirmativeSkillText, normalizeCinematicSkillShot, matchesInOrder, cameraIntent } = require('./shot-intent');
const { adaptTechnique } = require('./cinematic-actions');
const { createHash } = require('node:crypto');

function emotionsOf(raw, desc) {
  const text = raw || desc;
  if (/愤怒克制|(?:强忍|压住|克制|压抑|强压|忍住).{0,5}怒|怒.{0,5}(?:强忍|克制|隐忍|压抑)|咬紧牙关|suppressed anger/i.test(text)) return ['anger-suppressed'];
  if (/怒火爆发|愤怒爆发|暴怒|怒吼|怒不可遏/.test(text)) return ['violent'];
  if (/清润|疏朗|清澈|清寂|恬淡|淡雅/.test(text)) return ['oriental-restraint'];
  if (/心碎|heartbreak/i.test(text)) return ['heartbreak', 'broken'];
  if (/感动|感人|动容/.test(text)) return ['emotional', 'tender'];
  if (/担心|紧绷|担忧|焦灼|worried/i.test(text)) return ['tense'];
  const aliases = { ...SKILL_EMOTION_MAP, ...Object.fromEntries(TAXONOMY.emotions.map(e => [e, e])), ...TAXONOMY.emotion_alias };
  return [...new Set(matchesInOrder(text, aliases).map(canonEmotion))];
}

// 【v2.3.2】导演中文名检测（V1/V2 共用）
function detectDirectorZh(text) {
  if (!text) return '';
  for (const zh of Object.keys(SKILL_DIRECTOR_MAP)) {
    if ((zh.length > 1 || /导演曼|曼式/.test(text)) && text.includes(zh)) return zh;
  }
  return '';
}

// 【v2.3.2】情绪归一到 canonical（taxonomy alias 33 情绪集）：
// 精细情绪值经共享 zh 标签桥接映射为 canonical，索引侧同名注册，双向可达
function canonEmotion(en) {
  if (!en) return en;
  const TAX = TAXONOMY.emotion_alias || {};
  if (TAX[en]) return TAX[en];
  for (const [zh, fine] of Object.entries(SKILL_EMOTION_MAP)) {
    if (fine === en && TAX[zh]) return TAX[zh];
  }
  return en;
}

// ============================================================
// 镜头元数据提取
// ============================================================

function extractShotMetadata(shot) {
  const meta = normalizeShotMeta(shot);
  return {
    ...meta, shotType: meta.cameraMode, hasAerial: meta.camera.support === 'aerial',
    director: SKILL_DIRECTOR_MAP[meta.director] || meta.director,
  };
}

// Compatibility callers use the same shortlist. Do not reconstruct commands
// from old keyword fragments or infer facial performance from an empty cast.
function matchSkills(shotMeta, limit = 3) {
  return matchSkillsV2(shotMeta, { limit }).map(m => ({
    ...m, skillPath: path.join(SKILL_LIB_ROOT, m.skill.file), meta: parseSkillFilename(m.skill.file),
    enhancement: { shotBlock: m.adaptation.instruction },
  }));
}

function injectSkillEnhancement(shot, matched) {
  if (shot._workloomSkillPlan || Array.isArray(shot._skillMatched) || !matched?.length) return shot;
  const meta = normalizeShotMeta(shot);
  const eligible = matched.filter(m => m.skill && m.adaptation && adaptTechnique(m.skill, meta)?.instruction === m.adaptation.instruction)
    .slice(0, 2);
  if (!eligible.length) return shot;
  const fields = { ...(shot.fields || {}) };
  const original = String(fields.director_instruction || shot.director_instruction || '');
  const additions = [...new Set(eligible.map(m => m.adaptation.instruction))].filter(line => !original.includes(line));
  fields.director_instruction = [original, ...additions].filter(Boolean).join(' ');
  return { ...shot, fields, director_instruction: fields.director_instruction,
    _appliedSkills: eligible.map(m => ({ file: m.skill.file, skill_id: m.skill.skill_id, score: m.score })) };
}

function digestOf(value) {
  return createHash('sha256').update(JSON.stringify(value, (_key, item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item
  )).digest('hex');
}

function inspectSkillEvidence(shot) {
  const plan = shot._workloomSkillPlan;
  const shotId = String(shot.shotId ?? shot.shot_id ?? '');
  const selected = Array.isArray(plan?.matched) ? plan.matched : [];
  const directives = Array.isArray(shot._cinematicDirectives) ? shot._cinematicDirectives : [];
  const fields = shot.fields || {};
  const prompt = typeof shot.prompt === 'string' ? shot.prompt : '';
  const director = prompt.match(/【(?:导演意图|导演指令|导演指导|director_instruction)】([^【]*)/i)?.[1] || '';
  const validPlan = plan && shotId && plan.shotId === shotId && Array.isArray(plan.matched)
    && Array.isArray(shot._cinematicDirectives) && directives.length <= 2
    && plan.directiveHash === digestOf(directives)
    && plan.contextHash === digestOf(plan.contextText ?? '')
    && (!shot._workloomFusion?.directiveHash || plan.directiveHash === shot._workloomFusion.directiveHash)
    && (selected.length ? plan.status === 'passed' : plan.status === 'not_applicable');
  const skills = selected.map((item, i) => {
    const m = item || {};
    const d = directives[i];
    const instruction = d?.instruction;
    const retained = Boolean(validPlan && d?.field === 'director_instruction'
      && typeof instruction === 'string' && instruction.trim() && d.file && d.file === m.file
      && d.skill_id && d.skill_id === m.skill_id && d.domain === m.domain
      && m.reasons?.includes('technique:' + d.kind) && /^[a-f0-9]{64}$/.test(d.techniqueHash) && d.techniqueHash === m.techniqueHash
      && (d.domain === 'cinematography' || d.domain === 'acting' && plan?.subject?.faceVisible)
      && typeof fields.director_instruction === 'string' && fields.director_instruction.includes(instruction)
      && director.includes(instruction));
    return { file: m.file, skill_id: m.skill_id, domain: m.domain, score: m.score, reasons: m.reasons,
      title: d?.techniqueTitle, line: d?.line, kind: d?.kind, field: d?.field, techniqueHash: d?.techniqueHash,
      instructionHash: typeof instruction === 'string' ? createHash('sha256').update(instruction).digest('hex') : null, retained };
  });
  const status = !validPlan ? 'unverified'
    : skills.length !== directives.length || skills.some(s => !s.retained) ? 'failed'
      : skills.length ? 'passed' : 'not_applicable';
  return { shotId, status, reason: status === 'failed' ? 'director-instruction-missing'
      : status === 'unverified' ? 'no-verified-plan' : plan.reason,
    router: plan?.router, selectorCalled: plan?.selectorCalled ?? false, candidateCount: plan?.candidateCount ?? 0,
    filtered: plan?.filtered || {}, contextHash: plan?.contextHash, directiveHash: plan?.directiveHash,
    promptHash: prompt ? createHash('sha256').update(prompt).digest('hex') : null,
    skills, visualReview: 'unverified' };
}

function recordSkillUsage(dir, runId, shots, approved) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!fs.lstatSync(dir).isDirectory()) throw new Error('SKILL_USAGE_DIR_INVALID');
  const entry = { schema: 'camera-usage/v2', timestamp: new Date().toISOString(),
    run_id: runId, promptApproved: approved === true, shots };
  const flags = fs.constants.O_CREAT | fs.constants.O_APPEND | fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW;
  const fd = fs.openSync(path.join(dir, 'skill-usage.jsonl'), flags, 0o600);
  try {
    if (!fs.fstatSync(fd).isFile()) throw new Error('SKILL_USAGE_FILE_INVALID');
    fs.appendFileSync(fd, JSON.stringify(entry) + '\n');
  } finally {
    fs.closeSync(fd);
  }
}

// The post-fusion path only reports what survived. Legacy data without a plan
// remains unverified; no second decision is made, even after an explicit opt-out.
function routeAndEnhance(shots) {
  const details = shots.map(inspectSkillEvidence);
  const enhancedShots = details.filter(row => row.status === 'passed').length;
  const skillsUsed = [...new Set(details.flatMap(row => row.skills.filter(s => s.retained).map(s => s.file)))];
  return { enhancedShots: shots, report: {
    totalShots: shots.length, enhancedShots, skippedShots: shots.length - enhancedShots, skillsUsed, details,
  } };
}

// 匹配引擎 2.0（Phase 2）：结构化双端标签 + 硬约束 + 多样性 + 回退链
// 优先读编译索引 skills-index.json，缺失时回退旧 buildSkillIndex()（双轨）
// ============================================================

const TAXONOMY = require('./taxonomy.json');
const COMPILED_INDEX_PATH = path.join(__dirname, 'skills-index.json');

// 【v2.4.0-B1】结构化编译产物优先（scripts/compile-skills.js 生成），
// 旧编译索引次之，文件名解析兜底。三级来源统一归一为运行形态。
const COMPILED_V2_PATH = path.join(__dirname, 'skills-compiled.json');

// 运镜模式归一（历史编译产物中 '定场' 为中文残留）
const CAMERA_MODE_NORM = { '定场': 'establishing', '航拍': 'aerial', '手持': 'handheld', '斯坦尼康': 'steadicam', '跟拍': 'tracking', '推近': 'push' };

function normalizeSkillEntry(s) {
 const triggers = s.triggers || {};
 return {
 file: s.file,
 skill_id: s.skill_id || (s.file || '').replace('.md', ''),
 domain: s.domain || (triggers.subjects && triggers.subjects.includes('person') ? 'acting' : 'cinematography'),
 type: s.type || (triggers.types || [])[0] || 'drama',
 director: s.director || '',
 emotions: (s.emotions && s.emotions.length ? s.emotions : (triggers.emotions || [])).filter(Boolean),
 camera_modes: (s.camera_modes && s.camera_modes.length ? s.camera_modes : (triggers.camera_modes || []))
 .map(m => CAMERA_MODE_NORM[m] || m).filter(Boolean),
 intensity_range: s.intensity_range || null,
 tier: s.tier || 'B',
 subjects: s.subjects || (triggers.subjects || ['any']),
 oneLiner: s.oneLiner || '',
 techniques: s.techniques || [], beats: s.beats || [],
 blocks: s.blocks || null // B1 起携带结构化块（含 qc 质检清单）
 };
}

// 【v2.4.0-B4】冷藏清单（scripts/skill-lifecycle-report.js 生成维护）
const QUARANTINE_PATH = path.join(__dirname, 'skills-quarantine.json');
let _quarantine = null;
function loadQuarantine() {
 if (_quarantine) return _quarantine;
 _quarantine = new Set();
 try {
 if (fs.existsSync(QUARANTINE_PATH)) {
 const q = JSON.parse(fs.readFileSync(QUARANTINE_PATH, 'utf8'));
 (q.quarantine || []).forEach(f => _quarantine.add(f));
 }
 } catch (e) { throw new Error('技能冷藏清单读取失败', { cause: e }); }
 return _quarantine;
}
const QUARANTINE = loadQuarantine();

let cachedIndex;
function loadCompiledIndex() {
 try {
 if (fs.existsSync(COMPILED_V2_PATH)) {
 const stat = fs.statSync(COMPILED_V2_PATH);
 const key = [stat.ino, stat.mtimeMs, stat.size].join(':');
 if (cachedIndex?.key === key) return cachedIndex.rows;
 const data = JSON.parse(fs.readFileSync(COMPILED_V2_PATH, 'utf8'));
 if (Array.isArray(data.skills) && data.skills.length > 0) {
   cachedIndex = { key, rows: data.skills.map(normalizeSkillEntry) };
   return cachedIndex.rows;
 }
 }
 } catch (e) {
 console.warn(`[SkillRouter] 结构化编译产物读取失败，尝试旧索引: ${e.message}`);
 }
 try {
 if (fs.existsSync(COMPILED_INDEX_PATH)) {
 const data = JSON.parse(fs.readFileSync(COMPILED_INDEX_PATH, 'utf8'));
 if (Array.isArray(data.skills) && data.skills.length > 0) return data.skills.map(normalizeSkillEntry);
 }
 } catch (e) {
 console.warn(`[SkillRouter V2] 编译索引读取失败，回退文件名解析: ${e.message}`);
 }
 // 回退：从旧索引构建器重建为 V2 元数据形态
 const legacy = buildSkillIndex();
 const skills = new Map();
 for (const list of Object.values(legacy)) {
 for (const item of list) {
 if (skills.has(item.file)) continue;
 const m = item.meta;
 skills.set(item.file, {
 file: m.filename,
 skill_id: m.filename.replace('.md', ''),
 domain: m.type_zh === '微表情' ? 'acting' : 'cinematography',
 type: TAXONOMY.type_alias[m.type_zh] || m.type,
 director: m.director_zh || '',
 emotions: [TAXONOMY.emotion_alias[m.emotion_zh] || m.emotion].filter(Boolean),
 camera_modes: m.shotType ? [m.shotType] : []
 });
 }
 }
 return [...skills.values()].map(normalizeSkillEntry);
}

// ============================================================
// 【v2.3.3-A1】类型识别词表与归一
// 三级链：shot.genre 结构化字段（上游LLM产出）→ 全片类型先验（蓝图）
//        → 叙事实体词扫描 → 元关键词扫描（旧行为）→ 'drama' 兜底
// ============================================================

// genre 字段归一表：接受中英文、主题类型码（CINE/DOC）等多种来料
const GENRE_TO_SKILL_TYPE = {
 'drama': 'drama', '剧情': 'drama', 'cine': 'drama',
 'sci-fi': 'sci-fi', 'scifi': 'sci-fi', 'sci_fi': 'sci-fi', '科幻': 'sci-fi',
 'war': 'war', '战争': 'war',
 'horror': 'horror', '恐怖': 'horror',
 'comedy': 'comedy', '喜剧': 'comedy',
 'suspense': 'suspense', '悬疑': 'suspense',
 'thriller': 'thriller', '惊悚': 'thriller',
 'action': 'action', '动作': 'action',
 'loneliness': 'loneliness', '孤独': 'loneliness',
 'documentary': 'documentary', '纪录': 'documentary', 'doc': 'documentary',
 'fantasy': 'fantasy', '奇幻': 'fantasy',
 'micro-expression': 'micro-expression', '微表情': 'micro-expression'
};

function toSkillType(g) {
 if (!g) return '';
 const s = String(g).trim();
 return GENRE_TO_SKILL_TYPE[s.toLowerCase()] || GENRE_TO_SKILL_TYPE[s] || '';
}

// 叙事实体词表：真实镜头描述里"故事世界"的词，而非"科幻"这种元类型词
// （火星尘暴里没有"科幻"二字，但有"火星/尘暴/避难舱"）
// 顺序即优先级，越具体越靠前
const TYPE_ENTITY_PATTERNS = [
 ['sci-fi', /火星|月球|太空|星舰|外星|异星|宇航|空间站|避难舱|虫洞|星际|机器人|末世|废土|赛博|异形|飞碟|卫星|深空|行星|银河系|极地科考|飞船|alien|space|planet|starship|robot|sci-?fi|mars|lunar|spaceship/i],
 ['war', /战场|战壕|士兵|军队|冲锋|阵地|战火|战役|前线|硝烟|军演|抗战|碉堡|装甲|行军|battle|army|soldier|war|battlefield/i],
 ['horror', /灵异|闹鬼|诡异|古宅|怨灵|咒怨|鬼影|凶宅| horror |monster|haunted/i],
 ['comedy', /爆笑|搞笑|整蛊|滑稽|乌龙|段子|抖包袱|comedy|funny|laugh/i],
 ['suspense', /悬疑|谜案|失踪|线索|真凶|suspense|mystery/i],
 ['thriller', /惊悚|追杀|绑架|密室|thriller/i],
 ['action', /动作片|动作戏|动作场面|追逐|追车|打斗|搏斗|爆炸|枪战|飞车|跑酷|功夫|武侠|action|chase|gunfight|explosion/i],
 ['documentary', /纪录|纪实|田野|牧民|部落|迁徙|转场|documentary/i],
 ['fantasy', /奇幻|神话|神兽|异兽|精灵|魔法|仙侠|fantasy/i],
 ['micro-expression', /微表情|面部特写|表情特写|大特写/],
 ['loneliness', /独处|独居|孤身|独自一人|solitude/i]
];

function detectTypeByNarrative(desc) {
  const text = affirmativeSkillText(String(desc || ''));
  for (const [type, re] of TYPE_ENTITY_PATTERNS) {
    // English tokens must be complete: "warm sunset" contains neither war nor E.T.
    const terms = re.source.split('|').map(t => t.trim());
    if (terms.some(term => /^[a-z]/.test(term) ? new RegExp('\\b(?:' + term + ')\\b', 'i').test(text) : text.includes(term))) return type;
  }
  return Object.entries(TAXONOMY.type_alias).find(([name]) => text.includes(name))?.[1] || '';
}

function detectSubject(shot) {
  return normalizeCinematicSkillShot(shot).subject;
}

// Replace only time ranges. The text between ranges may contain commas,
// parentheses, and internal duration constraints; keep it byte-for-byte.
function scaleSkillTimeline(text, duration) {
  if (!text || !Number.isFinite(duration) || duration <= 0) return text || '';
  const range = /(\d+(?:\.\d+)?)\s*[-–—~至]\s*(\d+(?:\.\d+)?)\s*秒/g;
  const max = Math.max(0, ...Array.from(text.matchAll(range), match => Number(match[2])));
  if (!max) {
    const markers = [...text.matchAll(/[前中后](\d+)%/g)];
    if (markers.reduce((sum, m) => sum + Number(m[1]), 0) !== 100) return text;
    let cursor = 0;
    const seconds = n => String(Number((n * duration / 100).toFixed(3)));
    return text.replace(/[前中后](\d+)%/g, (label, part) => {
      const start = cursor;
      cursor += Number(part);
      return label + '（' + seconds(start) + '-' + seconds(cursor) + '秒）';
    });
  }
  const seconds = n => String(Number((Number(n) * duration / max).toFixed(3)));
  return text.replace(range, (_, a, b) => seconds(a) + '-' + seconds(b) + '秒');
}

function normalizeShotMeta(source, opts = {}) {
 const normalized = normalizeCinematicSkillShot(source);
 const shot = normalized.shot;
 const desc = shot.description;
 const rawCam = shot.cameraMovement;
 const camera = cameraIntent(rawCam, shot.cinematicCues);
 const cameraMode = camera.direction || camera.support || camera.purpose || 'any';
 const rawMood = shot.mood.toLowerCase().trim();
 const emotions = emotionsOf(rawMood, desc);
 const emotion = emotions[0] || '';
 const type = toSkillType(shot.genre || shot.题材 || shot.fields?.genre) || toSkillType(opts.filmGenre) || detectTypeByNarrative(desc) || 'drama';


// 【v2.3.3-A2】导演三级链：镜头显式指定 → 全片蓝图选定（一部片一位导演）
 // → 描述检测（旧行为）；记录来源供遥测与一致性审计
 let director = '', directorSource = 'none';
 if (shot.director) {
 if (SKILL_DIRECTOR_MAP[shot.director]) {
 director = shot.director; directorSource = 'shot'; // 中文名直取
 } else {
 const zh = Object.keys(SKILL_DIRECTOR_MAP).find(k => SKILL_DIRECTOR_MAP[k] === String(shot.director).toLowerCase());
 if (zh) { director = zh; directorSource = 'shot'; } // 英文名转中文（技能索引统一中文口径）
 }
 }
 if (!director && opts.assignedDirector) {
 director = opts.assignedDirector;
 directorSource = 'assigned';
 }
 if (!director) {
 director = detectDirectorZh(desc);
 if (director) directorSource = 'detected';
 }
 return {
 shotId: shot.shotId || shot.shot_id,
 type,
 emotion,
 cameraMode,
 director,
 directorSource,
 subject: normalized.subject, camera, action: affirmativeSkillText(String(shot.fields?.action || shot.action || '')), rawCamera: rawCam, rawMood, emotions, cues: shot.cinematicCues, visible: shot.visibleCues, // 【v2.4.0-A4】主体/景别，供演技技能门控与剂量分级
 intensity: shot._creativeIntensity || null
 };
}

// ============================================================
// 【v2.3.3-A2】全片导演选定（一部片一位导演，蓝图阶段确定）
// 导演从"每镜头的随机标签"升级为"全片的风格宪法"：
// 一致性（电影不会每镜头换导演）、可复现（重跑风格稳定）、
// 产品化（用户可指定风格档位）。
// ============================================================

// 片种 → 默认导演（该导演须在技能库中有作品）
const FILM_DIRECTOR_TABLE = {
 'sci-fi': '维伦纽瓦',
 'war': '斯皮尔伯格',
 'horror': '大卫林奇',
 'suspense': '希区柯克',
 'thriller': '芬奇',
 'comedy': '韦斯安德森',
 'action': '卡梅隆',
 'loneliness': '卡萨维茨',
 'documentary': '卡萨维茨',
 'fantasy': '卢卡斯'
};

// 剧情片按情绪基调细分导演
const DRAMA_MOOD_DIRECTOR = [
 [/史诗|宏大|悲壮|庄严|epic/i, '诺兰'],
 [/温情|感人|暖|治愈|tender|warm/i, '斯皮尔伯格'],
 [/哀伤|悲|grief|sad/i, '卡梅隆'],
 [/孤独|寂寞|lonely/i, '黑泽明'],
 [/浪漫|romantic/i, '斯派克琼斯'],
 [/紧张|压迫|tense/i, '芬奇']
];

/**
 * 为全片选定一位导演
 * @param {object} blueprint 蓝图（可含 genre/type/mood/tone/description/title/director）
 * @returns {{director: string, source: string}} 导演中文名与选定来源
 */
function assignFilmDirector(blueprint = {}) {
 // 1. 显式指定优先（用户风格档位的未来入口）
 const explicit = blueprint.director || (blueprint.config && blueprint.config.director) || blueprint._metadata && blueprint._metadata.director || '';
 if (explicit) {
 if (SKILL_DIRECTOR_MAP[explicit]) return { director: explicit, source: 'explicit' };
 const zh = Object.keys(SKILL_DIRECTOR_MAP).find(k => SKILL_DIRECTOR_MAP[k] === String(explicit).toLowerCase());
 if (zh) return { director: zh, source: 'explicit' };
 }
 // 2. 非剧情片种 → 片种默认导演
 const genreText = String(blueprint.genre || blueprint.type || '');
 let g = toSkillType(genreText);
 // 蓝图类型缺失/为主题码时，扫描标题与描述里的叙事实体词
 if (!g) g = detectTypeByNarrative(`${blueprint.title || ''} ${blueprint.description || ''} ${blueprint.theme || ''}`);
 if (g && g !== 'drama' && g !== 'micro-expression' && FILM_DIRECTOR_TABLE[g]) {
 return { director: FILM_DIRECTOR_TABLE[g], source: 'genre:' + g };
 }
 // 3. 剧情片 → 按情绪基调细分
 const mood = affirmativeSkillText(String(blueprint.mood || blueprint.tone || ''));
 for (const [re, d] of DRAMA_MOOD_DIRECTOR) {
 if (re.test(mood)) return { director: d, source: 'mood' };
 }
 // 4. 兜底：斯皮尔伯格（剧情片最大公约数，技能覆盖最全）
 return { director: '斯皮尔伯格', source: 'default' };
}

function matchSkillsV2(meta, opts = {}) {
  const { limit = 2, minScore = 5, usedSkillRatio = {}, filtered = {} } = opts;
  const scored = [];
  const reject = reason => { filtered[reason] = (filtered[reason] || 0) + 1; };
  for (const skill of loadCompiledIndex()) {
    if (QUARANTINE.has(skill.file)) { reject('quarantine'); continue; }
    if (!skill.techniques?.length || !skill.beats?.length || !skill.blocks?.timeline) { reject('missing-source'); continue; }
    const acting = skill.domain === 'acting';
    if (acting && !meta.subject?.faceVisible) { reject('face-not-visible'); continue; }
    const emotional = skill.emotions.some(e => (meta.emotions || [meta.emotion]).includes(e));
    if (acting && !emotional) { reject('emotion'); continue; }
    const adaptation = adaptTechnique(skill, meta, opts.motionOnly === true);
    if (!adaptation) { reject('no-compatible-technique'); continue; }
    const exact = adaptation.exactMode;
    const transfer = !acting && adaptation.kind !== 'camera';
    const sameType = meta.type === skill.type;
    // Transfer discrete physical observations, not the original genre, cast,
    // emotional direction or camera. A camera-only match still needs context.
    if (!transfer && !emotional && !(sameType && exact && !meta.rawMood)) { reject('emotion'); continue; }
    if (adaptation.kind === 'camera' && !exact && !emotional) { reject('rig'); continue; }
    if (transfer && adaptation.kind !== 'geometry' && !sameType && !emotional && skill.type !== 'documentary' && adaptation.weight < 18) {
      reject('genre'); continue;
    }
    const reasons = ['technique:' + adaptation.kind];
    let score = adaptation.weight;
    if (emotional) {
      score += skill.emotions.includes(meta.emotion) ? 12 : 6;
      reasons.push('emotion');
    }
    if (exact || ['camera', 'geometry'].includes(adaptation.kind)) { score += 5; reasons.push('camera'); }
    if (sameType) { score += 7; reasons.push('type'); }
    if (transfer) reasons.push('transfer');
    if (acting) { score += 14; reasons.push('face-visible'); }
    if (meta.director && skill.director === meta.director) { score += 3; reasons.push('director'); }
    if (meta.intensity != null && skill.intensity_range) {
      const [lo, hi] = skill.intensity_range;
      const level = 'L' + Math.max(0, Math.min(5, Math.round(Number(meta.intensity) * 5)));
      if (level >= lo && level <= hi) { score += 2; reasons.push('intensity'); }
    }
    if ((usedSkillRatio[skill.file] || 0) > 0.34) score -= 5;
    if (score < minScore) { reject('threshold'); continue; }
    scored.push({ skill, score, reasons, adaptation });
  }
  const unique = new Set();
  return scored.sort((a, b) => b.score - a.score).filter(candidate => {
    if (opts.includeAlternatives) return true;
    const key = candidate.adaptation.kind === 'geometry' ? 'camera' : candidate.adaptation.kind;
    if (unique.has(key)) { reject('duplicate-action'); return false; }
    unique.add(key);
    return true;
  }).slice(0, limit);
}

function beatBoundaries(beats, duration) {
  const numeric = Number.isFinite(duration) && duration > 0;
  const at = ratio => Number((ratio * (numeric ? duration : 100)).toFixed(3)) + (numeric ? '秒' : '%');
  return beats.map(({ start, end }) => at(start) + '至' + at(end)).join(' → ');
}

function buildSkillContextText(matches, opts = {}) {
  const segments = [];
  const budget = Math.min(1800, opts.budget ?? 1800);
  const perCard = Math.floor((budget - 2 * Math.max(matches.length - 1, 0)) / Math.max(matches.length, 1));
  for (const [index, match] of matches.entries()) {
    // Unadapted invocations are used for library inspection. Production
    // receives only the adapted action and proportional rhythm; no role-play,
    // foreign subjects, examples or card-specific props leak through.
    const skill = match.skill;
    const card = skill.blocks ? skill : loadCompiledIndex().find(row => row.file === skill.file);
    if (!card?.blocks?.shot?.length || !card.blocks.timeline || !card.beats?.length) return '';
    const role = (opts.roleIndex ?? 0) + index === 0 ? '主' : '辅';
    const lines = match.adaptation ? ['◆ 摄影动作（' + role + '）'] : ['◆ 技能「' + skill.file + '」（' + role + '，匹配分 ' + match.score + '）'];
    if (match.adaptation) {
      const rhythm = role === '主' ? match.adaptation.rhythm || '' : '';
      lines.push('镜头手法:', match.adaptation.instruction + rhythm,
        '时间轴: ' + beatBoundaries(card.beats, opts.duration) + '。仅借用各段节奏，已定时间点和动作优先。');
    } else {
      const timeline = scaleSkillTimeline(card.blocks.timeline, opts.duration);
      const prefix = '镜头手法:\n';
      const tail = '时间轴: ' + timeline;
      const first = card.blocks.shot[0];
      const required = [lines[0], prefix + first, tail];
      const terms = [];
      for (const term of card.blocks.forbidden) {
        const row = '禁止词:\n' + [...terms, term].join('、');
        if ([...required, row].join('\n').length > perCard) break;
        terms.push(term);
      }
      if (!terms.length || !first) return '';
      lines.push(prefix + first, tail, '禁止词:\n' + terms.join('、'));
      for (const technique of card.blocks.shot.slice(1)) {
        if ([...lines, technique].join('\n').length > perCard) break;
        lines.splice(lines.length - 2, 0, technique);
      }
    }
    if (lines.join('\n').length > perCard) return '';
    segments.push(lines.join('\n'));
  }
  return segments.join('\n\n');
}

/**
 * 批量预匹配（供 Phase 3 主通道调用）
 * @returns {Map} shotId → { matched, contextText }
 */
// 【v2.4.0-A4】双通道选编：演技技能与摄影技能分轨，互不挤占。
// 修复旧制"两个演技技能占满 Top2、摄影技能零注入"的编制事故。
function pickDualTrack(ranked, maxSkillsPerShot) {
 if (ranked.length === 0) return [];
 const picked = [ranked[0]];
 const wantDomain = ranked[0].skill.domain === 'acting' ? 'cinematography' : 'acting';
 const partner = ranked.find(s => (s.skill.domain || 'cinematography') === wantDomain);
 if (partner && picked.length < maxSkillsPerShot) picked.push(partner);
 for (const s of ranked) {
 if (picked.length >= maxSkillsPerShot) break;
 if (!picked.includes(s)) picked.push(s);
 }
 return picked.slice(0, maxSkillsPerShot);
}

function routeAndEnhanceV2(shots, opts = {}) {
 const { minScore = 5, maxSkillsPerShot = 2, assignedDirector = '', filmGenre = '' } = opts;
 const plan = new Map();
 const useCount = {};
 for (const shot of shots) {
 // 【v2.3.3】导演/类型三级链接入：assignedDirector 来自蓝图选定，filmGenre 为全片类型先验
 if (shot._workloomSkillPlan) {
   plan.set(shot.shotId ?? shot.shot_id, shot._workloomSkillPlan);
   continue;
 }
 const meta = normalizeShotMeta(shot, { assignedDirector, filmGenre });
 const ratio = {};
 const total = Math.max(shots.length, 1);
 for (const [f, c] of Object.entries(useCount)) ratio[f] = c / total;
 const ranked = matchSkillsV2(meta, { limit: maxSkillsPerShot + 4, minScore, usedSkillRatio: ratio });
 const matched = pickDualTrack(ranked, maxSkillsPerShot);
 matched.forEach(m => { useCount[m.skill.file] = (useCount[m.skill.file] || 0) + 1; });
 plan.set(meta.shotId, {
 // 【v2.3.3-A7】遥测元数据透传：类型/导演/来源随 plan 落盘
 type: meta.type,
 director: meta.director,
 directorSource: meta.directorSource,
 subject: meta.subject,
 matched: matched.map(m => ({ file: m.skill.file, skill_id: m.skill.skill_id, score: m.score, fallback: !!m.fallback, reasons: m.reasons || [], domain: m.skill.domain || 'cinematography' })),
 contextText: buildSkillContextText(matched, { shotScale: meta.subject.shotScale, duration: shot.duration || 0 })
 });
 }
 return plan;
}

// ============================================================
// 【v2.4.0-B2】LLM 语义路由 V3：结构化触发器粗筛 Top8 →
// LLM 读"镜头卡 + 候选技能一句话清单"精选并给出理由。
// llmCaller 为注入式依赖（生产环境由 phase-3 提供），
// 无 caller 或 LLM 异常时自动降级 V2 打分——语义层永不阻断生产。
// ============================================================

function buildSkillSelectionPrompt(shot, meta, candidates) {
 const roster = candidates.map((c, i) =>
 `${i + 1}. ${c.skill.file}｜类型=${c.skill.type}｜导演=${c.skill.director || '通用'}｜情绪=${(c.skill.emotions || []).join('/')}\n 可用手法: ${c.adaptation?.instruction || c.skill.oneLiner || '（无）'}`
 ).join('\n');
 return `你是电影摄影指导。为下面这个镜头从候选技能中精选最多 2 个最合适的电影技能。

【镜头】类型=${meta.type} 情绪=${meta.emotion || '未明'} 运镜=${meta.cameraMode} 导演风格=${meta.director || '未定'}
【画面】${String(shot.description || shot.scene || '').slice(0, 200)}

【候选技能】
${roster}

要求：
1. 只选真正服务这个镜头的技能，宁缺毋滥（可以只选 1 个）
2. 演技类技能只在镜头有人物面部时选择
3. 输出 JSON：{"picks":[{"file":"技能文件名","reason":"一句话理由"}]}`;
}

function parseLLMPicks(llmResult, candidates) {
 const files = new Set(candidates.map(c => c.skill.file));
 let obj = llmResult;
 if (typeof llmResult === 'string') {
 const m = llmResult.match(/\{[\s\S]*\}/);
 try { obj = m ? JSON.parse(m[0]) : null; } catch (e) { obj = null; }
 }
 if (!obj || !Array.isArray(obj.picks)) throw new Error('技能精选缺 picks 数组');
 return obj.picks
 .filter(p => p && files.has(p.file))
 .map(p => ({ file: p.file, reason: String(p.reason || '').slice(0, 120) }));
}

async function routeAndEnhanceV3(shots, opts = {}) {
 const { minScore = 5, maxSkillsPerShot = 2, assignedDirector = '', filmGenre = '', llmCaller = null } = opts;
 const plan = new Map();
 const useCount = {};
 for (const shot of shots) {
 if (shot._workloomSkillPlan) {
   plan.set(shot.shotId ?? shot.shot_id, shot._workloomSkillPlan);
   continue;
 }
 const meta = normalizeShotMeta(shot, { assignedDirector, filmGenre });
 const ratio = {};
 const total = Math.max(shots.length, 1);
 for (const [f, c] of Object.entries(useCount)) ratio[f] = c / total;
 const ranked = matchSkillsV2(meta, { limit: 8, minScore, usedSkillRatio: ratio });

 let matched = null;
 let router = 'v2-score';
 // B2 语义精选：候选超过编制时交 LLM 裁决
 if (llmCaller && ranked.length > maxSkillsPerShot) {
 try {
 const llmResult = await llmCaller(buildSkillSelectionPrompt(shot, meta, ranked));
 const picks = parseLLMPicks(llmResult, ranked);
 if (Array.isArray(picks)) {
 matched = picks.slice(0, maxSkillsPerShot).map(p => {
 const src = ranked.find(r => r.skill.file === p.file);
 return { ...src, llmReason: p.reason };
 });
 router = 'v3-llm';
 }
 } catch (e) {
 console.warn(`[SkillRouter V3] LLM 精选异常，降级 V2: ${e.message}`);
 }
 }
 if (!matched) matched = pickDualTrack(ranked, maxSkillsPerShot);

 matched.forEach(m => { useCount[m.skill.file] = (useCount[m.skill.file] || 0) + 1; });
 plan.set(meta.shotId, {
 type: meta.type,
 director: meta.director,
 directorSource: meta.directorSource,
 subject: meta.subject,
 router,
 matched: matched.map(m => ({ file: m.skill.file, skill_id: m.skill.skill_id, score: m.score, fallback: !!m.fallback, reasons: m.reasons || [], domain: m.skill.domain || 'cinematography', llmReason: m.llmReason || null })),
 contextText: buildSkillContextText(matched, { shotScale: meta.subject.shotScale, duration: shot.duration || 0 })
 });
 }
 return plan;
}

// 【v2.4.0-B3】技能质检块读取：评审环节拉取命中技能的质检清单与禁止词
function getSkillQCBlocks(files) {
 const idx = loadCompiledIndex();
 return (files || [])
 .map(f => idx.find(s => s.file === f))
 .filter(Boolean)
 .map(s => ({
 file: s.file,
 qc: (s.blocks && s.blocks.qc) || [],
 forbidden: (s.blocks && s.blocks.forbidden) || []
 }));
}

// 机械合规检查：禁止词（冒号前短语）残留在最终提示词中即记违规
function checkSkillCompliance(text, qcEntry) {
 const violations = [];
 for (const f of (qcEntry.forbidden || [])) {
 const term = String(f).split(/[：:]/)[0].trim();
 if (term && term.length >= 2 && /[一-龥a-zA-Z]/.test(term) && affirmativeSkillText(text).includes(term)) violations.push(term);
 }
 return violations;
}

module.exports = {
  inspectSkillEvidence, recordSkillUsage,
  buildSkillIndex,
  extractShotMetadata,
  matchSkills,
  injectSkillEnhancement,
  routeAndEnhance,
  parseSkillFilename,
  SKILL_LIB_ROOT,
  matchSkillsV2,
  normalizeShotMeta,
  routeAndEnhanceV2,
  routeAndEnhanceV3,
  buildSkillContextText,
  assignFilmDirector,
  toSkillType,
  detectTypeByNarrative,
  detectSubject,
  scaleSkillTimeline,
  pickDualTrack,
  getSkillQCBlocks,
  checkSkillCompliance
};