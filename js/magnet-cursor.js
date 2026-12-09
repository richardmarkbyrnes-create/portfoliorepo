// The grabbing-hand cursor over the two illustrations. The native pointer
// is hidden there (CSS) and this hand follows it instead, with some weight
// (it eases after the pointer rather than snapping to it, like something
// being dragged), turned so its fingers point at the sun, which trails it. The illustrations publish where their sun is each frame
// (window.__heroSun, window.__footerSun, in page coordinates).
(() => {
  if (document.body.dataset.page !== 'home') return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const hero = document.querySelector('.home-texture:not(.home-texture--footer)');
  const footer = document.querySelector('.footer-orbit');
  if (!hero && !footer) return;

  const el = document.createElement('div');
  el.className = 'magnet-cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='32' height='32'><path d='M6.2 8.6c-.9-.3-1.9.3-1.9 1.3 0 .4.1.7.3 1l1.9 2.8c.2.4.3.8.3 1.2v1.6c0 2.3 1.9 4.2 4.2 4.2h4.4c2.3 0 4.2-1.9 4.2-4.2v-5.2c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6V9.9c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6V9.2c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6v.9c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6v1.1l-1.4-2.3c-.1-.2-.2-.3-.3-.3z' fill='#fff' stroke='#111' stroke-width='1.3' stroke-linejoin='round'/><path d='M10.3 13.2v3.1M12.9 13.2v3.1M15.5 13.2v3.1' stroke='#111' stroke-width='1.2' stroke-linecap='round'/></svg>`;
  document.body.appendChild(el);

  // In the drawing the fingers point straight up: -90 degrees.
  const BASE = -90;
  let over = null;
  let px = 0; let py = 0;      // the real pointer
  let hx = 0; let hy = 0;      // where the hand is drawn, easing after it
  let angle = BASE;
  let raf = 0;
  const WEIGHT = 0.14;         // share of the gap closed per frame

  function sunFor(target) {
    return target === footer ? window.__footerSun : window.__heroSun;
  }
  function frame() {
    if (!over) { raf = 0; return; }
    hx += (px - hx) * WEIGHT;
    hy += (py - hy) * WEIGHT;
    const sun = sunFor(over);
    if (sun) {
      const dx = sun.x - hx; const dy = sun.y - hy;
      // Only steer when the sun is some way off; right under the pointer
      // the direction is noise, so hold the last heading.
      if (Math.hypot(dx, dy) > 6) {
        const want = Math.atan2(dy, dx) * 180 / Math.PI;
        let d = want - angle;
        while (d > 180) d -= 360;
        while (d < -180) d += 360;
        angle += d * 0.2;
      }
    }
    el.style.transform = `translate(${hx}px, ${hy}px) translate(-50%, -50%) rotate(${angle - BASE}deg)`;
    raf = requestAnimationFrame(frame);
  }
  function enter(target) { over = target; hx = px; hy = py; el.classList.add('is-visible'); if (!raf) raf = requestAnimationFrame(frame); }
  function leave() { over = null; el.classList.remove('is-visible'); }

  [hero, footer].filter(Boolean).forEach((t) => {
    t.addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; if (over !== t) enter(t); });
    t.addEventListener('pointerleave', leave);
  });
})();
