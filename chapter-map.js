(() => {
  'use strict';
  let selectedModule = 1;
  let selectedUnit = '';
  let expanded = true;
  function enrich(bank) {
    return window.COURSE_MAP.modules.map(module => {
      const groups = module.groups.map(group => ({...group, nodes: group.nodes.map(node => ({...node, module: module.id}))}));
      for (const unit of bank.curriculum || []) {
        if (unit.module !== module.id) continue;
        let group = groups.find(group => group.title === unit.group);
        if (!group) {
          group = {title: unit.group, purpose: '把公式、适用条件和实际操作分开掌握。', nodes: []};
          groups.push(group);
        }
        group.nodes.push(unit);
      }
      return {...module, groups};
    });
  }
  function wrapFormula(formula, maximum = 44) {
    const lines = [];
    let line = '';
    let width = 0;
    for (const character of Array.from(formula)) {
      const size = /[\u2e80-\u9fff\uff00-\uffef]/u.test(character) ? 2 : 1;
      if (character === '\n' || width + size > maximum) {
        lines.push(line);
        line = '';
        width = 0;
      }
      if (character !== '\n') { line += character; width += size; }
    }
    if (line || !lines.length) lines.push(line);
    return lines;
  }
  function treeLayout(groups, candidates, showLeaves = true) {
    let cursor = 48;
    const branches = groups.map(group => {
      const nodes = group.nodes.filter(unit => candidates.includes(unit));
      if (!nodes.length) return null;
      const start = cursor;
      const leaves = nodes.map(unit => {
        const lines = wrapFormula(unit.formula);
        const height = 44 + lines.length * 18 + Math.ceil(unit.pages.length / 6) * 23;
        const leaf = {unit, top: cursor, height, center: cursor + height / 2, lines};
        if (showLeaves) cursor += height + 12;
        return leaf;
      });
      const height = showLeaves ? cursor - start - 12 : 52;
      const center = start + height / 2;
      if (!showLeaves) cursor += height;
      cursor += 16;
      return {title: group.title, nodes, leaves, center};
    }).filter(Boolean);
    return {branches, width: 1280, height: Math.max(300, cursor + 20), rootCenter: branches.length ? Math.min(230, (branches[0].center + branches.at(-1).center) / 2) : 150};
  }
  function treeSvg(module, candidates, activeId, showLeaves, title, esc, filename) {
    const layout = treeLayout(module.groups, candidates, showLeaves);
    const textLines = (value, limit) => {
      const characters = Array.from(value.replace(/^[①②③④⑤⑥⑦⑧⑨]\s*/, ''));
      return [characters.slice(0, limit).join(''), characters.slice(limit, limit * 2).join('') + (characters.length > limit * 2 ? '…' : '')].filter(Boolean);
    };
    const text = (value, horizontal, vertical, limit, className) => `<text x="${horizontal}" y="${vertical}" class="${className}">${textLines(value, limit).map((line, index) => `<tspan x="${horizontal}" dy="${index ? 17 : 0}">${esc(line)}</tspan>`).join('')}</text>`;
    let edges = '';
    let nodes = '';
    layout.branches.forEach((branch, index) => {
      const active = branch.nodes.some(unit => unit.id === activeId);
      const branchCharacters = Array.from(branch.title.replace(/^[①②③④⑤⑥⑦⑧⑨]\s*/, ''));
      const branchLabel = branchCharacters.slice(0, 13).join('') + (branchCharacters.length > 13 ? '…' : '');
      const color = ['#9caf84', '#b49dc7', '#d0b282', '#8db5aa'][index % 4];
      edges += `<path d="M184 ${layout.rootCenter} C206 ${layout.rootCenter},206 ${branch.center},228 ${branch.center}" stroke="${color}"/>`;
      if (showLeaves) branch.leaves.forEach(({unit, top, height, center, lines}) => {
        edges += `<path d="M446 ${branch.center} C468 ${branch.center},468 ${center},490 ${center}" stroke="${color}"/><path class="chapter-formula-edge" d="M792 ${center} L838 ${center}" stroke="${color}"/>`;
        const selected = unit.id === activeId;
        nodes += `<g class="chapter-leaf ${selected ? 'selected' : ''}" data-chapter-unit="${unit.id}" role="button" tabindex="0" aria-pressed="${selected}" aria-label="${esc(unit.title)}，第${unit.pages.join('、')}张"><title>${esc(unit.title)} · 第${unit.pages.join('、')}张</title><rect x="490" y="${center - 29}" width="302" height="58" rx="11" fill="${selected ? '#eee4f7' : '#fffefa'}" stroke="${selected ? '#9d7bb8' : color}"/>${text(unit.title, 505, center - 8, 21, 'tree-leaf-label')}<text x="505" y="${center + 23}" class="tree-page-label">知识点 · 右侧直接看公式与原页 →</text></g>`;
        const sourceTop = top + 45 + lines.length * 18;
        const pageButtons = unit.pages.map((page, pageIndex) => {
          const horizontal = 852 + pageIndex % 6 * 63;
          const vertical = sourceTop + Math.floor(pageIndex / 6) * 23;
          return `<g class="chapter-formula-source" data-learn-source="${module.id}:${page}" tabindex="0" role="button" aria-label="打开${esc(filename)}第${page}张原页（含封面）"><title>${esc(filename)} · 第${page}张</title><rect x="${horizontal}" y="${vertical - 13}" width="57" height="19" rx="6" fill="#f4f0e5" stroke="#ded7bd"/><text x="${horizontal + 7}" y="${vertical}" class="tree-source-label">第${page}张 ↗</text></g>`;
        }).join('');
        nodes += `<g class="chapter-formula" data-formula-unit="${unit.id}" role="group" aria-label="${esc(unit.title)}的公式或规则及课件依据"><rect x="838" y="${top}" width="414" height="${height}" rx="12" fill="#fff9ed" stroke="${color}"/><text x="852" y="${top + 18}" class="tree-formula-kicker">04 公式 / 判定规则 · Topic ${module.id}</text><text x="852" y="${top + 39}" class="tree-formula-label">${lines.map((line, lineIndex) => `<tspan x="852" dy="${lineIndex ? 18 : 0}">${esc(line)}</tspan>`).join('')}</text>${pageButtons}</g>`;
      });
      nodes += `<g class="chapter-branch ${active ? 'active' : ''}" data-chapter-unit="${branch.nodes[0].id}" role="button" tabindex="0" aria-label="${esc(branch.title)}，${branch.nodes.length}个节点"><title>${esc(branch.title)}</title><rect x="228" y="${branch.center - 24}" width="218" height="48" rx="12" fill="${active ? '#e9e0f0' : '#eff3e4'}" stroke="${color}"/>${text(branchLabel, 244, branch.center - 5, 14, 'tree-branch-label')}<text x="244" y="${branch.center + 15}" class="tree-group-count">${branch.nodes.length} 个细分知识点</text></g>`;
    });
    return `<div class="chapter-tree-legend"><span><b>01章节 → 02主题分支 → 03具体知识点 → 04公式/规则＋原页</b></span><span>紫色 = 当前选中 · 页码按钮可打开原页</span></div><p class="chapter-file-label">原课件：<b>${esc(filename)}</b><br>第几张按PPT实际顺序，包含封面；公式为教学整理写法，所列原页提供定义或方法依据，不保证逐字同形。</p><div class="chapter-tree-scroll" tabindex="0" aria-label="四级章节树图，可左右滚动查看公式与原页"><svg class="chapter-decision-svg" viewBox="0 0 ${layout.width} ${layout.height}" role="group" aria-label="Topic${module.id}完整四级知识与公式树图"><g class="tree-level-headings"><text x="30" y="22">01 章节</text><text x="244" y="22">02 方法 / 主题分支</text><text x="505" y="22">03 具体知识点</text><text x="852" y="22">04 公式 / 判定规则 / 对应原页</text></g><g class="chapter-tree-edges" fill="none" stroke-width="2">${edges}</g><g class="chapter-root"><rect x="16" y="${layout.rootCenter - 50}" width="168" height="100" rx="18" fill="#e1e8cf" stroke="#a9bb8c"/>${text('T' + module.id + ' · ' + title, 31, layout.rootCenter - 15, 10, 'tree-root-label')}<text x="31" y="${layout.rootCenter + 36}" class="tree-group-count">${layout.branches.length} 分支 · ${candidates.length} 知识点</text></g>${nodes}</svg></div><p class="learning-note">可左右滑动看第四级，不把公式缩成小字。连线表示知识归属，不表示分类算法的“是/否”判断。</p>`;
  }
  function render(host, {bank, escapeHtml: esc, source}) {
    const modules = enrich(bank);
    let query = '';
    const draw = () => {
      const module = modules.find(item => item.id === selectedModule);
      const units = module.groups.flatMap(group => group.nodes);
      const candidates = units.filter(unit => `${unit.title} ${unit.plain} ${unit.formula}`.toLowerCase().includes(query.toLowerCase()));
      if (!candidates.some(unit => unit.id === selectedUnit)) selectedUnit = candidates[0]?.id || '';
      const active = units.find(unit => unit.id === selectedUnit);
      host.innerHTML = `<div class="chapter-map-heading"><div><span class="section-eyebrow">CHAPTER EXPLORER</span><h2>像看一棵树，读懂整章</h2><p>四级直接连线：章节 → 方法分支 → 具体知识点 → 公式 / 判定规则。公式直接显示，对应原PPT页码可点击。</p></div><span class="chapter-count">9 / 9 份原课件已入目录</span></div><div class="chapter-tabs" role="group" aria-label="选择章节知识图">${modules.map(item => `<button data-chapter-module="${item.id}" aria-pressed="${item.id === selectedModule}" class="${item.id === selectedModule ? 'active' : ''}">${item.id}. ${esc(bank.modules[item.id - 1].name)}</button>`).join('')}</div><div class="chapter-controls"><label>查找本章概念<input id="chapter-search" type="search" placeholder="例如：标准误、惩罚、交叉熵" value="${esc(query)}"></label><button class="button secondary small" data-chapter-expand>${expanded ? '收起知识点，只看主干' : '展开整章知识树'}</button><label>逐页定位原课件<select id="chapter-page-select"><option value="">本章全部 ${bank.decks[selectedModule].slide_count} 张原页</option>${Object.entries(bank.sources[selectedModule]).map(([page, slide]) => `<option value="${page}">第 ${page} 张 · ${esc(slide.title.slice(0, 45))}</option>`).join('')}</select></label></div><div class="chapter-map-layout"><div class="chapter-tree" aria-label="章内知识关系">${treeSvg(module, candidates, selectedUnit, expanded, bank.modules[selectedModule - 1].name, esc, bank.decks[selectedModule].filename)}${!candidates.length ? '<p class="chapter-empty">没有匹配节点，试试另一关键词；这不表示原PPT没有该内容。</p>' : ''}</div><aside class="chapter-detail" aria-live="polite">${active ? `<div class="chapter-detail-kicker">点开的概念 · T${selectedModule}</div><h3>${esc(active.title)}</h3><div class="chapter-detail-chain"><article><b>01 定义与用途</b><p>${esc(active.plain)}</p></article><article><b>02 公式 / 操作规则</b><div class="formula">${esc(active.formula)}</div></article><article><b>03 条件与易错边界</b><p>${esc(active.caution)}</p></article></div><div class="chapter-detail-source"><b>回到原课件核对</b>${active.pages.map(page => source(selectedModule, page)).join('')}</div>${active.question_ids ? `<p class="learning-note">下面是针对本节点新编的应用题，不是官方原题。</p>${active.question_ids.map(id => `<button class="button small" data-question="${id}">独立练习 ${esc(id)} ↗</button>`).join('')}` : '<p class="learning-note">旧节点的同页题不一定逐项考查本概念，请以具体题目内容为准。</p>'}` : '<p>点击左侧概念，展开定义、公式和条件。</p>'}</aside></div><div id="chapter-page-preview"></div><p class="learning-note">本图包含九讲的原页入口和细分学习节点；页目录完整不等于每页的图形、证明、例题都已逐点审完。新增细分题 ${bank.curriculum.length} 道均标明来源，原图与教学示例分开。</p>`;
      host.querySelector('#chapter-search').addEventListener('input', event => {
        query = event.target.value;
        const caret = event.target.selectionStart;
        draw();
        const input = host.querySelector('#chapter-search');
        input.focus();
        input.setSelectionRange(caret, caret);
      });
      host.querySelector('#chapter-page-select').addEventListener('change', event => {
        const page = Number(event.target.value);
        const preview = host.querySelector('#chapter-page-preview');
        if (!page) { preview.innerHTML = ''; return; }
        const slide = bank.sources[selectedModule][page];
        const audited = window.READER_AUDIT?.pages.find(item => item.topic === selectedModule && item.page === page);
        const image = audited?.preview && audited.file_sha256 === bank.decks[selectedModule].sha256 ? `<img src="${esc(audited.preview)}" alt="Topic ${selectedModule} 第${page}张原课件" loading="lazy">` : '';
        preview.innerHTML = `<section class="chapter-original"><h3>Topic ${selectedModule} · 第 ${page} 张（含封面）</h3>${image}${source(selectedModule, page)}<details><summary>原文抽取（公式可能丢失版式，以原图为准）</summary><pre>${esc(slide.original_text)}</pre></details><p class="learning-note">${page === 1 ? '封面仅用于定位，不硬凑练习。' : audited?.study_route.status === 'direct' ? '此页有直接引用题，但不表示每个子知识点已覆盖。' : '此页目前主要提供关联练习，仍需逐点核查。'}</p></section>`;
      });
    };
    host.onclick = event => {
      const button = event.target.closest('[data-chapter-module],[data-chapter-unit],[data-chapter-expand]');
      if (!button) return;
      if (button.dataset.chapterModule) { selectedModule = Number(button.dataset.chapterModule); selectedUnit = ''; query = ''; }
      else if (button.dataset.chapterUnit) selectedUnit = button.dataset.chapterUnit;
      else expanded = !expanded;
      draw();
    };
    host.onkeydown = event => {
      const target = event.target.closest('.chapter-decision-svg [data-chapter-unit],.chapter-decision-svg [data-learn-source]');
      if (target && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); target.dispatchEvent(new MouseEvent('click', {bubbles: true})); }
    };
    draw();
  }
  window.ChapterMap = {render, enrich, treeLayout, wrapFormula};
})();
