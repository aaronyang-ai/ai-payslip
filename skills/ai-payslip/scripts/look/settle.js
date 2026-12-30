// 在浏览器里跑：等字体到齐，把放不下的字缩到放得下。全排好了才插定位线，所以没排完就截下来的图过不了验收，会重拍
(async () => {
  const root = document.documentElement;
  try {
    const cards = [...document.querySelectorAll('.card')]; const only = Number(location.hash.slice(1));
    cards.forEach((card, i) => { if (only && only !== i + 1) card.remove(); });
    await Promise.all(['900 20px "Payslip Song"', '400 20px "Payslip Song Text"', '700 20px "Payslip Num"'].map((f) => document.fonts.load(f, '工资 12')));
    const spills = (el) => el.scrollWidth > el.clientWidth + 1 || (el.style.height && el.scrollHeight > el.clientHeight + 1);
    const tight = [];
    for (const el of document.querySelectorAll('.fit')) {
      const min = Number(el.dataset.min); let size = parseFloat(getComputedStyle(el).fontSize);
      while (size > min && spills(el)) { size = Math.max(min, size - Math.max(0.5, size * 0.02)); el.style.fontSize = `${size}px`; }
      if (spills(el)) tight.push(el.textContent.slice(0, 16));
    }
    if (tight.length) root.dataset.tight = tight.join('｜');
    document.querySelectorAll('.card').forEach((card) => card.insertAdjacentHTML('afterend', '<div class="mark"></div>'));
    root.dataset.ready = 'yes';
  } catch (e) { root.dataset.error = e.message || '画面没排好'; }
})();
