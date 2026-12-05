(() => {
  'use strict';
  const colors = {green: '#769b89', purple: '#a28bb5', orange: '#d99c7c', ink: '#57624f', line: '#dce1d4'};
  const configs = [
    {title: '把“阳性的人”真正圈出来', label: '人群中患病比例（%）', min: .5, max: 20, step: .5, value: 1, pages: [13,15], action: '增加患病比例，观察阳性房间里两种人的面积变化。检测灵敏度90%、特异度95%保持不变。', formula: 'P(患病∣阳性)=真阳性/(真阳性+假阳性)', boundary: '10000人是假设人群，不是临床诊断建议。这里只改先验比例，检测性能固定。'},
    {title: '亲手把一个点拖成离群点', label: '最后一个观测值', min: 5, max: 30, step: 1, value: 6, pages: [11,16], action: '拖动右图的最后一个点，或改滑块。看均值线被拉走，中位数线怎样变化。', formula: '均值=Σxi/n；中位数=排序后的中间值', boundary: '两幅图都固定横轴0到32，没有自动缩放；原始数据是自编演示。'},
    {title: '移动问号，看KNN怎样投票', label: '参与投票的近邻个数 K', min: 1, max: 9, step: 1, value: 3, pages: [14,16], action: '在右图点击任意位置移动问号，再改K。带圆环的是入选近邻，背景色是各位置的预测类别。', formula: '欧氏距离排序 → 最近K个 → 类别多数票', boundary: 'KNN本身没有在这里拟合线性边界。距离相同时按点编号排序，本例为避免多数票平票只提供奇数K。'},
    {title: '拖动观测点，让回归线重新拟合', label: '第6个点的观测 y', min: 0, max: 12, step: .1, value: 7, pages: [4,5], action: '拖动右图任意数据点的高度，回归线会按最小二乘重新计算。橙色竖线是残差，不是点到线的最短距离。', formula: 'β̂1=Sxy/Sxx；β̂0=ȳ−β̂1x̄；RSS=Σ(yi−ŷi)²', boundary: 'x固定为1到6，只改变y；实际重新求解截距与斜率，不只是把一条画好的线移动。'},
    {title: '看见Ridge与Lasso怎样把系数拉回0', label: '惩罚强度 λ', min: 0, max: 8, step: .1, value: 1, pages: [12,16,21], action: '沿横轴改变λ：虚线是Ridge路径，实线是Lasso路径。看选中位置的Lasso是否恰好碰到0。', formula: 'X=I时：βR=y/(1+λ)；βL=sign(y)max(abs(y)−λ/2,0)', boundary: '这里专门使用课件的X=I简化情形、目标RSS+λ惩罚且RSS前没有1/2；不是任意设计矩阵的通用逐坐标解。'},
    {title: '移动判定门槛，看错分跑进哪一格', label: '判为正类的概率门槛', min: .05, max: .95, step: .05, value: .5, pages: [45,46], action: '概率点的位置不会动，只移动竖直门槛。点跨到门槛另一侧时，TP、FP、FN、TN会重新分配。', formula: 'TPR=TP/(TP+FN)；FPR=FP/(FP+TN)；Precision=TP/(TP+FP)', boundary: '固定8个预测概率，只改变决策阈值，没有重新训练模型；等于阈值时本演示判正。'},
    {title: '增加多项式次数，看曲线真的变复杂', label: '多项式次数', min: 1, max: 7, step: 1, value: 2, pages: [2,3,4,5], action: '改次数后会重新最小二乘拟合11个训练点。对照绿点、紫色拟合线和灰色真实函数；训练与测试MSE都现场计算。', formula: 'f̂(x)=β0+β1x+…+βd x^d；MSE=Σ误差²/样本数', boundary: '数据与真实函数是自编教学例子，测试点未参与拟合；一次例子的曲线形状不能证明高次模型总会更好或更坏。'},
    {title: '挪动一刀，亲手长出一层决策树', label: '切分阈值：x ≤ c 走左边', min: .5, max: 9.5, step: 1, value: 5.5, pages: [8,10,12], action: '移动竖直切分线，样本会进入不同子叶。下面的树和不纯度随真实计数重算；也可切换Gini、熵、误分类率。', formula: '增益=父不纯度−(nL/n)左不纯度−(nR/n)右不纯度', boundary: '只演示一层分类树，不是完整CART训练；空子结点权重为0。三种不纯度的数值刻度不同，不跨指标直接比大小。'},
    {title: '移动候选边界，看安全通道怎样挤窄', label: '竖直候选边界位置 c', min: -2, max: 2, step: .1, value: 0, pages: [5,9,14,21], action: '左右挪动边界。阴影是当前仍可保持全体分类正确的最大对称通道；最近的点会被圈起，分错的点会标叉。', formula: 'f(x)=x1−c；有符号间隔=yi f(xi)；最小松弛=max(0,1−yi f(xi))', boundary: '方向固定为w=(1,0)，这里比较候选边界而非运行完整SVM优化器；出现错分时就没有正的硬间隔通道。'}
  ];
  const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const number = value => Number.isFinite(value) ? Number(value.toFixed(3)).toString() : '—';
  const rate = (part, total) => total ? `${number(100 * part / total)}%` : '—（无分母）';
  const label = (x, y, content, size = 12, color = colors.ink) => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}">${content}</text>`;
  const segment = (x1, y1, x2, y2, color = colors.line, width = 1, dashed = false) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" ${dashed ? 'stroke-dasharray="6 5"' : ''}/>`;
  const circle = (x, y, color, radius = 5, extra = '') => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" ${extra}/>`;
  const polyline = (points, color = colors.purple, dashed = false) => `<polyline points="${points.map(point => point.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2.7" ${dashed ? 'stroke-dasharray="6 5"' : ''}/>`;
  function axes(xmin, xmax, ymin, ymax, xname, yname) {
    const x = value => 48 + (value - xmin) / (xmax - xmin) * 470;
    const y = value => 272 - (value - ymin) / (ymax - ymin) * 222;
    let body = '';
    for (let tick = 0; tick <= 4; tick += 1) {
      const xvalue = xmin + (xmax - xmin) * tick / 4;
      const yvalue = ymin + (ymax - ymin) * tick / 4;
      body += segment(x(xvalue), 50, x(xvalue), 272) + segment(48, y(yvalue), 518, y(yvalue));
      body += label(x(xvalue) - 8, 291, number(xvalue), 10) + label(9, y(yvalue) + 4, number(yvalue), 10);
    }
    body += label(470, 319, xname, 11) + label(9, 24, yname, 11);
    return {x, y, body};
  }
  function ols(points) {
    const xmean = average(points.map(point => point[0]));
    const ymean = average(points.map(point => point[1]));
    const slope = points.reduce((sum, [x,y]) => sum + (x - xmean) * (y - ymean), 0) / points.reduce((sum, [x]) => sum + (x - xmean) ** 2, 0);
    const intercept = ymean - slope * xmean;
    const rss = points.reduce((sum, [x,y]) => sum + (y - intercept - slope * x) ** 2, 0);
    return {slope, intercept, rss};
  }
  function polynomial(points, degree) {
    const orthogonal = [];
    const triangular = Array.from({length: degree + 1}, () => Array(degree + 1).fill(0));
    for (let column = 0; column <= degree; column += 1) {
      const values = points.map(([x]) => x ** column);
      for (let previous = 0; previous < column; previous += 1) {
        const projection = values.reduce((sum, value, index) => sum + value * orthogonal[previous][index], 0);
        triangular[previous][column] = projection;
        values.forEach((value, index) => { values[index] = value - projection * orthogonal[previous][index]; });
      }
      const norm = Math.hypot(...values);
      if (norm < 1e-12) throw new Error('多项式设计矩阵秩不足');
      triangular[column][column] = norm;
      orthogonal.push(values.map(value => value / norm));
    }
    const coefficients = Array(degree + 1).fill(0);
    for (let row = degree; row >= 0; row -= 1) {
      const response = orthogonal[row].reduce((sum, value, index) => sum + value * points[index][1], 0);
      const known = coefficients.reduce((sum, value, column) => sum + (column > row ? triangular[row][column] * value : 0), 0);
      coefficients[row] = (response - known) / triangular[row][row];
    }
    return x => coefficients.reduce((sum, coefficient, power) => sum + coefficient * x ** power, 0);
  }
  function impurity(labels, metric = 'gini') {
    if (!labels.length) return 0;
    const probability = average(labels);
    if (metric === 'error') return Math.min(probability, 1 - probability);
    if (metric === 'entropy') return [probability, 1 - probability].reduce((sum, value) => sum - (value ? value * Math.log(value) : 0), 0);
    return 2 * probability * (1 - probability);
  }
  function initial(module) {
    return {value: configs[module - 1].value, query: [5,5], points: [[1,2],[2,3],[3,5],[4,4],[5,6],[6,7]], metric: 'gini', condition: 'positive'};
  }
  function calculate(module, state) {
    const value = Number(state.value);
    let body = '';
    let metrics = [];
    let explain = '';
    if (module === 1) {
      const sick = value * 100;
      const healthy = 10000 - sick;
      const selectedSick = sick * (state.condition === 'positive' ? .9 : .1);
      const selectedHealthy = healthy * (state.condition === 'positive' ? .05 : .95);
      const total = selectedSick + selectedHealthy;
      const share = selectedSick / total;
      const result = state.condition === 'positive' ? '阳性房间' : '阴性房间';
      body = label(30,30,'同样10000人 · 先按真实情况分组',14);
      body += `<rect x="35" y="55" width="200" height="64" rx="12" fill="#eadff1"/><rect x="325" y="55" width="200" height="64" rx="12" fill="#e3eadd"/>`;
      body += label(50,82,`患病 ${number(sick)}人`,14) + label(340,82,`未患病 ${number(healthy)}人`,14);
      body += label(50,104,`进入${result}：${number(selectedSick)}`,11) + label(340,104,`进入${result}：${number(selectedHealthy)}`,11);
      body += segment(135,120,220,173,colors.purple,3) + segment(425,120,340,173,colors.green,3);
      body += `<rect x="35" y="180" width="490" height="70" rx="10" fill="#e3eadd"/><rect x="35" y="180" width="${490 * share}" height="70" rx="10" fill="${colors.purple}"/>`;
      body += label(40,166,`${result}：共${number(total)}人`,13) + label(40,274,`紫：真实患病 ${rate(selectedSick,total)}；绿：真实未患病`,12);
      metrics = [['所选房间总人数', total], ['其中真实患病人数', selectedSick], ['患病者所占比例', rate(selectedSick,total)]];
      explain = `先筛出${result}，分母只有这${number(total)}人；不能再除以原来的10000人。两条来源都必须数进去。`;
    } else if (module === 2) {
      const values = [2,3,3,4,4,5,value];
      const mean = average(values);
      const sorted = [...values].sort((left,right) => left - right);
      const median = sorted[3];
      const chart = axes(0,32,0,4,'观测值','每个圆点是一条记录');
      body = chart.body;
      values.forEach((item,index) => { body += circle(chart.x(item), chart.y(1 + index % 3), index === 6 ? colors.orange : colors.green, index === 6 ? 8 : 6, `data-exp-point="${index}"`); });
      body += segment(chart.x(mean),45,chart.x(mean),272,colors.orange,3) + segment(chart.x(median),45,chart.x(median),272,colors.purple,3,true);
      body += label(60,43,`橙实线：均值 ${number(mean)}　紫虚线：中位数 ${number(median)}`,12);
      metrics = [['均值', mean], ['中位数', median], ['最大观测', Math.max(...values)]];
      explain = '滑块改变的是一条观测，不是画布倍率。看橙色均值线追着极端点移动，紫色中位数在这个例子里保持4。';
    } else if (module === 3) {
      const points = [[1,1,0],[1.5,4,0],[2,7,0],[4,3,1],[4.5,6,1],[6,2,1],[7,7,0],[8,5,1],[9,9,0]];
      const nearest = location => points.map((point,index) => ({point,index,distance: Math.hypot(point[0] - location[0], point[1] - location[1])})).sort((left,right) => left.distance - right.distance || left.index - right.index).slice(0,value);
      const selected = nearest(state.query);
      const votes = selected.reduce((sum,item) => sum + item.point[2],0);
      const prediction = votes > value / 2 ? 1 : 0;
      const chart = axes(0,10,0,10,'特征x1','特征x2');
      for (let row = 0; row < 10; row += 1) for (let column = 0; column < 10; column += 1) {
        const count = nearest([column + .5,row + .5]).reduce((sum,item) => sum + item.point[2],0);
        body += `<rect x="${chart.x(column)}" y="${chart.y(row + 1)}" width="47" height="22.2" fill="${count > value / 2 ? '#eee3f1' : '#e4eddf'}"/>`;
      }
      body += chart.body;
      const radius = selected[selected.length - 1].distance;
      body += `<ellipse cx="${chart.x(state.query[0])}" cy="${chart.y(state.query[1])}" rx="${radius * 47}" ry="${radius * 22.2}" fill="none" stroke="#9b8b72" stroke-dasharray="5 5"/>`;
      points.forEach((point,index) => {
        body += circle(chart.x(point[0]),chart.y(point[1]),point[2] ? colors.purple : colors.green,7);
        if (selected.some(item => item.index === index)) body += circle(chart.x(point[0]),chart.y(point[1]),'none',12,`stroke="${colors.ink}" stroke-width="2"`);
        body += label(chart.x(point[0]) + 9,chart.y(point[1]) - 7,index + 1,10);
      });
      body += circle(chart.x(state.query[0]),chart.y(state.query[1]),'#fff8dd',11,`stroke="${colors.orange}" stroke-width="2" data-exp-point="query"`) + label(chart.x(state.query[0]) - 4,chart.y(state.query[1]) + 5,'?',15);
      metrics = [['绿色类票数', value - votes], ['紫色类票数', votes], ['预测类别', prediction ? '紫色类' : '绿色类']];
      explain = `入选点编号：${selected.map(item => item.index + 1).join('、')}。问号位置(${number(state.query[0])},${number(state.query[1])})，只由最近${value}个训练点投票。`;
    } else if (module === 4) {
      const fit = ols(state.points);
      const chart = axes(0,7,0,12,'固定输入x','观测与预测y');
      body = chart.body + polyline([[chart.x(0),chart.y(fit.intercept)],[chart.x(7),chart.y(fit.intercept + 7 * fit.slope)]]);
      state.points.forEach(([x,y],index) => {
        body += segment(chart.x(x),chart.y(y),chart.x(x),chart.y(fit.intercept + fit.slope * x),colors.orange,3);
        body += circle(chart.x(x),chart.y(y),colors.green,8,`data-exp-point="${index}"`) + label(chart.x(x) + 10,chart.y(y) - 8,index + 1,10);
      });
      body += label(58,40,`ŷ=${number(fit.intercept)}+${number(fit.slope)}x`,13);
      metrics = [['截距', fit.intercept], ['斜率', fit.slope], ['训练RSS', fit.rss]];
      explain = '所有绿色点都参与当前最小二乘；拖动一个点后，均值、斜率、截距和整条拟合线都会重新计算。';
    } else if (module === 5) {
      const responses = [3,1,-2];
      const ridge = responses.map(response => response / (1 + value));
      const lasso = responses.map(response => Math.sign(response) * Math.max(0,Math.abs(response) - value / 2));
      const chart = axes(0,8,-3,4,'惩罚λ','系数β');
      body = chart.body + segment(chart.x(0),chart.y(0),chart.x(8),chart.y(0),'#b5bbaa',2);
      responses.forEach((response,index) => {
        const color = [colors.green,colors.purple,colors.orange][index];
        const grid = Array.from({length:81},(_,step) => step / 10);
        body += polyline(grid.map(penalty => [chart.x(penalty),chart.y(response / (1 + penalty))]),color,true);
        body += polyline(grid.map(penalty => [chart.x(penalty),chart.y(Math.sign(response) * Math.max(0,Math.abs(response) - penalty / 2))]),color);
        body += circle(chart.x(value),chart.y(lasso[index]),color,5);
      });
      body += segment(chart.x(value),45,chart.x(value),272,colors.ink,1.5,true) + label(64,39,'实线：Lasso　虚线：Ridge；三色对应三个系数',11);
      metrics = [['Ridge β', ridge.map(number).join('，')], ['Lasso β', lasso.map(number).join('，')], ['Lasso非零系数数', lasso.filter(item => Math.abs(item) > 1e-10).length]];
      explain = `λ=${number(value)}；Lasso的λ/2门槛=${number(value / 2)}。绝对值没超过门槛的系数会精确变为0，Ridge通常只是继续靠近0。`;
    } else if (module === 6) {
      const probabilities = [.08,.18,.32,.45,.54,.65,.77,.92];
      const actual = [0,0,1,0,1,0,1,1];
      const matrix = {TP:0,FP:0,FN:0,TN:0};
      const chart = axes(0,1,-.5,1.5,'预测概率p','真实类别');
      body = `<rect x="48" y="50" width="${470 * value}" height="222" fill="#e6eee1"/><rect x="${chart.x(value)}" y="50" width="${470 * (1 - value)}" height="222" fill="#f2e5dd"/>` + chart.body;
      probabilities.forEach((probability,index) => {
        const predicted = probability >= value;
        const key = actual[index] ? (predicted ? 'TP' : 'FN') : (predicted ? 'FP' : 'TN');
        matrix[key] += 1;
        body += circle(chart.x(probability),chart.y(actual[index]),actual[index] ? colors.purple : colors.green,7) + label(chart.x(probability) - 7,chart.y(actual[index]) - 13,key,9);
      });
      body += segment(chart.x(value),40,chart.x(value),272,colors.orange,3) + label(65,39,`左侧判负　│　门槛=${number(value)}　│　右侧判正`,12);
      metrics = [['TP / FP / FN / TN', `${matrix.TP} / ${matrix.FP} / ${matrix.FN} / ${matrix.TN}`], ['召回率 TPR', rate(matrix.TP,matrix.TP + matrix.FN)], ['假阳性率 FPR', rate(matrix.FP,matrix.FP + matrix.TN)], ['精确率', rate(matrix.TP,matrix.TP + matrix.FP)]];
      explain = '紫色点是真正正例，绿色点是真正负例；背景表示预测结果。改变门槛只改变每个点上方的TP/FP/FN/TN，不改变它的预测概率。';
    } else if (module === 7) {
      const truth = x => 2 + Math.sin(3 * x) + .4 * Math.cos(2 * x);
      const noise = [.1,-.2,.3,-.1,0,.25,-.35,.2,-.1,.15,-.15];
      const points = noise.map((perturbation,index) => { const x = -1 + index / 5; return [x,truth(x) + perturbation]; });
      const predict = polynomial(points,value);
      const training = average(points.map(([x,y]) => (predict(x) - y) ** 2));
      const testing = average(Array.from({length:40},(_,index) => { const x = -1.15 + index * 2.3 / 39; return (predict(x) - truth(x) - .12 * Math.sin(17 * x + .3)) ** 2; }));
      const chart = axes(-1.2,1.2,-.5,5,'输入x','响应y');
      const grid = Array.from({length:121},(_,index) => -1.2 + index / 50);
      body = chart.body + polyline(grid.map(x => [chart.x(x),chart.y(truth(x))]),'#a5aba0',true) + polyline(grid.map(x => [chart.x(x),chart.y(predict(x))]));
      points.forEach(([x,y]) => { body += circle(chart.x(x),chart.y(y),colors.green,5); });
      body += label(60,39,`次数${value}；绿点训练数据；灰虚线为已知演示真函数`,11);
      metrics = [['训练MSE', training], ['演示测试MSE', testing], ['自由系数个数（含截距）', value + 1]];
      explain = '当前紫线由训练点重新解最小二乘得到。训练误差下降并不承诺测试误差同步下降；灰线只因这是可控教学数据才已知。';
    } else if (module === 8) {
      const actual = [0,0,1,0,0,1,1,0,1,1];
      const left = actual.filter((item,index) => index + 1 <= value);
      const right = actual.filter((item,index) => index + 1 > value);
      const parent = impurity(actual,state.metric);
      const child = (left.length * impurity(left,state.metric) + right.length * impurity(right,state.metric)) / actual.length;
      const x = item => 40 + item * 47;
      body = `<rect x="40" y="30" width="${47 * value}" height="105" rx="9" fill="#e6eddf"/><rect x="${x(value)}" y="30" width="${470 - 47 * value}" height="105" rx="9" fill="#ede3f0"/>`;
      actual.forEach((item,index) => { body += circle(x(index + 1),item ? 58 : 100,item ? colors.purple : colors.green,8) + label(x(index + 1) - 3,124,index + 1,10); });
      body += segment(x(value),23,x(value),140,colors.orange,3) + label(40,18,`切分线 x=${number(value)}；上排紫色类，下排绿色类`,11);
      body += segment(280,188,145,245,colors.green,3) + segment(280,188,425,245,colors.purple,3);
      body += `<rect x="180" y="155" width="200" height="45" rx="12" fill="#fff7df" stroke="#d2c7a8"/>` + label(198,182,`父结点：n=10，不纯度${number(parent)}`,12);
      for (const [position,subset,name,color] of [[40,left,'左叶',colors.green],[330,right,'右叶',colors.purple]]) {
        body += `<rect x="${position}" y="240" width="190" height="65" rx="12" fill="#fffefa" stroke="${color}"/>`;
        body += label(position + 12,262,`${name}：n=${subset.length}，紫=${subset.reduce((sum,item) => sum + item,0)}`,12) + label(position + 12,286,`不纯度=${number(impurity(subset,state.metric))}`,12);
      }
      metrics = [['父结点不纯度', parent], ['加权子结点不纯度', child], ['切分增益', parent - child]];
      explain = `左边${left.length}人、右边${right.length}人，子结点必须分别乘${left.length}/10和${right.length}/10的权重；不能不管人数就对半平均。`;
    } else {
      const points = [[-3,-1,-1],[-2,1,-1],[-1.5,-2,-1],[-.8,.4,-1],[.8,-.4,1],[1.7,2,1],[2.5,-1,1],[3,1,1]];
      const margins = points.map(point => point[2] * (point[0] - value));
      const margin = Math.min(...margins);
      const hinge = margins.reduce((sum,item) => sum + Math.max(0,1 - item),0);
      const chart = axes(-4,4,-3,3,'特征x1','特征x2');
      body = chart.body;
      if (margin > 0) body += `<rect x="${chart.x(value - margin)}" y="50" width="${chart.x(value + margin) - chart.x(value - margin)}" height="222" fill="#e9e0f1" opacity=".75"/>` + segment(chart.x(value - margin),50,chart.x(value - margin),272,colors.purple,1.5,true) + segment(chart.x(value + margin),50,chart.x(value + margin),272,colors.purple,1.5,true);
      body += segment(chart.x(value),45,chart.x(value),272,colors.ink,3);
      points.forEach((point,index) => {
        body += circle(chart.x(point[0]),chart.y(point[1]),point[2] > 0 ? colors.purple : colors.green,7);
        if (Math.abs(margins[index] - margin) < 1e-8) body += circle(chart.x(point[0]),chart.y(point[1]),'none',12,`stroke="${colors.orange}" stroke-width="2"`);
        if (margins[index] <= 0) body += label(chart.x(point[0]) - 5,chart.y(point[1]) + 5,'×',17,'#a34d40');
      });
      body += label(60,38,margin > 0 ? `可行半间隔=${number(margin)}；阴影全宽=${number(2 * margin)}` : '已有错分或点落在边界：没有正的硬间隔通道',12);
      metrics = [['最小有符号间隔', margin], ['错分/边界点数', margins.filter(item => item <= 0).length], ['最小松弛总和', hinge]];
      explain = '移动候选边界会靠近一侧、远离另一侧，最窄的一边决定通道。这里只扫描固定方向；没有把滑块移动冒充SVM训练。';
    }
    return {body, metrics, explain};
  }
  function mount(host, module, {escapeHtml: esc}) {
    const config = configs[module - 1];
    let state = initial(module);
    const plot = (body, live) => `<svg viewBox="0 0 560 330" role="img" aria-label="${live ? '当前操作结果' : '操作前固定参照'}：${esc(config.title)}" ${live ? 'data-live-svg' : ''}><defs><clipPath id="hands-clip-${live ? 'current' : 'before'}"><rect x="0" y="0" width="560" height="330"/></clipPath></defs><g clip-path="url(#hands-clip-${live ? 'current' : 'before'})">${body}</g></svg>`;
    host.innerHTML = `<div class="hands-heading"><span class="section-eyebrow">LEARN BY CHANGING SOMETHING</span><h2>${config.title}</h2><p>${config.action}</p></div><div class="hands-controls"><label>${config.label}<output id="hands-value">${number(state.value)}</output><input id="hands-slider" type="range" min="${config.min}" max="${config.max}" step="${module === 3 ? 2 : config.step}" value="${state.value}" aria-label="${config.label}"></label><button class="button secondary small" id="hands-reset">还原数据与参数</button>${module === 1 ? '<div class="hands-modes"><button data-hands-condition="positive" aria-pressed="true">圈阳性者</button><button data-hands-condition="negative" aria-pressed="false">圈阴性者</button></div>' : ''}${module === 8 ? '<div class="hands-modes"><button data-hands-metric="gini" aria-pressed="true">Gini</button><button data-hands-metric="entropy" aria-pressed="false">交叉熵</button><button data-hands-metric="error" aria-pressed="false">误分类率</button></div>' : ''}</div><div class="hands-compare"><figure><figcaption><b>操作前</b>固定参照，用同一坐标刻度</figcaption><div id="hands-before"></div></figure><figure><figcaption><b>现在</b>只改指定的数据或参数</figcaption><div id="hands-current"></div></figure></div><div class="hands-metrics" id="hands-metrics" aria-live="polite"></div><p class="hands-explain" id="hands-explain" aria-live="polite"></p>${module === 3 ? '<div class="hands-edit"><span>问号坐标（也可直接点图）</span><label>x1<input type="number" data-query-coordinate="0" min="0" max="10" step="0.1" value="5"></label><label>x2<input type="number" data-query-coordinate="1" min="0" max="10" step="0.1" value="5"></label></div>' : ''}${module === 4 ? `<div class="hands-edit"><span>不用鼠标也能改点：</span>${state.points.map((point,index) => `<label>点${index + 1}的y<input type="number" data-point-edit="${index}" min="0" max="12" step="0.1" value="${point[1]}"></label>`).join('')}</div>` : ''}<div class="hands-formula"><b>图上每一步，来自这条规则</b><code>${esc(config.formula)}</code><span>${config.pages.map(page => `<button class="learn-source" data-learn-source="${module}:${page}">Topic ${module} · 第${page}张 ↗</button>`).join('')}</span></div><p class="hands-boundary">演示边界：${config.boundary} 所有数据与新增图形均为自编教学辅助，阅读和操作不增加XP。</p>`;
    const draw = () => {
      const baseline = initial(module);
      baseline.metric = state.metric;
      baseline.condition = state.condition;
      if (module === 5) baseline.value = 0;
      const before = calculate(module,baseline);
      const current = calculate(module,state);
      host.querySelector('#hands-before').innerHTML = plot(before.body,false);
      host.querySelector('#hands-current').innerHTML = plot(current.body,true);
      host.querySelector('#hands-metrics').innerHTML = current.metrics.map(([name,value],index) => {
        const original = before.metrics[index][1];
        const formatted = typeof value === 'number' ? number(value) : value;
        const change = typeof value === 'number' && typeof original === 'number' ? `变化 ${value - original >= 0 ? '+' : ''}${number(value - original)}` : `参照：${original}`;
        return `<article><small>${esc(name)}</small><strong>${esc(formatted)}</strong><span>${esc(change)}</span></article>`;
      }).join('');
      host.querySelector('#hands-explain').textContent = current.explain;
      if (module === 1) host.querySelector('.hands-formula code').textContent = state.condition === 'negative' ? 'P(患病∣阴性)=假阴性/(假阴性+真阴性)' : config.formula;
      host.querySelector('#hands-value').textContent = number(state.value);
      host.querySelector('#hands-slider').value = state.value;
      host.querySelectorAll('[data-query-coordinate]').forEach(input => { input.value = number(state.query[Number(input.dataset.queryCoordinate)]); });
      host.querySelectorAll('[data-point-edit]').forEach(input => { if (document.activeElement !== input) input.value = number(state.points[Number(input.dataset.pointEdit)][1]); });
      host.querySelectorAll('[data-hands-metric]').forEach(button => button.setAttribute('aria-pressed', button.dataset.handsMetric === state.metric));
      host.querySelectorAll('[data-hands-condition]').forEach(button => button.setAttribute('aria-pressed', button.dataset.handsCondition === state.condition));
    };
    host.addEventListener('input', event => {
      const input = event.target;
      if (!Number.isFinite(input.valueAsNumber)) return;
      if (input.id === 'hands-slider') {
        state.value = input.valueAsNumber;
        if (module === 4) state.points[5][1] = state.value;
      } else if (input.hasAttribute('data-query-coordinate')) state.query[Number(input.dataset.queryCoordinate)] = clamp(input.valueAsNumber,0,10);
      else if (input.hasAttribute('data-point-edit')) { state.points[Number(input.dataset.pointEdit)][1] = clamp(input.valueAsNumber,0,12); state.value = state.points[5][1]; }
      else return;
      draw();
    });
    host.addEventListener('click', event => {
      if (event.target.closest('#hands-reset')) state = initial(module);
      else if (event.target.closest('[data-hands-metric]')) state.metric = event.target.closest('[data-hands-metric]').dataset.handsMetric;
      else if (event.target.closest('[data-hands-condition]')) state.condition = event.target.closest('[data-hands-condition]').dataset.handsCondition;
      else return;
      draw();
    });
    let dragging = null;
    const position = event => {
      const svg = host.querySelector('[data-live-svg]');
      return new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    };
    const move = event => {
      if (dragging === null) return;
      const point = position(event);
      if (module === 2) state.value = clamp((point.x - 48) / 470 * 32,5,30);
      if (module === 3) state.query = [clamp((point.x - 48) / 470 * 10,0,10),clamp((272 - point.y) / 222 * 10,0,10)];
      if (module === 4) { state.points[dragging][1] = clamp((272 - point.y) / 222 * 12,0,12); state.value = state.points[5][1]; }
      draw();
    };
    host.addEventListener('pointerdown', event => {
      if (!event.target.closest('[data-live-svg]') || ![2,3,4].includes(module)) return;
      const target = event.target.closest('[data-exp-point]');
      if (module === 2 && target?.dataset.expPoint !== '6') return;
      if (module === 4 && !target) return;
      dragging = module === 3 ? 'query' : Number(target.dataset.expPoint);
      event.preventDefault();
      host.setPointerCapture(event.pointerId);
      move(event);
    });
    host.addEventListener('pointermove', move);
    const release = event => { dragging = null; if (host.hasPointerCapture(event.pointerId)) host.releasePointerCapture(event.pointerId); };
    host.addEventListener('pointerup', release);
    host.addEventListener('pointercancel', release);
    draw();
  }
  window.HandsOn = {mount, calculate, initial, ols, polynomial, impurity, configs};
})();
