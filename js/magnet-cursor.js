// The site's cursor: the native pointer is hidden and a drawn one sits on
// the mouse, in the same white-and-black hand as the illustrations' grab
// (which alone keeps a little weight, easing after the mouse like a drag). Three
// faces: an arrow over the page, a pointing hand over anything clickable,
// and the grabbing hand over the two landscapes, where it also turns
// toward the sun. Fine pointers only; text fields keep their own caret.
(() => {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  // Motion paused (the toolbar button) or lite mode (theme-init.js, for
  // machines that can't keep a drawn cursor on the mouse): the native
  // pointer stays.
  if (document.documentElement.classList.contains('motion-paused') || document.documentElement.classList.contains('lite')) {
    document.documentElement.classList.remove('has-site-cursor');
    document.getElementById('cursor-veil')?.remove();
    window.__siteCursorOff = true;
    return;
  }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // A drawn cursor only works when it can keep up with the mouse. There's
  // no signal for low power mode or battery saver, but their effect shows
  // up as a slower frame rate (and often a near-empty battery), so the
  // cursor steps aside to the native one when it sees that, and stays
  // aside for the rest of the page. The head script's class is dropped
  // too, which brings the native pointer back everywhere.
  function fallBack() {
    document.documentElement.classList.remove('has-site-cursor');
    const el = document.querySelector('.site-cursor');
    if (el) el.remove();
    const veil = document.getElementById('cursor-veil');
    if (veil) veil.remove();
    window.__siteCursorOff = true;
  }
  if (reduce) { fallBack(); return; }
  if (navigator.getBattery) {
    navigator.getBattery().then((b) => {
      const check = () => { if (!b.charging && b.level <= 0.2) fallBack(); };
      check();
      b.addEventListener('levelchange', check);
      b.addEventListener('chargingchange', check);
    }).catch(() => {});
  }
  // Frame pacing: a short sample now and then. A healthy display gives
  // ~16ms frames (or ~8ms); low power mode on a Mac holds at 60Hz but
  // throttles the browser so frames stretch towards 30ms and beyond.
  function sampleFrames(done) {
    const gaps = [];
    let last = 0;
    const tick = (now) => {
      if (last) gaps.push(now - last);
      last = now;
      if (gaps.length < 40) requestAnimationFrame(tick);
      else { gaps.sort((a, b) => a - b); done(gaps[Math.floor(gaps.length / 2)]); }
    };
    requestAnimationFrame(tick);
  }
  let slowStrikes = 0;
  const watch = () => {
    if (window.__siteCursorOff || document.hidden) { setTimeout(watch, 8000); return; }
    sampleFrames((median) => {
      // Only a sustained crawl counts: three samples in a row past 34ms
      // (a healthy 60Hz frame is ~16ms, a throttled one 30ms+).
      slowStrikes = median > 34 ? slowStrikes + 1 : 0;
      if (slowStrikes >= 3) fallBack();
      else setTimeout(watch, 8000);
    });
  };
  setTimeout(watch, 1500);
  const hero = document.querySelector('.home-texture:not(.home-texture--footer)');
  const footer = document.querySelector('.footer-orbit');

  const el = document.createElement('div');
  el.className = 'site-cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<span class="site-cursor-face site-cursor-arrow"><svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='26' height='26'><path d='M5.5 3.2l13.2 11.1h-6.9l4.1 8.3-2.8 1.3-4-8.4-4.6 4.9z' fill='#fff' stroke='#111' stroke-width='1.5' stroke-linejoin='round'/></svg></span><span class="site-cursor-face site-cursor-pointer"><svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='30' height='30'><path d='M9.4 2.6c-.9 0-1.6.7-1.6 1.6v8.3l-1.5-1.9c-.6-.8-1.7-.9-2.4-.3-.7.6-.8 1.6-.3 2.3l3.6 5.3c1 1.5 2.7 2.4 4.5 2.4h3.2c2.6 0 4.7-2.1 4.7-4.7v-4.4c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6v-.6c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6v-.9c0-.9-.7-1.6-1.6-1.6S11 8.9 11 9.8V4.2c0-.9-.7-1.6-1.6-1.6z' fill='#fff' stroke='#111' stroke-width='1.4' stroke-linejoin='round'/></svg></span><span class="site-cursor-face site-cursor-grab"><svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='32' height='32'><path d='M6.2 8.6c-.9-.3-1.9.3-1.9 1.3 0 .4.1.7.3 1l1.9 2.8c.2.4.3.8.3 1.2v1.6c0 2.3 1.9 4.2 4.2 4.2h4.4c2.3 0 4.2-1.9 4.2-4.2v-5.2c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6V9.9c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6V9.2c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6v.9c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6v1.1l-1.4-2.3c-.1-.2-.2-.3-.3-.3z' fill='#fff' stroke='#111' stroke-width='1.3' stroke-linejoin='round'/><path d='M10.3 13.2v3.1M12.9 13.2v3.1M15.5 13.2v3.1' stroke='#111' stroke-width='1.2' stroke-linecap='round'/></svg></span>`;
  el.dataset.mode = 'arrow';
  document.body.appendChild(el);
  // Over the hero landscape the grab carries a small pill with the time in
  // Amsterdam, the clock its sun is set by (texture-block.js publishes the
  // reading; the pill keeps its own in case the shader isn't running).
  const clock = document.createElement('div');
  clock.className = 'site-cursor-time';
  clock.setAttribute('aria-hidden', 'true');
  document.body.appendChild(clock);
  const clockFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit', hour12: false });
  const readClock = () => (over === footer ? window.__footerClock : window.__heroClock) || clockFmt.format(new Date());
  function tickClock() { clock.textContent = readClock(); }
  setInterval(tickClock, 15000);
  document.documentElement.classList.add('has-site-cursor');
  window.__siteCursorReady = true;

  const CLICKABLE = 'a, button, [role="button"], [role="menuitem"], [role="menuitemradio"], label, select, summary, [tabindex]:not([tabindex="-1"]), .work-row-main';
  const TEXTY = 'input, textarea, [contenteditable="true"]';
  // The grab hand's fingers point up in the drawing: -90 degrees.
  const BASE = -90;
  const WEIGHT = 1;                        // the arrow and pointer: on the mouse
  const GRAB_WEIGHT = reduce ? 1 : 0.14;   // the grab: heavier, like dragging
  let px = 0; let py = 0;                  // the real pointer
  let hx = 0; let hy = 0;                  // where the cursor is drawn
  let mode = 'arrow';
  let over = null;                         // which landscape, for the grab
  tickClock();
  let angle = BASE;
  let raf = 0;
  let shown = false;
  // Across a page change the browser shows its own arrow until the mouse
  // first moves on the new page (the new document doesn't know where the
  // pointer is until then), and nothing in the page can hurry that. So the
  // drawn cursor waits for that first move too, rather than sitting beside
  // the system one. The head script's veil is lifted here.
  const veil = document.getElementById('cursor-veil');
  if (veil) requestAnimationFrame(() => requestAnimationFrame(() => veil.remove()));

  const sunFor = (target) => (target === footer ? window.__footerSun : window.__heroSun);
  function setMode(next, target) {
    over = target || null;
    if (next === mode) return;
    mode = next;
    el.dataset.mode = mode;
    if (mode !== 'grab') { angle = BASE; clock.classList.remove('is-visible'); }
  }
  function classify(target) {
    if (!target || !(target instanceof Element)) return setMode('arrow');
    if (target.closest(TEXTY)) { el.classList.add('is-hidden'); return; }
    // Over the drawings that raise a polaroid (the portrait and the dogs),
    // the print is the pointer: the cursor steps aside.
    if (target.closest('.about-line-art-hit')) { el.classList.add('is-hidden'); return; }
    el.classList.remove('is-hidden');
    if (hero && hero.contains(target)) return setMode('grab', hero);
    if (footer && footer.contains(target)) return setMode('grab', footer);
    if (target.closest(CLICKABLE)) return setMode('pointer');
    setMode('arrow');
  }

  function frame() {
    const w = mode === 'grab' ? GRAB_WEIGHT : WEIGHT;
    hx += (px - hx) * w;
    hy += (py - hy) * w;
    let rot = 0;
    if (mode === 'grab' && over) {
      const sun = sunFor(over);
      if (sun) {
        const dx = sun.x - hx; const dy = sun.y - hy;
        if (Math.hypot(dx, dy) > 6) {
          const want = Math.atan2(dy, dx) * 180 / Math.PI;
          let d = want - angle;
          while (d > 180) d -= 360;
          while (d < -180) d += 360;
          angle += d * 0.2;
        }
      }
      rot = angle - BASE;
    }
    el.style.transform = `translate(${hx}px, ${hy}px) rotate(${rot}deg)`;
    const showClock = mode === 'grab' && !!over && !el.classList.contains('is-hidden') && shown;
    clock.classList.toggle('is-visible', showClock);
    if (showClock) {
      clock.style.transform = `translate(${hx + 20}px, ${hy + 14}px)`;
      // Over the footer the reading follows the sun as it's pulled.
      const txt = readClock();
      if (clock.textContent !== txt) clock.textContent = txt;
    }
    const settled = Math.abs(px - hx) < 0.2 && Math.abs(py - hy) < 0.2 && mode !== 'grab';
    raf = settled ? 0 : requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  document.addEventListener('pointermove', (e) => {
    // Only the real mouse: the project pages drive their figures with
    // synthetic pointer events on scroll (hairline-scroll.js), and those
    // must not carry the cursor off with them.
    if (!e.isTrusted || window.__siteCursorOff) return;
    px = e.clientX; py = e.clientY;
    if (!shown) { hx = px; hy = py; shown = true; el.classList.add('is-visible'); }
    classify(e.target);
    kick();
  }, { passive: true });
  document.addEventListener('pointerdown', () => el.classList.add('is-down'));
  document.addEventListener('pointerup', () => el.classList.remove('is-down'));
  document.addEventListener('pointerleave', () => { shown = false; el.classList.remove('is-visible'); clock.classList.remove('is-visible'); });
  document.documentElement.addEventListener('mouseleave', () => { shown = false; el.classList.remove('is-visible'); });
  window.addEventListener('blur', () => { shown = false; el.classList.remove('is-visible'); });
})();
