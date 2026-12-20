// Mock screens for "Planlegg kvelden" (docs/analysis/Q-kveld-spec.md), direction
// B only. Reuses icons.js, art.js and data.js; adds a few icons of the same
// stroke family and one drawn cover. Every number on the screens comes from the
// worked example in the spec: 4 guests, 19:00-23:00, cheese and charcuterie,
// 4 bottles (1 to buy), jazz from the 50s-70s, relaxed.
(function (M) {
  const D = M.data;
  const baseIcon = M.icon;
  const DOT = 'fill="currentColor" stroke="none"';
  const EXTRA = {
    moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
    sparkle: '<path d="M12 3.5l1.7 5 5 1.7-5 1.7-1.7 5-1.7-5-5-1.7 5-1.7z"/><path d="M18.5 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    thermo: '<path d="M10 4.5a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0z"/><path d="M12 10v6"/>',
    timer: '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V10M10 3h4"/>',
    glass: '<path d="M7.5 3h9l-.6 5.3a3.9 3.9 0 0 1-7.8 0z"/><path d="M12 12.2V20.5"/><path d="M8.5 20.5h7"/>',
    fridge: '<rect x="6" y="3" width="12" height="18" rx="1.5"/><path d="M6 10h12M9 6v2M9 13v3"/>',
    cheese: '<path d="M3.5 16.5L14 6l6.5 4.5v6z"/><path d="M3.5 16.5h17"/><circle cx="12" cy="13" r="1.2"/>',
    share: '<circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="6" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="M8.2 10.8l7-3.6M8.2 13.2l7 3.6"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="1.5"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
    send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5L20 4"/>',
    flip: '<path d="M7 7h11l-3-3"/><path d="M17 17H6l3 3"/>',
    drag: '<circle cx="9" cy="6" r="1.4" ' + DOT + '/><circle cx="15" cy="6" r="1.4" ' + DOT + '/><circle cx="9" cy="12" r="1.4" ' + DOT + '/><circle cx="15" cy="12" r="1.4" ' + DOT + '/><circle cx="9" cy="18" r="1.4" ' + DOT + '/><circle cx="15" cy="18" r="1.4" ' + DOT + '/>',
  };
  const icon = function (name, cls) {
    if (!EXTRA[name]) return baseIcon(name, cls);
    return '<svg class="' + (cls ? 'ic ' + cls : 'ic') + '" viewBox="0 0 24 24" aria-hidden="true">' + EXTRA[name] + '</svg>';
  };

  // A drawn stand-in for a wish-list record, in the style of art.js.
  const LOVE = '<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<rect width="100" height="100" fill="#1e1e1e"/><rect x="8" y="58" width="84" height="1" fill="#d9c9a3"/>' +
    '<text x="8" y="74" font-family="Arial, Helvetica, sans-serif" font-size="6" font-weight="700" fill="#d9c9a3">JOHN COLTRANE</text>' +
    '<text x="8" y="86" font-family="Georgia, serif" font-size="9" fill="#f2efe8">A Love Supreme</text></svg>';
  const cover = (key) => (key === 'love' ? LOVE : M.art.cover(key));
  const label = (id) => M.art.label(D.wine(id).art);

  // ---------- Small parts ----------

  function iconBtn(name, lbl) {
    return '<button type="button" class="iconbtn" aria-label="' + lbl + '">' + icon(name) + '</button>';
  }
  function chip(text, pressed, count) {
    return '<button type="button" class="chip" aria-pressed="' + Boolean(pressed) + '">' +
      (pressed ? icon('check', 'ic-sm') : '') + text + (count != null ? ' <span class="kv-count">' + count + '</span>' : '') + '</button>';
  }
  function nav() {
    function item(id, text, ic) {
      return '<button type="button" class="nav-item"' + (id === 'evening' ? ' aria-current="page"' : '') + '>' +
        '<span class="nav-ind">' + icon(ic) + '</span>' + text + '</button>';
    }
    return '<nav class="nav" aria-label="Hovedmeny">' + item('wine', 'Vin', 'wine') + item('vinyl', 'Vinyl', 'vinyl') +
      '<button type="button" class="nav-add" aria-label="Legg til">' + icon('plus') + '</button>' +
      item('evening', 'Kveld', 'moon') + item('more', 'Mer', 'more') + '</nav>';
  }
  function option(icons, title, sub, checked) {
    return '<button type="button" class="kv-opt" role="radio" aria-checked="' + Boolean(checked) + '">' +
      '<span class="kv-radio"></span><span class="kv-opt-text"><span class="t-name">' + title + '</span>' +
      '<span class="t-meta soft">' + sub + '</span></span>' +
      (icons ? '<span class="kv-opt-icons">' + icons.map(function (i) { return icon(i); }).join('') + '</span>' : '<span></span>') +
      '</button>';
  }
  function big(value, unit, lbl) {
    return '<div class="kv-big" aria-label="' + lbl + '">' + iconBtn('minus', 'Færre') +
      '<span class="kv-big-value"><span class="t-num">' + value + '</span><span class="t-body soft">' + unit + '</span></span>' +
      iconBtn('plus', 'Flere') + '</div>';
  }
  function toggle(title, sub, on) {
    return '<div class="kv-toggle"><span class="stack"><span class="t-body">' + title + '</span>' +
      (sub ? '<span class="t-meta soft">' + sub + '</span>' : '') + '</span><span class="kv-sw' + (on ? '' : ' is-off') + '"></span></div>';
  }

  function check(title, sub, on) {
    return '<div class="kv-checkrow"><span class="kv-box' + (on ? ' is-on' : '') + '">' + (on ? icon('check') : '') + '</span>' +
      '<span class="stack"><span class="t-body">' + title + '</span>' + (sub ? '<span class="t-meta soft">' + sub + '</span>' : '') + '</span></div>';
  }

  // One wizard screen: step count, progress, question, control, Next.
  function wizard(step, total, question, sub, control, cta) {
    return '<header class="topbar">' + iconBtn('back', 'Tilbake') +
      '<span class="kv-step t-meta">' + step + ' av ' + total + '</span>' +
      '<button type="button" class="btn-text" style="padding:0 12px">Hopp over</button></header>' +
      '<div class="kv-progress"><i style="width:' + Math.round((step / total) * 100) + '%"></i></div>' +
      '<div class="mk-body"><div class="kv-q"><h1 class="t-screen">' + question + '</h1>' +
      (sub ? '<p class="t-body soft">' + sub + '</p>' : '') + '</div>' + control + '</div>' +
      '<div class="actionbar"><button type="button" class="btn btn-primary">' + (cta || 'Neste') + '</button></div>';
  }

  // The plan's chrome: top bar, summary, the four tabs.
  const TABS = ['Tidslinje', 'Servering', 'Musikk', 'Handle'];
  function planHead(active, ai) {
    return '<header class="topbar">' + iconBtn('back', 'Tilbake') +
      '<h1 class="topbar-title t-title">Kvelden</h1>' + iconBtn('kebab', 'Meny: endre svar, bytt forslag, start på nytt') + '</header>' +
      '<p class="kv-sum t-meta"><span>4 personer</span>·<span>19:00–23:00</span>·<span>4 flasker</span>·<span>12 platesider</span>' +
      (ai ? '·<strong>Forbedret med AI</strong>' : '') + '</p>' +
      '<div class="seg kv-tabs" role="tablist">' + TABS.map(function (t) {
        return '<button type="button" role="tab" aria-pressed="' + (t === active) + '">' + t + '</button>';
      }).join('') + '</div>';
  }

  // ---------- Worked example ----------

  const WINES = [
    { id: 'cava', dot: 'sparkling', from: 'Fra kjelleren · 1 flaske', at: '19:00', temp: '6–8 °C', air: 'Ingen lufting', glass: 'Fløyte',
      ai: 'Frisk start til mandler og oliven mens folk kommer.' },
    { id: 'chablis', dot: 'white', from: '1 flaske · 459 kr', buy: true, at: '20:00', temp: '8–10 °C', air: 'Ingen lufting', glass: 'Hvitvinsglass',
      ai: 'Stram Chardonnay som tåler den milde hvitmuggosten.' },
    { id: 'morgon', dot: 'red', from: 'Fra kjelleren · 1 flaske', at: '21:00', temp: '13–15 °C', air: 'Ingen lufting', glass: 'Burgunderglass',
      ai: 'Lett rød som går rett inn i spekematen.' },
    { id: 'barolo', dot: 'red', from: 'Fra kjelleren · 1 av 2 flasker', at: '22:00', temp: '16–18 °C', air: 'Karaffel 60 min', glass: 'Stort rødvinsglass',
      ai: 'Fyldigst til sist, sammen med den lagrede osten.' },
  ];

  const RECORDS = [
    { art: 'getz', title: 'Getz/Gilberto', by: 'Stan Getz & João Gilberto · 1964', sides: [['A', '19:00', 17], ['B', '19:18', 17]] },
    { art: 'kob', title: 'Kind of Blue', by: 'Miles Davis · 1959', sides: [['A', '19:36', 25], ['B', '20:02', 21]] },
    { art: 'mingus', title: 'The Black Saint and the Sinner Lady', by: 'Charles Mingus · 1963', sides: [['A', '20:24', 19], ['B', '20:44', 20]] },
    { art: 'silent', title: 'In a Silent Way', by: 'Miles Davis · 1969', sides: [['A', '21:05', 18], ['B', '21:24', 20]] },
    { art: 'love', title: 'A Love Supreme', by: 'John Coltrane · 1965', buy: true, sides: [['A', '21:45', 18], ['B', '22:04', 15]] },
    { art: 'dis', title: 'Dis', by: 'Jan Garbarek · 1977', est: true, sides: [['A', '22:20', 20], ['B', '22:41', 20]] },
  ];

  function tlRow(time, mark, text, meta, prep) {
    let m;
    if (mark === 'vinyl') m = '<span class="tl-mark is-vinyl">' + icon('vinyl') + '</span>';
    else if (mark.indexOf('dot-') === 0) m = '<span class="tl-mark"><span class="dot ' + mark + '"></span></span>';
    else m = '<span class="tl-mark">' + icon(mark) + '</span>';
    return '<div class="tl-row' + (prep ? ' is-prep' : '') + '"><span class="tl-time">' + time + '</span>' + m +
      '<span class="tl-text"><span class="t-body">' + text + '</span>' + (meta ? '<span class="t-meta soft">' + meta + '</span>' : '') + '</span></div>';
  }

  function timesSwitch(on) {
    return '<div class="kv-times"><span class="t-label">Klokkeslett</span><span class="kv-sw' + (on ? '' : ' is-off') + '"></span></div>';
  }

  function timelineRows() {
    return '<div class="kv-head t-label">Før gjestene kommer</div><div class="tl">' +
      tlRow('16:00', 'fridge', 'Cava i kjøleskapet', '3 t til 6–8 °C', true) +
      tlRow('17:00', 'fridge', 'Chablis i kjøleskapet', '2–3 t til 8–10 °C', true) +
      tlRow('18:00', 'cheese', 'Ta osten ut av kjøleskapet', 'Smaker mer i romtemperatur', true) +
      '</div><div class="kv-head t-label">Kvelden</div><div class="tl">' +
      tlRow('19:00', 'dot-sparkling', 'Åpne Cava Brut Reserva', 'Mandler og oliven') +
      tlRow('19:00', 'vinyl', 'Getz/Gilberto · side A', '17 min') +
      tlRow('19:18', 'vinyl', 'Getz/Gilberto · side B', '17 min') +
      tlRow('19:36', 'vinyl', 'Kind of Blue · side A', '25 min') +
      tlRow('20:00', 'dot-white', 'Åpne Chablis Premier Cru Vaillons', 'Hvitmuggost') +
      tlRow('20:02', 'vinyl', 'Kind of Blue · side B', '21 min') +
      tlRow('20:24', 'vinyl', 'The Black Saint … · side A', '19 min') +
      tlRow('20:30', 'fridge', 'Morgon i kjøleskapet', '30 min til 13–15 °C', true) +
      '</div>';
  }

  // ---------- Screens ----------

  const S = [];

  // 1. The tab itself, with the recommended bottom bar.
  S.push({
    group: 'tab', title: '1 · Kveld-fanen', note: 'Første spørsmål ligger på selve fanen. Bunnlinjen som brukeren valgte: Kveld tar plassen til Søk, «+» blir i midten.',
    render: function () {
      return '<header class="head"><div class="head-row"><h1 class="t-screen">Planlegg kvelden</h1></div></header>' +
        '<div class="mk-body"><p class="pad t-body soft" style="padding-bottom:16px">Hva skal kvelden ha? Svar på noen spørsmål, eller hopp over dem.</p>' +
        '<div class="kv-opts" role="radiogroup">' +
        option(['wine', 'vinyl'], 'Vin og vinyl', '23 flasker i kjelleren · 68 plater', true) +
        option(['wine'], 'Bare vin', 'Vinkjelleren, Dine viner og ønskelisten', false) +
        option(['vinyl'], 'Bare vinyl', 'Samlingen og ønskelisten', false) + '</div>' +
        '<div class="sec"><div class="status-line t-meta soft">' + icon('offline', 'ic-sm') +
        '<span>Virker uten nett. Planen lagres ikke, men står til du lukker appen.</span></div></div>' +
        '<div class="spacer"></div><div class="actionbar" style="border-top:0"><button type="button" class="btn btn-primary">Start</button></div></div>' +
        nav();
    },
  });

  S.push({
    group: 'wizard', title: '2 · Gjester', note: 'Ett spørsmål per skjerm. «Hopp over» bruker 4.',
    render: function () {
      return wizard(2, 10, 'Hvor mange blir dere?', 'Teller med deg selv.',
        '<div class="kv-ctl">' + big(4, 'personer', 'Antall personer') + '</div>');
    },
  });

  S.push({
    group: 'wizard', title: '3 · Når og hvor lenge', note: 'Starttid og varighet i ett spørsmål. Slutt regnes ut.',
    render: function () {
      return wizard(3, 10, 'Når og hvor lenge?', null,
        '<div class="kv-ctl"><div class="group"><span class="field-label">Starter</span><div class="chip-wrap">' +
        chip('17:00') + chip('18:00') + chip('19:00', true) + chip('20:00') + chip('21:00') + chip('Annen') + '</div></div>' +
        '<div class="group"><span class="field-label">Varer</span>' + big(4, 'timer', 'Varighet') +
        '<p class="t-meta soft">19:00–23:00</p></div></div>');
    },
  });

  S.push({
    group: 'wizard', title: '4 · Mat', note: 'Velg fra listen, og skriv resten selv. Styrer vinvalg og snacks.',
    render: function () {
      return wizard(4, 10, 'Hva spiser dere?', 'Velg alt som passer.',
        '<div class="kv-ctl"><div class="chip-wrap">' +
        chip('Snacks') + chip('Ost', true) + chip('Spekemat', true) + chip('Skalldyr') + chip('Fisk') + chip('Kylling') +
        chip('Svin') + chip('Storfe') + chip('Lam') + chip('Vilt') + chip('Pasta og pizza') + chip('Vegetar') +
        chip('Krydret') + chip('Dessert') + '</div>' +
        '<div class="field"><span class="field-label">Annet</span><div class="input"><span class="soft">F.eks. tapas</span></div></div></div>');
    },
  });

  S.push({
    group: 'wizard', title: '5 · Flasker', note: 'Bare hvor mange som skal kjøpes, og hvor vinene kan komme fra. Ønskeviner du ikke har, er alltid med som «Må kjøpes».',
    render: function () {
      return wizard(5, 10, 'Hvor mange flasker skal du kjøpe inn?', 'Kvelden trenger ca. 3 flasker til 4 personer i 4 timer.',
        '<div class="kv-ctl">' + big(1, 'flaske', 'Flasker å kjøpe') +
        '<div class="kv-checks">' +
        check('Hent fra Vinkjelleren', '23 flasker · fyller resten av kvelden', true) +
        check('Hent fra listen', 'Viner du har gitt 7 eller mer · 14', true) +
        check('Finn nye fra Vinmonopolet', 'Forslag fra AI, sjekket i Vinmonopolets søk. Krever nett.', false) +
        '</div></div>');
    },
  });

  S.push({
    group: 'wizard', title: '6 · Pris', note: 'Spørres hver gang, og bare når noe skal kjøpes.',
    render: function () {
      return wizard(6, 10, 'Hva kan en flaske koste?', 'Gjelder flasken som kjøpes inn.',
        '<div class="kv-ctl" style="padding-left:0;padding-right:0"><div class="kv-opts" role="radiogroup">' +
        option(null, 'Under 200 kr', '', false) +
        option(null, '200–350 kr', '', false) +
        option(null, '350–500 kr', '', true) +
        option(null, 'Over 500 kr', '', false) +
        option(null, 'Spiller ingen rolle', '', false) + '</div>' +
        '<p class="pad t-meta soft">Prisen er den du så da vinen ble lagt inn. Den kan ha endret seg.</p></div>');
    },
  });

  S.push({
    group: 'wizard', title: '7 · Sjanger', note: 'Bare sjangre som finnes i samlingen, med antall plater. Tiår (steg 9) ser likedan ut.',
    render: function () {
      return wizard(7, 10, 'Hvilken musikk?', 'Fra samlingen din. Velg en eller flere.',
        '<div class="kv-ctl"><div class="chip-wrap">' +
        chip('Jazz', true, 24) + chip('Rock', false, 18) + chip('Pop', false, 9) + chip('Electronic', false, 6) +
        chip('Folk', false, 5) + chip('Classical', false, 4) + chip('Soul', false, 2) + chip('Uten sjanger', false, 3) + '</div>' +
        toggle('Ta med fra ønskelisten', '9 plater · merkes «Må kjøpes»', true) + '</div>');
    },
  });

  function curve(bars) {
    return '<svg class="kv-curve" viewBox="0 0 56 28" aria-hidden="true">' + bars.map(function (h, i) {
      return '<rect x="' + (i * 8) + '" y="' + (28 - h * 5) + '" width="6" height="' + h * 5 + '" rx="1"/>';
    }).join('') + '</svg>';
  }
  S.push({
    group: 'wizard', title: '8 · Stemninger i rekkefølge', note: 'Legg til stemninger og dra dem i den rekkefølgen kvelden skal gå. Hver får like mye tid. Steg 10 (artister) er fritekst med forslag og har knappen «Lag planen».',
    render: function () {
      function seg(n, name, time, bars) {
        return '<div class="kv-mood"><span class="kv-handle">' + icon('drag') + '</span><span class="kv-num">' + n + '</span>' +
          '<span class="stack"><span class="t-name">' + name + '</span><span class="t-meta soft">' + time + '</span></span>' +
          curve(bars) + iconBtn('close', 'Fjern ' + name) + '</div>';
      }
      return wizard(8, 10, 'Hvordan skal kvelden gå?', 'Legg stemningene i rekkefølge. Dra for å flytte.',
        '<div class="kv-ctl" style="padding-left:0;padding-right:0"><div class="kv-moods">' +
        seg(1, 'Avslappet', '19:00–20:20', [2, 2, 2, 2, 2, 2, 2]) +
        seg(2, 'Sosial', '20:20–21:40', [3, 3, 3, 3, 3, 3, 3]) +
        seg(3, 'Ettertenksom', '21:40–23:00', [2, 2, 1, 1, 2, 1, 1]) + '</div>' +
        '<div class="pad group"><span class="field-label">Legg til</span><div class="chip-wrap">' +
        chip('Rolig') + chip('Romantisk') + chip('Groove') + chip('Fest') + chip('Nedtrapping') + '</div></div></div>');
    },
  });

  S.push({
    group: 'plan', title: '9 · Plan: tidslinje', note: 'Forberedelser, vin og platesider i én liste. Trykk på en vin eller plate for detaljsiden.',
    render: function () {
      return planHead('Tidslinje') + '<div class="mk-body">' +
        '<div class="kv-card">' + icon('sparkle') + '<div class="stack"><span class="t-label">Forbedre med AI</span>' +
        '<span class="t-meta soft">Bedre valg og begrunnelser, og forslag til vin å kjøpe.</span></div>' +
        '<div class="kv-card-actions"><button type="button" class="btn-text">Forbedre</button></div></div>' +
        timesSwitch(true) + timelineRows() + '</div>';
    },
  });

  S.push({
    group: 'plan', title: '10 · Plan: servering', note: 'Rekkefølge, tid, temperatur, lufting og glass. Snacks knyttet til vinen de passer til.',
    render: function () {
      return planHead('Servering') + '<div class="mk-body">' +
        '<div class="kv-head t-label"><span>Vin i rekkefølge</span><button type="button" class="btn-text" style="min-height:32px">Endre</button></div>' +
        WINES.map(function (w, i) {
          const d = D.wine(w.id);
          return '<div class="kv-wine"><span class="kv-num">' + (i + 1) + '</span><span class="thumb">' + label(w.id) + '</span>' +
            '<span class="kv-wine-text"><span class="t-name">' + d.name + (d.vintage ? ' ' + d.vintage : '') + '</span>' +
            '<span class="row-meta t-meta"><span class="dot dot-' + w.dot + '"></span><span>' + w.at + ' · ' + w.from + '</span>' +
            (w.buy ? '&nbsp;<span class="badge kv-buy">Kjøpes</span>' : '') + '</span>' +
            '<span class="kv-serve"><span>' + icon('thermo') + w.temp + '</span><span>' + icon('timer') + w.air + '</span><span>' + icon('glass') + w.glass + '</span></span></span></div>';
        }).join('') +
        '<div class="kv-head t-label"><span>Snacks til 4</span></div>' +
        '<div class="kv-snack"><span class="t-body">Saltede mandler og oliven</span><span class="t-meta soft">til Cava</span></div>' +
        '<div class="kv-snack"><span class="t-body">Mild hvitmuggost, 150 g</span><span class="t-meta soft">til Chablis</span></div>' +
        '</div>';
    },
  });

  S.push({
    group: 'plan', title: '11 · Plan: musikk', note: 'Hele plater, A før B, 1 min til å snu. «ca.» betyr at spilletiden er anslått. Ønskeplater merkes «Må kjøpes».',
    render: function () {
      return planHead('Musikk') + '<div class="mk-body">' +
        '<div class="kv-head t-label"><span>6 plater · 12 sider</span><button type="button" class="btn-text" style="min-height:32px">Endre</button></div>' +
        RECORDS.map(function (r) {
          return '<div class="kv-rec"><span class="thumb">' + cover(r.art) + '</span><span class="kv-rec-text">' +
            '<span class="kv-rec-title"><span class="t-name">' + r.title + '</span>' + (r.buy ? '<span class="badge kv-buy">Må kjøpes</span>' : '') + '</span>' +
            '<span class="t-meta soft">' + r.by + '</span><span class="kv-sides">' + r.sides.map(function (s) {
              return '<span class="kv-side"><b>' + s[0] + '</b>' + s[1] + ' · ' + (r.est ? 'ca. ' : '') + s[2] + ' min</span>';
            }).join('') + '</span></span></div>';
        }).join('') +
        '<p class="kv-note t-meta">Musikken rekker til 23:01. Dis har ingen sporliste; sidene er anslått til 20 min.</p></div>';
    },
  });

  function item(text, meta, done, extra) {
    return '<div class="kv-item' + (done ? ' is-done' : '') + (extra ? ' has-shops' : '') + '">' +
      '<span class="kv-box' + (done ? ' is-on' : '') + '">' + (done ? icon('check') : '') + '</span>' +
      '<span class="kv-item-text"><span class="t-body">' + text + '</span>' + (meta ? '<span class="t-meta soft">' + meta + '</span>' : '') + '</span>' +
      (extra && extra.link ? '<span class="soft">' + icon('external') + '</span>' : '<span></span>') +
      (extra && extra.shops ? '<span class="kv-shops"><button type="button" class="btn btn-secondary">Platekompaniet</button>' +
        '<button type="button" class="btn btn-secondary">Big Dipper</button></span>' : '') + '</div>';
  }
  S.push({
    group: 'plan', title: '12 · Plan: handleliste', note: 'Tre grupper. Avkrysning holdes til appen lukkes. «Del liste» sender ren tekst.',
    render: function () {
      return planHead('Handle') + '<div class="mk-body">' +
        '<div class="kv-head t-label"><span>Vinmonopolet</span><span class="t-meta">minst 459 kr</span></div>' +
        item('Chablis Premier Cru Vaillons 2022', '1 flaske · 459 kr da du la den inn', false, { link: true }) +
        '<div class="kv-head t-label"><span>Plater</span></div>' +
        item('A Love Supreme', 'John Coltrane · søker på strekkoden', false, { shops: true }) +
        '<div class="kv-head t-label"><span>Mat og tilbehør</span></div>' +
        item('Ost, 3 sorter', '400 g · lagret hard, hvitmugg, en mild', false) +
        item('Spekemat', '300 g · spekeskinke og salami', true) +
        item('Saltede mandler og oliven', '150 g av hver', false) +
        item('Kjeks og druer', '1 pakke · 1 klase', false) +
        '<div class="spacer"></div><div class="actionbar"><button type="button" class="btn btn-secondary btn-block">' + icon('share', 'ic-sm') + 'Del liste</button></div></div>';
    },
  });

  S.push({
    group: 'ai', title: '17 · Forbedre med AI', note: 'Arket sier hva som sendes og hvor mange forbedringer som er igjen i dag.',
    render: function () {
      return planHead('Tidslinje') + '<div class="mk-body">' + timelineRows() + '</div>' +
        '<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Forbedre planen med AI">' +
        '<div class="sheet-handle"></div><div class="sheet-head"><h2 class="t-title">Forbedre med AI</h2>' + iconBtn('close', 'Lukk') + '</div>' +
        '<div class="sheet-body"><p class="t-body">Planen sendes til Claude gjennom appens server. Svaret kommer etter 10–30 sekunder.</p>' +
        '<div class="kv-sent t-meta"><div>' + icon('send') + '<span><strong>Sendes:</strong> svarene dine, og navn og fakta om 38 viner og 52 plater.</span></div>' +
        '<div>' + icon('lock') + '<span><strong>Sendes ikke:</strong> notater, bilder, hvor de står, hva du betalte.</span></div></div>' +
        '<p class="t-meta soft">Igjen i dag: 9 av 10. Gratisplanen står hvis noe går galt.</p></div>' +
        '<div class="sheet-foot"><button type="button" class="btn btn-primary btn-block">' + icon('sparkle', 'ic-sm') + 'Forbedre</button></div></div>';
    },
  });

  S.push({
    group: 'ai', title: '18 · Etter AI', note: 'Hver vin får en begrunnelse. Vinforslag vises bare når Vinmonopolets offisielle søk finner dem, med deres navn og uten pris.',
    render: function () {
      return planHead('Servering', true) + '<div class="mk-body">' +
        WINES.slice(1, 4).map(function (w, i) {
          const d = D.wine(w.id);
          return '<div class="kv-wine"><span class="kv-num">' + (i + 2) + '</span><span class="thumb">' + label(w.id) + '</span>' +
            '<span class="kv-wine-text"><span class="t-name">' + d.name + ' ' + d.vintage + '</span>' +
            '<span class="row-meta t-meta"><span class="dot dot-' + w.dot + '"></span><span>' + w.at + ' · ' + w.temp + ' · ' + w.air + '</span></span>' +
            '<span class="kv-why">' + icon('sparkle') + '<span>' + w.ai + '</span></span></span></div>';
        }).join('') +
        '<div class="kv-head t-label" style="margin-top:12px"><span>Forslag å kjøpe</span></div>' +
        '<div class="kv-found"><span class="badge kv-ok" style="align-self:flex-start">Funnet hos Vinmonopolet</span>' +
        '<span class="t-name">Langhe Nebbiolo 2022</span>' +
        '<span class="kv-why" style="margin:0">' + icon('sparkle') + '<span>Lettere Nebbiolo som bro mellom Morgon og Barolo.</span></span>' +
        '<div class="kv-found-actions"><a class="link t-meta">Se pris hos Vinmonopolet</a>' +
        '<button type="button" class="btn btn-secondary">Til ønskelisten</button></div></div>' +
        '<p class="kv-note t-meta">1 forslag fant vi ikke hos Vinmonopolet, og det er tatt bort.</p></div>';
    },
  });

  S.push({
    group: 'more', title: '19 · Ønskeplate med butikklenker', note: 'Samme to knapper som i handlelisten. Søker på strekkoden når den finnes, ellers på navn.',
    col: 'vinyl',
    render: function () {
      return '<header class="topbar">' + iconBtn('back', 'Tilbake') + '<span class="topbar-title"></span>' + iconBtn('edit', 'Rediger') + iconBtn('kebab', 'Mer') + '</header>' +
        '<div class="mk-body"><div class="hero hero-rec kv-hero">' + cover('love') + '</div>' +
        '<div class="ident"><span class="badge" style="align-self:flex-start">Ønskeliste</span><h1 class="t-title">A Love Supreme</h1>' +
        '<span class="t-body soft">John Coltrane · 1965 · Impulse!</span></div>' +
        '<div class="sec sec-first" style="padding-bottom:8px"><div class="sec-head"><h2 class="t-label">Finn i butikk</h2></div>' +
        '<div class="kv-store"><button type="button" class="btn btn-secondary">' + icon('external', 'ic-sm') + 'Platekompaniet</button>' +
        '<button type="button" class="btn btn-secondary">' + icon('external', 'ic-sm') + 'Big Dipper</button></div>' +
        '<p class="t-meta soft" style="margin-top:8px">Søker på strekkoden. Gir den ingen treff: <span class="link">søk på navn</span>.</p></div>' +
        '<dl class="facts"><div><dt>Plateselskap</dt><dd>Impulse!</dd></div><div><dt>Format</dt><dd>LP</dd></div></dl></div>';
    },
  });

  S.push({
    group: 'more', title: '20 · Uten nett', note: 'Gratisplanen lages og vises som vanlig. Bare AI-knappen er av.',
    render: function () {
      return '<div class="banner t-meta">' + icon('offline', 'ic-sm') + '<span>Uten nett. Planen virker, AI krever nett.</span></div>' +
        planHead('Tidslinje') + '<div class="mk-body">' +
        '<div class="kv-card is-off">' + icon('sparkle') + '<div class="stack"><span class="t-label">Forbedre med AI</span>' +
        '<span class="t-meta">Krever nett. Gratisplanen virker uten.</span></div><div class="kv-card-actions"></div></div>' +
        timelineRows() + '</div>';
    },
  });

  // ---------- Editing the plan ----------

  S.push({
    group: 'edit', title: '13 · Endre musikken', note: 'Dra i håndtaket for å flytte en plate; tidene regnes om med en gang. × fjerner, med «Angre». «Legg til plate» åpner arket i 14.',
    render: function () {
      const rows = [RECORDS[0], RECORDS[1], RECORDS[3], RECORDS[2], RECORDS[4], RECORDS[5]];
      const times = [['19:00', '19:18'], ['19:36', '20:02'], ['20:24', '20:43'], ['21:05', '21:25'], ['21:45', '22:04'], ['22:20', '22:41']];
      return '<header class="topbar">' + iconBtn('close', 'Avbryt') + '<h1 class="topbar-title t-title">Endre musikken</h1>' +
        '<button type="button" class="btn-text" style="padding:0 12px">Ferdig</button></header>' +
        '<div class="mk-body">' + rows.map(function (r, i) {
          return '<div class="kv-rec kv-edit' + (i === 2 ? ' is-lifted' : '') + '"><span class="kv-handle">' + icon('drag') + '</span>' +
            '<span class="thumb">' + cover(r.art) + '</span><span class="kv-rec-text">' +
            '<span class="kv-rec-title"><span class="t-name">' + r.title + '</span></span>' +
            '<span class="t-meta soft">' + times[i][0] + ' · ' + r.by.split(' · ')[0] + '</span></span>' +
            iconBtn('close', 'Fjern ' + r.title) + '</div>';
        }).join('') + '</div>' +
        '<div class="kv-snack-bar t-meta"><span>In a Silent Way flyttet til 20:24</span><button type="button" class="btn-text">Angre</button></div>' +
        '<div class="actionbar"><button type="button" class="btn btn-secondary btn-block">' + icon('plus', 'ic-sm') + 'Legg til plate</button></div>';
    },
  });

  S.push({
    group: 'edit', title: '14 · Legg til plate', note: 'Gjesten vil høre Nick Drake. Plata settes inn i den stemningsdelen den passer best, og kan dras etterpå.',
    render: function () {
      const pm = D.record('pinkmoon');
      const blue = D.record('blue');
      return planHead('Musikk') + '<div class="mk-body"></div>' +
        '<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Legg til plate" style="top:96px">' +
        '<div class="sheet-handle"></div><div class="sheet-head"><h2 class="t-title">Legg til plate</h2>' + iconBtn('close', 'Lukk') + '</div>' +
        '<div class="sheet-body sheet-body-top"><div class="searchfield is-focus">' + icon('search') + '<span class="value t-body">nick dr<i class="caret"></i></span>' + icon('close') + '</div>' +
        '<div class="seg"><button type="button" aria-pressed="true">' + icon('check', 'ic-sm') + 'Samlingen</button><button type="button" aria-pressed="false">Ønskelisten</button></div></div>' +
        '<div class="hit"><span class="thumb thumb-rec">' + cover('pinkmoon') + '</span><span class="stack"><span class="t-name">' + pm.title + '</span>' +
        '<span class="t-meta soft">' + pm.artist + ' · ' + pm.year + ' · passer i «Ettertenksom»</span></span>' +
        '<button type="button" class="btn btn-primary">Legg til</button></div>' +
        '<div class="hit"><span class="thumb thumb-rec thumb-empty">' + icon('vinyl') + '</span><span class="stack"><span class="t-name">Bryter Layter</span>' +
        '<span class="t-meta soft">Nick Drake · 1970 · passer i «Sosial»</span></span>' +
        '<button type="button" class="btn btn-secondary">Legg til</button></div>' +
        '<p class="kv-note t-meta">Legges inn der den passer best. Du kan flytte den etterpå.</p>' +
        '<div class="spacer"></div><div class="kv-snack-bar t-meta" style="position:static;margin:12px var(--gutter) 16px"><span>Pink Moon lagt inn kl. 22:20, etter A Love Supreme</span><button type="button" class="btn-text">Angre</button></div></div>';
    },
  });

  S.push({
    group: 'edit', title: '15 · Legg til vin', note: 'Fra kjelleren, Dine viner, ønskelisten eller Vinmonopolets offisielle søk. En ny vin derfra kommer på handlelisten som «Må kjøpes», uten pris.',
    render: function () {
      return planHead('Servering') + '<div class="mk-body"></div>' +
        '<div class="scrim"></div><div class="sheet" role="dialog" aria-label="Legg til vin" style="top:96px">' +
        '<div class="sheet-handle"></div><div class="sheet-head"><h2 class="t-title">Legg til vin</h2>' + iconBtn('close', 'Lukk') + '</div>' +
        '<div class="sheet-body sheet-body-top"><div class="searchfield is-focus">' + icon('search') + '<span class="value t-body">riesling<i class="caret"></i></span>' + icon('close') + '</div>' +
        '<div class="chip-wrap">' + chip('Kjelleren', true) + chip('Dine viner') + chip('Ønskeliste') + chip('Vinmonopolet') + '</div></div>' +
        '<div class="hit"><span class="thumb thumb-wine">' + label('riesling') + '</span><span class="stack"><span class="t-name">Riesling Kabinett Wehlener Sonnenuhr</span>' +
        '<span class="t-meta soft">2021 · 3 flasker · blir nr. 2, før Chablis</span></span>' +
        '<button type="button" class="btn btn-primary">Legg til</button></div>' +
        '<p class="kv-note t-meta">Settes inn på riktig plass i serveringsrekkefølgen. Planen får én flaske mer; endre antall på raden.</p></div>';
    },
  });

  S.push({
    group: 'edit', title: '16 · Uten klokkeslett', note: 'Bryteren øverst slår av tidene i alle faner. Rekkefølgen står; forberedelser vises som «før gjestene kommer», plater som hele plater.',
    render: function () {
      function row(mark, text, meta) { return tlRow('', mark, text, meta); }
      return planHead('Tidslinje') + '<div class="mk-body">' + timesSwitch(false) +
        '<div class="kv-head t-label">Før gjestene kommer</div><div class="tl kv-notimes">' +
        row('fridge', 'Cava i kjøleskapet', '3 t før') +
        row('fridge', 'Chablis i kjøleskapet', '2–3 t før') +
        row('cheese', 'Ta osten ut av kjøleskapet', '1 t før') +
        '</div><div class="kv-head t-label">Avslappet</div><div class="tl kv-notimes">' +
        row('dot-sparkling', 'Cava Brut Reserva', 'Først · mandler og oliven') +
        row('vinyl', 'Getz/Gilberto', 'Side A og B') +
        row('vinyl', 'Kind of Blue', 'Side A og B') +
        row('dot-white', 'Chablis Premier Cru Vaillons', 'Så · hvitmuggost') +
        '</div><div class="kv-head t-label">Sosial</div><div class="tl kv-notimes">' +
        row('vinyl', 'The Black Saint and the Sinner Lady', 'Side A og B') +
        row('dot-red', 'Morgon Côte du Py', 'Sett 30 min i kjøleskap først') +
        '</div></div>';
    },
  });

  M.kveld = S;

  // ---------- Page ----------

  const GROUPS = [
    { id: 'tab', title: 'Fanen', note: 'Ny fane i bunnlinjen. Kveld er nøytral (verken vinrød eller plateturkis).' },
    { id: 'wizard', title: 'Veiviseren', note: 'Ti spørsmål når både vin og vinyl er valgt; færre ellers. Alle kan hoppes over.' },
    { id: 'plan', title: 'Planen', note: 'Slik ser planen ut når den er klar. Gratis, laget av faste regler i telefonen. Eksempel: 4 personer, ost og spekemat, 1 flaske kjøpes og 3 hentes fra kjelleren, jazz fra 50- til 70-tallet, avslappet → sosial → ettertenksom.' },
    { id: 'edit', title: 'Endre planen', note: 'Legg til gjestenes ønsker, flytt plater, fjern, og slå av klokkeslett når planen ikke trenger å styre hvert minutt. Endringene blir med om planen lages på nytt eller forbedres med AI.' },
    { id: 'ai', title: 'Forbedre med AI', note: 'Én Worker-rute mot Claude med eget dags- og månedstak. Reglene regner fortsatt ut tidene.' },
    { id: 'more', title: 'Butikklenker og uten nett', note: '' },
  ];
  const main = document.getElementById('screens');
  main.innerHTML = GROUPS.map(function (g) {
    const frames = S.filter(function (s) { return s.group === g.id; }).map(function (s) {
      return '<figure class="slide"><figcaption><strong>' + s.title + '</strong><span>' + s.note + '</span></figcaption>' +
        '<div class="mk" data-dir="b" data-collection="' + (s.col || 'none') + '" role="img" aria-label="' + s.title + '" inert>' +
        s.render() + '</div></figure>';
    }).join('');
    return '<section class="scr" id="g-' + g.id + '"><div class="pg-wrap scr-head"><h2>' + g.title + '</h2>' +
      (g.note ? '<p>' + g.note + '</p>' : '') + '</div><div class="kv-grid">' + frames + '</div></section>';
  }).join('');
})(window.Mockup);
