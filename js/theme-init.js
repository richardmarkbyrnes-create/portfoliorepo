(function () {
  var THEME_KEY = 'portfolio-theme';
  // Mirrors THEMES in nav.js: page colour and the season each fruit runs
  // on (the landscape, stickers and dark-mode rules key off data-season).
  var FRUITS = {
    coconut: { bg: '#ffffff', season: 'spring' },
    lemon: { bg: '#fcf6df', season: 'normal' },
    lime: { bg: '#dae4b9', season: 'spring' },
    peach: { bg: '#f6ecdf', season: 'autumn' },
    watermelon: { bg: '#fae5ea', season: 'spring' },
    mango: { bg: '#2c1a10', season: 'dark' },
    blueberry: { bg: '#1e2f80', season: 'dark' },
    plum: { bg: '#2a1b3d', season: 'dark' },
    cherry: { bg: '#5a1a2e', season: 'dark' },
    blackberry: { bg: '#141216', season: 'dark' },
  };
  var LEGACY = { spring: 'coconut', normal: 'lemon', autumn: 'peach', dark: 'blackberry' };

  function applyStoredTheme() {
    var stored = localStorage.getItem(THEME_KEY);
    var theme = LEGACY[stored] || (FRUITS[stored] ? stored : 'coconut');
    var root = document.documentElement;
    var fruit = FRUITS[theme];

    root.setAttribute('data-theme', theme);
    root.setAttribute('data-season', fruit.season);
    root.style.backgroundColor = fruit.bg;
    root.style.colorScheme = fruit.season === 'dark' ? 'dark' : 'light';
  }

  applyStoredTheme();

  // Lite mode: the site leans on backdrop blurs, blend modes, a drawn
  // cursor and a scroll easer, which Windows laptops on integrated graphics
  // (and anything with few cores or little memory) render as lag. Decided
  // here, before first paint, from the signals the browser gives: core
  // count, memory, platform and pixel density. ?lite=1 / ?lite=0 pins it
  // for testing (remembered until the other is passed).
  (function markLite() {
    try {
      var root = document.documentElement;
      var q = new URLSearchParams(location.search).get('lite');
      if (q === '1' || q === '0') localStorage.setItem('portfolio-lite', q);
      var stored = localStorage.getItem('portfolio-lite');
      var lite;
      if (stored === '1' || stored === '0') {
        lite = stored === '1';
      } else {
        var ua = navigator.userAgent || '';
        var plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
        var windows = /^Win/i.test(plat) || /Windows/i.test(ua);
        var cores = navigator.hardwareConcurrency || 8;
        var mem = navigator.deviceMemory || 8;
        var dpr = window.devicePixelRatio || 1;
        lite = cores <= 4 || mem <= 4 || (windows && (dpr <= 1.5 || cores <= 8));
      }
      if (lite) root.classList.add('lite');
      window.__siteLite = !!lite;
    } catch (err) { /* storage or UA blocked: full mode */ }
  })();

  // The drawn cursor (magnet-cursor.js) hides the native one; flag it here
  // in the head so the native pointer never flashes between pages. Lite
  // mode keeps the native pointer: a drawn one is only ever a frame behind.
  if (!window.__siteLite && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.documentElement.classList.add('has-site-cursor');
    // A throwaway layer over the whole page from the very first paint, so
    // the first thing under the pointer already has `cursor: none`: the
    // browser otherwise keeps its own arrow from the last page until the
    // mouse moves. magnet-cursor.js lifts it once it has drawn its cursor.
    var veil = document.createElement('div');
    veil.id = 'cursor-veil';
    veil.style.cssText = 'position:fixed;inset:0;z-index:2147483647;cursor:none;background:transparent;pointer-events:auto;';
    document.documentElement.appendChild(veil);
    // If the cursor script never arrives (blocked, failed, slow), give the
    // native pointer back rather than leaving the page with no cursor.
    setTimeout(function () {
      if (window.__siteCursorReady) return;
      document.documentElement.classList.remove('has-site-cursor');
      var v = document.getElementById('cursor-veil');
      if (v) v.remove();
    }, 2000);
  }

  // The hero's muted-word settle is a first-impression flourish, so it runs once
  // per session — not every time you come back to the homepage from a project.
  // Flagged here in the head so the class lands before first paint and the words
  // don't flash. Only the homepage consumes the flag; landing on a project page
  // first shouldn't spend it.
  var HERO_INTRO_KEY = 'portfolio-hero-intro-played';

  function markHeroIntro() {
    var path = window.location.pathname;
    if (path !== '/' && !/\/index\.html$/.test(path)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    try {
      if (sessionStorage.getItem(HERO_INTRO_KEY)) return;
      sessionStorage.setItem(HERO_INTRO_KEY, '1');
    } catch (err) {
      return; // private mode with storage blocked — skip the flourish
    }

    document.documentElement.classList.add('hero-intro');
  }

  markHeroIntro();

  // The arriving half of the page transition. Set here, in the head before first
  // paint, or the page flashes in sharp and then animates.
  //
  // Every load gets it. It used to be gated on a flag written as a page faded
  // out, which meant the entrance only played if you arrived by a link the
  // script had intercepted — a reload, a pasted URL, a back button or any link
  // that slipped past it all cut straight in, and the site felt inconsistent
  // depending on how you got somewhere. Every page rises the same way,
  // whichever direction you arrived from.
  //
  // The entrance starts paused (page-entering-hold) and is released once the
  // page has really painted. A CSS animation's clock starts the moment styles
  // are first worked out — before the scripts at the end of <body> have run,
  // and while Chrome is still showing the previous page. Left running, most of
  // the half-second rise had played out unseen by the time the page appeared,
  // so arriving from another page read as a blank pause and then a snap.
  function markPageEntering() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var root = document.documentElement;
    root.classList.add('page-entering', 'page-entering-hold');

    var released = false;
    function release() {
      if (released) return;
      released = true;
      root.classList.remove('page-entering-hold');
      document.dispatchEvent(new Event('page-entering-go'));
    }
    // Arriving by the card-to-hero handoff: the in-page entrances wait until
    // that transition has finished, so the morph runs on a quiet main thread
    // and nothing else moves under it.
    if (root.classList.contains('hero-handoff') && 'onpagereveal' in window) {
      window.addEventListener('pagereveal', function (event) {
        if (event.viewTransition) {
          event.viewTransition.finished.then(release, release);
        } else {
          requestAnimationFrame(function () { requestAnimationFrame(release); });
        }
      }, { once: true });
      setTimeout(release, 2500);
      return;
    }
    // Two frames after the DOM is in: the first frame paints the page at its
    // starting pose, the second starts the move from there.
    document.addEventListener('DOMContentLoaded', function () {
      requestAnimationFrame(function () { requestAnimationFrame(release); });
    });
    // Backstop, so the page can never be left waiting.
    setTimeout(release, 1500);
  }

  // Arriving from a Selected work card: the hero carries the same
  // view-transition name as the card's thumbnail and skips its own entrance,
  // so the browser can morph one into the other.
  (function markHeroHandoff() {
    try {
      if (sessionStorage.getItem('portfolio-hero-handoff')) {
        sessionStorage.removeItem('portfolio-hero-handoff');
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('hero-handoff');
      }
    } catch (err) { /* storage blocked */ }
  })();

  markPageEntering();

  // The frame's settle-in from the screen edges is a first-arrival moment:
  // it plays on a fresh load or refresh, not when moving between home and a
  // project within the site (project-nav.js flags those departures).
  (function markFrameSettled() {
    try {
      var root = document.documentElement;
      var fromHome = sessionStorage.getItem('portfolio-from-home');
      var fromProject = sessionStorage.getItem('portfolio-project-leave');
      var hop = sessionStorage.getItem('portfolio-project-hop');
      if (fromHome || fromProject || hop) root.classList.add('frame-settled');
      // Between home and a project the frame changes width (800 vs 880): the
      // arriving page starts at the other page's width and eases to its own.
      var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduce && fromHome) root.classList.add('frame-from-home');
      if (!reduce && fromProject) root.classList.add('frame-from-project');
    } catch (err) { /* storage blocked */ }
  })();

  // The corner controls move between home and a project: the close button
  // only exists on project pages, and the toolbar sits further left there to
  // make room for it. Flagged by project-nav.js on the way out and read here,
  // before first paint, so the arriving page can slide them across instead of
  // dropping them in.
  function markCornerHandoff() {
    try {
      var root = document.documentElement;
      if (sessionStorage.getItem('portfolio-from-home')) {
        sessionStorage.removeItem('portfolio-from-home');
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) root.classList.add('from-home');
      }
      // Arriving from another project: the corner controls stay where they were.
      if (sessionStorage.getItem('portfolio-project-hop')) {
        sessionStorage.removeItem('portfolio-project-hop');
        root.classList.add('project-hop');
      }
      // project-nav.js spends this one itself (initHomeReturn); only read it.
      if (sessionStorage.getItem('portfolio-project-leave')) root.classList.add('from-project');
    } catch (err) {
      // storage blocked — the controls just arrive the usual way
    }
  }

  markCornerHandoff();


  // The line-art illustration draws itself in once per session. Unlike the hero
  // flourish this one sits below the fold, so the flag can't be spent here on
  // load — main.js writes it only when the illustration actually scrolls into
  // view and plays. All that happens here is reading it, early enough that the
  // finished state is what gets painted.
  var LINE_ART_KEY = 'portfolio-line-art-played';

  function markLineArtSeen() {
    var path = window.location.pathname;
    if (path !== '/' && !/\/index\.html$/.test(path)) return;

    try {
      if (!sessionStorage.getItem(LINE_ART_KEY)) return;
    } catch (err) {
      return; // storage blocked — let it animate
    }

    document.documentElement.classList.add('line-art-seen');
  }

  markLineArtSeen();

  // (The site has no sound; a mute flag left by older versions is cleared.)
  try { localStorage.removeItem('portfolio-volume-muted'); } catch (err) { /* storage blocked */ }

  // When a page is restored from the back/forward cache (e.g. navigating with
  // the arrow keys / browser back), scripts don't re-run, so a theme changed on
  // another page would appear to revert. Re-apply the stored theme on restore.
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) applyStoredTheme();
  });
})();
