#!/usr/bin/env node
/**
 * compile-skills.js — 技能结构化编译器（B1 地基）
 *
 * 从同一批原文生成正文和兼容索引；索引不依赖文件写入顺序：
 *   triggers（类型/情绪/主体/运镜/导演/强度 五轴触发器）
 *   blocks（镜头手法/情绪设计/禁止词/时间轴/哲学/质检清单 结构化块）
 *   techniques 和 beats（可定位的原文与归一化节拍）
 *   oneLiner（供 LLM 语义路由的候选清单）
 *
 * 此后路由器不再在热路径解析文本，MD 仅保留为人类可读源稿。
 *
 * 运行：node scripts/compile-skills.js
 */
const fs = require('fs');
const { createHash } = require('node:crypto');
const path = require('path');

const ROUTER = require('../hyperreality-system/skills/hollywood-cinematography/cinematography-skill-router.js');
const TAXONOMY = require('../hyperreality-system/skills/hollywood-cinematography/taxonomy.json');
const LIB = ROUTER.SKILL_LIB_ROOT;

const CAMERA_MODE_NORM = { '定场': 'establishing', '航拍': 'aerial', '手持': 'handheld', '斯坦尼康': 'steadicam' };
const INTENSITY_BY_TYPE = {
  war: ['L3', 'L5'], action: ['L3', 'L5'], horror: ['L3', 'L5'], thriller: ['L3', 'L5'],
  'sci-fi': ['L2', 'L5'], suspense: ['L2', 'L4'], drama: ['L1', 'L4'], comedy: ['L1', 'L4'],
  'micro-expression': ['L1', 'L4'], loneliness: ['L1', 'L3'], documentary: ['L1', 'L3'], fantasy: ['L2', 'L5']
};
function parseFrontmatter(content) {
  const m = content.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return {};
  const fm = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w[\w-]*):\s*(.+)$/);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  return fm;
}

function extractSection(content, headingRe) {
  const lines = content.split('\n');
  let capture = false;
  const out = [];
  for (const line of lines) {
    if (/^## /.test(line)) {
      if (capture) break;
      if (headingRe.test(line)) { capture = true; continue; }
    }
    if (capture) out.push(line);
  }
  return out.join('\n').replace(/^---$/gm, '').trim();
}

// A bold heading and its paragraph form one atomic instruction, even across
// blank lines. Retain the exact section text and the original 1-based line.
function paragraphs(content, section, file) {
  const start = content.indexOf(section);
  if (!section || start < 0) throw new Error('SKILL_SECTION_MISSING: ' + file);
  const first = content.slice(0, start).split('\n').length;
  const items = [];
  for (const [i, line] of section.split('\n').entries()) {
    const heading = /^\*\*(.+?)\*\*\s*[:：]?\s*(.*)$/u.exec(line.trim());
    if (heading) items.push({ title: heading[1], action: heading[2], line: first + i });
    else if (line.trim()) {
      const previous = items.at(-1);
      if (!previous) throw new Error('SKILL_ORPHAN_BODY: ' + file + ':' + (first + i));
      previous.action += (previous.action ? '\n' : '') + line.trim();
    }
  }
  if (!items.length || items.some(item => !item.action.trim())) throw new Error('SKILL_EMPTY_BODY: ' + file);
  return items;
}

// Delimit by the next clock, never by punctuation inside a beat.
function parseBeats(timeline, file) {
  const percent = timeline.startsWith('前');
  const clock = percent ? /[前中后](\d+)%/gu : /(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)秒/gu;
  const parts = [...timeline.matchAll(clock)];
  let cursor = 0;
  const duration = percent ? 100 : Number(parts.at(-1)?.[2]);
  const beats = parts.map((match, i) => {
    const start = percent ? cursor : Number(match[1]);
    const end = percent ? cursor + Number(match[1]) : Number(match[2]);
    const text = timeline.slice(match.index + match[0].length, parts[i + 1]?.index).replace(/[\s，,→]+$/u, '').trim();
    if (!text || start !== cursor || end <= start) throw new Error('SKILL_INVALID_BEAT: ' + file);
    cursor = end;
    return { start: start / duration, end: end / duration, text };
  });
  if (!beats.length || cursor !== duration) throw new Error('SKILL_INVALID_TIMELINE: ' + file);
  return beats;
}

function firstSentence(text, maxLen = 80) {
  const s = (text || '').replace(/\*\*/g, '').split(/[。！？\n]/).map(x => x.trim()).filter(Boolean)[0] || '';
  return s.length > maxLen ? s.slice(0, maxLen) + '…' : s;
}

function compileOne(file, raw = fs.readFileSync(path.join(LIB, file), 'utf-8')) {
  const content = raw.replace(/\r\n/g, '\n');
  const fm = parseFrontmatter(content);
  const meta = ROUTER.parseSkillFilename(file);
  const isActing = meta.type_zh === '微表情';

  const overview = extractSection(content, /^## 技能概述/);
  const positioning = (overview.match(/\*\*定位\*\*[:：]\s*(.+)/) || [])[1] || '';
  const philosophy = extractSection(content, /^## 第一部分/);
  const shotBlock = extractSection(content, /^## 第二部分/);
  const emotionBlock = extractSection(content, /^## 第三部分/);
  const promptBlock = extractSection(content, /^## 第四部分/);
  const forbiddenBlock = extractSection(content, /^## 第五部分/);
  const qcBlock = extractSection(content, /^## 第六部分/);

  const prompt = paragraphs(content, promptBlock, file).map(({ title, action }) => ({ label: title, text: action }));
  const time = prompt.filter(item => item.label === '时间轴分配');
  if (time.length !== 1) throw new Error('SKILL_TIMELINE_LABEL: ' + file);
  const timeline = time[0].text;
  const techniques = paragraphs(content, shotBlock, file).map(item => ({
    ...item,
    requiresPerson: isActing || /人物|农人|演员|人脸|主角|眼神|面部|双手|眼泪|表情|身体|行人|人群|士兵|劳动者/u.test(item.title + item.action)
  }));
  const emotions = paragraphs(content, emotionBlock, file);
  const lists = section => section.split('\n').filter(l => /^\s*-\s+/.test(l)).map(l => l.replace(/^\s*-\s+/, ''));
  const render = item => '**' + item.title + '**：' + item.action;
  const summary = firstSentence(philosophy.replace(/^#+.*$/gm, '').trim(), 160);
  if (!fm.skill_id || !summary || !lists(forbiddenBlock).length || !lists(qcBlock).length)
    throw new Error('SKILL_INCOMPLETE: ' + file);
  const emotionCanon = TAXONOMY.emotion_alias[meta.emotion_zh] || meta.emotion || '';
  const cameraMode = meta.shotType ? (CAMERA_MODE_NORM[meta.shotType] || meta.shotType) : null;

  return {
    file,
    skill_id: fm.skill_id || meta.skill_id || file.replace('.md', ''),
    domain: isActing ? 'acting' : 'cinematography',
    type: meta.type,
    director: meta.director_zh || '',
    emotions: [emotionCanon].filter(Boolean),
    camera_modes: cameraMode ? [cameraMode] : [],
    intensity_range: INTENSITY_BY_TYPE[meta.type] || ['L1', 'L4'],
    // A director's name is not a quality measurement.
    tier: 'B',
    techniques,
    beats: parseBeats(timeline, file),
    triggers: {
      types: [meta.type],
      emotions: [emotionCanon].filter(Boolean),
      subjects: isActing ? ['person'] : ['any'],
      camera_modes: cameraMode ? [cameraMode] : [],
      directors: meta.director_zh ? [meta.director_zh] : []
    },
    oneLiner: firstSentence(positioning || overview),
    blocks: {
      shot: techniques.map(render),
      emotion: emotions.map(render),
      forbidden: lists(forbiddenBlock),
      timeline,
      prompt,
      philosophy: summary,
      qc: lists(qcBlock)
    },
    source: { frontmatter_ok: true, minimum_granularity: fm.minimum_granularity || '',
      sha256: createHash('sha256').update(raw).digest('hex') }
  };
}

function build(lib = LIB) {
  const skills = fs.readdirSync(lib).filter(f => f.endsWith('.md')).sort()
    .map(file => compileOne(file, fs.readFileSync(path.join(lib, file), 'utf8')));
  if (!skills.length || new Set(skills.map(s => s.skill_id)).size !== skills.length)
    throw new Error('SKILL_EMPTY_OR_DUPLICATE');
  for (const s of skills) {
    if (!TAXONOMY.types.includes(s.type) || s.emotions.some(e => !TAXONOMY.emotions.includes(e))
      || s.camera_modes.some(m => !TAXONOMY.camera_modes.includes(m))) throw new Error('SKILL_TAXONOMY: ' + s.file);
  }
  const digest = createHash('sha256').update(JSON.stringify(skills)).digest('hex');
  const common = { schema: '1.1', digest, count: skills.length };
  const index = skills.map(({file, skill_id, domain, type, director, emotions, camera_modes, intensity_range}) =>
    ({file, skill_id, domain, type, director, emotions, camera_modes, intensity_range, hasManifest: true}));
  return { 'skills-compiled.json': { ...common, skills }, 'skills-index.json': { ...common, skills: index } };
}

function main(check = false, root = path.join(__dirname, '..')) {
  const dir = path.join(root, 'hyperreality-system', 'skills');
  const data = build(path.join(dir, '好莱坞工业电影技能工厂', '技能系列', '镜头级专项'));
  for (const [name, body] of Object.entries(data)) {
    const target = path.join(dir, 'hollywood-cinematography', name);
    const bytes = JSON.stringify(body, null, 2) + '\n';
    if (check) {
      if (fs.readFileSync(target, 'utf8') !== bytes) throw new Error('SKILL_INDEX_STALE: ' + name);
    } else {
      const temp = target + '.' + process.pid + '.tmp';
      fs.writeFileSync(temp, bytes, { flag: 'wx' });
      fs.renameSync(temp, target);
    }
    console.log(name + ' ' + body.count + ' ' + body.digest);
  }
}
module.exports = { build, compileOne, main, parseBeats };
if (require.main === module) main(process.argv.includes('--check'));
