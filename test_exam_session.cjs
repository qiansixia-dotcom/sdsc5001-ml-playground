const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || '/Users/xiaqiansi/.npm/_npx/9535b5cd746e9b1f/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const root = process.env.EXAM_SITE_ROOT || __dirname;
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
    assert.equal(await page.locator('[data-nav^="exam-"]').count(), 0);
    await page.locator('[data-nav="exam"]').click();
    const key = await page.evaluate(() => Object.keys(localStorage).find(key => key.startsWith('sdsc5001-playground') && !key.endsWith('-exam-v1')));
    const original = await page.evaluate(key => localStorage.getItem(key), key);
    await page.locator('[data-exam-filter="module"]').selectOption('9');
    await page.locator('[data-exam-filter="level"]').selectOption('困难');
    for (const type of ['boolean', 'written', 'drawing']) {
      await page.locator(`[data-exam-category="${type}"]`).click();
      const total = await page.evaluate(type => window.EXAM_BANK.questions.filter(question => question.type === type).length, type);
      assert.match(await page.locator('.exam-session-header').innerText(), new RegExp(`共 ${total} 题`));
      assert.match(await page.locator('.exam-session-header [role="status"]').innerText(), new RegExp(`第 1 / ${total} 题`));
      assert.equal(await page.locator('.exam-index,.exam-filters,.exam-categories').count(), 0);
      assert.equal(await page.locator('.exam-feedback').count(), 0);
      await page.locator('[data-exam-submit]').click();
      assert.ok((await page.locator('#exam-message').innerText()).length > 0);
      if (type === 'boolean') {
        const answer = await page.evaluate(() => window.EXAM_BANK.questions.find(question => question.type === 'boolean').answer);
        await page.locator(`[name="exam-choice"][value="${answer}"]`).check();
      } else {
        const drafts = page.locator('[data-exam-draft]');
        for (let index = 0; index < await drafts.count(); index++) await drafts.nth(index).fill(index === 0 && type === 'drawing' ? '纸上作图：测试草稿' : '测试步骤与结论');
      }
      await page.locator('[data-exam-submit]').click();
      assert.equal(await page.locator('.exam-feedback').count(), 1);
      if (type !== 'boolean') await page.locator('[data-exam-mark="0"]').selectOption('1');
      await page.locator('[data-exam-next]').click();
      assert.match(await page.locator('.exam-session-header [role="status"]').innerText(), /第 2 \//);
      await page.locator('[data-exam-previous]').click();
      assert.equal(await page.locator('.exam-feedback').count(), 1);
      if (type !== 'boolean') {
        assert.equal(await page.locator('[data-exam-mark="0"]').inputValue(), '1');
        assert.ok((await page.locator('[data-exam-draft="0"]').inputValue()).includes('测试'));
      }
      if (type === 'boolean') {
        for (let index = 0; index < total; index++) await page.locator('[data-exam-next]').click();
        assert.match(await page.locator('.exam-session-summary').innerText(), new RegExp(`已提交 1/${total} 题`));
        await page.locator('[data-exam-revisit]').click();
      }
      await page.locator('[data-exam-overview]').click();
      assert.equal(await page.locator('[data-exam-select]').count(), total);
      console.log(`${type}: all ${total} questions, submit, feedback, navigation and persistence PASS`);
    }
    await page.setViewportSize({width: 390, height: 844});
    await page.locator('[data-exam-category="drawing"]').click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.equal(await page.evaluate(key => localStorage.getItem(key), key), original);
    assert.deepEqual(errors, []);
    await context.close();
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
