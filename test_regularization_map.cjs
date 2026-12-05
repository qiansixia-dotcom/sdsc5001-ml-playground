const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('/Users/xiaqiansi/.npm/_npx/9535b5cd746e9b1f/node_modules/playwright-core');

async function main() {
  const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  const context = await browser.newContext({viewport:{width:1440,height:1060},reducedMotion:'reduce'});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    const url = pathToFileURL(path.join(__dirname,'index.html')).href;
    await page.goto(url);
    assert.equal(await page.locator('.map-progress-flag').count(),0);
    const before = await page.evaluate(() => {
      const questions = window.SPRINT_BANK.questions.filter(question => question.module === 5 && !question.regularization_round);
      const byKey = new Map(questions.map(question => [question.review_key,question]));
      const attempts = Object.fromEntries([...byKey.values()].map(question => [question.id,{graded:1,firstCorrect:true,lastStatus:'correct',lastAssisted:false,updated:'2026-12-05T12:00:00Z'}]));
      const state = {version:1,attempts,bookmarks:['T5-C06'],history:[],level:'全部',xp:123,session:{ids:['T5-C06'],label:'旧版暂停轮次',cursor:0,results:{},started:Date.now(),draft:'旧输入',selected:null,scratch:'旧草稿'}};
      localStorage.setItem('sdsc5001-playground-friend-20261205-v1',JSON.stringify(state));
      localStorage.setItem('dsc6013-review-playground-v1','KEEP-6013');
      return state;
    });
    await page.reload();
    const flag = page.locator('[data-module="5"] .map-progress-flag');
    assert.match(await flag.innerText(),/已探索 28\/36/);
    assert.equal(await flag.getAttribute('data-map-progress'),'started');
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')));
    assert.deepEqual(after.attempts,before.attempts);
    assert.deepEqual(after.session,before.session);
    assert.deepEqual(after.bookmarks,before.bookmarks);
    assert.equal(after.xp,123);
    await page.locator('[data-module="5"]').click();
    assert.match(await page.locator('.pagination').innerText(),/共 36 题/);
    await page.locator('#variant-filter').selectOption('all');
    assert.match(await page.locator('.pagination').innerText(),/共 80 题/);
    await page.goto(url+'#chapter-map');
    await page.locator('[data-chapter-module="5"]').click();
    assert.equal(await page.locator('.regularization-update [data-question]').count(),8);
    await page.locator('.regularization-update [data-question="T5-E17"]').click();
    if (await page.locator('#replace-session').count()) await page.locator('#replace-session').click();
    assert.match(await page.locator('#question-title').innerText(),/最佳子集/);
    await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1'));
      window.SPRINT_BANK.questions.filter(question => question.regularization_round).forEach((question,index) => {
        state.attempts[question.id] = {graded:1,firstCorrect:index!==0,lastStatus:index===0?'wrong':'correct',lastAssisted:false,updated:'2026-12-05T13:00:00Z'};
      });
      localStorage.setItem('sdsc5001-playground-friend-20261205-v1',JSON.stringify(state));
    });
    await page.goto(url);
    assert.equal(await flag.getAttribute('data-map-progress'),'complete');
    assert.match(await flag.innerText(),/本轮已练完 36\/36/);
    assert.match(await page.locator('[data-module="5"] .map-node-progress').innerText(),/待巩固 1/);
    await page.screenshot({path:path.join(__dirname,'artifacts/regularization-flags-desktop.png'),fullPage:true});
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
    await flag.scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(__dirname,'artifacts/regularization-flags-mobile.png')});
    await page.reload();
    assert.equal(await flag.getAttribute('data-map-progress'),'complete');
    assert.equal(await page.evaluate(() => localStorage.getItem('dsc6013-review-playground-v1')),'KEEP-6013');
    assert.deepEqual(errors,[]);
    console.log('PASS: 36 deduplicated goals / 80 archived questions / 8 new source-linked entries, legacy state, automatic partial/complete flags, pending review, reload and mobile; isolated context only');
  } finally { await context.close(); await browser.close(); }
}
main().catch(error => {console.error(error);process.exitCode=1;});
