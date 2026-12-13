(function () {
  'use strict';

  const ICONS = {
    brand: `<svg viewBox="0 0 28 28" fill="none"><circle cx="14" cy="14" r="11" stroke="currentColor" stroke-width="1.8" stroke-opacity="0.35"/><path d="M14 4.5L21.5 14L14 23.5L6.5 14L14 4.5Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="14" cy="14" r="2.6" fill="currentColor"/></svg>`,

    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>`,

    browser: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="3.8" ry="9"/><path d="M3.5 9.5h17M3.5 14.5h17"/></svg>`,

    arcade: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6.5" width="19" height="11" rx="5.5" fill="currentColor" fill-opacity="0.12"/><path d="M8.5 9.8v4.4M6.3 12h4.4"/><circle cx="15.5" cy="10.8" r="0.9" fill="currentColor" stroke="none"/><circle cx="17.5" cy="13.2" r="0.9" fill="currentColor" stroke="none"/></svg>`,

    apps: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="3.5" width="7" height="7" rx="2" fill="currentColor" fill-opacity="0.14"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2" fill="currentColor" fill-opacity="0.14"/></svg>`,
    store: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="3.5" width="7" height="7" rx="2" fill="currentColor" fill-opacity="0.14"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2" fill="currentColor" fill-opacity="0.14"/></svg>`,

    notes: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4.5" y="3.5" width="15" height="17" rx="2.5" fill="currentColor" fill-opacity="0.1"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4.5"/></svg>`,

    terminal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="15" rx="3" fill="currentColor" fill-opacity="0.1"/><path d="M7.5 9.5l3 2.5-3 2.5"/><path d="M12.5 14.5h4"/></svg>`,

    settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.7l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.7-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.7.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.7 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.7.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.7-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.7v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.4 1z"/></svg>`,

    explorer: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 7.5C3 6.1 4.1 5 5.5 5H9l2 2h7.5C19.9 7 21 8.1 21 9.5v7.5c0 1.4-1.1 2.5-2.5 2.5h-13C4.1 19.5 3 18.4 3 17V7.5z" fill="currentColor" fill-opacity="0.12"/></svg>`,

    calculator: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4.5" y="3" width="15" height="18" rx="2.5" fill="currentColor" fill-opacity="0.1"/><path d="M8 7.5h8" stroke-linecap="round"/><circle cx="8.5" cy="12" r="0.9" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none"/><circle cx="15.5" cy="12" r="0.9" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="0.9" fill="currentColor" stroke="none"/><circle cx="12" cy="15.5" r="0.9" fill="currentColor" stroke="none"/><path d="M15.5 15.5v2" stroke-linecap="round"/></svg>`,

    monitor: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="15" rx="3" fill="currentColor" fill-opacity="0.1"/><path d="M6 13h3.2l2-4.5 2.4 7 1.8-4 1.3 1.5H18"/></svg>`,

    vm: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="19" height="13" rx="2.5" fill="currentColor" fill-opacity="0.12"/><path d="M8 20h8M12 17v3"/><rect x="7" y="7.5" width="10" height="6" rx="1" stroke-opacity="0.75"/></svg>`,

    codeFile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h8l4 4v13a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5v-15.5A1.5 1.5 0 0 1 6 3.5z" fill="currentColor" fill-opacity="0.1"/><path d="M10 12.5l-2 2 2 2M14 12.5l2 2-2 2"/></svg>`,

    htmlFile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h8l4 4v13a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5v-15.5A1.5 1.5 0 0 1 6 3.5z" fill="currentColor" fill-opacity="0.1"/><circle cx="12" cy="14.5" r="3.5"/><path d="M8.5 14.5h7"/></svg>`,

    folderYellow: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 7C3 5.9 3.9 5 5 5h4.2l1.8 1.8H19c1.1 0 2 .9 2 2v8.2c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2V7z" fill="#f59e0b" fill-opacity="0.88"/></svg>`,
    folderBlue: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 7C3 5.9 3.9 5 5 5h4.2l1.8 1.8H19c1.1 0 2 .9 2 2v8.2c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2V7z" fill="#38bdf8" fill-opacity="0.88"/></svg>`,
    folderGreen: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 7C3 5.9 3.9 5 5 5h4.2l1.8 1.8H19c1.1 0 2 .9 2 2v8.2c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2V7z" fill="#34d399" fill-opacity="0.88"/></svg>`,
    folderPurple: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 7C3 5.9 3.9 5 5 5h4.2l1.8 1.8H19c1.1 0 2 .9 2 2v8.2c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2V7z" fill="#a78bfa" fill-opacity="0.88"/></svg>`,

    fileNote: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 3.5h8l4 4v13a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20.5v-15.5A1.5 1.5 0 0 1 6 3.5z" fill="currentColor" fill-opacity="0.1"/><path d="M9 11.5h6M9 15h4"/></svg>`,
    fileLink: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.1"/><path d="M9.5 12a2.5 2.5 0 0 1 2.5-2.5h2M14.5 12a2.5 2.5 0 0 1-2.5 2.5h-2M10 12h4"/></svg>`,
    fileGame: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="7" width="18" height="10" rx="5" fill="currentColor" fill-opacity="0.14"/><path d="M8.5 10v4M6.5 12h4"/><circle cx="15.5" cy="11" r="0.9" fill="currentColor" stroke="none"/><circle cx="17" cy="13" r="0.9" fill="currentColor" stroke="none"/></svg>`,

    dice: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="15" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1" fill="currentColor" stroke="none"/></svg>`,
    sort: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M4 12h7M4 17h4M17 6v12m0 0l-3-3m3 3l3-3"/></svg>`,

    wifi: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 9a13 13 0 0 1 18 0"/><path d="M6.5 12.8a8 8 0 0 1 11 0"/><path d="M10 16.5a3.5 3.5 0 0 1 4 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor" stroke="none"/></svg>`,
    volume: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h4l5-4v13l-5-4H4z" fill="currentColor" fill-opacity="0.15"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>`,
    volumeMuted: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9.5h4l5-4v13l-5-4H4z" fill="currentColor" fill-opacity="0.15"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>`,
    sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>`,
    nightLight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 14a6 6 0 0 1-8-8 6 6 0 1 0 8 8z"/><path d="M16 4v2M19 7h2"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z"/><path d="M9.5 12l1.8 1.8 3.5-3.8" stroke-linecap="round"/></svg>`,
    fullscreen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`,
    power: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3.5v8"/><path d="M6.8 6.5a8 8 0 1 0 10.4 0"/></svg>`,
    user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8.5" r="3.5"/><path d="M5.5 19.5c1.3-3 3.7-4.5 6.5-4.5s5.2 1.5 6.5 4.5"/></svg>`,

    winMin: `<svg viewBox="0 0 12 12"><path d="M2.5 6h7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    winMax: `<svg viewBox="0 0 12 12" fill="none"><rect x="2.3" y="2.3" width="7.4" height="7.4" rx="1.4" stroke="currentColor" stroke-width="1.3"/></svg>`,
    winRestore: `<svg viewBox="0 0 12 12" fill="none"><rect x="2" y="3.8" width="6.2" height="6.2" rx="1.2" stroke="currentColor" stroke-width="1.2"/><path d="M3.8 3.8V2.6a.6.6 0 0 1 .6-.6h5a.6.6 0 0 1 .6.6v5a.6.6 0 0 1-.6.6H8.2" stroke="currentColor" stroke-width="1.2"/></svg>`,
    winClose: `<svg viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
  };

  window.AetherIcons = {
    get(name) {
      return ICONS[name] || ICONS.apps;
    },
    ICONS,
  };
})();
