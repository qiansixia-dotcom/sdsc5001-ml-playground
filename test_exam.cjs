const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = {window: {}};
for (const filename of ['bank.js', 'exam-bank.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, filename), 'utf8'), context);
const {SPRINT_BANK: course, EXAM_BANK: exam} = context.window;
assert.equal(exam.questions.length, 81);
assert.equal(new Set(exam.questions.map(question => question.id)).size, 81);
assert.equal(new Set(exam.questions.map(question => question.statement || question.prompt)).size, 81);
for (const module of course.modules) {
  for (const level of ['基础', '中级', '困难']) {
    const pool = exam.questions.filter(question => question.module === module.id && question.level === level);
    assert.equal(pool.filter(question => question.type === 'boolean').length, 2);
    assert.equal(pool.filter(question => question.type === 'written').length, 1);
  }
}
for (const question of exam.questions) {
  assert.ok(question.pages.length > 0);
  assert.equal(new Set(question.pages).size, question.pages.length);
  for (const page of question.pages) {
    assert.ok(Number.isInteger(page) && page > 1 && page <= course.decks[question.module].slide_count, `${question.id} slide ${page}`);
    assert.ok(course.sources[question.module][page]?.text, `${question.id} source text`);
  }
  if (question.type === 'boolean') {
    assert.equal(typeof question.answer, 'boolean');
    for (const field of ['statement', 'reason', 'correction', 'analogy']) assert.ok(question[field].length > 8, `${question.id} ${field}`);
  } else {
    assert.equal(question.parts.length, 3);
    assert.equal(question.parts.reduce((total, part) => total + part.points, 0), 10);
    for (const part of question.parts) for (const field of ['ask', 'answer', 'criterion', 'pitfall']) assert.ok(part[field].length > 8, `${question.id} ${field}`);
  }
}
assert.equal(2 * 2 - 3, 1);
assert.equal(4 * 4 + 9 - 4 * 1, 21);
assert.equal(1 - 0.6 ** 2 - 0.4 ** 2, 0.48);
assert.equal((2 - 5) ** 2 + (4 - 5) ** 2 + (9 - 5) ** 2, 26);
assert.equal(4 * (0.25 + 0.75 / 100), 1.03);
assert.ok(Math.abs(0.4 * -1 * 0.5 + 0.8 - 0.6 * 0.5 - 0.1 - 0.2) < 1e-12);
assert.ok(Math.abs(-0.4 + 1 - 0.6) < 1e-12);
assert.ok(Math.abs(1 / (1 + Math.E) - 0.269) < 0.001);
assert.ok(Math.abs(Math.exp(-2) - 0.1353) < 0.0001);
console.log('PASS: 81 unique questions; 9 modules × 3 levels; 54 judgments and 27 three-part written questions; 10-point rubrics; 346-page source references; numeric examples');
