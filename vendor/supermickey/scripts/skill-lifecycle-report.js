#!/usr/bin/env node
// Report what survived in the reviewed text. Never change the skill library
// based on a genre-biased sample. Old logs cannot attest to prompt survival.
const fs = require('node:fs');
const path = require('node:path');
const { inspectSkillEvidence } = require('../hyperreality-system/skills/hollywood-cinematography/cinematography-skill-router');
const lib = path.join(__dirname, '../hyperreality-system/skills/好莱坞工业电影技能工厂/技能系列/镜头级专项');
const labels = new Set(fs.readdirSync(lib).filter(f => f.endsWith('.md')));
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

function auditDirection(stages) {
  const prompts = stages?.productionEngine?.prompts;
  const recorded = stages?.directorSkills?.details;
  const rows = Array.isArray(prompts) ? prompts.map(p => inspectSkillEvidence(p || {})) : [];
  const issues = [];
  if (!rows.length || !Array.isArray(recorded) || recorded.length !== rows.length) issues.push('缺少逐镜送审记录');
  if (stages?.directorSkills?.status === 'failed') issues.push('导演阶段未通过');
  const seen = new Set();
  for (const row of rows) {
    if (!row.shotId || seen.has(row.shotId)) issues.push('镜号缺失或重复');
    seen.add(row.shotId);
    const saved = Array.isArray(recorded) && recorded.find(r => r?.shotId === row.shotId);
    if (!saved || !row.promptHash || saved.promptHash !== row.promptHash
        || saved.directiveHash !== row.directiveHash || saved.status !== row.status
        || !Array.isArray(saved.skills) || saved.skills.length !== row.skills.length
        || row.skills.some((s, i) => !labels.has(s.file) || !s.retained || saved.skills[i]?.file !== s.file
          || saved.skills[i].retained !== true || saved.skills[i].instructionHash !== s.instructionHash
          || saved.skills[i].techniqueHash !== s.techniqueHash)
        || !['not_applicable', 'passed'].includes(row.status)) {
      issues.push(row.shotId + ' 的正文、导演动作或记录无法互证');
    }
  }
  return { valid: issues.length === 0, issues, rows,
    applied: rows.filter(row => row.status === 'passed').length, visualReview: 'unverified' };
}

function summarize(log) {
  const result = { runs: 0, legacy: 0, malformed: 0, unapproved: 0, repeated: 0, shots: 0,
    retained: 0, noMatch: 0, declined: 0, unverified: 0, counts: {}, visualReview: 'unverified' };
  const unique = new Set();
  for (const line of log.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let run;
    try { run = JSON.parse(line); } catch { result.malformed++; continue; }
    if (run?.schema !== 'camera-usage/v2') { result.legacy++; continue; }
    if (run.promptApproved !== true) { result.unapproved++; continue; }
    if (!run.run_id || !Array.isArray(run.shots) || !run.shots.length
        || new Set(run.shots.map(s => s?.shotId)).size !== run.shots.length) { result.malformed++; continue; }
    const key = JSON.stringify([run.run_id, run.shots.map(s => [s?.shotId, s?.promptHash])]);
    if (unique.has(key)) { result.repeated++; continue; }
    unique.add(key);
    result.runs++;
    for (const shot of run.shots) {
      result.shots++;
      if (!shot?.shotId || !digest(shot.promptHash) || !digest(shot.directiveHash)
          || !Array.isArray(shot.skills)) { result.unverified++; continue; }
      if (shot.status === 'not_applicable' && !shot.skills.length) {
        if (shot.selectorCalled) result.declined++;
        else result.noMatch++;
      } else if (shot.status === 'passed' && shot.skills.length > 0 && shot.skills.length <= 2
          && new Set(shot.skills.map(s => s?.file)).size === shot.skills.length
          && shot.skills.every(s => s?.retained === true && labels.has(s.file)
              && digest(s.instructionHash) && digest(s.techniqueHash))) {
        result.retained++;
        for (const s of shot.skills) result.counts[s.file] = (result.counts[s.file] || 0) + 1;
      } else result.unverified++;
    }
  }
  return { ...result, unused: [...labels].filter(f => !result.counts[f]) };
}
module.exports = { auditDirection, summarize };
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length === 2 && args[0] === '--result') {
    const result = JSON.parse(fs.readFileSync(args[1], 'utf8'));
    console.log(JSON.stringify(auditDirection(result.stages || result.preproduction?.stages)));
  } else {
    if (args.length && (args.length !== 2 || args[0] !== '--work-dir')) throw Error('usage: --work-dir DIR | --result FILE');
    const file = path.resolve(args[1] || path.join(__dirname, '..'), 'logs/skill-usage/skill-usage.jsonl');
    const log = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    console.log(JSON.stringify({ present: fs.existsSync(file), ...summarize(log) }, null, 2));
  }
}
