(() => {
  'use strict';
  const bank = window.ASSIGNMENT_BANK;
  const byId = new Map(bank.questions.map(question => [question.id, question]));
  function cleanState(value) {
    if (!value || value.version !== 1 || !value.records || typeof value.records !== 'object' || Array.isArray(value.records)) throw new Error('不是有效的 Assignment 备份');
    const records = {};
    for (const [id, record] of Object.entries(value.records)) {
      const question = byId.get(id);
      if (!question || !record || typeof record !== 'object') continue;
      const drafts = question.parts.map((part, index) => typeof record.drafts?.[index] === 'string' ? record.drafts[index].slice(0, 20000) : '');
      const submitted = record.submitted === true && drafts.every(text => text.trim());
      const strokes = Array.isArray(record.strokes) ? record.strokes.slice(0, 200).filter(Array.isArray).map(stroke => stroke.slice(0, 1000).filter(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)).map(point => point.map(coordinate => Math.max(0, Math.min(1, coordinate))))).filter(stroke => stroke.length > 1) : [];
      records[id] = {drafts, submitted, assisted: record.assisted === true, revealed: record.revealed === true, reviewed: question.parts.map((part, index) => submitted && record.reviewed?.[index] === true), strokes};
    }
    return {version: 1, records};
  }
  function numericMatches(text, part) {
    const trimmed = text.trim();
    if (!trimmed || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(trimmed)) return false;
    const value = Number(trimmed);
    const tolerance = Math.max(Math.abs(part.answer) * (part.tolerance ?? 0.0001), 1e-108);
    return Number.isFinite(value) && Math.abs(value - part.answer) <= tolerance;
  }
  function render({main, escapeHtml, storageKey, notify}) {
    const key = `${storageKey}-assignments-v1`;
    let state = {version: 1, records: {}};
    let storageWarning = '';
    let blocked = false;
    try {
      const stored = localStorage.getItem(key);
      if (stored) state = cleanState(JSON.parse(stored));
    } catch {
      blocked = true;
      storageWarning = '原有作业记录无法读取，已停止覆盖保存。请先下载原始记录排查；此时的新输入仅保留在当前页面内存中，离开前请导出备份。';
    }
    let assignment = 1;
    let selected = 'A1-Q1';
    let search = '';
    let filter = 'all';
    let cleanupDrawing = () => {};
    let disposed = false;
    const sourceBank = window.ASSIGNMENT_SOURCES || {assignments: {}};
    const emptyRecord = question => ({drafts: question.parts.map(() => ''), submitted: false, revealed: false, assisted: false, reviewed: question.parts.map(() => false), strokes: []});
    const recordFor = question => state.records[question.id] || emptyRecord(question);
    function save() {
      if (blocked) return false;
      try {
        localStorage.setItem(key, JSON.stringify(state));
        storageWarning = '';
        return true;
      } catch {
        storageWarning = '浏览器保存失败。请导出当前作业备份后再关闭页面。';
        notify(storageWarning);
        return false;
      }
    }
    function recordChanged(question, change) {
      const record = state.records[question.id] || emptyRecord(question);
      change(record);
      state.records[question.id] = record;
      save();
    }
    function matchingQuestions() {
      return bank.questions.filter(question => question.assignment === assignment && `${question.title} ${question.topic} ${question.prompt} ${question.id}`.toLowerCase().includes(search.toLowerCase()) && (filter === 'all' || (filter === 'submitted' ? recordFor(question).submitted : !recordFor(question).submitted)));
    }
    function sourceMarkup(question, record) {
      const source = sourceBank.assignments[question.assignment];
      if (!source) return '<p class="assignment-banner">本地原题资料尚未导入；以下题目为已核对的中文题意整理，不声称是原文逐字转录。</p>';
      const original = source.questions?.[question.number];
      return `<details class="assignment-source"><summary>原题溯源 · ${escapeHtml(source.originalName)}</summary><p>来源：找回的原始作业 DOCX，Q${question.number}。下方为本地提取的原文快照；图片、上下标和复杂公式仍以原文件为准。</p>${original ? `<pre>${escapeHtml(original)}</pre>` : '<p>本题原文提取待补，请查看原题文件。</p>'}<a href="${escapeHtml(source.originalUrl)}" download>下载原题 DOCX</a>${record.revealed || record.submitted ? `<a href="${escapeHtml(source.solutionUrl)}" target="_blank" rel="noopener">打开历史解答 PDF（非新提供的 Solutions 文件）</a><p>历史文件：${escapeHtml(source.solutionName)}。${question.assignment === 3 ? '此PDF仅4题，漏原题Q4最大间隔图；其Q4对应原题Q5。' : '其中的模拟、训练测试划分与结果只代表该版本。'}</p>` : '<p>历史答案文件入口在提交或主动查看参考后开放。</p>'}<p>指定文件 Assignment ${question.assignment} Solutions.pdf：尚未找到，未冒充已导入。</p></details>`;
    }
    function questionMarkup(question) {
      if (!question) return '<div class="assignment-question assignment-empty">没有匹配题目，请清除搜索或切换状态。</div>';
      const record = recordFor(question);
      const showReference = record.revealed || record.submitted;
      const table = question.table ? `<div class="assignment-table"><table><caption>原题数据表（学习整理）</caption><thead><tr>${question.table.headers.map(header => `<th scope="col">${escapeHtml(header)}</th>`).join('')}</tr></thead><tbody>${question.table.rows.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(String(cell))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
      return `<article class="assignment-question" aria-labelledby="assignment-question-title"><span class="assignment-eyebrow">ASSIGNMENT ${question.assignment} / QUESTION ${question.number} · ${escapeHtml(question.topic)}</span><h2 id="assignment-question-title">${escapeHtml(question.title)}</h2><p>${escapeHtml(question.prompt)}</p>${table}<div class="assignment-status" data-assignment-status>${statusText(record)}</div><div class="assignment-parts">${question.parts.map((part, index) => `<label class="assignment-part" for="assignment-draft-${index}"><strong>${escapeHtml(part.label)} ${escapeHtml(part.prompt)}</strong>${part.kind === 'numeric' ? `<input type="text" id="assignment-draft-${index}" inputmode="decimal" data-assignment-draft="${index}" autocomplete="off" value="${escapeHtml(record.drafts[index])}" placeholder="输入数值，可用科学计数法；不是百分数">` : `<textarea id="assignment-draft-${index}" data-assignment-draft="${index}" placeholder="先写你的计算、解释、代码思路或复现结论；不会自动评分">${escapeHtml(record.drafts[index])}</textarea>`}${record.submitted && part.kind === 'numeric' ? `<span class="assignment-feedback ${numericMatches(record.drafts[index], part) ? 'correct' : 'incorrect'}" data-assignment-numeric-result>${numericMatches(record.drafts[index], part) ? '✓ 此数值在容差范围内。' : '请核对数值、单位或小数格式。'}仅核对本小问数值，不代表整题掌握。</span>` : ''}</label>`).join('')}</div>${question.drawing ? '<div class="assignment-sketch"><p>草绘板：支持鼠标或触摸，草图只保存在作业记录中；文字框仍需说明关键点。不自动识别或评分。</p><canvas aria-label="本题草绘板" role="img" tabindex="0"></canvas><button class="button small secondary" data-assignment-clear-drawing>清除本题草图</button></div>' : ''}<details class="assignment-source"><summary>给我一个提示</summary><p>${escapeHtml(question.hint)}</p></details><div class="assignment-actions"><button class="button" data-assignment-submit>提交本题 · 对照讲解</button><button class="button secondary" data-assignment-reveal>先看参考（标记辅助）</button><button class="button secondary" data-assignment-next>下一题</button></div>${showReference ? `<div class="assignment-reference"><h3>参考与自评 · 非官方评分标准</h3><p>数值小问仅核对输入；解释、代码与图形需自行对照，不作自动阅卷、不计 XP、不改变课件练习成绩。</p>${question.parts.map((part, index) => `<section><strong>${escapeHtml(part.label)}</strong><p>${escapeHtml(part.reference)}</p>${record.submitted ? `<label><input type="checkbox" data-assignment-reviewed="${index}" ${record.reviewed[index] ? 'checked' : ''}> 我已对照本问要点（自评，非自动判分）</label>` : ''}</section>`).join('')}</div>` : ''}${sourceMarkup(question, record)}</article>`;
    }
    function statusText(record) {
      return record.submitted ? `已提交 · ${record.assisted ? '参考辅助后作答' : '提交前未打开参考'} · 自评对照 ${record.reviewed.filter(Boolean).length}/${record.reviewed.length}` : record.revealed ? '已看参考 · 未提交，不计完成' : record.drafts.some(text => text.trim()) ? '草稿 · 尚未提交' : '尚未开始 · 先思考，再打开参考';
    }
    function draw() {
      if (disposed) return;
      cleanupDrawing();
      const pool = matchingQuestions();
      if (!pool.some(question => question.id === selected)) selected = pool[0]?.id || '';
      const question = byId.get(selected);
      const submitted = bank.questions.filter(item => recordFor(item).submitted).length;
      main.innerHTML = `<div class="assignment-space"><section class="assignment-hero"><div class="assignment-eyebrow">SDSC5001 · ASSIGNMENT WORKSHOP</div><h1>Assignment 练习</h1><p>把三次作业变成一条独立练习路线。保留原题编号，先写、再核对；计算、作图与实验题各按自己的方式练。</p><p class="assignment-counter">3 次作业 · 21 道主问题 · 已提交 ${submitted}/21 · 仅保存在本浏览器</p></section><div class="assignment-banner">${escapeHtml(bank.notice)}</div><div class="assignment-cards">${bank.assignments.map(item => `<button class="assignment-card" data-assignment-select="${item.id}" aria-pressed="${item.id === assignment}"><small>ASSIGNMENT ${String(item.id).padStart(2, '0')} · ${item.count} 题</small><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.topics)}</span><small>${bank.questions.filter(question => question.assignment === item.id && recordFor(question).submitted).length}/${item.count} 已提交</small></button>`).join('')}</div><div class="assignment-toolbar"><label>搜索<input type="search" data-assignment-search value="${escapeHtml(search)}" placeholder="题号、关键词或主题"></label><label>状态<select data-assignment-filter><option value="all" ${filter === 'all' ? 'selected' : ''}>全部</option><option value="pending" ${filter === 'pending' ? 'selected' : ''}>未提交</option><option value="submitted" ${filter === 'submitted' ? 'selected' : ''}>已提交</option></select></label><button class="button small secondary" data-assignment-export>导出作业备份</button><label class="assignment-file-input">导入备份<input type="file" accept=".json,application/json" data-assignment-import></label></div><div data-assignment-storage>${storageWarning ? `<div class="assignment-storage-warning" role="alert">${escapeHtml(storageWarning)}${blocked ? '<button class="button small secondary" data-assignment-raw>下载原始记录</button>' : ''}</div>` : ''}</div><div class="assignment-layout"><nav class="assignment-list" aria-label="本次作业题目">${pool.map(item => `<button class="assignment-question-button" data-assignment-question="${item.id}" aria-current="${item.id === selected}"><b>Q${item.number} · ${escapeHtml(item.title)}</b><small>${recordFor(item).submitted ? '✓ 已提交' : recordFor(item).revealed ? '已看参考 · 未提交' : recordFor(item).drafts.some(text => text.trim()) ? '有草稿' : '未开始'} · ${item.parts.length} 小问</small></button>`).join('')}</nav>${questionMarkup(question)}</div></div>`;
      if (question?.drawing) setupDrawing(question);
    }
    function refreshStorageWarning() {
      const container = main.querySelector('[data-assignment-storage]');
      if (container && storageWarning) container.innerHTML = `<div class="assignment-storage-warning" role="alert">${escapeHtml(storageWarning)}</div>`;
    }
    function setupDrawing(question) {
      const canvas = main.querySelector('canvas');
      const context = canvas.getContext('2d');
      let active = false;
      let stroke = [];
      function repaint() {
        const bounds = canvas.getBoundingClientRect();
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.max(1, Math.round(bounds.width * ratio));
        canvas.height = Math.max(1, Math.round(bounds.height * ratio));
        context.scale(ratio, ratio);
        context.strokeStyle = '#687a58';
        context.lineWidth = 2;
        context.lineCap = 'round';
        for (const points of [...recordFor(question).strokes, ...(stroke.length ? [stroke] : [])]) {
          context.beginPath();
          points.forEach((point, index) => context[index ? 'lineTo' : 'moveTo'](point[0] * bounds.width, point[1] * bounds.height));
          context.stroke();
        }
      }
      const point = event => {
        const bounds = canvas.getBoundingClientRect();
        return [Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)), Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))];
      };
      canvas.onpointerdown = event => { active = true; stroke = [point(event)]; canvas.setPointerCapture(event.pointerId); };
      canvas.onpointermove = event => { if (active && stroke.length < 1000) { stroke.push(point(event)); repaint(); } };
      const finish = () => {
        if (!active) return;
        active = false;
        if (stroke.length > 1) recordChanged(question, record => {
          record.strokes = [...record.strokes.slice(-199), stroke];
          if (record.submitted) { record.submitted = false; record.assisted = true; record.reviewed = question.parts.map(() => false); }
        });
        stroke = [];
        repaint();
        refreshStorageWarning();
        const status = main.querySelector('[data-assignment-status]');
        if (status) status.textContent = statusText(recordFor(question));
      };
      canvas.onpointerup = finish;
      canvas.onpointercancel = finish;
      window.addEventListener('resize', repaint);
      cleanupDrawing = () => { finish(); window.removeEventListener('resize', repaint); };
      repaint();
    }
    function exportFile(payload, filename) {
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'}));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    function onClick(event) {
      const button = event.target.closest('button');
      if (!button || !main.contains(button)) return;
      const question = byId.get(selected);
      if (button.dataset.assignmentSelect) { assignment = Number(button.dataset.assignmentSelect); selected = ''; draw(); }
      else if (button.dataset.assignmentQuestion) { selected = button.dataset.assignmentQuestion; draw(); }
      else if (button.hasAttribute('data-assignment-submit') && question) {
        if (recordFor(question).drafts.some(text => !text.trim())) { notify('请先填写每个小问，再提交；实验题可以先记录代码与复现思路。'); return; }
        recordChanged(question, record => { record.submitted = true; });
        draw();
      } else if (button.hasAttribute('data-assignment-reveal') && question) {
        recordChanged(question, record => { if (!record.submitted) record.assisted = true; record.revealed = true; });
        draw();
      } else if (button.hasAttribute('data-assignment-next')) {
        const pool = matchingQuestions();
        selected = pool[(pool.findIndex(item => item.id === selected) + 1) % pool.length]?.id || '';
        draw();
      } else if (button.hasAttribute('data-assignment-export')) exportFile({format: 'sdsc5001-assignments', exportedAt: new Date().toISOString(), state}, 'SDSC5001-Assignment-backup.json');
      else if (button.hasAttribute('data-assignment-clear-drawing') && question) {
        if (recordFor(question).strokes.length && !window.confirm('清除本题草图？文字草稿不会被删除。')) return;
        recordChanged(question, record => { record.strokes = []; if (record.submitted) { record.submitted = false; record.assisted = true; record.reviewed = question.parts.map(() => false); } });
        draw();
      } else if (button.hasAttribute('data-assignment-raw')) {
        try { exportFile({raw: localStorage.getItem(key)}, 'SDSC5001-Assignment-raw.json'); } catch { notify('浏览器禁止读取原始记录。'); }
      }
    }
    function onInput(event) {
      const index = event.target.dataset.assignmentDraft;
      const question = byId.get(selected);
      if (index !== undefined && question) {
        recordChanged(question, record => {
          record.drafts[Number(index)] = event.target.value.slice(0, 20000);
          if (record.submitted) { record.submitted = false; record.assisted = true; record.reviewed = question.parts.map(() => false); }
        });
        const status = main.querySelector('[data-assignment-status]');
        if (status) status.textContent = statusText(recordFor(question));
        main.querySelectorAll('[data-assignment-numeric-result]').forEach(result => result.remove());
        main.querySelectorAll('[data-assignment-reviewed]').forEach(input => { input.checked = false; input.disabled = true; });
        refreshStorageWarning();
      } else if (event.target.hasAttribute('data-assignment-search')) {
        const position = event.target.selectionStart;
        search = event.target.value;
        draw();
        const input = main.querySelector('[data-assignment-search]');
        input.focus();
        input.setSelectionRange(position, position);
      }
    }
    async function onChange(event) {
      const question = byId.get(selected);
      if (event.target.hasAttribute('data-assignment-filter')) { filter = event.target.value; draw(); }
      else if (event.target.dataset.assignmentReviewed !== undefined && question && recordFor(question).submitted) {
        recordChanged(question, record => { record.reviewed[Number(event.target.dataset.assignmentReviewed)] = event.target.checked; });
        main.querySelector('[data-assignment-status]').textContent = statusText(recordFor(question));
        refreshStorageWarning();
      } else if (event.target.hasAttribute('data-assignment-import')) {
        const file = event.target.files[0];
        if (!file) return;
        try {
          if (file.size > 10 * 1024 * 1024) throw new Error('备份超过10MB');
          const payload = JSON.parse(await file.text());
          if (disposed) return;
          if (payload.format !== 'sdsc5001-assignments') throw new Error('请选择作业专区导出的备份');
          const imported = cleanState(payload.state);
          if (!window.confirm('按题合并作业记录：同题将由导入记录覆盖，其他作业及原题库记录保留。已导出当前记录备份吗？')) return;
          state.records = {...state.records, ...imported.records};
          if (save()) notify('作业备份已合并。');
          draw();
        } catch (error) { notify(`导入失败：${error.message}`); }
      }
    }
    main.addEventListener('click', onClick);
    main.addEventListener('input', onInput);
    main.addEventListener('change', onChange);
    window.AssignmentPractice.dispose = () => {
      disposed = true;
      cleanupDrawing();
      main.removeEventListener('click', onClick);
      main.removeEventListener('input', onInput);
      main.removeEventListener('change', onChange);
    };
    draw();
  }
  window.AssignmentPractice = {render, dispose() {}, cleanState, numericMatches};
})();
