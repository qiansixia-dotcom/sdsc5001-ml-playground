const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const context = {window: {}};
for (const file of ['assignment-bank.js', 'assignment-sources.js', 'assignment-practice.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context);
const bank = context.window.ASSIGNMENT_BANK;
assert.equal(bank.questions.length, 21);
assert.equal(new Set(bank.questions.map(question => question.id)).size, 21);
for (const [assignment, count] of [[1, 6], [2, 10], [3, 5]]) {
  const questions = bank.questions.filter(question => question.assignment === assignment);
  assert.equal(questions.length, count);
  const source = context.window.ASSIGNMENT_SOURCES.assignments[assignment];
  assert.equal(Object.keys(source.questions).length, count);
  assert.equal(source.requestedSolutionsPresent, false);
  for (const type of ['original', 'solution']) {
    const bytes = fs.readFileSync(path.join(__dirname, source[`${type}Url`]));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), source[`${type}Sha256`]);
  }
  for (const question of questions) {
    assert.ok(source.questions[question.number]);
    assert.ok(question.parts.length);
    assert.ok(question.parts.every(part => part.prompt && part.reference));
  }
}
const api = context.window.AssignmentPractice;
const tiny = bank.questions.find(question => question.id === 'A2-Q1').parts[2];
assert.equal(api.numericMatches('1e-100', tiny), true);
assert.equal(api.numericMatches('0', tiny), false);
assert.equal(api.numericMatches('', tiny), false);
assert.equal(api.numericMatches('Infinity', tiny), false);
const clean = api.cleanState({version: 1, records: {'unknown': {}, 'A1-Q1': {drafts: ['yes'], submitted: true, reviewed: [true], strokes: [[[2, -1], [0.2, 0.4]]]}, 'A1-Q5': {drafts: ['a', '137.1', 'c'], submitted: true}}});
assert.equal(clean.records['A1-Q1'].submitted, false);
assert.equal(clean.records['A1-Q5'].submitted, true);
assert.equal(clean.records.unknown, undefined);
assert.deepEqual(Array.from(clean.records['A1-Q1'].strokes[0][0]), [1, 0]);
assert.throws(() => api.cleanState({version: 2, records: {}}));
console.log('PASS: 21 questions, 3 originals/3 historical references SHA256, source numbering, honest missing-file metadata, strict numeric checking and bounded import');
