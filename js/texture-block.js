// The home page's morphing texture: a soft gradient of a few colours, pushed
// around by layered (domain-warped) noise so it slowly folds over itself, with
// film grain on top. Drawn in WebGL into a small canvas and scaled up, so it's
// cheap; it pauses when off screen or the tab is hidden, and holds a single
// still frame for anyone who prefers reduced motion. No WebGL: the CSS
// gradient behind the canvas shows instead.
//
// It runs once per .home-texture on the page: the block under the hero and
// the full-width one in the footer (which carries data-no-details, since the
// seasonal footer draws its own petals, leaves and snow over it).
(function () {
  document.querySelectorAll('.home-texture').forEach(initTexture);

  function initTexture(wrap) {
  const canvas = wrap.querySelector('.home-texture-canvas');
  if (!canvas) return;
  const noDetails = wrap.hasAttribute('data-no-details');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false });
  if (!gl) return;

  const VERT = `
    attribute vec2 p;
    void main() { gl_Position = vec4(p, 0.0, 1.0); }
  `;
  const FRAG = `
    precision highp float;
    uniform vec2 res;
    uniform float t;
    uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; uniform vec3 c4; uniform vec3 c5;
    uniform float grain;
    uniform vec2 mouse;
    uniform float pull;
    uniform float ditherCell;
    // Season sweep: the incoming palette (n0-n3) washes across the old one
    // (c0-c3) as prog runs 0 -> 1, in direction dir (1 left to right, -1
    // right to left).
    uniform vec3 n0; uniform vec3 n1c; uniform vec3 n2c; uniform vec3 n3; uniform vec3 n4c; uniform vec3 n5c;
    uniform float prog;
    uniform float dir;
    // Entrance, 0 -> 1 over the first moments on screen: the land rises into
    // place and the layers come in one after another, bottom to top.
    uniform float intro;
    // The sun's colour, set per season (a white moon in winter).
    uniform vec3 sunCol;
    uniform float moon;
    // Where the pointer is holding the sun (0-1, y up) and how far it has
    // taken over from the sun's own resting place.
    uniform vec2 sunPtr;
    uniform float sunMix;
    // The disc's own colour (the footer plate's, per season).
    uniform vec3 discCol;
    // The sun's resting place by the clock in Amsterdam: x across the frame
    // (east to west) and its lift above the ground line there, negative once
    // it has set. And a wash over the whole field for the hour: warm at the
    // ends of the day, cool and dim at night.
    uniform vec2 sunHome;
    uniform vec3 tint;
    uniform float tintAmt;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
                 mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
    }
    // 4x4 ordered (Bayer) threshold, 0-1, for the dither.
    float bayer4(vec2 c) {
      vec2 a = mod(floor(c), 4.0);
      float x = a.x, y = a.y;
      float b = mod(x, 2.0) * 2.0 + mod(y, 2.0) * 3.0;
      b = mod(b, 4.0);
      float b2 = mod(floor(x / 2.0), 2.0) * 2.0 + mod(floor(y / 2.0), 2.0) * 3.0;
      b2 = mod(b2, 4.0);
      return (b * 4.0 + b2 + 0.5) / 16.0;
    }
    // Six stops: deep ground, the bright rim, then four bands of sky from
    // the horizon up (a2 just above the land, a5 at the top). Seasons that
    // only have one sky colour fill the middle bands in between, so their
    // gradient comes out as smooth as before; summer uses all four for a
    // sunset.
    vec3 shade(float h, float body, vec3 a0, vec3 a1, vec3 a2, vec3 a3, vec3 a4, vec3 a5) {
      vec3 col = a0;
      col = mix(col, a1, smoothstep(-0.14, -0.02, h) * (0.55 + 0.45 * body));
      col = mix(col, a1, smoothstep(-0.05, 0.0, h));
      col = mix(col, a2, smoothstep(0.0, 0.07, h));
      float hs = h + (body - 0.45) * 0.12;
      // Wide, overlapping blends between the sky bands, so each fades into
      // the next rather than meeting it at an edge.
      col = mix(col, a3, smoothstep(0.05, 0.22, hs));
      col = mix(col, a4, smoothstep(0.14, 0.35, hs));
      col = mix(col, a5, smoothstep(0.26, 0.54, hs));
      // Deeper ground towards the bottom and in the hollows.
      col *= 1.0 - 0.18 * smoothstep(0.0, -0.45, h) * (1.0 - body);
      return col;
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.02 + 3.1; a *= 0.5; }
      return v;
    }

    void main() {
      // Everything is worked out once per dither cell (the fragment snapped
      // to its cell's centre), so each cell comes out one flat pixel, as
      // the footer landscape's do, rather than a gradient under a pattern.
      vec2 fc = (floor(gl_FragCoord.xy / ditherCell) + 0.5) * ditherCell;
      vec2 uv = fc / res;
      float aspect = res.x / res.y;
      // The cursor: a soft swell that lifts the ground and pushes the sky
      // aside around the pointer, eased in and out (pull).
      vec2 dm = (uv - mouse) * vec2(aspect, 1.0);
      float near = exp(-dot(dm, dm) * 4.5) * pull;
      uv.x -= dm.x * near * 0.12;
      vec2 p = vec2(uv.x * aspect, uv.y);
      float s = t * 0.06;

      // One big, smooth landform rather than many small ones, after the
      // reference: a ground line that swings through broad dips, rises and
      // diagonal slopes. Built from very low-frequency noise plus a tilt
      // whose direction wanders, so over time it goes from a gentle valley
      // to a steep diagonal and back.
      float n1 = fbm(vec2(p.x * 0.55 + s, s * 0.6)) - 0.44;
      float n2 = fbm(vec2(p.x * 1.1 - s * 1.3, 7.0 + s * 0.4)) - 0.44;
      float ang = sin(t * 0.045) * 1.1 + sin(t * 0.11 + 2.0) * 0.35;
      float tilt = (uv.x - 0.5) * sin(ang) * 0.6;
      // A slow, wandering bend: broad dips and humps across the width, whose
      // depth swells and shrinks, so it sometimes scoops into a deep U.
      float bend = sin(uv.x * (2.2 + sin(t * 0.05) * 1.2) + t * 0.08 + 1.5) * (0.13 + 0.1 * sin(t * 0.07 + 0.7));
      // The season sweep's front, along the direction of travel, with a
      // ragged, slightly diagonal edge. A swell rides along with it, so the
      // landscape heaves as the new season passes through.
      float xs = dir > 0.0 ? uv.x : 1.0 - uv.x;
      float front = mix(-0.15, 1.3, prog);
      float edge = xs + (fbm(vec2(uv.y * 2.5, t * 0.4)) - 0.45) * 0.3 + (uv.y - 0.5) * 0.18;
      float wipe = prog >= 1.0 ? 1.0 : smoothstep(front + 0.1, front - 0.1, edge);
      float wave = exp(-pow((edge - front) * 4.5, 2.0)) * sin(prog * 3.14159);
      float rise = 1.0 - pow(1.0 - clamp(intro / 0.7, 0.0, 1.0), 3.0);
      // The landform's swing from its middle height, softly limited so it
      // can't climb or sink out of the frame: unchanged near the middle,
      // easing off towards +/-0.11 and never reaching it (was 0.16; the
      // tilt and bend are scaled back with it, so the land breathes rather
      // than heaves). The visible pill spans y 0.2-0.8, so the ground stays
      // between ~0.33 and ~0.55 and
      // every view keeps both land and sky (left alone, the waves lined up
      // and filled the frame with one colour about a third of the time).
      float swing = n1 * 0.9 + n2 * 0.12 + tilt + bend;
      swing = swing / (1.0 + abs(swing) / 0.11);
      // Centred a little low (0.42 rather than the middle), so the sky
      // gets the larger share of the frame.
      float ground = 0.42 + swing + near * 0.42 + wave * 0.16 - (1.0 - rise) * 0.35;

      // Now and then a soft vertical ripple runs through the sky, like light
      // through glass, then fades.
      float pulse = smoothstep(0.55, 1.0, sin(t * 0.13 + 1.0));
      float ripple = sin(p.x * 38.0 + t * 0.6 + fbm(p * 3.0) * 6.0) * 0.012 * pulse;

      // The ripple only shows up in the sky, so the ground's edge stays clean.
      float h0 = uv.y - ground;
      float h = h0 + ripple * smoothstep(0.04, 0.16, h0);
      // Gentle unevenness inside each band, so the masses aren't flat fills.
      float body = fbm(p * 1.4 + vec2(s * 0.7, -s * 0.5));

      // Dark ground, a narrow bright rim at the edge, then sky going pale:
      // the old season behind the front, the new one where it has passed.
      vec3 col = shade(h, body, c0, c1, c2, c3, c4, c5);
      if (wipe > 0.0) col = mix(col, shade(h, body, n0, n1c, n2c, n3, n4c, n5c), wipe);

      // The sun (a full moon in winter), low over the middle of the frame and
      // half hidden by the hill, as at the foot of the page. It sits on the
      // ground line as it is at the centre column, so the hill can rise
      // over it and sink away from it as the land moves; it drifts a touch
      // on its own and bobs very slowly. Its glow warms the sky around it.
      // The sun's resting place: over the middle, just clear of the hill.
      // Where it rests follows the time of day (sunHome, from the page's
      // clock): rising on the left in the morning, high over the middle at
      // noon, sinking on the right towards evening; the moon the same by night.
      float hx = sunHome.x;
      float n1c0 = fbm(vec2(hx * aspect * 0.55 + s, s * 0.6)) - 0.44;
      float n2c0 = fbm(vec2(hx * aspect * 1.1 - s * 1.3, 7.0 + s * 0.4)) - 0.44;
      float tiltc = (hx - 0.5) * sin(ang) * 0.6;
      float bendc = sin(hx * (2.2 + sin(t * 0.05) * 1.2) + t * 0.08 + 1.5) * (0.13 + 0.1 * sin(t * 0.07 + 0.7));
      float swingc = n1c0 * 0.9 + n2c0 * 0.12 + tiltc + bendc;
      swingc = swingc / (1.0 + abs(swingc) / 0.11);
      float groundc = 0.42 + swingc - (1.0 - rise) * 0.35;
      vec2 home = vec2(hx + sin(t * 0.02) * 0.015, groundc + sunHome.y + sin(t * 0.05) * 0.008);
      // Hovering carries it off after the pointer.
      vec2 sunAt = mix(home, sunPtr, sunMix);
      float sunR = 0.085;
      // The hill's height under the sun, so we know how much of it shows.
      float n1s = fbm(vec2(sunAt.x * aspect * 0.55 + s, s * 0.6)) - 0.44;
      float n2s = fbm(vec2(sunAt.x * aspect * 1.1 - s * 1.3, 7.0 + s * 0.4)) - 0.44;
      float tilts = (sunAt.x - 0.5) * sin(ang) * 0.6;
      float bends = sin(sunAt.x * (2.2 + sin(t * 0.05) * 1.2) + t * 0.08 + 1.5) * (0.13 + 0.1 * sin(t * 0.07 + 0.7));
      float swings = n1s * 0.9 + n2s * 0.12 + tilts + bends;
      swings = swings / (1.0 + abs(swings) / 0.11);
      float groundS = 0.42 + swings - (1.0 - rise) * 0.35;
      // 1 with the whole disc above the hill, 0 once it has sunk behind it.
      float exposure = smoothstep(-sunR, sunR, sunAt.y - groundS);
      // How low it sits: light reddens and spreads along the ground as it
      // nears the horizon, and fades as it sets.
      float low = 1.0 - smoothstep(0.0, 0.25, sunAt.y - groundS);
      // The lower it hangs, the more the sun and its light lean to orange
      // (not the moon).
      float lowK = low * low * (1.0 - moon);
      vec3 sunCol = mix(sunCol, vec3(0.95, 0.62, 0.38), lowK * 0.4);
      vec3 discCol = mix(discCol, vec3(0.96, 0.74, 0.44), lowK * 0.45);
      vec2 ds = (uv - sunAt) * vec2(aspect, 1.0);
      float dsun = length(ds);
      float sky = step(0.0, h0);
      // The hour's wash: over the sky mostly, a little on the land.
      col = mix(col, tint, tintAmt * mix(0.45, 1.0, sky));
      // Sky glow: a halo round the disc, bigger and warmer when low.
      float glow = exp(-dsun * dsun * mix(9.0, 5.0, low)) * mix(0.55, 0.22, moon) * (0.35 + 0.65 * exposure) * sky;
      col = mix(col, sunCol, glow);
      // Ground light. Light skims the top of the grass: a warm lift along
      // the ground line under and around the sun, strongest at the rim and
      // dying away down the slope, and a soft reflected sheen spreading
      // down from the point below the sun. Both go as the sun sets.
      // The higher the sun, the wider its light falls on the ground: low,
      // a tight warm bar under it; high, a broad even pool across the hill.
      float high = smoothstep(0.0, 0.4, sunAt.y - groundS);
      float spreadX = mix(14.0, 2.5, high);
      float spreadY = mix(40.0, 10.0, high);
      float dxg = ds.x;
      float belowSun = max(0.0, -h0);
      float rimLight = exp(-dxg * dxg * spreadX) * exp(-belowSun * spreadY) * (1.0 - sky);
      float sheen = exp(-dxg * dxg * mix(6.0, 1.6, high)) * exp(-belowSun * mix(9.0, 4.0, high)) * (1.0 - sky) * mix(0.45, 0.6, high);
      float groundLit = (rimLight * 0.7 + sheen) * exposure * mix(1.0, 0.4, moon) * (0.6 + 0.4 * low);
      col = mix(col, sunCol, groundLit);
      // And a faint warmth to the ground facing the sun generally, so the
      // far slope reads lit from that side.
      float facing = clamp(1.0 - abs(dxg) * 1.6, 0.0, 1.0) * (1.0 - sky) * exposure * 0.08;
      col = mix(col, sunCol, facing);
      // The disc fades out over its rim rather than ending on an edge:
      // solid to about two thirds of its radius, then softening to nothing
      // a little past it. A full moon in winter, the same shape.
      // A slight white bloom behind the disc: strongest at its rim, gone
      // by about two and a half radii, softer at night.
      float bloom = (1.0 - smoothstep(sunR * 0.9, sunR * 2.6, dsun)) * sky * (0.3 + 0.7 * exposure);
      col = mix(col, vec3(1.0), bloom * mix(0.45, 0.22, moon));
      // A solid disc with a crisp edge (the dither squares it off into
      // pixels), in the footer plate's sun colour for the season.
      float disc = (1.0 - smoothstep(sunR * 0.96, sunR * 1.02, dsun)) * sky;
      col = mix(col, discCol, disc);
      // Winter's disc is a moon: a few soft maria (darker patches) and a
      // scatter of small craters, drawn into the disc. The patches are
      // low-frequency noise over the disc; the craters small rings where
      // a finer noise peaks. Both shade the ivory with the sky's grey.
      if (moon > 0.5 && disc > 0.0) {
        vec2 mp = (uv - sunAt) / sunR;
        float maria = smoothstep(0.45, 0.75, fbm(mp * 1.6 + vec2(3.1, 7.4)));
        float cr = noise(mp * 6.0 + vec2(11.0, 5.0));
        float crater = smoothstep(0.78, 0.86, cr) - smoothstep(0.86, 0.94, cr) * 0.6;
        // A little limb shading towards the edge.
        float limb = smoothstep(0.6, 1.0, length(mp)) * 0.25;
        vec3 shade = mix(discCol, sunCol, 0.8);
        col = mix(col, shade, disc * (maria * 0.4 + crater * 0.5 + limb * 1.2));
      }

      // Engraving marks over the tones, on the dither's own cell rows.
      float cellRow = floor(fc.y / ditherCell);
      float cellCol = floor(fc.x / ditherCell);
      vec3 inkCol = mix(c0, n0, wipe);
      vec3 slateCol = mix(c1, n1c, wipe);
      // Sky: scanlines every third row, dense at the top of the frame and
      // gone by mid-sky, lifted away round the sun, breaking as they fade.
      float skyK = smoothstep(0.15, 0.9, (uv.y - ground) / max(0.001, 1.0 - ground));
      float lineRow = step(mod(cellRow, 3.0), 0.5);
      float lineBreak = step(1.0 - skyK * 0.9, hash(vec2(cellCol * 0.37, cellRow * 1.3)));
      float skyLine = lineRow * skyK * (1.0 - min(1.0, glow * 3.0)) * lineBreak * sky;
      col = mix(col, slateCol, skyLine * 0.45);
      // The halo as stipple over its dithered glow: dots whose chance
      // rises towards the sun, as on the footer plate.
      // The footer plate's stipple: a halo falling off linearly over
      // about half the frame's height, squared, with each cell lit by
      // chance in proportion. Sparse and even, dense only right at the
      // disc.
      float haloLin = max(0.0, 1.0 - dsun / 0.42);
      float stipK = haloLin * haloLin * (0.3 + 0.7 * exposure);
      float stip = step(hash(vec2(cellCol * 0.71 + 3.0, cellRow * 0.59 + 11.0)), stipK * mix(0.7, 0.5, moon)) * sky * (1.0 - disc);
      // In the sun's colour by day; at night the footer's dim grey glow
      // rather than the moon's white, so the dots sit back in the sky.
      vec3 stipCol = mix(sunCol, vec3(0.3, 0.3, 0.33), moon);
      col = mix(col, stipCol, stip * 0.7);
      // Land: horizontal hatching every other row, heavier down the slope,
      // broken by the land's own unevenness; a little lighter where the
      // sun's light falls.
      float landRow = step(mod(cellRow, 2.0), 0.5);
      float landBreak = step(0.25, hash(vec2(cellCol * 0.53 + 7.0, cellRow * 0.91)));
      float hatch = landRow * landBreak * (1.0 - sky) * (0.35 + 0.45 * smoothstep(0.0, 0.35, -h0));
      col = mix(col, inkCol * 0.8, hatch * 0.5 * (1.0 - groundLit * 0.8));


      // Film grain, re-seeded every frame so it fizzes like the reference.
      // Eased off as the colour gets lighter, so the pale sky stays clean
      // white instead of reading grey under a layer of speckle.
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      float g = hash(fc + fract(t) * 91.7) - 0.5;
      col += g * grain * mix(1.0, 0.25, smoothstep(0.55, 0.95, lum));

      // Ordered dither: the colour is stepped into a few levels per channel,
      // with a Bayer pattern deciding which way each cell rounds, so the
      // gradients break into a fine retro cross-hatch. Cells are a few device
      // pixels across so the pattern reads at a glance.
      float levels = 7.0;
      vec2 cell = fc / ditherCell;
      col = floor(col * levels + bayer4(cell)) / levels;
      // Staggered by height: the ground shows first, then the rim, then each
      // band of sky in turn up to the top.
      float delay = clamp(0.06 + (h0 + 0.2) * 0.75, 0.0, 0.62);
      float alpha = smoothstep(delay, delay + 0.38, intro);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  }
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = (name) => gl.getUniformLocation(prog, name);
  const uRes = u('res');
  const uT = u('t');
  const uGrain = u('grain');
  const uMouse = u('mouse');
  const uPull = u('pull');
  const uIntro = u('intro');
  const uDither = u('ditherCell');
  const uC = [u('c0'), u('c1'), u('c2'), u('c3'), u('c4'), u('c5')];
  const uN = [u('n0'), u('n1c'), u('n2c'), u('n3'), u('n4c'), u('n5c')];
  const uProg = u('prog');
  const uDir = u('dir');
  const uSunCol = u('sunCol');
  const uMoon = u('moon');
  const uSunPtr = u('sunPtr');
  const uSunMix = u('sunMix');
  const uDiscCol = u('discCol');
  const uSunHome = u('sunHome');
  const uTint = u('tint');
  const uTintAmt = u('tintAmt');
  // The disc per season, the footer's: pale gold by day, the moon's
  // off-white at night.
  const DISCS = { spring: '#f8e9b1', summer: '#fae09e', autumn: '#f1cb99', winter: '#f1cb99' };
  // The sun's colour per season (the moon in winter), light and dark.
  // The halo's colour per season (the disc itself is ivory, in the shader).
  // The halo per season, the footer's: blush-peach in spring, peach in
  // summer, amber in autumn, the dim grey of moonlight in winter.
  const SUNS = {
    spring: { light: '#f5dac1', dark: '#4c4c53' },
    summer: { light: '#f7cd90', dark: '#4c4c53' },
    autumn: { light: '#f3c285', dark: '#4c4c53' },
    winter: { light: '#ffffff', dark: '#4c4c53' },
  };

  // Four seasons, each four colours from the bottom of the landscape to the
  // top of the sky. Summer is the default.
  const SEASONS = {
    // The footer plate's palettes, stop for stop: the water as the ground,
    // its lit streaks as the rim, then the four sky bands. Winter is the
    // footer's night.
    spring: { label: 'Spring', colors: ['#5a7a96', '#a8c4d2', '#f4f3da', '#f4f7f0', '#e4edf2', '#eff3f4'], dark: ['#3e4654', '#8793a6', '#2b2b2f', '#232326', '#1c1c1f', '#161618'] },
    summer: { label: 'Summer', colors: ['#95b3d0', '#d2e2ee', '#fae8c0', '#f8d5c7', '#fadec4', '#fbf2e9'], dark: ['#3e4654', '#8793a6', '#2b2b2f', '#232326', '#1c1c1f', '#161618'] },
    autumn: { label: 'Autumn', colors: ['#7f7979', '#c5b9af', '#f7e5be', '#f6e8c9', '#f8ecd6', '#faf2e4'], dark: ['#3e4654', '#8793a6', '#2b2b2f', '#232326', '#1c1c1f', '#161618'] },
    winter: { label: 'Winter', colors: ['#a6a6aa', '#cfcfd3', '#e9e9ec', '#fcfcfd'], dark: ['#3e4654', '#8793a6', '#2b2b2f', '#232326', '#1c1c1f', '#161618'] },
  };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const isDark = () => document.documentElement.getAttribute('data-season') === 'dark';
  // Always six stops: four-colour seasons get their two middle sky bands
  // filled in between the horizon and top colours.
  function paletteFor(name) {
    const season = SEASONS[name] || SEASONS.summer;
    const pal = (isDark() ? season.dark : season.colors).map(hex);
    if (pal.length === 6) return pal;
    const [g, rim, low, top] = pal;
    const at = (k) => low.map((v, i) => v + (top[i] - v) * k);
    return [g, rim, low, at(0.3), at(0.62), top];
  }

  // The season follows the site theme (the switcher in the nav): spring and
  // autumn are their own themes, the plain light theme is summer and the
  // dark theme is winter.
  const seasonFromTheme = () => ({ spring: 'spring', autumn: 'autumn', dark: 'winter' })[document.documentElement.getAttribute('data-season')] || 'summer';
  let season = seasonFromTheme();
  let current = paletteFor(season);

  function setUniforms(pal) {
    pal.forEach((c, i) => {
      gl.uniform3fv(uC[i], c);
      gl.uniform3fv(uN[i], c);
    });
    gl.uniform1f(uProg, 1);
    // No film grain (the footer landscape has none; its fizz set the two apart).
    gl.uniform1f(uGrain, 0.0);
    setSun();
  }
  // ── The clock in Amsterdam ──────────────────────────────────────────
  // The sun's resting place follows the real time of day there, over a
  // fixed day of 08:00 to 22:00: it comes up on the left at eight, stands
  // highest over the middle at three, and goes down on the right at ten.
  // Through the night (ten to eight) the moon takes the same road.
  const AMS = { tz: 'Europe/Amsterdam' };
  const DAY_START = 8 * 60;
  const DAY_END = 22 * 60;
  const clockFmt = new Intl.DateTimeFormat('en-GB', { timeZone: AMS.tz, hour: '2-digit', minute: '2-digit', hour12: false });
  function amsNow(date = new Date()) {
    const parts = Object.fromEntries(clockFmt.formatToParts(date).map((p) => [p.type, p.value]));
    const hour = parseInt(parts.hour, 10) % 24;
    const minutes = hour * 60 + parseInt(parts.minute, 10);
    return { minutes, label: `${String(hour).padStart(2, '0')}:${parts.minute}` };
  }
  function sunTimes() {
    return { rise: DAY_START, set: DAY_END };
  }
  // Where along its road the disc is (0 rising, 1 setting), whether it's
  // the moon's turn, and the clock reading.
  function dayPhase() {
    const now = amsNow();
    const { rise, set } = sunTimes();
    let p; let night;
    if (now.minutes >= rise && now.minutes <= set) {
      p = (now.minutes - rise) / Math.max(1, set - rise);
      night = false;
    } else {
      const since = now.minutes > set ? now.minutes - set : now.minutes + 1440 - set;
      p = since / Math.max(1, 1440 - (set - rise));
      night = true;
    }
    return { p: Math.max(0, Math.min(1, p)), night, label: now.label };
  }
  // The clock reading for a point along the road (0 rising, 1 setting),
  // by day or by night: what time it would be with the sun there.
  function labelAt(p, night) {
    const { rise, set } = sunTimes();
    const m = night ? set + p * (1440 - (set - rise)) : rise + p * (set - rise);
    const mm = ((Math.round(m) % 1440) + 1440) % 1440;
    return `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`;
  }
  // Shared with the footer landscape (footer-orbit.js), which keeps the
  // same hours.
  window.AmsClock = { dayPhase, labelAt };
  const mixHex = (a, b, k) => hex(a).map((v, i) => v + (hex(b)[i] - v) * k);
  // How far into the day's orange hours a point on the road is: 1 at
  // eight in the morning or ten at night, fading to 0 by ten in the
  // morning and eight in the evening (two hours either end of the 08-22
  // day), eased.
  function edgeAt(p) {
    const span = 120 / (DAY_END - DAY_START);
    const k = Math.max(0, Math.min(1, Math.min(p, 1 - p) / span));
    // Holds strong through most of the two hours, then lets go.
    return Math.pow(1 - k, 0.6);
  }
  window.AmsClock.edgeAt = edgeAt;
  let phase = dayPhase();
  // The road across the frame: a shallow arc, from just behind the hill
  // on the left to just behind it on the right, highest in the middle.
  function homeFor(ph) {
    const x = 0.16 + ph.p * 0.68;
    const lift = -0.13 + Math.sin(ph.p * Math.PI) * 0.46;
    return { x, lift };
  }
  function setSun() {
    const name = seasonFromTheme();
    const sun = SUNS[name] || SUNS.summer;
    const home = homeFor(phase);
    gl.uniform2f(uSunHome, home.x, home.lift);
    const winter = name === 'winter';
    // How near the ends of the day: 1 at sunrise or sunset, 0 at noon.
    const edge = Math.pow(1 - Math.sin(phase.p * Math.PI), 1.5);
    if (isDark()) {
      // Winter: the moon all day, in its own greys.
      gl.uniform3fv(uSunCol, hex(sun.dark));
      gl.uniform3fv(uDiscCol, hex('#e9e9ec'));
      gl.uniform1f(uMoon, 1);
      // No hour wash in winter: the dark sky stays as it is.
      gl.uniform3fv(uTint, hex('#111114'));
      gl.uniform1f(uTintAmt, 0);
    } else {
      // Light seasons always keep the sun (even at night), blushing towards
      // orange and casting a warm wash when it's low, clean and pale at midday.
      gl.uniform3fv(uSunCol, mixHex(sun.light, '#f2a878', edge * 0.3));
      gl.uniform3fv(uDiscCol, mixHex(DISCS[name] || DISCS.summer, '#f5bc74', edge * 0.4));
      gl.uniform1f(uMoon, winter ? 1 : 0);
      gl.uniform3fv(uTint, hex('#f0b188'));
      setHourTint(phase.p);
    }
    window.__heroClock = phase.label;
  }
  // The sky's orange wash for where the sun is on its road (the clock's
  // place, or wherever the pointer has pulled it): strongest in the first
  // and last two hours of the arc, none through the middle, none in winter.
  function setHourTint(p) {
    if (isDark()) return;
    gl.uniform1f(uTintAmt, 0.38 * edgeAt(p));
  }
  // Re-read the clock every half minute (the sun creeps on by itself).
  setInterval(() => { phase = dayPhase(); setSun(); }, 30000);
  setUniforms(current);
  gl.uniform1f(uDir, 1);

  // Crossfade the colours to a new palette over ~0.9s. Runs its own frames,
  // so it plays even while the field itself is paused (reduced motion).
  let fadeRaf = 0;
  function fadeTo(target) {
    cancelAnimationFrame(fadeRaf);
    const from = current.map((c) => c.slice());
    const t0 = performance.now();
    const DUR = reduce ? 0 : 900;
    const step = (now) => {
      const k = DUR ? Math.min(1, (now - t0) / DUR) : 1;
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      current = from.map((c, i) => c.map((v, j) => v + (target[i][j] - v) * e));
      setUniforms(current);
      if (!running) draw(start ? OFFSET + (now - start) / 1000 : OFFSET);
      if (k < 1) fadeRaf = requestAnimationFrame(step);
    };
    fadeRaf = requestAnimationFrame(step);
  }

  // A season change sweeps the new palette across the landscape in the
  // direction of the change (later in the year: left to right; earlier:
  // right to left), with a swell riding the front. ~1.6s.
  let sweepRaf = 0;
  function sweepTo(target, direction) {
    cancelAnimationFrame(fadeRaf);
    cancelAnimationFrame(sweepRaf);
    if (reduce) { fadeTo(target); return; }
    current.forEach((c, i) => gl.uniform3fv(uC[i], c));
    target.forEach((c, i) => gl.uniform3fv(uN[i], c));
    gl.uniform1f(uDir, direction);
    const t0 = performance.now();
    const DUR = 1600;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / DUR);
      // Ease out: off the mark quickly, settling as it reaches the far side.
      const e = 1 - Math.pow(1 - k, 2.4);
      gl.uniform1f(uProg, e);
      if (!running) draw(start ? OFFSET + ((now - start) / 1000) * SPEED : OFFSET);
      if (k < 1) {
        sweepRaf = requestAnimationFrame(step);
      } else {
        current = target.map((c) => c.slice());
        setUniforms(current);
      }
    };
    gl.uniform1f(uProg, 0);
    sweepRaf = requestAnimationFrame(step);
  }

  // A theme change is a season change: sweep the new palette across in the
  // direction of travel through the year, and swap the falling details.
  const ORDER = ['spring', 'summer', 'autumn', 'winter'];
  new MutationObserver(() => {
    const next = seasonFromTheme();
    if (next === season) { fadeTo(paletteFor(season)); return; }
    const dirn = ORDER.indexOf(next) >= ORDER.indexOf(season) ? 1 : -1;
    season = next;
    setSun();
    sweepTo(paletteFor(next), dirn);
    particles.show(next);
  })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-season'] });

  // Drawn at the screen's resolution (capped), so the grain in the shader is
  // crisp and the separate overlay layer isn't needed.
  const SCALE = Math.min(1.5, window.devicePixelRatio || 1);
  function resize() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * SCALE));
    const h = Math.max(1, Math.round(r.height * SCALE));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
      // Dither cells about 2 CSS pixels across, whatever the drawing scale.
      gl.uniform1f(uDither, Math.max(1, Math.round(2 * SCALE)));
    }
  }

  function draw(seconds) {
    resize();
    gl.uniform1f(uT, seconds);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let running = false;
  let start = 0;
  let raf = 0;
  // Start partway in, so the first frame is already a folded landscape.
  const OFFSET = 40;
  const SPEED = 2.4;
  // Pointer over the block, in its own 0-1 space (y up, like the shader).
  // The position trails the real cursor and the pull fades in and out, so
  // the field leans after you rather than snapping.
  const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, pull: 0, target: 0, sunMix: 0, sunTarget: 0 };
  function easePointer(dt) {
    const k = Math.min(1, dt * 5);
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;
    pointer.pull += (pointer.target - pointer.pull) * Math.min(1, dt * 3);
    // The sun eases after the pointer and drifts home when it leaves.
    pointer.sunMix += (pointer.sunTarget - pointer.sunMix) * Math.min(1, dt * 2.5);
    gl.uniform2f(uMouse, pointer.x, pointer.y);
    gl.uniform1f(uPull, pointer.pull);
    // Kept within the pill, and never dragged under the frame's foot.
    const px = Math.max(0.14, Math.min(0.86, pointer.x));
    const py = Math.max(0.22, Math.min(0.78, pointer.y));
    gl.uniform2f(uSunPtr, px, py);
    gl.uniform1f(uSunMix, pointer.sunMix);
    // Where the sun is, near enough, for the magnet cursor (magnet-cursor.js):
    // its resting place over the middle, or the pointer once it has taken it.
    if (!noDetails) {
      const r = canvas.getBoundingClientRect();
      const home = homeFor(phase);
      const hyv = 0.42 + home.lift;
      const sx = home.x + (px - home.x) * pointer.sunMix;
      const sy = hyv + (py - hyv) * pointer.sunMix;
      window.__heroSun = { x: r.left + sx * r.width, y: r.top + (1 - sy) * r.height };
      // The clock pill reads the hour off the sun: the real time while it
      // rests, and once the pointer has it, the time it would be with the
      // sun at that height on its road (nearest point of the arc).
      if (pointer.sunMix < 0.03) {
        window.__heroClock = phase.label;
        setHourTint(phase.p);
      } else {
        let best = 0; let bestD = Infinity;
        for (let i = 0; i <= 80; i += 1) {
          const p = i / 80;
          const h = homeFor({ p });
          const ddx = h.x - sx;
          const ddy = (0.42 + h.lift) - sy;
          const d = ddx * ddx + ddy * ddy;
          if (d < bestD) { bestD = d; best = p; }
        }
        window.__heroClock = labelAt(best, phase.night);
        setHourTint(best);
      }
    }
  }
  // The field leans away from the pointer only where the "Play?" pill shows
  // (the band the Snake game sits in), and stops once a game is running, so
  // it never fights the game.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reduce) {
    wrap.addEventListener('pointermove', (event) => {
      const r = canvas.getBoundingClientRect();
      pointer.tx = (event.clientX - r.left) / r.width;
      pointer.ty = 1 - (event.clientY - r.top) / r.height;
      const onBand = !!event.target.closest?.('.texture-snake');
      pointer.target = onBand && !wrap.classList.contains('is-playing') ? 1 : 0;
      // Over the visible pill (11%-89% across, 20%-80% down), the sun
      // follows the pointer.
      const inPill = pointer.tx > 0.11 && pointer.tx < 0.89 && pointer.ty > 0.2 && pointer.ty < 0.8;
      pointer.sunTarget = inPill ? 1 : 0;
    });
    wrap.addEventListener('click', () => {
      if (wrap.classList.contains('is-playing')) pointer.target = 0;
    });
    wrap.addEventListener('pointerleave', () => { pointer.target = 0; pointer.sunTarget = 0; });
  }
  gl.uniform2f(uMouse, 0.5, 0.5);
  gl.uniform1f(uPull, 0);
  gl.uniform2f(uSunPtr, 0.5, 0.5);
  gl.uniform1f(uSunMix, 0);

  let lastNow = 0;
  // The entrance runs once, from the first time this texture plays (so the
  // footer's plays when you reach it), ~1.9s, a beat after the page settles.
  const INTRO_MS = 1900;
  let introStart = 0;
  // Entrance progress (0-1), shared with the seasonal particles.
  let introK = reduce || noDetails ? 1 : 0;
  // The footer's landscape has no entrance: it's simply there.
  let introDone = reduce || noDetails;
  if (noDetails) gl.uniform1f(uIntro, 1);
  function updateIntro(now) {
    if (introDone) return;
    const k = introStart ? Math.max(0, Math.min(1, (now - introStart) / INTRO_MS)) : 0;
    gl.uniform1f(uIntro, k);
    introK = k;
    if (k >= 1) introDone = true;
  }

  function loop(now) {
    if (!running) return;
    updateIntro(now);
    easePointer(lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0.016);
    // SPEED > 1 runs the landscape's own clock faster than real time.
    draw(OFFSET + ((now - start) / 1000) * SPEED);
    const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0.016;
    lastNow = now;
    particles.step(dt, now / 1000);
    raf = requestAnimationFrame(loop);
  }
  const motionPaused = () => document.documentElement.classList.contains('motion-paused');
  let drewStill = false;
  function play() {
    if (running || reduce) return;
    // Motion paused: one frame so the landscape still shows, then hold.
    if (motionPaused()) {
      if (!drewStill) { drewStill = true; easePointer(0.016); draw(OFFSET); }
      return;
    }
    running = true;
    if (!start) start = performance.now();
    if (!introStart) {
      introStart = performance.now() + 250;
    }
    raf = requestAnimationFrame(loop);
  }
  function pause() {
    running = false;
    lastNow = 0;
    cancelAnimationFrame(raf);
  }
  (window.__landscapes = window.__landscapes || []).push({ play, pause });

  // Faint seasonal details on a second canvas over the field: snow drifting
  // down in winter, leaves tumbling in autumn and blossom petals fluttering
  // in spring. Summer has none. Kept very quiet, masked to the same pill,
  // and left out entirely for reduced motion.
  const particles = (() => {
    if (noDetails) return { step() {}, show() {} };
    const layer = document.createElement('canvas');
    layer.className = 'home-texture-details';
    layer.setAttribute('aria-hidden', 'true');
    canvas.after(layer);
    const ctx = layer.getContext('2d');
    let W = 0;
    let H = 0;
    let dpr = 1;
    let kind = null;
    let items = [];
    let alpha = 0;
    let targetAlpha = 1;
    let pending = null;

    function size() {
      const r = layer.getBoundingClientRect();
      // Drawn coarse, one canvas pixel per 2 CSS pixels and scaled up
      // unsmoothed (CSS), so the pieces read as chunky pixels like the Snake.
      dpr = 0.5;
      const w = Math.round(r.width * dpr);
      const h = Math.round(r.height * dpr);
      if (w !== layer.width || h !== layer.height) {
        layer.width = w;
        layer.height = h;
      }
      W = r.width;
      H = r.height;
    }

    const rand = (a, b) => a + Math.random() * (b - a);
    // Two sizes: a 3-cell plus, and a 5-cell flake with its diagonals.
    const SNOW_SMALL = ['.#.', '###', '.#.'];
    const SNOW_BIG = ['#.#.#', '.###.', '#####', '.###.', '#.#.#'];
    const pick = (arr) => arr[Math.floor(rand(0, arr.length))];
    function spawn(k, anywhere) {
      const base = { x: rand(0, W), y: anywhere ? rand(0, H) : rand(-24, -6), phase: rand(0, Math.PI * 2) };
      if (k === 'winter') return { ...base, r: rand(1.4, 2.4), big: rand(0, 1) < 0.3, vy: rand(8, 15), sway: rand(4, 10) };
      if (k === 'autumn') {
        // Muted, dusty tones: the leaves should sit back in the texture
        // rather than pop as saturated orange against it.
        const tones = ['#d4a07c', '#c9906a', '#e2bf8c', '#bf9478'];
        return { ...base, r: rand(3.6, 6), vy: rand(12, 22), sway: rand(10, 18), rot: rand(0, 6.3), vr: rand(-1.6, 1.6), color: pick(tones) };
      }
      if (k === 'spring') {
        // Blossom: light pink petals that flutter down slowly, swaying wide.
        const tones = ['#f6c6d6', '#fbd9e4', '#f3b7cb', '#fff0f5'];
        return { ...base, r: rand(2.6, 4.4), vy: rand(6, 11), sway: rand(14, 26), rot: rand(0, 6.3), vr: rand(-2.2, 2.2), flutter: rand(1.2, 2.2), color: pick(tones) };
      }
      return null;
    }
    const COUNT = { winter: 7, autumn: 9, spring: 14 };

    function setKind(k) {
      kind = k;
      items = [];
      size();
      for (let i = 0; i < (COUNT[k] || 0); i += 1) {
        // The first batch pops in one by one as the land finishes rising,
        // staggered across the back half of the entrance.
        items.push({ ...spawn(k, true), d: 0.45 + Math.random() * 0.45 });
      }
    }

    function petal(r) {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r * 1.05, -r * 0.55, r * 0.85, r * 0.55, 0, r);
      ctx.bezierCurveTo(-r * 0.85, r * 0.55, -r * 1.05, -r * 0.55, 0, -r);
      ctx.fill();
    }

    function step(dt, t) {
      if (reduce) return;
      if (!W) size();
      // Season changes fade the old details out, then the new ones in.
      if (pending && alpha <= 0.01) { setKind(pending); pending = null; targetAlpha = 1; }
      alpha += (targetAlpha - alpha) * Math.min(1, dt * 4);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // They read stronger against the dark page, so they step back there.
      // Solid now: each piece is outlined like the Snake's food (CSS).
      const base = alpha;
      ctx.globalAlpha = base;

      items.forEach((p, i) => {
        // Grows in from nothing once the entrance reaches its turn.
        const rk = p.d ? Math.min(1, Math.max(0, (introK - p.d) / 0.12)) : 1;
        const grow = rk * rk * (3 - 2 * rk);
        if (grow <= 0) return;
        p.y += p.vy * dt;
        const x = p.x + Math.sin(t * 0.8 + p.phase) * p.sway;
        if (p.y > H + 12) items[i] = spawn(kind, false);
        if (kind === 'winter') {
          // A little pixel snowflake, 3 or 5 cells across, snapped to the
          // layer's own pixel grid (one canvas pixel per 2 CSS px, so each
          // cell is 2px on screen).
          ctx.fillStyle = '#ffffff';
          const art = p.big ? SNOW_BIG : SNOW_SMALL;
          const cell = 2;
          const half = (art.length * cell) / 2;
          const ox = Math.round((x - half) / cell) * cell;
          const oy = Math.round((p.y - half) / cell) * cell;
          const gs = Math.max(0, Math.min(1, grow));
          // Growing in: the centre first, then the arms.
          const reach = Math.ceil(gs * (art.length / 2));
          const mid = (art.length - 1) / 2;
          art.forEach((row, ry) => [...row].forEach((c, rx) => {
            if (c !== '#') return;
            if (Math.max(Math.abs(rx - mid), Math.abs(ry - mid)) > reach) return;
            ctx.fillRect(ox + rx * cell, oy + ry * cell, cell, cell);
          }));
          return;
        }
        p.rot += p.vr * dt;
        ctx.save();
        ctx.translate(x, p.y);
        ctx.scale(grow, grow);
        ctx.fillStyle = p.color;
        if (kind === 'spring') {
          // Petals tip back and forth as they fall, so they catch the light.
          ctx.rotate(p.rot + Math.sin(t * p.flutter + p.phase) * 0.6);
          ctx.globalAlpha = base;
          petal(p.r);
        } else {
          ctx.rotate(p.rot);
          ctx.globalAlpha = base;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
      // Snap every edge to whole pixels, as the Snake does: half-covered
      // pixels turn fully on, the rest off, so there's no soft anti-aliasing.
      if (layer.width && layer.height) {
        const img = ctx.getImageData(0, 0, layer.width, layer.height);
        const d = img.data;
        const on = Math.round(255 * Math.min(1, alpha));
        for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 96 * Math.min(1, alpha) ? on : 0;
        ctx.putImageData(img, 0, 0);
      }
    }

    function show(k) {
      if (reduce) return;
      if (kind === null) { setKind(k); return; }
      pending = k;
      targetAlpha = 0;
    }

    window.addEventListener('resize', () => { if (kind) { size(); } });
    return { step, show };
  })();
  particles.show(season);

  gl.uniform1f(uIntro, reduce || noDetails ? 1 : 0);
  draw(OFFSET);
  wrap.classList.add('is-ready');


  window.addEventListener('resize', () => { if (!running) draw(OFFSET); });

  let onScreen = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen && !document.hidden) play(); else pause();
    }).observe(wrap);
  } else {
    play();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause(); else if (onScreen) play();
  });
  }
})();
