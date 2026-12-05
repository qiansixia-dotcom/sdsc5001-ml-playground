(() => {
  'use strict';
  let selectedModule = 1;
  let selectedUnit = '';
  let selectedChild = '';
  let expanded = true;
  let viewMode = 'tree';
  let selectedGroup = '';
  function enrich(bank) {
    return window.COURSE_MAP.modules.map(module => ({...module, groups: module.groups.map(group => ({...group, nodes: group.nodes.map(node => ({...node, module: module.id, children: window.KNOWLEDGE_DETAILS[node.id] || []}))})), cases: (bank.curriculum || []).filter(unit => unit.module === module.id)}));
  }
  function wrapText(value, limit) {
    const lines = [];
    let line = '';
    let width = 0;
    for (const character of value) {
      const size = /[\u2e80-\u9fff\uff00-\uffef]/u.test(character) ? 2 : 1;
      if (width + size > limit || character === '\n') { lines.push(line); line = ''; width = 0; }
      if (character !== '\n') { line += character; width += size; }
    }
    if (line) lines.push(line);
    return lines;
  }
  function visualTree(module, candidates, groupTitle, esc, filename, courseTitle) {
    const groups = module.groups.filter(group => group.nodes.some(node => candidates.includes(node)));
    const active = groups.find(group => group.title === groupTitle) || groups[0];
    if (!active) return '<p class="chapter-empty">没有匹配知识点，请调整关键词。</p>';
    const units = active.nodes.filter(node => candidates.includes(node));
    let cursor = 58;
    const layout = units.map(unit => {
      const start = cursor;
      const children = unit.children.map(child => {
        const formulaLines = wrapText(child.formula, 42);
        const plainLines = wrapText(child.plain, 34);
        const height = Math.max(108, 42 + formulaLines.length * 18 + Math.ceil(child.pages.length / 5) * 23, 40 + wrapText(child.title, 32).length * 18 + plainLines.length * 18);
        const result = {child, formulaLines, plainLines, top: cursor, height, center: cursor + height / 2};
        cursor += height + 16;
        return result;
      });
      cursor += 14;
      return {unit, children, center: (start + cursor - 30) / 2};
    });
    const height = Math.max(390, cursor + 15);
    const groupPositions = groups.map((group, index) => ({group, center: 95 + index * 92}));
    const activeCenter = groupPositions.find(item => item.group === active).center;
    const rootCenter = 95 + (groups.length - 1) * 46;
    const text = (lines, horizontal, vertical, className, spacing = 18) => `<text x="${horizontal}" y="${vertical}" class="${className}">${lines.map((line, index) => `<tspan x="${horizontal}" dy="${index ? spacing : 0}">${esc(line)}</tspan>`).join('')}</text>`;
    let paths = groupPositions.map(({center}) => `<path d="M164 ${rootCenter} C185 ${rootCenter},109 ${center},118 ${center}"/>`).join('');
    let nodes = groupPositions.map(({group, center}, index) => `<g class="chapter-visual-group ${group === active ? 'active' : ''}" data-chapter-group="${esc(group.title)}" role="button" tabindex="0" aria-label="展开大类：${esc(group.title)}" aria-pressed="${group === active}"><rect x="118" y="${center - 35}" width="140" height="70" rx="12"/>${text(wrapText(group.title.replace(/^[①②③④⑤⑥⑦⑧⑨]\s*/, ''), 17), 131, center - 9, 'visual-topic-label')}<text x="131" y="${center + 24}" class="visual-note">${group === active ? '当前展开' : '点击展开这一类'} · ${group.nodes.length}专题</text></g>`).join('');
    for (const {unit, children, center} of layout) {
      paths += `<path d="M398 ${activeCenter} C420 ${activeCenter},267 ${center},276 ${center}"/>`;
      nodes += `<g class="chapter-visual-concept" data-chapter-unit="${unit.id}" role="button" tabindex="0" aria-label="${esc(unit.title)}"><rect x="276" y="${center - 39}" width="160" height="78" rx="12"/>${text(wrapText(unit.title, 19), 289, center - 13, 'visual-concept-label')}<text x="289" y="${center + 29}" class="visual-note">继续细分为 ${children.length} 个小知识点 →</text></g>`;
      for (const {child, top, height: boxHeight, center: childCenter, formulaLines, plainLines} of children) {
        paths += `<path d="M645 ${center} C666 ${center},445 ${childCenter},454 ${childCenter}"/><path d="M982 ${childCenter} L1024 ${childCenter}"/>`;
        const nameLines = wrapText(child.title, 32);
        nodes += `<g class="chapter-visual-child" data-chapter-child="${child.id}" data-parent-unit="${unit.id}" role="button" tabindex="0" aria-label="子知识点：${esc(child.title)}"><rect x="454" y="${top}" width="250" height="${boxHeight}" rx="11"/>${text(nameLines, 467, top + 23, 'visual-child-label')}${text(plainLines, 467, top + 26 + nameLines.length * 18, 'visual-plain-label')}</g>`;
        const sourceTop = top + 34 + formulaLines.length * 18;
        const sources = child.pages.map((page, index) => {
          const horizontal = 736 + index % 5 * 65;
          const vertical = sourceTop + Math.floor(index / 5) * 23;
          return `<g class="chapter-visual-source" data-learn-source="${module.id}:${page}" role="button" tabindex="0" aria-label="${esc(filename)} 第${page}张"><rect x="${horizontal}" y="${vertical - 13}" width="59" height="19" rx="5"/><text x="${horizontal + 6}" y="${vertical}" class="visual-page-label">第${page}张 ↗</text></g>`;
        }).join('');
        nodes += `<g class="chapter-visual-formula"><rect x="722" y="${top}" width="345" height="${boxHeight}" rx="11"/>${text(formulaLines, 736, top + 24, 'visual-formula-label')}${sources}</g>`;
      }
    }
    return `<section class="chapter-visual-panel"><div class="chapter-visual-legend"><b>本章 → 大类 → 知识专题 → 小知识点（含解释） → 对应公式 / 规则</b><span>点击左侧大类切换分支；公式与小知识点并列，不需要逐个点开。</span></div><div class="chapter-visual-categories" role="group" aria-label="展开哪一大类">${groups.map(group => `<button data-chapter-group="${esc(group.title)}" aria-pressed="${group === active}">${esc(group.title)}</button>`).join('')}</div><p class="learning-note">图形按原字号显示，不用缩放。屏幕较窄时左右滑动查看后续层级；也可切换“详细提纲”按竖向阅读。</p><div class="chapter-visual-scroll" tabindex="0" aria-label="五列连线知识树，可横向滚动"><svg class="chapter-visual-svg" viewBox="0 0 1080 ${height}" role="group" aria-label="Topic ${module.id}的五级连线知识树"><g class="visual-column-headings"><text x="23" y="23">01 本章</text><text x="131" y="23">02 大类</text><text x="289" y="23">03 知识专题</text><text x="467" y="23">04 小知识点 + 含义 / 条件</text><text x="736" y="23">05 对应公式 / 规则 + PPT页码</text></g><g class="chapter-visual-edges">${paths}</g><g class="chapter-visual-root"><rect x="10" y="${rootCenter - 45}" width="90" height="90" rx="10"/>${text(wrapText(`T${module.id} ${courseTitle}`, 10), 27, rootCenter - 16, 'visual-root-label')}<text x="27" y="${rootCenter + 33}" class="visual-note">${groups.length} 个大类分支</text></g>${nodes}</svg></div></section>`;
  }
  function render(host, {bank, escapeHtml: esc, source}) {
    const modules = enrich(bank);
    let query = '';
    function activeMarkup(module) {
      const parent = module.groups.flatMap(group => group.nodes).find(unit => unit.id === selectedUnit);
      if (!parent) return '<p>没有匹配概念，请调整关键词。</p>';
      const child = parent.children.find(item => item.id === selectedChild);
      if (!child) return `<div class="chapter-detail-kicker">概念说明 · 先拆细，再看公式</div><h3>${esc(parent.title)}</h3><p>${esc(parent.plain)}</p><ol class="chapter-detail-children">${parent.children.map(item => `<li><button class="text-button" data-chapter-child="${item.id}" data-parent-unit="${parent.id}">${esc(item.title)} →</button><p>${esc(item.plain)}</p></li>`).join('')}</ol><p class="concept-boundary"><b>别混淆：</b>${esc(parent.caution)}</p>`;
      return `<div class="chapter-detail-kicker">${esc(parent.title)} → 子知识点</div><h3>${esc(child.title)}</h3><p>${esc(child.plain)}</p><p class="concept-boundary"><b>所属概念的边界：</b>${esc(parent.caution)}</p><details class="chapter-rule"><summary>理解之后：查看公式 / 判定规则与原页</summary><div class="formula">${esc(child.formula)}</div>${child.pages.map(page => source(module.id, page)).join('')}</details>`;
    }
    function regularizationMarkup(module) {
      const audit = bank.regularization_audit;
      if (module.id !== 5 || !audit) return '';
      const additions = bank.questions.filter(question => audit.additions.includes(question.id));
      return `<section class="content-card regularization-update"><h3>第五讲：去重后的学习路线与补缺</h3><p>原31个入口再合并3组重叠目标（Lasso稀疏性、PCA高方差不等于预测信息、PCR/PLS是否使用Y），保留28个目标，再补8项应用，共${audit.targets}个主线目标。原题和历史记录全部保留，专项巩固仍可查看同型旧题。</p><p>以下8项不是更换数字凑题，而是补上算法步骤、适用边界及公式应用；它们不是8个全新概念，也不保证覆盖所有图形和推导。</p><ul>${additions.map(question => `<li><strong>${esc(question.tag)}</strong> · 第${question.source_pages.join('、')}张 <button class="button small secondary" data-question="${question.id}">练习 ↗</button><details><summary>先看知识说明与原页</summary><p>${esc(question.explanation)}</p>${question.source_pages.map(page => source(5, page)).join('')}</details></li>`).join('')}</ul><p>仍需回看：第14–15、19、27、32、36张的实际图形与路径比较，以及一般设计矩阵下的完整推导。题目关联不等于这些图形已逐点考查。</p></section>`;
    }
    function draw() {
      const module = modules.find(item => item.id === selectedModule);
      const all = module.groups.flatMap(group => group.nodes);
      const matches = unit => `${unit.title} ${unit.plain} ${unit.caution} ${unit.children.map(child => `${child.title} ${child.plain} ${child.formula}`).join(' ')}`.toLowerCase().includes(query.toLowerCase());
      const candidates = all.filter(matches);
      const groups = module.groups.filter(group => group.nodes.some(node => candidates.includes(node)));
      if (!groups.some(group => group.title === selectedGroup)) selectedGroup = groups[0]?.title || '';
      const visibleUnits = viewMode === 'tree' ? (groups.find(group => group.title === selectedGroup)?.nodes || []).filter(node => candidates.includes(node)) : candidates;
      if (!visibleUnits.some(unit => unit.id === selectedUnit)) { selectedUnit = visibleUnits[0]?.id || ''; selectedChild = ''; }
      const detailCount = all.reduce((total, unit) => total + unit.children.length, 0);
      host.innerHTML = `<div class="chapter-map-heading"><div><span class="section-eyebrow">KNOWLEDGE BEFORE FORMULAS</span><h2>像决策树一样，逐层拆知识</h2><p>五列连线：本章 → 大类 → 知识专题 → 小知识点 → 对应公式与原页。保留分叉和归属，小知识点带解释，公式一一对应，不再摊成卡片目录。</p></div><span class="chapter-count">本章 ${all.length} 个概念 · ${detailCount} 个子知识点</span></div><div class="chapter-tabs" role="group" aria-label="选择章节知识图">${modules.map(item => `<button data-chapter-module="${item.id}" aria-pressed="${item.id === selectedModule}" class="${item.id === selectedModule ? 'active' : ''}">${item.id}. ${esc(bank.modules[item.id - 1].name)}</button>`).join('')}</div><section class="chapter-goal"><span>01 章节 · T${module.id} ${esc(bank.modules[module.id - 1].name)}</span><h3>${esc(module.question)}</h3><p>学完应能：${esc(module.outcome)}</p></section>${regularizationMarkup(module)}<div class="chapter-view-switch" role="group" aria-label="知识树阅读方式"><button data-chapter-mode="tree" aria-pressed="${viewMode === 'tree'}">树状全景 · 分叉与公式同屏</button><button data-chapter-mode="outline" aria-pressed="${viewMode === 'outline'}">详细提纲 · 逐点阅读</button></div><div class="chapter-controls"><label>查找概念或子知识点<input id="chapter-search" type="search" placeholder="如：全概率、条件斜率、协方差" value="${esc(query)}"></label><button class="button secondary small" data-chapter-expand>${expanded ? '收起子知识点，只看概念骨架' : '展开全部子知识点'}</button><label>逐页定位原课件<select id="chapter-page-select"><option value="">本章全部 ${bank.decks[module.id].slide_count} 张原页</option>${Object.entries(bank.sources[module.id]).map(([page, slide]) => `<option value="${page}">第 ${page} 张 · ${esc(slide.title.slice(0, 45))}</option>`).join('')}</select></label></div><p class="chapter-file-label">原课件：${esc(bank.decks[module.id].filename)}。页序含封面；子知识拆分、解释与公式整理为教学辅助，不是官方考纲或逐字摘录。</p>${viewMode === 'tree' ? visualTree(module, candidates, selectedGroup, esc, bank.decks[module.id].filename, bank.modules[module.id - 1].name) : ''}<div class="chapter-hierarchy" ${viewMode === 'outline' ? '' : 'hidden'} aria-label="章节、主题、概念、子知识点的层级树">${module.groups.map(group => {
        const units = group.nodes.filter(matches);
        if (!units.length) return '';
        return `<section class="chapter-topic"><header><span>02 主题分支</span><h3>${esc(group.title)}</h3><p>${esc(group.purpose)}</p></header><div class="chapter-concept-list">${units.map(unit => `<details class="chapter-concept ${unit.id === selectedUnit ? 'selected' : ''}" ${expanded || query ? 'open' : ''}><summary class="chapter-leaf" data-chapter-unit="${unit.id}"><span class="chapter-level">03 概念</span><b>${esc(unit.title)}</b><small>${unit.children.length} 个子知识点：${unit.children.map(child => esc(child.title)).join(' / ')}</small></summary><p class="chapter-parent-plain">${esc(unit.plain)}</p><div class="chapter-child-list">${unit.children.map(child => `<article class="chapter-subknowledge" data-child-id="${child.id}"><div class="chapter-level">04 细分子知识点</div><h4><button class="text-button" data-chapter-child="${child.id}" data-parent-unit="${unit.id}">${esc(child.title)}</button></h4><p><b>05 含义 / 条件：</b>${esc(child.plain)}</p><details class="chapter-rule"><summary>06 查看公式 / 规则与对应原页</summary><div class="formula">${esc(child.formula)}</div><div class="chapter-detail-source">${child.pages.map(page => source(module.id, page)).join('')}</div></details></article>`).join('')}</div><p class="chapter-parent-caution"><b>这一组易混点：</b>${esc(unit.caution)}</p></details>`).join('')}</div></section>`;
      }).join('')}${!candidates.length ? '<p class="chapter-empty">没有匹配节点；这不表示原课件没有该内容。</p>' : ''}</div><aside class="chapter-detail" aria-live="polite">${activeMarkup(module)}</aside><details class="chapter-cases"><summary>本章应用练习案例（${module.cases.length}个，不混进知识层级）</summary><p>案例用于应用已有知识，不用题号或数字变式冒充知识点分类。</p>${module.cases.map(unit => `<article><h4>${esc(unit.title)}</h4><p>${esc(unit.plain)}</p>${unit.question_ids.map(id => `<button class="button secondary small" data-question="${id}">练习 ${esc(id)}</button>`).join('')}</article>`).join('')}</details><div id="chapter-page-preview"></div><p class="learning-note">本区将92个核心概念细分为187个子知识点，覆盖九章；这不是187个全新独立考点，也不代表每页证明、图形与例题已逐点审完。连线表示知识归属，不表示分类树的“是/否”判断。</p>`;
      host.querySelector('#chapter-search').addEventListener('input', event => {
        if (event.isComposing) return;
        query = event.target.value;
        const caret = event.target.selectionStart;
        draw();
        const input = host.querySelector('#chapter-search');
        input.focus();
        input.setSelectionRange(caret, caret);
      });
      host.querySelector('#chapter-search').addEventListener('compositionend', event => event.target.dispatchEvent(new Event('input')));
      host.querySelector('#chapter-page-select').addEventListener('change', event => {
        const page = Number(event.target.value);
        const preview = host.querySelector('#chapter-page-preview');
        if (!page) { preview.innerHTML = ''; return; }
        const slide = bank.sources[module.id][page];
        const audited = window.READER_AUDIT?.pages.find(item => item.topic === module.id && item.page === page);
        const image = audited?.preview && audited.file_sha256 === bank.decks[module.id].sha256 ? `<img src="${esc(audited.preview)}" alt="Topic ${module.id} 第${page}张原课件" loading="lazy">` : '';
        preview.innerHTML = `<section class="chapter-original"><h3>Topic ${module.id} · 第 ${page} 张（含封面）</h3>${image}${source(module.id, page)}<details><summary>原文抽取（公式可能丢失版式，以原图为准）</summary><pre>${esc(slide.original_text)}</pre></details></section>`;
      });
    }
    host.onclick = event => {
      const button = event.target.closest('[data-chapter-module],[data-chapter-unit],[data-chapter-child],[data-chapter-expand],[data-chapter-mode],[data-chapter-group]');
      if (!button) return;
      if (button.dataset.chapterModule) { selectedModule = Number(button.dataset.chapterModule); selectedUnit = ''; selectedChild = ''; selectedGroup = ''; query = ''; draw(); }
      else if (button.dataset.chapterMode) { viewMode = button.dataset.chapterMode; draw(); }
      else if (button.dataset.chapterGroup) { selectedGroup = button.dataset.chapterGroup; selectedUnit = ''; selectedChild = ''; draw(); }
      else if (button.hasAttribute('data-chapter-expand')) { expanded = !expanded; draw(); }
      else {
        selectedUnit = button.dataset.parentUnit || button.dataset.chapterUnit;
        selectedChild = button.dataset.chapterChild || '';
        host.querySelector('.chapter-detail').innerHTML = activeMarkup(modules.find(item => item.id === selectedModule));
        host.querySelectorAll('.chapter-concept').forEach(concept => concept.classList.toggle('selected', concept.querySelector('[data-chapter-unit]').dataset.chapterUnit === selectedUnit));
      }
    };
    host.onkeydown = event => {
      const target = event.target.closest('.chapter-visual-svg [role=button]');
      if (target && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); target.dispatchEvent(new MouseEvent('click', {bubbles: true})); }
    };
    draw();
  }
  window.ChapterMap = {render, enrich};
})();
