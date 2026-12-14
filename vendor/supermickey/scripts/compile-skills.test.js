const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');
const { main, build, compileOne, parseBeats } = require('./compile-skills.js');
const { SKILL_LIB_ROOT } = require('../hyperreality-system/skills/hollywood-cinematography/cinematography-skill-router.js');
const normalize = value => value.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');
test('both views derive from the full card bodies, with clocks and line references', () => {
  main(true);
  const data = build(), source = data['skills-compiled.json'], fallback = data['skills-index.json'];
  assert.equal(source.digest, fallback.digest);
  assert.ok(source.count >= 203);
  for (const [i, skill] of source.skills.entries()) {
    const text = readFileSync(join(SKILL_LIB_ROOT, skill.file), 'utf8');
    assert.equal(skill.source.sha256, createHash('sha256').update(text).digest('hex'));
    const sections = text.split(/^## 第.部分.*$/gm);
    for (const [n, key] of [[2, 'shot'], [3, 'emotion'], [4, 'prompt']]) {
      const restored = key === 'prompt' ? skill.blocks.prompt.map(p => p.label + p.text) : skill.blocks[key];
      assert.equal(normalize(restored.join('')), normalize(sections[n]), skill.file);
    }
    for (const item of skill.techniques) {
      assert.ok(text.split('\n')[item.line - 1].includes(item.title));
      assert.ok(item.action.length > 1);
    }
    assert.equal(skill.blocks.timeline, /^\*\*时间轴分配\*\*[:：]\s*(.+)$/mu.exec(text)[1].trim());
    assert.equal(skill.beats[0].start, 0);
    assert.equal(skill.beats.at(-1).end, 1);
    assert.ok(!skill.blocks.philosophy.startsWith('#'));
    for (const key of ['file', 'skill_id', 'domain', 'emotions', 'type', 'director', 'camera_modes'])
      assert.deepEqual(skill[key], fallback.skills[i][key]);
  }
});
test('empty techniques, detached clocks or duplicate clock headings fail at build time', () => {
  const file = '纪录_黑泽明_诗意_定场.md';
  const text = readFileSync(join(SKILL_LIB_ROOT, file), 'utf8');
  assert.match(compileOne(file).techniques[1].action, /叶背的银光/);
  assert.throws(() => compileOne(file, text.replace(/稻浪、麦浪.+/, '')), /EMPTY_BODY/);
  assert.throws(() => compileOne(file, text.replace('**核心原则**', '**时间轴分配**')), /TIMELINE_LABEL/);
  assert.throws(() => parseBeats('0-2秒点亮，1-5秒渐暗', 'a'), /INVALID_BEAT/);
  assert.throws(() => parseBeats('前30%静候，中45%起风，后20%风止', 'b'), /INVALID_TIMELINE/);
  assert.equal(parseBeats('0-2秒水动（微风，细浪），2-3秒静止', 'c')[0].text, '水动（微风，细浪）');
});

test('an ordered camera speed change follows the sourced beats without copying the example scene', () => {
  const r = require('../hyperreality-system/skills/hollywood-cinematography/cinematography-skill-router.js');
  const { adaptTechnique } = require('../hyperreality-system/skills/hollywood-cinematography/cinematic-actions.js');
  const get = (file, movement) => {
    const c = compileOne(file);
    const m = r.normalizeShotMeta({ action: '男子奔跑向前，始终保持同样步伐', mood: c.emotions[0],
      camera_movement: movement ?? c.camera_modes[0], genre: c.type, director: c.director });
    return adaptTechnique(c, m, true)?.instruction;
  };
  const first = '剧情_卢卡斯_告别斯坦尼康.md', last = '剧情_卢卡斯_救赎斯坦尼康.md';
  assert.match(get(first), /稍慢.+跟上/u);
  assert.match(get(last), /顺着.+落后/u);
  assert.match(get('剧情_库布里克_孤独手持.md'), /跟住.+机位停住.+继续/u);
  assert.match(get('喜剧_诺兰_告别斯坦尼康.md'), /放缓.+再减速/u);
  for (const file of [first,last]) {
    assert.doesNotMatch(get(file), /每秒|公路|送行|卢卡斯|告别/u);
    assert.match(get(file,'斯坦尼康匀速'), /本镜规定的移动速度/u);
    assert.doesNotMatch(get(file,'斯坦尼康匀速'), /减速|加速|稍慢|落后/u);
  }
});
