const test = require('node:test');
const assert = require('node:assert/strict');
const { auditDirection, summarize } = require('./skill-lifecycle-report.js');
test('labels and a high rating alone cannot pass the audit', () => {
  assert.equal(auditDirection({ directorSkills: { status: 'passed' }, directorOptimization: { score: 5 } }).valid, false);
});
test('usage requires approved, distinct records and differentiates opt-outs, missing records and no candidates', () => {
  const file = '纪录_黑泽明_诗意_定场.md', hash = 'a'.repeat(64);
  const shot = { promptHash: hash, directiveHash: hash, status: 'passed', shotId: 'S1',
    skills: [{ retained: true, file, instructionHash: hash, techniqueHash: hash }] };
  const blank = { ...shot, skills: [], status: 'not_applicable' };
  const run = { schema: 'camera-usage/v2', promptApproved: true, run_id: 'run-1', shots: [
    shot, { ...blank, shotId: 'S2' }, { ...blank, shotId: 'S3', selectorCalled: true },
    { ...shot, shotId: 'S4', skills: [{ ...shot.skills[0], retained: false }] },
  ] };
  const report = summarize([run, run, { ...run, promptApproved: false }, { perShot: [] }].map(v => JSON.stringify(v)).join('\n') + '\n{');
  assert.deepEqual([report.runs, report.shots, report.counts[file], report.retained, report.declined, report.noMatch,
    report.repeated, report.legacy, report.unapproved, report.malformed, report.unverified], [1, 4, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
});
