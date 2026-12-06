(() => {
  'use strict';
  const bank = window.SPRINT_BANK;
  const questions = bank.questions;
  const conceptCount = questions.filter(question => question.id.includes('-C') || question.id.includes('-E')).length;
  const extraCount = questions.filter(question => question.id.includes('-E')).length;
  const reviewKey = question => question.review_key || question.family;
  const familyCount = new Set(questions.map(reviewKey)).size;
  const byId = new Map(questions.map(question => [question.id, question]));
  const storageKey = 'sdsc5001-playground-friend-20261205-v1';
  const main = document.querySelector('#main');
  let storageAvailable = true;
  let persistenceIssue = '';
  let state = {version: 1, attempts: {}, bookmarks: [], history: [], session: null, level: '中级', xp: 0};
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (saved && saved.version === 1 && saved.attempts && typeof saved.attempts === 'object' && !Array.isArray(saved.attempts)) {
      state = {...state, ...saved};
      state.bookmarks = Array.isArray(saved.bookmarks) ? saved.bookmarks.filter(id => byId.has(id)) : [];
      state.history = Array.isArray(saved.history) ? saved.history.filter(event => event && byId.has(event.id) && typeof event.correct === 'boolean') : [];
      if (!['基础', '中级', '困难', '全部'].includes(state.level)) state.level = '中级';
      if (!validSession(state.session)) state.session = null;
      if (!Number.isFinite(state.xp)) state.xp = 0;
    }
  } catch {
    storageAvailable = false;
    persistenceIssue = '本地记录读取失败，本轮仍可使用；请导出记录备份。';
  }
  let view = 'home';
  let listPage = 0;
  let filters = {module: 'all', level: state.level, status: 'all', search: ''};
  let selection = null;
  let numericDraft = '';
  let toastTimer;
  let returnFocus;
  let activeHint = false;
  let activeSource = false;
  let includeVariants = false;
  const warmupFamilies = new Set(['T7-N01', 'T7-N02', 'T7-N03', 'T7-N05', 'T7-N06', 'T7-N07']);
  function conciseWarmups(pool, omitMastered = false) {
    const mastered = new Set(questions.filter(question => {
      const attempt = state.attempts[question.id];
      return attempt?.graded && attempt.lastStatus === 'correct' && !attempt.lastAssisted;
    }).map(question => question.family));
    const seen = new Set();
    return pool.filter(question => {
      if (!warmupFamilies.has(question.family)) return true;
      if (omitMastered && mastered.has(question.family) && !needsReview(question.id)) return false;
      if (seen.has(question.family)) return false;
      seen.add(question.family);
      return true;
    });
  }
  function distinctFamilies(pool) {
    const selected = new Map();
    for (const question of pool) {
      const key = reviewKey(question);
      if (!selected.has(key) || (question.review_rank || 0) < (selected.get(key).review_rank || 0)) selected.set(key, question);
    }
    return [...selected.values()];
  }

  function validSession(session) {
    if (session === null) return true;
    if (!session || !Array.isArray(session.ids) || !session.ids.length || session.ids.length > questions.length || new Set(session.ids).size !== session.ids.length || !session.ids.every(id => byId.has(id))) return false;
    if (!Number.isInteger(session.cursor) || session.cursor < 0 || session.cursor > session.ids.length || typeof session.label !== 'string' || session.label.length > 200 || !Number.isFinite(session.started)) return false;
    if (!session.results || typeof session.results !== 'object' || Array.isArray(session.results)) return false;
    if (Object.entries(session.results).some(([id, result]) => !session.ids.includes(id) || !result || !['correct', 'wrong', 'revealed', 'skipped'].includes(result.status) || (result.xp !== undefined && (!Number.isFinite(result.xp) || result.xp < 0)))) return false;
    if (session.selected !== null && session.selected !== undefined && (!Number.isInteger(session.selected) || session.selected < 0 || session.selected > 3)) return false;
    if (session.draft !== undefined && typeof session.draft !== 'string') return false;
    if (session.scratch !== undefined && typeof session.scratch !== 'string') return false;
    return true;
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
  }
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      storageAvailable = true;
      persistenceIssue = '';
    } catch {
      storageAvailable = false;
      persistenceIssue = '浏览器无法保存进度。请在离开前导出备份，避免丢失。';
    }
    document.querySelector('#save-status').innerHTML = storageAvailable ? '<span class="live-dot"></span>进度存于本浏览器' : '⚠ 进度尚未保存，请导出';
    updateNav();
  }
  function stats() {
    const answered = questions.filter(question => state.attempts[question.id]?.graded > 0);
    const right = answered.filter(question => state.attempts[question.id].firstCorrect).length;
    const wrong = questions.filter(question => needsReview(question.id));
    let streak = 0;
    for (let index = state.history.length - 1; index >= 0 && state.history[index].correct; index -= 1) streak += 1;
    return {done: answered.length, right, accuracy: answered.length ? Math.round(right / answered.length * 100) : null, wrong: wrong.length, streak};
  }
  function needsReview(id) {
    const attempt = state.attempts[id];
    return Boolean(attempt && (attempt.lastStatus === 'wrong' || attempt.lastStatus === 'revealed' || attempt.lastAssisted));
  }
  function updateNav() {
    document.querySelector('#wrong-count').textContent = questions.filter(question => needsReview(question.id)).length;
    document.querySelector('#bookmark-count').textContent = state.bookmarks.length;
    document.querySelectorAll('[data-nav]').forEach(button => {
      const active = button.dataset.nav === view || (view === 'quiz' && button.dataset.nav === 'practice');
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }
  function notify(text) {
    const toast = document.querySelector('#toast');
    toast.textContent = text;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 3200);
  }
  function openModal(html) {
    returnFocus = document.activeElement;
    document.querySelector('#modal-content').innerHTML = html;
    const modal = document.querySelector('#modal');
    if (!modal.open) modal.showModal();
  }
  function closeModal() {
    document.querySelector('#modal').close();
    returnFocus?.focus?.();
  }
  function heading(eyebrow, title, subtitle) {
    return `<div class="page-heading"><div><div class="section-eyebrow">${eyebrow}</div><h1>${title}</h1><p class="subheading">${subtitle}</p></div><span class="day-tag">慢慢理解，也可以一路通关 ✳</span></div>`;
  }
  function statCards() {
    const data = stats();
    return `<div class="stats-row"><div class="stat"><span class="stat-icon">✓</span><div><b>${data.done}<small>/ ${questions.length}</small></b><p>已提交的不同题目</p></div></div><div class="stat"><span class="stat-icon">◎</span><div><b>${data.accuracy === null ? '—' : data.accuracy}<small>${data.accuracy === null ? '' : '%'}</small></b><p>首次独立答对率 · 提示后不计对</p></div></div><div class="stat"><span class="stat-icon">ϟ</span><div><b>${state.xp}<small>XP</small></b><p>探索经验 · 每题最多奖励一次</p></div></div><div class="stat"><span class="stat-icon">↺</span><div><b>${data.wrong}<small>题</small></b><p>错题／看过提示待独立重做</p></div></div></div>`;
  }
  function art() {
    return `<div class="hero-art" aria-hidden="true"><svg viewBox="0 0 250 235"><ellipse cx="140" cy="205" rx="100" ry="14" fill="#cfc6df" opacity=".5"/><path d="M48 150 143 112 227 150 132 194Z" fill="#bdb0d2"/><path d="M48 150v14l84 40v-10Z" fill="#b4a4ca"/><path d="M132 194v10l95-40v-14Z" fill="#d5cbe4"/><path d="M67 123 146 91 208 120 130 153Z" fill="#eee9f5"/><path d="M67 123v20l63 30v-20Z" fill="#c2b2d7"/><path d="M130 153v20l78-34v-19Z" fill="#d8cce7"/><path d="M80 104 140 80 189 102 130 128Z" fill="#a8b58b"/><path d="M80 104v19l50 24v-19Z" fill="#8e9e73"/><path d="M130 128v19l59-25v-20Z" fill="#bcc9a2"/><path d="M93 95 132 30 172 95Z" fill="#eee7f4" stroke="#9f8eb7" stroke-width="1.2"/><path d="m132 30 40 65 17-18Z" fill="#b6a4cf" stroke="#9f8eb7"/><path d="m93 95 79 0 17-18" fill="none" stroke="#9f8eb7"/><path d="M94 151c18-18 25-6 37-18s23-7 36-22" stroke="#827099" stroke-width="2" fill="none"/><circle cx="167" cy="111" r="4" fill="#827099"/><circle cx="56" cy="67" r="17" fill="#e8edcc" stroke="#a6b580"/><path d="m49 67 5 5 9-11" stroke="#8e9b6e" stroke-width="2" fill="none"/><path d="m207 58 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#9e89b8"/><circle cx="210" cy="109" r="3" fill="#a6b580"/><path d="M39 112h10m-5-5v10" stroke="#a58db6" stroke-width="1.5"/><text x="177" y="40" fill="#ad9abd" font-size="17" font-family="Georgia">ƒ</text><text x="46" y="191" fill="#ad9abd" font-size="20" font-family="Georgia">π</text></svg></div>`;
  }
  function levels() {
    return `<div class="level-switch" role="group" aria-label="选择练习难度">${['基础', '中级', '困难', '全部'].map(level => `<button data-level="${level}" aria-pressed="${state.level === level}" class="${state.level === level ? 'active' : ''}">${level === '全部' ? '全难度' : level}</button>`).join('')}</div>`;
  }
  function renderHome() {
    includeVariants = false;
    const data = stats();
    const hasSession = state.session && state.session.cursor < state.session.ids.length;
    const positions = [[18,8],[50,8],[82,8],[82,38],[50,38],[18,38],[18,68],[50,68],[82,68]];
    main.innerHTML = `<div class="exploration-home"><header class="map-welcome"><div><div class="map-kicker">FITFIT'S LITTLE LEARNING WORLD</div><h1>跟小拟，去知识岛<em>散个步。</em></h1><p>带上好奇心就出发。今天，也可以只弄懂一个小问题。</p></div>${art()}</header><div class="map-toolbar"><div><h2>机器学习 · 知识群岛 <span>THE LEARNING ISLAND</span></h2><p>点一下小屋就能做题 · 九个地点自由探索，没有解锁门槛</p></div>${levels()}</div><section class="world-map" aria-label="九个机器学习知识地点的探索地图"><div class="map-canvas">${window.ExplorationMap.scene()}<div class="map-caption">小拟的知识岛旅行手帐</div><div class="module-grid">${bank.modules.map(module => {
        const pool = questions.filter(question => question.module === module.id);
        const done = pool.filter(question => state.attempts[question.id]?.graded).length;
        const eligible = pool.filter(question => state.level === '全部' || question.level === state.level);
        const entering = distinctFamilies(eligible).length;
        const progress = window.ExplorationMap.progress(pool, eligible, state.attempts);
        const [mapX, mapY] = positions[module.id - 1];
        return `<button class="module-card" data-module="${module.id}" style="--accent:${module.color};--map-x:${mapX};--map-y:${mapY};--map-stop:${module.id - 1}">${window.ExplorationMap.landmark(module.id)}${progress.status === 'empty' ? '' : `<span class="map-progress-flag ${progress.status}" data-map-progress="${progress.status}" aria-label="${progress.status === 'complete' ? '本轮已练完' : '已开始探索'}，已提交${progress.practiced}/${progress.total}个学习目标">${progress.status === 'complete' ? '🚩 本轮已练完' : '⚑ 已探索'} ${progress.practiced}/${progress.total}</span>`}<span class="map-stop-name"><b>${String(module.id).padStart(2, '0')}</b>${window.ExplorationMap.names[module.id - 1]}</span><h3>${module.name}</h3><p>${module.subtitle}</p><span class="map-enter">点击查看 ${entering} 题 <span aria-hidden="true">↗</span></span><div class="module-count-note">题库总量 ${pool.length} 题（含同型变式）<br>${state.level === '全部' ? '全部难度' : state.level} ${eligible.length} 题 → ${includeVariants ? '保留变式' : '学习目标去重后'} ${entering} 题</div><span class="map-node-progress">已提交 ${done}/${pool.length}题 · 目标 ${progress.practiced}/${progress.total}<br>最近独立答对 ${progress.independent} · 待巩固 ${progress.pending}</span></button>`;
      }).join('')}</div></div><div class="map-footer"><strong>✿ 小路只是游览路线，不是学习限制。</strong><span>当前：${state.level === '全部' ? '全部难度' : state.level} · ${includeVariants ? '包含同型变式' : '每类题型只选 1 题'}</span></div><p class="map-progress-legend">⚑ 已探索：有作答或查看解析的记录；🚩 本轮已练完：当前难度的每个去重目标至少提交过1题（同目标旧变式也算）。答错或辅助练习仍标待巩固，练完不等于掌握；新增目标会自动列入尚未完成部分。旗帜只读取本浏览器真实记录，不新增成绩。</p></section><section class="map-afterword"><div><strong>不用一天走完整座岛。</strong><p>想让小拟帮你选路？每次最多 50 题，可暂停续做。${questions.length} 题按每题 1–2 分钟估算约需 ${Math.ceil(questions.length / 60)}–${Math.ceil(questions.length / 30)} 小时，另加复盘与休息；一天只是冲刺目标。</p></div><button class="button purple" data-action="${hasSession ? 'resume' : 'sprint'}">${hasSession ? '继续上次远征' : '开启 50 题远征'} ↗</button></section>${statCards()}<div class="bottom-strip"><strong>✳ 题库有 ${questions.length} 题，但理解不以刷题数量衡量。</strong><span>${conceptCount} 道独立概念/应用题 ＋ 63 组计算题型的 392 道数值变式</span></div><p class="bank-note">难度分布：基础 ${questions.filter(q => q.level === '基础').length} · 中级 ${questions.filter(q => q.level === '中级').length} · 困难 ${questions.filter(q => q.level === '困难').length}。点击课件来源可看本地译文摘录；自编题未经独立逐题人工审校，发现疑点可导出反馈。</p></div>`;
  }
  function filteredQuestions(deduplicate = true) {
    const pool = questions.filter(question => {
      if (filters.batch === 'extra' && !question.id.includes('-E')) return false;
      if (filters.batch === 'page-gap' && !question.page_gap) return false;
      if (filters.batch === 'coverage' && !question.coverage_round) return false;
      if (filters.batch === 'depth' && !question.depth_round) return false;
      if (view === 'wrong' && !needsReview(question.id)) return false;
      if (view === 'bookmarks' && !state.bookmarks.includes(question.id)) return false;
      if (filters.module !== 'all' && question.module !== Number(filters.module)) return false;
      if (filters.level !== '全部' && question.level !== filters.level) return false;
      if (filters.priority && filters.priority !== 'all' && question.priority !== filters.priority) return false;
      const attempt = state.attempts[question.id];
      if (filters.status === 'new' && attempt?.graded) return false;
      if (filters.status === 'wrong' && !needsReview(question.id)) return false;
      if (filters.status === 'done' && !attempt?.graded) return false;
      return `${question.prompt} ${question.tag} ${question.id} ${(question.options || []).join(' ')} ${question.explanation}`.toLowerCase().includes(filters.search.toLowerCase());
    });
    if (!deduplicate || view !== 'practice') return pool;
    const concise = conciseWarmups(pool, !filters.search && ['all', 'new'].includes(filters.status));
    return includeVariants ? concise : distinctFamilies(concise);
  }
  function filterBar(count) {
    return `<div class="filter-bar"><label>知识模块<select id="module-filter"><option value="all">全部 9 个模块</option>${bank.modules.map(module => `<option value="${module.id}" ${filters.module === String(module.id) ? 'selected' : ''}>${module.id}. ${module.name}</option>`).join('')}</select></label><label>难度<select id="level-filter">${['基础', '中级', '困难', '全部'].map(level => `<option ${filters.level === level ? 'selected' : ''}>${level}</option>`).join('')}</select></label><label>练习状态<select id="status-filter">${[['all', '全部状态'], ['new', '尚未提交'], ['wrong', '待巩固'], ['done', '已提交']].map(([value, label]) => `<option value="${value}" ${filters.status === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label>搜索<input id="search-filter" type="search" placeholder="搜索知识点或题号" value="${escapeHtml(filters.search)}"></label><div class="filter-actions"><button class="button small" data-action="start-filtered" ${count ? '' : 'disabled'}>练这 ${count} 题 ↗</button><button class="button small secondary" data-action="random-filtered" ${count ? '' : 'disabled'}>抽 10 题</button></div></div>`;
  }
  function renderList() {
    const pool = filteredQuestions();
    const titles = {practice: ['PICK YOUR OWN PATH', '选择题自由练习', '按模块、难度和状态挑题。练习顺序会交错同型变式，而不是机械连刷。'], wrong: ['A SECOND CHANCE TO UNDERSTAND', '错题补给站', '答错、看过答案或使用提示的题留在这里；独立答对后移出待巩固。'], bookmarks: ['KEEP THE GOOD QUESTIONS', '收藏口袋', '把有启发、值得再想一次的题装进口袋。']};
    const title = titles[view];
    const maxPage = Math.max(0, Math.ceil(pool.length / 12) - 1);
    listPage = Math.min(maxPage, listPage);
    const displayed = pool.slice(listPage * 12, listPage * 12 + 12);
    main.innerHTML = heading(...title) + filterBar(pool.length) +
      (displayed.length ? `<div class="question-list">${displayed.map(question => {
        const attempt = state.attempts[question.id];
        const status = needsReview(question.id) ? '待巩固 ↺' : attempt?.lastStatus === 'correct' ? '已答对 ✓' : '未作答 ○';
        return `<button class="question-row" data-question="${question.id}"><span>${question.id}</span><div><strong>${escapeHtml(question.prompt)}</strong><small>${bank.modules[question.module - 1].name} · ${question.level} · ${priorityLabel(question)} · ${question.tag} · ${question.kind}</small></div><span class="row-state">${status}</span></button>`;
      }).join('')}</div><div class="pagination"><button class="button small secondary" data-action="previous-page" ${listPage === 0 ? 'disabled' : ''}>上一页</button><span>${listPage + 1} / ${maxPage + 1} 页 · 共 ${pool.length} 题</span><button class="button small secondary" data-action="next-page" ${listPage === maxPage ? 'disabled' : ''}>下一页</button></div>` : `<div class="content-card empty"><span class="big-icon">✳</span><h2>这里暂时没有题目</h2><p>${view === 'wrong' ? '还没有待巩固的记录，或被筛选条件隐藏了。' : '试试放宽难度、状态或搜索条件。'}</p><button class="button secondary" data-action="clear-filters">清除筛选</button></div>`);
    main.querySelector('#level-filter').parentElement.insertAdjacentHTML('afterend', `<label>复习优先级<select id="priority-filter">${[['all', '全部优先级'], ['P1', 'P1 核心先复习'], ['P2', 'P2 常规巩固'], ['P3', 'P3 拓展深化']].map(([value, label]) => `<option value="${value}" ${(filters.priority || 'all') === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`);
    if (view === 'practice') {
      const modulePool = questions.filter(question => filters.module === 'all' || question.module === Number(filters.module));
      const beforeDeduplication = filteredQuestions(false).length;
      const moduleName = filters.module === 'all' ? '全题库' : bank.modules.find(module => module.id === Number(filters.module)).name;
      const goals = new Set(modulePool.map(reviewKey)).size;
      main.querySelector('.filter-bar').insertAdjacentHTML('afterend', `<p class="review-route-note"><b>精简主线：${goals}个学习目标</b>。相同计算题只保留一题，明确重复的概念题也合并；另外${modulePool.length - goals}题保留在专项巩固，不冒充新知识点。返回地图再选章节时会回到精简主线。目标分组是自编复习安排，不是已核实的知识覆盖率。</p>`);
      main.querySelector('.filter-bar').insertAdjacentHTML('beforebegin', `<section class="practice-count-note" role="status"><b>${escapeHtml(moduleName)}：总量 ${modulePool.length} 题（含变式）</b><p>难度、状态、优先级、来源及搜索筛选后 ${beforeDeduplication} 题 → ${includeVariants ? '保留变式，简单代入题仍按题型精简' : '同一复习目标只保留1题'}：当前可练 ${pool.length} 题。列表每页最多12题，不是题库总量。</p><button class="button small secondary" data-action="show-all-module">显示${filters.module === 'all' ? '全题库' : '本模块'}全部 ${modulePool.length} 题（全部难度＋含变式，简单代入仍精简）</button><p>此按钮仅清除筛选并显示题目，不清除成绩、错题或收藏。非线性章节的简单代入题每类最多1题，独立答对后不再默认推荐；旧题可搜索题号、从已完成/错题/收藏查看。想少刷重复计算，可再切回“精简主线：同一目标只选1题”。</p></section>`);
    }
    if (view === 'practice') main.querySelector('.filter-bar').insertAdjacentHTML('beforeend', `<label>题目来源<select id="batch-filter"><option value="all">全部题目</option><option value="extra">独立补缺${extraCount}题</option><option value="page-gap">逐页补缺${questions.filter(question => question.page_gap).length}题</option><option value="depth">本轮细分补缺54题</option><option value="coverage">累计复查${questions.filter(question => question.coverage_round).length}题</option></select></label>`);
    if (view === 'practice') main.querySelector('#batch-filter').value = filters.batch || 'all';
    if (view === 'practice') main.querySelector('.filter-bar').insertAdjacentHTML('beforeend', `<label>练习路线<select id="variant-filter"><option value="unique" ${includeVariants ? '' : 'selected'}>精简主线：同一目标只选1题</option><option value="all" ${includeVariants ? 'selected' : ''}>专项巩固：包含旧题及数字变式</option></select></label>`);
    if (view === 'practice') main.querySelector('.filter-bar').insertAdjacentHTML('afterend', `<p class="learning-note">当前${questions.length}题 = ${conceptCount}概念/应用题 + 63计算题型的392道变式，不等于${questions.length}个知识点。默认按${familyCount}个复习目标去重。可单独筛选本轮54道细分补缺题。337张非封面页均有直接或明确关联的练习入口；关联题不等于原页全部细节已考查，见思维导图逐页说明。</p>`);
    main.querySelector('.filter-bar').insertAdjacentHTML('afterend', '<p class="priority-note">难度 ≠ 复习顺序。P1优先核心 → P2巩固 → P3深化；只是学习建议，不是已确认考试重点。答错和辅助题请先到“错题补给站”独立重做。</p>');
  }
  function priorityLabel(question) {
    return {P1: 'P1 核心先复习', P2: 'P2 常规巩固', P3: 'P3 拓展深化'}[question.priority];
  }
  function studyMetadata(question) {
    return `<details class="study-metadata"><summary><span>难度：${question.level}</span><span class="priority-badge ${question.priority.toLowerCase()}">${priorityLabel(question)}</span>${needsReview(question.id) ? '<span class="review-now">↺ 本人待巩固</span>' : ''}<span>查看分级依据</span></summary><p><b>难度说明：</b>${escapeHtml(question.difficulty_reason)}</p><p><b>复习顺序：</b>${escapeHtml(question.priority_reason)}</p><p>难度与复习优先级是两个维度：基础也可能是P1，困难不一定是P1。P1/P2/P3是本题库按知识依赖和辨析价值给出的学习建议，<b>不是老师划重点或考试权重</b>；你的待巩固题建议先于新题复习。</p></details>`;
  }
  function mixedOrder(pool) {
    const groups = new Map();
    const remaining = [...pool].sort((left, right) => {
      const leftDone = state.attempts[left.id]?.graded ? 1 : 0;
      const rightDone = state.attempts[right.id]?.graded ? 1 : 0;
      return leftDone - rightDone || left.variant - right.variant || left.id.localeCompare(right.id);
    });
    remaining.forEach(question => {
      const key = question.module;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(question);
    });
    const output = [];
    while (output.length < pool.length) groups.forEach(group => { if (group.length) output.push(group.shift()); });
    return output;
  }
  function startSession(pool, label, limit = Infinity, force = false) {
    if (pool.length > 1 && view !== 'wrong' && view !== 'bookmarks' && label !== '本轮巩固') pool = conciseWarmups(pool);
    if (!pool.length) { notify('当前筛选没有可练习的题目'); return; }
    const old = state.session;
    if (!force && old && old.cursor < old.ids.length) {
      const requested = pool.length === 1 ? pool[0] : null;
      if (requested && old.ids[old.cursor] === requested.id) { navigate('quiz'); return; }
      const previous = byId.get(old.ids[old.cursor]);
      const selectedDescription = requested ? `<p><b>你刚点击的题：</b>${escapeHtml(requested.id)} · ${escapeHtml(requested.prompt)}</p>` : `<p><b>你刚选择：</b>${escapeHtml(label)}</p>`;
      openModal(`<h2>${requested ? '打开刚点击的题，还是返回旧题？' : '上一次探索还在途中'}</h2>${selectedDescription}<p><b>未结束轮次当前是另一题：</b>${escapeHtml(previous.id)} · ${escapeHtml(previous.prompt)}（第 ${old.cursor + 1}/${old.ids.length} 题）。</p><p>打开新练习会替换旧队列及未提交草稿，不删除已提交成绩、收藏和错题。取消或关闭此窗口会保留旧轮次。</p><div class="dialog-actions"><button class="button" id="replace-session">${requested ? `打开刚点击的 ${escapeHtml(requested.id)}` : '开始新一轮'}</button><button class="button secondary" id="continue-old">返回旧题 ${escapeHtml(previous.id)}（不是刚点击的题）</button></div>`);
      document.querySelector('#continue-old').onclick = () => { closeModal(); navigate('quiz'); };
      document.querySelector('#replace-session').onclick = () => { closeModal(); startSession(pool, label, limit, true); };
      return;
    }
    const ids = mixedOrder(pool).slice(0, limit).map(question => question.id);
    state.session = {ids, label, cursor: 0, results: {}, started: Date.now(), draft: '', selected: null, hint: false, source: false, scratch: ''};
    selection = null;
    numericDraft = '';
    activeHint = false;
    activeSource = false;
    save();
    navigate('quiz');
  }
  function currentQuestion() {
    return byId.get(state.session?.ids[state.session.cursor]);
  }
  function renderQuiz() {
    const session = state.session;
    if (!session) { navigate('practice'); return; }
    if (session.cursor >= session.ids.length) { renderResults(); return; }
    const question = currentQuestion();
    const result = session.results[question.id];
    const answered = result && result.status !== 'skipped';
    selection = session.selected ?? null;
    numericDraft = session.draft ?? '';
    activeHint = Boolean(session.hint);
    activeSource = Boolean(session.source);
    const data = stats();
    const badges = {基础: '', 中级: 'medium', 困难: 'hard'};
    const roundDone = Object.values(session.results).filter(item => ['correct', 'wrong'].includes(item.status)).length;
    const figures = (question.visual_pages || []).map(page => {
      const original = window.READER_AUDIT?.pages.find(item => item.topic === question.module && item.page === page);
      const valid = original?.preview && original.file_sha256 === bank.decks[question.module].sha256;
      return `<figure class="question-figure">${valid ? `<img src="${escapeHtml(original.preview)}" alt="Topic ${question.module} 第${page}张原课件图，作为本题题面材料">` : '<p>原图缓存不可用，请先核对原PPT，不要把缺图视作已读图。</p>'}<figcaption>题面材料：Topic ${question.module} · 第${page}张原页；查阅本题内图片不算额外辅助。图中结论不一定等于选项。</figcaption></figure>`;
    }).join('');
    main.innerHTML = `<div class="quiz-topline"><button class="text-button" data-action="leave-quiz">← 保存并返回地图</button><span>${escapeHtml(session.label)} · 第 ${session.cursor + 1} / ${session.ids.length} 题</span></div><div class="quiz-progress"><i style="width:${session.cursor / session.ids.length * 100}%"></i></div><div class="quiz-layout"><section><div class="question-card"><div class="question-meta"><span class="badge">${question.module}. ${bank.modules[question.module - 1].name}</span><span class="badge ${badges[question.level]}">${question.level}</span><span class="badge">${question.type === 'choice' ? '单选' : '数值填空'}</span><button class="favorite" data-action="bookmark" aria-label="${state.bookmarks.includes(question.id) ? '取消收藏' : '收藏题目'}" aria-pressed="${state.bookmarks.includes(question.id)}">${state.bookmarks.includes(question.id) ? '★' : '☆'}</button></div><h2 id="question-title">${escapeHtml(question.prompt)}</h2>${figures}<div class="question-id">${question.id} · ${question.tag} · ${question.kind}${question.kind === '自编数值变式' ? ` · 同型第 ${question.variant} 题` : ''}</div>${question.type === 'choice' ? `<div class="options" role="group" aria-label="答案选项">${question.options.map((option, index) => {
      let style = selection === index ? 'selected' : '';
      if (answered && index === question.answer) style = 'correct';
      if (answered && index === result.selected && index !== question.answer) style = 'incorrect';
      return `<button class="option ${style}" data-option="${index}" aria-pressed="${selection === index}" ${answered ? 'disabled' : ''}><span class="letter">${'ABCD'[index]}</span><span>${escapeHtml(option)}</span></button>`;
    }).join('')}</div>` : `<div class="numeric-answer"><label for="numeric-input">你的计算结果</label><input id="numeric-input" type="text" inputmode="decimal" autocomplete="off" placeholder="例如 0.25、1/4 或 25%" value="${escapeHtml(numericDraft)}" ${answered ? 'disabled' : ''} aria-describedby="numeric-help"><small id="numeric-help">支持小数、分数、百分数和加减乘除括号。以题目要求的单位为准；不支持代码、函数或变量。</small><div class="question-error" id="numeric-error" role="alert"></div></div>`}<details class="scratch"><summary>✎ 打开草稿纸（仅保存在本轮）</summary><label class="sr-only" for="scratch-input">草稿</label><textarea id="scratch-input" placeholder="先写条件，再写分子与分母……">${escapeHtml(session.scratch || '')}</textarea></details>${activeHint ? `<div class="hint">☼ ${escapeHtml(question.hint)}<br><small>本题已使用提示，将记为辅助练习，不计首次独立答对。</small></div>` : ''}${answered ? feedback(question, result) : ''}<div class="quiz-actions">${answered ? `<button class="button" data-action="next-question">${session.cursor + 1 === session.ids.length ? '查看本轮战绩' : '下一题'} →</button>` : `<button class="button" data-action="submit-answer" ${question.type === 'choice' && selection === null ? 'disabled' : ''}>确认答案 ↗</button><button class="button secondary" data-action="hint" ${activeHint ? 'disabled' : ''}>☼ 给个提示</button><button class="button ghost" data-action="skip-question">暂时跳过</button>`}</div></div><div class="quiz-tools"><button class="source-link" data-action="source">${question.source} ↗ 课件译文摘录</button>${!answered ? '<button class="text-button" data-action="reveal">确实不会，查看讲解</button>' : '<button class="text-button" data-action="report">题目有疑问？记录反馈</button>'}</div></section><aside class="quiz-side"><div class="content-card"><h3>本轮探索 <span style="color:#9ba58c;font-size:10px">LIVE</span></h3><div class="mini-stats"><div><b>${roundDone}</b><small>已提交 / ${session.ids.length}</small></div><div><b>${data.streak}</b><small>连续独立答对</small></div></div><div class="tiny-track" style="margin:18px 0"><i style="width:${session.cursor / session.ids.length * 100}%"></i></div><div class="question-dots">${session.ids.slice(Math.floor(session.cursor / 50) * 50, Math.floor(session.cursor / 50) * 50 + 50).map(id => `<span class="${session.results[id]?.status || ''} ${id === question.id ? 'current' : ''}" title="${id}"></span>`).join('')}</div><p class="side-note" style="margin-top:12px">绿：答对 · 橙：答错<br>紫：已看讲解 · 灰：尚未提交／跳过</p></div><div class="content-card side-note"><h3>给大脑一点呼吸空间</h3><p>先找<strong>已知条件</strong>，再确认<strong>问题目标</strong>。不用靠蒙，也不用着急。</p><p style="margin-top:12px">每提交 25 次会提醒休息。暂停和跳过不扣分；看讲解不会伪装成答对。</p></div><div class="content-card side-note"><h3>来源透明，练习独立</h3><p>本网站依据九讲课件自编，不是官方真题。数值变式用于巩固同一题型，不代表 500 个不同知识点。</p></div></aside></div>`;
    main.querySelector('.question-meta').insertAdjacentHTML('afterend', studyMetadata(question));
    main.querySelector('.study-metadata').insertAdjacentHTML('afterend', `<div class="source-locator"><b>去原课件哪里找？</b><span>${escapeHtml(question.source_file)}</span><span>${escapeHtml(question.source)} · ${escapeHtml(bank.sources[question.module][question.page].title)}</span><small>对应的是知识点依据，不是声称这道自编题原封不动出现在PPT。点下方“课件译文摘录”可核对原页文字。</small></div>`);
  }
  function feedback(question, result) {
    const revealed = result.status === 'revealed';
    const correct = result.status === 'correct';
    const answer = question.type === 'choice' ? `${'ABCD'[question.answer]} · ${question.options[question.answer]}` : question.answer.toLocaleString('en-US', {maximumFractionDigits: 6});
    const sourceSection = bank.sources[question.module][question.page];
    const assessedContent = `<section class="assessed-content"><h3>这题考察什么？内容从哪里来？</h3><p><b>知识模块：</b>第 ${question.module} 讲 · ${escapeHtml(bank.modules[question.module - 1].name)}</p><p><b>具体考点：</b>${escapeHtml(question.tag === '概念与应用' ? sourceSection.title : question.tag)}</p><p><b>原文件：</b>${escapeHtml(question.source_file)}</p><p><b>课件位置：</b>${escapeHtml(question.source)} · ${escapeHtml(sourceSection.title)}</p><p><b>本页依据（中文译文）：</b></p><blockquote>${escapeHtml(question.source_excerpt)}</blockquote><p><b>改编边界：</b>${escapeHtml(question.source_scope)}</p><p><b>题目性质：</b>${escapeHtml(question.kind)}，非官方真题。页数是PPT左侧缩略图顺序，含封面；不是正文页脚的编号。</p><button class="source-link" data-action="source">核对对应原页文字、译文与译注 ↗</button></section>`;
    let diagnosis = '';
    if (question.type === 'choice') {
      const reasons = question.option_explanations || question.options.map(() => question.explanation);
      if (!correct && !revealed && Number.isInteger(result.selected)) {
        diagnosis = `<section class="mistake-diagnosis"><h3>你选的 ${'ABCD'[result.selected]} 为什么不对？</h3><p>${escapeHtml(reasons[result.selected])}</p></section>`;
      }
      diagnosis += `<details class="option-analysis" ${!correct ? 'open' : ''}><summary>逐个选项看：为什么对，为什么错</summary>${question.options.map((option, index) => `<div class="option-reason ${index === question.answer ? 'right-reason' : ''}"><b>${'ABCD'[index]} · ${index === question.answer ? '正确' : '错误'}${index === result.selected && !revealed ? ' · 你的选择' : ''}</b><p>${escapeHtml(option)}</p><p>${escapeHtml(reasons[index])}</p></div>`).join('')}</details>`;
    } else if (!correct && !revealed) {
      diagnosis = `<section class="mistake-diagnosis"><h3>你的计算结果为什么不对？</h3><p>你提交的算式：${escapeHtml(state.session.draft || String(result.value))}；计算值为 ${escapeHtml(result.value)}。题目要求的结果为 ${escapeHtml(answer)}，两者超出允许的舍入误差。</p><p>先检查：${escapeHtml(question.hint)}</p><p>按题目规则计算：${escapeHtml(question.explanation)}</p><small>仅凭最终数值不能确定具体哪一步算错，请对照草稿定位；不把猜测当作你的错误原因。</small></section>`;
    }
    const workedTable = question.worked_table ? `<div class="worked-table-wrap"><p>用10000人把条件看清楚（自编教学展开）：</p><table class="worked-table"><caption>检测结果与真实状态的人数交叉表</caption><thead><tr><th>真实状态</th><th>检测阳性</th><th>检测阴性</th><th>合计</th></tr></thead><tbody>${question.worked_table.rows.map(row => `<tr>${row.map(value => `<td>${escapeHtml(value)}</td>`).join('')}</tr>`).join('')}</tbody></table><p>${escapeHtml(question.worked_table.reading)}</p></div>` : '';
    const walkthrough = `<section class="walkthrough"><h3>一步一步：为什么这样解？</h3><ol>${question.walkthrough.map(step => `<li>${escapeHtml(step)}</li>`).join('')}</ol>${workedTable}${question.pitfall ? `<p class="pitfall"><b>最容易混的地方：</b>${escapeHtml(question.pitfall)}</p>` : ''}<small>以上为课件知识的教学展开，不是教师逐字原话。</small></section>`;
    const simple = question.plain_language;
    const plainLanguage = `<section class="plain-language"><div class="plain-language-title">小拟打个比方 · 先说人话</div><p class="plain-summary">${escapeHtml(simple.plain)}</p><div class="analogy-story"><b>想象一个生活场景</b><p>${escapeHtml(simple.analogy)}</p></div><div class="analogy-mapping"><b>回到这道题，怎么对应？</b><p>${escapeHtml(simple.mapping)}</p></div><p class="analogy-boundary"><b>别把比喻理解过头：</b>${escapeHtml(simple.boundary)}</p><small>类比为自编教学补充，不是老师课件原例；正式定义、计算步骤和原页依据在下方。</small></section>`;
    const explanationWithDiagnosis = `${plainLanguage}${diagnosis}${walkthrough}${assessedContent}`;
    return `<div class="feedback ${revealed ? 'reveal' : correct ? '' : 'wrong'}" role="status" tabindex="-1" id="feedback"><strong>${revealed ? '先理解，再独立重做' : correct ? result.assisted ? '答对了 · 本次有辅助' : '✓ 答对了，向理解再走一步' : '这次没选对，我们拆开看看'}</strong><div class="answer-line">参考答案：${escapeHtml(answer)}</div>${explanationWithDiagnosis}<small>${revealed ? '仅记为看过讲解，不计提交数、答对率或经验。' : result.assisted ? '提示或课件辅助已记录，题目仍留在待巩固中。' : result.xp ? `首次独立答对，获得 ${result.xp} XP。经验不等于掌握度。` : '本题不会重复发放经验；独立重做能更新待巩固状态。'}</small></div>`;
  }
  function parseNumeric(value) {
    const text = String(value).trim().replace(/，/g, ',').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/（/g, '(').replace(/）/g, ')').replace(/％/g, '%').replace(/\s/g, '');
    if (!text || text.length > 160 || /[^0-9.+\-*/()%]/.test(text)) return null;
    const tokens = text.match(/\d*\.\d+|\d+\.?\d*|[+\-*/()%]/g) || [];
    if (tokens.join('') !== text) return null;
    let position = 0;
    function atom() {
      const token = tokens[position++];
      let result;
      if (token === '+' || token === '-') result = (token === '-' ? -1 : 1) * atom();
      else if (token === '(') {
        result = expression();
        if (tokens[position++] !== ')') throw new Error('括号不匹配');
      } else if (token && /^(?:\d*\.\d+|\d+\.?\d*)$/.test(token)) result = Number(token);
      else throw new Error('无法识别的数值');
      if (tokens[position] === '%') { position += 1; result /= 100; }
      return result;
    }
    function term() {
      let result = atom();
      while (['*', '/'].includes(tokens[position])) {
        const operator = tokens[position++];
        const right = atom();
        result = operator === '*' ? result * right : result / right;
      }
      return result;
    }
    function expression() {
      let result = term();
      while (['+', '-'].includes(tokens[position])) {
        const operator = tokens[position++];
        const right = term();
        result = operator === '+' ? result + right : result - right;
      }
      return result;
    }
    try {
      const result = expression();
      return position === tokens.length && Number.isFinite(result) ? result : null;
    } catch { return null; }
  }
  function submit(reveal = false) {
    const question = currentQuestion();
    if (!question) return;
    const session = state.session;
    if (session.results[question.id] && session.results[question.id].status !== 'skipped') return;
    let correct = false;
    let value = null;
    if (!reveal) {
      if (question.type === 'choice') {
        if (selection === null) { notify('先选择一个答案'); return; }
        correct = selection === question.answer;
        value = selection;
      } else {
        value = parseNumeric(numericDraft);
        if (value === null) { document.querySelector('#numeric-error').textContent = '请输入有效数值或算式，例如 (1+4+0)/3；分母不能为零。'; return; }
        correct = Math.abs(value - question.answer) <= question.tolerance;
      }
    }
    const assisted = activeHint || activeSource || reveal;
    const status = reveal ? 'revealed' : correct ? 'correct' : 'wrong';
    const old = state.attempts[question.id] || {graded: 0, firstCorrect: null, rewardEarned: false};
    let xp = 0;
    if (!reveal && !old.graded) old.firstCorrect = correct && !assisted;
    if (!reveal && correct && !assisted && !old.rewardEarned) {
      xp = {基础: 10, 中级: 20, 困难: 30}[question.level];
      old.rewardEarned = true;
      state.xp += xp;
    }
    state.attempts[question.id] = {...old, graded: old.graded + (reveal ? 0 : 1), lastStatus: status, lastAssisted: assisted, lastAnswer: value, updated: new Date().toISOString()};
    const result = {status, correct, assisted, xp, selected: selection, value, date: new Date().toISOString()};
    session.results[question.id] = result;
    if (!reveal) state.history.push({id: question.id, correct: correct && !assisted, assisted, date: result.date});
    save();
    renderQuiz();
    document.querySelector('#feedback')?.focus();
    if (!reveal && state.history.length % 25 === 0) notify('已提交 25 次的小里程碑，建议休息 5 分钟再继续。');
    else if (xp) notify(`+${xp} XP · ${stats().streak >= 3 ? '独立答对连击！' : '稳稳向前一步'}`);
  }
  function next(skip = false) {
    if (!state.session) return;
    const question = currentQuestion();
    if (skip && question) state.session.results[question.id] = {status: 'skipped', date: new Date().toISOString()};
    state.session.cursor += 1;
    Object.assign(state.session, {draft: '', selected: null, hint: false, source: false, scratch: ''});
    selection = null;
    numericDraft = '';
    activeHint = false;
    activeSource = false;
    save();
    renderQuiz();
    window.scrollTo({top: 0, behavior: 'instant'});
    main.focus({preventScroll: true});
  }
  function showSource() {
    const question = currentQuestion();
    if (!question) return;
    if (!state.session.results[question.id] || state.session.results[question.id].status === 'skipped') {
      activeSource = true;
      state.session.source = true;
      save();
    }
    const deck = bank.decks[question.module];
    const pages = question.source_pages.map(page => {
      const source = bank.sources[question.module][page];
      return `<section class="source-page"><h3>第 ${page} 张 · ${escapeHtml(source.title)}</h3><details class="original-slide" open><summary>从这张原PPT提取的文字（非译文）</summary><pre>${escapeHtml(source.original_text || '本页没有提取到可编辑文字，请在原PPT查看图片、公式或图表。')}</pre></details><details class="translated-slide"><summary>中文译文与译注</summary><pre>${escapeHtml(source.text)}</pre></details></section>`;
    }).join('');
    openModal(`<div class="section-eyebrow">SDSC5001 · ORIGINAL SLIDE SOURCE</div><h2>${escapeHtml(question.source)}</h2><p class="source-filename">${escapeHtml(deck.filename)}</p><p><b>怎么找：</b>打开以上原文件，按左侧缩略图顺序定位到第 ${question.source_pages.join('、')} 张，包含封面。原页标题见下方。</p><p><b>题目与原页的关系：</b>${escapeHtml(question.source_scope)}</p><p>作答前查阅记为辅助。原文文字直接从该PPT提取，不是将中文译文翻回英文；文字提取不代表公式排版、图片及图表已经完整核验。</p><p><a class="button small secondary" href="${escapeHtml(deck.href)}" target="_blank" rel="noopener">打开原PPT（手动定位页码） ↗</a></p>${pages}<p class="source-hash">原文件SHA256：${escapeHtml(deck.sha256)}<br>对应中文译文：reader/full-translations/topic-${question.module}.md；含译注，不是教师逐字原话。</p>`);
  }
  function renderResults() {
    const session = state.session;
    const values = Object.values(session.results);
    const graded = values.filter(result => ['correct', 'wrong'].includes(result.status));
    const independentRight = graded.filter(result => result.status === 'correct' && !result.assisted).length;
    const assisted = values.filter(result => result.assisted).length;
    const skipped = values.filter(result => result.status === 'skipped').length;
    const duration = Math.max(1, Math.round((Date.now() - session.started) / 60000));
    const retryIds = session.ids.filter(id => session.results[id]?.status !== 'correct' || session.results[id]?.assisted);
    main.innerHTML = `<section class="results content-card"><div class="results-hero"><span class="results-symbol">✳</span><div class="section-eyebrow" style="justify-content:center">ONE ROUND, ONE STEP FORWARD</div><h1>这一程，走到了终点。</h1><p class="subheading">完成一轮不等于全会了，知道哪里还需巩固也是收获。</p></div><div class="result-stats"><div><b>${graded.length}/${session.ids.length}</b><span>实际提交 · 跳过不算</span></div><div><b>${graded.length ? Math.round(independentRight / graded.length * 100) + '%' : '—'}</b><span>本轮独立答对率</span></div><div><b>${values.reduce((total, result) => total + (result.xp || 0), 0)}</b><span>本轮新增 XP</span></div></div><p class="progress-note" style="text-align:center">查阅辅助 ${assisted} 题 · 跳过 ${skipped} 题 · 本轮历时约 ${duration} 分钟（含暂停）</p><div class="result-actions"><button class="button" data-action="retry-round" ${retryIds.length ? '' : 'disabled'}>重练待巩固 ${retryIds.length} 题</button><button class="button secondary" data-action="sprint">下一轮 50 题</button><button class="button secondary" data-action="export">导出学习记录</button><button class="button ghost" data-action="home">返回地图</button></div><h3 style="font-size:13px;margin:25px 0 10px">本轮足迹</h3>${session.ids.map(id => {
      const question = byId.get(id);
      const result = session.results[id];
      const label = result?.status === 'correct' ? result.assisted ? '辅助答对' : '独立答对' : result?.status === 'wrong' ? '答错待复盘' : result?.status === 'revealed' ? '已看讲解，待重做' : '尚未提交';
      return `<div class="result-item"><strong>${id} · ${label}</strong>${escapeHtml(question.prompt)}</div>`;
    }).join('')}</section>`;
  }
  function renderProgress() {
    const data = stats();
    const studiedModules = new Set(questions.filter(question => state.attempts[question.id]?.graded).map(question => question.module)).size;
    const earned = [data.done >= 1, studiedModules === 9, data.done >= 50, data.done >= 200, data.done >= 500, state.history.some((event, index, history) => index >= 4 && history.slice(index - 4, index + 1).every(item => item.correct))];
    const achievements = [['✦', '第一步', '提交第一道题'], ['◎', '环岛旅行家', '九个模块都留下作答足迹'], ['↗', '稳步探索', '提交50道不同题目'], ['◇', '远征进行时', '提交200道不同题目'], ['♜', '全图探索者', '提交500道不同题目，不等于全掌握'], ['ϟ', '五连击', '连续五次无辅助答对']];
    main.innerHTML = heading('YOUR REAL FOOTPRINTS', '每一步，都有迹可循。', '只统计本网站中的真实作答，不导入聊天成绩，不改变原课程掌握度。') + statCards() + `<div class="content-card"><div class="card-heading">九岛探索记录<span>首次正确率不会被反复重做抬高</span></div><div class="table-wrap"><table class="progress-table"><thead><tr><th>模块</th><th>已提交</th><th>首次独立正确率</th><th>待巩固</th><th>最近独立答对</th></tr></thead><tbody>${bank.modules.map(module => {
      const pool = questions.filter(question => question.module === module.id);
      const done = pool.filter(question => state.attempts[question.id]?.graded);
      const right = done.filter(question => state.attempts[question.id].firstCorrect).length;
      const currentRight = done.filter(question => state.attempts[question.id].lastStatus === 'correct' && !state.attempts[question.id].lastAssisted).length;
      return `<tr><td>${module.icon} ${module.name}</td><td>${done.length}/${pool.length}</td><td>${done.length ? Math.round(right / done.length * 100) + '%' : '—'}</td><td>${pool.filter(question => needsReview(question.id)).length}</td><td>${currentRight}</td></tr>`;
    }).join('')}</tbody></table></div><p class="progress-note">提交数按不同题目计；看答案、跳过不计提交。首次用提示答对也不算首次独立正确。徽章表示练习里程碑，不是知识掌握认证。</p><div class="dialog-actions"><button class="button secondary" data-action="export">↓ 导出JSON备份</button><button class="button secondary" data-action="copy-summary">复制复习摘要</button><button class="button secondary" data-action="import">导入备份</button><button class="text-button" data-action="reset">清空本网站记录</button></div></div><div class="achievement-grid">${achievements.map(([icon, name, description], index) => `<div class="achievement ${earned[index] ? 'earned' : ''}"><span>${icon}</span><h3>${name} ${earned[index] ? '✓' : '· 未解锁'}</h3><p>${description}</p></div>`).join('')}</div>`;
  }
  function navigate(target) {
    const examTypes = {'exam-boolean': 'boolean', 'exam-written': 'written', 'exam-drawing': 'drawing'};
    const initialType = examTypes[target] || 'all';
    if (target === 'lab') target = 'visual';
    if (examTypes[target]) target = 'exam';
    main.onclick = null;
    window.ExamPractice?.dispose();
    window.AssignmentPractice?.dispose();
    if (['visual', 'mindmap', 'exam', 'assignments'].includes(target) && state.session && state.session.cursor < state.session.ids.length && !state.session.results[state.session.ids[state.session.cursor]]) {
      state.session.source = true;
      activeSource = true;
      save();
    }
    view = target;
    const breadcrumbs = {home: '探索地图', practice: '选择题自由练习', exam: '判断、大题与画图', assignments: 'Assignment 练习', wrong: '错题补给站', bookmarks: '收藏口袋', progress: '我的战绩', quiz: '探索进行中'};
    document.querySelector('#breadcrumb').textContent = {visual: '图解公式 · 做题前看', mindmap: '思维导图 · 知识串联'}[view] || breadcrumbs[view] || '学习空间';
    updateNav();
    if (view === 'home') renderHome();
    else if (view === 'progress') renderProgress();
    else if (view === 'quiz') renderQuiz();
    else if (view === 'exam') window.ExamPractice.render({main, bank, escapeHtml, storageKey, notify, initialType});
    else if (view === 'assignments') window.AssignmentPractice.render({main, escapeHtml, storageKey, notify});
    else if (view === 'visual' || view === 'mindmap') window.LearningSpace.render(view, {main, bank, heading, escapeHtml, openModal, navigate, practice: module => {
      includeVariants = false;
      filters = {module: String(module), level: state.level, status: 'all', search: ''};
      listPage = 0;
      navigate('practice');
    }, hasSession: Boolean(state.session && state.session.cursor < state.session.ids.length)});
    else renderList();
    if (persistenceIssue) main.insertAdjacentHTML('afterbegin', `<div class="warning-banner" role="alert">${persistenceIssue}</div>`);
    window.scrollTo({top: 0, behavior: 'instant'});
  }
  function exportData() {
    const payload = {app: 'sdsc5001-playground', bankVersion: bank.version, exported: new Date().toISOString(), state};
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `机器学习游乐场-学习记录-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      try {
        if (file.size > 5000000) throw new Error('文件过大');
        const payload = JSON.parse(await file.text());
        const restored = payload.state;
        if (payload.app !== 'sdsc5001-playground' || payload.bankVersion !== bank.version || restored?.version !== 1 || !restored.attempts || Array.isArray(restored.attempts) || !Array.isArray(restored.history) || !Array.isArray(restored.bookmarks) || !validSession(restored.session) || !Number.isFinite(restored.xp) || restored.xp < 0 || !['基础', '中级', '困难', '全部'].includes(restored.level)) throw new Error('备份格式不匹配');
        if (Object.entries(restored.attempts).some(([id, attempt]) => !byId.has(id) || !attempt || !Number.isInteger(attempt.graded) || attempt.graded < 0 || !['correct', 'wrong', 'revealed'].includes(attempt.lastStatus))) throw new Error('作答记录不合法');
        if (restored.bookmarks.some(id => !byId.has(id)) || restored.history.some(event => !byId.has(event.id) || typeof event.correct !== 'boolean')) throw new Error('题目编号不匹配');
        openModal('<h2>用备份替换本地记录？</h2><p>这会替换本浏览器里本网站的作答、收藏与当前轮次，不影响其他学习应用。建议先关闭此窗口并导出现有记录。</p><button class="button" id="confirm-import">确认替换</button>');
        document.querySelector('#confirm-import').onclick = () => { state = restored; save(); closeModal(); navigate('progress'); notify('备份已导入'); };
      } catch (error) { notify(`无法导入：${error.message}`); }
    };
    input.click();
  }
  function about() {
    openModal(`<div class="section-eyebrow">BUILT FOR UNDERSTANDING</div><h2>${questions.length} 道题，一张诚实的地图。</h2><p>覆盖 SDSC5001 的九讲课件。基础${questions.filter(question => question.level === '基础').length}题、中级${questions.filter(question => question.level === '中级').length}题、困难${questions.filter(question => question.level === '困难').length}题；${questions.filter(question => question.type === 'choice').length}道单选、140道数值填空。默认从中级开始。</p><p>${conceptCount}道独立概念/应用题（其中${extraCount}道为新增补缺题），加上63组计算题型的392道数值变式，共${questions.length}题。数值变式会明确标识，不声称是500种独立题型或500个知识点。覆盖九模块不代表穷尽每页课件。</p><p>所有题目均为依据本地课件的自编练习，不是官方真题。每题附页码与课件中文译文摘录。程序检查数量、结构及数值性质，但不声称已完成独立逐题人工审校；如有疑问，请记录反馈。</p><p>一天刷完是可选冲刺目标，不是掌握保证。按每题1–2分钟估算，单作答约10–19小时，另加复盘与休息。更建议每轮50题，每25次提交休息。</p><p>网站不联网、不调用模型、不上传资料。进度仅存当前浏览器，不自动同步到其他设备，也不改写原课程的掌握度。清理浏览器数据可能丢失记录，请定期导出备份。</p><p>数值输入有独立算式解析器，不执行输入代码；网页不需要外部字体或资源。</p>`);
  }
  document.querySelector('#about-button').addEventListener('click', about);
  document.querySelector('#close-modal').addEventListener('click', closeModal);
  document.querySelector('#modal').addEventListener('click', event => { if (event.target === event.currentTarget) { const rectangle = event.target.getBoundingClientRect(); if (event.clientX < rectangle.left || event.clientX > rectangle.right || event.clientY < rectangle.top || event.clientY > rectangle.bottom) closeModal(); } });
  document.querySelectorAll('[data-nav]').forEach(button => button.addEventListener('click', () => {
    listPage = 0;
    if (button.dataset.nav === 'practice') includeVariants = false;
    filters = {module: 'all', level: button.dataset.nav === 'practice' ? state.level : '全部', status: 'all', search: ''};
    navigate(button.dataset.nav);
  }));
  document.querySelector('.brand').addEventListener('click', event => { event.preventDefault(); navigate('home'); });
  main.addEventListener('click', event => {
    const levelButton = event.target.closest('[data-level]');
    if (levelButton) { state.level = levelButton.dataset.level; filters.level = state.level; save(); renderHome(); return; }
    const moduleButton = event.target.closest('[data-module]');
    if (moduleButton) {
      includeVariants = false;
      filters = {module: moduleButton.dataset.module, level: state.level, status: 'all', search: ''};
      listPage = 0;
      navigate('practice');
      return;
    }
    const questionButton = event.target.closest('[data-question]');
    if (questionButton) { startSession([byId.get(questionButton.dataset.question)], '单题探索'); return; }
    const optionButton = event.target.closest('[data-option]');
    if (optionButton && !optionButton.disabled) {
      selection = Number(optionButton.dataset.option);
      state.session.selected = selection;
      save();
      main.querySelectorAll('[data-option]').forEach(button => { const selected = Number(button.dataset.option) === selection; button.classList.toggle('selected', selected); button.setAttribute('aria-pressed', selected); });
      main.querySelector('[data-action="submit-answer"]').disabled = false;
      return;
    }
    const button = event.target.closest('[data-action]');
    if (!button || button.disabled) return;
    const action = button.dataset.action;
    if (action === 'home' || action === 'leave-quiz') navigate('home');
    else if (action === 'resume') navigate('quiz');
    else if (action === 'sprint') {
      let pool = questions.filter(question => !state.attempts[question.id]?.graded && (state.level === '全部' || question.level === state.level));
      const studiedFamilies = new Set(questions.filter(question => state.attempts[question.id]?.graded).map(reviewKey));
      pool = distinctFamilies(pool.filter(question => !studiedFamilies.has(reviewKey(question))));
      if (!pool.length) { notify('当前难度已无未练过的题型；不代表全部变式或所有知识点已掌握。可到选择题自由练习开启变式，或复盘错题。'); return; }
      startSession(pool, `${state.level} · 去重题型远征（最多50题）`, 50);
    } else if (action === 'start-filtered') startSession(filteredQuestions(), '自选路线');
    else if (action === 'random-filtered') {
      const pool = filteredQuestions().map(question => ({question, order: Math.random()})).sort((left, right) => left.order - right.order).slice(0, 10).map(item => item.question);
      startSession(pool, '随机十题挑战');
    } else if (action === 'next-page' || action === 'previous-page') { listPage += action === 'next-page' ? 1 : -1; renderList(); window.scrollTo(0, 0); }
    else if (action === 'show-all-module') { filters = {module: filters.module, level: '全部', status: 'all', search: '', priority: 'all', batch: 'all'}; includeVariants = true; listPage = 0; renderList(); }
    else if (action === 'clear-filters') { filters = {module: 'all', level: '全部', status: 'all', search: ''}; listPage = 0; renderList(); }
    else if (action === 'submit-answer') submit();
    else if (action === 'next-question') next();
    else if (action === 'skip-question') next(true);
    else if (action === 'hint') { activeHint = true; state.session.hint = true; save(); renderQuiz(); }
    else if (action === 'source') showSource();
    else if (action === 'reveal') {
      openModal('<h2>先看讲解，再回来独立做</h2><p>这次只会记为“看过讲解”，不会算答对或发放经验。题目会进入待巩固，方便之后重做。</p><button class="button" id="confirm-reveal">查看讲解</button>');
      document.querySelector('#confirm-reveal').onclick = () => { closeModal(); submit(true); };
    } else if (action === 'bookmark') {
      const id = currentQuestion().id;
      if (state.bookmarks.includes(id)) state.bookmarks = state.bookmarks.filter(saved => saved !== id);
      else state.bookmarks.push(id);
      save();
      const saved = state.bookmarks.includes(id);
      button.textContent = saved ? '★' : '☆';
      button.setAttribute('aria-pressed', saved);
      button.setAttribute('aria-label', saved ? '取消收藏' : '收藏题目');
      notify(saved ? '已放入收藏口袋' : '已取消收藏');
    } else if (action === 'retry-round') {
      const pool = state.session.ids.filter(id => state.session.results[id]?.status !== 'correct' || state.session.results[id]?.assisted).map(id => byId.get(id));
      startSession(pool, '本轮巩固', Infinity, true);
    } else if (action === 'export') exportData();
    else if (action === 'import') importData();
    else if (action === 'copy-summary') {
      const data = stats();
      const text = `SDSC5001 机器学习游乐场\n已提交不同题目：${data.done}/${questions.length}\n首次独立答对率：${data.accuracy ?? '—'}%\n待巩固：${data.wrong}\n待巩固题号：${questions.filter(question => needsReview(question.id)).map(question => question.id).join('、')}\n自编题，非官方真题。`;
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => notify('摘要已复制，可粘贴给助教继续复习')).catch(() => openModal(`<h2>复制复习摘要</h2><pre>${escapeHtml(text)}</pre>`));
      else openModal(`<h2>复制复习摘要</h2><pre>${escapeHtml(text)}</pre>`);
    } else if (action === 'report') {
      const question = currentQuestion();
      openModal(`<h2>留下题目疑点</h2><p>${question.id} · ${question.source}</p><label for="report-text">哪里让你觉得不对？</label><textarea id="report-text" style="width:100%;min-height:110px;padding:10px;margin:10px 0;border:1px solid #d7dcca;border-radius:8px"></textarea><button class="button" id="save-report">保存到学习备份中</button>`);
      document.querySelector('#save-report').onclick = () => {
        const text = document.querySelector('#report-text').value.trim();
        if (!text) { notify('先写下疑点'); return; }
        state.reports = [...(state.reports || []), {id: question.id, text, date: new Date().toISOString()}];
        save(); closeModal(); notify('疑点已保存，导出学习记录时会一起带上；未自动发送给任何服务。');
      };
    } else if (action === 'reset') {
      openModal('<h2>清空本网站的学习记录？</h2><p>这是不可撤回的本地清空，包括作答、收藏和当前轮次。不会改动原学习网站或课程文件。建议先导出备份。</p><button class="button" id="confirm-reset">确认清空本网站记录</button>');
      document.querySelector('#confirm-reset').onclick = () => { state = {version: 1, attempts: {}, bookmarks: [], history: [], session: null, level: '中级', xp: 0}; filters.level = '中级'; save(); closeModal(); navigate('home'); notify('本网站记录已清空'); };
    }
  });
  main.addEventListener('change', event => {
    if (event.target.id === 'variant-filter') { includeVariants = event.target.value === 'all'; listPage = 0; renderList(); return; }
    const map = {'batch-filter': 'batch', 'module-filter': 'module', 'level-filter': 'level', 'status-filter': 'status', 'priority-filter': 'priority'};
    if (map[event.target.id]) { filters[map[event.target.id]] = event.target.value; listPage = 0; renderList(); }
  });
  main.addEventListener('input', event => {
    if (event.target.id === 'numeric-input') { numericDraft = event.target.value; state.session.draft = numericDraft; save(); }
    else if (event.target.id === 'scratch-input') { state.session.scratch = event.target.value; save(); }
    else if (event.target.id === 'search-filter') {
      if (event.isComposing) return;
      const position = event.target.selectionStart;
      filters.search = event.target.value;
      listPage = 0;
      renderList();
      const input = document.querySelector('#search-filter');
      input.focus();
      if (input.setSelectionRange) { try { input.setSelectionRange(position, position); } catch {} }
    }
  });
  main.addEventListener('compositionend', event => {
    if (event.target.id === 'search-filter') event.target.dispatchEvent(new Event('input', {bubbles: true}));
  });
  document.addEventListener('keydown', event => {
    if (view !== 'quiz' || document.querySelector('#modal').open || event.ctrlKey || event.metaKey || event.altKey || event.repeat || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    const question = currentQuestion();
    if (!question) return;
    if (/^[1-4]$/.test(event.key) && question.type === 'choice') main.querySelector(`[data-option="${Number(event.key) - 1}"]`)?.click();
    else if (event.key === 'Enter' && !['BUTTON', 'SUMMARY'].includes(event.target.tagName)) {
      event.preventDefault();
      const result = state.session.results[question.id];
      if (result && result.status !== 'skipped') next(); else submit();
    }
  });
  save();
  function openPracticeLink() {
    const route = location.hash.slice(1);
    if (route.startsWith('map-') || route === 'chapter-map') {
      if (view !== 'mindmap') navigate('mindmap');
      document.getElementById(route)?.scrollIntoView();
      return;
    }
    navigate(['exam', 'exam-boolean', 'exam-written', 'exam-drawing', 'assignments'].includes(route) ? route : 'home');
  }
  window.addEventListener('hashchange', openPracticeLink);
  openPracticeLink();
  window.SprintApp = {parseNumeric};
})();
