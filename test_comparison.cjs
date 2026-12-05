const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = {window: {}};
for (const file of ['bank.js', 'exam-bank.js', 'drawing-bank.js', 'comparison-bank.js', 'drawing-practice.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context);
const {SPRINT_BANK: course, EXAM_BANK: exam, DrawingPractice: drawing} = context.window;
const comparisons = exam.questions.filter(question => question.comparison);
assert.equal(exam.questions.length, 126);
assert.equal(comparisons.length, 36);
assert.equal(new Set(exam.questions.map(question => question.id)).size, 126);
assert.equal(new Set(exam.questions.map(question => question.statement || question.prompt)).size, 126);
for (const [type, expected] of [['boolean', 72], ['written', 36], ['drawing', 18]]) assert.equal(exam.questions.filter(question => question.type === type).length, expected);
for (const module of course.modules) {
  const pool = comparisons.filter(question => question.module === module.id);
  assert.equal(pool.length, 4);
  assert.equal(pool.filter(question => question.type === 'boolean').length, 2);
  assert.equal(pool.filter(question => question.type === 'written').length, 1);
  assert.equal(pool.filter(question => question.type === 'drawing').length, 1);
}
const escapeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
for (const question of comparisons) {
  assert.ok(['基础', '中级', '困难'].includes(question.level));
  assert.ok(question.pages.length);
  for (const page of question.pages) {
    assert.ok(page > 1 && page <= course.decks[question.module].slide_count);
    assert.ok(course.sources[question.module][page]?.text, `${question.id} page ${page}`);
  }
  assert.ok(question.comparison.rows.length >= 3);
  assert.ok(question.comparison.rows.every(row => row.length === 3 && row.every(value => typeof value === 'string' && value.length)));
  for (const field of ['left', 'right', 'takeaway', 'analogy']) assert.ok(question.comparison[field]);
  if (question.type === 'boolean') {
    assert.equal(typeof question.answer, 'boolean');
    for (const field of ['reason', 'correction', 'analogy']) assert.ok(question[field].length > 15);
  } else {
    assert.equal(question.parts.length, 3);
    assert.equal(question.parts.reduce((sum, part) => sum + part.points, 0), 10);
    for (const part of question.parts) for (const field of ['ask', 'answer', 'criterion', 'pitfall']) assert.ok(part[field].length > 8, `${question.id}: ${field}`);
  }
  if (question.type === 'drawing') {
    assert.equal(question.diagram.panels.length, 2);
    for (const panel of question.diagram.panels) {
      assert.ok(panel.xLabel && panel.yLabel && panel.title);
      assert.ok(panel.series.length);
      assert.ok(panel.series.every(series => !/NaN|Infinity|undefined/.test(series.path)));
    }
    assert.ok(!drawing.markup({}, false, question.diagram, escapeHtml).includes('drawing-reference'));
    const reference = drawing.markup({}, true, question.diagram, escapeHtml);
    assert.equal((reference.match(/<svg /g) || []).length, 2);
    assert.ok(reference.includes('对比参考图'));
  }
}
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`);
close(2 * (1 + 2 + 3 + 8) / 4, 7);
close(5 * 8 / 4, 10);
close(1 / 18 + 1 / 9, 1 / 6);
close(1 - (36 / 8) / (90 / 9), 0.55);
close(1 - (34 / 7) / (90 / 9), 18 / 35);
close(-Math.log(2) + 3 * (Math.sqrt(8 * Math.log(2) / 3)) ** 2 / 8, 0);
close(0.2 + 0.3 - 1, -0.5);
const alpha = Math.log(3) / 2;
const normalizer = 3 * 0.25 * Math.exp(-alpha) + 0.25 * Math.exp(alpha);
close(0.25 * Math.exp(alpha) / normalizer, 0.5);
close(0.25 * Math.exp(-alpha) / normalizer, 1 / 6);
close(1 + 3 * 15 / 14, 4 + 0.2 * 15 / 14);
close(1 + 3 * 15 / 14, 59 / 14);
console.log('PASS: 36 new comparisons across 9 modules; 126 total questions; 72 judgment/36 written/18 drawing; unique IDs/prompts; source pages; hidden two-panel references; 10-point rubrics; independent numeric checks');
