const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = process.env.EXAM_SITE_ROOT || __dirname;
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'bank.js'), 'utf8'), {window});
const questions = window.SPRINT_BANK.questions;
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const state = {attempts: {}};
const context = {questions, state, needsReview: id => {
  const attempt = state.attempts[id];
  return Boolean(attempt && (['wrong', 'revealed'].includes(attempt.lastStatus) || attempt.lastAssisted));
}};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('  const warmupFamilies'), source.indexOf('  function distinctFamilies')) + '\nthis.select = conciseWarmups;', context);
const polynomial = questions.filter(question => question.family === 'T7-N01');
assert.equal(polynomial.length, 7, '旧题号保留，兼容备份和错题记录');
assert.equal(context.select(polynomial).length, 1, '含变式练习也不重复简单多项式代入');
for (const family of ['T7-N02', 'T7-N03', 'T7-N05', 'T7-N06', 'T7-N07']) {
  assert.equal(context.select(questions.filter(question => question.family === family)).length, 1, family);
}
const spline = questions.filter(question => question.family === 'T7-N04');
assert.equal(context.select(spline).length, spline.length, '保留样条连续性与自由度推导变式');
state.attempts[polynomial[3].id] = {graded: 1, lastStatus: 'correct', lastAssisted: false};
assert.equal(context.select(polynomial, true).length, 0, '独立答对后不再自动推荐同型代入');
assert.equal(context.select([polynomial[3]]).length, 1, '按题号主动回看仍可访问');
state.attempts[polynomial[1].id] = {graded: 1, lastStatus: 'wrong', lastAssisted: false};
assert.equal(context.select(polynomial, true)[0].id, polynomial[1].id, '不同变式答错仍可巩固');
delete state.attempts[polynomial[3].id];
state.attempts[polynomial[1].id] = {graded: 1, lastStatus: 'correct', lastAssisted: true};
assert.equal(context.select(polynomial, true).length, 1, '辅助答对不视为已能独立完成');
assert.match(source, /if \(!deduplicate \|\| view !== 'practice'\) return pool/, '错题及收藏不隐藏历史题');
console.log('PASS: 简单代入去重、独立答对后退出推荐、原题记录兼容、难题与错题保留');
