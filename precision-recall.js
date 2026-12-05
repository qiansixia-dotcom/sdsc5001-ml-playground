(() => {
  'use strict';
  const modes = {
    precision: {name: '精确率 Precision', ask: '机器说“阳性”的人里面，有多少真的患病？', group: '机器说阳性的人', keys: ['TP', 'FP'], numerator: 'TP', condition: 'P(真正患病 | 机器说阳性)', formula: 'TP / (TP + FP)', memory: '精确：机器喊来的这群人，喊得准不准？', denominator: 'predictedPositive'},
    recall: {name: '召回率 Recall', ask: '真正患病的人里面，有多少被机器找出来？', group: '真正患病的人', keys: ['TP', 'FN'], numerator: 'TP', condition: 'P(机器说阳性 | 真正患病)', formula: 'TP / (TP + FN)', memory: '召回：真正需要找的人，找全了没有？', denominator: 'actualPositive'},
    negative: {name: '再看“阴性里面”', ask: '机器说“阴性”的人里面，有多少其实仍患病？', group: '机器说阴性的人', keys: ['FN', 'TN'], numerator: 'FN', condition: 'P(真正患病 | 机器说阴性)', formula: 'FN / (FN + TN)', memory: '题目说“阴性里面”，就只去阴性这一列数人。这不是召回率，也不是精确率。', denominator: 'predictedNegative'}
  };
  const rooms = {
    TP: {name: '找对了', actual: '真患病', predicted: '说阳性', color: '#957bac'},
    FN: {name: '漏掉了', actual: '真患病', predicted: '说阴性', color: '#bd924e'},
    FP: {name: '误报了', actual: '没患病', predicted: '说阳性', color: '#c3816d'},
    TN: {name: '排对了', actual: '没患病', predicted: '说阴性', color: '#769783'}
  };
  const presets = {
    simple: {TP: 15, FN: 5, FP: 10, TN: 70},
    previous: {TP: 90, FN: 10, FP: 495, TN: 9405},
    slides: {TP: 81, FN: 252, FP: 23, TN: 9644}
  };
  function validCounts(counts) {
    return Object.keys(rooms).every(key => Number.isSafeInteger(counts[key]) && counts[key] >= 0) && Object.values(counts).reduce((sum, value) => sum + value, 0) <= 1000000;
  }
  function calculate(counts, mode) {
    const definition = modes[mode];
    if (!definition || !validCounts(counts)) throw new Error('需要四个非负整数，总人数不超过100万。');
    const numerator = counts[definition.numerator];
    const denominator = definition.keys.reduce((sum, key) => sum + counts[key], 0);
    return {numerator, denominator, ratio: denominator ? numerator / denominator : null, total: Object.values(counts).reduce((sum, value) => sum + value, 0)};
  }
  const percent = value => value === null ? '未定义' : `${Number((value * 100).toFixed(2))}%`;
  function people(count, color, description) {
    const shown = Math.min(count, 80);
    const height = Math.max(24, Math.ceil(shown / 10) * 21);
    let body = '';
    for (let index = 0; index < shown; index += 1) {
      const horizontal = 10 + index % 10 * 21;
      const vertical = 5 + Math.floor(index / 10) * 21;
      body += `<circle cx="${horizontal}" cy="${vertical}" r="3.2"/><rect x="${horizontal - 4.2}" y="${vertical + 4.5}" width="8.4" height="9" rx="3"/>`;
    }
    return `<svg viewBox="0 0 210 ${height}" role="img" aria-label="${description}，${count}人${count > shown ? '，图标为缩略展示' : '，每个小人代表1人'}"><g fill="${color}">${body}</g></svg>`;
  }
  function mount(host, {escapeHtml: esc, source}) {
    let counts = {...presets.simple};
    let mode = 'precision';
    let step = 1;
    let quizIndex = 0;
    let denominatorChosen = false;
    const quizModes = ['precision', 'recall', 'negative'];
    host.innerHTML = `<header class="pr-heading"><span class="section-eyebrow">先圈人，再写除法</span><h2>精确率和召回率，分母到底是谁？</h2><p>先别背TP、FP。把同一批人放进四个房间：<b>横着看真实情况，竖着看机器说什么。</b>题目问“哪群人里面”，就先圈住那群人。</p></header>
      <div class="pr-presets" role="group" aria-label="切换人数例子"><button class="button small secondary" data-pr-preset="simple">简单100人例子</button><button class="button small secondary" data-pr-preset="previous">你之前的10000人题</button><button class="button small secondary" data-pr-preset="slides">课件信用卡例子</button></div>
      <p id="pr-example-note" class="learning-note">当前为自编100人教学例子；“患病”只用于解释二分类，不是医疗建议。</p>
      <div class="pr-modes" role="group" aria-label="选择要圈的那群人">${Object.entries(modes).map(([key, value]) => `<button data-pr-mode="${key}" aria-pressed="${key === mode}">${esc(value.name)}<small>${esc(value.ask)}</small></button>`).join('')}</div>
      <div class="pr-step-buttons" role="group" aria-label="分步看解法"><button data-pr-step="1">① 先圈分母</button><button data-pr-step="2">② 再找分子</button><button data-pr-step="3">③ 最后写除法</button></div>
      <div class="pr-workspace"><div><p class="pr-orientation">行 = 实际情况　／　列 = 机器的判断</p><div id="pr-matrix" class="pr-matrix"></div><p class="pr-symbol-note">同一格小人的真实情况与预测相同。每格最多画80个；大样本时只作缩略，计算以人数为准。</p></div><aside id="pr-explanation" class="pr-explanation" aria-live="polite"></aside></div>
      <div class="pr-controls"><label>真正患病的人中，机器找出几个？<output id="pr-tp-value"></output><input id="pr-tp-slider" type="range" min="0" step="1"></label><label>未患病的人中，机器误报几个？<output id="pr-fp-value"></output><input id="pr-fp-slider" type="range" min="0" step="1"></label><p>每条滑块只在同一真实人群内移动人，不改变患病/未患病总人数。两项独立调节，不代表一个实际分类器的阈值能实现任意组合。</p></div>
      <details class="pr-custom"><summary>把你题目里的四个人数填进来</summary><div>${Object.entries(rooms).map(([key, room]) => `<label>${key} · ${room.name}<input data-pr-count="${key}" type="number" min="0" max="1000000" step="1" value="${counts[key]}"></label>`).join('')}</div><button class="button small secondary" data-pr-apply>用这些人数画图</button><p id="pr-input-error" role="alert"></p></details>
      <div id="pr-comparison" class="pr-comparison"></div>
      <section class="pr-quiz"><span class="section-eyebrow">跟着图练 · 不计XP</span><h3>现在只练一件事：选分母</h3><div id="pr-quiz-body"></div></section>
      <div class="pr-sources"><b>这张图依据哪里？</b><p>按你的复习需要放在“概率与统计”里：条件概率来自Topic1第13张；精确率、召回率的正式定义在Topic6第46张，不把它们假称为Topic1原有术语。</p>${source(1, 13)}${source(6, 46)}${source(6, 47)}<p>四房间图与分步练习是自编教学辅助。检测中常把真正患病设为正类；换任务时，先确认题目把哪一类定义为正类。</p></div>`;
    const drawQuiz = () => {
      denominatorChosen = false;
      const definition = modes[quizModes[quizIndex]];
      const totals = {predictedPositive: counts.TP + counts.FP, actualPositive: counts.TP + counts.FN, predictedNegative: counts.FN + counts.TN, all: Object.values(counts).reduce((sum, value) => sum + value, 0)};
      const names = {predictedPositive: '机器说阳性的人', actualPositive: '真正患病的人', predictedNegative: '机器说阴性的人', all: '全部人'};
      host.querySelector('#pr-quiz-body').innerHTML = `<p><b>第${quizIndex + 1}/3题：</b>${esc(definition.ask)}<br><small>使用上图当前人数。先别算，选出该放在分母的那群人。</small></p><div class="pr-quiz-options">${Object.entries(names).map(([key, name]) => `<button data-pr-denominator="${key}" class="button secondary small">${name} · ${totals[key]}人</button>`).join('')}</div><p id="pr-quiz-feedback" role="status" aria-live="polite"></p><div id="pr-quiz-calculation" hidden><label>把这群人作为分母，你算出的比例是？<input id="pr-quiz-answer" type="text" inputmode="decimal" placeholder="例如60%、0.6或15/25"></label><button class="button small" data-pr-check>核对这一步</button><p id="pr-answer-feedback" role="status" aria-live="polite"></p></div><button class="button secondary small" data-pr-next>换下一种问法 →</button>`;
    };
    const draw = () => {
      const definition = modes[mode];
      const result = calculate(counts, mode);
      host.querySelectorAll('[data-pr-mode]').forEach(button => button.setAttribute('aria-pressed', button.dataset.prMode === mode));
      host.querySelectorAll('[data-pr-step]').forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.prStep) === step));
      const room = key => {
        const selected = definition.keys.includes(key);
        const numerator = step >= 2 && key === definition.numerator;
        const info = rooms[key];
        return `<article class="pr-room ${selected ? 'in-group' : 'outside-group'} ${numerator ? 'is-numerator' : ''}" data-pr-room="${key}" aria-label="${info.actual}，${info.predicted}，${counts[key]}人${selected ? '，属于分母人群' : '，不属于分母人群'}${numerator ? '，同时属于分子' : ''}"><div class="pr-room-title"><b>${key} · ${info.name}</b><strong>${counts[key]}<small>人</small></strong></div><span class="pr-room-role">${numerator ? '★ 分子，也在分母里' : selected ? '✓ 计入分母' : '本题先不数这格'}</span>${people(counts[key], info.color, `${info.actual}且${info.predicted}`)}</article>`;
      };
      host.querySelector('#pr-matrix').innerHTML = `<div class="pr-axis-corner">共${result.total}人</div><div class="pr-column-label">机器说阳性 ＋<small>${counts.TP + counts.FP}人</small></div><div class="pr-column-label">机器说阴性 −<small>${counts.FN + counts.TN}人</small></div><div class="pr-row-label">真正患病<small>${counts.TP + counts.FN}人</small></div>${room('TP')}${room('FN')}<div class="pr-row-label">未患病<small>${counts.FP + counts.TN}人</small></div>${room('FP')}${room('TN')}`;
      host.querySelector('#pr-explanation').innerHTML = `<span class="pr-focus-label">这道题正在问</span><h3>${esc(definition.ask)}</h3><p class="pr-memory">${esc(definition.memory)}</p><ol class="pr-reasoning"><li><b>分母：先限定“${definition.group}”</b><p>${definition.keys.map(key => `${key} ${counts[key]}人`).join(' ＋ ')} = <strong>${result.denominator}人</strong>。灰掉的两格先不数。</p></li>${step >= 2 ? `<li><b>分子：在圈内找“${mode === 'recall' ? '被机器找出' : '真正患病'}”的人</b><p>只剩${definition.numerator}这一格，共<strong>${result.numerator}人</strong>。分子必须已经在分母那群人里。</p></li>` : ''}${step === 3 ? `<li><b>写除法：圈内目标人数 ÷ 圈内总人数</b><div class="pr-equation"><span class="pr-fraction"><span>${result.numerator}</span><span>${result.denominator}</span></span><strong>= ${percent(result.ratio)}</strong></div>${result.ratio === null ? '<p>分母为0，没有这群人；本例该条件比例未定义，不写成0%。</p>' : `<div class="pr-ratio-track" role="img" aria-label="所圈人群中目标占${percent(result.ratio)}"><span style="width:${result.ratio * 100}%"></span></div>`}<p>${esc(definition.formula)}<br>${esc(definition.condition)}</p></li>` : ''}</ol><p class="pr-vertical-bar">看到 P(A | B)，先读竖线<b>右边B</b>：只在B那群人里，问A占多少。</p>`;
      const actualPositive = counts.TP + counts.FN;
      const actualNegative = counts.FP + counts.TN;
      for (const [name, maximum, value] of [['tp', actualPositive, counts.TP], ['fp', actualNegative, counts.FP]]) {
        const slider = host.querySelector(`#pr-${name}-slider`);
        slider.max = maximum;
        slider.value = value;
        slider.disabled = maximum === 0;
        host.querySelector(`#pr-${name}-value`).textContent = `${value} / ${maximum}人`;
      }
      host.querySelectorAll('[data-pr-count]').forEach(input => { if (document.activeElement !== input) input.value = counts[input.dataset.prCount]; });
      host.querySelector('#pr-comparison').innerHTML = `<b>别把它们当一回事：</b><p>精确率圈“机器说阳性”的<b>一列</b>；召回率圈“真正患病”的<b>一行</b>。分子都是TP，分母不同。</p>${step === 3 ? `<div><span>精确率：${counts.TP} / ${counts.TP + counts.FP} = ${percent(calculate(counts, 'precision').ratio)}</span><span>召回率：${counts.TP} / ${counts.TP + counts.FN} = ${percent(calculate(counts, 'recall').ratio)}</span></div>` : '<p>“找出来的准不准”与“该找的找全没”是两件事。点击③再比较实际比例。</p>'}<p class="learning-note">准确率Accuracy又是另一个指标：(TP+TN)/总人数，问的是所有人里一共判对多少，不等于精确率。</p>`;
    };
    host.addEventListener('input', event => {
      if (event.target.id === 'pr-tp-slider') {
        const actualPositive = counts.TP + counts.FN;
        counts.TP = event.target.valueAsNumber;
        counts.FN = actualPositive - counts.TP;
      } else if (event.target.id === 'pr-fp-slider') {
        const actualNegative = counts.FP + counts.TN;
        counts.FP = event.target.valueAsNumber;
        counts.TN = actualNegative - counts.FP;
      } else return;
      draw();
      drawQuiz();
    });
    host.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.prMode) { mode = button.dataset.prMode; step = 1; }
      else if (button.dataset.prStep) step = Number(button.dataset.prStep);
      else if (button.dataset.prPreset) {
        counts = {...presets[button.dataset.prPreset]};
        step = 1;
        host.querySelector('#pr-example-note').textContent = button.dataset.prPreset === 'slides' ? '当前数据来自Topic6第47张信用卡违约例子。为沿用图示，图中“患病”对应实际违约，“阳性”对应预测违约；正类=违约。' : button.dataset.prPreset === 'previous' ? '重现你之前练的自编检测题：10000人，100人患病，灵敏度90%、特异度95%。不是Topic1药物检测原例的数字。' : '当前为自编100人教学例子；“患病”只用于解释二分类，不是医疗建议。';
        host.querySelector('#pr-input-error').textContent = '';
        drawQuiz();
      } else if (button.hasAttribute('data-pr-apply')) {
        const draft = Object.fromEntries([...host.querySelectorAll('[data-pr-count]')].map(input => [input.dataset.prCount, input.valueAsNumber]));
        if (!validCounts(draft)) { host.querySelector('#pr-input-error').textContent = '四格都要填0或正整数，总人数不超过100万。尚未应用，图中仍是上次有效数据。'; return; }
        counts = draft;
        host.querySelector('#pr-input-error').textContent = '';
        host.querySelector('#pr-example-note').textContent = '当前为你填入的四格人数；只演示这些人数下的条件比例，不验证原题的抽样或模型假设。';
        drawQuiz();
      } else if (button.dataset.prDenominator) {
        const definition = modes[quizModes[quizIndex]];
        denominatorChosen = button.dataset.prDenominator === definition.denominator;
        host.querySelector('#pr-quiz-feedback').textContent = denominatorChosen ? `对，这里限定的是“${definition.group}”。现在只在这群人里找分子。` : `这群人不对。题目问“${definition.group}里面”，先圈这群人；不是看谁的数字更大，也不是默认除以总人数。`;
        host.querySelector('#pr-quiz-calculation').hidden = !denominatorChosen;
        return;
      } else if (button.hasAttribute('data-pr-check')) {
        if (!denominatorChosen) return;
        const result = calculate(counts, quizModes[quizIndex]);
        const answer = window.SprintApp.parseNumeric(host.querySelector('#pr-quiz-answer').value);
        host.querySelector('#pr-answer-feedback').textContent = result.ratio === null ? '这群人是0人，不能除以0；本例比例未定义。' : answer === null ? '请输入比例，例如60%、0.6或15/25；不用只写“60”。' : Math.abs(answer - result.ratio) <= .00005 ? `这一步对了：${result.numerator}/${result.denominator} = ${percent(result.ratio)}。关键是先选对那群人，不是背字母。` : `再看分子分母：圈内目标是${result.numerator}人，整群是${result.denominator}人，所以写${result.numerator}/${result.denominator}。百分比要带%，不能把60当成60%。`;
        return;
      } else if (button.hasAttribute('data-pr-next')) { quizIndex = (quizIndex + 1) % quizModes.length; drawQuiz(); return; }
      else return;
      draw();
    });
    draw();
    drawQuiz();
  }
  window.PrecisionRecall = {mount, calculate, validCounts, presets};
})();
