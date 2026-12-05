const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || '/Users/xiaqiansi/.npm/_npx/9535b5cd746e9b1f/node_modules/playwright-core');
(async () => {
  const browser = await chromium.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
    assert.match(await page.locator('[data-nav="practice"]').innerText(), /选择题自由练习/);
    await page.locator('[data-nav="exam"]').click();
    assert.equal(await page.locator('[data-exam-select]').count(), 126);
    for (const [type, total] of [['boolean', 72], ['written', 36], ['drawing', 18], ['all', 126]]) {
      await page.locator(`[data-exam-category="${type}"]`).click();
      assert.equal(await page.locator('[data-exam-select]').count(), total);
      assert.equal(await page.locator('[data-exam-filter="type"]').inputValue(), type);
      assert.equal(await page.locator(`[data-exam-category="${type}"]`).getAttribute('aria-pressed'), 'true');
    }
    await page.locator('[data-exam-filter="type"]').selectOption('drawing');
    assert.equal(await page.locator('[data-exam-select]').count(), 18);
    assert.equal(await page.locator('.drawing-reference').count(), 0);
    const canvas = page.locator('#exam-canvas');
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + 30, box.y + 30);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 100, {steps: 6});
    await page.mouse.up();
    const key = await page.evaluate(() => Object.keys(localStorage).find(key => key.endsWith('-exam-v1')));
    const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
    assert.equal((await read()).records['T1-D1'].sketch.length, 1);
    await page.reload();
    await page.locator('[data-nav="exam"]').click();
    await page.locator('[data-exam-filter="type"]').selectOption('drawing');
    assert.equal((await read()).records['T1-D1'].sketch.length, 1);
    await page.locator('[data-drawing-undo]').click();
    assert.equal((await read()).records['T1-D1'].sketch.length, 0);
    for (const index of [0, 1, 2]) await page.locator(`[data-exam-draft="${index}"]`).fill(index === 0 ? '纸上作图，三个点已标清坐标。' : '已写出计算与解释，待对照参考。');
    await page.locator('[data-exam-submit]').click();
    assert.equal((await read()).records['T1-D1'].submitted, true);
    assert.equal(await page.locator('.drawing-reference').count(), 1);
    assert.equal(await page.locator('[data-exam-mark]').count(), 3);
    await page.locator('[data-exam-select="T2-D1"]').click();
    assert.equal(await page.locator('.drawing-reference').count(), 0);
    await page.locator('[data-exam-reveal]').click();
    assert.equal((await read()).records['T2-D1'].submitted, false);
    assert.equal((await read()).records['T2-D1'].assisted, true);
    for (let module = 3; module <= 9; module++) {
      await page.locator(`[data-exam-select="T${module}-D1"]`).click();
      assert.equal(await page.locator('.drawing-reference').count(), 0);
      await page.locator('[data-exam-reveal]').click();
      assert.equal(await page.locator('.drawing-reference svg').count(), 1);
      assert.equal(await page.locator('.exam-model').count(), 3);
    }
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({width, height: 900});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `overflow at ${width}`);
    }
    assert.deepEqual(errors, []);
    console.log('PASS: renamed navigation; 126 questions; drawing filter; mouse sketch persistence across reload; undo; paper submission; hidden references; honest self-assessment; mobile layout; isolated browser records');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
