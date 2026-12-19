(function () {
  const slides = Array.from(document.querySelectorAll('.slide'));
  if (!slides.length) return;

  const dotsWrap = document.getElementById('deck-dots');
  const countEl = document.getElementById('deck-count');
  const prevBtn = document.getElementById('deck-prev');
  const nextBtn = document.getElementById('deck-next');

  // Elapsed-time readout where the signature used to sit, for pacing a live
  // run-through. Starts at load and restarts on every load — including a
  // back/forward-cache restore, where this script doesn't re-run and the clock
  // would otherwise carry on from the previous visit.
  const timerEl = document.getElementById('deck-timer');
  if (timerEl) {
    let startedAt = performance.now();

    const renderTimer = () => {
      const total = Math.max(0, Math.floor((performance.now() - startedAt) / 1000));
      timerEl.textContent = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
    };

    renderTimer();
    // Twice a second, but the value is always derived from the start timestamp
    // rather than incremented, so a throttled or delayed tick corrects itself
    // instead of quietly losing seconds over an hour-long deck.
    window.setInterval(renderTimer, 500);

    window.addEventListener('pageshow', (event) => {
      if (!event.persisted) return;
      startedAt = performance.now();
      renderTimer();
    });
  }

  // The work list comes from the same source as the site, so the deck can't
  // drift out of date when a project is added or renamed.
  const rows = document.getElementById('deck-work-rows');
  if (rows && window.PROJECTS && window.PROJECT_ORDER) {
    const skip = ['onboarding'];
    rows.innerHTML = window.PROJECT_ORDER
      .filter((slug) => !skip.includes(slug) && window.PROJECTS[slug])
      .map((slug) => {
        const p = window.PROJECTS[slug];
        return `<div class="slide-row">
            <span class="slide-row-company">${p.company}</span>
            <span class="slide-row-project">${p.title}</span>
            <span class="slide-row-year">${p.year}</span>
          </div>`;
      })
      .join('');
  }

  // Light or dark, stored under its own key so the deck never changes the theme
  // the portfolio site is using. No visible control — it's on "T", so there's
  // one less thing on screen while presenting.
  const THEME_KEY = 'deck-theme';

  function applyTheme(dark) {
    if (dark) { document.documentElement.setAttribute('data-theme', 'dark'); document.documentElement.setAttribute('data-season', 'dark'); }
    else { document.documentElement.removeAttribute('data-theme'); document.documentElement.removeAttribute('data-season'); }
  }

  let dark = false;
  try {
    dark = localStorage.getItem(THEME_KEY) === 'dark';
  } catch (error) {
    dark = false;
  }
  applyTheme(dark);

  // A few slides are written for the dark surface whatever the deck is set to —
  // the thank-you cards. They flip the page theme for as long as they're up and
  // hand it back on the way out, so the chrome travels with them instead of
  // sitting in the wrong palette over a dark slide.
  function wantsDark(slide) {
    return !!slide && slide.dataset.slideTheme === 'dark';
  }

  function paintTheme() {
    applyTheme(dark || wantsDark(slides[index]));
  }

  function toggleTheme() {
    dark = !dark;
    paintTheme();
    try {
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch (error) {
      /* private mode — the switch still works, it just won't be remembered */
    }
  }

  const dots = slides.map((slide, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'deck-dot';
    dot.setAttribute('aria-label', `Go to slide ${i + 1}`);
    dot.addEventListener('click', () => show(i, { revealAll: true }));
    dotsWrap?.appendChild(dot);
    return dot;
  });

  // How many dots the rail shows at once, and the distance between two of them
  // — .deck-dot width plus .deck-dots gap in deck.css. Keep the two in step.
  const DOTS_VISIBLE = 7;
  const DOT_PITCH = 14;
  const dotsWindowed = slides.length > DOTS_VISIBLE;
  if (dotsWindowed) dotsWrap?.parentElement?.classList.add('is-windowed');

  // Slide the track so the current dot sits mid-window where it can, and shrink
  // whichever end still has slides behind it — that's the only cue that the
  // rail is a window rather than the whole deck.
  function paintDots() {
    const last = slides.length - 1;
    const start = dotsWindowed
      ? Math.min(
          Math.max(index - Math.floor(DOTS_VISIBLE / 2), 0),
          slides.length - DOTS_VISIBLE
        )
      : 0;
    const end = dotsWindowed ? start + DOTS_VISIBLE - 1 : last;
    if (dotsWrap) dotsWrap.style.translate = `${-start * DOT_PITCH}px 0`;
    dots.forEach((dot, i) => {
      const inWindow = i >= start && i <= end;
      dot.classList.toggle('is-current', i === index);
      dot.classList.toggle(
        'is-edge',
        inWindow && ((i === start && start > 0) || (i === end && end < last))
      );
      dot.setAttribute('aria-current', i === index ? 'true' : 'false');
      // Dots outside the window are clipped, so keep them off the tab ring.
      dot.setAttribute('aria-hidden', inWindow ? 'false' : 'true');
      dot.tabIndex = inWindow ? 0 : -1;
    });
  }

  let index = 0;
  // Lines that reveal one keypress at a time, for slides that build up.
  let steps = [];
  let step = 0;

  function stepsFor(slide) {
    const lines = Array.from(slide.querySelectorAll('.step'));
    if (lines.length) return lines;
    // A slide can build on artwork alone — a slot cycling through screens of one
    // flow, with no copy stepping beside it. The first frame is up on arrival,
    // so the rest are what the presses are for. These only stand in as the
    // counter: paintPairedArt runs after paintSteps and settles which frame is
    // actually showing.
    return Array.from(slide.querySelectorAll('[data-step-only]')).slice(1);
  }

  function paintSteps() {
    steps.forEach((el, i) => el.classList.toggle('is-revealed', i < step));
    paintActiveLine();
    paintPairedArt();
    paintHeading();
  }

  // A heading that hands the slide over once the content starts arriving. Set
  // inline rather than from a stylesheet: opacity and translate on a slide's
  // direct children are owned by the entry transition (.slide.is-current > *),
  // which wins them however specific the competing rule is — pointer-events from
  // the same rule applies, those two don't.
  function paintHeading() {
    const heading = slides[index].querySelector('.slide-heading');
    if (!heading) return;
    const handedOver = step > 0;
    // Set inline for the same reason the values are: `.slide.is-current > *`
    // gives every direct child the entry stagger's 0.6s delay, which would hold
    // the heading on screen for half a second after the first column had already
    // arrived. Matching .step's timing exactly makes the two read as one move.
    heading.style.transition =
      'opacity 0.4s cubic-bezier(0.22, 1, 0.36, 1), translate 0.4s cubic-bezier(0.22, 1, 0.36, 1)';
    heading.style.opacity = handedOver ? '0' : '';
    heading.style.translate = handedOver ? '0 -6px' : '';
    heading.style.pointerEvents = handedOver ? 'none' : '';
  }

  // Artwork tied to a line rather than taking a keypress of its own. Giving these
  // the .step class would work visually but would also make each one its own
  // press, so a four-line list would take eight; data-step pairs a photo to the
  // line it belongs to and they arrive together. Index 0 is on screen from the
  // start, matching the first line, which is never a step.
  function paintPairedArt() {
    // data-step accumulates: everything up to the current line stays on screen.
    slides[index].querySelectorAll('[data-step]').forEach((el) => {
      el.classList.toggle('is-revealed', step >= Number(el.dataset.step));
    });
    // data-step-only replaces: just the one belonging to the current line shows,
    // for artwork that is successive states of the same thing rather than a pile.
    slides[index].querySelectorAll('[data-step-only]').forEach((el) => {
      el.classList.toggle('is-revealed', step === Number(el.dataset.stepOnly));
    });
  }

  // The marker on the line that just arrived reads at full strength; the ones
  // above it sit back. Line 0 is always on screen, so step is its index.
  function paintActiveLine() {
    const lines = Array.from(slides[index].querySelectorAll('.career-line'));
    if (!lines.length) return;
    const active = Math.min(step, lines.length - 1);
    lines.forEach((line, i) => line.classList.toggle('is-active', i === active));
  }

  function show(next, { revealAll = false } = {}) {
    const target = Math.min(Math.max(next, 0), slides.length - 1);
    // Coming backwards onto a build slide, everything should already be there.
    const backwards = target < index;
    index = target;
    slides.forEach((slide, i) => {
      const current = i === index;
      slide.classList.toggle('is-current', current);
      // Keep the off-screen slides out of the reading order entirely.
      slide.setAttribute('aria-hidden', current ? 'false' : 'true');
    });
    paintTheme();
    paintDots();
    if (countEl) countEl.textContent = `${index + 1} / ${slides.length}`;
    document.body.dataset.deckSlide = String(index + 1);
    if (prevBtn) prevBtn.disabled = index === 0;
    if (nextBtn) nextBtn.disabled = index === slides.length - 1;
    window.location.hash = index === 0 ? '' : `#${index + 1}`;

    // A looping recording would otherwise be picked up wherever it happened to
    // be when the slide came round. Rewind so it always opens on frame one.
    slides[index].querySelectorAll('video[autoplay]').forEach((video) => {
      video.currentTime = 0;
      const playing = video.play();
      if (playing) playing.catch(() => { /* blocked until a gesture — fine */ });
    });

    steps = stepsFor(slides[index]);
    // Nothing pre-revealed: a slide decides what's visible on arrival by which
    // lines carry .step at all.
    step = (backwards || revealAll) ? steps.length : 0;
    paintSteps();
  }

  // Walks the build first, then moves slide. The arrows disable only at the very
  // ends, so a half-built slide still reads as "more to come".
  function go(delta) {
    if (delta > 0) {
      if (step < steps.length) {
        step += 1;
        paintSteps();
        return;
      }
      show(index + 1);
      return;
    }
    if (step > 0) {
      step -= 1;
      paintSteps();
      return;
    }
    show(index - 1);
  }

  // Arrow keys drive the same buttons, so flash their press state too.
  function flash(button) {
    if (!button || button.disabled) return;
    button.classList.add('is-pressed');
    window.setTimeout(() => button.classList.remove('is-pressed'), 140);
  }

  prevBtn?.addEventListener('click', () => go(-1));
  nextBtn?.addEventListener('click', () => go(1));

  const NEXT_KEYS = ['ArrowRight', 'ArrowDown', 'PageDown', ' '];
  const PREV_KEYS = ['ArrowLeft', 'ArrowUp', 'PageUp'];

  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    // Typing in the inline editor must not also drive the deck — space would
    // advance a slide and "t" would flip the theme mid-sentence.
    if (event.target instanceof HTMLElement && event.target.isContentEditable) return;
    if (NEXT_KEYS.includes(event.key)) {
      event.preventDefault();
      flash(nextBtn);
      go(1);
    } else if (PREV_KEYS.includes(event.key)) {
      event.preventDefault();
      flash(prevBtn);
      go(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      show(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      show(slides.length - 1, { revealAll: true });
    } else if (event.key === 't' || event.key === 'T') {
      event.preventDefault();
      toggleTheme();
    }
  });

  // Touch swipe.
  let startX = null;
  window.addEventListener('touchstart', (event) => {
    startX = event.touches[0].clientX;
  }, { passive: true });
  window.addEventListener('touchend', (event) => {
    if (startX === null) return;
    const dx = event.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    startX = null;
  }, { passive: true });

  const fromHash = parseInt(window.location.hash.replace('#', ''), 10);
  show(Number.isFinite(fromHash) ? fromHash - 1 : 0);
})();
