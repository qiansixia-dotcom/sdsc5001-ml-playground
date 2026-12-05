const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || '/Users/xiaqiansi/.npm/_npx/9535b5cd746e9b1f/node_modules/playwright-core');

const root = __dirname;
const artifacts = path.join(root, 'artifacts');
fs.mkdirSync(artifacts, {recursive: true});
const url = pathToFileURL(path.join(root, 'index.html')).href;
const errors = [];
const external = [];
const report = {checks: [], synthetic: true, realLearnerProgressModified: false};
let browser;

async function newPage(width = 1440, height = 1060) {
  const context = await browser.newContext({viewport: {width, height}, reducedMotion: 'reduce'});
  await context.route('**/*', route => {
    if (/^https?:/.test(route.request().url())) { external.push(route.request().url()); return route.abort(); }
    return route.continue();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.waitForSelector('.module-card');
  return {context, page};
}

async function seedSession(page, ids) {
  await page.evaluate(ids => {
    localStorage.setItem('sdsc5001-playground-friend-20261205-v1', JSON.stringify({version: 1, attempts: {}, bookmarks: [], history: [], xp: 0, level: '中级', session: {ids, label: '隔离浏览器自动化测试', cursor: 0, results: {}, started: Date.now(), draft: '', selected: null, hint: false, source: false, scratch: ''}}));
  }, ids);
  await page.reload();
  await page.locator('[data-action="resume"]').click();
}

async function answerCorrectly(page) {
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1'));
    const id = state.session.ids[state.session.cursor];
    const question = window.SPRINT_BANK.questions.find(item => item.id === id);
    if (question.type === 'choice') document.querySelector(`[data-option="${question.answer}"]`).click();
    else {
      const input = document.querySelector('#numeric-input');
      input.value = String(question.answer);
      input.dispatchEvent(new Event('input', {bubbles: true}));
    }
    document.querySelector('[data-action="submit-answer"]').click();
  });
}

async function run() {
  browser = await chromium.launch({executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
  const {context, page} = await newPage();
  assert.equal(await page.locator('.module-card').count(), 9);
  assert.equal(await page.locator('[data-level="中级"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#wrong-count').innerText(), '0');
  assert.equal(await page.locator('.world-map .map-landmark').count(), 9);
  assert.equal(await page.locator('.map-scenery').count(), 2);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({width, height: 1060});
    const layout = await page.evaluate(() => {
      const canvas = document.querySelector('.map-canvas').getBoundingClientRect();
      const nodes = [...document.querySelectorAll('.module-card')].map(node => {
        const rectangle = node.getBoundingClientRect();
        return {id: node.dataset.module, left: rectangle.left, right: rectangle.right, top: rectangle.top, bottom: rectangle.bottom};
      });
      return {overflow: document.documentElement.scrollWidth > innerWidth, canvas: {left: canvas.left, right: canvas.right, top: canvas.top, bottom: canvas.bottom}, nodes};
    });
    assert.equal(layout.overflow, false, `${width}px地图无横向溢出`);
    for (const node of layout.nodes) {
      assert.ok(node.left >= layout.canvas.left - 1 && node.right <= layout.canvas.right + 1 && node.top >= layout.canvas.top && node.bottom <= layout.canvas.bottom, `${width}px地标${node.id}在地图内`);
      for (const other of layout.nodes.filter(other => other.id !== node.id)) {
        assert.ok(node.right <= other.left || node.left >= other.right || node.bottom <= other.top || node.top >= other.bottom, `${width}px地标不重叠: ${JSON.stringify({node, other})}`);
      }
    }
  }
  report.checks.push('连续小岛地图、九个独立SVG地标、320/390/768/1024/1440px无溢出且地点互不重叠');
  await page.screenshot({path: path.join(artifacts, 'desktop-home.png'), fullPage: true});
  report.checks.push('九模块、默认中级、零伪造成绩、桌面截图');
  const numericChecks = await page.evaluate(() => {
    const parser = window.SprintApp.parseNumeric;
    return [parser('(1+4+0)/3'), parser('25%'), parser('1/4'), parser('-.5'), parser('2×(3+1)'), parser('1/0'), parser('alert(1)'), parser(''), parser('1..2'), parser('1e3'), parser('1+(2')];
  });
  assert.equal(numericChecks[0], 5/3);
  assert.deepEqual(numericChecks.slice(1), [.25, .25, -.5, 8, null, null, null, null, null, null]);
  report.checks.push('数值算式、百分数、分数、无效输入与拒绝代码');
  const cleanState = await page.evaluate(() => localStorage.getItem('sdsc5001-playground-friend-20261205-v1'));
  await page.locator('[data-nav="lab"]').click();
  assert.ok(await page.locator('#lab-plot svg').isVisible());
  await page.locator('[data-lab-number="a"]').fill('2');
  assert.match(await page.locator('#lab-summary').innerText(), /表达式/);
  await page.locator('#lab-expression').fill('x^2');
  assert.equal(await page.locator('#lab-plot svg').count(), 0);
  await page.locator('#lab-draw').click();
  await page.locator('#lab-derivative').check();
  assert.equal(await page.locator('#lab-error').innerText(), '');
  for (let preset = 0; preset < 9; preset += 1) {
    await page.locator(`[data-lab-preset="${preset}"]`).click();
    assert.ok(await page.locator('#lab-plot svg').isVisible());
    assert.equal(await page.locator('#lab-error').innerText(), '');
  }
  await page.screenshot({path: path.join(artifacts, 'formula-lab.png'), fullPage: true});
  const anchorValues = await page.locator('#lab-anchor-values').innerText();
  const originalLow = Number(await page.locator('#lab-low').inputValue());
  const originalHigh = Number(await page.locator('#lab-high').inputValue());
  await page.locator('#lab-zoom-in').click();
  assert.equal(Number(await page.locator('#lab-high').inputValue()) - Number(await page.locator('#lab-low').inputValue()), (originalHigh - originalLow) / 2);
  assert.equal(await page.locator('#lab-anchor-values').innerText(), anchorValues);
  await page.locator('#lab-zoom-out').click();
  assert.equal(Number(await page.locator('#lab-low').inputValue()), originalLow);
  await page.locator('#lab-reset-view').click();
  assert.equal(await page.locator('#lab-low').inputValue(), '-5');
  for (const expression of ['alert(1)', 'sqrt(-1)', 'x^', 'constructor']) {
    await page.locator('#lab-expression').fill(expression);
    await page.locator('#lab-draw').click();
    assert.ok((await page.locator('#lab-error').innerText()).length > 0);
    assert.equal(await page.locator('#lab-plot svg').count(), 0);
  }
  await page.locator('[data-lab-preset="0"]').click();
  const labDownload = page.waitForEvent('download');
  await page.locator('#lab-export').click();
  assert.match((await labDownload).suggestedFilename(), /\.svg$/);
  await page.setViewportSize({width: 390, height: 900});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({width: 1440, height: 1060});
  assert.equal(await page.evaluate(() => localStorage.getItem('sdsc5001-playground-friend-20261205-v1')), cleanState);
  report.checks.push('公式实验室：9预设、参数滑块、导数、热力等值图、错误不残留旧图、SVG下载与390px布局');
  await page.locator('[data-nav="visual"]').click();
  assert.equal(await page.locator('.learn-tabs button').count(), 9);
  await page.locator('.learn-tabs [data-learn-module="1"]').click();
  assert.equal(await page.locator('#precision-recall').count(), 1);
  assert.equal(await page.locator('.pr-room.in-group').count(), 2);
  assert.equal(await page.locator('.pr-room.is-numerator').count(), 0);
  assert.equal(await page.locator('[data-pr-room="TP"]').getAttribute('class'), 'pr-room in-group ');
  assert.equal(await page.locator('[data-pr-room="FP"]').getAttribute('class'), 'pr-room in-group ');
  await page.locator('[data-pr-step="2"]').click();
  assert.equal(await page.locator('.pr-room.is-numerator').getAttribute('data-pr-room'), 'TP');
  await page.locator('[data-pr-step="3"]').click();
  assert.match(await page.locator('.pr-equation').innerText(), /60%/);
  await page.locator('#precision-recall').screenshot({path: path.join(artifacts, 'precision-people.png')});
  await page.locator('[data-pr-mode="recall"]').click();
  assert.ok((await page.locator('[data-pr-room="FN"]').getAttribute('class')).includes('in-group'));
  assert.ok((await page.locator('[data-pr-room="FP"]').getAttribute('class')).includes('outside-group'));
  await page.locator('[data-pr-step="3"]').click();
  assert.match(await page.locator('.pr-equation').innerText(), /75%/);
  await page.locator('#pr-fp-slider').evaluate(input => { input.value = 20; input.dispatchEvent(new Event('input', {bubbles: true})); });
  assert.match(await page.locator('.pr-equation').innerText(), /75%/);
  await page.locator('[data-pr-preset="previous"]').click();
  await page.locator('[data-pr-mode="negative"]').click();
  await page.locator('[data-pr-step="3"]').click();
  assert.match(await page.locator('.pr-equation').innerText(), /9415/);
  assert.match(await page.locator('.pr-equation').innerText(), /0.11%/);
  await page.locator('[data-pr-preset="slides"]').click();
  assert.match(await page.locator('[data-pr-room="TP"]').innerText(), /81/);
  await page.locator('.pr-sources [data-learn-source="6:46"]').click();
  assert.ok(await page.locator('#modal').isVisible());
  assert.match(await page.locator('#modal-content').innerText(), /Recall/);
  await page.locator('#close-modal').click();
  await page.locator('[data-pr-preset="simple"]').click();
  await page.locator('[data-pr-denominator="actualPositive"]').click();
  assert.match(await page.locator('#pr-quiz-feedback').innerText(), /这群人不对/);
  assert.equal(await page.locator('#pr-quiz-calculation').isVisible(), false);
  await page.locator('[data-pr-denominator="predictedPositive"]').click();
  await page.locator('#pr-quiz-answer').fill('60');
  await page.locator('[data-pr-check]').click();
  assert.match(await page.locator('#pr-answer-feedback').innerText(), /不能把60当成60%/);
  await page.locator('#pr-quiz-answer').fill('15/25');
  await page.locator('[data-pr-check]').click();
  assert.match(await page.locator('#pr-answer-feedback').innerText(), /这一步对了/);
  await page.locator('[data-pr-next]').click();
  await page.locator('[data-pr-denominator="actualPositive"]').click();
  await page.locator('#pr-quiz-answer').fill('75%');
  await page.locator('[data-pr-check]').click();
  assert.match(await page.locator('#pr-answer-feedback').innerText(), /这一步对了/);
  await page.locator('[data-pr-next]').click();
  await page.locator('[data-pr-denominator="predictedNegative"]').click();
  await page.locator('#pr-quiz-answer').fill('5/75');
  await page.locator('[data-pr-check]').click();
  assert.match(await page.locator('#pr-answer-feedback').innerText(), /这一步对了/);
  await page.locator('.pr-custom summary').click();
  await page.locator('[data-pr-count="TP"]').fill('');
  await page.locator('[data-pr-apply]').click();
  assert.match(await page.locator('#pr-input-error').innerText(), /尚未应用/);
  for (const key of ['TP', 'FP']) await page.locator(`[data-pr-count="${key}"]`).fill('0');
  await page.locator('[data-pr-apply]').click();
  await page.locator('[data-pr-mode="precision"]').click();
  await page.locator('[data-pr-step="3"]').click();
  assert.match(await page.locator('.pr-equation').innerText(), /未定义/);
  await page.locator('[data-pr-preset="simple"]').click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({width, height: 1060});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `圈人图${width}px无溢出`);
  }
  assert.equal(await page.evaluate(() => localStorage.getItem('sdsc5001-playground-friend-20261205-v1')), cleanState);
  report.checks.push('概率模块精确率/召回率/阴性条件圈人图、三步解法、滑块分母保持、三预设、分母纠错与算式练习、空输入及零分母、原页来源、320px布局与无XP');
  for (let module = 1; module <= 9; module += 1) {
    await page.locator(`.learn-tabs [data-learn-module="${module}"]`).click();
    const experimentBefore = await page.locator('#hands-current').innerHTML();
    const experimentMetrics = await page.locator('#hands-metrics').innerText();
    const fixedReference = await page.locator('#hands-before').innerHTML();
    await page.locator('#hands-slider').evaluate(input => { input.value = input.max; input.dispatchEvent(new Event('input', {bubbles: true})); });
    assert.notEqual(await page.locator('#hands-current').innerHTML(), experimentBefore, `T${module}图形重算`);
    assert.notEqual(await page.locator('#hands-metrics').innerText(), experimentMetrics, `T${module}指标重算`);
    assert.equal(await page.locator('#hands-before').innerHTML(), fixedReference, `T${module}参照坐标固定`);
    await page.locator('#hands-reset').click();
    assert.equal(await page.locator('#hands-current').innerHTML(), experimentBefore);
    if (module === 1) {
      await page.locator('[data-hands-condition="negative"]').click();
      assert.notEqual(await page.locator('#hands-metrics').innerText(), experimentMetrics);
    }
    if (module === 3) {
      await page.locator('[data-query-coordinate="0"]').fill('1');
      assert.notEqual(await page.locator('#hands-current').innerHTML(), experimentBefore);
    }
    if (module === 4) {
      await page.locator('[data-point-edit="0"]').fill('11');
      assert.notEqual(await page.locator('#hands-metrics').innerText(), experimentMetrics);
      await page.locator('#hands-reset').click();
      const point = page.locator('[data-live-svg] [data-exp-point="0"]');
      const bounds = await point.boundingBox();
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await page.mouse.down();
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y - 30, {steps: 4});
      await page.mouse.up();
      assert.notEqual(await page.locator('#hands-metrics').innerText(), experimentMetrics, '真实指针拖动重拟合');
    }
    if (module === 8) {
      await page.locator('[data-hands-metric="entropy"]').click();
      assert.notEqual(await page.locator('#hands-metrics').innerText(), experimentMetrics);
    }
    if ([3,4,8].includes(module)) await page.locator('#hands-on').screenshot({path: path.join(artifacts, `hands-on-${module}.png`)});
    assert.ok(await page.locator('.formula-card').count() >= 3);
    const initial = await page.locator('#learn-chart').innerHTML();
    await page.locator('#learn-slider').evaluate(input => { input.value = input.max; input.dispatchEvent(new Event('input', {bubbles: true})); });
    assert.notEqual(await page.locator('#learn-chart').innerHTML(), initial);
    assert.ok((await page.locator('.visual-reading-guide').innerText()).length > 50);
    await page.locator('#learn-reset').click();
    assert.equal(await page.locator('#learn-chart').innerHTML(), initial);
    await page.locator('.formula-card .learn-source').first().click();
    assert.match(await page.locator('#modal-content').innerText(), /课件原文提取/);
    await page.locator('#close-modal').click();
  }
  await page.screenshot({path: path.join(artifacts, 'visual-formulas.png'), fullPage: true});
  await page.locator('[data-nav="mindmap"]').click();
  assert.equal(await page.locator('.page-index-item').count(), 346);
  await page.locator('#page-topic').selectOption('9');
  assert.equal(await page.locator('.page-index-item').count(), 50);
  await page.locator('#page-topic').selectOption('all');
  await page.locator('#page-status').selectOption('no-question');
  assert.equal(await page.locator('.page-index-item').count(), 102);
  await page.locator('#page-status').selectOption('related');
  assert.equal(await page.locator('.page-index-item').count(), 93);
  assert.ok(await page.locator('.page-route [data-question]').count() > 0);
  assert.match(await page.locator('.page-route').innerText(), /关联练习/);
  await page.locator('#page-status').selectOption('no-route');
  assert.equal(await page.locator('.page-index-item').count(), 0);
  await page.locator('#page-status').selectOption('text-diff');
  assert.equal(await page.locator('.page-index-item').count(), 165);
  await page.locator('#page-status').selectOption('all');
  await page.locator('[data-page-step="1"]').click();
  assert.match(await page.locator('.page-detail h3').innerText(), /第2张/);
  await page.locator('.page-original img').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.page-original img')?.naturalWidth > 0);
  assert.ok((await page.locator('.page-translation').innerText()).length > 5);
  await page.locator('#page-search').fill('zzzz-no-such-page');
  assert.equal(await page.locator('.page-index-item').count(), 0);
  await page.locator('#page-search').fill('');
  await page.setViewportSize({width:390,height:900});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('#map-pages').screenshot({path:path.join(artifacts,'page-review.png')});
  await page.setViewportSize({width:1440,height:1060});
  assert.equal(await page.evaluate(() => localStorage.getItem('sdsc5001-playground-friend-20261205-v1')), cleanState);
  report.checks.push('346张逐页核对、337张非封面页有练习入口、244张直接引用、93张关联练习、9张封面不凑题、165抽取差异页、原图与手机布局，阅读不改学习记录');
  assert.equal(await page.locator('.mindmap-node').count(), 9);
  assert.equal(await page.locator('.knowledge-item').count(), 92);
  assert.equal(await page.locator('.concept-group').count(), 30);
  assert.equal(await page.locator('.concept-link').count(), 32);
  await page.locator('[data-chapter-mode="outline"]').click();
  for (let module = 1; module <= 9; module += 1) {
    await page.locator(`[data-chapter-module="${module}"]`).click();
    const slides = await page.evaluate(module => window.SPRINT_BANK.decks[module].slide_count, module);
    assert.equal(await page.locator('#chapter-page-select option').count(), slides + 1);
    assert.ok(await page.locator('#chapter-map .chapter-topic').count() >= 3);
    const expected = await page.evaluate(module => window.COURSE_MAP.modules[module - 1].groups.flatMap(group => group.nodes).reduce((sum, node) => sum + window.KNOWLEDGE_DETAILS[node.id].length, 0), module);
    assert.equal(await page.locator('#chapter-map .chapter-subknowledge').count(), expected);
    assert.equal(await page.locator('#chapter-map .chapter-rule[open]').count(), 0);
    const rule = page.locator('#chapter-map .chapter-subknowledge .chapter-rule').first();
    await rule.locator('summary').click();
    const sourceButton = rule.locator('[data-learn-source]').first();
    const sourcePage = Number((await sourceButton.getAttribute('data-learn-source')).split(':')[1]);
    await sourceButton.click();
    await page.waitForFunction(() => document.querySelector('.learn-page-figure img')?.naturalWidth > 0);
    assert.ok((await page.locator('.learn-page-figure img').getAttribute('alt')).includes(`第${sourcePage}张`));
    await page.locator('#close-modal').click();
    await page.locator('#chapter-page-select').selectOption('2');
    await page.waitForFunction(() => document.querySelector('.chapter-original img')?.naturalWidth > 0);
    assert.ok(await page.locator('.chapter-detail-children li').count() >= 2);
  }
  await page.locator('[data-chapter-module="8"]').click();
  const treeTarget = page.locator('#chapter-map [data-chapter-child]').first();
  const targetName = await treeTarget.innerText();
  await treeTarget.click();
  assert.equal(await page.locator('.chapter-detail h3').innerText(), targetName);
  await page.locator('[data-chapter-expand]').click();
  assert.equal(await page.locator('#chapter-map .chapter-concept[open]').count(), 0);
  await page.locator('.chapter-leaf').first().press('Enter');
  assert.equal(await page.locator('#chapter-map .chapter-concept[open]').count(), 1);
  await page.locator('[data-chapter-expand]').click();
  assert.equal(await page.locator('#chapter-map .chapter-concept[open]').count(), 10);
  await page.locator('#chapter-search').fill('Gini');
  assert.ok(await page.locator('.chapter-leaf').count() > 0);
  await page.locator('#chapter-search').fill('zz-no-chapter-match');
  assert.equal(await page.locator('.chapter-leaf').count(), 0);
  await page.locator('#chapter-search').fill('');
  await page.locator('#chapter-map').screenshot({path: path.join(artifacts, 'chapter-map.png')});
  report.checks.push('九章知识树：92个概念细分187个子知识点，解释先于公式，公式按需展开，原页、搜索、主干折叠及键盘操作');
  assert.equal(await page.locator('.map-comparison').count(), 5);
  await page.locator('#relation-filter').selectOption('对比');
  assert.equal(await page.locator('.concept-link:visible').count(), 6);
  await page.locator('#relation-filter').selectOption('all');
  await page.locator('.concept-link [data-concept-jump="svm-c"]').first().click();
  assert.ok(await page.locator('#concept-svm-c > details').getAttribute('open') !== null);
  assert.equal(await page.locator('.slide-directory li').count(), 346);
  await page.locator('[data-learn-expand]').click();
  assert.equal(await page.locator('.knowledge-branch[open]').count(), 9);
  await page.locator('#mindmap-search').fill('Bayes');
  assert.ok(await page.locator('.knowledge-item:visible').count() > 0);
  await page.locator('#mindmap-search').fill('no_such_concept_123');
  assert.equal(await page.locator('.knowledge-item:visible').count(), 0);
  await page.locator('[data-learn-jump="4"]').click();
  assert.ok(await page.locator('#learn-branch-4').isVisible());
  assert.equal(await page.evaluate(() => localStorage.getItem('sdsc5001-playground-friend-20261205-v1')), cleanState);
  await page.screenshot({path: path.join(artifacts, 'mindmap.png'), fullPage: true});
  for (const width of [390, 1440]) {
    await page.setViewportSize({width, height: 1000});
    for (const mode of ['visual', 'mindmap']) {
      await page.locator(`[data-nav="${mode}"]`).click();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
  }
  await page.setViewportSize({width: 1440, height: 1060});
  await seedSession(page, ['T1-C01']);
  assert.equal(await page.locator('.plain-language').count(), 0);
  await page.locator('[data-nav="mindmap"]').click();
  await page.locator('[data-nav="home"]').click();
  await page.locator('[data-action="resume"]').click();
  await answerCorrectly(page);
  const learningAssisted = await page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')));
  assert.equal(learningAssisted.attempts['T1-C01'].lastAssisted, true);
  assert.equal(await page.locator('.plain-language').count(), 1);
  assert.equal(await page.evaluate(() => window.SPRINT_BANK.questions.every(question => ['plain', 'analogy', 'mapping', 'boundary'].every(key => question.plain_language[key]?.length > 5))), true);
  await page.evaluate(() => localStorage.removeItem('sdsc5001-playground-friend-20261205-v1'));
  await page.reload();
  report.checks.push('九个真实重算实验、146概念和细分主题组、32条关系筛选跳转、5张方法表、346页目录、预习不计分、在题查阅标辅助、390px无溢出及671题类比字段');
  await page.locator('[data-module="4"]').click();
  assert.equal(await page.locator('#module-filter').inputValue(), '4');
  assert.equal(await page.locator('#level-filter').inputValue(), '中级');
  await page.locator('#search-filter').fill('异方差');
  assert.equal(await page.locator('.question-row').count(), 1);
  await page.locator('#search-filter').fill('');
  await page.locator('#module-filter').selectOption('all');
  await page.locator('#level-filter').selectOption('全部');
  const uniqueTotal = await page.evaluate(() => new Set(window.SPRINT_BANK.questions.map(question => question.review_key || question.family)).size);
  assert.ok((await page.locator('[data-action="start-filtered"]').innerText()).includes(String(uniqueTotal)));
  await page.locator('#variant-filter').selectOption('all');
  await page.locator('#batch-filter').selectOption('extra');
  assert.match(await page.locator('[data-action="start-filtered"]').innerText(), /171/);
  assert.ok((await page.locator('.question-row > span:first-child').allTextContents()).every(id => id.includes('-E')));
  await page.locator('#batch-filter').selectOption('page-gap');
  assert.match(await page.locator('[data-action="start-filtered"]').innerText(), /109/);
  await page.locator('#batch-filter').selectOption('coverage');
  assert.match(await page.locator('[data-action="start-filtered"]').innerText(), /91/);
  assert.ok((await page.locator('.question-row > span:first-child').allTextContents()).every(id => Number(id.split('-E')[1]) > 8));
  await page.locator('#batch-filter').selectOption('depth');
  assert.match(await page.locator('[data-action="start-filtered"]').innerText(), /54/);
  await page.locator('.question-row').first().click();
  await answerCorrectly(page);
  assert.ok(await page.locator('.plain-language').isVisible());
  assert.match(await page.locator('.source-locator').innerText(), /第/);
  await page.locator('[data-action="next-question"]').click();
  await page.locator('[data-nav="practice"]').click();
  await page.locator('#level-filter').selectOption('全部');
  await page.locator('#variant-filter').selectOption('all');
  assert.match(await page.locator('[data-action="start-filtered"]').innerText(), /671/);
  for (const priority of ['P1', 'P2', 'P3']) {
    await page.locator('#priority-filter').selectOption(priority);
    const count = await page.evaluate(priority => window.SPRINT_BANK.questions.filter(question => question.priority === priority).length, priority);
    assert.match(await page.locator('[data-action="start-filtered"]').innerText(), new RegExp(`练这 ${count} 题`));
    const rows = await page.locator('.question-row small').allTextContents();
    assert.ok(rows.every(row => row.includes(priority)));
  }
  await page.locator('#priority-filter').selectOption('all');
  await page.locator('[data-action="random-filtered"]').click();
  const randomState = await page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')));
  assert.equal(randomState.session.ids.length, 10);
  report.checks.push('模块、难度、中文搜索、全部671题与随机十题筛选');

  await seedSession(page, ['T1-N01-1', 'T1-C01']);
  await page.locator('#numeric-input').fill('not-a-number');
  await page.locator('[data-action="submit-answer"]').click();
  assert.match(await page.locator('#numeric-error').innerText(), /请输入/);
  await page.locator('#numeric-input').fill('0');
  await page.locator('[data-action="submit-answer"]').click();
  await page.waitForSelector('.feedback.wrong');
  assert.match(await page.locator('.mistake-diagnosis').innerText(), /为什么不对/);
  assert.equal(await page.locator('#wrong-count').innerText(), '1');
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')));
  assert.equal(before.attempts['T1-N01-1'].firstCorrect, false);
  await page.reload();
  await page.locator('[data-action="resume"]').click();
  await page.waitForSelector('.feedback.wrong');
  const reloaded = await page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')));
  assert.equal(reloaded.history.length, 1);
  await page.locator('[data-action="bookmark"]').click();
  assert.equal(await page.locator('#bookmark-count').innerText(), '1');
  await page.locator('[data-action="next-question"]').click();
  await page.locator('[data-action="skip-question"]').click();
  await page.waitForSelector('.results');
  await page.locator('[data-action="retry-round"]').click();
  await answerCorrectly(page);
  assert.equal(await page.locator('.option-reason').count(), await page.locator('.option').count());
  assert.match(await page.locator('.assessed-content').innerText(), /课件位置/);
  await page.locator('[data-action="next-question"]').click();
  await answerCorrectly(page);
  assert.equal(await page.locator('#wrong-count').innerText(), '0');
  const retried = await page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')));
  assert.equal(retried.attempts['T1-N01-1'].firstCorrect, false);
  assert.equal(retried.attempts['T1-N01-1'].lastStatus, 'correct');
  report.checks.push('错误反馈、错题加入与独立重做移除、首次成绩不改写、跳过、收藏、刷新续做');

  await seedSession(page, ['T1-C02', 'T1-N03-1']);
  assert.match(await page.locator('.study-metadata summary').innerText(), /基础.*P1/s);
  await page.locator('.study-metadata summary').click();
  assert.match(await page.locator('.study-metadata').innerText(), /不是老师划重点或考试权重/);
  assert.equal(await page.locator('.walkthrough').count(), 0);
  await page.evaluate(() => {
    const question = window.SPRINT_BANK.questions.find(question => question.id === 'T1-C02');
    document.querySelector(`[data-option="${question.options.indexOf('实际患病')}"]`).click();
    document.querySelector('[data-action="submit-answer"]').click();
  });
  assert.match(await page.locator('.mistake-diagnosis').innerText(), /条件读反/);
  assert.equal(await page.locator('.option-reason').count(), 4);
  assert.equal(await page.locator('.walkthrough li').count(), 3);
  assert.match(await page.locator('.study-metadata summary').innerText(), /本人待巩固/);
  await page.screenshot({path: path.join(artifacts, 'detailed-concept-feedback.png'), fullPage: true});
  await page.locator('[data-action="next-question"]').click();
  await answerCorrectly(page);
  assert.match(await page.locator('.worked-table').innerText(), /实际患病.*90.*10.*100/s);
  assert.match(await page.locator('.worked-table-wrap').innerText(), /585人当作新的100%/);
  assert.match(await page.locator('.source-locator').innerText(), /SDSC5001_Topic 1 Review of probability and statistics.pptx/);
  assert.match(await page.locator('.source-locator').innerText(), /第 13、15 张（含封面）/);
  assert.match(await page.locator('.assessed-content blockquote').innerText(), /条件概率/);
  await page.locator('.assessed-content [data-action="source"]').click();
  assert.equal(await page.locator('#modal .source-page').count(), 2);
  const raw = await page.evaluate(() => window.SPRINT_BANK.sources[1][13].original_text);
  assert.equal(await page.locator('#modal .original-slide pre').first().textContent(), raw);
  assert.match(await page.locator('#modal').innerText(), /不能在原PPT中找到本题完整原文/);
  assert.match(await page.locator('#modal .source-hash').innerText(), /SHA256/);
  assert.match(await page.locator('#modal a').getAttribute('href'), /SDSC5001_Topic%201/);
  await page.screenshot({path: path.join(artifacts, 'verified-original-source.png'), fullPage: true});
  await page.keyboard.press('Escape');
  await page.screenshot({path: path.join(artifacts, 'detailed-bayes-feedback.png'), fullPage: true});
  report.checks.push('复习优先级筛选、难度独立、课件与建议边界、针对所选错误的辨析、三步讲解、贝叶斯人数表');
  report.checks.push('原PPT完整文件名、含封面幻灯片序号、多页依据、原文件提取原文、译文区分、SHA256与本地打开链接');

  await seedSession(page, ['T1-C01', 'T2-C01', 'T3-C01']);
  await page.locator('[data-action="hint"]').click();
  await answerCorrectly(page);
  assert.equal(await page.locator('#wrong-count').innerText(), '1');
  await page.locator('[data-action="next-question"]').click();
  await page.locator('[data-action="source"]').click();
  assert.match(await page.locator('#modal-content').innerText(), /Topic 2/);
  await page.locator('#close-modal').click();
  await answerCorrectly(page);
  await page.locator('[data-action="next-question"]').click();
  await page.locator('[data-action="reveal"]').click();
  await page.locator('#confirm-reveal').click();
  const assisted = await page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')));
  assert.equal(assisted.xp, 0);
  assert.equal(assisted.history.length, 2);
  assert.equal(assisted.attempts['T3-C01'].graded, 0);
  assert.equal(await page.locator('#wrong-count').innerText(), '3');
  await page.screenshot({path: path.join(artifacts, 'desktop-feedback.png'), fullPage: true});
  report.checks.push('提示与来源标记辅助、看讲解不记答对不发XP、待巩固记录');
  await page.locator('[data-nav="progress"]').click();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('[data-action="export"]').click();
  const download = await downloadPromise;
  const downloadPath = await download.path();
  const backup = JSON.parse(fs.readFileSync(downloadPath));
  assert.equal(backup.app, 'sdsc5001-playground');
  assert.equal(backup.state.history.length, 2);
  const filePromise = page.waitForEvent('filechooser');
  await page.locator('[data-action="import"]').click();
  await (await filePromise).setFiles({name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup))});
  await page.locator('#confirm-import').click();
  assert.equal(await page.locator('#wrong-count').innerText(), '3');
  report.checks.push('备份真实下载与导入恢复、替换前确认');
  await context.close();

  const mobile = await newPage(390, 844);
  await mobile.page.screenshot({path: path.join(artifacts, 'mobile-home.png'), fullPage: true});
  assert.ok(await mobile.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.page.locator('[data-action="sprint"]').click();
  await mobile.page.screenshot({path: path.join(artifacts, 'mobile-question.png'), fullPage: true});
  assert.ok(await mobile.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.page.locator('[data-action="source"]').click();
  await mobile.page.keyboard.press('Escape');
  assert.equal(await mobile.page.locator('#modal').evaluate(dialog => dialog.open), false);
  await mobile.page.locator('[data-nav="practice"]').click();
  await mobile.page.locator('#priority-filter').selectOption('P1');
  assert.ok(await mobile.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await seedSession(mobile.page, ['T1-N03-1']);
  await answerCorrectly(mobile.page);
  assert.ok(await mobile.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.page.screenshot({path: path.join(artifacts, 'mobile-bayes-feedback.png'), fullPage: true});
  report.checks.push('390px移动端首页与答题无横向溢出、底部导航、弹窗Escape关闭');
  await mobile.context.close();

  const counts = await newPage();
  await counts.page.locator('[data-level="基础"]').click();
  assert.match(await counts.page.locator('[data-module="8"]').innerText(), /总量 72 题/);
  const treeBasicCount = await counts.page.evaluate(() => new Set(window.SPRINT_BANK.questions.filter(question => question.module === 8 && question.level === '基础').map(question => question.review_key || question.family)).size);
  assert.ok((await counts.page.locator('[data-module="8"]').innerText()).includes(`点击查看 ${treeBasicCount} 题`));
  await counts.page.locator('[data-module="8"]').click();
  assert.ok((await counts.page.locator('[data-action="start-filtered"]').innerText()).includes(String(treeBasicCount)));
  assert.match(await counts.page.locator('.practice-count-note').innerText(), /筛选后 22 题/);
  await counts.page.locator('[data-action="show-all-module"]').click();
  assert.equal(await counts.page.locator('#module-filter').inputValue(), '8');
  assert.equal(await counts.page.locator('#level-filter').inputValue(), '全部');
  assert.equal(await counts.page.locator('#variant-filter').inputValue(), 'all');
  assert.match(await counts.page.locator('[data-action="start-filtered"]').innerText(), /72/);
  const allModuleIds = [];
  for (let pagination = 0; pagination < 6; pagination += 1) {
    allModuleIds.push(...await counts.page.locator('.question-row').evaluateAll(rows => rows.map(row => row.dataset.question)));
    if (pagination < 5) await counts.page.locator('[data-action="next-page"]').click();
  }
  assert.equal(new Set(allModuleIds).size, 72);
  await counts.page.locator('[data-action="start-filtered"]').click();
  assert.equal(await counts.page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')).session.ids.length), 72);
  await counts.context.close();
  report.checks.push('树与集成总72题、基础22题去重8题口径一致、一键显示全部72题、六页无漏题且练习队列包含72题');

  const moduleAudit = await newPage();
  const auditBank = await moduleAudit.page.evaluate(() => window.SPRINT_BANK);
  report.moduleCounts = auditBank.modules.map(module => {
    const pool = auditBank.questions.filter(question => question.module === module.id);
    return {module: module.name, total: pool.length, families: new Set(pool.map(question => question.family)).size, reviewGoals: new Set(pool.map(question => question.review_key || question.family)).size};
  });
  let moduleCases = 0;
  for (const level of ['基础', '中级', '困难', '全部']) {
    for (const variantMode of ['unique', 'all']) {
      await moduleAudit.page.locator('[data-nav="practice"]').click();
      await moduleAudit.page.locator('#variant-filter').selectOption(variantMode);
      await moduleAudit.page.locator('[data-nav="home"]').click();
      await moduleAudit.page.locator(`[data-level="${level}"]`).click();
      for (const module of auditBank.modules) {
        const modulePool = auditBank.questions.filter(question => question.module === module.id);
        const eligible = modulePool.filter(question => level === '全部' || question.level === level);
        const representatives = new Map();
        for (const question of eligible) {
          const key = question.review_key || question.family;
          if (!representatives.has(key) || (question.review_rank || 0) < (representatives.get(key).review_rank || 0)) representatives.set(key, question);
        }
        const expected = variantMode === 'all' ? eligible : [...representatives.values()];
        const expectedIds = expected.map(question => question.id).sort();
        const label = `${module.name}/${level}/${variantMode}`;
        const card = moduleAudit.page.locator(`[data-module="${module.id}"]`);
        assert.ok((await card.innerText()).includes(`总量 ${modulePool.length} 题`), label);
        assert.ok((await card.innerText()).includes(`点击查看 ${representatives.size} 题`), label);
        await card.click();
        assert.equal(await moduleAudit.page.locator('#variant-filter').inputValue(), 'unique');
        await moduleAudit.page.locator('#variant-filter').selectOption(variantMode);
        assert.equal(await moduleAudit.page.locator('#module-filter').inputValue(), String(module.id), label);
        assert.equal(await moduleAudit.page.locator('#level-filter').inputValue(), level, label);
        assert.equal(await moduleAudit.page.locator('[data-action="start-filtered"]').innerText(), `练这 ${expected.length} 题 ↗`, label);
        const note = await moduleAudit.page.locator('.practice-count-note').innerText();
        assert.ok(note.includes(`筛选后 ${eligible.length} 题`), label);
        assert.ok(note.includes(`当前可练 ${expected.length} 题`), label);
        const listedIds = [];
        for (let pageIndex = 0; pageIndex < Math.ceil(expected.length / 12); pageIndex += 1) {
          const rows = moduleAudit.page.locator('.question-row');
          assert.equal(await rows.count(), Math.min(12, expected.length - pageIndex * 12), label);
          listedIds.push(...await rows.evaluateAll(elements => elements.map(element => element.dataset.question)));
          if (pageIndex < Math.ceil(expected.length / 12) - 1) await moduleAudit.page.locator('[data-action="next-page"]').click();
        }
        assert.deepEqual(listedIds.sort(), expectedIds, `${label}: 分页题号`);
        assert.ok(await moduleAudit.page.locator('[data-action="next-page"]').isDisabled(), label);
        await moduleAudit.page.locator('[data-action="start-filtered"]').click();
        if (await moduleAudit.page.locator('#replace-session').isVisible()) await moduleAudit.page.locator('#replace-session').click();
        const queuedIds = await moduleAudit.page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')).session.ids);
        assert.deepEqual(queuedIds.sort(), expectedIds, `${label}: 实际练习队列`);
        await moduleAudit.page.locator('[data-nav="home"]').click();
        moduleCases += 1;
      }
    }
  }
  for (const module of auditBank.modules) {
    await moduleAudit.page.locator(`[data-module="${module.id}"]`).click();
    await moduleAudit.page.locator('#level-filter').selectOption('困难');
    await moduleAudit.page.locator('#variant-filter').selectOption('unique');
    await moduleAudit.page.locator('#status-filter').selectOption('done');
    await moduleAudit.page.locator('#priority-filter').selectOption('P3');
    await moduleAudit.page.locator('#batch-filter').selectOption('coverage');
    await moduleAudit.page.locator('#search-filter').fill('不存在的题号');
    assert.equal(await moduleAudit.page.locator('.question-row').count(), 0);
    await moduleAudit.page.locator('[data-action="show-all-module"]').click();
    const total = auditBank.questions.filter(question => question.module === module.id).length;
    for (const [selector, value] of [['module', String(module.id)], ['level', '全部'], ['variant', 'all'], ['status', 'all'], ['priority', 'all'], ['batch', 'all'], ['search', '']]) {
      assert.equal(await moduleAudit.page.locator(`#${selector}-filter`).inputValue(), value, module.name);
    }
    assert.equal(await moduleAudit.page.locator('[data-action="start-filtered"]').innerText(), `练这 ${total} 题 ↗`);
    await moduleAudit.page.locator('[data-nav="home"]').click();
  }
  const auditProgress = await moduleAudit.page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')));
  assert.deepEqual(auditProgress.attempts, {});
  assert.deepEqual(auditProgress.history, []);
  assert.equal(auditProgress.xp, 0);
  await moduleAudit.context.close();
  report.checks.push(`全部9模块×4档难度×2种去重模式共${moduleCases}组：首页计数、筛选计数、逐页完整题号、实际练习队列一致；9模块一键解除全部筛选通过，未产生答题成绩`);

  const routing = await newPage();
  await seedSession(routing.page, ['T1-N01-1']);
  await routing.page.locator('#numeric-input').fill('123/456');
  await routing.page.locator('[data-nav="mindmap"]').click();
  await routing.page.locator('#page-status').selectOption('related');
  const routeButton = routing.page.locator('.page-route [data-question]').first();
  const requestedId = await routeButton.getAttribute('data-question');
  const requestedPrompt = await routing.page.evaluate(identifier => window.SPRINT_BANK.questions.find(question => question.id === identifier).prompt, requestedId);
  assert.ok((await routeButton.innerText()).includes(requestedPrompt));
  await routeButton.locator('small').click();
  assert.match(await routing.page.locator('#replace-session').innerText(), new RegExp(requestedId));
  assert.match(await routing.page.locator('#continue-old').innerText(), /T1-N01-1/);
  await routing.page.locator('#close-modal').click();
  assert.equal(await routing.page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')).session.draft), '123/456');
  await routing.page.locator('.page-route [data-question]').first().click();
  await routing.page.locator('#replace-session').click();
  assert.equal(await routing.page.locator('#question-title').innerText(), requestedPrompt);
  assert.equal(await routing.page.evaluate(() => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')).session.ids[0]), requestedId);
  await routing.page.locator('[data-nav="practice"]').click();
  await routing.page.locator('#level-filter').selectOption('全部');
  await routing.page.locator('#search-filter').fill(requestedId);
  await routing.page.locator(`[data-question="${requestedId}"] strong`).click();
  assert.equal(await routing.page.locator('#modal').evaluate(dialog => dialog.open), false);
  assert.equal(await routing.page.locator('#question-title').innerText(), requestedPrompt);
  await routing.page.locator('[data-nav="practice"]').click();
  await routing.page.locator('#level-filter').selectOption('全部');
  await routing.page.locator('#search-filter').fill('T9-E10');
  await routing.page.locator('[data-question="T9-E10"]').click();
  await routing.page.locator('#continue-old').click();
  assert.equal(await routing.page.locator('#question-title').innerText(), requestedPrompt);
  await routing.context.close();
  report.checks.push('关联题卡标题与实际题一致、点击子元素定位正确、有旧轮次时显示新旧题号、取消保留草稿、打开目标题及同题续做');

  const illustrated = await newPage(390, 900);
  const illustratedIds = await illustrated.page.evaluate(() => window.SPRINT_BANK.questions.filter(question => question.visual_pages?.length).map(question => question.id));
  assert.equal(illustratedIds.length, 8);
  for (const identifier of illustratedIds) {
    await seedSession(illustrated.page, [identifier]);
    await illustrated.page.waitForFunction(() => [...document.querySelectorAll('.question-figure img')].length > 0 && [...document.querySelectorAll('.question-figure img')].every(image => image.complete && image.naturalWidth > 0));
    assert.ok(await illustrated.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (identifier === 'T9-E10') await illustrated.page.screenshot({path:path.join(artifacts, 'original-figure-question.png'), fullPage:true});
    await answerCorrectly(illustrated.page);
    const attempt = await illustrated.page.evaluate(identifier => JSON.parse(localStorage.getItem('sdsc5001-playground-friend-20261205-v1')).attempts[identifier], identifier);
    assert.equal(attempt.firstCorrect, true);
  }
  await illustrated.context.close();
  report.checks.push('8道原图题面加载、390px无溢出、题内图片不被误记为查阅辅助');

  const complete = await newPage();
  const ids = await complete.page.evaluate(() => window.SPRINT_BANK.questions.map(question => question.id));
  await seedSession(complete.page, ids);
  const finish = await complete.page.evaluate(() => {
    const key = 'sdsc5001-playground-friend-20261205-v1';
    for (let index = 0; index < window.SPRINT_BANK.questions.length; index += 1) {
      const state = JSON.parse(localStorage.getItem(key));
      const id = state.session.ids[state.session.cursor];
      const question = window.SPRINT_BANK.questions.find(item => item.id === id);
      if (question.type === 'choice') document.querySelector(`[data-option="${question.answer}"]`).click();
      else {
        const input = document.querySelector('#numeric-input');
        input.value = String(question.answer);
        input.dispatchEvent(new Event('input', {bubbles: true}));
      }
      document.querySelector('[data-action="submit-answer"]').click();
      const after = JSON.parse(localStorage.getItem(key));
      if (after.attempts[id].lastStatus !== 'correct') throw new Error(`grading failed: ${id}`);
      document.querySelector('[data-action="next-question"]').click();
    }
    return JSON.parse(localStorage.getItem(key));
  });
  assert.equal(Object.keys(finish.attempts).length, 671);
  assert.equal(finish.history.length, 671);
  assert.equal(finish.xp, await complete.page.evaluate(() => window.SPRINT_BANK.questions.reduce((sum, question) => sum + ({基础: 10, 中级: 20, 困难: 30}[question.level]), 0)));
  assert.equal(finish.session.cursor, 671);
  assert.ok(await complete.page.locator('.results').isVisible());
  await complete.page.locator('[data-nav="progress"]').click();
  assert.equal(await complete.page.locator('.achievement.earned').count(), 6);
  await complete.page.screenshot({path: path.join(artifacts, 'synthetic-complete.png'), fullPage: true});
  await complete.context.close();
  report.checks.push('隔离上下文逐题提交全部671题，全部正确分支、完成页、按难度核算XP与六项里程碑');
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  report.pageErrors = errors;
  report.externalRequests = external;
  report.status = 'passed';
  fs.writeFileSync(path.join(artifacts, 'browser-audit.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); });
