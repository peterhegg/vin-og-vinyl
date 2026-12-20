// One stroke icon family, drawn for these mockups. 24 x 24 grid, 1.75 stroke,
// round caps and joins (set in mockup.css). No emoji, no text glyphs.
(function (M) {
  const DOT = 'fill="currentColor" stroke="none"';
  const PATHS = {
    wine: '<path d="M7.5 3h9l-.6 5.3a3.9 3.9 0 0 1-7.8 0z"/><path d="M12 12.2V20.5"/><path d="M8.5 20.5h7"/>',
    vinyl: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r=".6" ' + DOT + '/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    more: '<circle cx="5" cy="12" r="1.5" ' + DOT + '/><circle cx="12" cy="12" r="1.5" ' + DOT + '/><circle cx="19" cy="12" r="1.5" ' + DOT + '/>',
    kebab: '<circle cx="12" cy="5" r="1.5" ' + DOT + '/><circle cx="12" cy="12" r="1.5" ' + DOT + '/><circle cx="12" cy="19" r="1.5" ' + DOT + '/>',
    back: '<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    filter: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.25"/><circle cx="8" cy="17" r="2.25"/>',
    sort: '<path d="M7 5v14"/><path d="M4 16l3 3 3-3"/><path d="M17 19V5"/><path d="M14 8l3-3 3 3"/>',
    barcode: '<path d="M4 6v12M7.5 6v12M11 6v12M13.5 6v12M17 6v12M20 6v12"/>',
    camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" ' + DOT + '/><circle cx="4.5" cy="12" r="1" ' + DOT + '/><circle cx="4.5" cy="18" r="1" ' + DOT + '/>',
    chevronRight: '<path d="M9 6l6 6-6 6"/>',
    chevronDown: '<path d="M6 9l6 6 6-6"/>',
    offline: '<path d="M7 18.5a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17.1 10a4.25 4.25 0 0 1 .4 8.5z"/><path d="M4 4l16 16"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V13"/><circle cx="12" cy="16.4" r=".9" ' + DOT + '/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.8 2.8L16 9.5"/>',
    download: '<path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
    upload: '<path d="M12 15V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M5 19.5h14"/>',
    trash: '<path d="M5 7h14"/><path d="M10 7V4.5h4V7"/><path d="M7 7l1 12.5h8L17 7"/><path d="M10.5 11v5M13.5 11v5"/>',
    flash: '<path d="M13 3L6 13.5h5L10 21l7.5-11h-5z"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
    contrast: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".9" ' + DOT + '/>',
    bottle: '<path d="M10 3h4v4.5c0 1.2 2 2 2 4.5v8a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-8c0-2.5 2-3.3 2-4.5z"/><path d="M8 13.5h8"/>',
  };

  M.icon = function (name, extraClass) {
    const cls = extraClass ? 'ic ' + extraClass : 'ic';
    return '<svg class="' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + PATHS[name] + '</svg>';
  };
})((window.Mockup = window.Mockup || {}));
