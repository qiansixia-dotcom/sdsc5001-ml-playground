const assert = require('node:assert/strict');
global.window = {};
require('./exploration-map.js');
const progress = window.ExplorationMap.progress;
const pool = [
  {id:'old',family:'family',review_key:'objective'},
  {id:'variant',family:'family',review_key:'objective'},
  {id:'new',family:'new',review_key:'new'}
];
const original = JSON.stringify(pool);
const attempt = (lastStatus, extra = {}) => ({graded:1,lastStatus,lastAssisted:false,updated:'2026-12-05T12:00:00Z',...extra});
assert.equal(progress(pool,pool,{}).status,'empty');
assert.equal(progress(pool,[],{}).status,'empty');
assert.equal(progress(pool,pool,{old:attempt('skipped',{graded:0})}).practiced,0);
const revealed = progress(pool,[pool[0]],{old:attempt('revealed',{graded:0})});
assert.equal(revealed.status,'started');
assert.equal(revealed.practiced,0);
assert.equal(revealed.pending,1);
const legacy = {variant:attempt('correct')};
const saved = JSON.stringify(legacy);
assert.equal(progress(pool,[pool[0]],legacy).status,'complete');
assert.equal(progress(pool,pool,legacy).status,'started');
assert.equal(progress(pool,pool,legacy).practiced,1);
assert.equal(progress(pool,pool,legacy).total,2);
const assisted = progress(pool,[pool[0]],{old:attempt('correct',{lastAssisted:true})});
assert.equal(assisted.status,'complete');
assert.equal(assisted.independent,0);
assert.equal(assisted.pending,1);
const wrong = progress(pool,pool,{old:attempt('correct'),new:attempt('wrong')});
assert.equal(wrong.status,'complete');
assert.equal(wrong.practiced,2);
assert.equal(wrong.pending,1);
const later = progress(pool,[pool[0]],{old:attempt('wrong'),variant:attempt('correct',{updated:'2026-12-05T13:00:00Z'})});
assert.equal(later.pending,0);
assert.equal(later.independent,1);
assert.equal(JSON.stringify(pool),original);
assert.equal(JSON.stringify(legacy),saved);
console.log('PASS: untouched, partial, complete, revealed, assisted, wrong, old variants, new objectives, latest outcome; no state mutation');
