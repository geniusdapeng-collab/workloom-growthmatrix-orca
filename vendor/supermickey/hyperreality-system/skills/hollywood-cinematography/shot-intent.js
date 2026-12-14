'use strict';

// Two consumers (the WorkLoom bridge and the native router) share the same
// interpretation. Never derive cast or camera permission from negative prompts.
function textOf(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join('；');
  if (value && typeof value === 'object') {
    if (typeof value.string === 'string') return value.string;
    return Object.entries(value).filter(([key]) => !key.startsWith('_') && !/^(negative|forbidden|exclusions)$/i.test(key))
      .map(([, child]) => textOf(child)).filter(Boolean).join('；');
  }
  return '';
}

function affirmativeSkillText(raw) {
  const positive = raw.replace(
    /(?:\d{1,2}\.\s*)?【(?:负面(?:约束)?|禁止(?:项|词)?|negative(?: prompt)?)】[^【]*(?=【|$)/gi,
    '\n'
  );
  // A no-cast clause ends at the comma. A subsequent subject or camera
  // description remains actionable even without an explicit "but".
  const visible = positive.replace(/(?:无|不见|没有|未见|禁止(?:出现)?|不出现|不含)(?:任何)?(?:人物|演员|角色|真人|行人|人(?!机|回应|理会))(?:出场|出镜|入画|出现)?(?=[，,。；;\s]|湖面|街道|山谷|房间|空镜|公路|山路|道路|车站|城市|建筑|原野|校园|树林|$)[，,]?/gu, '；');
  return visible.split(/[。；;\n]+/).flatMap(sentence => {
    const clauses = sentence.split(/但是|然而|不过|而是|但|\bbut\b|\binstead\b|[，,]\s*(?=只|保持|改为|采用|使用|改用|换成|固定机位|固定镜头|镜头|机位|主体|焦点|选择|需要|要|让|以|用|保留|\buse\b|\bkeep\b)/gi);
    return clauses.map(clause => {
      // “无人机/无声/不舍/不安” are lexical units, not negation operators.
      const negative = /禁止|严禁|避免|杜绝|拒绝|不得|不能|不许|无需|没有|未见|无(?!人机|人回应|声|尽|限|垠|边|缝|穷|比|畏|奈)|不(?!安|舍|动|变|断|约而同|可思议)(?:要|再)?(?=[\u4e00-\u9fff])|\b(?:no|not|never|without|avoid|exclude)\b/i.exec(clause);
      return (negative ? clause.slice(0, negative.index) : clause).trim();
    });
  }).filter(Boolean).join('；');
}

const TAXONOMY = require('./taxonomy.json');
function word(text, key) {
  if (/[^\x00-\x7F]/.test(key)) return text.indexOf(key);
  return text.search(new RegExp('\\b' + key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/[_ ]/g, '[ _-]') + '\\b', 'i'));
}

function matchesInOrder(text, aliases) {
  const result = [];
  for (const [key, value] of Object.entries(aliases)) {
    const index = word(text, key);
    if (index >= 0) result.push({ index, end: index + key.length, value, key });
  }
  result.sort((a, b) => a.index - b.index || b.end - a.end);
  const selected = [];
  let cursor = -1;
  for (const item of result) {
    if (item.index < cursor) continue;
    selected.push(item.value);
    cursor = item.end;
  }
  return [...new Set(selected)];
}

function cameraIntent(raw, desc) {
  const aliases = { ...Object.fromEntries(TAXONOMY.camera_modes.map(c => [c, c])), ...TAXONOMY.camera_alias };
  const axisText = raw.replace(/(?:固定(?:焦点|焦距|焦段|景深|曝光|色温)|(?:焦点|景深|焦距|焦段|曝光|色温)固定)/gu, '');
  const modes = matchesInOrder(axisText, aliases);
  const support = modes.find(m => ['aerial', 'handheld', 'steadicam'].includes(m))
    || (/无人机|航拍|\bdrone\b|\baerial\b/i.test(desc) ? 'aerial' : '');
  const purpose = modes.includes('establishing') || /定场|\bestablishing\b/i.test(desc) ? 'establishing' : '';
  const movingAxes = modes.filter(m => ['push', 'pull', 'tracking', 'lateral', 'orbit', 'pan', 'tilt'].includes(m));
  const fixed = /全程(?:镜头|机位)?(?:保持)?(?:不动|固定|静止)|(?:镜头|机位)(?:始终|保持)不动|锁定机位/.test(axisText);
  const direction = movingAxes[0] || (modes.includes('static') || /(?:机位|镜头)(?:保持)?不动|静止不动/.test(axisText) ? 'static' : '');
  const conflicting = movingAxes.length > 1 || (fixed && movingAxes.length > 0)
    || (direction === 'static' && ['steadicam', 'handheld'].includes(support));
  const speed = /极缓|缓慢|缓推|慢拉|缓拉|慢移|微移|慢速|极慢|\bslow(?:ly)?\b/i.test(raw) ? 'slow'
    : /快速|急速|高速|\bfast\b/i.test(raw) ? 'fast' : '';
  const focus = /移焦|转焦|拉焦|焦点.{0,12}(?:移至|转移|转向|从|由)|\brack focus\b/i.test(raw + ' ' + desc) ? 'transfer'
    : /焦点|对焦|锁焦|\bfocus\b/i.test(raw + ' ' + desc) ? 'hold' : '';
  return { direction, support, purpose, speed, focus, conflicting };
}

// Run on the actual transferred sentence, after contextualization. The same
// predicate filters the initial choices and checks the later rewritten shot.
// A note on dramatic rhythm ("落幅多停一拍") is not a change in dolly speed.
function cameraOperationConflict(axis, camera, movement, instruction) {
  const rig = ['handheld', 'steadicam', 'aerial'].includes(axis);
  if (camera.conflicting || (axis !== 'establishing' && (rig
      ? (camera.support && camera.support !== axis) || (axis !== 'aerial' && camera.direction === 'static')
      : camera.direction && camera.direction !== axis))) return 'axis';
  const constant = /匀速|恒速|速度(?:保持)?(?:不变|恒定)|每秒|\d+\s*m\/s|\bconstant\b/iu.test(movement);
  const changesPace = /提速|加速|缓入|缓出|减速|放慢|放缓|收缓|收放速度|转为缓慢|转成连贯移动|逐渐落后|收住机位|机位停住|近乎静止|位移压至|再沿原路线极轻|随后跟上原有步调|随后把连续的位移放开|随后稳住这处位置|动作稍缓就收小位移/.test(instruction);
  const slow = /缓慢|缓缓|缓入|极慢|压到一眼|几乎察觉不到|极小|极轻|压到刚好能看出/.test(instruction);
  const fast = /提速|加速|快速|高速|轻快的移动/.test(instruction);
  if ((constant && changesPace) || (camera.speed === 'fast' && slow) || (camera.speed === 'slow' && fast)) return 'speed';
  return '';
}

// A lighting bounce or a reference to another cut is not a second object
// visible in this frame. Exclude the director field itself from this proof.
function visibleReflection(text) {
  return /倒影|映像|镜中(?:的|映出)|镜面(?:上|中)?(?:的影|映出|映着)|(?:水面|玻璃|镜子)(?:上)?(?:倒映|映出|映着)|\b(?:mirrored image|reflection of|reflected image)\b/i.test(text);
}

function normalizeCinematicSkillShot(shot) {
  const fields = shot.fields && typeof shot.fields === 'object' && !Array.isArray(shot.fields) ? shot.fields : {};
  const get = (...names) => {
    for (const source of [fields, shot]) {
      for (const key of names) if (source[key] != null) return source[key];
    }
    return undefined;
  };
  const subjectValue = get('subject');
  const explicit = (subjectValue && typeof subjectValue === 'object' && !Array.isArray(subjectValue)) ? subjectValue : {};
  const description = [get('description'), get('scene'), get('sceneDescription', 'sceneDesc'), get('action'), get('composition'), subjectValue]
    .map(textOf).filter(Boolean).join('；');
  const subjectFields = [get('scene'), get('action'), get('composition'), subjectValue, get('props'), get('character')]
    .map(textOf).filter(Boolean).join('；');
  const visibleCues = affirmativeSkillText((subjectFields || description)
    .replace(/(?:上[一个]?镜|前[一个]?镜|下[一个]?镜|由上个镜头)[^，。；;]*/g, ''));
  const character = textOf(get('character', 'characters', '角色')).trim();
  const evidence = [description, character, textOf(get('character_constraint'))].join('；');
  const absence = /无人(?!机|回[应答]|理[睬会])|(?:没有|未见|不出现|不拍摄|无(?!人机|人回应)|不含|禁止|不见|不允许|不涉及|不需要)(?:出现|拍摄|展示|任何|其他以外的|一名|一位|真人出镜的)*(?:人(?:物|像|类|影)?|演员|角色|行人|路人|模特)|空镜|\b(?:no|without)\s+(?:visible\s+|any\s+)?(?:people|person|human|character|actor|cast)s?\b|\bempty (?:room|office|scene)\b/i;
  const noPerson = explicit.hasPerson === false || explicit.count === 0
    || /^(?:none|object|product|environment|landscape|animal|plant|prop)$/i.test(String(explicit.kind ?? ''))
    || /^(?:none|无|n\/?a|不适用|空|未设定|暂无|无角色)(?=$|[，。；、,;\s])/i.test(character)
    || absence.test(evidence);
  const positive = affirmativeSkillText([description, character].join('；'));
  const faceEvidence = /面部|人脸|脸部|脸庞|正脸|侧脸|五官|眉眼|眼神|微表情|表情特写|眼眶|眼角|\b(?:face|facial|portrait)\b/i.test(positive);
  const personEvidence = /人物|主角|女主|男主|女人|男人|女性|男性|女孩|男孩|老人|老[人者]|儿童|孩子|演员|游客|工人|医生|护士|士兵|父亲|母亲|爸爸|妈妈|学生|老师|顾客|行人|司机|少女|少年|婴儿|男[子士孩生]|女[子士孩生]|双手|手部|手指|背影|半身像|她|(?<!其)他(?!人)|\b(?:person|woman|man|girl|boy|actor|actress|people|hands?|child|driver|worker)\b/i;
  const cast = get('characters', 'cast');
  const namedCast = Array.isArray(cast) && cast.some(c => c && typeof c === 'object' && (c.characterId || c.roleId || c.id));
  const hasPerson = !noPerson && (explicit.hasPerson === true || explicit.count > 0 || /^(?:person|human)$/i.test(explicit.kind)
    || namedCast || personEvidence.test(positive) || faceEvidence);
  const scale = affirmativeSkillText([get('shotScale', 'shotSize'), get('composition')].map(textOf).filter(Boolean).join('；') || description);
  const shotScale = /大特写|特写|近景|\bclose(?:[ -]?up)?\b/i.test(scale) ? 'close'
    : /远景|大全景|全景|航拍|空镜|\bwide\b|\baerial\b/i.test(scale) ? 'wide'
      : /中景|\bmedium\b/i.test(scale) || hasPerson ? 'medium' : 'unknown';
  const hiddenFace = explicit.faceVisible === false
    || /(?:不(?:露|显示|见|拍|含|可见)|遮住|看不(?:到|见|清)|无)(?:人|正|完整的)?(?:脸|面部|五官)|(?:脸|面部|五官)(?:被|完全|均|始终|由.{1,8})?(?:遮挡|遮住|不可见|不入[画镜]|模糊|看不清)|背影|背对|背向镜头|仅(?:拍|见|有|出现)?(?:手|双手|背部)|只有(?:双手|手部)|(?:手部|手指|双手|鞋|脚部|背部|背面|手腕)(?:的)?(?:近景|特写|入画)|\b(?:back view|face hidden|face obscured|hands? only|no face|from behind)\b/i.test(evidence);
  const faceVisible = hasPerson && !hiddenFace && (explicit.faceVisible === true || (faceEvidence && shotScale !== 'wide'));
  const camera = get('camera');
  const cameraRecord = camera && typeof camera === 'object' && !Array.isArray(camera) ? camera : {};
  const movement = affirmativeSkillText(textOf(get('camera_movement', 'cameraMovement', 'cameraString') ?? cameraRecord.movement ?? camera));
  const mood = affirmativeSkillText(textOf(get('mood', 'emotion') ?? get('emotional_target')?.emotion));
  return {
    subject: { hasPerson, faceVisible, shotScale },
    shot: {
      ...shot,
      description: affirmativeSkillText(description), scene: affirmativeSkillText(textOf(get('scene'))),
      sceneDesc: affirmativeSkillText(textOf(get('sceneDesc'))),
      mood, emotion: mood, emotional_target: { emotion: mood }, prompt: '',
      camera: { ...cameraRecord, movement }, cameraString: movement, cameraMovement: movement,
      visibleCues, cinematicCues: affirmativeSkillText([description, get('lighting'), get('depth_of_field'), get('props')].map(textOf).join('；')),
    },
  };
}

module.exports = { cameraOperationConflict, affirmativeSkillText, normalizeCinematicSkillShot, textOf, visibleReflection, matchesInOrder, cameraIntent };
