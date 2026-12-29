(function () {
  // The site's themes are colourways named after teas. Each id (the older
  // fruit names, kept so stored picks and the CSS token blocks still match)
  // is the data-theme value the CSS keys off; `season` is the underlying season the
  // landscape, stickers and dark-mode rules still run on (set as
  // data-season); `scheme` drives color-scheme. bg/fg/strong paint the
  // preview card in the menu.
  const THEMES = [
    { id: 'coconut', label: 'Jasmine', season: 'spring', scheme: 'light', bg: '#fdfcfa', fg: '#636b7b', strong: '#1a1918' },
    { id: 'lemon', label: 'Chamomile', season: 'normal', scheme: 'light', bg: '#fcf6df', fg: '#846e36', strong: '#3e310d' },
    { id: 'lime', label: 'Matcha', season: 'spring', scheme: 'light', bg: '#dae4b9', fg: '#496e37', strong: '#193013' },
    { id: 'peach', label: 'Chai', season: 'autumn', scheme: 'light', bg: '#f6ecdf', fg: '#956444', strong: '#3c2212' },
    { id: 'watermelon', label: 'Hibiscus', season: 'spring', scheme: 'light', bg: '#fae5ea', fg: '#974261', strong: '#69203c' },
    { id: 'mango', label: 'Coffee', season: 'dark', scheme: 'dark', bg: '#2c1a10', fg: '#d1ae8a', strong: '#faefdf' },
    { id: 'blueberry', label: 'Earl Grey', season: 'dark', scheme: 'dark', bg: '#2a3556', fg: '#a9b5e3', strong: '#ffffff' },
    { id: 'plum', label: 'Lavender', season: 'dark', scheme: 'dark', bg: '#3a2e5c', fg: '#b2a6cd', strong: '#ffffff' },
    { id: 'cherry', label: 'Rooibos', season: 'dark', scheme: 'dark', bg: '#6e2a1e', fg: '#d4ae9a', strong: '#fff5ee' },
    { id: 'blackberry', label: 'Black', season: 'dark', scheme: 'dark', bg: '#141213', fg: '#a8a09e', strong: '#f9f6f5' },
  ];

  // Older visitors have a season stored; carry them to the nearest theme.
  const LEGACY_THEMES = { spring: 'coconut', normal: 'lemon', autumn: 'peach', dark: 'blackberry' };

  const THEME_STORAGE_KEY = 'portfolio-theme';

  const SUN_ICON = `<svg class="theme-toggle-sun" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M120,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm72,88a64,64,0,1,1-64-64A64.07,64.07,0,0,1,192,128Zm-16,0a48,48,0,1,0-48,48A48.05,48.05,0,0,0,176,128ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-16-16A8,8,0,0,0,42.34,53.66Zm0,116.68-16,16a8,8,0,0,0,11.32,11.32l16-16a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l16-16a8,8,0,0,0-11.32-11.32l-16,16A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32-11.32ZM48,128a8,8,0,0,0-8-8H16a8,8,0,0,0,0,16H40A8,8,0,0,0,48,128Zm80,80a8,8,0,0,0-8,8v24a8,8,0,0,0,16,0V216A8,8,0,0,0,128,208Zm112-88H216a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Z"></path></svg>`;

  const MOON_ICON = `<svg class="theme-toggle-moon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M233.54,142.23a8,8,0,0,0-8-2,88.08,88.08,0,0,1-109.8-109.8,8,8,0,0,0-10-10,104.84,104.84,0,0,0-52.91,37A104,104,0,0,0,136,224a103.09,103.09,0,0,0,62.52-20.88,104.84,104.84,0,0,0,37-52.91A8,8,0,0,0,233.54,142.23ZM188.9,190.34A88,88,0,0,1,65.66,67.11a89,89,0,0,1,31.4-26A106,106,0,0,0,96,56,104.11,104.11,0,0,0,200,160a106,106,0,0,0,14.92-1.06A89,89,0,0,1,188.9,190.34Z"></path></svg>`;

  // Season icons (Phosphor, regular weight, filled paths on a 256 grid):
  // a flower, a sun, a leaf and a snowflake.
  const SPRING_ICON = `<svg class="theme-toggle-spring" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M210.35,129.36c-.81-.47-1.7-.92-2.62-1.36.92-.44,1.81-.89,2.62-1.36a40,40,0,1,0-40-69.28c-.81.47-1.65,1-2.48,1.59.08-1,.13-2,.13-3a40,40,0,0,0-80,0c0,.94,0,1.94.13,3-.83-.57-1.67-1.12-2.48-1.59a40,40,0,1,0-40,69.28c.81.47,1.7.92,2.62,1.36-.92.44-1.81.89-2.62,1.36a40,40,0,1,0,40,69.28c.81-.47,1.65-1,2.48-1.59-.08,1-.13,2-.13,2.95a40,40,0,0,0,80,0c0-.94-.05-1.94-.13-2.95.83.57,1.67,1.12,2.48,1.59A39.79,39.79,0,0,0,190.29,204a40.43,40.43,0,0,0,10.42-1.38,40,40,0,0,0,9.64-73.28ZM104,128a24,24,0,1,1,24,24A24,24,0,0,1,104,128Zm74.35-56.79a24,24,0,1,1,24,41.57c-6.27,3.63-18.61,6.13-35.16,7.19A40,40,0,0,0,154.53,98.1C163.73,84.28,172.08,74.84,178.35,71.21ZM128,32a24,24,0,0,1,24,24c0,7.24-4,19.19-11.36,34.06a39.81,39.81,0,0,0-25.28,0C108,75.19,104,63.24,104,56A24,24,0,0,1,128,32ZM44.86,80a24,24,0,0,1,32.79-8.79c6.27,3.63,14.62,13.07,23.82,26.89A40,40,0,0,0,88.81,120c-16.55-1.06-28.89-3.56-35.16-7.18A24,24,0,0,1,44.86,80ZM77.65,184.79a24,24,0,1,1-24-41.57c6.27-3.63,18.61-6.13,35.16-7.19a40,40,0,0,0,12.66,21.87C92.27,171.72,83.92,181.16,77.65,184.79ZM128,224a24,24,0,0,1-24-24c0-7.24,4-19.19,11.36-34.06a39.81,39.81,0,0,0,25.28,0C148,180.81,152,192.76,152,200A24,24,0,0,1,128,224Zm83.14-48a24,24,0,0,1-32.79,8.79c-6.27-3.63-14.62-13.07-23.82-26.89A40,40,0,0,0,167.19,136c16.55,1.06,28.89,3.56,35.16,7.18A24,24,0,0,1,211.14,176Z"/></svg>`;

  const AUTUMN_ICON = `<svg class="theme-toggle-autumn" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M223.45,40.07a8,8,0,0,0-7.52-7.52C139.8,28.08,78.82,51,52.82,94a87.09,87.09,0,0,0-12.76,49c.57,15.92,5.21,32,13.79,47.85l-19.51,19.5a8,8,0,0,0,11.32,11.32l19.5-19.51C81,210.73,97.09,215.37,113,215.94q1.67.06,3.33.06A86.93,86.93,0,0,0,162,203.18C205,177.18,227.93,116.21,223.45,40.07ZM153.75,189.5c-22.75,13.78-49.68,14-76.71.77l88.63-88.62a8,8,0,0,0-11.32-11.32L65.73,179c-13.19-27-13-54,.77-76.71,22.09-36.47,74.6-56.44,141.31-54.06C210.2,114.89,190.22,167.41,153.75,189.5Z"/></svg>`;

  const SNOW_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M223.77,150.09a8,8,0,0,1-5.86,9.68l-24.64,6,6.46,24.11a8,8,0,0,1-5.66,9.8A8.25,8.25,0,0,1,192,200a8,8,0,0,1-7.72-5.93l-7.72-28.8L136,141.86v46.83l21.66,21.65a8,8,0,0,1-11.32,11.32L128,203.31l-18.34,18.35a8,8,0,0,1-11.32-11.32L120,188.69V141.86L79.45,165.27l-7.72,28.8A8,8,0,0,1,64,200a8.25,8.25,0,0,1-2.08-.27,8,8,0,0,1-5.66-9.8l6.46-24.11-24.64-6a8,8,0,0,1,3.82-15.54l29.45,7.23L112,128,71.36,104.54l-29.45,7.23A7.85,7.85,0,0,1,40,112a8,8,0,0,1-1.91-15.77l24.64-6L56.27,66.07a8,8,0,0,1,15.46-4.14l7.72,28.8L120,114.14V67.31L98.34,45.66a8,8,0,0,1,11.32-11.32L128,52.69l18.34-18.35a8,8,0,0,1,11.32,11.32L136,67.31v46.83l40.55-23.41,7.72-28.8a8,8,0,0,1,15.46,4.14l-6.46,24.11,24.64,6A8,8,0,0,1,216,112a7.85,7.85,0,0,1-1.91-.23l-29.45-7.23L144,128l40.64,23.46,29.45-7.23A8,8,0,0,1,223.77,150.09Z"/></svg>`;

  const SUN_LINE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M120,40V32a8,8,0,0,1,16,0v8a8,8,0,0,1-16,0Zm72,88a64,64,0,1,1-64-64A64.07,64.07,0,0,1,192,128Zm-16,0a48,48,0,1,0-48,48A48.05,48.05,0,0,0,176,128ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-8-8A8,8,0,0,0,50.34,61.66Zm0,116.68-8,8a8,8,0,0,0,11.32,11.32l8-8a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l8-8a8,8,0,0,0-11.32-11.32l-8,8A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l8,8a8,8,0,0,0,11.32-11.32ZM40,120H32a8,8,0,0,0,0,16h8a8,8,0,0,0,0-16Zm88,88a8,8,0,0,0-8,8v8a8,8,0,0,0,16,0v-8A8,8,0,0,0,128,208Zm96-88h-8a8,8,0,0,0,0,16h8a8,8,0,0,0,0-16Z"/></svg>`;

  // The season icons, shared with main.js (the season burst on project pages).
  window.SEASON_ICONS = { spring: SPRING_ICON, normal: SUN_LINE_ICON, autumn: AUTUMN_ICON, dark: SNOW_ICON };

  const LINKEDIN_ICON = `<svg class="nav-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50" fill="currentColor" aria-hidden="true"><path d="M41,4H9C6.24,4,4,6.24,4,9v32c0,2.76,2.24,5,5,5h32c2.76,0,5-2.24,5-5V9C46,6.24,43.76,4,41,4z M17,20v19h-6V20H17z M11,14.47c0-1.4,1.2-2.47,3-2.47s2.93,1.07,3,2.47c0,1.4-1.12,2.53-3,2.53C12.2,17,11,15.87,11,14.47z M39,39h-6c0,0,0-9.26,0-10 c0-2-1-4-3.5-4.04h-0.08C27,24.96,26,27.02,26,29c0,0.91,0,10,0,10h-6V20h6v2.56c0,0,1.93-2.56,5.81-2.56 c3.97,0,7.19,2.73,7.19,8.26V39z"></path></svg>`;

  const LINKEDIN_URL = 'https://www.linkedin.com/in/richard-byrnes-/';

  const EMAIL = 'richardmarkbyrnes@gmail.com';

  const MAIL_ICON = `<svg class="nav-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48ZM203.43,64,128,133.15,52.57,64ZM216,192H40V74.19l82.59,75.71a8,8,0,0,0,10.82,0L216,74.19V192Z"></path></svg>`;
  // A small external-link arrow, shown on hover at the end of the rows that
  // open another site or a file.
  const EXT_ICON = `<svg class="nav-contact-ext" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h6v6"/><path d="M12 4 4.5 11.5"/></svg>`;
  const CHECK_ICON = `<svg class="nav-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z"/></svg>`;
  // Phosphor "file-text", same set and weight as the mail icon.
  const RESUME_ICON = `<svg class="nav-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z"/></svg>`;

  const NAV_INTRO_KEY = 'portfolio-nav-intro-played';

  function getStoredTheme() {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (LEGACY_THEMES[stored]) return LEGACY_THEMES[stored];
    // Jasmine (white) for anyone who hasn't picked a theme yet.
    return THEMES.some((theme) => theme.id === stored) ? stored : 'coconut';
  }

  // Menu icons, one per season (the sun and moon double as summer and winter).
  const OPTION_ICONS = {
    spring: SPRING_ICON.replace(' class="theme-toggle-spring"', ''),
    normal: SUN_LINE_ICON,
    autumn: AUTUMN_ICON.replace(' class="theme-toggle-autumn"', ''),
    dark: SNOW_ICON,
  };

  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // The theme switcher: the button shows a two-tone chip of the current
  // colourway and opens a glass panel of preview cards, one per theme, each
  // painted in its own colours with a miniature of the hero line (hover on
  // a pointer, click or tap anywhere). Picking one is handled in main.js
  // (site-theme-select), which runs the reveal.
  function renderThemeSwitcher() {
    const current = getStoredTheme();
    return `
      <div class="nav-theme" id="nav-theme">
        <button class="nav-icon-btn nav-label-btn theme-toggle" id="theme-toggle" type="button" aria-label="Change theme" aria-haspopup="dialog" aria-expanded="false" aria-controls="nav-theme-menu">
          <span class="theme-toggle-icons theme-toggle-chip" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <span class="nav-btn-label" id="theme-toggle-label">${(THEMES.find((t) => t.id === current) || THEMES[0]).label}</span>
        </button>
      </div>
    `;
  }

  // The picker itself: a sheet that rises from the foot of the window with
  // the fruit cards in one scrolling row, behind a dimmed backdrop. It lives
  // at the end of <body> so no frame or toolbar stacking gets in its way.
  function renderThemeSheet() {
    const current = getStoredTheme();
    const options = THEMES.map((t, i) => `
          <button class="season-option theme-card${t.id === current ? ' is-active' : ''}" type="button" role="radio" aria-checked="${t.id === current}" aria-label="${t.label}" data-theme-id="${t.id}" style="--i:${i};--card-bg:${t.bg};--card-fg:${t.fg};--card-strong:${t.strong}">
            <span class="theme-card-preview" aria-hidden="true"><i class="theme-card-dot theme-card-dot--strong"></i><i class="theme-card-dot theme-card-dot--strong"></i><i class="theme-card-dot"></i><i class="theme-card-dot"></i></span>
            <span class="theme-card-name" aria-hidden="true">${t.label}</span>
          </button>`).join('');
    return `
      <div class="theme-sheet" id="nav-theme-menu" role="dialog" aria-modal="true" aria-label="Pick a theme" aria-hidden="true">
        <div class="theme-sheet-backdrop" data-theme-sheet-close></div>
        <div class="theme-sheet-panel">
          <span class="theme-sheet-handle" aria-hidden="true"></span>
          <div class="theme-cards nav-theme-menu" role="radiogroup" aria-label="Theme">${options}
          </div>
        </div>
      </div>
    `;
  }

  // Shared by both menus: aria-expanded follows the CSS focus-open state,
  // arrow keys walk the items, Escape closes and hands focus back to the
  // button (and keeps the menu shut until focus leaves the group).
  function wireMenuKeys(wrap, btn, itemSelector, setOpen) {
    const items = () => [...wrap.querySelectorAll(itemSelector)];
    wrap.addEventListener('focusin', () => {
      if (!wrap.classList.contains('is-dismissed')) btn.setAttribute('aria-expanded', 'true');
    });
    wrap.addEventListener('focusout', (event) => {
      if (wrap.contains(event.relatedTarget)) return;
      wrap.classList.remove('is-dismissed');
      if (!wrap.classList.contains('is-open')) btn.setAttribute('aria-expanded', 'false');
    });
    wrap.addEventListener('keydown', (event) => {
      const list = items();
      if (!list.length) return;
      const i = list.indexOf(document.activeElement);
      let next = null;
      if (event.key === 'ArrowDown') next = i < 0 ? list[0] : list[(i + 1) % list.length];
      else if (event.key === 'ArrowUp') next = i < 0 ? list[list.length - 1] : list[(i - 1 + list.length) % list.length];
      else if (event.key === 'Home') next = list[0];
      else if (event.key === 'End') next = list[list.length - 1];
      else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        wrap.classList.add('is-dismissed');
        btn.setAttribute('aria-expanded', 'false');
        btn.focus();
        return;
      }
      if (!next) return;
      event.preventDefault();
      wrap.classList.remove('is-dismissed');
      next.focus();
    });
  }

  // The theme button opens the sheet; it closes on a tap on the backdrop
  // or Escape. Arrow keys walk the cards and
  // Tab stays inside the sheet while it's open.
  function initThemeMenu() {
    const wrap = document.getElementById('nav-theme');
    const btn = document.getElementById('theme-toggle');
    if (!wrap || !btn) return;
    document.body.insertAdjacentHTML('beforeend', renderThemeSheet());
    const sheet = document.getElementById('nav-theme-menu');
    if (!sheet) return;
    const cards = () => [...sheet.querySelectorAll('.season-option')];
    const isOpen = () => sheet.classList.contains('is-open');

    const setOpen = (open, { focus = true } = {}) => {
      if (open === isOpen()) return;
      sheet.classList.toggle('is-open', open);
      sheet.setAttribute('aria-hidden', String(!open));
      wrap.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('theme-sheet-open', open);
      if (open) {
        const active = sheet.querySelector('.season-option.is-active') || cards()[0];
        if (active) {
          active.scrollIntoView({ inline: 'center', block: 'nearest' });
          if (focus) active.focus({ preventScroll: true });
        }
      } else if (focus) {
        btn.focus();
      }
    };

    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      setOpen(!isOpen(), { focus: event.detail === 0 });
    });

    sheet.querySelectorAll('[data-theme-sheet-close]').forEach((el) => {
      el.addEventListener('click', () => setOpen(false));
    });

    cards().forEach((opt) => {
      opt.addEventListener('click', (event) => {
        event.stopPropagation();
        cards().forEach((o) => {
          const on = o === opt;
          o.classList.toggle('is-active', on);
          o.setAttribute('aria-checked', String(on));
        });
        // The reveal blooms out from the card that was picked.
        document.dispatchEvent(new CustomEvent('site-theme-select', { detail: { id: opt.dataset.themeId, origin: opt } }));
        // The tray stays up after a pick, so themes can be tried in turn;
        // it closes on the backdrop or Escape.
      });
    });

    sheet.addEventListener('keydown', (event) => {
      const list = cards();
      const i = list.indexOf(document.activeElement);
      let next = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = i < 0 ? list[0] : list[(i + 1) % list.length];
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = i < 0 ? list[list.length - 1] : list[(i - 1 + list.length) % list.length];
      else if (event.key === 'Home') next = list[0];
      else if (event.key === 'End') next = list[list.length - 1];
      else if (event.key === 'Tab') {
        const focusable = [...sheet.querySelectorAll('button')];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        return;
      }
      if (!next) return;
      event.preventDefault();
      next.focus({ preventScroll: true });
      next.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen()) {
        event.stopPropagation();
        setOpen(false);
      }
    });
  }

  function initNavIntro() {
    if (sessionStorage.getItem(NAV_INTRO_KEY) || prefersReducedMotion()) return;

    sessionStorage.setItem(NAV_INTRO_KEY, '1');

    const primary = document.querySelector('.nav-primary');
    if (primary) primary.classList.add('nav-intro');
  }

  // Contact: an envelope that opens a small glass menu with LinkedIn and
  // email. Hover opens it on a pointer; a click or tap toggles it everywhere
  // else (and for keyboards), closing on Escape or a click outside.
  function renderContact() {
    return `
      <div class="nav-contact" id="nav-contact">
        <button class="nav-icon-btn nav-label-btn nav-contact-btn" id="nav-contact-btn" type="button" aria-label="Contact" aria-haspopup="true" aria-expanded="false" aria-controls="nav-contact-menu">
          ${MAIL_ICON}<span class="nav-btn-label">Contact</span>
        </button>
        <div class="nav-contact-menu" id="nav-contact-menu">
          <div class="nav-contact-panel">
            <div class="nav-contact-header">
              <img class="nav-contact-avatar" src="/images/avatar-little-richard.png?v=1" width="96" height="96" alt="">
              <span>Richard Byrnes</span>
            </div>
            <span class="nav-contact-divider" aria-hidden="true"></span>
            <a class="nav-contact-item" href="${LINKEDIN_URL}" target="_blank" rel="noopener noreferrer">
              ${LINKEDIN_ICON}<span>LinkedIn</span>${EXT_ICON}
            </a>
            <a class="nav-contact-item" href="/Richard-Byrnes-Resume.pdf" target="_blank" rel="noopener" aria-label="Resume (PDF, opens in a new tab)">
              ${RESUME_ICON}<span>Resume</span>${EXT_ICON}
            </a>
            <a class="nav-contact-item nav-contact-email" href="mailto:${EMAIL}" aria-label="Email me at ${EMAIL}">
              <span class="nav-contact-email-icon">${MAIL_ICON}${CHECK_ICON}</span><span class="nav-contact-email-label" aria-live="polite">Email me</span>
            </a>
          </div>
        </div>
      </div>
    `;
  }

  function initContact() {
    const wrap = document.getElementById('nav-contact');
    const btn = document.getElementById('nav-contact-btn');
    if (!wrap || !btn) return;
    const menu = wrap.querySelector('.nav-contact-menu');
    // The menu opens to the right of the button; when that would run past
    // the window's edge it is slid back left just enough to stay inside
    // (CSS reads --contact-shift). Measured whenever it is about to show.
    const EDGE = 12;
    const OVERHANG = 6; // the menu's left: -6px
    const fitMenu = () => {
      if (!menu) return;
      const left = wrap.getBoundingClientRect().left - OVERHANG;
      const overflow = left + menu.offsetWidth - (window.innerWidth - EDGE);
      wrap.style.setProperty('--contact-shift', `${overflow > 0 ? -overflow : 0}px`);
    };
    const setOpen = (open) => {
      if (open) fitMenu();
      wrap.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    };
    wrap.addEventListener('pointerenter', fitMenu);
    wrap.addEventListener('focusin', fitMenu);
    window.addEventListener('resize', fitMenu);
    fitMenu();
    wireMenuKeys(wrap, btn, '.nav-contact-item', setOpen);
    // With a mouse the menu is hover-only: a click doesn't latch it open
    // (and the button gives up focus, or :focus would hold it). Keyboard
    // presses (detail 0) and touch screens still toggle it.
    const hoverOnly = window.matchMedia('(hover: hover) and (pointer: fine)');
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      if (hoverOnly.matches && event.detail > 0) {
        btn.blur();
        return;
      }
      setOpen(!wrap.classList.contains('is-open'));
    });
    document.addEventListener('click', (event) => {
      if (!wrap.contains(event.target)) setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && wrap.classList.contains('is-open')) {
        event.stopPropagation();
        setOpen(false);
        btn.focus();
      }
    });
    // "Email me" copies the address as well as following the mailto:, so it
    // still does something for visitors with no mail app set up. The label
    // and icon (envelope to tick, CSS does the swap) confirm the copy for a
    // couple of seconds.
    const email = wrap.querySelector('.nav-contact-email');
    const emailLabel = email && email.querySelector('.nav-contact-email-label');
    let labelTimer;
    if (email && emailLabel) {
      email.addEventListener('click', () => {
        const copy = navigator.clipboard && navigator.clipboard.writeText
          ? navigator.clipboard.writeText(EMAIL)
          : Promise.reject();
        copy.then(() => {
          email.classList.add('is-copied');
          emailLabel.textContent = 'Email copied';
          clearTimeout(labelTimer);
          labelTimer = setTimeout(() => {
            email.classList.remove('is-copied');
            emailLabel.textContent = 'Email me';
          }, 2000);
        }).catch(() => { /* clipboard blocked: the mailto: still runs */ });
      });
    }

    // Hover state mirrors into aria-expanded for assistive tech.
    if (window.matchMedia('(hover: hover)').matches) {
      wrap.addEventListener('pointerenter', () => btn.setAttribute('aria-expanded', 'true'));
      wrap.addEventListener('pointerleave', () => {
        if (!wrap.classList.contains('is-open')) btn.setAttribute('aria-expanded', 'false');
      });
    }
  }

  // Project pages: a hamburger that opens the project details panel
  // (built and driven in project-nav.js).
  const MENU_ICON = `<svg class="nav-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128ZM40,72H216a8,8,0,0,0,0-16H40a8,8,0,0,0,0,16ZM216,184H40a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16Z"/></svg>`;
  function renderDetailsButton() {
    if (document.body.dataset.page !== 'project') return '';
    // Its own little toolbar to the right of the main one, so Season and
    // Contact keep exactly the shape and step they have on the home page.
    return `
      <div class="nav-primary nav-details">
        <div class="nav-inner">
          <button class="nav-icon-btn nav-details-btn" id="nav-details-btn" type="button" aria-label="Project details" aria-haspopup="dialog" aria-expanded="false" aria-controls="pc-details">${MENU_ICON}</button>
        </div>
      </div>
    `;
  }

  function renderNav() {
    const navRoot = document.getElementById('site-nav');
    if (!navRoot) return;

    navRoot.innerHTML = `
      <div class="nav-primary">
        <div class="nav-inner">
          ${renderThemeSwitcher()}
          <span class="nav-divider" aria-hidden="true"></span>
          ${renderContact()}
        </div>
      </div>
    `;
  }

  window.SiteNav = {
    THEMES,
    THEME_STORAGE_KEY,
    getStoredTheme,
    getTheme: (id) => THEMES.find((t) => t.id === id) || THEMES[0],
    renderNav,
  };

  renderNav();
  initThemeMenu();
  initContact();
  initNavIntro();
})();

// Edge blurs: a lens-like colour split on the outermost band. One SVG filter
// (red pulled left, blue pulled right, lightly softened) is appended to the
// page and applied as a backdrop-filter by a run of shallow layers on each
// blur stack. Chrome drops url() backdrop filters under a mask or clip, so
// the fade is built from steps instead: the layers overlap at the frame
// edge, where the split compounds, and thin out (in count and opacity)
// towards the content. Browsers without
// url() backdrop filters (Safari) ignore them and keep the plain blur;
// lite mode skips it entirely.
(() => {
  // nav.js loads in <head>, before the stacks exist: wait for the DOM.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addFrameChroma, { once: true });
  } else {
    addFrameChroma();
  }
})();
function addFrameChroma() {
  if (document.documentElement.classList.contains('lite')) return;
  const stacks = document.querySelectorAll('.progressive-blur');
  if (!stacks.length) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  svg.innerHTML = `<filter id="frame-chroma" color-interpolation-filters="sRGB" x="-5%" y="-5%" width="110%" height="110%">
    <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
    <feOffset in="r" dx="-0.8" dy="0" result="ro"/>
    <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
    <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
    <feOffset in="b" dx="0.8" dy="0" result="bo"/>
    <feComposite in="ro" in2="g" operator="arithmetic" k2="1" k3="1" result="rg"/>
    <feComposite in="rg" in2="bo" operator="arithmetic" k2="1" k3="1" result="rgb"/>
    <feGaussianBlur in="rgb" stdDeviation="0.3"/>
  </filter>`;
  document.body.appendChild(svg);
  // Eight shallow passes, 200px down to 60px tall, each a 0.8px split and
  // the taller (innermost-reaching) ones fainter, so the fringe ramps in
  // smoothly from the content instead of starting at a hard line.
  stacks.forEach((stack) => {
    const n = 8;
    for (let i = 0; i < n; i += 1) {
      const layer = document.createElement('div');
      layer.className = 'layer blur-chroma';
      layer.style.setProperty('--h', (200 - i * 20) + 'px');
      layer.style.opacity = String(0.3 + (0.7 * i) / (n - 1));
      stack.appendChild(layer);
    }
  });
}
