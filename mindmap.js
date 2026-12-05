(() => {
  'use strict';
  function render({main, bank, heading, escapeHtml: esc, source, hasSession}) {
    const map = {...window.COURSE_MAP, modules: window.ChapterMap.enrich(bank)};
    const nodes = map.modules.flatMap(module => module.groups.flatMap(group => group.nodes.map(node => ({...node, module: module.id, group: group.title}))));
    const byId = new Map(nodes.map(node => [node.id, node]));
    const nodeButton = id => {
      const node = byId.get(id);
      return `<button class="map-node-link text-button" data-concept-jump="${id}">T${node.module} · ${esc(node.title)}</button>`;
    };
    const familyRepresentatives = [...new Map(bank.questions.map(question => [question.family, question])).values()];
    const evidence = node => {
      const matched = familyRepresentatives.filter(question => question.module === node.module && question.source_pages.some(page => node.pages.includes(page)));
      return `<p class="concept-question-note">${matched.length ? `同页题型 ${matched.length} 类（页码交集，不等于本概念已有针对性练习）` : '目前没有题型直接引用这些页；待补题核查。'}</p>`;
    };
    main.innerHTML = heading('A SYSTEM, NOT A QUESTION INDEX', '思维导图 · 理清整门课的骨架', '从“为什么学”到“概念如何依赖”，再到“方法怎样选”；不再拿重复题型当知识点。') +
      `<p class="learning-note">依据九讲课件整理：${nodes.length}个概念节点、${map.modules.reduce((total, module) => total + module.groups.length, 0)}个章内主题组、${map.links.length}条有类型关系。节点划分和学习路径为自编，不是官方考纲；已整理不代表已掌握或所有细节已覆盖。${hasSession ? '未结束练习中查阅将按辅助资料处理，原草稿保留。' : '预习不改变成绩或XP。'}</p>` +
      `<nav class="map-section-nav" aria-label="思维导图层次"><a href="#map-overview">① 总体骨架</a><a href="#chapter-map">② 细分知识树</a><a href="#map-concepts">概念检索索引</a><a href="#map-relations">③ 概念连线</a><a href="#map-compare">④ 方法对照</a><a href="#map-audit">⑤ 覆盖核查</a><a href="#map-pages">⑥ 逐页核对原课件</a></nav>` +
      `<section id="map-overview" class="system-overview"><div class="mindmap-root">SDSC5001 · 用数据学习关系，在新数据上检验</div><p class="map-loop-label">学习路径主干（不是算法必须顺序执行）</p><div class="map-stages">${map.stages.map(stage => `<article class="map-stage"><h2>${stage.title}</h2><p>${stage.why}</p>${stage.modules.map(id => `<button class="mindmap-node" style="--branch:${bank.modules[id - 1].color}" data-learn-jump="${id}"><b>T${id} ${esc(bank.modules[id - 1].name)}</b><span>${esc(map.modules[id - 1].question)}</span></button>`).join('')}</article>`).join('')}</div><div class="map-feedback-loop"><b>贯穿全程的反馈环：</b> 候选模型 → 训练拟合 → 验证与诊断 → 调整复杂度 → 最终测试 <span>↶ 测试卷不反复拿来调参</span></div><p class="learning-note">模型分支：数值预测可看T4/T5/T7/T8及T9的SVR；类别预测可看T6/T8/T9。任务标签是学习整理，不把T7或T8误划为只服务一种任务。</p></section>` +
      `<section id="map-concepts"><h2>概念检索：先看子知识点，再展开公式</h2><div class="learn-map-tools"><label>查找概念 <input id="mindmap-search" type="search" placeholder="如 置信区间、Bayes、IRLS、Garrote"></label><button class="button secondary" data-learn-expand>展开全部模块</button><button class="button secondary" data-learn-collapse>收起全部模块</button></div><p id="mindmap-match" role="status"></p><div class="knowledge-branches">${map.modules.map(module => `<details class="knowledge-branch" id="learn-branch-${module.id}"><summary>T${module.id} · ${esc(bank.modules[module.id - 1].name)} <small>${module.groups.length}主题组 · ${module.groups.reduce((count, group) => count + group.nodes.length, 0)}概念</small></summary><p class="map-module-question">核心问题：${esc(module.question)}</p><p>看完应能：${esc(module.outcome)}</p><button class="button secondary" data-learn-module="${module.id}">切到本讲图解公式 ↗</button>${module.groups.map(group => `<section class="concept-group"><h3>${esc(group.title)}</h3><p>${esc(group.purpose)}</p><ul class="knowledge-list">${group.nodes.map(raw => {
        const node = byId.get(raw.id);
        const related = map.links.filter(link => link.from === node.id || link.to === node.id);
        const children = window.KNOWLEDGE_DETAILS[node.id] || [];
        const search = `${node.title} ${node.plain} ${node.formula} ${node.caution} ${children.map(child => `${child.title} ${child.plain} ${child.formula}`).join(" ")} ${node.pages.map(page => bank.sources[node.module][page].original_text).join(' ')}`.toLowerCase();
        return `<li class="knowledge-item concept-item" id="concept-${node.id}" data-knowledge-text="${esc(search)}"><details><summary>${esc(node.title)}</summary><p><b>一句话：</b>${esc(node.plain)}</p><div class="concept-child-index"><h4>拆成哪些更细的知识？</h4>${children.map(child => `<section class="chapter-subknowledge"><h4>${esc(child.title)}</h4><p>${esc(child.plain)}</p><details class="chapter-rule"><summary>再看公式 / 判定规则与出处</summary><div class="formula">${esc(child.formula)}</div>${child.pages.map(page => source(node.module, page)).join('')}</details></section>`).join('')}</div><p class="concept-boundary"><b>别混淆：</b>${esc(node.caution)}</p><div class="concept-neighbors">${related.length ? '<b>它与谁有关？</b>' : ''}${related.map(link => `<p><span class="relation-type">${link.type}${link.from === node.id ? ' →' : ' ←'}</span> ${nodeButton(link.from === node.id ? link.to : link.from)}<span>${esc(link.why)}</span></p>`).join('')}</div>${node.pages.map(page => source(node.module, page)).join('')}${evidence(node)}</details></li>`;
      }).join('')}</ul></section>`).join('')}</details>`).join('')}</div></section>` +
      `<section id="map-relations" class="content-card"><h2>③ 概念之间，究竟是什么关系？</h2><p class="learning-note">“前置”是理解基础，“扩展”是改变表达能力，“对比”不是先后步骤，“选择”是用验证比较候选；箭头不表示因果。点击任一端点可定位。</p><label class="map-relation-filter">筛选连线类型 <select id="relation-filter"><option value="all">全部关系</option>${[...new Set(map.links.map(link => link.type))].map(type => `<option>${type}</option>`).join('')}</select></label><div class="concept-links">${map.links.map(link => `<article class="concept-link" data-relation-type="${link.type}"><span class="relation-type">${link.type}</span><div class="concept-link-route">${nodeButton(link.from)}<span aria-hidden="true">→</span>${nodeButton(link.to)}</div><p>${esc(link.why)}</p></article>`).join('')}</div></section>` +
      `<section id="map-compare"><h2>④ 容易混淆的方法，放在一起看</h2>${map.comparisons.map(comparison => `<section class="content-card map-comparison"><h3>${comparison.title}</h3><div class="map-table-scroll" tabindex="0" role="region" aria-label="${comparison.title}"><table><thead><tr>${comparison.columns.map(column => `<th scope="col">${column}</th>`).join('')}</tr></thead><tbody>${comparison.rows.map(row => `<tr>${row.slice(0, 4).map((cell, index) => `<td>${index ? esc(cell) : `<button class="text-button" data-concept-jump="${row[4]}">${esc(cell)}</button>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`).join('')}</section>` +
      `<section id="map-audit" class="content-card"><h2>⑤ 覆盖核查：有概念，不等于有题</h2><p class="learning-note">以下保留全部346张目录与题库页码审计。概念节点独立于当前题型目录；同页题不代表该概念已被考到，未引用页也可能只是目录或例图。展开看缺口，不用题数冒充知识覆盖率。</p>${bank.modules.map(module => {
        const pool = bank.questions.filter(question => question.module === module.id);
        const referenced = new Set(pool.flatMap(question => question.source_pages));
        const mapped = new Set(nodes.filter(node => node.module === module.id).flatMap(node => node.pages));
        const missing = Object.keys(bank.sources[module.id]).filter(page => !referenced.has(Number(page)));
        const unorganized = Object.keys(bank.sources[module.id]).filter(page => !mapped.has(Number(page)));
        return `<details class="coverage-branch"><summary>T${module.id} · ${esc(module.name)} · ${pool.length}题 / ${new Set(pool.map(question => question.family)).size}题型</summary><p>未被概念节点直接索引：${unorganized.length}张；未被题目直接引用：${missing.length}张。这两项都不是知识遗漏率。</p><details><summary>尚未直接索引的课件页（含可能的封面、例图）</summary>${unorganized.map(page => source(module.id, page)).join('')}</details><details><summary>尚未被题目直接引用的页</summary>${missing.map(page => source(module.id, page)).join('')}</details><details class="slide-directory"><summary>全部${bank.decks[module.id].slide_count}张原课件目录（含封面）</summary><ol>${Object.keys(bank.sources[module.id]).map(page => `<li>${source(module.id, page)}</li>`).join('')}</ol></details></details>`;
      }).join('')}</section>`;

    main.querySelector('#map-concepts').insertAdjacentHTML('beforebegin', '<section id="chapter-map" class="chapter-map-section"></section>');
    window.ChapterMap.render(main.querySelector('#chapter-map'), {bank, escapeHtml: esc, source});
    main.insertAdjacentHTML('beforeend', '<section id="map-pages" class="content-card"></section>');
    window.PageReview.render(main.querySelector('#map-pages'), {bank, escapeHtml: esc});
    const searchInput = main.querySelector('#mindmap-search');
    function filterConcepts() {
      const query = searchInput.value.trim().toLowerCase();
      let count = 0;
      main.querySelectorAll('.knowledge-branch').forEach(branch => {
        let matches = 0;
        branch.querySelectorAll('.knowledge-item').forEach(item => {
          item.hidden = Boolean(query && !item.dataset.knowledgeText.includes(query));
          if (!item.hidden) matches += 1;
        });
        branch.querySelectorAll('.concept-group').forEach(group => { group.hidden = ![...group.querySelectorAll('.knowledge-item')].some(item => !item.hidden); });
        branch.hidden = Boolean(query && !matches);
        if (query) branch.open = Boolean(matches);
        count += matches;
      });
      main.querySelector('#mindmap-match').textContent = query ? `找到${count}个概念节点（包括所引页英文原文）；关键词结果不是题目数量。` : '';
    }
    searchInput.addEventListener('input', filterConcepts);
    main.querySelector('#relation-filter').addEventListener('change', event => {
      main.querySelectorAll('.concept-link').forEach(link => { link.hidden = event.target.value !== 'all' && link.dataset.relationType !== event.target.value; });
    });
    main.addEventListener('click', function jump(event) {
      const button = event.target.closest('[data-concept-jump]');
      if (!button || !main.querySelector('#map-concepts')) return;
      searchInput.value = '';
      filterConcepts();
      const target = main.querySelector(`#concept-${button.dataset.conceptJump}`);
      target.closest('.knowledge-branch').open = true;
      target.querySelector('details').open = true;
      target.scrollIntoView({block: 'center', behavior: 'smooth'});
      target.querySelector('summary').focus();
    }, {signal: contextSignal(main)});
  }
  let controller;
  function contextSignal() {
    if (controller) controller.abort();
    controller = new AbortController();
    return controller.signal;
  }
  window.SystemMindmap = {render};
})();
