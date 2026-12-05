(() => {
  'use strict';
  const functions = {
    sin: [1, Math.sin], cos: [1, Math.cos], tan: [1, Math.tan],
    exp: [1, Math.exp], log: [1, Math.log], ln: [1, Math.log],
    sqrt: [1, Math.sqrt], abs: [1, Math.abs], floor: [1, Math.floor],
    ceil: [1, Math.ceil], min: [2, Math.min], max: [2, Math.max],
    pow: [2, Math.pow], sigmoid: [1, value => value >= 0 ? 1 / (1 + Math.exp(-value)) : Math.exp(value) / (1 + Math.exp(value))]
  };
  const constants = {pi: Math.PI, e: Math.E};
  function normalize(input) {
    if (input.length > 600) throw new Error('公式最长600字符；请拆开复杂表达式。');
    let expression = input.trim().replace(/−|–/g, '-').replace(/×|·|\\cdot|\\times/g, '*').replace(/÷/g, '/').replace(/π|\\pi/g, 'pi').replace(/λ|\\lambda/g, 'lambda').replace(/α|\\alpha/g, 'alpha').replace(/β|\\beta/g, 'beta').replace(/γ|\\gamma/g, 'gamma').replace(/θ|\\theta/g, 'theta').replace(/μ|\\mu/g, 'mu').replace(/σ|\\sigma/g, 'sigma').replace(/²/g, '^2').replace(/³/g, '^3').replace(/\\left|\\right/g, '').replace(/\\(?:sin|cos|tan|exp|log|ln|sqrt)/g, name => name.slice(1));
    for (let index = 0; index < 10 && /\\frac\{([^{}]*)\}\{([^{}]*)\}/.test(expression); index += 1) expression = expression.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '(($1)/($2))');
    expression = expression.replace(/[{}]/g, bracket => bracket === '{' ? '(' : ')');
    if (/^\s*(?:y|z|f\(x(?:\s*,\s*y)?\))\s*=/.test(expression)) expression = expression.slice(expression.indexOf('=') + 1);
    if (!expression || /[=\\;\[\]<>!:'"`]/.test(expression)) throw new Error('请输入可计算的右侧表达式。暂不支持求和符号、矩阵、微分方程、不等式或任意LaTeX。');
    return expression;
  }
  function compile(input) {
    const expression = normalize(input);
    const tokens = [];
    const matcher = /\s*(?:(\d+(?:\.\d*)?|\.\d+)(?:[eE]([+-]?\d+))?|([a-zA-Z_][a-zA-Z_0-9]*)|([+\-*/^(),]))/gy;
    let offset = 0;
    while (offset < expression.length) {
      if (!expression.slice(offset).trim()) break;
      matcher.lastIndex = offset;
      const match = matcher.exec(expression);
      if (!match) throw new Error(`无法识别第${offset + 1}个字符附近的内容。`);
      tokens.push(match[1] ? {type: 'number', value: Number(match[1] + (match[2] ? `e${match[2]}` : ''))} : match[3] ? {type: 'name', value: match[3]} : {type: match[4]});
      offset = matcher.lastIndex;
    }
    if (tokens.length > 220) throw new Error('运算项太多，请拆成更小的公式。');
    let position = 0;
    const variables = new Set();
    const peek = type => tokens[position]?.type === type;
    const take = type => { if (!peek(type)) throw new Error(`此处需要 ${type}；请检查括号、参数和运算符。`); return tokens[position++]; };
    function primary() {
      if (peek('number')) return {kind: 'constant', value: take('number').value};
      if (peek('(')) { take('('); const node = sum(); take(')'); return node; }
      if (peek('name')) {
        const name = take('name').value;
        if (Object.hasOwn(functions, name)) {
          take('(');
          const args = [sum()];
          while (peek(',')) { take(','); args.push(sum()); }
          take(')');
          if (args.length !== functions[name][0]) throw new Error(`${name} 需要${functions[name][0]}个参数。`);
          return {kind: 'call', name, args};
        }
        if (Object.hasOwn(constants, name)) return {kind: 'constant', value: constants[name]};
        if (name.length > 1 && peek('(')) throw new Error(`不支持函数 ${name}；若是乘法，请写 ${name}*(...)。`);
        if (!/^[a-z][a-z0-9_]{0,11}$/.test(name) || ['constructor', 'prototype', '__proto__'].includes(name)) throw new Error('变量请使用小写英文名称，最多12字符；乘法请明确写 *。');
        variables.add(name);
        return {kind: 'variable', name};
      }
      throw new Error('这里缺少数字、变量或括号表达式。');
    }
    function power() {
      const left = primary();
      if (peek('^')) { take('^'); return {kind: 'binary', operator: '^', left, right: unary()}; }
      return left;
    }
    function unary() {
      if (peek('+') || peek('-')) { const operator = tokens[position++].type; return {kind: 'unary', operator, value: unary()}; }
      return power();
    }
    function product() {
      let left = unary();
      while (peek('*') || peek('/') || peek('number') || peek('name') || peek('(')) {
        const operator = peek('*') || peek('/') ? tokens[position++].type : '*';
        left = {kind: 'binary', operator, left, right: unary()};
      }
      return left;
    }
    function sum() {
      let left = product();
      while (peek('+') || peek('-')) { const operator = tokens[position++].type; left = {kind: 'binary', operator, left, right: product()}; }
      return left;
    }
    const root = sum();
    if (position !== tokens.length) throw new Error('公式有多余括号或未识别的运算。');
    function evaluate(node, scope) {
      if (node.kind === 'constant') return node.value;
      if (node.kind === 'variable') return Object.hasOwn(scope, node.name) ? Number(scope[node.name]) : NaN;
      if (node.kind === 'unary') return (node.operator === '-' ? -1 : 1) * evaluate(node.value, scope);
      if (node.kind === 'call') return functions[node.name][1](...node.args.map(arg => evaluate(arg, scope)));
      const left = evaluate(node.left, scope);
      const right = evaluate(node.right, scope);
      return node.operator === '+' ? left + right : node.operator === '-' ? left - right : node.operator === '*' ? left * right : node.operator === '/' ? (right === 0 ? NaN : left / right) : left ** right;
    }
    return {expression, variables: [...variables].sort(), evaluate: scope => evaluate(root, scope)};
  }
  const presets = [
    ['直线与残差', 'a*x+b', 'curve', {a: 2, b: 1}, '调斜率a和截距b，观察预测直线。'],
    ['Logistic概率', 'sigmoid(a*x+b)', 'curve', {a: 1, b: 0}, '线性得分经过S形函数成为0到1的概率。'],
    ['正态密度', 'exp(-0.5*((x-mu)/sigma)^2)/(sigma*sqrt(2*pi))', 'curve', {mu: 0, sigma: 1}, 'sigma必须为正；密度曲线的高度不是单点概率。'],
    ['平方损失', '(x-target)^2', 'curve', {target: 2}, '把x看成预测值，target看成真实值。'],
    ['Lasso惩罚形状', 'lambda*abs(x)', 'curve', {lambda: 1}, 'x看成一个系数；这是惩罚项，不是完整训练过程。'],
    ['Ridge损失地形', '(a*x+b-target)^2+lambda*(a^2+b^2)', 'heatmap', {x: 1, target: 2, lambda: .5}, '横轴a、纵轴b。教学示意同时惩罚两参数，不等同通常不惩罚截距的Ridge。', 'a', 'b'],
    ['二元交叉熵', '-target*log(x)-(1-target)*log(1-x)', 'curve', {target: 1}, 'x为预测概率，只在0<x<1内取实数；边界可能发散。'],
    ['二维高斯形状', 'exp(-(x^2+y^2)/(2*sigma^2))', 'heatmap', {sigma: 1}, '颜色表示高度。这是未归一化形状，不是已经归一化的二维概率密度。'],
    ['鞍点地形', 'x^2-y^2', 'heatmap', {}, '一个方向向上、另一个向下，说明梯度为0也不一定是最小值。']
  ];
  let memory = {formula: 'sigmoid(a*x+b)', mode: 'curve', axis: 'x', second: 'y', low: -5, high: 5, lower: -5, upper: 5, params: {a: 1, b: 0}};
  function render({main, heading, escapeHtml: esc}) {
    main.innerHTML = heading('FORMULA → SHAPE → INTUITION', '公式实验室 · 让公式动起来', '输入表达式，自动识别参数；拖动滑块，看曲线或二维函数地形如何变化。') +
      `<p class="learning-note">不是“任何公式都能自动理解”：当前支持实数标量表达式的一维曲线、二维热力图与等值线近似。矩阵、Σ求和、隐式方程、任意LaTeX和自动模型训练暂不支持；不支持时会明确报错，不编造图形。实验不计成绩或XP，做题中使用属于辅助。</p><section class="content-card formula-lab"><label class="lab-label">输入公式（右侧表达式，也可写 y=…）<textarea id="lab-expression" rows="3" maxlength="600" spellcheck="false">${esc(memory.formula)}</textarea></label><div class="lab-presets">${presets.map(([name], index) => `<button class="button small secondary" data-lab-preset="${index}">${name}</button>`).join('')}</div><p id="lab-description">通用表达式工具；预设是自编教学示例，不是课件原图。</p><div class="lab-settings"><label>图形类型<select id="lab-mode"><option value="curve">一维函数曲线</option><option value="heatmap">二维地形（热力图＋等值线）</option></select></label><label>横轴变量<input id="lab-axis" value="${esc(memory.axis)}" maxlength="12"></label><label id="lab-second-label">纵轴变量<input id="lab-second" value="${esc(memory.second)}" maxlength="12"></label><label>横轴从<input id="lab-low" type="number" step="any" value="${memory.low}"></label><label>横轴到<input id="lab-high" type="number" step="any" value="${memory.high}"></label><label class="lab-y-range">纵轴从<input id="lab-lower" type="number" step="any" value="${memory.lower}"></label><label class="lab-y-range">纵轴到<input id="lab-upper" type="number" step="any" value="${memory.upper}"></label></div><div class="learn-actions"><button class="button purple" id="lab-draw">解析并绘图 ↗</button><button class="button secondary" id="lab-export">导出SVG图片</button><label><input id="lab-derivative" type="checkbox"> 叠加数值导数（一维）</label></div><p id="lab-error" role="alert"></p><div class="lab-layout"><section><div id="lab-plot"></div><p id="lab-readout" role="status"></p><p id="lab-summary" aria-live="polite"></p></section><aside><h3>参数控制</h3><p class="learning-note">除坐标轴变量外，其余变量自动变成参数（最多8个）。例如 ax 请写 a*x，xy 请写 x*y；2x与2(x+1)可识别。</p><div id="lab-parameters"></div></aside></div><details class="lab-help"><summary>输入规则与边界</summary><p>运算：+ − * / ^；乘方写 x^2，不用 x**2。函数：sin、cos、tan、exp、log/ln（自然对数）、sqrt、abs、sigmoid，以及二参数 min、max、pow。常数 pi、e。支持部分粘贴格式：π、λ、μ、σ、平方符号和简单LaTeX分数；不声称支持任意LaTeX。</p><p>例：a*x^2+b*x+c；1/(1+exp(-x))；max(0,x)；exp(-(x^2+y^2))。定义域非法、除0或溢出位置留空；采样有限，可能漏掉窄峰、极点或高频振荡，不能当作证明、求极值器或精确积分。导数为有限差分近似，在尖点与不连续处不可靠；热力图自动按本次数值范围着色，颜色不能跨图直接比较。</p><p>纯本地运行，不执行输入中的JavaScript、不联网、不上传公式。公式和参数仅在本次页面运行期间暂存，刷新后恢复默认，不改刷题进度。</p></details></section>`;
    const get = id => main.querySelector(`#lab-${id}`);
    let compiled;
    let points = [];
    let active = null;
    let plotData = null;
    const settingsIds = ['mode', 'axis', 'second', 'low', 'high', 'lower', 'upper'];
    get('plot').insertAdjacentHTML('beforebegin', '<div class="visual-reading-guide"><b>改参数 ≠ 放大图</b><p>右侧参数像改配方，会改变函数的值；下面的视野按钮像相机镜头，只改变看到的坐标范围，不修改公式或参数。纵轴会自动适配，所以不能只凭屏幕上“变陡、变高”判断数值变化。</p><div class="learn-actions"><button class="button small secondary" id="lab-zoom-in">看近一点（范围减半）</button><button class="button small secondary" id="lab-zoom-out">看远一点（范围加倍）</button><button class="button small secondary" id="lab-reset-view">恢复常用视野</button></div><p id="lab-view-note" role="status"></p><div id="lab-anchor-values" aria-live="polite"></div></div>');
    function changeView(factor) {
      try {
        const settings = readSettings();
        const pairs = [['low', 'high'], ...(settings.mode === 'heatmap' ? [['lower', 'upper']] : [])];
        const values = {};
        for (const [low, high] of pairs) {
          const center = (settings[low] + settings[high]) / 2;
          const half = (settings[high] - settings[low]) * factor / 2;
          if (half < 1e-9 || Math.abs(center) + half > 1e6) throw new Error('已到本工具的视野范围限制，请手动设置坐标。');
          values[low] = center - half; values[high] = center + half;
        }
        Object.entries(values).forEach(([key, value]) => { get(key).value = value; });
        parseAndDraw();
      } catch (issue) { error(issue.message); }
    }
    get('zoom-in').addEventListener('click', () => changeView(.5));
    get('zoom-out').addEventListener('click', () => changeView(2));
    get('reset-view').addEventListener('click', () => {
      const probability = get('expression').value === presets[6][1];
      get('low').value = probability ? .001 : -5; get('high').value = probability ? .999 : 5;
      get('lower').value = -5; get('upper').value = 5;
      parseAndDraw();
    });
    get('mode').value = memory.mode;
    function readSettings() {
      const settings = Object.fromEntries(settingsIds.map(id => [id, get(id).value.trim()]));
      if (!/^[a-z][a-z0-9_]{0,11}$/.test(settings.axis) || !/^[a-z][a-z0-9_]{0,11}$/.test(settings.second)) throw new Error('坐标变量请使用小写英文名称，最多12字符。');
      if ([settings.axis, ...(settings.mode === 'heatmap' ? [settings.second] : [])].some(name => Object.hasOwn(functions, name) || Object.hasOwn(constants, name))) throw new Error('坐标变量不能使用函数名或常数名。');
      if (settings.mode === 'heatmap' && settings.axis === settings.second) throw new Error('二维图的两个坐标变量不能同名。');
      for (const id of ['low', 'high', 'lower', 'upper']) {
        if (!settings[id] || !Number.isFinite(Number(settings[id])) || Math.abs(Number(settings[id])) > 1e6) throw new Error('坐标范围必须是绝对值不超过一百万的有限数字。');
        settings[id] = Number(settings[id]);
      }
      if (settings.low >= settings.high || settings.lower >= settings.upper) throw new Error('坐标起点必须小于终点。');
      return settings;
    }
    function error(message) { get('error').textContent = message; }
    const axisTicks = (lo, hi) => Array.from({length: 6}, (_, index) => lo + (hi - lo) * index / 5);
    const number = value => Math.abs(value) < 1e-9 ? '0' : Number(value.toPrecision(4)).toString();
    function draw() {
      if (!compiled || !active) return;
      const s = active;
      const evaluate = (x, y) => {
        const value = compiled.evaluate({...memory.params, [s.axis]: x, ...(s.mode === 'heatmap' ? {[s.second]: y} : {})});
        return Number.isFinite(value) && Math.abs(value) <= 1e100 ? value : NaN;
      };
      const scopeWidth = s.high - s.low;
      const heat = s.mode === 'heatmap';
      get('view-note').textContent = `当前${s.axis}从${number(s.low)}到${number(s.high)}${heat ? `，${s.second}从${number(s.lower)}到${number(s.upper)}` : ''}。看近/看远不会改参数；请读刻度，不要把画面大小当函数值。`;
      get('anchor-values').textContent = `固定位置核对（缩放前后可比较）：${[0, 1, 2].map(value => {
        const result = evaluate(value, 0);
        return `${s.axis}=${value}${heat ? `、${s.second}=0` : ''} → ${Number.isFinite(result) ? number(result) : '无有限实数值'}`;
      }).join('；')}。这些核对位置即使在当前视野之外也照算；改参数可能改变结果，仅改视野不会。`;
      points = [];
      if (heat) {
        for (let row = 0; row < 48; row += 1) for (let column = 0; column < 64; column += 1) {
          const x = s.low + (column + .5) / 64 * scopeWidth;
          const y = s.upper - (row + .5) / 48 * (s.upper - s.lower);
          points.push({x, y, value: evaluate(x, y), row, column});
        }
      } else {
        for (let index = 0; index <= 700; index += 1) {
          const x = s.low + index / 700 * scopeWidth;
          const value = evaluate(x);
          const delta = Math.max(1e-7, scopeWidth * 1e-5);
          const derivative = (evaluate(x + delta) - evaluate(x - delta)) / (2 * delta);
          points.push({x, value, derivative});
        }
      }
      const finite = points.filter(point => Number.isFinite(point.value));
      if (!finite.length) { get('plot').innerHTML = ''; get('summary').textContent = ''; get('export').disabled = true; error('当前范围没有有限实数值；检查定义域（如log、sqrt）、参数和除数。'); return; }
      error('');
      let lo = Math.min(...finite.map(point => point.value));
      let hi = Math.max(...finite.map(point => point.value));
      const valueMin = lo;
      const valueMax = hi;
      if (!heat && get('derivative').checked) {
        const derivatives = points.map(point => point.derivative).filter(Number.isFinite);
        if (derivatives.length) { lo = Math.min(lo, ...derivatives); hi = Math.max(hi, ...derivatives); }
      }
      if (lo === hi) { lo -= 1; hi += 1; }
      const span = hi - lo;
      lo -= span * .07;
      hi += span * .07;
      const xPixel = x => 65 + (x - s.low) / scopeWidth * 630;
      const yLow = heat ? s.lower : lo;
      const yHigh = heat ? s.upper : hi;
      const yPixel = y => 355 - (y - yLow) / (yHigh - yLow) * 310;
      let body = '<rect width="760" height="430" fill="#fcfbf7"/><defs><clipPath id="lab-clip"><rect x="65" y="45" width="630" height="310"/></clipPath></defs>';
      const label = (x, y, text) => `<text x="${x}" y="${y}" font-size="12" fill="#64675c">${esc(text)}</text>`;
      if (heat) {
        for (const point of finite) {
          const ratio = valueMax === valueMin ? .5 : (point.value - valueMin) / (valueMax - valueMin);
          body += `<rect x="${65 + point.column * 630 / 64}" y="${45 + point.row * 310 / 48}" width="10" height="7" fill="hsl(${255 - ratio * 220},55%,${78 - ratio * 28}%)"/>`;
        }
        const contours = [];
        for (let level = 1; level <= 5; level += 1) {
          const threshold = valueMin + (valueMax - valueMin) * level / 6;
          if (valueMax === valueMin) break;
          for (let row = 0; row < 47; row += 1) for (let col = 0; col < 63; col += 1) {
            const corners = [points[row * 64 + col], points[row * 64 + col + 1], points[(row + 1) * 64 + col + 1], points[(row + 1) * 64 + col]];
            const crossings = [];
            for (let edge = 0; edge < 4; edge += 1) {
              const first = corners[edge], second = corners[(edge + 1) % 4];
              if (!Number.isFinite(first.value) || !Number.isFinite(second.value) || (first.value < threshold) === (second.value < threshold)) continue;
              const ratio = (threshold - first.value) / (second.value - first.value);
              crossings.push([xPixel(first.x + ratio * (second.x - first.x)), yPixel(first.y + ratio * (second.y - first.y))]);
            }
            if (crossings.length === 2) contours.push(`M${crossings[0].join(',')}L${crossings[1].join(',')}`);
          }
        }
        body += `<path d="${contours.join(' ')}" stroke="#fff9" fill="none" stroke-width="1"/>`;
        body += label(65, 410, `颜色：低 ${number(valueMin)}（紫）→ 高 ${number(valueMax)}（橙）；白线：近似等值线`);
      }
      for (const tick of axisTicks(s.low, s.high)) {
        const x = xPixel(tick);
        body += `<path d="M${x},45V355" stroke="#c4c5bc" opacity=".35"/>` + label(x - 12, 378, number(tick));
      }
      for (const tick of axisTicks(yLow, yHigh)) {
        const y = yPixel(tick);
        body += `<path d="M65,${y}H695" stroke="#c4c5bc" opacity=".35"/>` + label(5, y + 4, number(tick));
      }
      if (!heat) {
        for (const [key, color] of [['value', '#8a6ba6'], ...(get('derivative').checked ? [['derivative', '#6d9461']] : [])]) {
          let curve = '';
          let last = null;
          for (const point of points) {
            if (!Number.isFinite(point[key])) { last = null; continue; }
            const y = yPixel(point[key]);
            const jump = last !== null && Math.abs(y - last) > 170;
            curve += `${last === null || jump ? 'M' : 'L'}${xPixel(point.x).toFixed(2)},${y.toFixed(2)} `;
            last = y;
          }
          body += `<path d="${curve}" fill="none" stroke="${color}" stroke-width="2.6" clip-path="url(#lab-clip)"/>`;
        }
        body += label(65, 410, `紫：函数${get('derivative').checked ? '；绿：数值导数（同轴，单位不同）' : ''}。坐标自动缩放；不跨不连续点强行连线。`);
      }
      body += `<rect x="65" y="45" width="630" height="310" fill="none" stroke="#adae9e"/>` + label(670, 395, s.axis) + label(65, 25, heat ? s.second : '函数值') + `<circle id="lab-probe" r="4" fill="#433e47" visibility="hidden"/>`;
      get('plot').innerHTML = `<svg viewBox="0 0 760 430" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${heat ? '二维函数热力图与近似等值线' : '一维函数与可选数值导数曲线'}">${body}</svg>`;
      get('summary').textContent = `表达式：${compiled.expression}。${finite.length}/${points.length}个采样点为有限实数；采样值范围[${number(valueMin)}, ${number(valueMax)}]（不是已证明的全局极值）。${finite.length !== points.length ? '空白位置存在未定义或非有限值。' : ''}`;
      get('readout').textContent = '鼠标移动或手指轻触图内，可读当前位置的数值。';
      get('export').disabled = false;
      plotData = {s, evaluate, xPixel, yPixel, yLow, yHigh};
      get('plot').querySelector('svg').addEventListener('pointermove', probe);
      get('plot').querySelector('svg').addEventListener('pointerdown', probe);
    }
    function probe(event) {
      if (!plotData) return;
      const {s, evaluate, xPixel, yPixel, yLow, yHigh} = plotData;
      const rect = event.currentTarget.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width * 760;
      const py = (event.clientY - rect.top) / rect.height * 430;
      if (px < 65 || px > 695 || py < 45 || py > 355) return;
      const x = s.low + (px - 65) / 630 * (s.high - s.low);
      const y = yHigh - (py - 45) / 310 * (yHigh - yLow);
      const value = evaluate(x, y);
      get('readout').textContent = `${s.axis}=${number(x)}${s.mode === 'heatmap' ? `，${s.second}=${number(y)}` : ''} → ${Number.isFinite(value) ? number(value) : '此处不是有限实数'}`;
      const marker = main.querySelector('#lab-probe');
      marker.setAttribute('cx', xPixel(x)); marker.setAttribute('cy', s.mode === 'heatmap' ? py : yPixel(value));
      marker.setAttribute('visibility', Number.isFinite(value) && yPixel(value) >= 45 && yPixel(value) <= 355 || s.mode === 'heatmap' ? 'visible' : 'hidden');
    }
    function parseAndDraw() {
      try {
        const candidate = compile(get('expression').value);
        const settings = readSettings();
        const parameters = candidate.variables.filter(name => name !== settings.axis && (settings.mode !== 'heatmap' || name !== settings.second));
        if (parameters.length > 8) throw new Error('最多8个可调参数；请把多余变量替换成数字。');
        compiled = candidate; active = settings;
        memory = {...memory, ...settings, formula: get('expression').value};
        get('parameters').innerHTML = parameters.length ? parameters.map(name => {
          if (!Number.isFinite(memory.params[name])) memory.params[name] = 1;
          const value = memory.params[name];
          const bound = Math.max(10, Math.abs(value) * 2);
          return `<label class="lab-parameter">${esc(name)}<input type="number" step="any" data-lab-number="${name}" value="${value}" aria-label="参数 ${name} 数值"><input type="range" min="${-bound}" max="${bound}" step="0.01" value="${value}" data-lab-range="${name}" aria-label="参数 ${name} 滑块"></label>`;
        }).join('') : '<p class="learning-note">此公式没有额外参数，可直接修改表达式。</p>';
        get('second-label').hidden = settings.mode !== 'heatmap';
        main.querySelectorAll('.lab-y-range').forEach(label => { label.hidden = settings.mode !== 'heatmap'; });
        get('derivative').disabled = settings.mode === 'heatmap';
        draw();
      } catch (issue) {
        compiled = null; active = null; plotData = null;
        get('anchor-values').textContent = ''; get('view-note').textContent = '';
        get('plot').innerHTML = ''; get('summary').textContent = ''; get('readout').textContent = ''; get('parameters').innerHTML = ''; get('export').disabled = true;
        error(issue.message);
      }
    }
    get('draw').addEventListener('click', parseAndDraw);
    get('mode').addEventListener('change', parseAndDraw);
    get('derivative').addEventListener('change', draw);
    get('expression').addEventListener('input', () => { get('anchor-values').textContent = ''; get('view-note').textContent = ''; get('plot').innerHTML = ''; plotData = null; compiled = null; get('export').disabled = true; get('summary').textContent = ''; get('readout').textContent = ''; error('公式已修改，请点“解析并绘图”更新图形。'); });
    settingsIds.filter(id => id !== 'mode').forEach(id => get(id).addEventListener('change', parseAndDraw));
    get('parameters').addEventListener('input', event => {
      const name = event.target.dataset.labRange || event.target.dataset.labNumber;
      if (!name) return;
      const value = Number(event.target.value);
      if (!event.target.value || !Number.isFinite(value) || Math.abs(value) > 1e6) { error('参数须是绝对值不超过一百万的有限数字；图形保留上一次有效参数。'); return; }
      memory.params[name] = value;
      const numeric = get('parameters').querySelector(`[data-lab-number="${name}"]`);
      const range = get('parameters').querySelector(`[data-lab-range="${name}"]`);
      numeric.value = value;
      if (value < Number(range.min)) range.min = value * 2;
      if (value > Number(range.max)) range.max = value * 2;
      range.value = value;
      draw();
    });
    main.querySelectorAll('[data-lab-preset]').forEach(button => button.addEventListener('click', () => {
      const [name, formula, mode, params, description, axis = 'x', second = 'y'] = presets[Number(button.dataset.labPreset)];
      memory.params = {...params};
      get('expression').value = formula; get('mode').value = mode; get('axis').value = axis; get('second').value = second;
      get('low').value = name === '二元交叉熵' ? .001 : -5; get('high').value = name === '二元交叉熵' ? .999 : 5;
      get('lower').value = -5; get('upper').value = 5;
      get('description').textContent = `${name}：${description}（自编教学示例）`;
      parseAndDraw();
    }));
    get('export').addEventListener('click', () => {
      const drawing = get('plot').querySelector('svg');
      if (!drawing) return;
      const copy = drawing.cloneNode(true);
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title'); title.textContent = memory.formula; copy.prepend(title);
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], {type: 'image/svg+xml'}));
      const link = document.createElement('a'); link.href = url; link.download = '机器学习公式实验.svg'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    parseAndDraw();
  }
  const api = {compile, normalize, render, presets};
  if (typeof window !== 'undefined') window.FormulaLab = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
