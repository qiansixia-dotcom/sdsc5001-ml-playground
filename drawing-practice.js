(() => {
  'use strict';
  function clean(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 400).filter(stroke => Array.isArray(stroke)).map(stroke => stroke.slice(0, 800).filter(point => Array.isArray(point) && point.length === 2 && point.every(value => Number.isFinite(value) && value >= 0 && value <= 1))).filter(stroke => stroke.length);
  }
  function markup(record, revealed, diagram, esc) {
    if (diagram.panels) {
      const reference = markup(record, false, {caption: '', path: '', labels: []}, esc);
      if (!revealed) return reference;
      const images = diagram.panels.map(panel => {
        const [originX, originY] = panel.origin || [60, 230];
        return `<section class="drawing-compare-panel"><h4>${esc(panel.title)}</h4><svg viewBox="0 0 500 310" role="img" aria-label="${esc(panel.title + '；' + diagram.caption)}">${panel.matrix ? '' : `<path d="M${originX} 45 V260 M60 ${originY} H450" fill="none" stroke="#b7a9c9" stroke-width="1.4"/>`}${panel.series.map(series => `<path d="${esc(series.path)}" fill="${esc(series.fill || 'none')}" stroke="${esc(series.color || '#7452a8')}" stroke-width="${series.width || 3}" stroke-linecap="round" ${series.dashed ? 'stroke-dasharray="6 5"' : ''}/>`).join('')}${(panel.markers || []).map(marker => `<circle cx="${marker.x}" cy="${marker.y}" r="4" stroke="#7452a8" stroke-width="2" fill="${marker.hollow ? 'white' : '#7452a8'}"/>`).join('')}${(panel.labels || []).map(([horizontal, vertical, label]) => `<text x="${horizontal}" y="${vertical}" fill="#47365e" font-size="13">${esc(label)}</text>`).join('')}<text x="250" y="298" text-anchor="middle" font-size="13" fill="#47365e">${esc(panel.xLabel)}</text><text x="18" y="26" font-size="13" fill="#47365e">${esc(panel.yLabel)}</text></svg></section>`;
      }).join('');
      return reference.replace('</section>', `<figure class="drawing-reference drawing-compare"><figcaption>对比参考图（题设示例，非原课件截图）</figcaption><div class="drawing-compare-grid">${images}</div><p>${esc(diagram.caption)}</p><p>对照坐标、条件、关键点与三问解析自评；不自动识别手绘。</p></figure></section>`);
    }
    return `<section class="drawing-work"><h3>先自己画，再对照参考</h3><p>鼠标或手指作图；请画坐标轴、关键点和图例。画板自动保存，可撤销。也可纸上作图并在第一问注明“纸上作图”。程序不识别手绘，不自动判分。</p><canvas id="exam-canvas" width="900" height="520" aria-label="画图题草稿画板；也支持纸上作图并填写下方文字说明"></canvas><div class="exam-tools"><button type="button" data-drawing-undo ${record.submitted ? 'disabled' : ''}>撤销最后一笔</button><button type="button" data-drawing-clear ${record.submitted ? 'disabled' : ''}>清空本题画板</button></div><p data-drawing-status role="status">${record.submitted ? '已提交，画板只读；重新练习可修改。' : '画完后，在下方三问填写计算与解释。'}</p>${revealed ? `<figure class="drawing-reference"><figcaption>参考结构示意（不按比例；完整答案以三问解析为准）</figcaption><svg viewBox="0 0 500 290" role="img" aria-label="${esc(diagram.caption)}">${[1,3,4,6,7,9].includes(diagram.module) ? '<path d="M45 35 V260 H460" fill="none" stroke="#b7a9c9" stroke-width="1.5"/>' : ''}<path d="${diagram.path}" fill="none" stroke="#7452a8" stroke-width="${diagram.module === 1 ? 10 : 3}" stroke-linecap="round"/>${diagram.labels.map(([horizontal, vertical, label]) => `<text x="${horizontal}" y="${vertical}" fill="#47365e" font-size="13">${esc(label)}</text>`).join('')}</svg><p>${esc(diagram.caption)}</p></figure>` : ''}</section>`;
  }
  function mount(main, record, save, signal) {
    const canvas = main.querySelector('#exam-canvas');
    if (!canvas) return;
    const context = canvas.getContext('2d');
    let strokes = clean(record.sketch), active = null, pointer = null;
    function paint() {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.strokeStyle = '#ede8f3';
      context.lineWidth = 1;
      for (let grid = 20; grid < 900; grid += 30) { context.beginPath(); context.moveTo(grid, 0); context.lineTo(grid, 520); context.stroke(); }
      for (let grid = 20; grid < 520; grid += 30) { context.beginPath(); context.moveTo(0, grid); context.lineTo(900, grid); context.stroke(); }
      context.strokeStyle = '#473563'; context.lineWidth = 3; context.lineCap = 'round'; context.lineJoin = 'round';
      for (const stroke of [...strokes, ...(active ? [active] : [])]) {
        context.beginPath(); context.moveTo(stroke[0][0] * 900, stroke[0][1] * 520);
        for (const point of stroke) context.lineTo(point[0] * 900, point[1] * 520);
        if (stroke.length === 1) context.lineTo(stroke[0][0] * 900 + 1, stroke[0][1] * 520);
        context.stroke();
      }
    }
    function point(event) { const rect = canvas.getBoundingClientRect(); return [Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))]; }
    canvas.addEventListener('pointerdown', event => {
      if (record.submitted || pointer !== null || event.button !== 0) return;
      if (strokes.length >= 400) { main.querySelector('[data-drawing-status]').textContent = '本题已达400笔上限，请撤销或清空后继续。'; return; }
      pointer = event.pointerId; canvas.setPointerCapture(pointer); active = [point(event)]; paint();
    }, {signal});
    canvas.addEventListener('pointermove', event => { if (active && event.pointerId === pointer && active.length < 800) { active.push(point(event)); paint(); } }, {signal});
    function finish(event) { if (!active || event.pointerId !== pointer) return; strokes.push(active); active = null; pointer = null; save(strokes); paint(); }
    canvas.addEventListener('pointerup', finish, {signal});
    canvas.addEventListener('pointercancel', finish, {signal});
    canvas.addEventListener('lostpointercapture', finish, {signal});
    main.querySelector('[data-drawing-undo]').addEventListener('click', () => { strokes.pop(); save(strokes); paint(); }, {signal});
    main.querySelector('[data-drawing-clear]').addEventListener('click', () => { if (window.confirm('只清空本题画板，保留文字草稿。确定？')) { strokes = []; save(strokes); paint(); } }, {signal});
    paint();
  }
  window.DrawingPractice = {clean, markup, mount};
})();
