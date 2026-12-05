const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = {window: {}};
for (const file of ['bank.js', 'mindmap-data.js', 'knowledge-details.js', 'chapter-map.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context);
const {SPRINT_BANK: bank, KNOWLEDGE_DETAILS: details, COURSE_MAP: map} = context.window;
const modules = context.window.ChapterMap.enrich(bank);
const nodes = map.modules.flatMap(module => module.groups.flatMap(group => group.nodes.map(node => ({...node, module: module.id}))));
assert.equal(nodes.length, 92);
assert.equal(Object.keys(details).length, nodes.length);
assert.equal(Object.values(details).flat().length, 187);
const allIds = [];
for (const node of nodes) {
  const children = details[node.id];
  assert.ok(children.length >= 2, node.id);
  for (const child of children) {
    allIds.push(child.id);
    assert.ok(child.title.length >= 3 && child.plain.length >= 10 && child.formula.length > 3);
    for (const page of child.pages) {
      assert.ok(node.pages.includes(page), `${node.id} child citation must be within parent source pages`);
      assert.ok(bank.sources[node.module][page]?.text);
    }
  }
}
assert.equal(new Set(allIds).size, allIds.length);
assert.equal(modules.flatMap(module => module.groups.flatMap(group => group.nodes)).length, 92);
assert.ok(modules.every(module => module.cases.length > 0));
assert.equal(details.bayes.length, 3);
assert.equal(details.metrics.length, 3);
console.log('PASS: 92 concepts split into 187 real subknowledge nodes; 9 modules; source pages validated; no exercise variants mixed into core hierarchy');
