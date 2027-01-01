const { THEMES, THEME_STORAGE_KEY, getStoredTheme, getTheme } = window.SiteNav;

function applyTheme(themeId) {
  const theme = getTheme(themeId);
  themeId = theme.id;
  // The fruit picks the colour tokens; its season drives the landscape,
  // stickers and the dark-mode rules.
  document.documentElement.setAttribute('data-theme', themeId);
  document.documentElement.setAttribute('data-season', theme.season);
  localStorage.setItem(THEME_STORAGE_KEY, themeId);

  document.querySelectorAll('.theme-option, .season-option, .pc-menu-swatch').forEach((button) => {
    // Menu options carry data-theme-id: a bare data-theme would pick up that
    // theme's colours from the CSS.
    const isActive = (button.dataset.themeId || button.dataset.theme) === themeId;
    button.classList.toggle('is-active', isActive);
    const role = button.getAttribute('role');
    button.setAttribute(role === 'menuitemradio' || role === 'radio' ? 'aria-checked' : 'aria-selected', isActive ? 'true' : 'false');
  });
  // The season's name beside the toggle icon, retyped: the old name is
  // deleted a character at a time, then the new one typed in.
  const label = document.getElementById('theme-toggle-label');
  const match = THEMES.find((theme) => theme.id === themeId);
  if (label && match) retypeLabel(label, match.label);
  document.documentElement.style.colorScheme = theme.scheme === 'dark' ? 'dark' : 'light';
  // The head script pins the page colour inline before first paint; keep it
  // in step with the theme, or the old colour shows past the end of the page.
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (bg) document.documentElement.style.backgroundColor = bg;

  updateFooterTheme();
}

// Types a new word into the label the way a cursor would: backspace the
// current one, then type the next, with a little unevenness to the keys.
// A fresh call part-way through takes over from wherever the last got to.
let retypeToken = 0;
function retypeLabel(label, next) {
  if (label.textContent === next) return;
  if (prefersReducedMotion()) { label.textContent = next; return; }
  const token = ++retypeToken;
  label.classList.add('is-typing');
  const step = (fn, ms) => setTimeout(() => { if (token === retypeToken) fn(); }, ms);
  const erase = () => {
    const cur = label.textContent;
    if (cur.length) {
      label.textContent = cur.slice(0, -1);
      step(erase, 28 + Math.random() * 22);
    } else {
      step(() => type(0), 120);
    }
  };
  const type = (i) => {
    if (i < next.length) {
      label.textContent = next.slice(0, i + 1);
      step(() => type(i + 1), 48 + Math.random() * 40);
    } else {
      step(() => label.classList.remove('is-typing'), 350);
    }
  };
  erase();
}

function cycleTheme() {
  const currentIndex = THEMES.findIndex((theme) => theme.id === getStoredTheme());
  const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % THEMES.length;
  applyTheme(THEMES[nextIndex].id);
}

// The new theme blooms out as a circle from the theme toggle in the top-right
// corner, the same reveal the hobby photos used for their colour. A view transition snapshots
// the old page; the live new page is clipped to a growing circle over it.
function cycleThemeWithReveal(origin) {
  const currentIndex = THEMES.findIndex((theme) => theme.id === getStoredTheme());
  const next = THEMES[currentIndex === -1 ? 0 : (currentIndex + 1) % THEMES.length].id;
  setThemeWithReveal(next, origin);
}

function setThemeWithReveal(themeId, origin) {
  if (themeId === getStoredTheme()) return;
  const change = () => applyTheme(themeId);
  // With text highlighted, switch without the reveal: Chrome's view
  // transition crashes the tab when a selection's ::selection colours (which
  // follow the theme) change mid-transition, on the second switch or so.
  const sel = window.getSelection && window.getSelection();
  const hasSelection = !!sel && !sel.isCollapsed && sel.toString().trim() !== '';
  if (!document.startViewTransition || !origin || prefersReducedMotion() || hasSelection) {
    // No reveal: still switch with every transition suppressed (the same
    // class the reveal uses), flush, and lift the lid a frame later, so the
    // page's colour transitions don't all fire at once and smear.
    const html = document.documentElement;
    html.classList.add('is-theme-reveal');
    change();
    void document.body.offsetHeight;
    requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove('is-theme-reveal')));
    return;
  }

  // Blooms out from the control that triggered it: the picked card in the
  // theme tray, or the toolbar button for a keyboard cycle.
  const r = origin.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  // Far enough to reach the farthest corner of the viewport.
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  const root = document.documentElement;
  // A full-window layer with its own view-transition name: during the reveal
  // its "new" snapshot is painted in the incoming season's edge colour and
  // masked to a soft ring that rides the bloom's feathered edge (CSS), so the
  // new theme arrives with a tinted leading edge.
  let ring = document.getElementById('theme-reveal-ring');
  if (!ring) {
    ring = document.createElement('div');
    ring.id = 'theme-reveal-ring';
    ring.className = 'theme-reveal-ring';
    ring.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ring);
  }
  root.classList.add('is-theme-reveal');
  const transition = document.startViewTransition(change);
  transition.ready.then(() => {
    // A soft-edged circle: a radial-gradient mask, solid to half its radius
    // then fading out, grown by animating mask-size around its origin. Sized so
    // the solid core alone covers the farthest corner by the end. A wide
    // feather and an even ease (no burst at the start, no long crawl at the
    // end) keep the bloom smooth.
    const SOLID = 0.5;
    const size = (2 * radius) / SOLID;
    const at = (s) => ({
      maskSize: `${s}px ${s}px`,
      maskPosition: `${x - s / 2}px ${y - s / 2}px`,
      webkitMaskSize: `${s}px ${s}px`,
      webkitMaskPosition: `${x - s / 2}px ${y - s / 2}px`,
    });
    const timing = {
      duration: 1100,
      fill: 'forwards',
      easing: 'cubic-bezier(0.45, 0.05, 0.25, 1)',
    };
    root.animate([at(0), at(size)], { ...timing, pseudoElement: '::view-transition-new(root)' });
    // The ring grows with the circle and thins out as it goes, so the colour
    // is strongest while the bloom is small and gone by the time it lands.
    root.animate(
      [{ ...at(0), opacity: 0.6 }, { ...at(size * 0.6), opacity: 0.4, offset: 0.6 }, { ...at(size), opacity: 0 }],
      { ...timing, pseudoElement: '::view-transition-new(theme-ring)' },
    );
  });
  transition.finished.finally(() => root.classList.remove('is-theme-reveal'));
}

function initThemeSwitcher() {
  applyTheme(getStoredTheme());

  const toggle = document.getElementById('theme-toggle');
  if (!toggle) return;

  // The toggle opens the season menu (nav.js); a pick arrives here.
  // A quiet live region announces the pick for screen readers (the retyped
  // button label isn't live).
  let status = document.getElementById('season-status');
  if (!status) {
    status = document.createElement('div');
    status.id = 'season-status';
    status.className = 'visually-hidden';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    document.body.appendChild(status);
  }
  document.addEventListener('site-theme-select', (event) => {
    const { id, origin } = event.detail || {};
    if (!id || id === getStoredTheme()) return;
    setThemeWithReveal(id, origin || toggle);
    playTapAnimation(toggle.querySelector('.theme-toggle-icons'), 'is-tapped');
    const season = (window.SiteNav?.THEMES || []).find((t) => t.id === id);
    status.textContent = '';
    setTimeout(() => { status.textContent = `Theme: ${season ? season.label : id}`; }, 50);
  });
}


function playTapAnimation(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  // force reflow so the animation restarts on rapid re-clicks
  void el.offsetWidth;
  el.classList.add(cls);
  el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
}

// Home project rows: each carries its project's intro line under the title
// (from projects.js, so it isn't repeated in the markup), and the row under
// the pointer is "active" — stepped in, the others faded back, its preview
// up. CSS does the motion off .is-active on the rows and .is-hovering on the
// list.
//
// Only real pointer movement picks the row, and only a row under the
// pointer — one a click would open — is ever active. Others
// (the preview) follow the 'work-row-active' event rather than
// mouseenter.
// Leaving the list lets go almost at once: the gaps between rows are inside
// the list, so there's nothing to bridge — just a frame or two of grace for
// a pointer that clips the edge and comes straight back.
const ROW_LEAVE_DELAY = 40;

function initProjectRowDetails() {
  const projects = window.PROJECTS || {};
  const list = document.querySelector('.work-column--interactive .work-list');
  if (!list) return;
  const rows = [...list.querySelectorAll('.work-row-main[data-project]')];

  rows.forEach((row) => {
    const project = projects[row.dataset.project];
    if (!project || !project.intro || row.querySelector('.work-row-desc')) return;
    const desc = document.createElement('span');
    desc.className = 'work-row-desc';
    // The line on what the project was (the row's long title, hidden in
    // favour of the project's name) opens the description, set like the
    // rest of it.
    // A card carries its own short blurb (two lines in the grid); rows
    // elsewhere open with the long title and run on into the intro.
    if (row.dataset.blurb) {
      desc.append(row.dataset.blurb);
    } else {
      const long = row.querySelector('.work-title-long');
      const lead = long ? long.textContent.trim() : '';
      desc.append(lead ? `${lead.replace(/[.]?$/, '.')} ${project.intro}` : project.intro);
    }
    row.append(desc);
  });

  let active = null;
  let leaveTimer = 0;

  function setActive(row) {
    if (row === active) return;
    if (active) active.classList.remove('is-active');
    active = row;
    if (row) row.classList.add('is-active');
    list.classList.toggle('is-hovering', !!row);
    document.dispatchEvent(new CustomEvent('work-row-active', { detail: { row } }));
  }

  list.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(leaveTimer);
    const row = event.target.closest('.work-row-main[data-project]');
    // Only a row you could click is active. The links fill each row from
    // rule to rule (CSS), so there are no gaps to bridge between them;
    // anywhere else in the list lets go, as leaving it does.
    if (row) setActive(row);
    else leaveTimer = setTimeout(() => setActive(null), ROW_LEAVE_DELAY);
  });

  list.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => setActive(null), ROW_LEAVE_DELAY);
  });

  list.addEventListener('focusin', (event) => {
    const row = event.target.closest('.work-row-main[data-project]');
    if (!row || !row.matches(':focus-visible')) return;
    clearTimeout(leaveTimer);
    setActive(row);
  });

  list.addEventListener('focusout', (event) => {
    if (!list.contains(event.relatedTarget)) setActive(null);
  });
}

const SMOOTH_SCROLL_MS = 2800;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function easeOutQuart(progress) {
  return 1 - Math.pow(1 - progress, 4);
}

function smoothScrollToY(targetY, duration = SMOOTH_SCROLL_MS) {
  if (prefersReducedMotion()) {
    window.scrollTo(0, targetY);
    return;
  }

  const startY = window.scrollY;
  const distance = targetY - startY;
  if (Math.abs(distance) < 1) return;

  const startTime = performance.now();

  function step(currentTime) {
    const progress = Math.min((currentTime - startTime) / duration, 1);
    const eased = easeOutQuart(progress);
    window.scrollTo(0, startY + distance * eased);
    if (progress < 1) requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

function smoothScrollToElement(element, duration = SMOOTH_SCROLL_MS) {
  const scrollPaddingTop = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const targetY = element.getBoundingClientRect().top + window.scrollY - scrollPaddingTop;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  smoothScrollToY(Math.max(0, Math.min(targetY, maxScroll)), duration);
}

function initSmoothScroll() {
  // The skip link keeps the browser's own jump, which also moves focus to
  // the (tabindex="-1") main landmark; a smooth scroll would leave focus
  // on the link.
  document.querySelectorAll('a[href^="#"]:not(.skip-link)').forEach((link) => {
    link.addEventListener('click', (event) => {
      const id = link.getAttribute('href').slice(1);
      if (!id) return;

      const target = document.getElementById(id);
      if (!target) return;

      event.preventDefault();
      smoothScrollToElement(target);
      history.pushState(null, '', `#${id}`);
    });
  });
}

function initSmoothWheel() {
  if (prefersReducedMotion()) return;
  if (!window.matchMedia('(pointer: fine)').matches) return;
  // Lite mode, and Windows generally: the browser's own wheel scrolling is
  // already eased there, and taking it over (preventDefault plus a scrollTo
  // loop) only moves scrolling onto the main thread, which is where the lag
  // comes from on a modest machine.
  if (document.documentElement.classList.contains('lite')) return;
  if (/^Win/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '') || /Windows/i.test(navigator.userAgent || '')) return;

  const EASE = 0.14;
  let target = window.scrollY;
  let current = window.scrollY;
  let animating = false;
  let lowPower = false;

  // Best-effort low-power detection (no direct browser API): disable smooth
  // scroll when the battery is low and not charging.
  if (navigator.getBattery) {
    navigator.getBattery().then((battery) => {
      const update = () => { lowPower = battery.level <= 0.2 && !battery.charging; };
      update();
      battery.addEventListener('levelchange', update);
      battery.addEventListener('chargingchange', update);
    }).catch(() => {});
  }

  function maxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function loop() {
    current += (target - current) * EASE;
    if (Math.abs(target - current) < 0.4) {
      current = target;
      window.scrollTo(0, current);
      animating = false;
      return;
    }
    window.scrollTo(0, current);
    requestAnimationFrame(loop);
  }

  window.addEventListener('wheel', (event) => {
    if (lowPower) return;
    if (event.ctrlKey) return;
    if (event.target.closest && event.target.closest('.project-overlay, .theme-switcher-options, .work-slideshow-thumbs')) return;
    // A sideways swipe over the Selected work strip scrolls the strip, natively.
    if (event.target.closest && event.target.closest('.work-list--cards') && Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

    const mult = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
    event.preventDefault();

    if (!animating) {
      current = window.scrollY;
      target = window.scrollY;
    }
    target = Math.max(0, Math.min(maxScroll(), target + event.deltaY * mult));
    if (!animating) {
      animating = true;
      requestAnimationFrame(loop);
    }
  }, { passive: false });

  window.addEventListener('scroll', () => {
    if (!animating) {
      target = window.scrollY;
      current = window.scrollY;
    }
  }, { passive: true });

  window.addEventListener('resize', () => {
    target = window.scrollY;
    current = window.scrollY;
  });
}

// T cycles the season (outside text fields and without modifiers).
function initKeyboardNav() {
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (target.isContentEditable) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 't' || event.key === 'T') {
      event.preventDefault();
      cycleThemeWithReveal(document.getElementById('theme-toggle'));
      playTapAnimation(document.querySelector('.theme-toggle-icons'), 'is-tapped');
    }
  });
}

function restartGif(img) {
  if (!img) return;
  const src = img.getAttribute('src');
  if (!src || !src.toLowerCase().includes('.gif')) return;
  img.src = '';
  img.src = src;
}

// Everything that appears on hover or focus (popovers, the row preview, the
// Coming-soon pill, the Back-home tip) can be dismissed with Escape without
// moving the pointer (WCAG 1.4.13). Each registers its hide function here.
const hoverDismissers = [];
function registerHoverDismisser(fn) { hoverDismissers.push(fn); }
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  hoverDismissers.forEach((fn) => { try { fn(); } catch (e) { /* ignore */ } });
  document.querySelectorAll('.pc-back-tip').forEach((tip) => {
    tip.classList.add('is-dismissed');
    const back = tip.closest('.pc-back');
    if (back) back.addEventListener('pointerenter', () => tip.classList.remove('is-dismissed'), { once: true });
  });
});

function initDogPhotoPopover(triggerSelector, popoverId) {
  const trigger = document.querySelector(triggerSelector);
  const popover = document.getElementById(popoverId);
  if (!trigger || !popover) return;

  const image = popover.querySelector('img');
  // The dog photos are looping webm clips (they were gifs, ~30x the bytes). They
  // carry `loop`, so playback repeats on its own; JS only starts them from the top
  // on hover and pauses them again on the way out, so nothing runs unseen.
  const video = popover.querySelector('video');

  function movePopover(clientX, clientY) {
    popover.style.left = `${clientX}px`;
    popover.style.top = `${clientY}px`;
  }

  function showPopover(event) {
    movePopover(event.clientX, event.clientY);
    popover.classList.add('is-visible');
    restartGif(image);
    // Looping footage is continuous motion — hold the first frame instead.
    if (video && !prefersReducedMotion()) {
      video.currentTime = 0;
      video.play().catch(() => {});
    }
  }

  function hidePopover() {
    popover.classList.remove('is-visible');
    popover.setAttribute('aria-hidden', 'true');
    if (video) video.pause();
  }

  // Placed where the pointer entered and left there, so it can be read (and
  // dismissed with Escape, below) without chasing the mouse.
  trigger.addEventListener('mouseenter', showPopover);
  trigger.addEventListener('mouseleave', hidePopover);
  registerHoverDismisser(hidePopover);

  return video;
}

function initDogPhotoPopovers() {
  const videos = [
    // Triggers are the non-scaling .about-line-art-hit wrappers, not the
    // drawings: those shrink on hover, which used to drop the hover at the top.
    initDogPhotoPopover('.about-line-art-hit--setter', 'eddie-photo-popover'),
    initDogPhotoPopover('.about-line-art-hit--berner', 'berner-photo-popover'),
  ].filter(Boolean);
  // The portrait between them gets the same polaroid, with a still photo.
  initDogPhotoPopover('.about-line-art-hit--portrait', 'richard-photo-popover');
  if (!videos.length) return;

  // preload="metadata" keeps the clips off the initial page load. Fetch them in full
  // the first time the pointer reaches the line art, so the hover itself is instant.
  const lineArt = document.querySelector('.about-line-art');
  if (!lineArt) return;
  lineArt.addEventListener('mouseenter', function warmVideos() {
    lineArt.removeEventListener('mouseenter', warmVideos);
    videos.forEach((video) => {
      video.preload = 'auto';
      video.load();
    });
    // The portrait's still photo waits for the same moment.
    document.querySelectorAll('.dog-photo-popover img[data-src]').forEach((img) => {
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    });
  });
}

function initProjectPreview() {
  const preview = document.getElementById('project-preview');
  if (!preview) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const image = preview.querySelector('.project-preview-img');
  // Rows with data-preview-stack (a comma-separated list of images) show
  // overlapping thumbnails fanned out instead of a single framed hero (as many
  // as there are img slots in .project-preview-stack).
  const stackImages = [...preview.querySelectorAll('.project-preview-stack img')];
  // Cards carry their preview inline; the floating frame is for plain rows.
  const rows = document.querySelectorAll('.work-column--interactive .work-row-main[data-project]:not(.work-card), .work-column--interactive .work-row-main[data-preview-stack]');
  if (!image || !rows.length) return;

  const projects = window.PROJECTS || {};
  const heroFor = (slug) => {
    const project = projects[slug];
    if (!project) return null;
    // previewImage wins — some heroes are built up on the page (empty board plus
    // animated stickers) and don't read as a still.
    // Lite mode takes the still over an animated loop: a 500-frame webp
    // is decoded on the CPU, frame by frame, while it's on screen.
    if (document.documentElement.classList.contains('lite') && project.previewImageStill) return project.previewImageStill;
    if (project.previewImage) return project.previewImage;
    const images = project.images || (project.heroImage ? [project.heroImage] : []);
    return images[0] || null;
  };

  // The frame parks at the hovered row's right end, its left edge tucked a
  // little over the year, beside the list rather than over the titles (on a
  // narrow window it's held on screen, and overlaps more of the row instead).
  // Plus how far it dips over the row.
  const OVER_YEAR = 28;
  const OVERLAP = 10;
  // And how much lower it sits than that, either side of the title.
  const NUDGE_Y = 16;

  let shown = null;
  let activeRow = null;

  // Park the frame above the hovered title, overlapping it slightly, and flip below
  // when the top of the viewport is too close to fit.
  /* getBoundingClientRect reports where something actually is on screen. The
     style properties set below are CSS pixels, which the page's own zoom then
     scales on the way to the screen. Mixing the two puts the frame adrift by
     the difference — so the sums are done in screen pixels and only converted
     back at the point of assignment. Returns 1 on an unscaled page, where all
     of this is a no-op. */
  function pageScale() {
    return parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
  }

  function position(row) {
    const title = row.querySelector('.work-col--project') || row;
    const rect = title.getBoundingClientRect();
    const scale = pageScale();
    // offsetWidth/Height, not the rect — the rect is inflated by the rotation.
    // They are CSS pixels, so scale them up into the rect's space.
    const width = (preview.offsetWidth || preview.getBoundingClientRect().width) * scale;
    const height = (preview.offsetHeight || preview.getBoundingClientRect().height) * scale;
    const fitsAbove = rect.top + OVERLAP + NUDGE_Y - height >= 8;

    // clientWidth/Height rather than window.inner*: they exclude the scrollbar.
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;

    const rowRect = row.getBoundingClientRect();
    const left = Math.min(rowRect.right - OVER_YEAR, viewportWidth - width - 16);
    preview.style.left = `${Math.max(16, left) / scale}px`;

    if (fitsAbove) {
      preview.classList.remove('is-below');
      preview.style.top = 'auto';
      preview.style.bottom = `${(viewportHeight - rect.top - OVERLAP - NUDGE_Y) / scale}px`;
    } else {
      preview.classList.add('is-below');
      preview.style.bottom = 'auto';
      preview.style.top = `${(rect.bottom - OVERLAP + NUDGE_Y) / scale}px`;
    }
  }

  // Moving from one row to the next passes through hide() for a moment, so
  // "still up" means visible now or hidden within the last few frames.
  let lastSrc = null;
  let hiddenAt = 0;

  // Leaving a row hides the frame only after a beat, so the pointer can cross
  // to the next row and keep it up: the frame glides to the new row (CSS
  // .is-gliding) and the image blur-fades to the new one, rather than the
  // whole frame going out and coming back in.
  const HIDE_DELAY = 140;
  let hideTimer = 0;

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, HIDE_DELAY);
  }

  function show(row, src) {
    clearTimeout(hideTimer);
    // A project can give its preview its own shape (previewAspect); the frame
    // falls back to 16:9 otherwise. Portrait frames run narrower so they
    // don't tower over the list.
    const aspect = projects[row.dataset.project]?.previewAspect;
    if (aspect) {
      const [w, h] = aspect.split('/').map(Number);
      preview.style.setProperty('--preview-aspect', aspect);
      preview.classList.toggle('is-portrait', h > w);
    } else {
      preview.style.removeProperty('--preview-aspect');
      preview.classList.remove('is-portrait');
    }
    const isStack = Array.isArray(src);
    preview.classList.toggle('is-stack', isStack);
    if (isStack) {
      stackImages.forEach((img, i) => {
        if (src[i] && img.getAttribute('src') !== src[i]) img.src = src[i];
      });
      shown = src;
      lastSrc = null;
    } else if (src !== shown) {
      const stillUp = preview.classList.contains('is-visible') || performance.now() - hiddenAt < 250;
      if (lastSrc && src !== lastSrc && stillUp) {
        // Swapping straight to another project: a crossfade. A copy of the
        // outgoing image sits on top and blurs away while the new one
        // resolves under it, so neither ever cuts.
        image.parentNode.querySelectorAll('.project-preview-ghost').forEach((g) => g.remove());
        if (!prefersReducedMotion() && image.getAttribute('src')) {
          const ghost = image.cloneNode();
          ghost.classList.remove('is-swapping');
          ghost.classList.add('project-preview-ghost');
          ghost.addEventListener('animationend', () => ghost.remove(), { once: true });
          image.after(ghost);
        }
        image.classList.remove('is-swapping');
        void image.offsetWidth;
        image.classList.add('is-swapping');
      }
      shown = src;
      lastSrc = src;
      image.src = src;
    } else {
      // Same preview as last time — replay it from the first frame if it's a gif.
      restartGif(image);
    }
    activeRow = row;
    preview.classList.toggle('is-gliding', preview.classList.contains('is-visible'));
    position(row);
    preview.classList.add('is-visible');
    preview.setAttribute('aria-hidden', 'false');
  }

  function hide() {
    clearTimeout(hideTimer);
    if (preview.classList.contains('is-visible')) hiddenAt = performance.now();
    shown = null;
    activeRow = null;
    drift(0, 0);
    preview.classList.remove('is-visible', 'is-gliding');
    preview.setAttribute('aria-hidden', 'true');
  }
  registerHoverDismisser(hide);

  function drift(x, y) {
    preview.style.setProperty('--px', `${x}px`);
    preview.style.setProperty('--py', `${y}px`);
  }

  // The frame stays parked and only leans a little towards the cursor, so it
  // never chases the pointer across the title.
  const FOLLOW_X = 0.06;
  const MAX_X = 14;
  const FOLLOW_Y = 0.4;
  const MAX_Y = 12;
  const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

  let queuedMove = false;
  function follow(event, row) {
    if (prefersReducedMotion() || queuedMove) return;
    queuedMove = true;
    const { clientX, clientY } = event;
    requestAnimationFrame(() => {
      queuedMove = false;
      if (activeRow !== row) return;
      const rect = row.getBoundingClientRect();
      drift(
        clamp((clientX - (rect.left + rect.width / 2)) * FOLLOW_X, MAX_X),
        clamp((clientY - (rect.top + rect.height / 2)) * FOLLOW_Y, MAX_Y)
      );
    });
  }

  // The page scrolls under a fixed preview, so keep it pinned to its title.
  let queued = false;
  function trackRow() {
    if (!activeRow || queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (activeRow) position(activeRow);
    });
  }

  window.addEventListener('scroll', trackRow, { passive: true });
  window.addEventListener('resize', trackRow);

  const withHero = [];
  const sources = new Map();

  document.addEventListener('work-row-active', (event) => {
    const row = event.detail.row;
    const src = row && sources.get(row);
    // No row: the pointer has left the list (initProjectRowDetails already
    // waited its beat), so the card goes now rather than after another delay.
    if (src) show(row, src);
    else if (!row) hide();
    else scheduleHide();
  });

  rows.forEach((row) => {
    // Projects without a hero image simply show nothing on hover.
    const src = row.dataset.previewStack
      ? row.dataset.previewStack.split(',').map((s) => s.trim()).filter(Boolean)
      : heroFor(row.dataset.project);
    if (!src || !src.length) return;
    withHero.push(...[].concat(src));
    sources.set(row, src);
    row.addEventListener('mousemove', (event) => follow(event, row));
    // Project rows follow the shared active row (initProjectRowDetails);
    // anything else keeps its own enter/leave.
    if (!row.matches('[data-project]')) {
      row.addEventListener('mouseenter', () => show(row, src));
      row.addEventListener('mouseleave', scheduleHide);
      row.addEventListener('focus', () => show(row, src));
      row.addEventListener('blur', scheduleHide);
    }
    // Opening a project fades the page out, but the preview is fixed and the pointer
    // never leaves the row — so it would hang around over the transition.
    row.addEventListener('click', hide);
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') hide();
    });
  });

  // Warm every hero the first time the pointer reaches the list, so switching
  // between rows never flashes an empty frame.
  const list = document.querySelector('.work-column--interactive');
  if (!list || !withHero.length) return;
  list.addEventListener('mouseenter', function preloadHeroes() {
    list.removeEventListener('mouseenter', preloadHeroes);
    withHero.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  });
}

function markLineArtPlayed() {
  try {
    sessionStorage.setItem('portfolio-line-art-played', '1');
  } catch (err) {
    // storage blocked — it just animates again next time
  }
}

function initScrollAnimations() {
  const roots = document.querySelectorAll('.animate-on-scroll-root');
  if (!roots.length) return;

  if (prefersReducedMotion()) {
    roots.forEach((root) => root.classList.add('is-in-view'));
    return;
  }

  // On the home page the project list staggers in on load. A section already
  // on screen at load (the about illustration, on a tall window) holds until
  // the last company block has finished arriving, so the cascade carries on
  // down the page instead of everything starting at once. Anything revealed
  // by scrolling later plays straight away.
  // Only the Selected work list's groups: Play carries the same section
  // class but reveals on scroll, and waiting on its group held the
  // illustration until it was scrolled to (or the 4s backstop).
  const groups = document.querySelectorAll('.work-column--experience:not(.work-column--play) .work-group.animate-in');
  const lastGroup = groups[groups.length - 1];
  let cascadeDone = !lastGroup;
  const afterCascade = [];
  if (lastGroup) {
    const finish = () => {
      if (cascadeDone) return;
      cascadeDone = true;
      afterCascade.splice(0).forEach((fn) => fn());
    };
    lastGroup.addEventListener('animationend', finish, { once: true });
    // Fallback in case the animation never runs (hidden tab, overridden CSS).
    window.setTimeout(finish, 4000);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        const reveal = () => entry.target.classList.add('is-in-view');
        if (cascadeDone) reveal();
        else afterCascade.push(reveal);
        // Spend the illustration's once-per-session flag at the moment it plays.
        if (entry.target.classList.contains('home-about-intro')) markLineArtPlayed();
      });
    },
    { threshold: 0.18, rootMargin: '0px 0px -6% 0px' }
  );

  // The about illustration is part of the home page's load sequence rather
  // than a scroll reveal: it plays as soon as the project list has finished
  // arriving, whether or not it's on screen yet.
  const aboutIntro = lastGroup ? document.querySelector('.home-about-intro') : null;
  if (aboutIntro) {
    // The headline inside it is its own reveal root; it plays with the section.
    const aboutRoots = [aboutIntro, ...aboutIntro.querySelectorAll('.animate-on-scroll-root')];
    const play = () => {
      aboutRoots.forEach((root) => root.classList.add('is-in-view'));
      markLineArtPlayed();
    };
    if (cascadeDone) play();
    else afterCascade.push(play);
  }

  roots.forEach((root) => {
    if (!aboutIntro || !aboutIntro.contains(root)) observer.observe(root);
  });
}

function initBottomBlurVisibility() {
  let ticking = false;

  function updateBottomBlur() {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    // Hidden at rest, fades in once the page starts moving, then fades out as the
    // page bottoms out so whatever ends it is read clean. Pages too short to
    // scroll never show it. Home shows it from the start, at rest too.
    //
    // A fixed distance rather than a fraction of the scroll: at 10% of a long
    // project page the blur switched off hundreds of pixels before the team
    // shoutout at the foot of it had even scrolled into view, so it could never
    // pass under the blur. Roughly the blur's own visible height.
    //
    // Only the home page fades it out at the bottom. Project pages keep it on to
    // the very end, under the docked next-project pill.
    const isHome = document.body.dataset.page === 'home';
    const atTop = !isHome && window.scrollY < 40;
    const tooShort = maxScroll <= 0;
    // Off once the footer comes into view, so the blur's banding never sits
    // over the sign-off or the sticker pad beneath it.
    // On the home page the content scrolls inside the frame, so the blur
    // stays on almost to the end: it only lifts for the last few pixels.
    const atBottom = isHome && (maxScroll - window.scrollY < 24);
    document.body.classList.toggle('bottom-blur-visible', !atTop && !tooShort && !atBottom);
    // The top stack is the mirror: off while the page rests at its top, on
    // once it has scrolled, never on a page too short to scroll.
    document.body.classList.toggle('top-blur-visible', !tooShort && window.scrollY >= 40);
    ticking = false;
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(updateBottomBlur);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', updateBottomBlur);
  updateBottomBlur();
}

// The bottom wash tracks the next-project pill: once the pill is on screen the
// page is at its close, and the project's colour fades up behind it.
function initNextProjectGlow() {
  const glow = document.querySelector('.pc-next-glow');
  const pill = document.getElementById('pc-next-pill');
  if (!glow || !pill) return;

  if (!('IntersectionObserver' in window)) {
    document.body.classList.add('next-glow-visible');
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      document.body.classList.toggle('next-glow-visible', entry.isIntersecting);
    });
  }, { rootMargin: '0px 0px -10% 0px' });

  observer.observe(pill);
}

// Rows for work that has no page yet. A click can't go anywhere, so the row shakes
// to say so rather than doing nothing at all.
function initLockedWorkRows() {
  const rows = document.querySelectorAll('.work-row-main--locked');
  if (!rows.length) return;

  rows.forEach((row) => {
    const refuse = () => {
      // Restart the animation if it's already running, so a second click still reads.
      row.classList.remove('is-refusing');
      void row.offsetWidth;
      row.classList.add('is-refusing');
    };
    row.addEventListener('click', refuse);
    row.addEventListener('animationend', () => row.classList.remove('is-refusing'));
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        refuse();
      }
    });
  });
}

function initClosingHeart() {
  const heart = document.querySelector('.home-closing-heart');
  if (!heart) return;

  const path = heart.querySelector('.home-closing-heart-path');
  if (!path) return;

  const outlinePath = path.getAttribute('d');
  const filledPath =
    'M240,102a62.07,62.07,0,0,0-62-62c-20.65,0-38.73,8.88-50,23.89C116.73,48.88,98.65,40,78,40A62.07,62.07,0,0,0,16,102c0,70,103.79,126.66,108.21,129a8,8,0,0,0,7.58,0C136.21,228.66,240,172,240,102Z';
  const ANIM_MS = 550;
  let animTimer = null;

  function playHeartAnimation() {
    if (prefersReducedMotion()) return;

    heart.classList.remove('is-animating');
    void heart.offsetWidth;
    heart.classList.add('is-animating');

    if (animTimer) window.clearTimeout(animTimer);
    animTimer = window.setTimeout(() => {
      heart.classList.remove('is-animating');
      animTimer = null;
    }, ANIM_MS);
  }

  heart.addEventListener('click', () => {
    const liked = heart.classList.toggle('is-liked');
    heart.setAttribute('aria-pressed', liked ? 'true' : 'false');
    path.setAttribute('d', liked ? filledPath : outlinePath);
    playHeartAnimation();
  });
}

function updateClock() {
  const clockEl = document.getElementById('utc-clock');
  if (!clockEl) return;

  const now = new Date();
  const hours = now.getUTCHours();
  const minutes = now.getUTCMinutes().toString().padStart(2, '0');
  const seconds = now.getUTCSeconds().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;

  clockEl.textContent = `${displayHours}:${minutes}:${seconds} ${ampm} UTC`;
}

function updateFooterTime() {
  const el = document.getElementById('footer-local-time');
  if (!el) return;
  const tz = el.dataset.tz || 'Europe/Amsterdam';
  el.textContent = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: tz,
  }).format(new Date());
}

function updateFooterTheme() {
  const el = document.getElementById('footer-theme');
  if (!el) return;
  const activeId = getStoredTheme();
  const match = THEMES.find((theme) => theme.id === activeId);
  el.textContent = match ? match.label : 'Normal';
}

// Count-up stats. Held at zero until the number scrolls into view, then eased to
// its target once — re-running it on every pass would be noise, not delight.
function initCountUp() {
  const values = document.querySelectorAll('[data-count-to]');
  if (!values.length) return;

  const COUNT_MS = 1100;
  const format = (n) => n.toLocaleString('en-US');
  // Gentler than an ease-out: it doesn't sprint away from the start value, so the
  // tick reads steadier even though the whole thing is over sooner.
  const easeInOutQuad = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

  values.forEach((el) => {
    const target = Number(el.dataset.countTo);
    if (!Number.isFinite(target)) return;

    // Only the last three digits roll — the leading figures hold, so the eye reads
    // the magnitude straight away and just watches the tail settle.
    const from = Math.max(0, target - (target % 1000));

    // No observer under reduced motion — the figure is the point, not the tally.
    if (prefersReducedMotion() || typeof IntersectionObserver !== 'function') {
      el.textContent = format(target);
      return;
    }

    el.textContent = format(from);

    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();

      const start = performance.now();
      const step = (now) => {
        const progress = Math.min(1, (now - start) / COUNT_MS);
        el.textContent = format(Math.round(from + (target - from) * easeInOutQuad(progress)));
        if (progress < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.45 });

    observer.observe(el);
  });
}

function initFooter() {
  updateFooterTheme();
  if (!document.getElementById('footer-local-time')) return;
  updateFooterTime();
  setInterval(updateFooterTime, 1000);
}

function initInProgressStatus() {
  if (document.body.dataset.page !== 'home') return;
  const row = document.querySelector('.work-row-main--wip');
  if (!row) return;
  const wordEl = row.querySelector('.wip-word-text');
  if (!wordEl) return;

  const WORDS = [
    'Baking', 'Blanching', 'Brewing', 'Caramelizing',
    'Flambéing', 'Sautéing', 'Whisking', 'Zesting',
    'Simmering', 'Marinating', 'Kneading', 'Roasting',
  ];

  let timer = null;
  let queue = [];
  let last = null;

  // Shuffle-bag: cycle through every word once before any repeats.
  const pick = () => {
    if (!queue.length) {
      queue = WORDS.slice();
      for (let i = queue.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
      // Avoid the reshuffled bag starting with the word just shown.
      if (queue.length > 1 && queue[0] === last) {
        [queue[0], queue[1]] = [queue[1], queue[0]];
      }
    }
    last = queue.shift();
    return last;
  };

  // Fade the word out (with blur), swap it, fade back in.
  const rotate = () => {
    wordEl.classList.add('is-fading');
    window.setTimeout(() => {
      wordEl.textContent = pick();
      wordEl.classList.remove('is-fading');
    }, 260);
  };

  // Only cycle words while the row is hovered (every 3s).
  row.addEventListener('mouseenter', () => {
    wordEl.textContent = pick();
    if (!timer) timer = window.setInterval(rotate, 3000);
  });
  row.addEventListener('mouseleave', () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    wordEl.classList.remove('is-fading');
  });
}

// "in sunny Amsterdam" — swapped for the real weather there. Open-Meteo needs no
// key and sends CORS headers, so this is a plain fetch with no proxy.
const WEATHER_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=52.3676&longitude=4.9041&current=weather_code,temperature_2m';
const WEATHER_CACHE_KEY = 'portfolio-amsterdam-weather';
const WEATHER_CACHE_MS = 15 * 60 * 1000;

// WMO codes, collapsed to the three daytime words. Snow and thunder land under
// "rainy" — it's the closest of the options, and both are rare enough here.
function weatherWordFromCode(code) {
  if (code <= 1) return 'sunny';
  if (code <= 48) return 'cloudy';
  return 'rainy';
}

// Amsterdam's clock, not the visitor's — the sentence is about where Richard is.
function amsterdamTime() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Amsterdam',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

// CEST in summer, CET in winter — read off the date rather than hardcoded.
function amsterdamZone() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Amsterdam',
    timeZoneName: 'short',
  }).formatToParts(new Date());
  return parts.find((part) => part.type === 'timeZoneName')?.value || 'CET';
}

function isAmsterdamNight() {
  return Number(amsterdamTime().slice(0, 2)) >= 22 || Number(amsterdamTime().slice(0, 2)) < 6;
}

// Hero footage carries the autoplay attribute, which CSS can't reach — pause it
// and drop the attribute so nothing restarts it.
function initReducedMotionVideo() {
  if (!prefersReducedMotion()) return;
  document.querySelectorAll('video[autoplay]').forEach((video) => {
    video.removeAttribute('autoplay');
    video.removeAttribute('loop');
    video.pause();
  });
}

function initHeroWeather() {
  const el = document.getElementById('hero-weather');
  if (!el) return;

  const word = el.querySelector('.hero-weather-word') || el;
  const tip = document.createElement('span');
  tip.className = 'hero-weather-tip';
  tip.setAttribute('aria-hidden', 'true');
  el.appendChild(tip);

  // Time is stamped on hover rather than on load, so it's right whenever it's read.
  let temperature = null;
  const refreshTip = () => {
    const stamp = `${amsterdamTime()} ${amsterdamZone()}`;
    tip.textContent = temperature === null
      ? stamp
      : `${Math.round(temperature)}°C · ${stamp}`;
  };
  el.addEventListener('mouseenter', refreshTip);
  el.addEventListener('focus', refreshTip);
  refreshTip();

  const apply = (reading) => {
    temperature = reading.temp;
    word.textContent = isAmsterdamNight() ? 'sleepy' : reading.word;
    refreshTip();
  };

  // Show a recent reading immediately, so the word doesn't change under the
  // reader's eye on every navigation.
  let cached = null;
  try {
    cached = JSON.parse(sessionStorage.getItem(WEATHER_CACHE_KEY) || 'null');
  } catch (error) {
    cached = null;
  }
  if (cached && Date.now() - cached.at < WEATHER_CACHE_MS) {
    apply(cached);
    document.dispatchEvent(new CustomEvent('amsterdam-weather', { detail: cached }));
    return;
  }

  fetch(WEATHER_URL)
    .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
    .then((data) => {
      const code = data?.current?.weather_code;
      if (typeof code !== 'number') return;
      const reading = { word: weatherWordFromCode(code), temp: data.current.temperature_2m ?? null };
      apply(reading);
      document.dispatchEvent(new CustomEvent('amsterdam-weather', { detail: reading }));
      try {
        sessionStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ ...reading, at: Date.now() }));
      } catch (error) {
        /* private mode — the word still updated, it just won't be remembered */
      }
    })
    // Offline or rate-limited: the markup's "sunny" stands, and the tip shows the time alone.
    .catch(() => {});
}

// Top-left badge: Amsterdam's temperature (from the hero's weather reading)
// and the local time there, ticking each minute with a blinking colon.
function initLocaleBadge() {
  const badge = document.getElementById('locale-badge');
  if (!badge) return;
  const temp = document.getElementById('locale-temp');
  const hh = badge.querySelector('.locale-badge-h');
  const mm = badge.querySelector('.locale-badge-m');
  const setTemp = (reading) => {
    if (!temp || typeof reading?.temp !== 'number') return;
    temp.textContent = `${Math.round(reading.temp)}°C`;
    badge.classList.add('has-temp');
  };
  let cached = null;
  try { cached = JSON.parse(sessionStorage.getItem(WEATHER_CACHE_KEY) || 'null'); } catch (e) { cached = null; }
  if (cached && Date.now() - cached.at < WEATHER_CACHE_MS) {
    setTemp(cached);
  } else {
    // Its own reading (the hero's weather word that used to fetch it is
    // gone), cached the same way.
    fetch(WEATHER_URL)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => {
        const reading = { word: weatherWordFromCode(data?.current?.weather_code), temp: data?.current?.temperature_2m ?? null };
        setTemp(reading);
        try { sessionStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ ...reading, at: Date.now() })); } catch (e) { /* storage blocked */ }
      })
      .catch(() => {}); // offline: the badge shows place and time alone
  }
  document.addEventListener('amsterdam-weather', (e) => setTemp(e.detail));
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit', hour12: false });
  const tick = () => {
    const parts = fmt.formatToParts(new Date());
    const h = parts.find((p) => p.type === 'hour')?.value ?? '--';
    const m = parts.find((p) => p.type === 'minute')?.value ?? '--';
    if (hh) hh.textContent = h;
    if (mm) mm.textContent = m;
    badge.classList.add('is-live');
  };
  tick();
  // Re-tick on the minute, then every minute.
  const msToMinute = 60000 - (Date.now() % 60000);
  setTimeout(() => { tick(); setInterval(tick, 60000); }, msToMinute + 50);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
}

initLocaleBadge();

// The greeting word cycles through hellos from around the world for as
// long as it's hovered, and stays on whichever one it lands on when the
// pointer leaves. Each swap lifts and unblurs; the span slides to each
// word's width so the line moves with it.
function initHeroGreeting() {
  const hi = document.querySelector('.hero-hi');
  if (!hi) return;
  const words = ['Heyo', 'Hoi', 'Hola', '你好', 'Bonjour', 'Ciao', 'Hallo', 'Olá', 'Dia dhuit', 'こんにちは', '안녕', 'Hej', 'Merhaba', 'Привет', 'Salut', 'Hei', 'Yo', 'Ahoj', 'Γεια', 'नमस्ते'];
  const probe = hi.cloneNode(false);
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;width:auto;min-width:0;transition:none;animation:none';
  hi.parentElement.appendChild(probe);
  const widthOf = (w) => { probe.textContent = w; return probe.getBoundingClientRect().width; };
  let i = 0;
  let timer = 0;
  const STEP = 380;
  const show = (word) => {
    hi.style.width = `${widthOf(word)}px`;
    hi.textContent = word;
    hi.classList.remove('is-swapping');
    void hi.offsetWidth;
    hi.classList.add('is-swapping');
  };
  const tick = () => {
    i = (i + 1) % words.length;
    show(words[i]);
    timer = window.setTimeout(tick, STEP);
  };
  hi.addEventListener('pointerenter', () => {
    if (prefersReducedMotion() || timer) return;
    hi.style.width = `${hi.getBoundingClientRect().width}px`;
    tick();
  });
  hi.addEventListener('pointerleave', () => {
    clearTimeout(timer);
    timer = 0;
    // Settle on the current word: keep its width so the line holds still.
    hi.addEventListener('animationend', () => hi.classList.remove('is-swapping'), { once: true });
  });
}
initHeroGreeting();

// The polaroid tilts toward the pointer and its holographic sheen slides
// with it (CSS reads --tx/--ty in -1..1 and --hp as a percentage).
function initPolaroidTilt() {
  const photo = document.querySelector('.home-photo');
  if (!photo || prefersReducedMotion()) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let raf = 0;
  photo.addEventListener('pointermove', (e) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const r = photo.getBoundingClientRect();
      const tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      photo.style.setProperty('--tx', tx.toFixed(3));
      photo.style.setProperty('--ty', ty.toFixed(3));
      photo.style.setProperty('--hp', `${Math.round(((tx + 1) / 2) * 100)}%`);
    });
  });
  photo.addEventListener('pointerleave', () => {
    photo.style.setProperty('--tx', '0');
    photo.style.setProperty('--ty', '0');
  });
}
initPolaroidTilt();

// The hero statement comes in line by line: its words are wrapped so each
// can carry a delay, grouped by the line they land on after layout, and
// the lines stagger 110ms apart. The h1's own block entrance is handed off
// to the words (CSS, .is-staged).
function initHeroStatementLines() {
  const h1 = document.querySelector('.home-statement-text');
  if (!h1 || prefersReducedMotion()) return;
  const wrapWords = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = child.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const w = document.createElement('span');
          w.className = 'hero-word';
          w.textContent = part;
          frag.appendChild(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        if (child.classList.contains('hero-fig') || child.classList.contains('hero-fig-pair') || child.classList.contains('hero-hi')) {
          child.classList.add('hero-word');
        } else {
          wrapWords(child);
        }
      }
    });
  };
  wrapWords(h1);
  h1.classList.add('is-staging');
  const stage = () => {
    const words = [...h1.querySelectorAll('.hero-word')];
    let line = -1; let lastTop = null;
    words.forEach((w) => {
      const top = Math.round(w.getBoundingClientRect().top);
      if (lastTop === null || Math.abs(top - lastTop) > 8) { line += 1; lastTop = top; }
      w.style.setProperty('--line', line);
    });
    h1.classList.remove('is-staging');
    h1.classList.add('is-staged');
  };
  // Lines are measured once the web font is in, so the grouping matches
  // what's on screen; a short backstop in case fonts never settle.
  let done = false;
  const go = () => { if (!done) { done = true; stage(); } };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
  setTimeout(go, 600);
}
initHeroStatementLines();

// Videos can ask for their own playback speed (data-rate="0.85" plays at
// 85%); set on load and kept when the browser resets it on a new source.
function initVideoRates() {
  document.querySelectorAll('video[data-rate]').forEach((v) => {
    const rate = parseFloat(v.dataset.rate);
    if (!rate) return;
    const apply = () => { v.defaultPlaybackRate = rate; v.playbackRate = rate; };
    apply();
    v.addEventListener('loadedmetadata', apply);
  });
}

// Project pages: the hero frame grows very slightly as you scroll past it,
// from its normal size to 3% larger by the time it has scrolled out of
// view, so the page feels like it moves through depth. Uses the standalone
// scale property, which the entrance animation (on transform) leaves alone.
// Off for reduced motion.
function initHeroScrollScale() {
  if (document.body.dataset.page !== 'project' || prefersReducedMotion()) return;
  const hero = document.querySelector('.pc-image--main');
  if (!hero) return;
  const MAX = 0.03;
  let queued = false;
  const update = () => {
    queued = false;
    const r = hero.getBoundingClientRect();
    const vh = window.innerHeight;
    // 0 while the hero is fully in place at the top, 1 once its bottom edge
    // has left the top of the window.
    const t = Math.min(1, Math.max(0, (vh * 0.85 - r.bottom) / (vh * 0.85)));
    const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
    const k = Math.max(t, p);
    hero.style.scale = String(1 + MAX * k);
  };
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
}

// A faint dot grid around the About illustration: a 12px grid of small
// dots in a light tint of the text colour, feathered out at the edges, with
// the portrait and each dog cut out (a soft oval round each), so the dots
// flow round the drawings rather than through them. Holes come from layout
// offsets, not on-screen rects, which the entrance and hover scales move.
// Redrawn on resize and when the theme changes.
function initAboutDots() {
  const art = document.querySelector('.home-about-intro .about-line-art');
  if (!art) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'about-dots';
  canvas.setAttribute('aria-hidden', 'true');
  art.prepend(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const figures = [...art.querySelectorAll('.about-line-art-image, .about-line-art-dog')];
  const GAP = 12;
  const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

  // As wide as the dashed rule closing Selected work above it, and from 60px
  // above the drawings down to where they end, so the dots stop under them.
  const rule = document.querySelector('.work-column--experience .work-column-rule--trailing');
  const group = art.querySelector('.about-line-art-group');
  const ABOVE = 60;
  function size() {
    // A touch wider than the rule (24px each side), held inside the window.
    if (rule) canvas.style.width = `${Math.round(Math.min(rule.getBoundingClientRect().width + 48, window.innerWidth - 16))}px`;
    if (group) {
      const bottom = group.offsetTop + group.offsetHeight;
      canvas.style.top = `${-ABOVE}px`;
      canvas.style.height = `${bottom + ABOVE}px`;
    }
  }

  function draw() {
    size();
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // The canvas's top-left inside the art box.
    const ox = (art.clientWidth - w) / 2;
    const oy = -ABOVE;
    const holes = figures.map((f) => {
      let x = 0;
      let y = 0;
      for (let el = f; el && el !== art; el = el.offsetParent) { x += el.offsetLeft; y += el.offsetTop; }
      return { cx: x + f.offsetWidth / 2 - ox, cy: y + f.offsetHeight / 2 - oy, rx: f.offsetWidth * 0.56, ry: f.offsetHeight * 0.56 };
    });
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#333';
    const cols = Math.floor(w / GAP);
    const rows = Math.floor(h / GAP);
    const x0 = (w - (cols - 1) * GAP) / 2;
    const y0 = (h - (rows - 1) * GAP) / 2;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = x0 + i * GAP;
        const y = y0 + j * GAP;
        // Feathered out at the edges...
        const edge = smooth(0, 0.16, Math.min(x / w, 1 - x / w)) * smooth(0, 0.22, y / h) * smooth(0, 0.12, 1 - y / h);
        // ...and kept clear of each drawing, fading back in just outside it.
        let clear = 1;
        for (const hl of holes) clear = Math.min(clear, smooth(1, 1.25, Math.hypot((x - hl.cx) / hl.rx, (y - hl.cy) / hl.ry)));
        const a = 0.22 * edge * clear;
        if (a < 0.01) continue;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  draw();
  window.addEventListener('resize', draw);
  window.addEventListener('load', draw);
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

// Interests: collapsed behind its heading's chevron, opening to one long
// list of interests (each a title, a line and its photos). The button flips
// aria-expanded and the panel's .is-open (CSS unfolds it); while closed the
// panel is inert, so its tabs and photos are out of the tab order.
function initInterestsToggle() {
  const toggle = document.querySelector('.interests-toggle');
  const panel = toggle && document.getElementById(toggle.getAttribute('aria-controls'));
  if (!panel) return;

  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    // "More about me" closed, "Less about me" open.
    const label = toggle.querySelector('.interests-label');
    if (label) label.textContent = open ? 'Less about me' : 'More about me';
    // The panel only clips its contents while it folds or unfolds; once
    // open it lets them overhang (the records' vinyl, tilted prints and
    // shadows reach past the column), so .is-settled lands when the unfold
    // finishes and comes off the moment it starts to close.
    panel.classList.remove('is-settled');
    panel.classList.toggle('is-open', open);
    panel.inert = !open;
    if (open) {
      const settle = (event) => {
        if (event && event.target !== panel) return;
        panel.removeEventListener('transitionend', settle);
        if (panel.classList.contains('is-open')) panel.classList.add('is-settled');
      };
      if (prefersReducedMotion()) settle();
      else panel.addEventListener('transitionend', settle);
    }
    // Opening replays each interest's entrance (the photos', books' and
    // records' staggers), which otherwise already ran out of sight while
    // the panel was folded away.
    if (open) {
      panel.querySelectorAll('.interest').forEach((item) => {
        item.classList.remove('is-active');
        void item.offsetWidth;
        item.classList.add('is-active');
      });
    }
  });
}

// About hobby tabs. The CSS does the motion: the outgoing panel gets
// .is-leaving (slide out) until its animation ends, the incoming one
// .is-active (slide in, then the staggered photos). data-dir on the root
// says which way to slide (towards the tab picked), and a single indicator
// bar glides under the selected tab.
function initHobbyTabs() {
  document.querySelectorAll('[data-hobby-tabs]').forEach((root) => {
    const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
    const tablist = root.querySelector('[role="tablist"]');

    const indicator = document.createElement('span');
    indicator.className = 'hobby-tab-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    tablist.append(indicator);

    const placeIndicator = () => {
      const current = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
      if (!current) return;
      indicator.style.setProperty('--x', `${current.offsetLeft}px`);
      indicator.style.setProperty('--w', `${current.offsetWidth}px`);
    };
    placeIndicator();
    // First placement without a slide in from the left edge.
    requestAnimationFrame(() => tablist.classList.add('has-indicator'));
    window.addEventListener('resize', placeIndicator);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeIndicator);

    const select = (tab) => {
      if (tab.getAttribute('aria-selected') === 'true') return;
      const from = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
      root.dataset.dir = tabs.indexOf(tab) < from ? 'prev' : 'next';
      tabs.forEach((t) => {
        const selected = t === tab;
        t.setAttribute('aria-selected', String(selected));
        t.tabIndex = selected ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (selected) {
          panel.classList.remove('is-leaving');
          panel.classList.add('is-active');
        } else if (panel.classList.contains('is-active')) {
          panel.classList.remove('is-active');
          panel.classList.add('is-leaving');
          const done = () => panel.classList.remove('is-leaving');
          panel.addEventListener('animationend', done, { once: true });
          if (prefersReducedMotion()) done();
        }
      });
      placeIndicator();
    };

    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', (event) => {
        let next = null;
        if (event.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        else if (event.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (event.key === 'Home') next = tabs[0];
        else if (event.key === 'End') next = tabs[tabs.length - 1];
        if (!next) return;
        event.preventDefault();
        next.focus();
        select(next);
      });
    });
  });
}

// Music notes that drift off each record's disc while it's hovered, three
// above and three below (CSS does the motion), staggered so they never move
// in step.
function initRecordNotes() {
  const GLYPHS = ['\u266A', '\u266B', '\u266A'];
  document.querySelectorAll('.hobby-record-stage').forEach((stage) => {
    // One cluster rises off the top of the disc, one sinks off the bottom.
    ['top', 'bottom'].forEach((side) => {
      const notes = document.createElement('span');
      notes.className = `hobby-record-notes hobby-record-notes--${side}`;
      notes.setAttribute('aria-hidden', 'true');
      GLYPHS.forEach((glyph, i) => {
        const note = document.createElement('span');
        note.className = 'hobby-record-note';
        note.style.setProperty('--n', i);
        note.textContent = glyph;
        notes.append(note);
      });
      stage.append(notes);
    });
  });
}

// A one-off peek at the first record the first time it's seen in the
// session (Music tab showing and scrolled into view): its disc slides most
// of the way out and back (CSS does the motion), so it's clear the records
// respond to hover. Remembered in sessionStorage, so coming back from a
// project page doesn't replay it.
const RECORD_PEEK_KEY = 'portfolio-record-peek-played';

function initRecordPeek() {
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
  try { if (sessionStorage.getItem(RECORD_PEEK_KEY)) return; } catch (e) { /* storage blocked */ }
  document.querySelectorAll('.hobby-records').forEach((group) => {
    const panel = group.closest('.hobby-panel');
    const root = group.closest('.animate-on-scroll-root');
    const record = group.querySelector('.hobby-record');
    if (!record) return;
    let inView = false;

    const check = () => {
      if (!inView || (panel && !panel.classList.contains('is-active'))
        || (root && !root.classList.contains('is-in-view'))) return;
      io.disconnect();
      watch.disconnect();
      try { sessionStorage.setItem(RECORD_PEEK_KEY, '1'); } catch (e) { /* storage blocked */ }
      // Wait for the records' own entrance to settle before peeking.
      setTimeout(() => {
        if (record.matches(':hover')) return;
        record.classList.add('is-peeking', 'is-peek');
        setTimeout(() => record.classList.remove('is-peek'), 1400);
        setTimeout(() => record.classList.remove('is-peeking'), 2700);
      }, 900);
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      check();
    }, { threshold: 0.6 });
    const watch = new MutationObserver(check);
    io.observe(group);
    if (panel) watch.observe(panel, { attributes: true, attributeFilter: ['class'] });
    if (root) watch.observe(root, { attributes: true, attributeFilter: ['class'] });
  });
}

// Playing-card tilt on the interests photos and the project pages' polaroids:
// the card leans toward the cursor and a soft shine follows it. Mouse only — a
// tap has nothing to track. Delegated, since project-nav.js builds the
// polaroids after load; each card is wired up the first time the pointer
// reaches it. The flip runs on an inner element, so the two never collide.
function initHobbyCardTilt() {
  if (prefersReducedMotion()) return;
  const MAX_TILT = 10; // degrees at the card's edge
  const CARDS = '.hobby-photo, .pc-polaroid';

  const wire = (card) => {
    card.dataset.tilt = '1';
    card.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      card.classList.add('is-tilting');
      card.style.setProperty('--ry', `${(x - 0.5) * 2 * MAX_TILT}deg`);
      card.style.setProperty('--rx', `${(0.5 - y) * 2 * MAX_TILT}deg`);
      card.style.setProperty('--gx', `${x * 100}%`);
      card.style.setProperty('--gy', `${y * 100}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.classList.remove('is-tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  };

  document.addEventListener('pointerover', (event) => {
    const card = event.target.closest && event.target.closest(CARDS);
    if (card && !card.dataset.tilt) wire(card);
  });
}

// Interests photos flip over on click to a handwritten note on the back
// (CSS does the motion).
function initHobbyPhotoFlip() {
  document.querySelectorAll('.hobby-photo-inner').forEach((card) => {
    card.addEventListener('click', () => {
      const flipped = card.classList.toggle('is-flipped');
      card.setAttribute('aria-pressed', String(flipped));
    });
  });
}

// The first time someone hovers the texture, a small tooltip drops in under
// the season switcher (top right) to point out that the colours can change.
// Once only per visitor (localStorage). It goes 1s after the pointer leaves
// the texture (coming back in the meantime keeps it), after a few seconds
// regardless, or straight away when they open the menu or pick a season.
const THEME_NUDGE_KEY = 'portfolio-theme-nudge-seen';

function initThemeNudge() {
  const texture = document.querySelector('.home-texture:not(.home-texture--footer)');
  const wrap = document.getElementById('nav-theme');
  if (!texture || !wrap) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  try { if (localStorage.getItem(THEME_NUDGE_KEY)) return; } catch (e) { return; }

  let tip = null;
  let timer = 0;
  const hide = () => {
    clearTimeout(timer);
    clearTimeout(leaveTimer);
    if (!tip) return;
    const el = tip;
    tip = null;
    el.classList.remove('is-visible');
    el.addEventListener('transitionend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 600);
  };

  const show = () => {
    texture.removeEventListener('pointerenter', show);
    try { localStorage.setItem(THEME_NUDGE_KEY, '1'); } catch (e) { /* storage blocked */ }
    tip = document.createElement('div');
    tip.className = 'theme-nudge';
    tip.setAttribute('role', 'status');
    tip.innerHTML = '<span class="theme-nudge-title">Try another season</span><span class="theme-nudge-text">The colours change with it.</span>';
    wrap.appendChild(tip);
    requestAnimationFrame(() => requestAnimationFrame(() => tip && tip.classList.add('is-visible')));
    timer = setTimeout(hide, 5200);
  };

  let leaveTimer = 0;
  texture.addEventListener('pointerenter', show);
  texture.addEventListener('pointerleave', () => {
    if (!tip) return;
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(hide, 1000);
  });
  texture.addEventListener('pointerenter', () => clearTimeout(leaveTimer));
  wrap.addEventListener('pointerenter', hide);
  document.addEventListener('site-theme-select', hide);
}

initThemeSwitcher();
initThemeNudge();
initInterestsToggle();
initAboutDots();
initHobbyTabs();
initHobbyCardTilt();
initHobbyPhotoFlip();
initRecordNotes();
initRecordPeek();
initProjectRowDetails();
initWorkCardStrip();
initWorkTabs();
initDeferredVideos();
initSmoothScroll();
initSmoothWheel();
initKeyboardNav();
initScrollAnimations();
initBottomBlurVisibility();
initNextProjectGlow();
initLockedWorkRows();
initClosingHeart();
initDogPhotoPopovers();
initProjectPreview();
initCountUp();
initFooter();
initInProgressStatus();
initHeroWeather();
initReducedMotionVideo();
initHeroScrollScale();
initVideoRates();
updateClock();
setInterval(updateClock, 1000);

// Easter egg: hovering the hero texture swaps its cursor for a small "Play?"
// pill; a click opens Snake over the texture's visible band, outlined shapes
// and no grid, focused and running. Escape closes it again.
function initTextureSnake() {
  return; // Snake retired; the hero is the archipelago now.
  const texture = document.querySelector('.home-texture:not(.home-texture--footer)');
  const canvas = texture?.querySelector('.home-texture-canvas');
  const section = document.getElementById('snake-section');
  if (!texture || !canvas || !section) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The game's home: a layer over the texture's band (the soft pill the
  // mask leaves visible), sized from the canvas on every resize.
  const host = document.createElement('div');
  host.className = 'texture-snake';
  texture.appendChild(host);
  host.appendChild(section);
  // The game's status line ("Move your cursor to steer", "Click to resume"…)
  // sits just under the texture's band rather than over the game.
  const status = section.querySelector('[data-snake-overlay]');
  if (status) {
    status.classList.add('texture-snake-status');
    texture.appendChild(status);
  }
  const place = () => {
    const c = canvas.getBoundingClientRect();
    const w = texture.getBoundingClientRect();
    const top = c.top - w.top + c.height * 0.21;
    const height = c.height * 0.58;
    host.style.left = `${c.left - w.left + c.width * 0.14}px`;
    host.style.top = `${top}px`;
    host.style.width = `${c.width * 0.72}px`;
    host.style.height = `${height}px`;
    if (status) status.style.top = `${top + height + c.height * 0.1}px`;
  };
  place();
  window.addEventListener('resize', place);

  // The "Play?" pill that follows the pointer while it's over the texture.
  const pill = document.createElement('div');
  pill.className = 'texture-play-pill';
  pill.setAttribute('aria-hidden', 'true');
  pill.innerHTML = '<svg viewBox="0 0 12 12" width="10" height="10"><path d="M3 1.8v8.4c0 .5.5.8.9.5l6.4-4.2a.6.6 0 0 0 0-1L3.9 1.3c-.4-.3-.9 0-.9.5z" fill="currentColor"/></svg><span>Play?</span>';
  document.body.appendChild(pill);
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const open = () => texture.classList.contains('is-playing');
  const move = (e) => { pill.style.translate = `${e.clientX}px ${e.clientY}px`; };
  // Only over the texture's visible band (the game's layer), not the faded
  // margin round it.
  host.addEventListener('pointermove', (e) => {
    if (!fine || open()) return;
    move(e);
    pill.classList.add('is-visible');
  });
  host.addEventListener('pointerleave', () => pill.classList.remove('is-visible'));

  const start = () => {
    if (open()) return;
    pill.classList.remove('is-visible');
    texture.classList.add('is-playing');
    section.hidden = false;
    place();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      section.classList.add('is-open');
      window.dispatchEvent(new Event('resize')); // snake.js re-measures
    }));
    setTimeout(() => {
      const board = section.querySelector('.snake-board');
      if (!board) return;
      board.focus({ preventScroll: true });
      board.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    }, reduce ? 0 : 450);
  };
  const stop = () => {
    if (!open()) return;
    // Pause it on the way out (Space toggles pause while playing).
    const board = section.querySelector('.snake-board');
    section.classList.remove('is-open');
    texture.classList.remove('is-playing');
    if (status) status.hidden = true;
    setTimeout(() => { section.hidden = true; }, reduce ? 0 : 400);
    board?.blur();
  };
  host.addEventListener('click', (e) => {
    if (open()) return;
    e.preventDefault();
    start();
  });
  section.addEventListener('keydown', (e) => { if (e.key === 'Escape') stop(); });
}

// (Snake retired: initTextureSnake is kept but no longer called.)

// Rows for work that isn't out yet: over them the pointer becomes a small
// "Coming soon" pill (the same pill as the texture's "Play?").
function initComingSoonPill() {
  const rows = document.querySelectorAll('.work-row-main--soon');
  if (!rows.length) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const pill = document.createElement('div');
  pill.className = 'texture-play-pill soon-pill';
  pill.setAttribute('aria-hidden', 'true');
  pill.innerHTML = '<span>Coming soon</span>';
  document.body.appendChild(pill);
  rows.forEach((row) => {
    row.addEventListener('pointermove', (e) => {
      pill.style.translate = `${e.clientX}px ${e.clientY}px`;
      pill.classList.add('is-visible');
    });
    row.addEventListener('pointerleave', () => pill.classList.remove('is-visible'));
  });
  registerHoverDismisser(() => pill.classList.remove('is-visible'));
}

initComingSoonPill();

// Footer: the email copies itself as well as opening the mail app, and says
// so for a moment.
function initSiteFooter() {
  const footer = document.querySelector('.site-footer');
  if (!footer) return;
  const email = footer.querySelector('[data-copy-email]');
  if (!email) return;

  // A pill toast that rises from the bottom of the screen for a moment:
  // "Email copied". One node, reused; repeat clicks restart its timer.
  const toast = document.createElement('div');
  toast.className = 'site-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  // The live region is empty until there's something to say: a screen
  // reader announces the text when it lands, and clears when it goes.
  toast.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7"/></svg><span></span>';
  document.body.appendChild(toast);
  const toastText = toast.querySelector('span');
  let t = 0;
  let clearT = 0;
  const show = () => {
    clearTimeout(clearT);
    toastText.textContent = 'Email copied';
    toast.classList.add('is-shown');
    clearTimeout(t);
    t = setTimeout(() => {
      toast.classList.remove('is-shown');
      clearT = setTimeout(() => { toastText.textContent = ''; }, 400);
    }, 2200);
  };

  // "Email me" does what it says, the same as the Contact menu's row: it
  // opens the mail app and copies the address as well, confirming the copy.
  email.addEventListener('click', () => {
    const address = email.dataset.copyEmail;
    const copy = navigator.clipboard?.writeText
      ? navigator.clipboard.writeText(address)
      : Promise.reject();
    window.location.href = `mailto:${address}`;
    copy.then(show).catch(() => { /* clipboard blocked: the mailto: still runs */ });
  });
}

initSiteFooter();

// Project pages: the deck above the sign-off takes the project's own shots
// (the next-project pill's pair, then the page's images) so every project
// shows a few slides of what a deeper dive looks like.
function initTalkDeck() {
  const slots = document.querySelectorAll('.pc-talk-slide img[data-deck-slot]');
  if (!slots.length) return;
  const project = (window.PROJECTS || {})[document.body.dataset.project];
  if (!project) return;
  const seen = new Set();
  const shots = [...(project.nextShots || []), ...(project.images || [])]
    .filter((src) => src && !seen.has(src) && seen.add(src));
  if (!shots.length) return;
  slots.forEach((img, i) => { img.src = shots[i % shots.length]; });
}

initTalkDeck();

// Footer email: the first time it scrolls into view, the domain ("@gmail.com")
// types itself out after the name, with a caret that blinks a moment and
// fades. The full address is always in the layout, so nothing shifts.
function initFooterTyping() {
  const typed = document.querySelector('.site-footer-typed');
  if (!typed || prefersReducedMotion()) return;
  const text = typed.dataset.typed || typed.textContent;
  typed.textContent = '';
  const chars = [...text].map((ch) => {
    const s = document.createElement('span');
    s.className = 'site-footer-char';
    s.textContent = ch;
    typed.appendChild(s);
    return s;
  });
  const caret = document.createElement('span');
  caret.className = 'site-footer-caret';
  caret.setAttribute('aria-hidden', 'true');
  let timer = 0;
  const reset = () => {
    clearTimeout(timer);
    chars.forEach((c) => c.classList.remove('is-shown'));
    typed.prepend(caret);
    caret.classList.remove('is-done');
  };
  const play = () => {
    reset();
    let i = 0;
    const next = () => {
      if (i >= chars.length) {
        timer = setTimeout(() => caret.classList.add('is-done'), 900);
        return;
      }
      chars[i].classList.add('is-shown');
      chars[i].after(caret);
      i += 1;
      timer = setTimeout(next, 70 + Math.random() * 60);
    };
    timer = setTimeout(next, 350);
  };
  reset();
  // Plays once, the first time the address comes into view.
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    play();
    io.disconnect();
  }, { threshold: 0.6 });
  io.observe(typed.closest('a') || typed);
}

initFooterTyping();

// Back to top: a faint arrow in the bottom-right corner that appears once the
// page has been scrolled a way down, and scrolls back up when clicked.
function initToTop() {
  // Not on the home page: its foot is the sticker pad, kept clear.
  if (document.body.dataset.page === 'home') return;
  if (document.getElementById('to-top')) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.id = 'to-top';
  btn.setAttribute('aria-label', 'Back to top');
  btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
  document.body.appendChild(btn);

  let ticking = false;
  const update = () => {
    ticking = false;
    btn.classList.toggle('is-shown', window.scrollY > 480);
  };
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }, { passive: true });
  update();

  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    btn.blur();
  });
}

initToTop();

// Project pages: picking a season sends three little season glyphs drifting
// off the season button and fading, on the record notes' motion.
function initThemeBurst() {
  // Off: the season glyphs no longer drift off the button on project pages.
  return;
  // eslint-disable-next-line no-unreachable
  if (document.body.dataset.page !== 'project') return;
  // A cup for the teas, a mug for Coffee and Black.
  const GLYPHS = {
    coconut: '🍵', lime: '🍵', peach: '🍵', watermelon: '🍵', mango: '☕',
    blueberry: '🍵', plum: '🍵', blackberry: '☕', normal: '🍵',
  };
  // Listens in the capture phase so it runs before the theme is applied, and
  // stays quiet when the season picked is already the one in play.
  document.addEventListener('site-theme-select', (event) => {
    const id = event.detail?.id;
    if (!id || id === getStoredTheme() || prefersReducedMotion()) return;
    const glyph = GLYPHS[id] || GLYPHS.normal;
    const btn = document.getElementById('theme-toggle') || document.querySelector('.nav-primary .theme-toggle');
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const burst = document.createElement('span');
    burst.className = 'theme-burst';
    burst.setAttribute('aria-hidden', 'true');
    // From the button's left edge, beside its icon, drifting out leftwards.
    burst.style.left = `${r.left + 6}px`;
    burst.style.top = `${r.bottom - 6}px`;
    for (let i = 0; i < 3; i += 1) {
      const icon = document.createElement('span');
      icon.className = 'theme-burst-icon';
      icon.style.setProperty('--n', i);
      icon.style.top = `${i * 6}px`;
      icon.style.right = `${i * 4}px`;
      // Each takes its own line: one steeper, one middling, one wider.
      const spread = [[-14, 76], [-48, 58], [-78, 22]][i];
      icon.style.setProperty('--tx', `${spread[0]}px`);
      icon.style.setProperty('--ty', `${spread[1]}px`);
      icon.textContent = glyph;
      burst.append(icon);
    }
    // The chosen season's own icon (nav.js), so each burst matches its button.
    const iconSvg = window.SEASON_ICONS?.[id];
    if (iconSvg) burst.querySelectorAll('.theme-burst-icon').forEach((icon) => {
      icon.innerHTML = iconSvg;
      const svg = icon.querySelector('svg');
      svg?.removeAttribute('class');
    });
    document.body.append(burst);
    setTimeout(() => burst.remove(), 3000);
  }, true);
}

initThemeBurst();

// Selected work strip: drag to scroll with a mouse (trackpads and touch
// scroll it natively). A drag past a few pixels swallows the click that
// would otherwise open the card under the pointer when the button lifts.
function initWorkCardStrip() {
  document.querySelectorAll('.work-list--cards').forEach(setupWorkCardStrip);
}

function setupWorkCardStrip(strip) {
  // The strip spans the window; its mask needs to know how wide the column
  // it sits in is, to stay solid across it and fade beyond.
  const column = strip.parentElement;
  const measure = () => {
    const cs = getComputedStyle(column);
    const w = column.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    strip.style.setProperty('--col-w', `${Math.round(w)}px`);
  };
  measure();
  if (window.ResizeObserver) new ResizeObserver(measure).observe(column);
  else window.addEventListener('resize', measure);
  let down = false;
  let moved = false;
  let startX = 0;
  let startLeft = 0;
  strip.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    down = true;
    moved = false;
    startX = event.clientX;
    startLeft = strip.scrollLeft;
  });
  window.addEventListener('pointermove', (event) => {
    if (!down) return;
    const dx = event.clientX - startX;
    if (!moved && Math.abs(dx) < 4) return;
    if (!moved) { moved = true; strip.classList.add('is-dragging'); }
    strip.scrollLeft = startLeft - dx;
  });
  const up = () => {
    if (!down) return;
    down = false;
    if (moved) {
      // Let the click that follows the release fall on nothing.
      setTimeout(() => strip.classList.remove('is-dragging'), 0);
    }
  };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  // Dots under the strip: one per card, the one nearest its snap position
  // lit. Each card's resting scroll offset mirrors the CSS snap (first flush
  // left, last flush right, the rest centred), so the active dot flips as
  // the strip settles rather than when a card merely crosses the middle.
  // The dots live in the header row (one set per pane) when the strips are
  // tabbed, otherwise under the strip itself.
  const paneName = column.dataset.pane;
  const dotsRoot = (paneName && document.querySelector(`.work-dots[data-pane="${paneName}"]`)) || column;
  const dots = [...dotsRoot.querySelectorAll('.work-dot')];
  const cards = [...strip.querySelectorAll('.work-card')];
  if (!cards.length) return;
  if (dots.length && dots.length !== cards.length) dots.length = 0;
  let current = 0;
  const targets = () => {
    const stripRect = strip.getBoundingClientRect();
    const max = strip.scrollWidth - strip.clientWidth;
    return cards.map((card, i) => {
      if (i === 0) return 0;
      if (i === cards.length - 1) return max;
      const r = card.getBoundingClientRect();
      const centre = r.left - stripRect.left + strip.scrollLeft + r.width / 2;
      return Math.min(max, Math.max(0, centre - strip.clientWidth / 2));
    });
  };
  const setActive = (index) => {
    current = index;
    dots.forEach((dot, i) => {
      const on = i === index;
      dot.classList.toggle('is-active', on);
      dot.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  };
  let raf = 0;
  const update = () => {
    raf = 0;
    const t = targets();
    const x = strip.scrollLeft;
    let best = 0;
    t.forEach((pos, i) => { if (Math.abs(pos - x) < Math.abs(t[best] - x)) best = i; });
    setActive(best);
  };
  strip.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  window.addEventListener('resize', update);
  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      strip.scrollTo({ left: targets()[i], behavior: 'smooth' });
    });
  });
  update();

  // Glass arrows on the column's edges, centred on the media: the right one
  // shows while the pointer is over a card still (partly) off to the right,
  // the left one over a card back to the left; a click carries the strip to
  // the next or previous snap stop. Hidden at the ends and on touch.
  const prev = column.querySelector('.work-strip-arrow--prev');
  const next = column.querySelector('.work-strip-arrow--next');
  if (!prev || !next || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  prev.hidden = false;
  next.hidden = false;
  const activeIndex = () => current;
  const place = () => {
    const card = cards[0];
    const media = card.querySelector('.work-card-media');
    if (!media) return;
    // From layout, not the animated rects: the cards are still rising in
    // when this first runs, so their boxes sit below where they settle.
    // A card's layout top is the strip's content-box top; the media's
    // offset within the card is unaffected by the card's own transform.
    const s = strip.getBoundingClientRect();
    const c = column.getBoundingClientRect();
    const cardTop = s.top + parseFloat(getComputedStyle(strip).paddingTop);
    const m = media.getBoundingClientRect();
    const inCard = m.top - card.getBoundingClientRect().top;
    const top = `${Math.round(cardTop - c.top + inCard + m.height / 2)}px`;
    prev.style.top = top;
    next.style.top = top;
  };
  place();
  if (window.ResizeObserver) new ResizeObserver(place).observe(column);
  const timers = new Map();
  const canShow = (btn) => (btn === next ? activeIndex() < cards.length - 1 : activeIndex() > 0);
  const show = (btn) => {
    clearTimeout(timers.get(btn));
    btn.classList.toggle('is-shown', canShow(btn));
  };
  const hide = (btn) => {
    clearTimeout(timers.get(btn));
    timers.set(btn, setTimeout(() => btn.classList.remove('is-shown'), 120));
  };
  cards.forEach((card, i) => {
    card.addEventListener('pointerenter', () => {
      const a = activeIndex();
      if (i > a) { show(next); hide(prev); }
      else if (i < a) { show(prev); hide(next); }
      else { hide(next); hide(prev); }
    });
    card.addEventListener('pointerleave', () => { hide(next); hide(prev); });
  });
  [prev, next].forEach((btn) => {
    btn.addEventListener('pointerenter', () => show(btn));
    btn.addEventListener('pointerleave', () => hide(btn));
    btn.addEventListener('click', () => {
      const t = targets();
      const i = btn === next
        ? Math.min(cards.length - 1, activeIndex() + 1)
        : Math.max(0, activeIndex() - 1);
      strip.scrollTo({ left: t[i], behavior: 'smooth' });
      if (!canShow(btn)) hide(btn);
    });
  });
  strip.addEventListener('scroll', () => {
    if (!canShow(next)) next.classList.remove('is-shown');
    if (!canShow(prev)) prev.classList.remove('is-shown');
  }, { passive: true });
}

// Hero polaroid: hovering swaps the kitchen for its party version (CSS
// fades .home-photo-party in) and pops a burst of confetti over the print.
// Pieces are plain spans animated with the Web Animations API and removed
// when done; one burst per hover, mouse only, none under reduced motion.
function initHeroPartyPop() {
  const photo = document.querySelector('body[data-page="home"] .home-photo');
  const sheet = photo && photo.querySelector('.home-photo-sheet');
  if (!photo || !sheet) return;
  if (prefersReducedMotion() || document.documentElement.classList.contains('lite')) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const COLOURS = ['#f25f5c', '#ffe066', '#70c1b3', '#247ba0', '#f4a259', '#b388eb', '#ffffff'];
  // The party print and the confetti layer take the picture's own box,
  // measured (the mount's padding differs top, sides and bottom).
  const main = sheet.querySelector('img:not(.home-photo-party)');
  const party = sheet.querySelector('.home-photo-party');
  const fit = (el) => {
    if (!el || !main) return;
    el.style.left = `${main.offsetLeft}px`;
    el.style.top = `${main.offsetTop}px`;
    el.style.width = `${main.offsetWidth}px`;
    el.style.height = `${main.offsetHeight}px`;
  };
  fit(party);
  if (window.ResizeObserver && main) new ResizeObserver(() => fit(party)).observe(main);
  let last = 0;
  const burst = () => {
    const now = performance.now();
    if (now - last < 700) return;
    last = now;
    const layer = document.createElement('span');
    layer.className = 'home-photo-confetti';
    sheet.appendChild(layer);
    fit(layer);
    const w = layer.offsetWidth || sheet.offsetWidth;
    const h = layer.offsetHeight || sheet.offsetHeight;
    const n = 36;
    let pending = n;
    for (let i = 0; i < n; i += 1) {
      const piece = document.createElement('i');
      const size = 5 + Math.random() * 6;
      piece.style.width = `${size}px`;
      piece.style.height = `${size * (Math.random() < 0.5 ? 0.55 : 1)}px`;
      piece.style.background = COLOURS[i % COLOURS.length];
      piece.style.borderRadius = Math.random() < 0.3 ? '50%' : '1px';
      // From a point low in the middle of the picture, fanning upward.
      const x0 = w * (0.42 + Math.random() * 0.16);
      const y0 = h * 0.72;
      piece.style.left = `${x0}px`;
      piece.style.top = `${y0}px`;
      layer.appendChild(piece);
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9;
      const speed = 120 + Math.random() * 220;
      const dx = Math.cos(angle) * speed;
      const dy = Math.sin(angle) * speed;
      const fall = 160 + Math.random() * 120;
      const spin = (Math.random() - 0.5) * 720;
      const dur = 900 + Math.random() * 500;
      const anim = piece.animate([
        { transform: 'translate(0, 0) rotate(0deg) scale(0.6)', opacity: 1, offset: 0 },
        { transform: `translate(${dx * 0.6}px, ${dy * 0.6}px) rotate(${spin * 0.4}deg) scale(1)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${dx}px, ${dy + fall}px) rotate(${spin}deg) scale(0.9)`, opacity: 0, offset: 1 },
      ], { duration: dur, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' });
      anim.onfinish = () => { piece.remove(); if (--pending === 0) layer.remove(); };
    }
  };
  photo.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    burst();
  });
}
initHeroPartyPop();

// About prints: a perspective tilt that follows the cursor. The pointer's
// offset from the print's centre (-1..1 each way) becomes a few degrees of
// rotateX/rotateY on the sheet (CSS reads --tilt-x/--tilt-y); leaving eases
// it flat. Mouse only, and off in lite mode or under reduced motion.
function initAboutPrintTilt() {
  const prints = [...document.querySelectorAll('body[data-page="home"] .about-print')];
  if (!prints.length || document.documentElement.classList.contains('lite')) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const MAX_X = 9;
  const MAX_Y = 11;
  prints.forEach((print) => {
    const sheet = print.querySelector('.about-print-sheet');
    if (!sheet) return;
    // Pointer moves already arrive once a frame, so the tilt is set directly.
    const set = (nx, ny) => {
      // A turned-over print lies flat; the tilt waits for it to come back.
      if (print.classList.contains('is-turning')) { nx = 0; ny = 0; }
      sheet.style.setProperty('--tilt-x', `${(-ny * MAX_X).toFixed(2)}deg`);
      sheet.style.setProperty('--tilt-y', `${(nx * MAX_Y).toFixed(2)}deg`);
      // The sheen (CSS .about-print-holo) reads the same -1..1 and a
      // percentage across the picture, as the hero polaroid's does.
      sheet.style.setProperty('--tx', nx.toFixed(3));
      sheet.style.setProperty('--hp', `${Math.round(((nx + 1) / 2) * 100)}%`);
    };
    print.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      print.classList.add('is-tilting');
    });
    print.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const r = print.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((event.clientX - r.left) / r.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((event.clientY - r.top) / r.height) * 2 - 1));
      set(nx, ny);
    });
    print.addEventListener('pointerleave', () => {
      print.classList.remove('is-tilting');
      set(0, 0);
    });
  });
}
initAboutPrintTilt();

// About prints: a click turns the print over to a handwritten note on the
// back (CSS .is-flipped rotates the sheet 180deg; the back face is rotated
// to meet it). Works on every pointer type, and under reduced motion the
// flip is instant rather than skipped.
function initAboutPrintFlip() {
  const prints = [...document.querySelectorAll('body[data-page="home"] .about-print')];
  prints.forEach((print) => {
    if (!print.querySelector('.about-print-back')) return;
    let turning = 0;
    print.addEventListener('click', () => {
      print.classList.toggle('is-flipped');
      // Flatten any tilt as it turns, so the flip is a clean turn on one axis.
      const sheet = print.querySelector('.about-print-sheet');
      if (sheet) { sheet.style.setProperty('--tilt-x', '0deg'); sheet.style.setProperty('--tilt-y', '0deg'); }
      // While it turns, the quick hover-tilt transition must not take over
      // (the pointer is still on the print when it's clicked back), or the
      // sheet snaps round before the faces swap at the midpoint.
      print.classList.add('is-turning');
      clearTimeout(turning);
      turning = setTimeout(() => print.classList.remove('is-turning'), 720);
    });
  });
}
initAboutPrintFlip();

// Footage below the fold (the Selected work cards, the About prints) is
// marked up with data-src and preload="none": nothing is fetched until the
// video comes within a screen of the viewport, then it loads and plays.
// Without IntersectionObserver everything loads at once, as before.
function initDeferredVideos() {
  const videos = [...document.querySelectorAll('video[data-src]')];
  if (!videos.length) return;
  const start = (video) => {
    if (!video.dataset.src) return;
    video.src = video.dataset.src;
    video.removeAttribute('data-src');
    video.autoplay = true;
    const play = video.play();
    if (play && play.catch) play.catch(() => {});
  };
  if (!('IntersectionObserver' in window)) { videos.forEach(start); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      start(entry.target);
      io.unobserve(entry.target);
    });
  }, { rootMargin: '100% 0px' });
  videos.forEach((video) => io.observe(video));
}


// Work / Play tabs: the section label switches which strip is shown. The
// panes share a grid cell and CSS handles the cross-fade; here we only
// move the active state and keep the tablist keyboard-friendly.
function initWorkTabs() {
  const section = document.querySelector('.work-column--tabbed');
  if (!section) return;
  const tabs = [...section.querySelectorAll('.work-tab')];
  const panes = [...section.querySelectorAll('.work-pane')];
  if (tabs.length < 2 || panes.length !== tabs.length) return;
  const list = section.querySelector('.work-tabs');
  const placeThumb = () => {
    const on = tabs.find((t) => t.classList.contains('is-active'));
    if (!on || !list) return;
    list.style.setProperty('--thumb-x', `${on.offsetLeft}px`);
    list.style.setProperty('--thumb-w', `${on.offsetWidth}px`);
  };
  placeThumb();
  if (window.ResizeObserver && list) new ResizeObserver(placeThumb).observe(list);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeThumb);
  // Liquid motion: while the pill travels it stretches along its path and
  // flattens a touch, then settles; the direction sets which way it leans.
  let settle = 0;
  const liquid = (from, to) => {
    if (!list || from === to) return;
    if (prefersReducedMotion() || document.documentElement.classList.contains('lite')) return;
    list.style.setProperty('--thumb-dir', to > from ? '1' : '-1');
    list.classList.remove('is-settling');
    list.classList.add('is-moving');
    clearTimeout(settle);
    settle = setTimeout(() => {
      list.classList.remove('is-moving');
      list.classList.add('is-settling');
      settle = setTimeout(() => list.classList.remove('is-settling'), 420);
    }, 260);
  };
  // A soft highlight on the track follows the pointer.
  if (list && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    list.addEventListener('pointermove', (event) => {
      const r = list.getBoundingClientRect();
      list.style.setProperty('--mx', `${((event.clientX - r.left) / r.width * 100).toFixed(1)}%`);
      list.style.setProperty('--my', `${((event.clientY - r.top) / r.height * 100).toFixed(1)}%`);
    });
  }
  const select = (name, focus) => {
    const fromIndex = tabs.findIndex((t) => t.classList.contains('is-active'));
    const toIndex = tabs.findIndex((t) => t.dataset.pane === name);
    liquid(fromIndex, toIndex);
    tabs.forEach((tab) => {
      const on = tab.dataset.pane === name;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    });
    panes.forEach((pane) => {
      const on = pane.dataset.pane === name;
      pane.classList.toggle('is-active', on);
      if (on) pane.removeAttribute('aria-hidden');
      else pane.setAttribute('aria-hidden', 'true');
    });
    placeThumb();
    // Strips measure themselves on resize; a pane that was hidden since
    // load may need a nudge so its dots and arrows line up.
    window.dispatchEvent(new Event('resize'));
  };
  tabs.forEach((tab, i) => {
    tab.tabIndex = tab.classList.contains('is-active') ? 0 : -1;
    tab.addEventListener('click', () => select(tab.dataset.pane, false));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const next = (i + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      select(tabs[next].dataset.pane, true);
    });
  });
}
