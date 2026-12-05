const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || '/Users/xiaqiansi/.npm/_npx/9535b5cd746e9b1f/node_modules/playwright-core');

(async () => {
  const root = process.env.EXAM_SITE_ROOT || __dirname;
  const storageKey = fs.readFileSync(path.join(root, 'app.js'), 'utf8').match(/const storageKey = '([^']+)'/)[1];
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const url = pathToFileURL(path.join(root, 'index.html')).href;
    await page.goto(url + '#map-concepts');
    assert.equal(await page.locator('#map-concepts').count(), 1, '概念索引深链接可直接打开');
    await page.locator('[data-nav="practice"]').click();
    await page.locator('#module-filter').selectOption('7');
    await page.locator('#level-filter').selectOption('全部');
    await page.locator('#variant-filter').selectOption('all');
    await page.locator('#search-filter').fill('T7-N01');
    assert.equal(await page.locator('.question-row').count(), 1, '开启变式也只显示一道多项式代入');
    await page.locator('[data-action="start-filtered"]').click();
    const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
    const id = (await read()).session.ids[0];
    assert.equal((await read()).session.ids.length, 1);
    const answer = await page.evaluate(id => window.SPRINT_BANK.questions.find(question => question.id === id).answer, id);
    await page.locator('#numeric-input').fill(String(answer));
    await page.locator('[data-action="submit-answer"]').click();
    assert.equal((await read()).attempts[id].lastStatus, 'correct');
    await page.locator('[data-action="next-question"]').click();
    await page.locator('[data-nav="practice"]').click();
    await page.locator('#module-filter').selectOption('7');
    await page.locator('#level-filter').selectOption('基础');
    assert.equal(await page.locator('[data-question^="T7-N01-"]').count(), 0, '独立答对后不再默认推荐');
    await page.locator('#search-filter').fill(id);
    assert.equal(await page.locator(`[data-question="${id}"]`).count(), 1, '保留按旧题号回看');
    await page.locator('#search-filter').fill('');
    await page.locator('#status-filter').selectOption('done');
    assert.equal(await page.locator(`[data-question="${id}"]`).count(), 1, '已完成记录仍可查看');
    await page.locator('[data-nav="home"]').click();
    await page.locator('[data-level="全部"]').click();
    await page.locator('[data-action="sprint"]').click();
    if (await page.locator('#replace-session').count()) await page.locator('#replace-session').click();
    const session = (await read()).session;
    assert.ok(session.ids.every(questionId => !questionId.startsWith('T7-N01-')), '50题远征不再推荐已完成的代入题型');
    await page.reload();
    assert.equal((await read()).attempts[id].lastStatus, 'correct', '刷新保留旧记录');
    assert.deepEqual(errors, []);
    await context.close();
    console.log('PASS: 概念索引深链接、含变式去重、答对后停止推荐、旧题号回看、50题远征与刷新保留记录');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
