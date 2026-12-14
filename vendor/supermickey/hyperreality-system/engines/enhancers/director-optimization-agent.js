'use strict';

const { deepClone } = require('../../utils/safe-clone');
const { inspectSkillEvidence } = require('../../skills/hollywood-cinematography/cinematography-skill-router');

// Draft coverage is measurable before rendering. Whether a shot is beautiful,
// physically correct or faithful to the direction requires separate inspection.
const required = ['director_instruction', 'scene', 'action', 'timeline', 'camera_movement', 'lighting', 'composition', 'audio'];
function body(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\[CINEMATIC_SKILL\][^\n]*/gi, '').replace(/【[^】]+】/g, '').replace(/\s+/g, '')
    .replace(/^(?:none|无|不适用|\[objectObject\])$/iu, '');
}

function assess(shot, index) {
  const fields = shot.fields && typeof shot.fields === 'object' ? shot.fields : shot;
  const prompt = body(shot.prompt);
  const evidence = inspectSkillEvidence(shot);
  const handoff = evidence.status === 'passed' || evidence.status === 'not_applicable';
  const present = required.filter(key => body(fields[key]).length >= 4);
  const transmitted = present.filter(key => prompt.includes(body(fields[key])));
  const camera = body(fields.camera_movement);
  const visual = [
    /机位|推|拉|横移|跟拍|固定|静止|环绕|航拍|手持|static|dolly|track|push|pull/i.test(camera),
    /焦|景深|清晰|focus/i.test(body(fields.depth_of_field) + camera),
    /光|阴影|明暗|亮部|暗部|light|shadow/i.test(body(fields.lighting)),
    /边缘|中心|居中|三分|景别|远景|近景|特写|中景|位置|前景|构图|frame|close.up/i.test(body(fields.composition)),
  ];
  const timing = /(?:\d+\s*[:：]\s*\d+|\d+(?:\.\d+)?\s*(?:秒|s\b|%))/i.test(body(fields.timeline));
  const continuity = body(fields.consistency).length >= 4 && (index === 0 || body(fields.transition).length >= 4);
  const gaps = [];
  if (!prompt) gaps.push('empty-prompt');
  if (present.length !== required.length) gaps.push('missing-fields');
  if (transmitted.length !== present.length) gaps.push('field-prompt-mismatch');
  if (!handoff) gaps.push('unverified-direction');
  if (!timing) gaps.push('missing-timing');
  if (!continuity) gaps.push('missing-continuity');
  // No prompt means nothing can be delivered, regardless of stale fields,
  // sceneType labels, different cameras or the number of skills selected.
  const score = !prompt ? 0 : (
    1.5 * transmitted.length / required.length + 1.0 * present.length / required.length
    + visual.filter(Boolean).length / visual.length + (timing ? 0.35 : 0)
    + (continuity ? 0.35 : 0) + (handoff ? 0.8 : 0)
  );
  return { shotId: evidence.shotId, score: Number(score.toFixed(3)), gaps,
    present, transmitted, direction: evidence.status, visualReview: 'unverified' };
}

class DirectorOptimizationAgent {
  constructor(options = {}) {
    this.enabled = options.enabled !== false;
    this.threshold = options.threshold ?? 4;
    this.maxIterations = options.maxIterations ?? 3;
    this.revise = typeof options.revise === 'function' ? options.revise : null;
  }

  _score(shots) {
    if (!Array.isArray(shots) || shots.length === 0) return 0;
    return Number((shots.map(assess).reduce((sum, row) => sum + row.score, 0) / shots.length).toFixed(3));
  }

  async optimize(shots, metadata = {}) {
    const scope = 'draft-text-only';
    if (!this.enabled || !Array.isArray(shots) || !shots.length) {
      return { shots, score: 0, iterations: 0, improved: false, scope, details: [],
        status: this.enabled ? 'no-input' : 'disabled', visualReview: 'unverified' };
    }
    let current = shots;
    let score = this._score(current);
    let iterations = 0;
    let attempts = 0;
    let status = 'review-required';
    const acceptable = () => score >= this.threshold && current.map(assess).every(row =>
      row.score >= this.threshold && !row.gaps.includes('unverified-direction'));
    // Only a supplied revision capability may propose a new draft. No hidden
    // model calls, changing scene labels for points, or counting empty loops.
    while (!acceptable() && this.revise && attempts < this.maxIterations) {
      attempts++;
      const proposal = await this.revise(deepClone(current), deepClone(metadata), current.map(assess));
      if (!Array.isArray(proposal) || proposal.length !== current.length
          || proposal.some((shot, i) => shot?.shotId !== current[i].shotId
            || shot.duration !== current[i].duration
            || shot._workloomSkillPlan?.directiveHash !== current[i]._workloomSkillPlan?.directiveHash)) {
        throw new Error('DIRECTOR_REVISION_INVALID: 镜号、时长或摄影计划变更');
      }
      const next = this._score(proposal);
      if (next <= score || proposal.every((shot, i) => shot.prompt === current[i].prompt)) {
        status = 'unchanged';
        break;
      }
      current = proposal;
      score = next;
      iterations++;
    }
    if (acceptable()) status = 'text-checked';
    else if (!this.revise) status = 'no-optimizer';
    return { shots: current, score, iterations, attempts, improved: iterations > 0,
      status, scope, details: current.map(assess), visualReview: 'unverified' };
  }
}

module.exports = { DirectorOptimizationAgent };
