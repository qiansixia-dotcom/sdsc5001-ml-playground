(() => {
  'use strict';
  let controller;
  function dispose() { controller?.abort(); }
  function render({main, bank, escapeHtml: esc, storageKey, notify, initialType = 'all'}) {
    dispose();
    controller = new AbortController();
    const signal = controller.signal;
    const questions = window.EXAM_BANK.questions;
    const byId = new Map(questions.map(question => [question.id, question]));
    const key = `${storageKey}-exam-v1`;
    const empty = () => ({version: 1, records: {}, history: []});
    function sanitize(payload) {
      if (!payload || payload.version !== 1 || !payload.records || typeof payload.records !== 'object' || Array.isArray(payload.records)) throw new Error('不是支持的专项记录格式');
      const cleaned = empty();
      for (const question of questions) {
        const raw = payload.records[question.id];
        if (!raw || typeof raw !== 'object') continue;
        const partCount = question.parts?.length || 0;
        const record = {
          sketch: window.DrawingPractice.clean(raw.sketch),
          drafts: Array.from({length: partCount}, (_, index) => typeof raw.drafts?.[index] === 'string' ? raw.drafts[index].slice(0, 10000) : ''),
          rationale: typeof raw.rationale === 'string' ? raw.rationale.slice(0, 10000) : '',
          choice: typeof raw.choice === 'boolean' ? raw.choice : null,
          revealed: raw.revealed === true,
          assisted: raw.assisted === true,
          submitted: raw.submitted === true,
          marks: Array.from({length: partCount}, (_, index) => Number.isInteger(raw.marks?.[index]) && raw.marks[index] >= 0 && raw.marks[index] <= question.parts[index].points ? raw.marks[index] : null)
        };
        if (question.type === 'boolean') {
          record.submitted = record.submitted && record.choice !== null;
          record.correct = record.submitted && record.choice === question.answer;
        } else record.submitted = record.submitted && record.drafts.every(draft => draft.trim());
        if (record.submitted) record.revealed = true;
        if (!record.submitted) record.marks = Array(partCount).fill(null);
        cleaned.records[question.id] = record;
      }
      cleaned.history = (Array.isArray(payload.history) ? payload.history : []).filter(event => event && byId.has(event.id) && typeof event.date === 'string').slice(-5000).map(event => ({id: event.id, date: event.date.slice(0, 50)}));
      return cleaned;
    }
    let state = empty();
    let blocked = false;
    let storageError = '';
    try {
      const saved = localStorage.getItem(key);
      if (saved) state = sanitize(JSON.parse(saved));
    } catch {
      blocked = true;
      storageError = '专项记录读取失败。为避免覆盖旧数据，本次不自动写入；可导出当前草稿备份，修复或导入有效记录后再保存。';
    }
    let filters = {focus: 'all', type: ['boolean', 'written', 'drawing'].includes(initialType) ? initialType : 'all', module: 'all', level: 'all', status: 'all', search: ''};
    let practicing = ['boolean', 'written', 'drawing'].includes(initialType);
    let finished = false;
    let selected = questions[0].id;
    const recordFor = question => state.records[question.id] || {drafts: [], rationale: '', choice: null, submitted: false, revealed: false, assisted: false, marks: []};
    function persist() {
      if (blocked) return false;
      try {
        localStorage.setItem(key, JSON.stringify(state));
        storageError = '';
        return true;
      } catch {
        storageError = '浏览器未能保存专项进度，请先导出备份，不要关闭页面。';
        notify(storageError);
        return false;
      }
    }
    function recordStatus(question) {
      const record = recordFor(question);
      if (record.submitted) {
        if (question.type !== 'boolean') return record.marks.length === question.parts.length && record.marks.every(Number.isInteger) ? '已自评（非自动评分）' : '已提交 · 待自评';
        return record.correct ? record.assisted ? '辅助答对' : '判断正确' : '判断错误 · 待复盘';
      }
      if (record.revealed) return '已看参考 · 未提交';
      return record.sketch?.length || record.rationale?.trim() || record.drafts?.some(draft => draft.trim()) || record.choice !== null ? '草稿' : '未作答';
    }
    function candidates() {
      return questions.filter(question => {
        const record = recordFor(question);
        const status = filters.status === 'all' || (filters.status === 'unsubmitted' ? !record.submitted : filters.status === 'submitted' ? record.submitted : question.type === 'boolean' && record.submitted && (!record.correct || record.assisted));
        return (filters.focus !== 'comparison' || Boolean(question.comparison)) && (filters.type === 'all' || question.type === filters.type) && (filters.module === 'all' || question.module === Number(filters.module)) && (filters.level === 'all' || question.level === filters.level) && status && `${question.id} ${question.concept} ${question.comparison?.left || ''} ${question.comparison?.right || ''} ${question.statement || question.prompt}`.toLowerCase().includes(filters.search.toLowerCase());
      });
    }
    const categories = [
      ['boolean', '判断题', '选择正确或错误，提交后看条件与易错点'],
      ['written', '综合大题', '计算、推导与解释，按三问评分点自评'],
      ['drawing', '画图题', '手绘曲线、分区与结构，再对照参考图']
    ];
    function categoryMarkup() {
      return '<section class="exam-categories content-card" aria-label="按题型分类练习"><div class="exam-category-heading"><h2>先选一种题型</h2><button type="button" class="text-button" data-exam-category="all" aria-pressed="' + (filters.type === 'all') + '">查看全部题型</button></div><div class="exam-category-grid">' + categories.map(([type, title, description]) => {
        const categoryPool = questions.filter(question => question.type === type && (filters.focus !== 'comparison' || question.comparison));
        const total = categoryPool.length;
        const submitted = categoryPool.filter(question => recordFor(question).submitted).length;
        return `<button type="button" class="exam-category" data-exam-category="${type}" aria-pressed="${filters.type === type}"><span class="exam-category-title">${title}<b>${total}题</b></span><span>${description}</span><small>已提交 ${submitted}/${total} · 点击进入逐题练习</small></button>`;
      }).join('') + '</div></section>';
    }
    const totals = Object.fromEntries(categories.map(([type]) => [type, questions.filter(question => question.type === type).length]));
    function comparisonMarkup(comparison) {
      return `<section class="exam-comparison"><h3>并排对照：到底差在哪里？</h3><div class="exam-comparison-table"><table><caption>${esc(comparison.left)} 与 ${esc(comparison.right)}</caption><thead><tr><th scope="col">比较维度</th><th scope="col">${esc(comparison.left)}</th><th scope="col">${esc(comparison.right)}</th></tr></thead><tbody>${comparison.rows.map(([dimension, left, right]) => `<tr><th scope="row">${esc(dimension)}</th><td>${esc(left)}</td><td>${esc(right)}</td></tr>`).join('')}</tbody></table></div><p><b>一句话抓区别：</b>${esc(comparison.takeaway)}</p><p><b>生活类比：</b>${esc(comparison.analogy)}</p><p class="learning-note">对照表为依据所列课件整理；题设数值、图形与评分点为自编，不是官方考题或完整课件覆盖证明。</p></section>`;
    }
    const options = (rows, value) => rows.map(([id, label]) => `<option value="${id}" ${String(id) === String(value) ? 'selected' : ''}>${esc(label)}</option>`).join('');
    function practiceMarkup(pool, question, record) {
      const title = categories.find(category => category[0] === filters.type)?.[1] || '专项练习';
      const index = pool.findIndex(item => item.id === selected);
      const submitted = pool.filter(item => recordFor(item).submitted).length;
      const toolbar = '<button class="button secondary small" data-exam-overview>返回题型与题目列表</button>';
      if (finished) {
        const judged = pool.filter(item => item.type === 'boolean' && recordFor(item).submitted);
        const correct = judged.filter(item => recordFor(item).correct && !recordFor(item).assisted).length;
        return '<section class="content-card exam-session-summary"><h1>' + title + ' · 本轮已浏览完</h1><p>已提交 ' + submitted + '/' + pool.length + ' 题；未提交的题目不计作答。</p>' + (filters.type === 'boolean' ? '<p>独立判断正确 ' + correct + '/' + judged.length + ' 道已提交题（查阅辅助不计独立答对）。</p>' : '<p>综合与画图题按参考步骤自行评分，不进行自动判卷。</p>') + '<div class="exam-actions"><button class="button" data-exam-revisit>返回第一题复习</button>' + toolbar + '</div></section>';
      }
      return '<section class="content-card exam-session-header"><div class="exam-category-heading"><h1>' + title + '练习</h1>' + toolbar + '</div><p>全部章节 · 全部难度 · 共 ' + pool.length + ' 题，一题一题作答。</p><p role="status">第 ' + (index + 1) + ' / ' + pool.length + ' 题 · 已提交 ' + submitted + ' 题</p><progress aria-label="本题型提交进度" max="' + pool.length + '" value="' + submitted + '"></progress></section><section id="exam-workspace" class="exam-workspace content-card" tabindex="-1">' + (question ? questionMarkup(question, record) : '<h2>暂无题目</h2>') + '</section>';
    }
    function draw() {
      const pool = candidates();
      if (!pool.some(question => question.id === selected)) selected = pool[0]?.id || '';
      const question = byId.get(selected);
      const record = question ? recordFor(question) : null;
      if (practicing) {
        main.innerHTML = practiceMarkup(pool, question, record);
        if (storageError) main.insertAdjacentHTML('afterbegin', '<p class="exam-warning" role="alert">' + esc(storageError) + '</p>');
        if (!finished && question?.type === 'drawing') window.DrawingPractice.mount(main, record, sketch => { writeRecord(question).sketch = sketch; persist(); showSaveStatus(); }, signal);
        if (!finished) {
          const actions = main.querySelector('.exam-actions');
          if (actions) actions.insertAdjacentHTML('afterbegin', '<button class="button secondary" data-exam-previous ' + (pool[0]?.id === selected ? 'disabled' : '') + '>上一题</button>');
          const next = main.querySelector('[data-exam-next]');
          if (next) next.textContent = selected === pool[pool.length - 1]?.id ? '结束本轮并查看小结' : record?.submitted || record?.revealed ? '下一题' : '跳过，稍后再做';
        }
        return;
      }
      const counts = {drawing: questions.filter(item => item.type === 'drawing' && recordFor(item).submitted).length, boolean: questions.filter(item => item.type === 'boolean' && recordFor(item).submitted).length, written: questions.filter(item => item.type === 'written' && recordFor(item).submitted).length};
      const storageNote = storageError || '专项草稿与记录独立保存在本浏览器，不改动原663题的成绩、错题、收藏或XP。';
      main.innerHTML = `<section class="exam-intro content-card"><div class="section-eyebrow">EXAM WRITING PRACTICE</div><h1>判断、大题与画图</h1><p>不仅选对答案，还要说明条件、写出过程、识别结论边界。</p><div class="exam-totals"><span><b>${totals.boolean}</b> 道判断辨析</span><span><b>${totals.written}</b> 道三问综合题</span><span><b>${totals.drawing}</b> 道画图题</span><span><b>9</b> 个模块 · 三级难度</span><span>已提交：判断 ${counts.boolean}/${totals.boolean} · 大题 ${counts.written}/${totals.written} · 画图 ${counts.drawing}/${totals.drawing}</span></div><p class="learning-note">共${questions.length}道课件知识改编专项练习，其中${questions.filter(item => item.comparison).length}道为对比训练（本次新增36道），非官方真题。大题每道10分，参考评分点为自编；自由文本不自动判分，不计XP或课程掌握度。基础/中级优先复习与困难进阶均为本网站建议，不代表老师划重点。</p><p id="exam-storage-status" role="status" class="${storageError ? 'exam-warning' : 'learning-note'}">${esc(storageNote)}</p><div class="exam-tools"><button class="button secondary small" data-exam-export>导出专项备份</button><button class="button secondary small" data-exam-import>导入专项备份</button><button class="text-button" data-exam-reset>清空专项记录</button></div></section>${categoryMarkup()}<section class="exam-comparison-entry content-card"><h2>容易混淆？专门练对比</h2><p>本次按九章补充18道判断、9道综合、9道画图；练假设、公式、参数方向和适用边界，不只是背方法名称。不是全课件覆盖证明。</p><label>训练重点<select data-exam-filter="focus">${options([['all', '全部练习'], ['comparison', '只练对比题（36题）']], filters.focus)}</select></label><p>可与上方三类题型及下方章节、难度筛选叠加；想看全部时把训练重点切回“全部练习”。</p></section><section class="exam-filters content-card" aria-label="专项题目筛选"><label>题型<select data-exam-filter="type">${options([['all', '全部题型'], ['boolean', '判断题'], ['written', '综合大题'], ['drawing', '画图题']], filters.type)}</select></label><label>模块<select data-exam-filter="module">${options([['all', '全部九讲'], ...bank.modules.map(module => [module.id, `T${module.id} ${module.name}`])], filters.module)}</select></label><label>难度<select data-exam-filter="level">${options([['all', '全部难度'], ...['基础', '中级', '困难'].map(level => [level, level])], filters.level)}</select></label><label>记录<select data-exam-filter="status">${options([['all', '全部状态'], ['unsubmitted', '尚未提交'], ['submitted', '已提交'], ['review', '判断待复盘（含辅助）']], filters.status)}</select></label><label>查找题目<input id="exam-search" type="search" placeholder="题号或知识点" value="${esc(filters.search)}"></label></section><p class="learning-note" role="status">${filters.type === 'all' ? '全部题型（可点击上方分类单独练习）' : categories.find(category => category[0] === filters.type)?.[1]} · ${filters.focus === 'comparison' ? '对比专项 · ' : ''}当前筛选 ${pool.length} 题；左侧题号与右侧题目一一对应，不对新题做变式去重。</p><div class="exam-layout"><nav class="exam-index content-card" aria-label="专项题目目录">${pool.length ? pool.map(item => `<button data-exam-select="${item.id}" aria-current="${item.id === selected ? 'true' : 'false'}"><span>${item.id} · ${item.type === 'boolean' ? '判断' : item.type === 'drawing' ? '画图' : '大题'} · ${item.level}</span><b>${esc(item.title)}</b><small>${esc(recordStatus(item))}</small></button>`).join('') : '<p>没有匹配的题目，请调整筛选条件。</p>'}</nav><section id="exam-workspace" class="exam-workspace content-card" tabindex="-1">${question ? questionMarkup(question, record) : '<h2>当前没有匹配题目</h2>'}</section></div>`;
      if (question?.type === 'drawing') window.DrawingPractice.mount(main, record, sketch => { writeRecord(question).sketch = sketch; persist(); showSaveStatus(); }, signal);
    }
    function sourceMarkup(question, record) {
      return `<details class="exam-sources" data-exam-source><summary>查看出题依据：Topic ${question.module} · 第${question.pages.join('、')}张（含封面）</summary><p><b>原课件：</b>${esc(bank.decks[question.module].filename)}</p><p>题目及数字为自编；以下原页提供方法与定义依据，不保证存在整道题原文。提交前查看将记为辅助，不删除草稿。</p>${question.pages.map(page => {
        const slide = bank.sources[question.module][page];
        return `<details><summary>第${page}张 · ${esc(slide.title)}</summary><h4>中文译文与译注</h4><pre>${esc(slide.text)}</pre><h4>原文提取</h4><pre>${esc(slide.original_text || '本页需核对原图。')}</pre></details>`;
      }).join('')}<a class="button secondary small" href="${esc(bank.decks[question.module].href)}" target="_blank" rel="noopener">打开原PPT</a></details>`;
    }
    function questionMarkup(question, record) {
      const feedbackVisible = record.submitted || record.revealed;
      const header = `<div class="section-eyebrow">${question.id} · TOPIC ${question.module} · ${question.level} · ${question.type === 'boolean' ? '判断辨析' : question.type === 'drawing' ? '画图题 · 10分' : '综合大题 · 10分'}</div><h2>${esc(question.title)}</h2>${question.comparison ? '<span class="exam-comparison-badge">对比题 · 练区别与边界</span>' : ''}<p class="exam-priority">复习建议：${question.level === '困难' ? '进阶辨析与推导' : '优先巩固核心概念与计算'}（非官方权重）</p><p class="exam-question">${esc(question.statement || question.prompt)}</p>`;
      let work;
      if (question.type === 'boolean') work = `<fieldset class="exam-choices" ${record.submitted ? 'disabled' : ''}><legend>选择正确 / 错误即可，无需填写理由</legend>${[[true, '正确'], [false, '错误']].map(([value, label]) => `<label><input type="radio" name="exam-choice" value="${value}" ${record.choice === value ? 'checked' : ''}> ${label}</label>`).join('')}</fieldset>`;
      else work = question.parts.map((part, index) => `<section class="exam-part"><h3>第${index + 1}问 · ${part.points}分</h3><p>${esc(part.ask)}</p><label class="exam-answer-label">我的步骤与结论<textarea data-exam-draft="${index}" maxlength="10000" rows="5" ${record.submitted ? 'readonly' : ''} placeholder="写出用到的公式、代入步骤与结论；不必照抄参考答案。">${esc(record.drafts[index] || '')}</textarea></label></section>`).join('');
      const buttons = `<div class="exam-actions">${record.submitted ? '<button class="button secondary" data-exam-retry>重新练习本题</button>' : '<button class="button" data-exam-submit>提交作答并查看解析</button><button class="button secondary" data-exam-reveal>只看参考（不记作答）</button>'}<button class="button secondary" data-exam-next>下一题</button></div><p id="exam-message" class="exam-warning" role="alert"></p>`;
      let feedback = '';
      if (feedbackVisible && question.type === 'boolean') feedback = `<section class="exam-feedback"><h3>${record.submitted ? record.correct ? '判断正确' : '判断错误，先看错在哪里' : '参考答案（尚未提交）'}：原命题${question.answer ? '正确' : '错误'}</h3><p><b>为什么：</b>${esc(question.reason)}</p><p><b>准确说法 / 条件：</b>${esc(question.correction)}</p><p><b>白话类比：</b>${esc(question.analogy)}</p><p class="learning-note">程序仅核对“对/错”选择；理由是否充分请对照上述说明自查。类比用于理解，不替代正式定义。${record.assisted ? '本次已查阅参考，标记为辅助。' : ''}</p></section>`;
      if (feedbackVisible && question.type !== 'boolean') {
        const complete = record.submitted && question.parts.every((part, index) => Number.isInteger(record.marks[index]));
        const score = complete ? record.marks.reduce((sum, mark) => sum + mark, 0) : null;
        feedback = `<section class="exam-feedback"><h3>参考步骤与评分要点</h3><p>这是自评，不是自动判卷；表达不同但论证等价也可得分。按实际写出的步骤给分，不因看过答案自动记为会做。</p>${question.parts.map((part, index) => `<article class="exam-model"><h4>第${index + 1}问 · ${part.points}分</h4><p><b>参考步骤：</b>${esc(part.answer)}</p><p><b>得分要点：</b>${esc(part.criterion)}</p><p><b>常见失分：</b>${esc(part.pitfall)}</p>${record.submitted ? `<label>本问自评（0–${part.points}分）<select data-exam-mark="${index}"><option value="">尚未自评</option>${Array.from({length: part.points + 1}, (_, mark) => `<option value="${mark}" ${record.marks[index] === mark ? 'selected' : ''}>${mark}分</option>`).join('')}</select></label>` : ''}</article>`).join('')}<p id="exam-self-score" role="status">${score !== null ? `自评合计：${score}/10（非自动评分，不计XP）` : record.submitted ? '逐问自评后显示合计，尚未评分不记作0分。' : '仅查阅参考，不产生提交记录或分数；返回重做前请先尝试独立写出步骤。'}</p></section>`;
      }
      return header + (question.type === 'drawing' ? window.DrawingPractice.markup(record, feedbackVisible, question.diagram, esc) : '') + work + buttons + feedback + (feedbackVisible && question.comparison ? comparisonMarkup(question.comparison) : '') + sourceMarkup(question, record);
    }
    function writeRecord(question) {
      if (!state.records[question.id]) state.records[question.id] = {drafts: Array(question.parts?.length || 0).fill(''), sketch: [], rationale: '', choice: null, marks: Array(question.parts?.length || 0).fill(null), submitted: false, revealed: false, assisted: false};
      return state.records[question.id];
    }
    function exportRecords() {
      const blob = new Blob([JSON.stringify({app: 'sdsc5001-exam-practice', exported: new Date().toISOString(), state}, null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `SDSC5001-判断大题-学习记录-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    function showSaveStatus() {
      const element = main.querySelector('#exam-storage-status');
      if (element) { element.textContent = storageError || '专项草稿已保存到本浏览器；与原663题记录分开。'; element.classList.toggle('exam-warning', Boolean(storageError)); }
    }
    main.addEventListener('input', event => {
      const target = event.target;
      if (target.id === 'exam-search') {
        if (event.isComposing) return;
        const caret = target.selectionStart;
        filters.search = target.value;
        draw();
        const input = main.querySelector('#exam-search');
        input.focus();
        input.setSelectionRange(caret, caret);
        return;
      }
      const question = byId.get(selected);
      if (!question || recordFor(question).submitted) return;
      const record = writeRecord(question);
      if (target.id === 'exam-rationale') record.rationale = target.value;
      else if (target.hasAttribute('data-exam-draft')) record.drafts[Number(target.dataset.examDraft)] = target.value;
      else return;
      persist();
      showSaveStatus();
    }, {signal});
    main.addEventListener('compositionend', event => { if (event.target.id === 'exam-search') event.target.dispatchEvent(new Event('input', {bubbles: true})); }, {signal});
    main.addEventListener('change', event => {
      const target = event.target;
      if (target.dataset.examFilter) { filters[target.dataset.examFilter] = target.value; draw(); return; }
      const question = byId.get(selected);
      if (!question) return;
      const record = writeRecord(question);
      if (target.name === 'exam-choice' && !record.submitted) record.choice = target.value === 'true';
      else if (target.hasAttribute('data-exam-mark') && record.submitted) {
        const index = Number(target.dataset.examMark);
        record.marks[index] = target.value === '' ? null : Number(target.value);
        persist();
        draw();
        return;
      } else return;
      persist();
      showSaveStatus();
    }, {signal});
    main.addEventListener('toggle', event => {
      if (!event.target.matches?.('[data-exam-source]') || !event.target.open) return;
      const question = byId.get(selected);
      if (question && !recordFor(question).submitted) { writeRecord(question).assisted = true; persist(); showSaveStatus(); }
    }, {capture: true, signal});
    main.addEventListener('click', async event => {
      const button = event.target.closest('[data-exam-overview],[data-exam-previous],[data-exam-revisit],[data-exam-category],[data-exam-select],[data-exam-submit],[data-exam-reveal],[data-exam-next],[data-exam-retry],[data-exam-export],[data-exam-import],[data-exam-reset]');
      if (!button) return;
      if (button.hasAttribute('data-exam-category')) {
        filters = {focus: 'all', type: button.dataset.examCategory, module: 'all', level: 'all', status: 'all', search: ''};
        practicing = filters.type !== 'all';
        finished = false;
        selected = '';
        draw();
        main.querySelector('#exam-workspace, [data-exam-category="all"]')?.focus({preventScroll: true});
        main.scrollIntoView({block: 'start'});
        return;
      }
      if (button.hasAttribute('data-exam-overview')) { practicing = false; finished = false; draw(); main.querySelector('[data-exam-category="' + filters.type + '"]')?.focus({preventScroll: true}); return; }
      if (button.hasAttribute('data-exam-revisit')) { finished = false; selected = candidates()[0]?.id || ''; draw(); return; }
      if (button.hasAttribute('data-exam-previous')) {
        const pool = candidates();
        const index = pool.findIndex(item => item.id === selected);
        if (index > 0) selected = pool[index - 1].id;
        draw();
        return;
      }
      if (button.hasAttribute('data-exam-export')) { exportRecords(); return; }
      if (button.hasAttribute('data-exam-import')) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = async () => {
          try {
            const file = input.files[0];
            if (!file) return;
            if (file.size > 10000000) throw new Error('备份文件过大');
            const payload = JSON.parse(await file.text());
            if (payload.app !== 'sdsc5001-exam-practice') throw new Error('请选择判断与大题专项备份，不是原题库备份');
            const imported = sanitize(payload.state);
            if (!window.confirm('导入将替换当前专项草稿与记录；不改变原663题记录。建议先导出备份。是否继续？')) return;
            state = imported;
            blocked = false;
            persist();
            draw();
          } catch (error) { notify(`未导入：${error.message}`); }
        };
        input.click();
        return;
      }
      if (button.hasAttribute('data-exam-reset')) {
        if (!window.confirm('只清空判断与大题专项记录（含草稿和自评），不可撤回；不清除原663题成绩。建议先导出备份。确定？')) return;
        state = empty(); blocked = false; persist(); draw(); return;
      }
      if (button.dataset.examSelect) { selected = button.dataset.examSelect; draw(); main.querySelector('#exam-workspace').focus({preventScroll: true}); return; }
      const question = byId.get(selected);
      if (!question) return;
      const record = writeRecord(question);
      if (button.hasAttribute('data-exam-next')) {
        const pool = candidates();
        const index = pool.findIndex(item => item.id === selected);
        if (index === pool.length - 1) { if (practicing) { finished = true; draw(); } else notify('已是当前筛选的最后一题，可切换模块或难度。'); return; }
        selected = pool[index + 1].id;
      } else if (button.hasAttribute('data-exam-retry')) {
        if (!window.confirm('清除本题当前草稿、答案与自评，保留专项提交次数；原题库不受影响。是否重新练习？')) return;
        delete state.records[question.id];
      } else if (button.hasAttribute('data-exam-reveal')) {
        record.revealed = true;
        record.assisted = true;
      } else if (button.hasAttribute('data-exam-submit') && !record.submitted) {
        const valid = question.type === 'boolean' ? record.choice !== null : record.drafts.length === question.parts.length && record.drafts.every(draft => draft.trim());
        if (valid && question.type === 'drawing' && !record.sketch?.length) { main.querySelector('#exam-message').textContent = '请先在画板上作图；如在纸上作图，请在第一问注明“纸上作图”，再查看参考自评。'; if (!record.drafts[0].includes('纸上作图')) return; }
        if (!valid) { main.querySelector('#exam-message').textContent = question.type === 'boolean' ? '请先选择正确或错误；不需要填写理由。' : '请先在每一问写下步骤或想法；不会时可只看参考，不记作答。'; return; }
        record.submitted = true;
        record.revealed = true;
        if (question.type === 'boolean') record.correct = record.choice === question.answer;
        state.history.push({id: question.id, date: new Date().toISOString()});
        if (state.history.length > 5000) state.history.shift();
      }
      persist();
      draw();
    }, {signal});
    main.addEventListener('keydown', event => {
      if (!practicing || finished || event.key !== 'Enter' || event.repeat || ['TEXTAREA', 'INPUT', 'BUTTON', 'SELECT', 'SUMMARY', 'A', 'CANVAS'].includes(event.target.tagName) || event.target.isContentEditable) return;
      const record = recordFor(byId.get(selected));
      const button = main.querySelector(record.submitted || record.revealed ? '[data-exam-next]' : '[data-exam-submit]');
      if (button) { event.preventDefault(); button.click(); }
    }, {signal});
    draw();
  }
  window.ExamPractice = {render, dispose};
})();
