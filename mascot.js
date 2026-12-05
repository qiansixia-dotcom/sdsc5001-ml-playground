(() => {
  'use strict';
  const main = document.querySelector('#main');
  function cat(mood = 'welcome') {
    const happy = mood === 'happy';
    const thinking = mood === 'thinking';
    const eyes = happy
      ? '<path d="m77 96 7-5 7 5m28 0 7-5 7 5" fill="none"/>'
      : '<ellipse cx="84" cy="95" rx="3.4" ry="5" fill="#51434b" stroke="none"/><ellipse cx="126" cy="95" rx="3.4" ry="5" fill="#51434b" stroke="none"/>';
    return `<svg class="fitfit-cat" viewBox="0 0 230 230" role="img" aria-label="小拟FitFit，奶油白的小猫，淡紫耳朵，绿色书包，曲线尾巴"><ellipse cx="113" cy="211" rx="76" ry="9" fill="#c8bdd7" opacity=".32"/><g stroke="#665660" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path class="fitfit-tail" d="M160 178c49 22 59-45 35-40s-1 35 16 4" fill="none" stroke="#a694c1" stroke-width="13"/><rect x="137" y="130" width="36" height="59" rx="13" fill="#a2b18b"/><path d="M77 129c-20 18-22 54-10 71 15 13 64 16 81 2 12-17 8-59-9-72" fill="#fff7e7"/><path d="m59 70 1-38c0-10 7-12 14-5l25 24m19 0 28-25c8-6 13-3 13 7l-1 42" fill="#fff7e7"/><path d="m67 58 1-23 19 20m45-1 18-18v25" fill="#c4b0d8" stroke="none"/><path d="M57 67c13-23 85-25 101 2 11 17 13 48-1 63-18 20-78 22-98 1-16-17-13-46-2-66Z" fill="#fff7e7"/>${eyes}<path d="m101 107 4 3 4-3" fill="#c3939c" stroke="#c3939c"/><path d="M105 110v5m-8 0q4 5 8 0 4 5 8 0" fill="none"/><ellipse cx="70" cy="109" rx="9" ry="5" fill="#eecbc3" stroke="none"/><ellipse cx="140" cy="109" rx="9" ry="5" fill="#eecbc3" stroke="none"/><path d="m52 101-15-3m16 12-14 4m122-14 15-4m-15 14 15 3" stroke="#b6a699" stroke-width="1.7"/><path d="m79 145 10 17m44-19-11 20" stroke="#849671" stroke-width="7"/><circle cx="106" cy="172" r="15" fill="#e6dcef" stroke="#b3a1c6"/><text x="99" y="180" font-size="24" font-family="Georgia,serif" font-style="italic" fill="#87739c" stroke="none">ƒ</text><path d="M76 202v-10m53 11v-11" fill="none"/><path d="${happy ? 'M66 159Q35 149 43 128' : 'M66 160Q48 163 51 181'}" fill="none" stroke="#665660" stroke-width="16"/><path d="${happy ? 'M66 159Q35 149 43 128' : 'M66 160Q48 163 51 181'}" fill="none" stroke="#fff7e7" stroke-width="12"/><path d="M140 161q20-9 14 12" fill="none" stroke="#665660" stroke-width="16"/><path d="M140 161q20-9 14 12" fill="none" stroke="#fff7e7" stroke-width="12"/>${thinking ? '<path d="m153 157 12-31" stroke="#bd944d" stroke-width="7"/><path d="m165 126 2-8-6 6" fill="#62544a" stroke="none"/>' : '<path d="m149 156 9-20" stroke="#bd944d" stroke-width="7"/>'}</g>${happy ? '<g fill="#b4c391"><path d="m28 63 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z"/><path d="m188 76 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z"/></g>' : '<text x="176" y="74" fill="#a490bb" font-family="Georgia,serif" font-size="24">?</text>'}</svg>`;
  }
  function companion(mood, message) {
    const box = document.createElement('div');
    box.className = `fitfit-companion ${mood}`;
    box.innerHTML = `${cat(mood)}<div><strong>小拟 <span>FitFit</span></strong><p>${message}</p></div>`;
    return box;
  }
  function decorate() {
    const hero = main.querySelector('.hero-art');
    if (hero && !hero.dataset.fitfit) {
      hero.dataset.fitfit = 'true';
      hero.classList.add('fitfit-hero');
      hero.innerHTML = `${cat()}<span class="fitfit-name">小拟 FitFit · 你的机器学习搭子</span>`;
    }
    const heroGrid = main.querySelector('.hero-grid');
    if (heroGrid && !main.querySelector('.fitfit-greeting')) {
      const greeting = companion('welcome', '今天想探索哪座岛？答错也没关系，我们一起找思路。');
      greeting.classList.add('fitfit-greeting');
      heroGrid.after(greeting);
    }
    const feedback = main.querySelector('#feedback');
    if (feedback && !feedback.querySelector('.fitfit-companion')) {
      const mood = feedback.classList.contains('wrong') || feedback.classList.contains('reveal') ? 'thinking' : 'happy';
      feedback.prepend(companion(mood, mood === 'happy' ? '这一步，拿下！也记住背后的理由哦。' : '先别急，我们从已知条件开始拆开看。'));
    }
    const side = main.querySelector('.quiz-side');
    if (side && !side.querySelector('.fitfit-study-card')) {
      const card = document.createElement('div');
      card.className = 'content-card fitfit-study-card';
      card.append(companion('thinking', '先找已知条件，再确认问题目标。不用靠蒙，也不用着急。'));
      side.prepend(card);
    }
    const hint = main.querySelector('.hint');
    if (hint && !hint.dataset.fitfit) {
      hint.dataset.fitfit = 'true';
      hint.insertAdjacentHTML('afterbegin', '<b class="fitfit-hint-label">✎ 小拟从书包里找到了一个线索</b>');
    }
    const results = main.querySelector('.results-hero');
    if (results && !results.querySelector('.fitfit-result')) {
      const picture = document.createElement('div');
      picture.className = 'fitfit-result';
      picture.innerHTML = cat('happy');
      results.prepend(picture);
    }
  }
  const observer = new MutationObserver(decorate);
  observer.observe(main, {childList: true, subtree: true});
  decorate();
})();
