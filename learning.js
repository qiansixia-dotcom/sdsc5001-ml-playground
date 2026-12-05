(() => {
  'use strict';
  const readingGuides = [
    '这不是把图放大：你在改变人群中的患病比例。向右＝患病者更多；灵敏度和假阳性率固定。重点看阳性房间里，真正患病者占比如何变化。',
    '向右＝只把一个极端观测值变大，不是增加人数。观察均值被拉走，而中位数是否仍不动；图像变大不表示所有人都变大。',
    '向右＝示意模型更灵活，不是图放大。先看训练误差，再看测试误差：能更贴训练点，不等于新题做得更好。曲线只是教学示意。',
    '向右＝斜率变大，截距仍固定为1。正x处预测值上升，负x处下降；看点到直线的竖直距离，而不只是看线更陡。',
    '向右＝惩罚更强，像把系数往0拉得更紧。看Lasso何时变成0、Ridge如何收缩；不是把坐标轴缩小。此处是特定简化模型。',
    '向右＝判阳性的门槛提高。5个人的预测概率不变，但更少人能跨过门槛；看TP、FP、FN、TN怎样变，不是把概率本身调大。',
    '向右＝二次项系数增大，曲线弯得更明显。x=0时该项不贡献，x不为0时贡献随x²增加；对系数仍是线性的。',
    '向右＝同一个叶子中红色样本的占比增加，不是树变深。Gini在红蓝各半时最大；全红或全蓝时都为0，不是一路向右就一路更不纯。',
    '向右＝法向量长度增大。在本演示的规范化下，全间隔为2/‖w‖，所以反而变窄：长度从2到4，间隔从1到0.5。不是模型训练过程。'
  ];
  const lessons = [
    {
      title: '先圈人群，再算比例', bridge: '概率告诉我们如何更新判断；分类器会把这个判断用在新样本上。', next: 6,
      analogy: '医院像分房间：知道“阳性”以后，就只站在阳性房间里数人，不能再拿全医院当分母。',
      control: ['患病率（%）', 1, 20, 1],
      formulas: [
        ['条件概率', 'P(A|B) = P(A∩B) / P(B)', 'B 是已知条件；A∩B 是两者同时发生。先把样本空间缩到 B；要求 P(B)>0。', 13],
        ['Bayes 更新', 'P(D|+) = sπ / [sπ + f(1−π)]', 'π 是患病率，s 是灵敏度，f 是假阳性率；分母包括所有阳性。不能把 P(+|D) 当成 P(D|+)。', 13],
        ['均值的置信区间', 'x̄ ± t(1−α/2,n−1) · s/√n', 'x̄ 是样本均值，s 是样本标准差。独立正态样本、总体方差未知时用 t；大样本可近似。95%指重复构造方法的覆盖率。', 35],
        ['检验的两种错', 'α = P(拒绝H₀|H₀真)；β = P(不拒绝H₀|H₁真)', 'α 是误报，β 是漏报；功效为1−β。p值不是“原假设为真的概率”。', 38]
      ]
    },
    {
      title: '先看数据长什么样', bridge: '发现尺度、缺失和异常值后，才能合理拟合回归或距离模型。', next: 4,
      analogy: '像做饭前检查食材：看分布是看一篮苹果的大小；散点图是看苹果大小和价格是否一起变化。',
      control: ['示意离群值的大小', 6, 18, 10],
      formulas: [
        ['均值与离散程度', 'x̄ = Σxᵢ/n；s² = Σ(xᵢ−x̄)²/(n−1)', 'n 是观测数；样本方差要求n>1。均值容易被极端值拉走，单位平方后才是方差。', 16],
        ['箱线图的围栏', 'IQR = Q₃−Q₁；[Q₁−1.5IQR, Q₃+1.5IQR]', 'Q₁、Q₃ 是四分位数。围栏外是待检查点，不等于数据错误；须线通常到围栏内最远观测。', 22],
        ['相关系数', 'r = Σ[(xᵢ−x̄)(yᵢ−ȳ)] / √[Σ(xᵢ−x̄)²Σ(yᵢ−ȳ)²]', 'r 描述线性关联，范围−1到1；变量方差须非零。相关不证明因果；r≈0也不排除非线性。公式拆解属教学补充。', 23]
      ]
    },
    {
      title: '背熟练习册，不等于会考试', bridge: '交叉验证比较复杂度；正则化、样条、树和SVM都需要这个选择过程。', next: 5,
      analogy: '训练集是练习册，验证集帮你选复习方法，测试集是最后保留的考试卷；不能反复偷看考试卷调参数。',
      control: ['模型复杂度（示意）', 1, 9, 4],
      formulas: [
        ['回归预测误差', 'MSE = (1/n) Σ(yᵢ−ŷᵢ)²', 'yᵢ 是真实值，ŷᵢ 是预测值；先算差、平方、再平均。训练和测试可用同一形式，但数据不同。', 18],
        ['偏差—方差', 'E[(Y−f̂(x))²] = Bias² + Var(f̂(x)) + σ²', '在固定x、Y=f(x)+ε且噪声均值为0等条件下，σ²是不可约噪声；比较平均测试误差，不是任意一次都成立的曲线。', 21],
        ['K折验证', 'CV = Σ(nₖ/n) · MSEₖ', 'nₖ 是第k折大小；等大折可直接平均。每折的预处理也只能用该折训练部分拟合。后一句是教学补充。', 31]
      ]
    },
    {
      title: '一条线，怎样算贴得好', bridge: '残差暴露直线不足；共线性推动正则化，弯曲关系推动非线性建模。', next: 7,
      analogy: '拟合直线像拉一根绳子穿过一群房价点：每个点到绳子的竖直落差就是残差，不是垂直于绳子的最短距离。',
      control: ['预测线斜率 β₁', 0, 4, 2],
      formulas: [
        ['模型与最小二乘', 'ŷᵢ = β̂₀+β̂₁xᵢ；RSS = Σ(yᵢ−ŷᵢ)²', 'β̂₀ 是截距，β̂₁ 是斜率；最小二乘选择让RSS最小的系数。图中固定截距只用于观察。', 4],
        ['拟合优度', 'R² = 1 − RSS/TSS；TSS = Σ(yᵢ−ȳ)²', 'TSS>0；含截距的普通最小二乘训练R²通常在0到1。测试R²可能为负，加变量不能保证测试变好。', 16],
        ['系数与共线性', 't = (β̂ⱼ−0)/SE(β̂ⱼ)；VIFⱼ = 1/(1−Rⱼ²)', 'SE 是系数标准误；Rⱼ² 是把第j个自变量对其他自变量回归的R²。共线性使系数更不稳定。', [9, 36]]
      ]
    },
    {
      title: '让系数少用一点力', bridge: 'λ像复杂度旋钮：需要用Topic3交叉验证选择；降维也可先压缩再回归。', next: 3,
      analogy: '模型像打包行李：Ridge把各件行李压小，Lasso还可能直接拿掉某件；不是任何数据都按相同速度缩。',
      control: ['惩罚强度 λ（正交单系数示例）', 0, 8, 2],
      formulas: [
        ['Ridge', 'minβ { RSS + λΣⱼβⱼ² }', 'λ≥0；通常不惩罚截距。变量尺度应妥善处理；λ越大通常收缩越强，但不通常直接变成精确0。', 12],
        ['Lasso', 'minβ { RSS + λΣⱼ|βⱼ| }', 'L1惩罚可产生精确0。图使用Σxᵢ²=1且无1/2的单系数平方损失：β̂=sign(z)max(|z|−λ/2,0)，不是所有实现的阈值都相同。', 21],
        ['PCA解释方差比', 'PVEⱼ = dⱼ / Σₖdₖ', 'dⱼ 为协方差矩阵第j个特征值；保留前m项时求其比值之和。PCA不看y，PCR据此回归，PLS还利用y。', 28]
      ]
    },
    {
      title: '概率不是类别，阈值才作决定', bridge: 'Bayes提供概率更新；分类方法给出分数，ROC与混淆矩阵评价决定。', next: 1,
      analogy: '概率像天气预报的下雨可能性，阈值像你决定带伞的标准；改带伞标准不会改变天气本身。',
      control: ['分类阈值（%）', 10, 90, 50],
      formulas: [
        ['Logistic概率', 'p(x) = 1/[1+exp(−η)]；η = β₀+Σβⱼxⱼ', 'η 是线性得分；p在0到1之间。概率模型与以阈值t判正是两件事。', 21],
        ['对数几率', 'log[p/(1−p)] = η', 'p/(1−p) 是odds，不是概率；自变量增加1使odds乘exp(βⱼ)，不是使概率固定增加βⱼ。', 22],
        ['查准与查全', 'Precision = TP/(TP+FP)；Recall = TP/(TP+FN)', 'TP真阳性、FP误报、FN漏报；分母为0时不可直接相除。前者看判正的人，后者看实际阳性的人。', 46],
        ['ROC坐标', 'FPR = FP/(FP+TN)；TPR = Recall', 'TN真阴性；ROC随阈值变化。类别极不均衡时，准确率高未必有用，宜同时关注precision/recall。', 45]
      ]
    },
    {
      title: '让线弯起来，但别乱扭', bridge: '弯曲能力越强，越需要交叉验证；GAM用可加结构保留逐变量解释。', next: 3,
      analogy: '多项式像整根弹性尺，动一下可能牵动全局；样条像分段尺子在接头处平滑衔接，不是随意拼线。',
      control: ['二次项系数（示意）', 0, 6, 2],
      formulas: [
        ['多项式回归', 'ŷ = β₀+β₁x+β₂x²+…+βd xᵈ', '对x可弯曲，但对系数仍线性；高次并不自动更好。示意图只改变x²系数。', 2],
        ['三次样条', 'K个内部结点 → K+4个系数（含截距）', '每段三次，在结点处函数、一阶和二阶导数连续。自然样条额外约束边界外为线性。', 14],
        ['平滑样条', 'min_g { Σ(yᵢ−g(xᵢ))² + λ∫[g″(t)]²dt }', '第二项惩罚弯曲；λ越大越平滑。λ趋于无穷时趋近直线，不一定是常数。', 17],
        ['GAM', 'g(E[Y|X]) = β₀+Σfⱼ(Xⱼ)', 'fⱼ可以是平滑函数，g是连接函数；基础可加结构不自动包含变量交互。', 25]
      ]
    },
    {
      title: '先问问题分组，再让多棵树合作', bridge: '单树可能高方差；Bagging降方差，随机森林再降低树间相关性，Boosting逐步修正。', next: 5,
      analogy: '树像一串“是或否”的问路牌；森林像请多位路线顾问投票，不是把完全一样的答案重复很多遍。',
      control: ['叶子里红色样本占比（%）', 0, 100, 50],
      formulas: [
        ['分类叶子纯度', 'Gini = Σpₖ(1−pₖ) = 1−Σpₖ²', 'pₖ 是该叶子中第k类比例。二分类时2p(1−p)，全同类为0；图示改变一个叶子的组成。', 10],
        ['加权分裂收益', 'ΔG = G父 − (n左/n)G左 − (n右/n)G右', 'n是父节点样本数；子节点必须按人数加权，不能把两个Gini直接相加。', 10],
        ['回归叶子与Bagging', '叶预测 = 叶内y均值；f̂bag(x) = (1/B)Σf̂b(x)', 'B棵bootstrap训练的树平均（回归）；分类常用多数票。随机森林在每次分裂只考虑随机特征子集。', [18, 21, 25]],
        ['Boosting更新', 'f̂ ← f̂ + ν·ĥ', 'ν为学习率；平方损失时ĥ可拟合当前残差。不同损失下不一定直接拟合原始残差。', 28]
      ]
    },
    {
      title: '分类线两侧留出安全通道', bridge: '核让边界非线性；C和核参数也要通过验证选择，不能只追求训练全对。', next: 3,
      analogy: '分类边界像两队之间的隔离带；支持向量像最靠近通道的队员，决定通道能留多宽。',
      control: ['法向量长度 ‖w‖', 1, 5, 2],
      formulas: [
        ['点到超平面', 'd = |wᵀx+b|/‖w‖', 'w是法向量、b是截距且w≠0；符号决定站哪边，绝对值给几何距离。', 5],
        ['硬间隔宽度', '半宽 = 1/‖w‖；全宽 = 2/‖w‖', '使用规范化约束 yᵢ(wᵀxᵢ+b)≥1，且数据线性可分；不能把半宽和全宽混用。', 14],
        ['软间隔：两种C', '惩罚式：½‖w‖²+CΣξᵢ；预算式：Σξᵢ≤C', '惩罚式C大更不容忍违例；课件预算式C大允许更多违例，方向相反。两者的C不能直接当同一个数。', [20, 26]],
        ['RBF核', 'K(x,z) = exp(−γ‖x−z‖²)', 'γ>0；γ大使影响更局部，可能增加复杂度。核计算相似度，不是直接给出类别概率。', 46]
      ]
    }
  ];
  let selected = 1;
  const svg = (body, label) => `<svg viewBox="0 0 360 215" role="img" aria-label="${label}"><rect width="360" height="215" rx="12" fill="#faf9f5"/>${body}</svg>`;
  const text = (x, y, label) => `<text x="${x}" y="${y}" fill="#4d5547" font-size="12">${label}</text>`;
  const line = (x1, y1, x2, y2, color = '#8e80b1', width = 2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}"/>`;
  const dot = (x, y, color = '#829b69') => `<circle cx="${x}" cy="${y}" r="5" fill="${color}"/>`;
  const path = (points, color) => `<polyline points="${points.map(point => point.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="3"/>`;

  function visual(module, value) {
    let body = '';
    let summary = '';
    if (module === 1) {
      const sick = value * 100;
      const tp = sick * .9;
      const fp = (10000 - sick) * .05;
      body = text(22, 30, '10,000人：灵敏度90%，假阳性率5%') + text(22, 65, `患病 ${sick} → 真阳性 ${tp}`) + text(22, 95, `未患病 ${10000 - sick} → 假阳性 ${fp}`);
      body += `<rect x="22" y="117" width="${310 * tp / (tp + fp)}" height="35" fill="#8e80b1"/><rect x="${22 + 310 * tp / (tp + fp)}" y="117" width="${310 * fp / (tp + fp)}" height="35" fill="#d4af78"/>` + text(22, 180, '紫：真阳性　黄：假阳性（同一房间）');
      summary = `阳性共${tp + fp}人，其中患病${tp}人：${tp}/${tp + fp} = ${(100 * tp / (tp + fp)).toFixed(1)}%。这是自编人数示例，不是课件原例的参数。`;
    } else if (module === 2) {
      const values = [2, 3, 3, 4, 4, 5, value];
      const mean = values.reduce((total, item) => total + item, 0) / values.length;
      body = line(25, 155, 335, 155) + text(25, 30, '固定6个观测：2, 3, 3, 4, 4, 5');
      values.forEach((item, index) => { body += dot(25 + item * 16, 125 - (index % 3) * 20); });
      body += line(25 + mean * 16, 60, 25 + mean * 16, 170, '#b37362') + text(25, 195, `均值 ${mean.toFixed(2)}（红线）；中位数 4`);
      summary = `当前极端值${value}，均值${mean.toFixed(2)}，中位数仍为4。均值会被极端值拉走；图中是原始观测，不是直方图频数。`;
    } else if (module === 3) {
      const points = Array.from({length: 9}, (_, index) => [40 + index * 33, 155 - 80 / (index + 1) - index * index * 1.4]);
      body = line(30, 175, 335, 175) + line(30, 175, 30, 30) + path(points, '#8e80b1') + path(Array.from({length: 9}, (_, index) => [40 + index * 33, 65 + 95 * (1 - Math.exp(-index / 2))]), '#829b69') + line(40 + (value - 1) * 33, 35, 40 + (value - 1) * 33, 175, '#c78a57');
      body += text(45, 25, '误差↑　紫：测试　绿：训练') + text(180, 200, '复杂度 →');
      summary = `当前复杂度${value}：这是偏差—方差权衡的示意，不是实验结果。训练误差下降不保证测试误差下降；应以验证数据选择复杂度。`;
    } else if (module === 4) {
      const observations = [2, 5, 5, 9, 10];
      let rss = 0;
      body = line(30, 180, 335, 180) + line(30, 180, 30, 25);
      observations.forEach((actual, index) => {
        const predicted = 1 + value * (index + 1);
        rss += (actual - predicted) ** 2;
        body += line(65 + index * 50, 180 - actual * 7, 65 + index * 50, 180 - predicted * 7, '#c88870') + dot(65 + index * 50, 180 - actual * 7);
      });
      body += line(30, 173, 305, 180 - (1 + value * 5.5) * 7) + text(40, 25, `ŷ = 1 + ${value}x；橙线：竖直残差`);
      summary = `RSS=${rss.toFixed(1)}，MSE=${(rss / 5).toFixed(1)}。动斜率，比较点到预测线的竖直差；演示固定截距为1，并非完整OLS自动拟合。`;
    } else if (module === 5) {
      const ridge = 4 / (1 + value);
      const lasso = Math.max(4 - value / 2, 0);
      body = text(25, 28, '单系数z=4，Σxᵢ²=1；未惩罚时=4') + text(25, 73, 'Ridge') + text(25, 136, 'Lasso');
      body += `<rect x="90" y="50" width="${ridge * 55}" height="30" fill="#8e80b1"/><rect x="90" y="113" width="${lasso * 55}" height="30" fill="#829b69"/>` + text(90, 175, `Ridge ${ridge.toFixed(2)}　Lasso ${lasso.toFixed(2)}`);
      summary = `λ=${value}；该规范下Ridge=4/(1+λ)，Lasso=max(4−λ/2,0)。Lasso可直接归零；这不是一般相关特征数据的闭式解。`;
    } else if (module === 6) {
      const probs = [.15, .35, .55, .75, .9];
      const truth = [0, 1, 0, 1, 1];
      const predicted = probs.map(prob => prob >= value / 100);
      const tp = predicted.filter((yes, index) => yes && truth[index]).length;
      const fp = predicted.filter((yes, index) => yes && !truth[index]).length;
      body = line(30, 150, 335, 150) + line(30 + value * 3, 50, 30 + value * 3, 170, '#8e80b1') + text(25, 28, '横轴是固定预测概率；阈值右侧判正');
      probs.forEach((prob, index) => { body += dot(30 + prob * 300, 100, truth[index] ? '#b96d70' : '#5c87a8') + text(20 + prob * 300, 130, `${prob}`); });
      body += text(25, 195, '红：真实正类　蓝：真实负类');
      summary = `阈值${value}%：TP=${tp}，FP=${fp}，FN=${3 - tp}，TN=${2 - fp}；Precision=${tp + fp ? (tp / (tp + fp)).toFixed(2) : '未定义'}，Recall=${(tp / 3).toFixed(2)}。改变阈值不会改变这5个概率。`;
    } else if (module === 7) {
      const points = Array.from({length: 31}, (_, index) => { const x = (index - 15) / 10; return [30 + index * 10, 160 - 12 * x - value * x * x * 6]; });
      body = line(30, 180, 335, 180) + path(points, '#419b9a') + text(30, 28, `ŷ = x + ${value}x²（显示坐标已缩放）`) + text(30, 205, '二次项越大，两端相对中间抬得越高');
      summary = `β₂=${value}。弯曲的是x与ŷ的关系，不代表对参数变成非线性；本图不是样条，样条的结点约束请看公式卡。`;
    } else if (module === 8) {
      const proportion = value / 100;
      body = text(30, 28, '一棵树的叶子：20个样本') + line(180, 45, 90, 85) + line(180, 45, 270, 85);
      for (let index = 0; index < 20; index += 1) body += dot(55 + index % 10 * 27, 115 + Math.floor(index / 10) * 30, index < Math.round(proportion * 20) ? '#b96d70' : '#5c87a8');
      body += text(30, 193, `Gini = 2×${proportion.toFixed(2)}×${(1 - proportion).toFixed(2)} = ${(2 * proportion * (1 - proportion)).toFixed(3)}`);
      summary = `同色越多越纯；一半一半时二分类Gini最大，为0.5。圆点按20个样本取整显示，公式按滑块比例计算。`;
    } else {
      const half = 55 / value;
      body = `<rect x="${180 - half}" y="40" width="${half * 2}" height="130" fill="#e8e0f0"/>` + line(180, 35, 180, 175) + line(180 - half, 35, 180 - half, 175, '#b3a0c8') + line(180 + half, 35, 180 + half, 175, '#b3a0c8') + text(25, 25, '中线：决策边界　浅紫：间隔');
      body += dot(180 - half, 80, '#5c87a8') + dot(180 + half, 140, '#b96d70') + text(25, 200, `半宽 ${(1 / value).toFixed(2)}；全宽 ${(2 / value).toFixed(2)}`);
      summary = `‖w‖=${value}，规范化约束下全间隔2/‖w‖=${(2 / value).toFixed(2)}。这是几何示意，不是训练SVM；边界和参数须按同一规范解释。`;
    }
    return svg(body, lessons[module - 1].title) + `<p class="visual-summary" aria-live="polite">${summary}</p>`;
  }

  function render(mode, context) {
    const {main, bank, heading, escapeHtml: esc, openModal, navigate, practice, hasSession} = context;
    const source = (module, page) => `<button class="text-button learn-source" data-learn-source="${module}:${page}">Topic ${module} · 第${page}张 · ${esc(bank.sources[module][page].title)}</button>`;
    const sources = (module, pages) => (Array.isArray(pages) ? pages : [pages]).map(page => source(module, page)).join('');
    const sourceModal = (module, page) => {
      const entry = bank.sources[module][page];
      const deck = bank.decks[module];
      const audited = window.READER_AUDIT?.pages.find(item => item.topic === Number(module) && item.page === Number(page));
      const original = audited?.preview && audited.file_sha256 === deck.sha256 ? `<figure class="learn-page-figure"><img src="${esc(audited.preview)}" alt="${esc(deck.filename)}第${page}张原页"><figcaption>原PPT第${page}张，包含封面，按实际顺序定位。</figcaption></figure>` : '<p>本页没有身份匹配的缓存原图，请打开原PPT核对。</p>';
      openModal(`<h2>${esc(entry.title)}</h2><p>${esc(deck.filename)} · 第${page}张（含封面按实际顺序）</p>${original}<h3>课件原文提取</h3><pre class="learn-original">${esc(entry.original_text)}</pre><h3>中文译文／注解</h3><p>${esc(entry.text)}</p><p>树图中的公式排版与类比为自编教学整理；上方图片才是原课件缓存，提取文字不等于完成原图和公式版式核验。</p><a class="button secondary" href="${esc(deck.href)}">打开原PPT</a>`);
    };
    const renderVisual = () => {
      const lesson = lessons[selected - 1];
      main.innerHTML = heading('LOOK FIRST, PRACTICE NEXT', '图解公式 · 先看懂，再做题', '九个模块各有可操作图解、公式拆解、生活类比和原课件位置。') +
        `<p class="learning-note">自编预习辅助，不是官方考点清单。阅读不增加XP、不代表掌握。${hasSession ? '已有未结束练习：当前未提交题会标记为看过辅助资料，草稿保留。' : '建议先预习，再开始独立练习。'}</p>` +
        `<div class="learn-tabs" role="group" aria-label="选择预习模块">${bank.modules.map(module => `<button class="button ${module.id === selected ? 'purple' : 'secondary'}" aria-pressed="${module.id === selected}" data-learn-module="${module.id}">${module.id}. ${esc(module.name)}</button>`).join('')}</div>` +
        `<section class="content-card learn-overview"><span class="section-eyebrow">TOPIC ${selected}</span><h2>${lesson.title}</h2><p>${lesson.analogy}</p><p class="learning-note">生活类比是理解入口，不替代下方公式的条件与限制。</p><div class="learn-visual-grid"><div><label class="learn-control">${lesson.control[0]}：<output id="learn-value">${lesson.control[3]}</output><input id="learn-slider" type="range" min="${lesson.control[1]}" max="${lesson.control[2]}" value="${lesson.control[3]}" aria-label="${lesson.control[0]}"></label><div id="learn-chart">${visual(selected, lesson.control[3])}</div></div><div class="learn-formulas">${lesson.formulas.map(([name, formula, explanation, page]) => `<article class="formula-card"><h3>${name}</h3><div class="formula">${esc(formula)}</div><p>${explanation}</p>${sources(selected, page)}</article>`).join('')}</div></div><p class="learn-bridge">串起来想：${lesson.bridge}</p><div class="learn-actions"><button class="button secondary" data-learn-module="${lesson.next}">去关联模块 ${lesson.next}</button><button class="button purple" data-learn-practice="${selected}">查看本模块练习 ↗</button><button class="button secondary" data-learn-view="mindmap">看全局思维导图</button>${hasSession ? '<button class="button secondary" data-learn-resume>回到原题</button>' : ''}</div></section>`;
      main.querySelector('.learn-overview').insertAdjacentHTML('beforebegin', '<section class="hands-on" id="hands-on"></section>');
      window.HandsOn.mount(main.querySelector('#hands-on'), selected, {escapeHtml: esc});
      if (selected === 1) {
        main.querySelector('#hands-on').insertAdjacentHTML('beforebegin', '<section id="precision-recall" class="pr-workshop" aria-label="精确率和召回率圈人实验"></section>');
        window.PrecisionRecall.mount(main.querySelector('#precision-recall'), {escapeHtml: esc, source});
      }
      main.querySelector('#learn-slider').addEventListener('input', event => {
        main.querySelector('#learn-value').textContent = event.target.value;
        main.querySelector('#learn-chart').innerHTML = visual(selected, Number(event.target.value));
      });
      main.querySelector('.learn-control').insertAdjacentHTML('afterend', `<div class="visual-reading-guide"><b>先别拖：这个滑块在改什么？</b><p>${readingGuides[selected - 1]}</p><p>读图顺序：① 看横纵轴和单位 → ② 只动一个参数 → ③ 对照下方数值 → ④ 说出变大、变小的原因。</p><button class="button small secondary" id="learn-reset">回到初始值，再试一次</button></div>`);
      main.querySelector('#learn-reset').addEventListener('click', () => {
        const slider = main.querySelector('#learn-slider');
        slider.value = lesson.control[3];
        slider.dispatchEvent(new Event('input', {bubbles: true}));
      });
    };
    const renderMindmap = () => window.SystemMindmap.render({...context, source});
    if (mode === 'visual') renderVisual();
    else renderMindmap();
    main.onclick = event => {
      const button = event.target.closest('[data-learn-module],[data-learn-source],[data-learn-view],[data-learn-practice],[data-learn-jump],[data-learn-expand],[data-learn-collapse],[data-learn-resume]');
      if (!button) return;
      if (button.hasAttribute('data-learn-source')) {
        const [module, page] = button.dataset.learnSource.split(':');
        sourceModal(module, page);
      } else if (button.hasAttribute('data-learn-module')) {
        selected = Number(button.dataset.learnModule);
        if (mode === 'visual') { renderVisual(); window.scrollTo({top: 0, behavior: 'instant'}); }
        else navigate('visual');
      } else if (button.hasAttribute('data-learn-view')) navigate(button.dataset.learnView);
      else if (button.hasAttribute('data-learn-practice')) practice(Number(button.dataset.learnPractice));
      else if (button.hasAttribute('data-learn-resume')) navigate('quiz');
      else if (button.hasAttribute('data-learn-jump')) {
        const branch = main.querySelector(`#learn-branch-${button.dataset.learnJump}`);
        main.querySelector('#mindmap-search').value = '';
        main.querySelector('#mindmap-search').dispatchEvent(new Event('input'));
        branch.open = true;
        branch.scrollIntoView({block: 'start', behavior: 'smooth'});
        branch.querySelector('summary').focus();
      } else {
        main.querySelectorAll('.knowledge-branch').forEach(branch => { branch.open = button.hasAttribute('data-learn-expand'); });
      }
    };
  }
  window.LearningSpace = {render, lessons};
})();
