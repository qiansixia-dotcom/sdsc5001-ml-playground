const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || '/Users/xiaqiansi/.npm/_npx/9535b5cd746e9b1f/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
  try {
    const context = await browser.newContext({acceptDownloads: true});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto(pathToFileURL(path.join(process.env.EXAM_SITE_ROOT || __dirname, 'index.html')).href);
    const originalKey = await page.evaluate(() => Object.keys(localStorage).find(key => key.startsWith('sdsc5001-playground') && !key.endsWith('-exam-v1')));
    const original = await page.evaluate(key => localStorage.getItem(key), originalKey);
    const key = `${originalKey}-exam-v1`;
    const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
    await page.evaluate(key => localStorage.setItem(key, JSON.stringify({version: 1, records: {'T1-J1': {choice: false, submitted: true, revealed: true, assisted: false, drafts: [], marks: []}}, history: [{id: 'T1-J1', date: '2026-12-01T00:00:00.000Z'}]})), key);
    await page.locator('[data-nav="exam"]').click();
    assert.equal(await page.locator('[data-exam-select]').count(), 126);
    assert.equal((await read()).records['T1-J1'].submitted, true);
    await page.locator('[data-exam-filter="focus"]').selectOption('comparison');
    assert.equal(await page.locator('[data-exam-select]').count(), 36);
    assert.equal(await page.locator('.exam-comparison').count(), 0);
    for (const [type, total] of [['boolean', 18], ['written', 9], ['drawing', 9]]) {
      assert.equal(await page.locator(`[data-exam-category="${type}"] .exam-category-title b`).innerText(), `${total}题`);
      await page.locator('[data-exam-filter="type"]').selectOption(type);
      assert.equal(await page.locator('[data-exam-select]').count(), total);
      for (let module = 1; module <= 9; module++) {
        await page.locator('[data-exam-filter="module"]').selectOption(String(module));
        assert.equal(await page.locator('[data-exam-select]').count(), type === 'boolean' ? 2 : 1);
      }
      await page.locator('[data-exam-filter="module"]').selectOption('all');
    }
    await page.locator('[data-exam-filter="type"]').selectOption('all');
    await page.locator('[data-exam-select="T1-CJ1"]').click();
    assert.equal(await page.locator('.exam-comparison').count(), 0);
    await page.locator('[name="exam-choice"][value="true"]').check();
    await page.locator('[data-exam-submit]').click();
    assert.match(await page.locator('.exam-feedback h3').innerText(), /判断错误/);
    assert.match(await page.locator('.exam-comparison').innerText(), /样本矩|似然/);
    assert.equal((await read()).records['T1-CJ1'].correct, false);
    const ids = await page.locator('[data-exam-select]').evaluateAll(buttons => buttons.map(button => button.dataset.examSelect));
    for (const id of ids.filter(id => id !== 'T1-CJ1')) {
      await page.locator(`[data-exam-select="${id}"]`).click();
      assert.equal(await page.locator('.exam-comparison').count(), 0, `${id} answer leaked`);
      assert.equal(await page.locator('.drawing-reference').count(), 0);
      await page.locator('[data-exam-reveal]').click();
      assert.equal(await page.locator('.exam-comparison table').count(), 1, id);
      assert.ok(await page.locator('.exam-comparison tbody tr').count() >= 3);
      const record = (await read()).records[id];
      assert.equal(record.submitted, false);
      assert.equal(record.assisted, true);
      if (id.includes('-CD')) {
        assert.equal(await page.locator('.drawing-compare-panel svg').count(), 2);
        assert.ok(await page.locator('.drawing-compare-panel svg path').count() > 0);
      }
    }
    await page.locator('[data-exam-select="T5-CW1"]').click();
    for (let index = 0; index < 3; index++) await page.locator(`[data-exam-draft="${index}"]`).fill('对照题设尺度独立计算，保留实际思路。');
    await page.locator('[data-exam-submit]').click();
    for (const [index, mark] of [[0, 3], [1, 2], [2, 4]]) await page.locator(`[data-exam-mark="${index}"]`).selectOption(String(mark));
    assert.match(await page.locator('#exam-self-score').innerText(), /9\/10/);
    await page.locator('[data-exam-select="T9-CD1"]').click();
    await page.locator('.exam-sources>summary').click();
    assert.match(await page.locator('.exam-sources').innerText(), /第20|20/);
    await page.locator('#exam-search').fill('不存在的对比题XYZ');
    assert.equal(await page.locator('[data-exam-select]').count(), 0);
    await page.locator('#exam-search').fill('');
    await page.locator('[data-exam-select="T9-CD1"]').click();
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({width, height: 1000});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `page overflow ${width}`);
    }
    await page.locator('.drawing-reference').screenshot({path: '/private/tmp/sdsc5001-comparison-diagram.png'});
    await page.locator('.exam-comparison').screenshot({path: '/private/tmp/sdsc5001-comparison-table.png'});
    const downloaded = page.waitForEvent('download');
    await page.locator('[data-exam-export]').click();
    const download = await downloaded;
    const exported = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    assert.equal(exported.state.records['T5-CW1'].marks[1], 2);
    assert.equal(exported.state.records['T1-J1'].submitted, true);
    await page.reload();
    await page.locator('[data-nav="exam"]').click();
    assert.equal((await read()).records['T5-CW1'].marks[1], 2);
    assert.equal((await read()).records['T1-J1'].submitted, true);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), originalKey), original);
    await page.locator('[data-exam-filter="focus"]').selectOption('comparison');
    await page.locator('[data-exam-category="drawing"]').click();
    await page.locator('[data-exam-overview]').click();
    await page.locator('[data-exam-filter="focus"]').selectOption('comparison');
    assert.equal(await page.locator('[data-exam-select]').count(), 9);
    await page.locator('[data-exam-filter="focus"]').selectOption('all');
    assert.equal(await page.locator('[data-exam-select]').count(), 18);
    assert.deepEqual(errors, []);
    console.log('PASS: all36 comparison cases; 9×3 category filters; scoped counts; no answer leaks; two-panel references; wrong-answer explanation; old records preserved; self-score/reload/export; focus exit; 320–1440px no overflow; no real learning records modified');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
