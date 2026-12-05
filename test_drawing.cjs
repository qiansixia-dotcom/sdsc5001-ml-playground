const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const context = {window: {}};
for (const file of ['bank.js', 'exam-bank.js', 'drawing-bank.js', 'drawing-practice.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context);
const questions = context.window.EXAM_BANK.questions;
assert.equal(questions.length, 90);
assert.equal(new Set(questions.map(question => question.id)).size, 90);
const drawings = questions.filter(question => question.type === 'drawing');
assert.equal(drawings.length, 9);
assert.equal(new Set(drawings.map(question => question.module)).size, 9);
assert.equal(new Set(drawings.map(question => question.level)).size, 3);
for (const question of drawings) {
  assert.equal(question.parts.reduce((sum, part) => sum + part.points, 0), 10);
  assert.ok(question.diagram.path && question.diagram.caption);
  for (const page of question.pages) assert.ok(context.window.SPRINT_BANK.sources[question.module][page].text);
}
assert.equal(context.window.DrawingPractice.clean([[[-1, 2]], [[0.2, 0.4]], 'bad']).length, 1);
assert.equal(context.window.DrawingPractice.clean(null).length, 0);
console.log('PASS: 9 drawing questions, nine modules, three difficulty levels, valid source pages, 10-point rubrics and bounded sketch import');
