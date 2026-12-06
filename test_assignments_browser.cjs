const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href + '#assignments');
    await page.waitForSelector('.assignment-question');
    const baseKey = await page.evaluate(() => Object.keys(localStorage).find(key => key.startsWith('sdsc5001-playground') && !key.endsWith('assignments-v1')));
    const original = await page.evaluate(key => localStorage.getItem(key), baseKey);
    for (const assignment of [1, 2, 3]) {
      await page.locator(`[data-assignment-select="${assignment}"]`).click();
      const ids = await page.locator('[data-assignment-question]').evaluateAll(buttons => buttons.map(button => button.dataset.assignmentQuestion));
      for (const id of ids) {
        await page.locator(`[data-assignment-question="${id}"]`).click();
        assert.equal(await page.locator('.assignment-reference').count(), 0);
        assert.ok(await page.locator('[data-assignment-draft]').count());
      }
    }
    await page.locator('[data-assignment-select="1"]').click();
    assert.equal(await page.locator('[data-assignment-question]').count(), 6);
    assert.equal(await page.locator('.assignment-reference').count(), 0);
    await page.locator('[data-assignment-reveal]').click();
    assert.match(await page.locator('[data-assignment-status]').innerText(), /未提交/);
    assert.match(await page.locator('.assignment-counter').innerText(), /0\/21/);
    await page.locator('[data-assignment-select="2"]').click();
    assert.equal(await page.locator('[data-assignment-question]').count(), 10);
    await page.locator('[data-assignment-question="A2-Q3"]').click();
    await page.locator('[data-assignment-draft="0"]').fill('0.37754');
    await page.locator('[data-assignment-draft="1"]').fill('50');
    await page.locator('[data-assignment-submit]').click();
    assert.equal(await page.locator('.assignment-feedback.correct').count(), 2);
    await page.locator('[data-assignment-reviewed="0"]').check();
    await page.locator('[data-assignment-draft="0"]').fill('0.2');
    assert.match(await page.locator('[data-assignment-status]').innerText(), /尚未提交/);
    await page.locator('[data-assignment-submit]').click();
    assert.equal(await page.locator('.assignment-feedback.incorrect').count(), 1);
    assert.match(await page.locator('[data-assignment-status]').innerText(), /辅助/);
    await page.locator('[data-assignment-select="3"]').click();
    assert.equal(await page.locator('[data-assignment-question]').count(), 5);
    await page.locator('[data-assignment-question="A3-Q4"]').click();
    await page.locator('canvas').scrollIntoViewIfNeeded();
    const box = await page.locator('canvas').boundingBox();
    await page.mouse.move(box.x + 30, box.y + 30);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 90, {steps: 5});
    await page.mouse.up();
    await page.locator('[data-nav="home"]').click();
    await page.locator('[data-nav="assignments"]').click();
    await page.locator('[data-assignment-select="3"]').click();
    await page.locator('[data-assignment-question="A3-Q4"]').click();
    const state = await page.evaluate(key => JSON.parse(localStorage.getItem(`${key}-assignments-v1`)), baseKey);
    assert.equal(state.records['A3-Q4'].strokes.length, 1);
    assert.equal(state.records['A2-Q3'].submitted, true);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({width, height: 1000});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `overflow at ${width}`);
    }
    await page.locator('[data-assignment-search]').fill('不存在的关键词');
    assert.equal(await page.locator('[data-assignment-question]').count(), 0);
    await page.locator('[data-assignment-search]').fill('');
    const downloading = page.waitForEvent('download');
    await page.locator('[data-assignment-export]').click();
    const download = await downloading;
    const exported = JSON.parse(require('node:fs').readFileSync(await download.path(), 'utf8'));
    assert.equal(exported.format, 'sdsc5001-assignments');
    assert.equal(exported.state.records['A2-Q3'].submitted, true);
    exported.state.records['A3-Q2'] = {drafts: ['6', '0.45'], submitted: true};
    await page.locator('[data-assignment-import]').setInputFiles({name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported))});
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(`${key}-assignments-v1`)).records['A3-Q2']?.submitted, baseKey);
    await page.reload();
    await page.waitForSelector('.assignment-question');
    assert.equal(await page.evaluate(key => localStorage.getItem(key), baseKey), original);
    assert.deepEqual(errors, []);
    await page.screenshot({path: '/private/tmp/sdsc5001-assignments.png', fullPage: true});
    await page.evaluate(key => localStorage.setItem(`${key}-assignments-v1`, '{bad json'), baseKey);
    await page.reload();
    await page.waitForSelector('.assignment-storage-warning');
    await page.locator('[data-assignment-draft="0"]').fill('临时草稿，不覆盖坏记录');
    assert.equal(await page.evaluate(key => localStorage.getItem(`${key}-assignments-v1`), baseKey), '{bad json');
    console.log('PASS: Assignment navigation, 6/10/5 questions, no pre-answer leak, draft/submit/edit/assisted flow, numeric checks, sketch persistence, route/reload, original records unchanged and mobile layout');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
