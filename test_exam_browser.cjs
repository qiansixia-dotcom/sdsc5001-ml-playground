const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || '/Users/xiaqiansi/.npm/_npx/9535b5cd746e9b1f/node_modules/playwright-core');

async function run() {
  const browser = await chromium.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
  try {
    const context = await browser.newContext({acceptDownloads: true});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto(pathToFileURL(path.join(process.env.EXAM_SITE_ROOT || __dirname, 'index.html')).href);
    const keys = await page.evaluate(() => ({original: Object.keys(localStorage).find(key => !key.endsWith('-exam-v1') && key.startsWith('sdsc5001-playground'))}));
    const key = `${keys.original}-exam-v1`;
    const original = await page.evaluate(key => localStorage.getItem(key), keys.original);
    await page.locator('[data-nav="exam"]').click();
    assert.equal(await page.locator('[data-exam-select]').count(), 126);
    assert.equal(await page.locator('.exam-feedback').count(), 0);
    assert.equal(await page.locator('#exam-workspace').innerText().then(text => text.includes('参考答案')), false);
    for (const module of Array.from({length: 9}, (_, index) => index + 1)) {
      await page.locator('[data-exam-filter="module"]').selectOption(String(module));
      for (const level of ['基础', '中级', '困难']) {
        await page.locator('[data-exam-filter="level"]').selectOption(level);
        assert.equal(await page.locator('[data-exam-select]').count(), await page.evaluate(({module, level}) => window.EXAM_BANK.questions.filter(question => question.module === module && question.level === level).length, {module, level}));
        for (const type of ['boolean', 'written']) {
          await page.locator('[data-exam-filter="type"]').selectOption(type);
          assert.equal(await page.locator('[data-exam-select]').count(), await page.evaluate(({module, level, type}) => window.EXAM_BANK.questions.filter(question => question.module === module && question.level === level && question.type === type).length, {module, level, type}));
        }
        await page.locator('[data-exam-filter="type"]').selectOption('all');
      }
      await page.locator('[data-exam-filter="level"]').selectOption('all');
    }
    await page.locator('[data-exam-filter="module"]').selectOption('all');
    await page.locator('[data-exam-select="T1-J1"]').click();
    await page.locator('[data-exam-submit]').click();
    assert.ok(await page.locator('#exam-message').innerText());
    assert.equal(await page.locator('.exam-feedback').count(), 0);
    await page.locator('[name="exam-choice"][value="false"]').check();
    assert.equal(await page.locator('#exam-rationale').count(), 0);
    await page.locator('[data-exam-submit]').click();
    assert.match(await page.locator('.exam-feedback h3').innerText(), /判断正确/);
    assert.match(await page.locator('.exam-feedback').innerText(), /白话类比/);
    assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).records['T1-J1'].correct, key), true);
    await page.locator('[data-exam-select="T1-J2"]').click();
    await page.locator('[data-exam-reveal]').click();
    assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).records['T1-J2'].submitted, key), false);
    await page.locator('[name="exam-choice"][value="true"]').check();
    await page.locator('[data-exam-submit]').click();
    assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).records['T1-J2'].assisted, key), true);
    await page.locator('[data-exam-select="T1-J3"]').click();
    await page.locator('.exam-sources>summary').click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).records['T1-J3']?.assisted === true, key);
    assert.match(await page.locator('.exam-sources').innerText(), /SDSC5001_Topic 1/);
    await page.locator('[data-exam-select="T1-W1"]').click();
    await page.locator('[data-exam-draft="0"]').fill('TP90、FN10、FP45、TN855。');
    await page.reload();
    await page.locator('[data-nav="exam"]').click();
    await page.locator('[data-exam-select="T1-W1"]').click();
    assert.equal(await page.locator('[data-exam-draft="0"]').inputValue(), 'TP90、FN10、FP45、TN855。');
    await page.locator('[data-exam-submit]').click();
    assert.equal(await page.locator('.exam-feedback').count(), 0);
    await page.locator('[data-exam-draft="1"]').fill('90/135=2/3。');
    await page.locator('[data-exam-draft="2"]').fill('10/865，条件换成预测负类。');
    await page.locator('[data-exam-submit]').click();
    assert.match(await page.locator('#exam-self-score').innerText(), /尚未评分不记作0/);
    for (const [index, mark] of [[0, '3'], [1, '2'], [2, '4']]) await page.locator(`[data-exam-mark="${index}"]`).selectOption(mark);
    assert.match(await page.locator('#exam-self-score').innerText(), /9\/10.*非自动评分/);
    await page.locator('[data-nav="home"]').click();
    await page.locator('[data-nav="exam"]').click();
    await page.locator('[data-exam-select="T1-W1"]').click();
    assert.match(await page.locator('#exam-self-score').innerText(), /9\/10/);
    const downloadPromise = page.waitForEvent('download');
    await page.locator('[data-exam-export]').click();
    const download = await downloadPromise;
    assert.match(download.suggestedFilename(), /判断大题/);
    await page.locator('[data-exam-reset]').click();
    assert.match(await page.locator('.exam-totals').innerText(), /判断 0\/72/);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), keys.original), original);
    const chooserPromise = page.waitForEvent('filechooser');
    await page.locator('[data-exam-import]').click();
    const chooser = await chooserPromise;
    await chooser.setFiles(await download.path());
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).records['T1-W1']?.submitted === true, key);
    await page.locator('[data-exam-select="T1-W1"]').click();
    assert.match(await page.locator('#exam-self-score').innerText(), /9\/10/);
    await page.locator('#exam-search').fill('不存在的专题XYZ');
    assert.equal(await page.locator('[data-exam-select]').count(), 0);
    await page.locator('#exam-search').fill('');
    await page.locator('[data-exam-select="T1-W1"]').click();
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({width, height: 1000});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `overflow at ${width}`);
    }
    await page.screenshot({path: '/private/tmp/sdsc5001-exam-mobile.png', fullPage: true});
    await page.reload();
    await page.locator('[data-nav="exam"]').click();
    await page.locator('[data-exam-select="T1-W1"]').click();
    assert.match(await page.locator('#exam-self-score').innerText(), /9\/10/);
    await page.setViewportSize({width: 1440, height: 1000});
    await page.locator('[data-nav="mindmap"]').click();
    assert.equal(await page.locator('.knowledge-item').count(), 92);
    assert.equal(await page.locator('.chapter-visual-svg').count(), 1);
    assert.ok(await page.locator('.chapter-visual-child').count() >= 2);
    assert.equal(await page.locator('.chapter-visual-child').count(), await page.locator('.chapter-visual-formula').count());
    await page.locator('[data-chapter-mode="outline"]').click();
    for (const module of Array.from({length: 9}, (_, index) => index + 1)) {
      await page.locator(`[data-chapter-module="${module}"]`).click();
      const expected = await page.evaluate(module => window.COURSE_MAP.modules[module - 1].groups.flatMap(group => group.nodes).reduce((sum, node) => sum + window.KNOWLEDGE_DETAILS[node.id].length, 0), module);
      assert.equal(await page.locator('#chapter-map .chapter-subknowledge').count(), expected);
      assert.equal(await page.locator('#chapter-map .chapter-rule[open]').count(), 0);
      assert.ok(await page.locator('#chapter-map .chapter-subknowledge>p').first().innerText());
      const rule = page.locator('#chapter-map .chapter-subknowledge .chapter-rule').first();
      await rule.locator('summary').click();
      await rule.locator('[data-learn-source]').first().click();
      await page.waitForFunction(() => document.querySelector('.learn-page-figure img')?.naturalWidth > 0);
      await page.locator('#close-modal').click();
    }
    await page.locator('[data-chapter-module="1"]').click();
    await page.locator('#chapter-search').fill('全概率');
    assert.equal(await page.locator('#chapter-map .chapter-concept').count(), 1);
    assert.equal(await page.locator('#chapter-map .chapter-subknowledge').count(), 3);
    assert.match(await page.locator('#chapter-map .chapter-subknowledge').nth(1).innerText(), /全概率/);
    const child = page.locator('#chapter-map [data-chapter-child="bayes-detail-2"]').first();
    await child.click();
    assert.match(await page.locator('.chapter-detail h3').innerText(), /全概率/);
    await page.locator('#chapter-search').fill('');
    await page.locator('[data-chapter-expand]').click();
    assert.equal(await page.locator('#chapter-map .chapter-concept[open]').count(), 0);
    await page.locator('.chapter-leaf').first().press('Enter');
    assert.equal(await page.locator('#chapter-map .chapter-concept[open]').count(), 1);
    await page.locator('[data-chapter-expand]').click();
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({width, height: 1000});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `map overflow at ${width}`);
    }
    await page.locator('#chapter-search').fill('全概率');
    await page.locator('#chapter-map').screenshot({path: '/private/tmp/sdsc5001-knowledge-tree.png'});
    await page.locator('#chapter-search').fill('');
    await page.locator('[data-chapter-mode="tree"]').click();
    for (const module of Array.from({length: 9}, (_, index) => index + 1)) {
      await page.locator(`[data-chapter-module="${module}"]`).click();
      const groupTitles = await page.locator('.chapter-visual-categories button').allTextContents();
      for (const title of groupTitles) {
        await page.locator('.chapter-visual-categories button').filter({hasText: title}).click();
        const expected = await page.evaluate(({module, title}) => window.COURSE_MAP.modules[module - 1].groups.find(group => group.title === title).nodes.reduce((sum, node) => sum + window.KNOWLEDGE_DETAILS[node.id].length, 0), {module, title});
        assert.equal(await page.locator('.chapter-visual-child').count(), expected);
        assert.equal(await page.locator('.chapter-visual-formula').count(), expected);
        assert.ok(await page.locator('.chapter-visual-edges path').count() > expected);
      }
    }
    await page.locator('[data-chapter-module="1"]').click();
    await page.locator('.chapter-visual-child').first().press('Enter');
    assert.ok(await page.locator('.chapter-detail h3').innerText());
    await page.locator('.chapter-visual-source').first().press('Enter');
    await page.waitForFunction(() => document.querySelector('.learn-page-figure img')?.naturalWidth > 0);
    await page.locator('#close-modal').click();
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({width, height: 1000});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `SVG tree overflow at ${width}`);
    }
    await page.locator('#chapter-search').fill('Bayes');
    await page.locator('.chapter-visual-scroll').screenshot({path: '/private/tmp/sdsc5001-branching-tree.png'});
    assert.deepEqual(errors, []);
    await context.close();
    const fresh = await browser.newContext();
    const clean = await fresh.newPage();
    await clean.goto(pathToFileURL(path.join(process.env.EXAM_SITE_ROOT || __dirname, 'index.html')).href);
    await clean.locator('[data-nav="exam"]').click();
    assert.match(await clean.locator('.exam-totals').innerText(), /判断 0\/72/);
    await fresh.close();
    console.log('PASS: offline; 9×3×2 type filters; no premature answers; judgment without mandatory rationale; detailed feedback; source assistance; essay drafts/reload; honest rubric self-grading; backup round-trip; reset isolation; 320–1440px layout; fresh browser zero records');
  } finally { await browser.close(); }
}
run().catch(error => {console.error(error); process.exitCode = 1;});
