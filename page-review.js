(() => {
  'use strict';
  function render(host, {bank, escapeHtml: esc}) {
    const report = window.READER_AUDIT;
    if (!report) { host.innerHTML = '<p>尚未生成阅读器核对报告，请运行 audit_reader.py。</p>'; return; }
    const nodes = window.COURSE_MAP.modules.flatMap(module => module.groups.flatMap(group => group.nodes.map(node => ({...node, topic: module.id, group: group.title}))));
    const current = report.modules.every(module => bank.decks[module.topic]?.sha256 === module.sha256 && bank.decks[module.topic]?.slide_count === module.pages) && report.pages.every(page => page.question_ids.join(',') === bank.questions.filter(question => question.module === page.topic && question.source_pages.includes(page.page)).map(question => question.id).join(','));
    if (!current) { host.innerHTML = '<p role="alert">课件核对报告已过期，请重新运行 audit_reader.py；暂不显示可能错误的覆盖统计。</p>'; return; }
    let active = 0;
    let pool = report.pages;
    host.innerHTML = `<h2>⑥ 逐页课件核对 · 不跳过任何一张</h2><p class="learning-note">已只读核对阅读器保存的原文件：9份PPT的SHA256与本题库一致，共${report.summary.pages}张。裸网页目前提示凭证失效，这里依据该服务的本地文件与数据库核对，不声称已登录网页。</p><div class="page-audit-stats"><b>${report.summary.pages}张原页可查看</b><b>${report.summary.question_referenced}张被题目直接引用</b><b>${report.summary.no_question}张尚无直接引用题</b><b>${report.summary.with_practice_route}张非封面页均有练习入口</b><b>${report.summary.related_route}张使用注明理由的关联练习</b></div><p class="learning-note">原文件相同不等于每个知识点都已出题。忽略空白与末行页码后，${report.summary.matching_text}张提取文本一致，${report.summary.pages - report.summary.matching_text}张存在抽取差异（可能来自公式、文本顺序或兼容框），需对照原图。全部原图尚未逐页人工核验，不能标成全覆盖。</p><div class="page-review-controls"><label>课件<select id="page-topic"><option value="all">全部九讲</option>${bank.modules.map(module => `<option value="${module.id}">T${module.id} ${esc(module.name)}</option>`).join('')}</select></label><label>核查项目<select id="page-status"><option value="all">全部原页</option><option value="no-question">无直接引用（可有关联题）</option><option value="related">使用关联练习的原页</option><option value="no-route">尚无学习练习入口</option><option value="unmapped">尚无概念直接索引</option><option value="text-diff">提取文本存在差异</option></select></label><label>搜索本页内容<input id="page-search" type="search" placeholder="标题、中文译文或英文原文"></label></div><p id="page-match" role="status"></p><div class="page-review-layout"><div id="page-index" class="page-index" aria-label="逐页目录"></div><article id="page-detail" class="page-detail"></article></div><p class="learning-note">本区是逐页阅读与补缺清单，不把打开页面、看讲解或自查标成答对。封面保留定位但不硬凑考题；例图页应解释图中变化而非只背标题。原图链接依赖此电脑的本地阅读器缓存，移走文件后需重新定位，不上传资料。</p>`;
    const query = selector => host.querySelector(selector);
    const conceptMatches = page => nodes.filter(node => node.topic === page.topic && node.pages.includes(page.page));
    function display(index) {
      active = index;
      const page = pool[index];
      if (!page) { query('#page-detail').innerHTML = '<p>没有匹配的原页，试试放宽筛选条件。</p>'; return; }
      const source = bank.sources[page.topic][page.page];
      const deck = bank.decks[page.topic];
      const matching = conceptMatches(page);
      const related = page.question_ids.map(id => bank.questions.find(question => question.id === id)).filter(Boolean);
      const routeQuestions = page.study_route.question_ids.map(identifier => bank.questions.find(question => question.id === identifier)).filter(Boolean);
      const routeMarkup = `<section class="page-route"><h4>本页学习安排 · ${page.study_route.status === 'cover' ? '封面不凑题' : page.study_route.status === 'related' ? '关联练习，不冒充直接引用' : '直接引用练习'}</h4><p>${esc(page.study_route.reason)}</p>${page.study_route.status === 'related' ? routeQuestions.map(question => `<button class="page-question" data-question="${question.id}">${question.id} · ${esc(question.tag)}<small>${esc(question.prompt)}</small></button>`).join('') : ''}<p class="learning-note">学习安排不是知识点穷尽认证。图中具体数值、推导每一步和所有例外条件仍需逐项审校；关联题的来源仍保留在原来的课件页，不篡改成此页。</p></section>`;
      const unique = [...new Map(related.map(question => [question.family, question])).values()];
      const paragraphs = source.text.split(/\n\s*\n/);
      query('#page-detail').innerHTML = `<div class="page-detail-heading"><button class="button small secondary" data-page-step="-1" ${index === 0 ? 'disabled' : ''}>上一张</button><span>筛选结果 ${index + 1}/${pool.length}</span><button class="button small secondary" data-page-step="1" ${index === pool.length - 1 ? 'disabled' : ''}>下一张</button></div><h3>T${page.topic} · 第${page.page}张 · ${esc(page.title)}</h3><p class="learning-note">${esc(page.filename)} · 实际幻灯片顺序（含封面）<br>${esc(page.category)} · ${esc(page.question_status)}</p>${page.preview ? `<figure class="page-original"><img src="${esc(page.preview)}" loading="lazy" alt="${esc(page.filename)} 第${page.page}张原页缓存预览"><figcaption>阅读器缓存原页 · 未完成逐页人工视觉审校。如图片无法显示，请打开下方原PPT。</figcaption></figure>` : '<p>此页没有渲染缓存，请打开原PPT查看。</p>'}<a class="text-button" href="${esc(deck.href)}">打开同一SHA256的原PPT</a><h4>本页内容 · 中文译文与译注</h4><div class="page-translation">${paragraphs.map(paragraph => `<p>${esc(paragraph)}</p>`).join('')}</div><h4>对应知识点（不是按题型凑数）</h4>${matching.length ? matching.map(node => `<section class="page-concept"><button class="text-button" data-concept-jump="${node.id}">${esc(node.group)} → ${esc(node.title)}</button><p>${esc(node.plain)}</p><div class="formula">${esc(node.formula)}</div><p><b>边界：</b>${esc(node.caution)}</p></section>`).join('') : '<p class="page-gap">本页尚无独立概念节点直接索引。请对照原图与译文进一步拆分；不能把“有目录”当成“知识点已补齐”。</p>'}${routeMarkup}<h4>直接引用此页的练习</h4>${unique.length ? `<p class="learning-note">直接引用此页的${related.length}题，去重为${unique.length}个题型；它们未必覆盖本页全部内容。</p>${unique.map(question => `<button class="page-question" data-question="${question.id}">${question.id} · ${esc(question.prompt)} <small>${esc(question.level)} · ${esc(question.kind)}</small></button>`).join('')}` : '<p class="page-gap">尚无题目直接引用本页。保留为补题缺口，不用机械换数字的题冒充覆盖。</p>'}<details class="page-raw"><summary>对比两套原文提取 · ${page.original_text_match ? '忽略空白与末行页码后一致' : '存在差异，需看原图'}</summary><h4>题库侧提取</h4><pre>${esc(source.original_text)}</pre><h4>阅读器侧提取</h4><pre>${esc(page.reader_text)}</pre></details><p class="learning-note">本页自查（不自动评分）：说出对象和条件；有公式时解释符号与单位；有图时解释坐标、图例与变化；有例题时复现步骤。自查问题是通用阅读提示，不计为新增考题。</p>`;
      host.querySelectorAll('[data-page-index]').forEach(button => {
        button.classList.toggle('selected', Number(button.dataset.pageIndex) === index);
        button.setAttribute('aria-pressed', String(Number(button.dataset.pageIndex) === index));
      });
      const image = query('.page-original img');
      if (image) image.addEventListener('error', () => { image.hidden = true; image.parentElement.querySelector('figcaption').textContent = '原页缓存暂不可用；请打开原PPT查看，不把空白当成原图已核验。'; });
    }
    function filter() {
      const topic = query('#page-topic').value;
      const status = query('#page-status').value;
      const search = query('#page-search').value.trim().toLowerCase();
      pool = report.pages.filter(page => {
        if (topic !== 'all' && page.topic !== Number(topic)) return false;
        if (status === 'no-question' && page.question_ids.length) return false;
        if (status === 'related' && page.study_route.status !== 'related') return false;
        if (status === 'no-route' && (page.page === 1 || page.study_route.question_ids.length)) return false;
        if (status === 'unmapped' && conceptMatches(page).length) return false;
        if (status === 'text-diff' && page.original_text_match) return false;
        const source = bank.sources[page.topic][page.page];
        return `${page.title} ${source.text} ${page.reader_text}`.toLowerCase().includes(search);
      });
      query('#page-index').innerHTML = pool.map((page, index) => `<button class="page-index-item" data-page-index="${index}"><b>T${page.topic} · ${page.page}</b> ${esc(page.title)}<small>${page.question_ids.length ? '有引用题，待细查' : page.study_route.status === 'cover' ? '封面，不凑题' : '有关联练习，待细查'}${page.original_text_match ? '' : ' · 抽取差异'}</small></button>`).join('');
      query('#page-match').textContent = `当前${pool.length}张 / 全部${report.summary.pages}张；“有引用”不是全知识点覆盖认证。`;
      display(0);
    }
    for (const id of ['#page-topic', '#page-status']) query(id).addEventListener('change', filter);
    query('#page-search').addEventListener('input', filter);
    host.addEventListener('click', event => {
      const index = event.target.closest('[data-page-index]');
      if (index) display(Number(index.dataset.pageIndex));
      const step = event.target.closest('[data-page-step]');
      if (step && !step.disabled) display(active + Number(step.dataset.pageStep));
    });
    filter();
  }
  window.PageReview = {render};
})();
