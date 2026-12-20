// Test content for the mockups (docs/analysis/B-design.md ch. 12.4).
// Label and cover art are drawn placeholders (art.js), not real artwork.
(function (M) {
  const TYPE_LABEL = { red: 'Rødvin', white: 'Hvitvin', sparkling: 'Musserende', rose: 'Rosévin' };

  // Newest first. status: 'again' (want again) | 'wish' (wishlist) | null.
  const wines = [
    {
      id: 'barolo', vintage: 2018, name: 'Barolo Bussia', type: 'red', producer: 'Prunotto',
      country: 'Italia', region: 'Piemonte', rating: 8, status: 'again', foot: '2 flasker · 549 kr',
      art: { glass: '#2a1416', paper: '#f2ebdd', ink: '#2a1416', band: '#8c1f2f', lines: ['Barolo', 'Bussia', '2018'] },
    },
    {
      id: 'riesling', vintage: 2021, name: 'Riesling Kabinett Wehlener Sonnenuhr Grosse Lage', type: 'white', producer: 'Joh. Jos. Prüm',
      country: 'Tyskland', region: 'Mosel', rating: 9, status: null, foot: 'Mosel · 3 flasker · 329 kr',
      art: { glass: '#3f4a2a', paper: '#ffffff', ink: '#1e3a2a', band: '#1e3a2a', lines: ['Riesling', 'Kabinett', '2021'] },
    },
    {
      id: 'chablis', vintage: 2022, name: 'Chablis Premier Cru Vaillons', type: 'white', producer: 'William Fèvre',
      country: 'Frankrike', region: 'Burgund', rating: null, status: 'wish', foot: 'Burgund · 459 kr',
      art: { glass: '#5a5a30', paper: '#f7f3e8', ink: '#33312c', band: null, lines: ['Chablis', '1er Cru', '2022'] },
    },
    {
      id: 'cava', vintage: null, name: 'Cava Brut Reserva', type: 'sparkling', producer: 'Juvé & Camps',
      country: 'Spania', region: 'Penedès', rating: 6, status: null, foot: 'Penedès · 1 flaske · 189 kr',
      art: { glass: '#1e2a22', paper: '#141414', ink: '#d8c58a', band: null, lines: ['Cava', 'Brut Reserva', ''] },
    },
    {
      id: 'husets', vintage: null, name: 'Husets røde', type: 'red', producer: null,
      country: null, region: null, rating: null, status: null, foot: '1 flaske',
      art: null,
    },
    {
      id: 'morgon', vintage: 2021, name: 'Morgon Côte du Py', type: 'red', producer: 'Jean Foillard',
      country: 'Frankrike', region: 'Beaujolais', rating: 7, status: null, foot: 'Beaujolais · 1 flaske · 399 kr',
      art: { glass: '#2a1416', paper: '#e9e2d0', ink: '#7a1f1f', band: null, lines: ['Morgon', 'Côte du Py', '2021'] },
    },
    {
      id: 'rosso', vintage: 2020, name: 'Rosso di Montalcino', type: 'red', producer: 'Il Poggione',
      country: 'Italia', region: 'Toscana', rating: null, status: null, foot: 'Toscana · 2 flasker · 279 kr',
      art: { glass: '#2a1416', paper: '#ffffff', ink: '#1b1b1b', band: '#a3262b', lines: ['Rosso', 'di Montalcino', '2020'] },
    },
  ];
  wines.forEach(function (w) { w.typeLabel = TYPE_LABEL[w.type]; });

  // Newest first.
  const records = [
    { id: 'kob', title: 'Kind of Blue', artist: 'Miles Davis', year: 1959, label: 'Columbia', format: 'LP', condition: 'NM', rating: 10, status: null, art: 'kob' },
    { id: 'fairytales', title: 'Fairytales', artist: 'Radka Toneff & Steve Dobrogosz', year: 1982, label: 'Odin', format: 'LP', condition: 'VG+', rating: 8, status: null, art: 'fairytales' },
    { id: 'eden', title: 'Spirit of Eden', artist: 'Talk Talk', year: 1988, label: 'Parlophone', format: 'LP', condition: null, rating: null, status: 'wish', art: 'eden' },
    { id: 'timothy', title: "Timothy's Monster", artist: 'Motorpsycho', year: 1994, label: 'Stickman', format: '3xLP', condition: 'VG', rating: null, status: null, art: 'timothy' },
    { id: 'mingus', title: 'The Black Saint and the Sinner Lady', artist: 'Charles Mingus', year: 1963, label: 'Impulse!', format: 'LP', condition: 'VG+', rating: 9, status: null, art: 'mingus' },
    { id: 'dis', title: 'Dis', artist: 'Jan Garbarek', year: 1977, label: 'ECM', format: 'LP', condition: 'VG+', rating: 9, status: null, art: 'dis' },
    { id: 'blue', title: 'Blue', artist: 'Joni Mitchell', year: 1971, label: 'Reprise', format: 'LP', condition: 'VG', rating: 7, status: null, art: null },
    { id: 'tenlove', title: 'Ten Love Songs', artist: 'Susanne Sundfør', year: 2015, label: 'Sonnet Sound', format: 'LP', condition: 'NM', rating: 8, status: null, art: 'tenlove' },
    { id: 'silent', title: 'In a Silent Way', artist: 'Miles Davis', year: 1969, label: 'Columbia', format: 'LP', condition: 'VG+', rating: 9, status: null, art: 'silent' },
    { id: 'koln', title: 'The Köln Concert', artist: 'Keith Jarrett', year: 1975, label: 'ECM', format: '2xLP', condition: 'NM', rating: 10, status: null, art: 'koln' },
    { id: 'pinkmoon', title: 'Pink Moon', artist: 'Nick Drake', year: 1972, label: 'Island', format: 'LP', condition: 'VG+', rating: 9, status: null, art: 'pinkmoon' },
    { id: 'getz', title: 'Getz/Gilberto', artist: 'Stan Getz & João Gilberto', year: 1964, label: 'Verve', format: 'LP', condition: 'VG', rating: 8, status: null, art: 'getz' },
    { id: 'jaga', title: 'What We Must', artist: 'Jaga Jazzist', year: 2005, label: 'Ninja Tune', format: '2xLP', condition: 'NM', rating: null, status: null, art: 'jaga' },
  ];

  M.data = {
    wines: wines,
    records: records,
    totals: { wines: 42, bottles: 96, wineWish: 6, records: 68, recordWish: 9 },
    statusLabel: { again: 'Vil ha igjen', wish: 'Ønskeliste' },
    wine: function (id) { return wines.find(function (w) { return w.id === id; }); },
    record: function (id) { return records.find(function (r) { return r.id === id; }); },
  };
})((window.Mockup = window.Mockup || {}));
