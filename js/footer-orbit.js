// Footer illustration: the season's sun low over still water (a moon in
// winter), its glow fading up into the sky and its light laid down the
// water as a shimmering path. The sun follows the pointer, and sets when
// drawn down to the water line. Drawn the way the landscape under the
// hero is: one canvas pixel per two CSS pixels, the colours stepped into a
// few levels with a 4x4 Bayer dither, so the gradients break into the same
// retro cross-hatch and the whole thing dissolves into the page at its edge.
(() => {
  const wrap = document.querySelector('.footer-orbit');
  if (!wrap) return;
  const canvas = wrap.querySelector('.footer-orbit-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // One palette per theme (the theme ids are the seasons: normal is summer,
  // dark is winter), the same stops as the landscape under the hero:
  // ground, the bright rim along the horizon, then the sky from the horizon
  // up. `sun` is the disc; `glow` the sky right around it.
  const SEASONS = {
    spring: { sun: '#f2d56b', glow: '#f8f0bf', ground: '#8fb3cf', rim: '#cfe3f0', sky: ['#f3efc4', '#f4f7ef', '#d3e3f4', '#e9f0f8'] },
    normal: { sun: '#f6c445', glow: '#fde3a0', ground: '#9fc4dc', rim: '#dcedf5', sky: ['#fbdb92', '#f6b5a0', '#fbc79a', '#fcefe4'] },
    autumn: { sun: '#e49a3c', glow: '#f8dca0', ground: '#a5b9cc', rim: '#dde6ee', sky: ['#f6d999', '#f4dfae', '#f8e8c8', '#fcf4e4'] },
    // Winter: a darker sky than the page's own grey, so the lighter grass
    // reads as a hill against it rather than melting in.
    dark: { sun: '#e9e9ec', moon: true, glow: '#4c4c53', ground: '#3e4654', rim: '#8793a6', sky: ['#2b2b2f', '#232326', '#1c1c1f', '#161618'] },
  };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const themeId = () => document.documentElement.getAttribute('data-theme') || 'normal';
  const toPal = (s) => ({
    sun: hex(s.sun), glow: hex(s.glow), ground: hex(s.ground), rim: hex(s.rim), sky: s.sky.map(hex), moon: s.moon ? 1 : 0,
  });
  const paletteFor = (id) => toPal(SEASONS[id] || SEASONS.normal);

  // 4x4 Bayer thresholds, 0-1, as in the hero's dither.
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const LEVELS = 7;
  const CELL = 2;

  // Colours as rgb triples. A season change sweeps the new palette across
  // the picture the way the hero's landscape does: later in the year from
  // the left, earlier from the right, with a ragged front and a swell in
  // the ground riding along with it.
  let current = paletteFor(themeId());
  let target = current;
  let sweep = null; // { from, to, dir, start }
  const SWEEP_MS = 1600;
  const ORDER = ['spring', 'normal', 'autumn', 'dark'];
  let frontNoise = [];

  function lerp(a, b, k) { return a + (b - a) * k; }
  const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  function mixPal(a, b, k) {
    return {
      sun: mix3(a.sun, b.sun, k),
      glow: mix3(a.glow, b.glow, k),
      ground: mix3(a.ground, b.ground, k),
      rim: mix3(a.rim, b.rim, k),
      sky: a.sky.map((s, j) => mix3(s, b.sky[j], k)),
      moon: lerp(a.moon, b.moon, k),
    };
  }

  // Falling details behind the hill, as on the hero texture: snow in
  // winter, leaves in autumn, petals in spring, nothing in summer. Small,
  // few, and gathered towards the middle of the frame. They're written
  // straight into the pixel buffer, only above the ground line, so the
  // grass hides them as they land.
  const FLAKES = { dark: 'snow', autumn: 'leaf', spring: 'petal' };
  const FLAKE_COLOURS = { snow: [255, 255, 255], leaf: [212, 160, 124], petal: [246, 198, 214] };
  let flakes = [];
  let flakeKind = null;
  let lastFlakeT = 0;
  const gauss = () => (Math.random() + Math.random() + Math.random()) / 3; // 0-1, peaked at 0.5
  function spawnFlake(anywhere) {
    const x = Math.floor((0.5 + (gauss() - 0.5) * 0.9) * cw);
    const gy = groundAt[Math.max(0, Math.min(cw - 1, x))] || ch;
    return { x, y: anywhere ? Math.random() * gy : -2, vy: 4 + Math.random() * 5, sway: 1 + Math.random() * 2.5, phase: Math.random() * 6.28, big: Math.random() < 0.3 };
  }
  function seedFlakes(kind) {
    flakeKind = kind;
    flakes = kind ? Array.from({ length: 9 }, () => spawnFlake(true)) : [];
  }

  let W = 0;
  let H = 0;
  let cw = 0;
  let ch = 0;
  let img = null;
  // A few fixed stars for the winter sky, seeded so they hold still.
  let stars = [];
  // Per-column ground height and a little grain for the grass, both seeded.
  let groundAt = [];
  let grain = [];
  let tuftPhase = [];
  let rowPhase = [];
  // The sun, in cell coordinates: where it is, where it's heading, and how
  // far the pointer has taken it from its resting place.
  const sunPos = { x: 0, y: 0, tx: 0, ty: 0, hold: 0, target: 0 };
  // Ground heights for this frame: the hill with the grass swaying on top.
  let groundNow = [];

  function seeded(seed) {
    let s = seed;
    return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }

  function resize() {
    const r = wrap.getBoundingClientRect();
    W = Math.round(r.width);
    H = Math.round(r.height);
    cw = Math.max(1, Math.floor(W / CELL));
    ch = Math.max(1, Math.floor(H / CELL));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
      img = ctx.createImageData(cw, ch);
    }
    const rand = seeded(3);
    stars = Array.from({ length: 26 }, () => ({ x: Math.floor(rand() * cw), y: Math.floor(rand() * ch * 0.6), p: rand() * 6.28 }));
    // The horizon: a gentle hill, highest a little left of the sun, with a
    // ragged pixel edge like a line of grass.
    // The water line: flat, a little under two thirds of the way down.
    groundAt = [];
    for (let x = 0; x < cw; x += 1) groundAt.push(Math.round(ch * 0.64));
    // Per-row ripple phases, so the streaks don't line up row to row.
    rowPhase = Array.from({ length: ch }, () => rand() * 6.28);
    tuftPhase = Array.from({ length: cw }, () => rand() * 6.28);
    grain = Array.from({ length: cw * ch }, () => rand());
    // The sweep's front wobbles: a smooth per-column offset.
    frontNoise = Array.from({ length: cw }, (_, x) => Math.sin(x * 0.11) * 0.08 + Math.sin(x * 0.037 + 1.3) * 0.06);
  }

  // Scroll progress of the block through the viewport, eased: 0 once its
  // bottom has reached the viewport's bottom (the page's foot), negative
  // while it's still lower down.
  let parEased = 0;
  function parallax() {
    const r = wrap.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    const raw = Math.max(-0.5, Math.min(0, (vh - r.bottom) / (r.height * 1.6)));
    parEased += (raw - parEased) * 0.18;
    return parEased;
  }

  function paint(t) {
    const d = img.data;
    // The sweep's progress and front this frame (none when settled).
    let prog = 1;
    let dir = 1;
    if (sweep) {
      const k = Math.min(1, (performance.now() - sweep.start) / SWEEP_MS);
      prog = 1 - Math.pow(1 - k, 2.4);
      dir = sweep.dir;
      if (k >= 1) { current = sweep.to; sweep = null; prog = 1; }
    }
    const front = -0.15 + 1.45 * prog;
    const palA = sweep ? sweep.from : current;
    const palB = sweep ? sweep.to : current;
    // How far the new season has got at column x (0 old, 1 new), and the
    // swell at the front, 0-1.
    const wipeAt = (x, y) => {
      if (!sweep) return 1;
      const u = x / cw;
      const xs = dir > 0 ? u : 1 - u;
      const edge = xs + frontNoise[x] + (y / ch - 0.5) * 0.18;
      const k = (front + 0.1 - edge) / 0.2;
      return k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
    };
    const waveAt = (x) => {
      if (!sweep) return 0;
      const u = x / cw;
      const xs = dir > 0 ? u : 1 - u;
      const dlt = (xs + frontNoise[x] - front) * 4.5;
      return Math.exp(-dlt * dlt) * Math.sin(prog * Math.PI);
    };
    // The palette the sun and stars follow: whichever side of the front
    // the middle column is on.
    const pal = wipeAt(Math.floor(cw / 2), ch / 2) > 0.5 ? palB : palA;
    // The page colour, so the top of the sky can melt into it.
    const bg = hex((getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#ffffff').slice(0, 7));
    // Parallax: as the footer scrolls up into view the water drifts down a
    // little and the sun climbs, so the scene moves at its own pace against
    // the page. -0.5 with the block just below the viewport, 0 at the page's
    // foot, eased so it never jumps.
    const par = reduce ? 0 : parallax();
    const hillShift = Math.round(par * ch * 0.22);
    groundNow = groundAt.map((g, x) => {
      // The season's front lifts the water as it passes; otherwise flat.
      const heave = waveAt(x) * ch * 0.1;
      return Math.round(g - heave) - hillShift;
    });
    const horizon = groundAt[Math.floor(cw / 2)] - hillShift;
    const R = Math.max(5, Math.round(ch * 0.12));
    // The sun's resting place: over the middle, a little over half its
    // disc above the water, bobbing very slowly, rising with the scroll.
    const homeX = cw / 2;
    const homeY = horizon - (R * 0.15 - Math.sin(t * 0.25) * 1.5) - par * R * 3.2;
    // Hovering carries it after the pointer; it eases back when the
    // pointer leaves.
    sunPos.hold += (sunPos.target - sunPos.hold) * 0.06;
    const aimX = homeX + (sunPos.tx - homeX) * sunPos.hold;
    const aimY = homeY + (sunPos.ty - homeY) * sunPos.hold;
    sunPos.x += (aimX - sunPos.x) * 0.12;
    sunPos.y += (aimY - sunPos.y) * 0.12;
    const sx = Math.round(sunPos.x);
    const sy = Math.round(sunPos.y);
    // How much of the disc is above the water (1 all, 0 set), and how low
    // it sits: light reddens, spreads and then dies as it sets.
    const exposure = Math.min(1, Math.max(0, (horizon - sy + R) / (2 * R)));
    const low = 1 - Math.min(1, Math.max(0, (horizon - sy) / (R * 3)));
    const high = Math.min(1, Math.max(0, (horizon - sy - R) / (ch * 0.45)));
    const breathe = 1 + 0.03 * Math.sin(t * 0.45);
    const glowR = ch * (0.6 + 0.3 * low) * breathe * (0.5 + 0.5 * exposure);
    const cx = cw / 2;
    const cy = ch / 2;
    // The dome's half-width: the text column's (600px), or the canvas's on
    // narrow screens. The flare below it grows until the arc clears the
    // canvas's sides at the very bottom.
    const frameHalf = Math.min(cw * 0.5, 300 / CELL);
    const flare = Math.max(0.8, ((cw * 0.5) / frameHalf) / 0.78 - 1);
    for (let y = 0; y < ch; y += 1) {
      const row = (y & 3) * 4;
      for (let x = 0; x < cw; x += 1) {
        const i = (y * cw + x) * 4;
        const b = BAYER[row + (x & 3)];
        const g = grain[y * cw + x];
        const ground = groundNow[x];
        // One pixel's colour in a given palette.
        const shade = (P) => {
          let c;
          if (y >= ground) {
            // Water. Rows of short bright streaks on a darker body, the
            // streaks packed tight at the horizon and opening out towards
            // the foreground (perspective), drifting slowly sideways. The
            // sun lays a shimmering path straight down from where it sits:
            // the streaks under it go warm and bright, flickering, in a
            // column that widens with depth; a smeared image of the disc
            // sits just under the horizon. All of it fades as the sun sets.
            const dRow = y - ground;
            const depth = dRow / Math.max(1, ch - ground);
            // Streak frequency and the share of each row that's lit.
            const freq = 0.55 - depth * 0.3;
            const ph = rowPhase[y] || 0;
            const drift = t * (0.25 + depth * 0.5) * (dRow % 2 ? 1 : -1);
            const wave = Math.sin(x * freq + ph + drift) + 0.6 * Math.sin(x * freq * 2.7 - ph * 1.3 + drift * 1.4);
            const lit = wave > 0.55 - depth * 0.35 ? 1 : 0;
            // Row darkness: a shadowed band just under the horizon, then
            // the body deepening a touch towards the bottom.
            c = P.ground.map((v) => v * (0.92 + 0.08 * Math.min(1, dRow / 4)) * (1 - 0.1 * depth) * (0.985 + 0.03 * g));
            if (lit) c = mix3(c, P.rim, 0.55 + 0.2 * (1 - depth));
            // The sun's path.
            const dxs = x - sunPos.x;
            // Skinny at the horizon, fanning out towards the foreground.
            const colW = (R * 0.18 + depth * depth * ch * 0.6 + depth * R * 0.6) * (0.7 + 0.5 * high);
            const inCol = Math.abs(dxs) < colW;
            if (inCol && exposure > 0) {
              const across = 1 - Math.abs(dxs) / colW;
              const flick = 0.5 + 0.5 * Math.sin(x * 1.7 + y * 2.3 + t * 3.1 + ph);
              const pathK = Math.pow(across, 1.5) * exposure * (lit ? 1 : 0.45) * (0.6 + 0.4 * flick);
              // Warmer and stronger when low; a broad soft pool when high.
              c = mix3(c, mix3(P.sun, P.glow, 0.25 + 0.4 * (1 - low)), pathK * (0.9 + 0.1 * low));
              // The disc's smeared reflection just under the water line.
              const refl = Math.max(0, 1 - dRow / (R * 1.4)) * Math.max(0, 1 - Math.abs(dxs) / (R * 1.1));
              if (refl > 0) c = mix3(c, P.sun, refl * refl * exposure * 0.8 * (0.6 + 0.4 * flick));
            }
            // General warmth on the water facing the sun, widest when high.
            const face = Math.max(0, 1 - Math.abs(dxs) / (cw * (0.12 + 0.3 * high))) * exposure * (0.06 + 0.06 * high);
            c = mix3(c, P.glow, face);
          } else {
            const dx = x - sx;
            const dy = y - sy;
            const inSun = dx * dx + dy * dy <= R * R;
            if (inSun) {
              c = P.sun;
              // Winter's disc is a moon: a few darker crater pixels on it.
              if (P.moon > 0.5 && ((dx === -2 && dy === -3) || (dx === 1 && dy === -5) || (dx === 3 && dy === -2) || (dx === -4 && dy === 0))) {
                c = mix3(P.sun, P.glow, 0.5);
              }
            } else {
              // Sky bands from the horizon up to the top of the frame.
              // The bands drift a touch, like heat over the hill.
              const h = (ground - y) / Math.max(1, ground) + 0.02 * Math.sin(t * 0.4 + x * 0.06);
              const [s0, s1, s2, s3] = P.sky;
              if (h < 0.3) c = mix3(s0, s1, h / 0.3);
              else if (h < 0.6) c = mix3(s1, s2, (h - 0.3) / 0.3);
              else c = mix3(s2, s3, Math.min(1, (h - 0.6) / 0.4));
              // Higher up, the sky gives way to the page colour.
              const up = Math.min(1, Math.max(0, (h - 0.4) / 0.6));
              c = mix3(c, bg, up * up * (3 - 2 * up));
              // The sun's glow, a halo that fades with distance.
              const dist = Math.hypot(dx, dy) / glowR;
              const halo = Math.max(0, 1 - dist);
              c = mix3(c, P.glow, halo * halo * 0.7 * (0.3 + 0.7 * exposure));
            }
          }
          return c;
        };
        // Old season behind the front, new where it has passed, blended
        // across the front's band.
        const wipe = wipeAt(x, y);
        let c;
        if (wipe <= 0) c = shade(palA);
        else if (wipe >= 1) c = shade(palB);
        else c = mix3(shade(palA), shade(palB), wipe);
        // Step each channel into LEVELS, the Bayer threshold deciding which
        // way a cell rounds: the gradients become a cross-hatch.
        d[i] = Math.floor((c[0] / 255) * LEVELS + b) * (255 / LEVELS);
        d[i + 1] = Math.floor((c[1] / 255) * LEVELS + b) * (255 / LEVELS);
        d[i + 2] = Math.floor((c[2] / 255) * LEVELS + b) * (255 / LEVELS);
        // Coverage falls off towards the frame's edge and is dithered too, so
        // the picture dissolves into scattered pixels rather than a soft
        // fade. The sky is domed (an ellipse, like the hero's pill); below
        // the middle the arc keeps going, flaring outwards on a quarter
        // circle, so the sides sweep down and out to meet the full width at
        // the foot of the page.
        let nx = (x - cx) / frameHalf;
        let ny = 0;
        if (y < cy) {
          ny = (cy - y) / (ch * 0.64);
        } else {
          const k = (y - cy) / Math.max(1, ch - cy);
          // A quarter circle carrying on from the dome's side: vertical
          // at the middle, bending further out the lower it goes.
          nx /= 1 + flare * (1 - Math.sqrt(1 - k * k));
        }
        const e = Math.hypot(nx, ny);
        // Below the middle the dissolve runs over a much longer band, so the
        // grass's flared sides feather out gently rather than scatter.
        const soft = y < cy ? 0 : Math.min(1, (y - cy) / Math.max(1, ch - cy));
        const edge = 0.5 - 0.22 * soft;
        const band = 0.6 + 0.6 * soft;
        const cover = e < edge ? 1 : Math.max(0, 1 - (e - edge) / band);
        d[i + 3] = cover * cover > b ? 255 : 0;
      }
    }
    // The falling details, drawn into the sky cells only.
    if (!reduce) {
      const kind = FLAKES[themeId()] || null;
      if (kind !== flakeKind) seedFlakes(kind);
      const dt = Math.min(0.1, Math.max(0, t - lastFlakeT));
      lastFlakeT = t;
      const col = FLAKE_COLOURS[flakeKind];
      flakes.forEach((f, n) => {
        f.y += f.vy * dt;
        const fx = Math.round(f.x + Math.sin(t * 0.9 + f.phase) * f.sway);
        const fy = Math.round(f.y);
        const gy = groundNow[Math.max(0, Math.min(cw - 1, fx))] || ch;
        if (fy >= gy) { flakes[n] = spawnFlake(false); return; }
        // Snow: a 3-cell plus, or a 5-cell flake with its diagonals;
        // leaves and petals: a 2x2 fleck.
        const cells = flakeKind === 'snow'
          ? (f.big
            ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1]]
            : [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]])
          : [[0, 0], [1, 0], [0, 1], [1, 1]];
        cells.forEach(([ox, oy]) => {
          const x = fx + ox;
          const y = fy + oy;
          if (x < 0 || y < 0 || x >= cw || y >= groundNow[x]) return;
          const i = (y * cw + x) * 4;
          if (!d[i + 3]) return;
          d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2];
        });
      });
    }
    ctx.putImageData(img, 0, 0);

    if (pal.moon > 0.5) {
      // Stars, each twinkling on its own beat, only in the sky.
      stars.forEach((s) => {
        if (s.y >= groundNow[s.x] - 2) return;
        const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 1.3 + s.p));
        ctx.fillStyle = `rgba(${pal.sun.map(Math.round).join(',')}, ${tw * 0.9})`;
        ctx.fillRect(s.x, s.y, 1, 1);
      });
    }
  }

  let running = false;
  let raf = 0;
  let start = 0;
  let lastPaint = -1;
  function frame(now) {
    if (!running) return;
    if (!start) start = now;
    const t = (now - start) / 1000;
    // Repaints at ~20fps (it's a CPU pass over every pixel), every frame
    // while a season sweeps through.
    if (sweep || now - lastPaint > 50) {
      lastPaint = now;
      paint(t);
    }
    raf = requestAnimationFrame(frame);
  }
  function still() { paint(0); }
  function play() {
    if (running) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }
  function pause() {
    running = false;
    cancelAnimationFrame(raf);
  }

  let seasonId = themeId();
  new MutationObserver(() => {
    const next = themeId();
    target = paletteFor(next);
    // Off screen or under reduced motion the new season is simply there.
    if (reduce || !running) { current = target; sweep = null; seasonId = next; still(); return; }
    const from = sweep ? mixPal(sweep.from, sweep.to, 0.5) : current;
    const dirn = ORDER.indexOf(next) >= ORDER.indexOf(seasonId) ? 1 : -1;
    sweep = { from, to: target, dir: dirn, start: performance.now() };
    seasonId = next;
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // The sun follows the pointer over the block (fine pointers only).
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reduce) {
    wrap.addEventListener('pointermove', (e) => {
      const r = wrap.getBoundingClientRect();
      sunPos.tx = ((e.clientX - r.left) / Math.max(1, r.width)) * cw;
      // Held between the top of the frame and a little under the water
      // line, so it can set but not sink out of sight.
      sunPos.ty = Math.min(groundAt[0] + ch * 0.1, Math.max(ch * 0.08, ((e.clientY - r.top) / Math.max(1, r.height)) * ch));
      sunPos.target = 1;
    });
    wrap.addEventListener('pointerleave', () => { sunPos.target = 0; });
  }

  window.addEventListener('resize', () => { resize(); if (!running) still(); });

  resize();
  sunPos.x = cw / 2; sunPos.y = groundAt[0] - 1; sunPos.tx = sunPos.x; sunPos.ty = sunPos.y;
  still();
  wrap.classList.add('is-ready');

  if (reduce) return;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !document.hidden) play(); else pause();
    }, { threshold: 0.05 }).observe(wrap);
  } else {
    play();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else if (wrap.getBoundingClientRect().bottom > 0) play();
  });
})();
