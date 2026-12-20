// Drawn placeholders for wine labels and record covers. Flat shapes and plain
// type only. They stand in for the user's own photos and are not copies of
// any real label or sleeve.
(function (M) {
  const SERIF = "Georgia, 'Times New Roman', serif";
  const SANS = "Arial, Helvetica, sans-serif";

  function label(art) {
    const l = art.lines;
    const band = art.band ? '<rect x="7" y="16" width="42" height="5" fill="' + art.band + '"/>' : '';
    return (
      '<svg viewBox="0 0 56 72" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="56" height="72" fill="' + art.glass + '"/>' +
      '<rect x="7" y="16" width="42" height="42" fill="' + art.paper + '"/>' + band +
      '<text x="28" y="34" text-anchor="middle" font-family="' + SERIF + '" font-size="7.5" font-weight="700" fill="' + art.ink + '">' + l[0] + '</text>' +
      '<rect x="19" y="38" width="18" height=".6" fill="' + art.ink + '"/>' +
      '<text x="28" y="46" text-anchor="middle" font-family="' + SERIF + '" font-size="5" fill="' + art.ink + '">' + l[1] + '</text>' +
      '<text x="28" y="54" text-anchor="middle" font-family="' + SERIF + '" font-size="5" fill="' + art.ink + '">' + l[2] + '</text>' +
      '</svg>'
    );
  }

  function text(x, y, size, fill, str, opts) {
    const o = opts || {};
    return '<text x="' + x + '" y="' + y + '" font-family="' + (o.serif ? SERIF : SANS) + '" font-size="' + size +
      '" font-weight="' + (o.bold ? 700 : 400) + '" fill="' + fill + '">' + str + '</text>';
  }

  const COVERS = {
    kob: '<rect width="100" height="100" fill="#1d3557"/><circle cx="66" cy="46" r="24" fill="#5b8fc2"/>' +
      text(8, 15, 5.5, '#ffffff', 'MILES DAVIS', { bold: true }) + text(8, 92, 8.5, '#ffffff', 'Kind of Blue'),
    fairytales: '<rect width="100" height="100" fill="#e6ded0"/><rect x="8" y="50" width="84" height="1" fill="#2b2b2b"/><rect x="8" y="56" width="52" height="1" fill="#2b2b2b"/>' +
      text(8, 42, 11, '#2b2b2b', 'Fairytales', { serif: true }) + text(8, 92, 4.5, '#2b2b2b', 'Radka Toneff · Steve Dobrogosz'),
    eden: '<rect width="100" height="100" fill="#2e4b3c"/><g fill="none" stroke="#d4c48f" stroke-width="3"><circle cx="100" cy="100" r="30"/><circle cx="100" cy="100" r="48"/><circle cx="100" cy="100" r="66"/></g>' +
      text(8, 16, 6, '#f1ead2', 'Talk Talk', { bold: true }) + text(8, 25, 5.5, '#f1ead2', 'Spirit of Eden'),
    timothy: '<rect width="100" height="100" fill="#d8622a"/><rect x="8" y="10" width="84" height="10" fill="#141414"/><rect x="8" y="26" width="56" height="10" fill="#141414"/><rect x="8" y="42" width="70" height="10" fill="#141414"/>' +
      text(8, 92, 6.5, '#141414', "Timothy's Monster", { bold: true }),
    mingus: '<rect width="100" height="100" fill="#141414"/><rect x="56" y="12" width="32" height="32" fill="#c13a22"/>' +
      text(8, 82, 5.5, '#f2f2f2', 'Charles Mingus', { bold: true }) + text(8, 91, 4.6, '#f2f2f2', 'The Black Saint and the Sinner Lady'),
    dis: '<rect width="100" height="100" fill="#c7d2d6"/><rect y="64" width="100" height="36" fill="#8fa3ab"/>' +
      text(8, 18, 12, '#1f2a2e', 'Dis') + text(8, 92, 5, '#1f2a2e', 'Jan Garbarek'),
    tenlove: '<rect width="100" height="100" fill="#eac9c1"/><polygon points="0,70 100,32 100,50 0,88" fill="#141414"/>' +
      text(8, 16, 6, '#141414', 'Susanne Sundfør', { bold: true }) + text(8, 25, 5.5, '#141414', 'Ten Love Songs'),
    silent: '<rect width="100" height="100" fill="#3c3a52"/><rect x="8" y="8" width="38" height="84" fill="#e3b04b"/>' +
      text(52, 16, 5.5, '#ffffff', 'MILES DAVIS', { bold: true }) + text(52, 92, 5.5, '#ffffff', 'In a Silent Way'),
    koln: '<rect width="100" height="100" fill="#f4f1ea"/><rect x="8" y="8" width="84" height="84" fill="none" stroke="#1a1a1a" stroke-width="1"/>' +
      text(15, 50, 7.5, '#1a1a1a', 'The Köln Concert', { serif: true }) + text(15, 60, 5, '#1a1a1a', 'Keith Jarrett'),
    pinkmoon: '<rect width="100" height="100" fill="#2b2838"/><circle cx="50" cy="44" r="22" fill="#e8a6b8"/>' +
      text(8, 92, 7, '#ffffff', 'Pink Moon') + text(8, 15, 5, '#ffffff', 'Nick Drake', { bold: true }),
    getz: '<rect width="100" height="100" fill="#1f5a46"/><rect x="18" y="14" width="12" height="58" fill="#f1ead2"/><rect x="38" y="28" width="12" height="58" fill="#f1ead2"/>' +
      text(58, 90, 5, '#f1ead2', 'Getz/Gilberto', { bold: true }),
    jaga: '<rect width="100" height="100" fill="#e3b23c"/><polygon points="50,14 88,78 12,78" fill="#1a1a1a"/>' +
      text(8, 93, 5.5, '#1a1a1a', 'What We Must', { bold: true }),
  };

  function cover(key) {
    return '<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + COVERS[key] + '</svg>';
  }

  // A barcode on a plain label, used as the subject in the camera view.
  function barcode() {
    const widths = [2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1];
    let x = 68; // bars and gaps alternate; total width 72, centred in 208
    let bars = '';
    widths.forEach(function (w, i) {
      if (i % 2 === 0) bars += '<rect x="' + x + '" y="16" width="' + w * 1.5 + '" height="58" fill="#111111"/>';
      x += w * 1.5;
    });
    return '<svg viewBox="0 0 208 104" aria-hidden="true"><rect width="208" height="104" rx="2" fill="#efece6"/>' +
      bars +
      '<text x="104" y="92" text-anchor="middle" font-family="' + SANS + '" font-size="10" fill="#111111">8 000000 123456</text></svg>';
  }

  M.art = { label: label, cover: cover, barcode: barcode };
})((window.Mockup = window.Mockup || {}));
