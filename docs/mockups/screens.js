// Screen templates (docs/analysis/B-design.md ch. 12.4 and 12.6). Each screen
// is a function of the direction id ('a' | 'b' | 'c') that returns the inner
// HTML of one .mk frame. Structure is shared; a direction only changes the
// list header, the default vinyl view and what the tokens say.
(function (M) {
  const D = M.data;
  const icon = M.icon;

  const WORDS = {
    wine: { title: 'Vin', search: 'Søk i vin', summary: D.totals.wines + ' viner · ' + D.totals.bottles + ' flasker' },
    vinyl: { title: 'Vinyl', search: 'Søk i vinyl', summary: D.totals.records + ' plater · ' + D.totals.recordWish + ' på ønskelisten' },
  };

  // ---------- Small parts ----------

  function iconBtn(name, label, extra) {
    return '<button type="button" class="iconbtn' + (extra ? ' ' + extra : '') + '" aria-label="' + label + '">' + icon(name) + '</button>';
  }
  function rating(n) {
    return n == null ? '' : '<span class="rating" aria-label="Vurdering ' + n + ' av 10">' + n + '</span>';
  }
  function badge(status) {
    return status ? '<span class="badge">' + D.statusLabel[status] + '</span>' : '';
  }
  function chip(label, o) {
    const opts = o || {};
    const lead = opts.pressed && !opts.icon ? icon('check', 'ic-sm') : opts.icon ? icon(opts.icon, 'ic-sm') : '';
    const trail = opts.remove ? icon('close', 'ic-sm') : '';
    return '<button type="button" class="chip' + (opts.cls ? ' ' + opts.cls : '') + '"' +
      (opts.pressed != null ? ' aria-pressed="' + opts.pressed + '"' : '') +
      (opts.aria ? ' aria-label="' + opts.aria + '"' : '') + '>' + lead + label + trail + '</button>';
  }

  function nav(active) {
    function item(id, label, ic) {
      return '<button type="button" class="nav-item"' + (active === id ? ' aria-current="page"' : '') + '>' +
        '<span class="nav-ind">' + icon(ic) + '</span>' + label + '</button>';
    }
    return '<nav class="nav" aria-label="Hovedmeny">' +
      item('wine', 'Vin', 'wine') + item('vinyl', 'Vinyl', 'vinyl') +
      '<button type="button" class="nav-add" aria-label="Legg til">' + icon('plus') + '</button>' +
      item('search', 'Søk', 'search') + item('more', 'Mer', 'more') + '</nav>';
  }

  function searchField(placeholder, value) {
    if (value) {
      return '<div class="searchfield is-focus">' + icon('search') + '<span class="value t-body">' + value + '<i class="caret"></i></span>' + icon('close') + '</div>';
    }
    return '<div class="searchfield">' + icon('search') + '<span class="t-body">' + placeholder + '</span></div>';
  }

  // ---------- List header: B compact, A search field, C colour block ----------

  function listHead(dir, col, o) {
    const opts = o || {};
    const w = WORDS[col];
    if (dir === 'c') {
      const count = col === 'wine' ? [D.totals.wines, 'viner'] : [D.totals.records, 'plater'];
      const sub = col === 'wine'
        ? D.totals.bottles + ' flasker · ' + D.totals.wineWish + ' på ønskelisten'
        : D.totals.recordWish + ' på ønskelisten';
      if (opts.empty) {
        return '<header class="head head-block"><h1 class="count"><span class="t-screen">' + w.title + '</span></h1>' +
          '<p class="t-meta count-sub">0 plater</p></header>';
      }
      return '<header class="head head-block">' +
        '<h1 class="count"><span class="t-num">' + count[0] + '</span><span class="t-screen">' + count[1] + '</span></h1>' +
        '<p class="t-meta count-sub">' + (opts.filtered ? 'Viser 18 med filteret Rødvin' : sub) + '</p>' +
        '<div class="searchrow">' + searchField(w.search) + iconBtn('barcode', 'Skann strekkode') + '</div></header>';
    }
    if (dir === 'a') {
      return '<header class="head"><div class="head-row"><h1 class="t-screen">' + w.title + '</h1></div>' +
        (opts.empty ? '' : '<div class="searchrow">' + searchField(w.search) + iconBtn('barcode', 'Skann strekkode', 'iconbtn-outlined') + '</div>') +
        '</header>';
    }
    return '<header class="head"><div class="head-row"><h1 class="t-screen">' + w.title + '</h1>' +
      '<div class="head-actions">' + iconBtn('search', w.search) + iconBtn('barcode', 'Skann strekkode') + '</div></div></header>';
  }

  function chipsRow(dir, col, o) {
    const opts = o || {};
    const sort = col === 'vinyl' && dir === 'a' ? 'Artist' : 'Nyeste';
    const view = col === 'vinyl'
      ? chip('', { icon: dir === 'c' ? 'list' : 'grid', cls: 'chip-view', aria: dir === 'c' ? 'Vis som liste' : 'Vis som rutenett' })
      : '';
    if (opts.filtered) {
      return '<div class="chips">' + chip('Filter · 1', { icon: 'filter', pressed: true }) +
        chip('Rødvin', { pressed: true, remove: true }) + chip(sort, { icon: 'sort' }) + '</div>';
    }
    return '<div class="chips">' + chip('Filter', { icon: 'filter' }) + chip(sort, { icon: 'sort' }) +
      chip('Ønskeliste', { pressed: false }) + view + '</div>';
  }

  function summary(dir, col, o) {
    if (dir === 'c') return '';
    return '<p class="summary t-meta">' + (o && o.filtered ? '18 av 42 viner' : WORDS[col].summary) + '</p>';
  }

  // ---------- Rows and cells ----------

  function wineName(w) { return (w.vintage ? w.vintage + ' ' : '') + w.name; }

  function wineThumb(w) {
    return w.art
      ? '<span class="thumb thumb-wine">' + M.art.label(w.art) + '</span>'
      : '<span class="thumb thumb-wine thumb-empty">' + icon('bottle') + '</span>';
  }
  function recThumb(r) {
    return r.art
      ? '<span class="thumb thumb-rec">' + M.art.cover(r.art) + '</span>'
      : '<span class="thumb thumb-rec thumb-empty">' + icon('vinyl') + '</span>';
  }

  function wineRow(w, footOverride) {
    return '<li class="row row-wine">' + wineThumb(w) +
      '<span class="row-name t-name">' + wineName(w) + '</span>' +
      '<span class="row-meta t-meta"><i class="dot dot-' + w.type + '"></i><span>' + w.typeLabel + (w.producer ? ' · ' + w.producer : '') + '</span></span>' +
      '<span class="row-side">' + rating(w.rating) + '</span>' +
      '<span class="row-foot t-small"><span>' + (footOverride || w.foot) + '</span>' + badge(w.status) + '</span></li>';
  }

  function recFoot(r) {
    return [r.year, r.label, r.format, r.condition].filter(Boolean).join(' · ');
  }
  function recRow(r, footOverride) {
    return '<li class="row row-rec">' + recThumb(r) +
      '<span class="row-name t-name">' + r.title + '</span>' +
      '<span class="row-meta t-meta"><span>' + r.artist + '</span></span>' +
      '<span class="row-side">' + rating(r.rating) + '</span>' +
      '<span class="row-foot t-small"><span>' + (footOverride || recFoot(r)) + '</span>' + badge(r.status) + '</span></li>';
  }
  function recCell(r) {
    const cover = r.art
      ? '<div class="cell-cover">' + M.art.cover(r.art) + rating(r.rating) + badge(r.status) + '</div>'
      : '<div class="cell-cover thumb-empty">' + icon('vinyl') + rating(r.rating) + '</div>';
    return '<li class="cell">' + cover + '<span class="cell-title t-label">' + r.title + '</span>' +
      '<span class="cell-artist t-small soft">' + r.artist + '</span></li>';
  }

  function backupNotice() {
    return '<section class="notice" aria-label="Sikkerhetskopi">' + icon('phone') +
      '<p class="t-meta">Samlingen finnes bare på denne telefonen.</p>' +
      '<div class="notice-actions"><button type="button" class="btn-text">Last ned sikkerhetskopi</button>' +
      '<button type="button" class="btn-text soft">Senere</button></div></section>';
  }

  // ---------- Lists ----------

  function wineList(dir, o) {
    const opts = o || {};
    const wines = opts.filtered ? D.wines.filter(function (w) { return w.type === 'red'; }) : D.wines;
    return '<div class="mk-body">' + listHead(dir, 'wine', opts) + chipsRow(dir, 'wine', opts) + summary(dir, 'wine', opts) +
      (opts.reminder ? backupNotice() : '') +
      '<ul class="list">' + wines.map(function (w) { return wineRow(w); }).join('') + '</ul></div>' + nav('wine');
  }

  function vinylList(dir) {
    let body;
    if (dir === 'c') {
      body = '<ul class="grid">' + D.records.map(recCell).join('') + '</ul>';
    } else if (dir === 'a') {
      // Sorted by artist with letter dividers.
      const sorted = D.records.slice().sort(function (x, y) { return x.artist.localeCompare(y.artist, 'nb'); });
      let last = '';
      body = '<ul class="list">' + sorted.map(function (r) {
        const letter = r.artist.charAt(0);
        const head = letter !== last ? '<li class="letter t-small">' + letter + '</li>' : '';
        last = letter;
        return head + recRow(r);
      }).join('') + '</ul>';
    } else {
      body = '<ul class="list">' + D.records.map(function (r) { return recRow(r); }).join('') + '</ul>';
    }
    return '<div class="mk-body">' + listHead(dir, 'vinyl') + chipsRow(dir, 'vinyl') + summary(dir, 'vinyl') + body + '</div>' + nav('vinyl');
  }

  // ---------- Filter sheet ----------

  function filterGroup(title, chips) {
    return '<div class="group"><h3 class="t-small soft">' + title + '</h3><div class="chip-wrap">' + chips.join('') + '</div></div>';
  }
  function filterSheet(dir) {
    const off = { pressed: false };
    return wineList(dir, { filtered: true }) + '<div class="scrim"></div>' +
      '<div class="sheet" role="dialog" aria-label="Filter"><div class="sheet-handle"></div>' +
      '<div class="sheet-head"><h2 class="t-title">Filter</h2><button type="button" class="btn-text">Nullstill</button></div>' +
      '<div class="sheet-body">' +
      filterGroup('Type', [chip('Rødvin', { pressed: true }), chip('Hvitvin', off), chip('Musserende', off), chip('Rosévin', off)]) +
      filterGroup('Status', [chip('I samlingen', off), chip('Ønskeliste', off), chip('Vil ha igjen', off)]) +
      filterGroup('Land', [chip('Italia', off), chip('Frankrike', off), chip('Tyskland', off), chip('Spania', off)]) +
      filterGroup('Vurdering', [chip('Minst 6', off), chip('Minst 8', off), chip('Uten vurdering', off)]) +
      '</div><div class="sheet-foot"><button type="button" class="btn btn-primary btn-block">Vis 18 viner</button></div></div>';
  }

  // ---------- Detail ----------

  function stat(label, value, sub, cls) {
    return '<div class="stat' + (cls ? ' ' + cls : '') + '"><span class="t-small soft">' + label + '</span>' +
      '<span class="stat-value">' + value + '</span><span class="t-small soft">' + sub + '</span></div>';
  }
  function fact(label, value) {
    return '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>';
  }

  function wineDetail() {
    const w = D.wine('barolo');
    return '<div class="topbar">' + iconBtn('back', 'Tilbake') + '</div>' +
      '<div class="mk-body">' +
      '<div class="hero hero-wine">' + M.art.label(w.art) + '</div>' +
      '<div class="ident"><h1 class="t-title">' + wineName(w) + '</h1><p class="t-body">' + w.producer + '</p>' +
      '<p class="row-meta t-meta"><i class="dot dot-red"></i><span>Rødvin · ' + w.country + ' › ' + w.region + '</span></p></div>' +
      '<div class="stats">' +
      stat('Vurdering', '<span class="t-num">8</span>', 'av 10 · <span class="link">Endre</span>', 'stat-rating') +
      stat('Antall', '<span class="t-num">2</span>', 'flasker') +
      stat('Status', '<span class="stat-text">Vil ha igjen</span>', 'Hylle 3') +
      '</div>' +
      '<section class="sec"><div class="sec-head"><h2 class="t-name">Notat</h2><button type="button" class="btn-text">Rediger</button></div>' +
      '<p class="t-body">Kirsebær, tjære og roser. Faste tanniner som trenger mat. Passet godt til elggryta i påsken.</p></section>' +
      '<dl class="facts">' + fact('Drue', 'Nebbiolo') + fact('Pris', '549 kr') + fact('Kjøpt', '14. mars 2026') +
      fact('Alkohol', '14 %') + fact('Volum', '0,75 l') + '</dl>' +
      '</div>' +
      '<div class="actionbar"><button type="button" class="btn btn-primary">Rediger</button>' + iconBtn('kebab', 'Flere valg', 'iconbtn-outlined') + '</div>';
  }

  function recordDetail() {
    const r = D.record('fairytales');
    return '<div class="topbar">' + iconBtn('back', 'Tilbake') + '</div>' +
      '<div class="mk-body"><div class="hero hero-rec">' + M.art.cover(r.art) + '</div>' +
      '<div class="ident"><h1 class="t-title">' + r.title + '</h1><p class="t-body">' + r.artist + '</p></div></div>';
  }

  // ---------- Rating control and sheet ----------

  function rateControl(value, onBg) {
    const pct = ((value - 1) / 9) * 100;
    return '<div class="stack gap-4"><div class="rate"><div class="rate-value"><span class="t-num">' + value + '</span><span class="t-meta soft">av 10</span></div>' +
      '<span class="rate-space"></span>' + iconBtn('minus', 'Ett poeng ned', 'iconbtn-outlined') + iconBtn('plus', 'Ett poeng opp', 'iconbtn-outlined') + '</div>' +
      '<div class="slider' + (onBg ? ' on-bg' : '') + '" role="slider" aria-label="Vurdering" aria-valuemin="1" aria-valuemax="10" aria-valuenow="' + value + '">' +
      '<span class="slider-track"></span><span class="slider-fill" data-pct="' + Math.round(pct) + '"></span><span class="slider-thumb" data-pct="' + Math.round(pct) + '"></span></div>' +
      '<div class="slider-scale t-small soft"><span>1</span><span>10</span></div></div>';
  }

  function ratingSheet() {
    return recordDetail() + '<div class="scrim"></div>' +
      '<div class="sheet" role="dialog" aria-label="Din vurdering"><div class="sheet-handle"></div>' +
      '<div class="sheet-head"><h2 class="t-title">Din vurdering</h2>' + iconBtn('close', 'Lukk') + '</div>' +
      '<div class="sheet-body">' + rateControl(8) +
      '<div class="field"><span class="field-label">Notat</span><div class="input area is-focus t-body"><span>Stille og nær. Best sent på kvelden. Litt knitring på side B.<i class="caret"></i></span></div></div>' +
      '</div><div class="sheet-foot"><button type="button" class="btn btn-primary btn-block">Lagre</button></div></div>';
  }

  // ---------- Add: camera with hits ----------

  function modes(active, onTheme) {
    function b(id, label) {
      return '<button type="button" aria-pressed="' + (active === id) + '">' + (active === id ? icon('check', 'ic-sm') : '') + label + '</button>';
    }
    return '<div class="modes' + (onTheme ? ' on-theme' : '') + '" role="group" aria-label="Legg til med">' +
      b('barcode', 'Strekkode') + b('search', 'Søk') + b('manual', 'Manuelt') + '</div>';
  }

  function addCamera() {
    const fresh = D.wine('barolo');
    const added = D.wine('morgon');
    function hit(w, action) {
      return '<li class="hit">' + wineThumb(w) + '<span class="stack"><span class="t-name">' + wineName(w) + '</span>' +
        '<span class="t-meta soft">' + w.producer + '</span></span>' + action + '</li>';
    }
    return '<div class="cam"><div class="cam-top">' + iconBtn('close', 'Lukk') + '<span class="t-label">Legg til vin</span>' + iconBtn('flash', 'Lys') + '</div>' +
      '<div class="cam-view"><div class="cam-frame"><i></i><i></i><i></i><i></i>' + M.art.barcode() + '</div></div>' +
      '<p class="cam-hint t-meta">Hold strekkoden innenfor rammen</p>' + modes('barcode') + '</div>' +
      '<div class="sheet is-static"><div class="sheet-handle"></div>' +
      '<div class="sheet-head"><h2 class="t-name">2 skannet</h2><button type="button" class="btn-text">Ferdig</button></div>' +
      '<ul>' + hit(fresh, '<button type="button" class="btn btn-primary">Legg til</button>') +
      hit(added, '<span class="hit-done">' + icon('check', 'ic-sm') + 'Lagt til</span>') + '</ul></div>';
  }

  // ---------- Quick form ----------

  function quickForm() {
    const w = D.wine('barolo');
    return '<div class="topbar">' + iconBtn('close', 'Avbryt') + '<span class="topbar-title t-body">Ny vin</span></div>' +
      '<div class="mk-body form">' +
      '<div class="hit hit-plain">' + wineThumb(w) + '<span class="stack"><span class="t-name">' + wineName(w) + '</span>' +
      '<span class="t-meta soft">' + w.producer + ' · ' + w.country + ' › ' + w.region + '</span>' +
      '<span class="t-small soft">Hentet fra Vinmonopolet</span></span></div>' +
      '<section class="stack gap-8"><h2 class="t-name">Min vurdering</h2>' + rateControl(8, true) + '</section>' +
      '<div class="field"><span class="field-label">Notat</span><div class="input area t-body soft">Hva smakte den? Hva passet den til?</div></div>' +
      '<section class="stack gap-12"><h2 class="t-name">Kjøp og lagring</h2>' +
      '<div class="seg" role="group" aria-label="Status"><button type="button" aria-pressed="true">' + icon('check', 'ic-sm') + 'I samlingen</button><button type="button" aria-pressed="false">Ønskeliste</button></div>' +
      '<div class="cols-2"><div class="field"><span class="field-label">Antall flasker</span><div class="stepper">' + iconBtn('minus', 'Én færre') + '<span class="stepper-value t-body">2</span>' + iconBtn('plus', 'Én til') + '</div></div>' +
      '<div class="field"><span class="field-label">Pris per flaske</span><div class="input t-body">549 kr</div></div></div>' +
      '<div class="field"><span class="field-label">Plassering</span><div class="input t-body">Hylle 3</div></div></section>' +
      '<button type="button" class="disclosure"><span class="t-label">Flere detaljer</span>' + icon('chevronDown') + '</button>' +
      '</div>' +
      '<div class="actionbar"><button type="button" class="btn btn-primary">Lagre</button></div>';
  }

  // ---------- Search across both collections ----------

  function searchScreen() {
    const chablis = D.wine('chablis');
    return '<div class="mk-body"><header class="head"><div class="head-row"><h1 class="t-screen">Søk</h1></div>' +
      '<div class="searchrow">' + searchField('', 'bl') + iconBtn('barcode', 'Skann strekkode', 'iconbtn-outlined') + '</div></header>' +
      '<h2 class="group-head t-small soft">Vin · 1 treff</h2>' +
      '<ul class="list">' + wineRow(chablis, 'Ikke i samlingen · 459 kr') + '</ul>' +
      '<h2 class="group-head t-small soft">Vinyl · 3 treff</h2>' +
      '<ul class="list">' + recRow(D.record('kob'), 'I samlingen · LP · NM') + recRow(D.record('blue'), 'I samlingen · LP · VG') +
      recRow(D.record('mingus'), 'I samlingen · LP · VG+') + '</ul></div>' + nav('search');
  }

  // ---------- More ----------

  function moreScreen() {
    function row(ic, label, value) {
      return '<li><button type="button" class="menu-row">' + icon(ic) + '<span class="menu-text t-body">' + label + '</span>' +
        (value ? '<span class="menu-value">' + value + '</span>' : '') + icon('chevronRight') + '</button></li>';
    }
    return '<div class="mk-body"><header class="head"><div class="head-row"><h1 class="t-screen">Mer</h1></div></header>' +
      '<section class="sec sec-first stack gap-12"><h2 class="t-name">Lagring på denne telefonen</h2>' +
      '<div class="status-line"><span class="is-success">' + icon('checkCircle') + '</span><p class="t-meta"><strong>Varig lagring er på.</strong> Nettleseren sletter ikke samlingen selv om telefonen får lite plass.</p></div>' +
      '<div class="status-line">' + icon('alert') + '<p class="t-meta"><strong>Sist sikkerhetskopiert 12. november 2026.</strong> Du har gjort endringer siden.</p></div>' +
      '<button type="button" class="btn btn-primary btn-block">' + icon('download', 'ic-sm') + 'Last ned sikkerhetskopi</button></section>' +
      '<ul class="menu menu-gap">' + row('upload', 'Gjenopprett fra fil') + row('contrast', 'Utseende', 'Følger telefonen') + row('info', 'Om Vin og vinyl', 'Versjon 2.0') + '</ul>' +
      '</div>' + nav('more');
  }

  // ---------- Empty state ----------

  function emptyState(dir) {
    return '<div class="mk-body">' + listHead(dir, 'vinyl', { empty: true }) +
      '<div class="empty stack gap-8"><h2 class="t-title">Ingen plater ennå</h2>' +
      '<p class="t-body soft">Skann strekkoden på omslaget, eller søk etter artist og tittel.</p>' +
      '<div class="stack gap-8 empty-actions"><button type="button" class="btn btn-primary btn-block">' + icon('barcode', 'ic-sm') + 'Skann strekkode</button>' +
      '<button type="button" class="btn btn-secondary btn-block">Søk eller legg til manuelt</button></div></div></div>' + nav('vinyl');
  }

  // ---------- Errors: search failed, and offline ----------

  function errorScreen() {
    return '<div class="topbar">' + iconBtn('close', 'Lukk') + '<span class="topbar-title t-body">Legg til vin</span></div>' +
      '<div class="banner" role="status">' + icon('offline') + '<p class="t-meta">Du er uten nett. Samlingen din virker som vanlig.</p></div>' +
      '<div class="mk-body form">' +
      '<div class="searchrow searchrow-flush">' + searchField('', 'barolo bussia') + '</div>' +
      '<div class="status-line" role="alert"><span class="is-danger">' + icon('alert') + '</span><div class="stack gap-4"><h2 class="t-name">Fikk ikke kontakt med Vinmonopolet</h2>' +
      '<p class="t-meta soft">Prøv igjen når du har nett, eller legg inn vinen selv. Søketeksten blir med som navn.</p></div></div>' +
      '<div class="stack gap-8"><button type="button" class="btn btn-primary btn-block">Prøv igjen</button>' +
      '<button type="button" class="btn btn-secondary btn-block">Legg til manuelt</button></div>' +
      '<span class="spacer"></span>' + modes('search', true) + '</div>';
  }

  // ---------- Delete confirmation ----------

  function deleteConfirm() {
    return wineDetail() + '<div class="scrim"></div>' +
      '<div class="sheet" role="alertdialog" aria-label="Slette vin"><div class="sheet-handle"></div>' +
      '<div class="sheet-body sheet-body-top"><h2 class="t-title">Slette 2018 Barolo Bussia?</h2>' +
      '<p class="t-body">Vinen, vurderingen og notatet fjernes fra samlingen. Du kan ikke angre.</p></div>' +
      '<div class="sheet-foot sheet-foot-plain"><button type="button" class="btn btn-danger btn-block">Slett vin</button>' +
      '<button type="button" class="btn btn-secondary btn-block">Behold</button></div></div>';
  }

  // ---------- Registry, in the order the brief asks to compare (ch. 12.8) ----------

  M.screens = [
    { id: 'liste-vin', title: 'Liste, vin', col: 'wine', render: function (d) { return wineList(d); },
      note: 'Første rad starter 135–200 px ned, mot 350 px i dag. Årgang står først i navnet, vurdering er et tall.' },
    { id: 'liste-vinyl', title: 'Liste, vinyl', col: 'vinyl', render: vinylList,
      note: 'Samme oppbygging som vin. Kvadratisk omslag og egen farge skiller samlingene. Seks rader får plass, eller ni omslag i rutenett.' },
    { id: 'detalj', title: 'Detalj', col: 'wine', render: wineDetail,
      note: 'Vurdering, antall og status i én stripe. Notatet redigeres her, uten å åpne hele skjemaet.' },
    { id: 'vurdering', title: 'Vurdering og notat', col: 'vinyl', render: ratingSheet,
      note: 'Ett trykk på vurderingen åpner dette arket. Tall, skyveknapp og notat på samme sted.' },
    { id: 'legg-til', title: 'Legg til', col: 'wine', render: addCamera,
      note: 'Pluss-knappen åpner kameraet direkte. Treffene samler seg under mens du skanner.' },
    { id: 'skjema', title: 'Hurtigskjema', col: 'wine', render: quickForm,
      note: 'Det viktigste først. Lagre er alltid synlig, resten ligger under Flere detaljer.' },
    { id: 'filter', title: 'Filter', col: 'wine', render: filterSheet,
      note: 'Filtrene ligger i et ark. Aktivt filter vises som eget merke i listen.' },
    { id: 'sok', title: 'Søk i begge samlinger', col: 'none', render: searchScreen,
      note: 'Butikkoppslaget: ett trykk i bunnlinjen, treff fra vin og vinyl, med status og vurdering.' },
    { id: 'mer', title: 'Mer', col: 'none', render: moreScreen,
      note: 'Lagring på denne telefonen, sikkerhetskopi og gjenoppretting.' },
    { id: 'paminnelse', title: 'Påminnelse om sikkerhetskopi', col: 'wine', render: function (d) { return wineList(d, { reminder: true }); },
      note: 'Vises i listen når samlingen ikke er kopiert på en stund.' },
    { id: 'tom', title: 'Tom samling', col: 'vinyl', render: emptyState,
      note: 'Sier hva som mangler og gir to veier inn.' },
    { id: 'feil', title: 'Feil og uten nett', col: 'wine', render: errorScreen,
      note: 'Søket feilet. Søketeksten følger med til manuell registrering.' },
    { id: 'slett', title: 'Slettebekreftelse', col: 'wine', render: deleteConfirm,
      note: 'Slett ligger i menyen, og bekreftes i eget ark med tydelige knapper.' },
  ];
})((window.Mockup = window.Mockup || {}));
