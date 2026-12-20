// Builds the comparison page: one section per screen, each with the three
// directions in a sideways scroller. Picking a direction in the bar, or
// swiping one scroller, moves every scroller to that direction.
(function (M) {
  // Light first: it is the best-grounded direction (B-design.md ch. 12.8).
  const DIRS = [
    { id: 'b', name: 'Lys', sub: 'Etikett' },
    { id: 'a', name: 'Mørk', sub: 'Hi-fi' },
    { id: 'c', name: 'Fargerik', sub: 'Platebar' },
  ];

  const main = document.getElementById('screens');
  const tabs = document.getElementById('dir-tabs');
  const jump = document.getElementById('jump');
  let current = 0;

  main.innerHTML = M.screens.map(function (s) {
    const slides = DIRS.map(function (d) {
      return '<figure class="slide"><figcaption><strong>' + d.name + '</strong> <span>· ' + d.sub + '</span></figcaption>' +
        '<div class="mk" data-dir="' + d.id + '" data-collection="' + s.col + '" role="img" aria-label="' + s.title + ', ' + d.name + '" inert>' +
        s.render(d.id) + '</div></figure>';
    }).join('');
    return '<section class="scr" id="s-' + s.id + '"><div class="pg-wrap scr-head"><h2>' + s.title + '</h2><p>' + s.note + '</p></div>' +
      '<div class="rail" tabindex="0" aria-label="' + s.title + ': tre retninger">' + slides + '</div></section>';
  }).join('');

  // Slider positions come from data, so they are set here and not in markup.
  main.querySelectorAll('.slider-fill').forEach(function (el) { el.style.width = el.dataset.pct + '%'; });
  main.querySelectorAll('.slider-thumb').forEach(function (el) { el.style.left = el.dataset.pct + '%'; });

  tabs.innerHTML = DIRS.map(function (d, i) {
    return '<button type="button" aria-pressed="' + (i === 0) + '" data-i="' + i + '">' + d.name + '</button>';
  }).join('');
  jump.innerHTML = M.screens.map(function (s) {
    return '<button type="button" data-target="s-' + s.id + '">' + s.title + '</button>';
  }).join('');

  const rails = Array.prototype.slice.call(main.querySelectorAll('.rail'));

  function slideLeft(rail, i) {
    const slide = rail.children[i];
    return slide.offsetLeft - rail.offsetLeft - (rail.clientWidth - slide.offsetWidth) / 2;
  }
  function nearest(rail) {
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < rail.children.length; i++) {
      const dist = Math.abs(slideLeft(rail, i) - rail.scrollLeft);
      if (dist < bestDist) { bestDist = dist; best = i; }
    }
    return best;
  }
  function setDirection(i, source) {
    current = i;
    Array.prototype.forEach.call(tabs.children, function (b, n) { b.setAttribute('aria-pressed', String(n === i)); });
    rails.forEach(function (rail) {
      if (rail === source || rail.scrollWidth <= rail.clientWidth) return;
      rail.scrollTo({ left: slideLeft(rail, i), behavior: 'auto' });
    });
  }

  tabs.addEventListener('click', function (e) {
    const b = e.target.closest('button');
    if (b) setDirection(Number(b.dataset.i), null);
  });
  jump.addEventListener('click', function (e) {
    const b = e.target.closest('button');
    if (b) document.getElementById(b.dataset.target).scrollIntoView();
  });

  rails.forEach(function (rail) {
    let timer = null;
    rail.addEventListener('scroll', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        const i = nearest(rail);
        if (i !== current) setDirection(i, rail);
      }, 140);
    }, { passive: true });
    rail.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const next = Math.max(0, Math.min(DIRS.length - 1, current + (e.key === 'ArrowRight' ? 1 : -1)));
      e.preventDefault();
      setDirection(next, null);
    });
  });
})(window.Mockup);
