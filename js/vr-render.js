/* Voice Runner demo: renderer (region backgrounds, live weather, tiles, traps, monsters, player, particles) */
(function (V) {
  const { W, H, T } = V;
  const SW = W * T, SH = H * T;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const TAU = Math.PI * 2;

  // ---------- backgrounds ----------
  function silhouette(g, kind, color, base, amp, seed, w) {
    const r = rnd(seed); g.fillStyle = color; g.beginPath(); g.moveTo(0, SH);
    if (kind === 'hills') { for (let x = 0; x <= w; x += 10) g.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x / 140 + seed) * Math.cos(x / 77 + seed * 2))); }
    else if (kind === 'peaks') { let x = 0; g.lineTo(0, base); while (x < w) { const pw = 60 + r() * 120; g.lineTo(x + pw / 2, base - amp * (0.4 + r() * 0.6)); g.lineTo(x + pw, base - r() * amp * 0.2); x += pw; } }
    else if (kind === 'dunes') { for (let x = 0; x <= w; x += 10) g.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x / 210 + seed))); }
    g.lineTo(w, SH); g.closePath(); g.fill();
  }
  function trees(g, color, base, seed, w, n) {
    const r = rnd(seed); g.fillStyle = color;
    for (let i = 0; i < n; i++) { const x = r() * w, h = 30 + r() * 40, y = base - 8 * Math.sin(x / 140 + seed); g.fillRect(x - 2, y - h * 0.4, 4, h * 0.4); g.beginPath(); g.moveTo(x - h * 0.3, y - h * 0.3); g.lineTo(x, y - h); g.lineTo(x + h * 0.3, y - h * 0.3); g.fill(); }
  }
  function pyramids(g, color, base, w) { g.fillStyle = color; [[180, 120], [330, 80], [760, 150], [1000, 90]].forEach(([x, h]) => { g.beginPath(); g.moveTo(x - h, base); g.lineTo(x, base - h); g.lineTo(x + h, base); g.fill(); }); g.fillStyle = 'rgba(0,0,0,.12)'; [[180, 120], [760, 150]].forEach(([x, h]) => { g.beginPath(); g.moveTo(x, base - h); g.lineTo(x + h, base); g.lineTo(x + h * 0.25, base); g.fill(); }); }
  function castle(g, color, base, w) {
    g.fillStyle = color; const tw = (x, ww, h) => { g.fillRect(x, base - h, ww, h); for (let i = 0; i < ww; i += 10) g.fillRect(x + i, base - h - 8, 6, 8); };
    tw(560, 240, 120); tw(530, 50, 210); tw(780, 50, 190); tw(640, 70, 260);
    g.beginPath(); g.moveTo(525, base - 210); g.lineTo(555, base - 260); g.lineTo(585, base - 210); g.fill();
    g.beginPath(); g.moveTo(635, base - 260); g.lineTo(675, base - 330); g.lineTo(715, base - 260); g.fill();
    g.fillStyle = '#ffd36b'; [[555, 200], [670, 220], [690, 180], [800, 160], [600, 90], [720, 80]].forEach(([x, y]) => g.fillRect(x, base - y, 6, 10));
    g.fillStyle = color; tw(80, 90, 90); tw(100, 40, 140);
  }
  function volcano(g, color, base) { g.fillStyle = color; g.beginPath(); g.moveTo(380, base); g.lineTo(590, base - 230); g.lineTo(690, base - 230); g.lineTo(900, base); g.fill(); g.fillStyle = '#ff6a2a'; g.beginPath(); g.moveTo(600, base - 228); g.lineTo(680, base - 228); g.lineTo(650, base - 150); g.lineTo(630, base - 120); g.lineTo(615, base - 170); g.fill(); }

  const bgCache = {};
  function bgFor(ri) {
    if (bgCache[ri]) return bgCache[ri];
    const R = V.REGIONS[ri], sky = mk(SW, SH), g = sky.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, SH); gr.addColorStop(0, R.sky[0]); gr.addColorStop(1, R.sky[1]); g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
    if (R.stars) { const r = rnd(7 + ri); for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; g.fillRect(r() * SW, r() * SH * 0.6, r() < 0.1 ? 2 : 1, r() < 0.1 ? 2 : 1); } }
    if (R.orbR) { const og = g.createRadialGradient(R.orbX, R.orbY, 0, R.orbX, R.orbY, R.orbR * 3); og.addColorStop(0, R.orb); og.addColorStop(0.33, R.orb); og.addColorStop(0.34, R.orb + '55'); og.addColorStop(1, R.orb + '00'); g.fillStyle = og; g.fillRect(0, 0, SW, SH); if (R.key === 'haunted' || R.key === 'frozen') { g.fillStyle = 'rgba(0,0,0,.07)'; g.beginPath(); g.arc(R.orbX - 10, R.orbY - 8, R.orbR * 0.3, 0, TAU); g.arc(R.orbX + 14, R.orbY + 12, R.orbR * 0.2, 0, TAU); g.fill(); } }
    const LW = SW + 160, layers = [0, 1, 2].map(() => mk(LW, SH));
    layers.forEach((c, i) => {
      const lg = c.getContext('2d'), col = R.layers[i], base = [330, 380, 420][i];
      switch (R.key) {
        case 'valley': silhouette(lg, i === 0 ? 'peaks' : 'hills', col, base, [150, 90, 60][i], 3 + i, LW); if (i > 0) trees(lg, R.layers[Math.min(2, i + 1)] === col ? '#37603a' : R.layers[i + 1] || '#37603a', base - 20, 11 + i, LW, i === 1 ? 26 : 14); break;
        case 'desert': silhouette(lg, 'dunes', col, base, [60, 50, 40][i], 5 + i, LW); if (i === 0) pyramids(lg, '#d9a46a', base - 20, LW); break;
        case 'frozen': silhouette(lg, 'peaks', col, base, [200, 130, 70][i], 9 + i, LW); if (i < 2) { const r = rnd(20 + i); lg.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 8; k++) { const x = r() * LW; lg.beginPath(); lg.moveTo(x, base - [200, 130][i] * 0.85); lg.lineTo(x - 18, base - [200, 130][i] * 0.55); lg.lineTo(x + 18, base - [200, 130][i] * 0.55); lg.fill(); } } if (i === 2) trees(lg, '#2c4a63', base - 10, 31, LW, 20); break;
        case 'volcano': if (i === 0) volcano(lg, col, base + 40); else silhouette(lg, 'peaks', col, base, [90, 60][i - 1], 13 + i, LW); break;
        case 'haunted': if (i === 0) silhouette(lg, 'hills', col, base, 60, 17, LW); if (i === 1) castle(lg, col, base + 20, LW); if (i === 2) { silhouette(lg, 'hills', col, base, 30, 19, LW); const r = rnd(41); lg.fillStyle = col; for (let k = 0; k < 7; k++) { const x = r() * LW, y = base - 10; lg.fillRect(x, y - 50, 4, 50); lg.fillRect(x - 12, y - 40, 14, 3); lg.fillRect(x + 2, y - 30, 12, 3); } lg.fillStyle = '#3d3552'; for (let k = 0; k < 10; k++) { const x = r() * LW; lg.fillRect(x, base - 14, 10, 14); lg.beginPath(); lg.arc(x + 5, base - 14, 5, Math.PI, 0); lg.fill(); } } break;
      }
    });
    return (bgCache[ri] = { sky, layers });
  }

  // ---------- static tile layer ----------
  function tileLayer(G, ri, prep) {
    if (V.kTileLayer && V.SPR && V.SPR.ready) return V.kTileLayer(G, ri, prep, { mk, rnd, decor });
    const R = V.REGIONS[ri], tc = R.tile, c = mk(SW, SH), g = c.getContext('2d'), r = rnd(99 + ri);
    const S = (x, y) => V.SOLID(V.at(G, x, y));
    decor(g, G, R, r);
    // Cells under a fake floor are drawn as plain dirt, so the trap pit stays hidden.
    const fake = new Set();
    for (let x = 0; x < W; x++) for (let y = 1; y < H; y++) { const up = G[y - 1][x]; if ((up === 'Q' || fake.has(x + ',' + (y - 1))) && (G[y][x] === '.' || G[y][x] === '^')) fake.add(x + ',' + y); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = fake.has(x + ',' + y) ? '#' : G[y][x], X = x * T, Y = y * T;
      if (ch === '#' || ch === 'Q') {
        g.fillStyle = tc.body; g.fillRect(X, Y, T, T);
        g.fillStyle = tc.dark; for (let k = 0; k < 3; k++) g.fillRect(X + r() * 24, Y + 6 + r() * 20, 4 + r() * 4, 3);
        if (R.key === 'haunted' || R.key === 'desert') { g.fillStyle = tc.dark; g.fillRect(X, Y + 14, T, 2); g.fillRect(X + ((y % 2) ? 8 : 22), Y, 2, 14); g.fillRect(X + ((y % 2) ? 22 : 8), Y + 16, 2, 14); }
        const top = !S(x, y - 1) && V.at(G, x, y - 1) !== 'Q' && !fake.has(x + ',' + (y - 1));
        if (top) {
          g.fillStyle = tc.top; g.fillRect(X, Y, T, 8); g.fillStyle = tc.top2; g.fillRect(X, Y, T, 3);
          if (R.key === 'valley') { g.fillStyle = tc.top; for (let k = 0; k < 4; k++) g.fillRect(X + k * 8 + 2, Y - 3, 2, 3); }
          if (R.key === 'frozen') { g.fillStyle = '#d5ecff'; for (let k = 0; k < 3; k++) { const ix = X + 4 + k * 9; g.beginPath(); g.moveTo(ix, Y + 8); g.lineTo(ix + 3, Y + 15); g.lineTo(ix + 6, Y + 8); g.fill(); } }
          if (R.key === 'haunted') { g.fillStyle = '#556244'; g.fillRect(X + 5, Y + 8, 3, 8); g.fillRect(X + 20, Y + 8, 2, 5); }
        }
        if (tc.glow && top) { g.fillStyle = 'rgba(255,106,42,.35)'; g.fillRect(X + r() * 20, Y + 10 + r() * 14, 8, 2); }
        if (ch === 'Q') { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(X + 3, Y + 10, T - 6, 1); }
        if (R.key === 'volcano' && !top && r() < 0.35) { g.strokeStyle = 'rgba(255,110,40,.75)'; g.lineWidth = 1.5; g.beginPath(); let cx = X + 4 + r() * 20, cy = Y + 2; g.moveTo(cx, cy); for (let k = 0; k < 3; k++) { cx += (r() - 0.5) * 12; cy += 8 + r() * 4; g.lineTo(cx, cy); } g.stroke(); }
        if (top && R.key === 'valley' && r() < 0.3) { const fx = X + 5 + r() * 20; g.fillStyle = '#3f8a35'; g.fillRect(fx, Y - 6, 1.5, 6); g.fillStyle = ['#ffe25a', '#ff7ab0', '#ffffff'][(r() * 3) | 0]; g.beginPath(); g.arc(fx + 0.7, Y - 7, 2.6, 0, TAU); g.fill(); }
        if (top && R.key === 'frozen') { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(X + 15, Y + 2, 17, 6, 0, Math.PI, 0); g.fill(); }
      } else if (ch === 'N') {
        const sc = { desert: ['#d9b072', '#b88a4e', '#f0cf96'], haunted: ['#6b6680', '#4a4558', '#8a85a0'], frozen: ['#9fb6c9', '#7088a0', '#c9dbea'], volcano: ['#5a4844', '#3a2c29', '#7a625c'] }[R.key] || ['#9aa1a8', '#6f767e', '#c3c9cf'];
        g.fillStyle = sc[1]; g.fillRect(X, Y, T, T); g.fillStyle = sc[0]; g.fillRect(X + 2, Y + 2, T - 4, T - 4); g.fillStyle = sc[2]; g.fillRect(X + 2, Y + 2, T - 4, 3); g.fillRect(X + 2, Y + 2, 3, T - 4);
        g.fillStyle = sc[1]; g.fillRect(X + 9, Y + 11, 6, 2); g.fillRect(X + 16, Y + 19, 7, 2); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1.5; g.strokeRect(X + 0.75, Y + 0.75, T - 1.5, T - 1.5);
      } else if (ch === 'i') {
        g.fillStyle = '#9fd6f5'; g.fillRect(X, Y, T, T); g.fillStyle = '#c9ecff'; g.fillRect(X + 2, Y + 2, T - 4, T - 4); g.fillStyle = '#ffffff'; g.fillRect(X + 2, Y + 2, T - 4, 4);
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(X + 6, Y + 24); g.lineTo(X + 14, Y + 10); g.moveTo(X + 16, Y + 26); g.lineTo(X + 22, Y + 16); g.stroke(); g.strokeStyle = '#5a9cc4'; g.lineWidth = 1.5; g.strokeRect(X + 0.75, Y + 0.75, T - 1.5, T - 1.5);
      } else if (ch === 'j') {
        g.fillStyle = '#5fd13a'; g.beginPath(); g.moveTo(X - 2, Y + T); g.quadraticCurveTo(X + 4, Y + 20, X + 15, Y + 21); g.quadraticCurveTo(X + 26, Y + 20, X + T + 2, Y + T); g.fill();
        g.fillStyle = '#9af07a'; g.beginPath(); g.ellipse(X + 10, Y + 24, 4, 1.6, 0, 0, TAU); g.fill(); g.fillStyle = '#3e9f22'; g.beginPath(); g.arc(X + 20, Y + 25, 2, 0, TAU); g.arc(X + 7, Y + 27, 1.4, 0, TAU); g.fill();
      } else if (ch === 'B') {
        g.fillStyle = '#333'; g.fillRect(X + 4, Y + 18, 22, 12); g.strokeStyle = '#bbb'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 4; k++) { g.moveTo(X + 6, Y + 18 - k * 3); g.lineTo(X + 24, Y + 16 - k * 3); } g.stroke(); g.fillStyle = '#e94f37'; g.fillRect(X + 2, Y + 6, 26, 5);
      } else if ('^v<>'.includes(ch)) {
        g.save(); g.translate(X + 15, Y + 15); g.rotate({ '^': 0, '>': Math.PI / 2, 'v': Math.PI, '<': -Math.PI / 2 }[ch]);
        g.fillStyle = '#5b6470'; g.fillRect(-15, 11, 30, 4); g.fillStyle = '#d9dee5';
        for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-15 + k * 10, 12); g.lineTo(-10 + k * 10, -6); g.lineTo(-5 + k * 10, 12); g.fill(); }
        g.fillStyle = '#9aa3ad'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-10 + k * 10, -6); g.lineTo(-5 + k * 10, 12); g.lineTo(-10 + k * 10, 12); g.fill(); }
        g.restore();
      }
    }
    // Chunky dark outline on exposed edges of solid ground (cartoon look).
    g.fillStyle = 'rgba(20,10,10,.38)';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = fake.has(x + ',' + y) ? '#' : G[y][x]; if (ch !== '#' && ch !== 'Q') continue;
      const X = x * T, Y = y * T, open = (a, b) => { const c2 = V.at(G, a, b); return !(c2 === '#' || c2 === 'Q' || c2 === 'N' || c2 === 'i' || c2 === 'B' || fake.has(a + ',' + b)) && b < H; };
      if (open(x - 1, y)) g.fillRect(X, Y, 2, T); if (open(x + 1, y)) g.fillRect(X + T - 2, Y, 2, T); if (open(x, y + 1)) g.fillRect(X, Y + T - 2, T, 2); if (open(x, y - 1) && y > 0) g.fillRect(X, Y, T, 2);
    }
    return c;
  }

  // Region scenery drawn behind the tiles: waterfall, columns and palms, igloo, lava falls, banners and torches.
  function decor(g, G, R, r) {
    const floorY = x => { for (let y = 1; y < H; y++) if (V.SOLID(G[y][x]) || G[y][x] === 'Q' || G[y][x] === 'W' || G[y][x] === 'L') return y * T; return SH; };
    const freeCols = []; for (let x = 3; x < W - 3; x++) { const f = floorY(x); if (f >= 12 * T && f <= 14 * T && floorY(x - 1) === f && floorY(x + 1) === f) freeCols.push(x); }
    let hs = 7; for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) hs = (hs * 31 + G[y][x].charCodeAt(0)) % 1000003;
    const pickCols = (n, seed) => { const out = []; const rr = rnd(seed * 7919 + hs); for (let k = 0; k < 40 && out.length < n; k++) { const x = freeCols[(rr() * freeCols.length) | 0]; if (x != null && out.every(o => Math.abs(o - x) > 5)) out.push(x); } return out; };
    g.save();
    if (R.key === 'valley') {
      let wx = -1; for (let x = 1; x < W && wx < 0; x++) if (G[15] && G[15][x] === 'W') wx = x;
      if (wx > 0) {
        const X = wx * T + 4, w = 46; g.fillStyle = '#6b6f78'; g.beginPath(); g.moveTo(X - 26, 40); g.lineTo(X + w + 26, 40); g.lineTo(X + w + 14, 92); g.lineTo(X - 14, 92); g.fill(); g.fillStyle = '#4f8f3e'; g.fillRect(X - 26, 36, w + 52, 8);
        const gl = g.createLinearGradient(0, 90, 0, 450); gl.addColorStop(0, '#bfe9ff'); gl.addColorStop(1, '#5fb5ea'); g.fillStyle = gl; g.fillRect(X, 88, w, 360);
        g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 6; k++) g.fillRect(X + 4 + k * 7, 92 + (k * 37) % 80, 2, 200 + (k * 29) % 120);
        g.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(X + k * 8, 448, 7 + (k % 3) * 2, 0, TAU); g.fill(); }
      }
      for (const x of pickCols(2, 7)) { const fy = floorY(x), X = x * T; g.fillStyle = '#5a3a22'; g.fillRect(X + 12, fy - 70, 7, 70); g.fillStyle = '#3f8f3a'; g.beginPath(); g.arc(X + 15, fy - 78, 24, 0, TAU); g.arc(X + 2, fy - 64, 16, 0, TAU); g.arc(X + 28, fy - 64, 16, 0, TAU); g.fill(); g.fillStyle = '#56ad4a'; g.beginPath(); g.arc(X + 9, fy - 86, 10, 0, TAU); g.fill(); }
    }
    if (R.key === 'desert') {
      for (const x of pickCols(3, 11)) { const fy = floorY(x), X = x * T, h = 130 + r() * 50; g.fillStyle = '#c99a5b'; g.fillRect(X + 4, fy - h, 22, h); g.fillStyle = '#e3bb7c'; g.fillRect(X + 4, fy - h, 6, h); g.fillStyle = '#9c7240'; g.fillRect(X, fy - h - 10, 30, 10); g.fillRect(X, fy - 8, 30, 8); g.fillStyle = '#b8864a'; g.fillRect(X - 2, fy - h - 14, 34, 5);
        g.fillStyle = 'rgba(90,60,30,.55)'; for (let k = 0; k < 4; k++) { const yy = fy - h + 22 + k * 26; g.fillRect(X + 9, yy, 4, 8); g.beginPath(); g.arc(X + 19, yy + 4, 3, 0, TAU); g.fill(); g.fillRect(X + 8, yy + 12, 14, 2); } }
      for (const x of pickCols(2, 23)) { const fy = floorY(x), X = x * T + 15; g.strokeStyle = '#8a5a2b'; g.lineWidth = 6; g.beginPath(); g.moveTo(X, fy); g.quadraticCurveTo(X + 12, fy - 60, X + 4, fy - 110); g.stroke(); g.fillStyle = '#4c9a3a'; for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.55; g.beginPath(); g.moveTo(X + 4, fy - 110); g.quadraticCurveTo(X + 4 + Math.cos(a) * 30, fy - 120 + Math.sin(a) * 20, X + 4 + Math.cos(a) * 46, fy - 100 + Math.sin(a) * 10 + 18); g.quadraticCurveTo(X + 4 + Math.cos(a) * 24, fy - 108 + Math.sin(a) * 12, X + 4, fy - 106); g.fill(); } }
    }
    if (R.key === 'frozen') {
      const cs = pickCols(2, 31);
      if (cs[0] != null) { const x = cs[0], fy = floorY(x), X = x * T + 15; g.fillStyle = '#eef8ff'; g.beginPath(); g.arc(X, fy, 40, Math.PI, 0); g.fill(); g.strokeStyle = '#b8d6ea'; g.lineWidth = 1.5; for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(X, fy, 40, Math.PI + 0.02, -0.02); g.moveTo(X - 40 + k * 2, fy - k * 10); g.lineTo(X + 40 - k * 2, fy - k * 10); g.stroke(); } g.fillStyle = '#3e5f7d'; g.beginPath(); g.arc(X + 22, fy, 12, Math.PI, 0); g.fill(); }
      if (cs[1] != null) { const x = cs[1], fy = floorY(x), X = x * T + 15; g.fillStyle = '#2f5470'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(X, fy - 100 + k * 26); g.lineTo(X - 22 - k * 6, fy - 50 + k * 22); g.lineTo(X + 22 + k * 6, fy - 50 + k * 22); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(X, fy - 100 + k * 26); g.lineTo(X - 9 - k * 3, fy - 80 + k * 24); g.lineTo(X + 9 + k * 3, fy - 80 + k * 24); g.fill(); g.fillStyle = '#2f5470'; } g.fillStyle = '#5a3a22'; g.fillRect(X - 3, fy - 8, 6, 8); }
    }
    if (R.key === 'volcano') {
      for (const x of pickCols(2, 41)) { const X = x * T + 10, fy = floorY(x); const gl = g.createLinearGradient(0, 30, 0, fy); gl.addColorStop(0, 'rgba(255,190,60,.9)'); gl.addColorStop(1, 'rgba(255,70,20,.75)'); g.fillStyle = gl; g.beginPath(); g.moveTo(X, 30); g.quadraticCurveTo(X + 8, 200, X + 2, fy); g.lineTo(X + 12, fy); g.quadraticCurveTo(X + 16, 200, X + 10, 30); g.fill(); g.fillStyle = '#3a2420'; g.fillRect(X - 10, 26, 32, 10); }
    }
    if (R.key === 'haunted') {
      const cs = pickCols(4, 51);
      cs.forEach((x, k) => {
        const X = x * T + 15;
        if (k % 2 === 0) { g.fillStyle = '#5b2a7a'; g.beginPath(); g.moveTo(X - 14, 30); g.lineTo(X + 14, 30); g.lineTo(X + 14, 120); g.lineTo(X, 106); g.lineTo(X - 14, 120); g.fill(); g.fillStyle = '#d9b13b'; g.fillRect(X - 14, 30, 28, 4); g.beginPath(); g.arc(X, 64, 6, 0, TAU); g.fill(); g.fillStyle = '#5b2a7a'; g.beginPath(); g.arc(X, 64, 3, 0, TAU); g.fill(); }
        else { g.strokeStyle = '#2b2533'; g.lineWidth = 3; for (let j = 0; j < 7; j++) { g.beginPath(); g.ellipse(X, 36 + j * 11, 3, 6, 0, 0, TAU); g.stroke(); } g.strokeStyle = '#2b2533'; g.strokeRect(X - 12, 112, 24, 30); for (let j = 1; j < 4; j++) { g.beginPath(); g.moveTo(X - 12 + j * 6, 112); g.lineTo(X - 12 + j * 6, 142); g.stroke(); } }
        const fy = floorY(x); g.fillStyle = '#3a3346'; g.fillRect(X + 34, fy - 120, 6, 14); g.fillStyle = 'rgba(255,170,60,.25)'; g.beginPath(); g.arc(X + 37, fy - 128, 18, 0, TAU); g.fill(); g.fillStyle = '#ffb02a'; g.beginPath(); g.ellipse(X + 37, fy - 126, 4, 7, 0, 0, TAU); g.fill(); g.fillStyle = '#fff3b0'; g.beginPath(); g.ellipse(X + 37, fy - 124, 2, 4, 0, 0, TAU); g.fill();
      });
    }
    g.restore();
  }

  // ---------- renderer ----------
  V.Renderer = function (canvas) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.parts = []; this.shake = 0; this.flash = 0; this.amb = []; this.ri = -1; this.time = 0;
    this.texts = []; this.lightning = 0; this.beams = [];
  };
  const RP = V.Renderer.prototype;
  RP.setLevel = function (prep, ri) { this.prep = prep; this.tiles = tileLayer(prep.G, ri, prep); if (ri !== this.ri) { this.amb = []; this.ri = ri; } this.parts = []; this.texts = []; this.beams = []; };
  RP.resize = function () { const d = Math.min(2, window.devicePixelRatio || 1), r = this.c.getBoundingClientRect(); this.c.width = Math.round(r.width * d) || SW; this.c.height = Math.round(r.height * d) || SH; };
  RP.burst = function (x, y, n, o) {
    for (let i = 0; i < n; i++) { const a = (o.a0 ?? 0) + Math.random() * (o.spread ?? TAU), s = (o.s ?? 150) * (0.4 + Math.random() * 0.8); this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: o.life ?? 0.7, max: o.life ?? 0.7, col: Array.isArray(o.col) ? o.col[i % o.col.length] : o.col, size: o.size ?? 4, g: o.g ?? 600, kind: o.kind || 'sq', rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12 }); }
  };
  RP.text = function (x, y, s, col) { this.texts.push({ x, y, s, col: col || '#fff', life: 1 }); };

  // Effects for game events.
  RP.event = function (type, d, st) {
    const P = st && st.p;
    switch (type) {
      case 'jump': this.burst(P.x + 9, P.y + 26, 6, { col: 'rgba(255,255,255,.7)', s: 60, g: 0, life: 0.3, size: 3, a0: Math.PI * 0.1, spread: Math.PI * 0.8 }); break;
      case 'land': this.burst(d.x, d.y, 8, { col: 'rgba(230,220,200,.8)', s: 80, g: 200, life: 0.35, size: 3, a0: Math.PI, spread: Math.PI }); break;
      case 'spring': this.burst(P.x + 9, P.y + 26, 12, { col: ['#ffd23f', '#fff'], s: 160, life: 0.4, size: 3 }); break;
      case 'coin': this.burst(d.x, d.y, 10, { col: ['#ffd23f', '#fff3b0'], s: 120, g: 0, life: 0.4, size: 3 }); this.text(d.x, d.y - 10, '+1', '#ffd23f'); break;
      case 'shoot': this.burst(d.x, d.y, 4, { col: '#ffe08a', s: 120, g: 0, life: 0.15, size: 3, a0: d.face > 0 ? -0.4 : Math.PI - 0.4, spread: 0.8 }); break;
      case 'laser': this.beams.push({ ...d, life: 0.18 }); this.shake = Math.max(this.shake, 3); break;
      case 'spark': this.burst(d.x, d.y, 6, { col: ['#fff', '#ffd23f'], s: 140, life: 0.25, size: 2 }); break;
      case 'hit': this.burst(d.x + d.w / 2, d.y + d.h / 2, 6, { col: '#fff', s: 120, life: 0.25, size: 3 }); break;
      case 'kill': this.burst(d.x + d.w / 2, d.y + d.h / 2, 22, { col: monCol(d.type, this.ri), s: 220, life: 0.8, size: 5 }); this.burst(d.x + d.w / 2, d.y + d.h / 2, 10, { col: '#fff', s: 90, g: -40, life: 0.6, size: 6, kind: 'puff' }); this.text(d.x + d.w / 2, d.y - 6, 'KO!', '#ff5a5a'); this.shake = Math.max(this.shake, 5); break;
      case 'crack': this.burst(d.x + d.w / 2, d.y + 4, 5, { col: V.REGIONS[this.ri].tile.dark, s: 50, life: 0.4, size: 3, a0: -Math.PI, spread: Math.PI }); break;
      case 'collapse': this.burst(d.x + 15, d.y + 15, 10, { col: [V.REGIONS[this.ri].tile.body, V.REGIONS[this.ri].tile.dark], s: 90, life: 0.8, size: 5 }); break;
      case 'thud': this.shake = Math.max(this.shake, 9); this.burst(d.x + 15, d.y + 30, 16, { col: 'rgba(200,190,170,.9)', s: 140, g: 100, life: 0.5, size: 4, a0: Math.PI, spread: Math.PI }); break;
      case 'shatter': this.burst(d.x + 15, d.y + 24, 14, { col: ['#e6f6ff', '#9fd3f5'], s: 160, life: 0.6, size: 3, kind: 'shard' }); break;
      case 'fire': break;
      case 'splashup': this.burst(d.x + 10, d.y0 + 8, 10, { col: this.ri === 3 ? ['#ff8a2a', '#ffd23f'] : ['#bfe8ff', '#fff'], s: 150, life: 0.5, size: 3, a0: -Math.PI, spread: Math.PI }); break;
      case 'wall': this.shake = Math.max(this.shake, 6); break;
      case 'troll': this.burst(d.x + 15, d.y + 30, 8, { col: '#fff', s: 80, life: 0.3, size: 3 }); this.text(d.x + 15, d.y - 4, '?!', '#fff'); break;
      case 'shield': this.burst(P.x + 9, P.y + 13, 24, { col: ['#7fd8ff', '#fff'], s: 200, g: 0, life: 0.5, size: 3 }); break;
      case 'door': this.burst(d.from.x * T + 15, d.from.y * T, 30, { col: ['#c99bff', '#fff'], s: 160, g: 0, life: 0.6, size: 4 }); this.burst(d.to.x * T + 15, d.to.y * T, 30, { col: ['#c99bff', '#fff'], s: 160, g: 0, life: 0.6, size: 4 }); break;
      case 'win': this.burst(P.x + 9, P.y + 13, 60, { col: ['#ffd23f', '#ff5a5a', '#5ad1ff', '#7dff8a', '#fff'], s: 320, g: 300, life: 1.4, size: 5, kind: 'conf' }); break;
      case 'die': this.death(d.cause, st); break;
      case 'cannon': this.burst(d.x + 15 + d.dir * 16, d.y + 16, 6, { col: ['#ffb02a', 'rgba(90,90,90,.7)'], s: 70, g: -30, life: 0.4, size: 4, kind: 'puff' }); break;
      case 'fuse': this.text(d.x + 12, d.y - 12, '!!', '#ff5a3a'); break;
      case 'boom': { const x = d.x + 12, y = d.y + 13; this.shake = Math.max(this.shake, 14); this.flash = Math.max(this.flash, 0.12); this.burst(x, y, 40, { col: ['#fff3b0', '#ffb02a', '#ff5a1f', '#c8322a'], s: 320, g: 200, life: 0.7, size: 5 }); this.burst(x, y, 16, { col: 'rgba(70,60,60,.75)', s: 90, g: -60, life: 1.3, size: 12, kind: 'puff' }); this.burst(x, y, 8, { col: '#5a1a14', s: 260, g: 700, life: 1, size: 6, kind: 'shard' }); this.text(x, y - 20, 'BOOM!', '#ffb02a'); break; }
      case 'break': this.burst(d.x + 15, d.y + 15, 16, { col: ['#b07a3e', '#8a5a2b', '#6b4320'], s: 200, g: 800, life: 0.8, size: 5, kind: 'shard' }); this.shake = Math.max(this.shake, 4); break;
      case 'drop': case 'creak': this.burst(d.x + (d.w || T) / 2, d.y + 4, 4, { col: 'rgba(200,180,140,.8)', s: 40, life: 0.4, size: 3 }); break;
      case 'snap': this.burst(d.x + 15, d.y + 5, 8, { col: ['#c08a50', '#9a6a3a'], s: 120, g: 600, life: 0.7, size: 4, kind: 'shard' }); break;
      case 'push': this.burst(d.x + (P.x < d.x ? 0 : T), d.y + T, 3, { col: 'rgba(220,210,190,.8)', s: 40, g: 0, life: 0.35, size: 3 }); break;
      case 'gas': this.burst(d.x + 15, d.y + T - 10, 8, { col: 'rgba(150,230,90,.5)', s: 60, g: -60, life: 0.9, size: 8, kind: 'puff' }); break;
      case 'zap': break;
      case 'squelch': this.burst(P.x + 9, P.y + 26, 8, { col: ['#5fd13a', '#9af07a'], s: 90, g: 500, life: 0.4, size: 3 }); break;
      case 'key': this.burst(d.x, d.y, 24, { col: ['#ffd23f', '#fff3b0', '#fff'], s: 180, g: 0, life: 0.6, size: 4 }); this.text(d.x, d.y - 14, 'KEY!', '#ffd23f'); break;
      case 'checkpoint': this.burst(d.x + 20, d.y - 10, 20, { col: ['#7dff8a', '#fff'], s: 150, g: 100, life: 0.7, size: 4, kind: 'conf' }); this.text(d.x + 15, d.y - 30, 'Checkpoint!', '#7dff8a'); break;
      case 'locked': this.text(d.x * T + 15, d.y * T - 40, 'Locked! Find the key', '#ffd23f'); break;
    }
  };
  RP.death = function (cause, st) {
    const P = st.p, x = P.x + 9, y = P.y + 13; this.shake = 12; this.flash = 0.25;
    const body = (st.look && st.look.body) || '#1b1414';
    switch (cause) {
      case 'water': this.burst(x, y + 10, 30, { col: ['#bfe8ff', '#ffffff', '#6bc4f0'], s: 260, life: 0.9, size: 4, a0: -Math.PI, spread: Math.PI }); break;
      case 'lava': case 'fire': this.burst(x, y, 30, { col: ['#ff6a2a', '#ffd23f', '#ff3b1f'], s: 220, g: -100, life: 0.9, size: 5 }); this.burst(x, y, 14, { col: 'rgba(80,80,80,.7)', s: 60, g: -120, life: 1.4, size: 9, kind: 'puff' }); break;
      case 'crush': this.burst(x, y + 10, 26, { col: [body, '#e94f37'], s: 260, g: 400, life: 0.8, size: 4, a0: Math.PI, spread: Math.PI }); break;
      case 'blade': this.parts.push({ x: x - 4, y, vx: -120, vy: -260, life: 1.2, max: 1.2, col: body, size: 12, g: 900, kind: 'half', rot: 0, vr: -6 }); this.parts.push({ x: x + 4, y, vx: 120, vy: -220, life: 1.2, max: 1.2, col: body, size: 12, g: 900, kind: 'half', rot: 0, vr: 6 }); this.burst(x, y, 16, { col: '#e94f37', s: 200, life: 0.6, size: 3 }); break;
      case 'boom': this.burst(x, y, 30, { col: ['#222', body, '#ff8a2a'], s: 300, life: 1, size: 5, kind: 'shard' }); this.burst(x, y, 10, { col: 'rgba(60,60,60,.7)', s: 60, g: -80, life: 1.5, size: 10, kind: 'puff' }); break;
      case 'zap': this.flash = 0.35; this.burst(x, y, 26, { col: ['#7fd8ff', '#ffffff', '#ffe08a'], s: 260, g: 0, life: 0.5, size: 3 }); this.parts.push({ x, y, vx: 0, vy: -60, life: 1.6, max: 1.6, col: 'rgba(255,255,255,.8)', size: 10, g: 0, kind: 'soul', rot: 0, vr: 0 }); break;
      case 'gas': this.burst(x, y, 18, { col: 'rgba(140,220,80,.6)', s: 80, g: -40, life: 1.4, size: 10, kind: 'puff' }); this.parts.push({ x, y, vx: 0, vy: -60, life: 1.6, max: 1.6, col: 'rgba(200,255,170,.85)', size: 10, g: 0, kind: 'soul', rot: 0, vr: 0 }); break;
      case 'hammer': this.burst(x, y, 26, { col: [body, '#e94f37', '#fff'], s: 340, g: 500, life: 0.9, size: 4 }); break;
      case 'monster': this.burst(x, y, 20, { col: [body, '#fff'], s: 240, life: 0.8, size: 4 }); this.parts.push({ x, y, vx: 0, vy: -60, life: 1.6, max: 1.6, col: 'rgba(255,255,255,.8)', size: 10, g: 0, kind: 'soul', rot: 0, vr: 0 }); break;
      default: this.burst(x, y, 26, { col: [body, '#fff', '#e94f37'], s: 260, life: 0.9, size: 4, kind: 'shard' });
    }
  };
  function monCol(t, ri) { return ({ E: ['#7dd35a', '#e3b64d', '#bfe8ff', '#ff6a2a', '#8fd18a'][ri], Z: ['#8a5a3b', '#c94a2a', '#eef6ff', '#5c4540', '#e8e2cf'][ri], R: '#3b3b55', b: '#3a2b4a', g: '#e6ecff', f: ri === 3 ? '#ff8a2a' : '#4aa3ff' })[t] || '#fff'; }

  // ---------- frame ----------
  RP.draw = function (st, ctx) {
    const g = this.g, dt = ctx.dt, R = V.REGIONS[this.ri], P = st.p; this.time += dt;
    const sx = this.c.width / SW, sy = this.c.height / SH;
    g.setTransform(sx, 0, 0, sy, 0, 0); g.imageSmoothingEnabled = true;
    if (this.shake > 0) { g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake); this.shake = Math.max(0, this.shake - dt * 40); }
    const bg = bgFor(this.ri); g.drawImage(bg.sky, 0, 0);
    const par = ((P.x + 9) / SW - 0.5);
    this.ambient(g, dt, R, 'back', st);
    bg.layers.forEach((c, i) => g.drawImage(c, -80 - par * [10, 30, 60][i], 0));
    this.ambient(g, dt, R, 'mid', st);
    this.fluids(g, st, R, 'back');
    g.drawImage(this.tiles, 0, 0, SW, SH);
    this.door(g, st);
    if (ctx.marks) for (const m of ctx.marks) { g.save(); g.translate(m.x, m.y - 10); g.rotate(Math.PI / 4); g.fillStyle = 'rgba(125,255,138,.85)'; g.fillRect(-5, -5, 10, 10); g.strokeStyle = '#1d5a33'; g.lineWidth = 1.5; g.strokeRect(-5, -5, 10, 10); g.restore(); }
    for (const e of st.ents) this.ent(g, e, st, R);
    if (!st.dead) this.player(g, P, st, ctx);
    for (const b of this.beams) { b.life -= dt; g.globalAlpha = Math.max(0, b.life / 0.18); g.strokeStyle = '#ff4fd8'; g.lineWidth = 8; g.beginPath(); g.moveTo(b.x0, b.y); g.lineTo(b.x1, b.y); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1; }
    this.beams = this.beams.filter(b => b.life > 0);
    this.fluids(g, st, R, 'front');
    this.particles(g, dt);
    this.ambient(g, dt, R, 'front', st);
    if (ctx.hint) this.hint(g, st);
    for (const t of this.texts) { t.life -= dt; t.y -= 30 * dt; g.globalAlpha = Math.max(0, t.life); g.font = '800 16px Lilita One, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(t.s, t.x, t.y); g.fillStyle = t.col; g.fillText(t.s, t.x, t.y); g.globalAlpha = 1; }
    this.texts = this.texts.filter(t => t.life > 0);
    if (this.flash > 0) { g.fillStyle = `rgba(255,255,255,${this.flash * 2})`; g.fillRect(0, 0, SW, SH); this.flash -= dt; }
    if (this.lightning > 0) { g.fillStyle = `rgba(220,220,255,${this.lightning})`; g.fillRect(0, 0, SW, SH); this.lightning -= dt * 2.5; }
    g.setTransform(1, 0, 0, 1, 0, 0);
  };

  RP.fluids = function (g, st, R, layer) {
    const G = this.prep.G, t = this.time;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = G[y][x]; if (c !== 'W' && c !== 'L') continue;
      const X = x * T, Y = y * T, top = G[y - 1] && G[y - 1][x] !== c;
      if (layer === 'back') {
        if (c === 'W') { g.fillStyle = R.key === 'frozen' ? '#5f9fd1' : R.key === 'haunted' ? '#3b5a4a' : '#2f8fd8'; g.fillRect(X, Y + (top ? 10 : 0), T, T - (top ? 10 : 0)); }
        else { const gl = g.createLinearGradient(0, Y, 0, Y + T); gl.addColorStop(0, '#ffb02a'); gl.addColorStop(1, '#d4300f'); g.fillStyle = gl; g.fillRect(X, Y + (top ? 8 : 0), T, T - (top ? 8 : 0)); }
      } else if (top) {
        const wy = Y + (c === 'W' ? 10 : 8);
        g.fillStyle = c === 'W' ? 'rgba(255,255,255,.55)' : 'rgba(255,240,150,.9)';
        g.beginPath(); g.moveTo(X, wy + 3); for (let k = 0; k <= T; k += 5) g.lineTo(X + k, wy + Math.sin((X + k) / 9 + t * (c === 'W' ? 3 : 2)) * 2); g.lineTo(X + T, wy + 3); g.fill();
        if (c === 'W') { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(X + ((t * 30 + x * 13) % T), wy + 8, 6, 2); }
        if (c === 'L' && Math.random() < 0.02) this.burst(X + Math.random() * T, wy, 2, { col: '#ffb02a', s: 90, life: 0.6, size: 3, a0: -Math.PI * 0.8, spread: Math.PI * 0.6 });
      }
    }
    if (st.lava && layer === 'front') {
      const ly = st.lava.y; const gl = g.createLinearGradient(0, ly, 0, SH); gl.addColorStop(0, '#ffb02a'); gl.addColorStop(0.2, '#ff5a1f'); gl.addColorStop(1, '#8a1a08'); g.fillStyle = gl;
      g.beginPath(); g.moveTo(0, SH); for (let x = 0; x <= SW; x += 12) g.lineTo(x, ly + Math.sin(x / 30 + t * 2.5) * 4); g.lineTo(SW, SH); g.fill();
      g.fillStyle = 'rgba(255,230,120,.8)'; for (let x = 0; x < SW; x += 70) { const bx = (x + t * 20) % SW; g.beginPath(); g.arc(bx, ly + 8 + Math.sin(t * 3 + x) * 3, 3, 0, TAU); g.fill(); }
      if (Math.random() < 0.3) this.burst(Math.random() * SW, ly, 1, { col: '#ffb02a', s: 120, life: 0.7, size: 3, a0: -Math.PI * 0.75, spread: Math.PI * 0.5 });
      const glow = g.createLinearGradient(0, ly - 80, 0, ly); glow.addColorStop(0, 'rgba(255,90,20,0)'); glow.addColorStop(1, 'rgba(255,90,20,.35)'); g.fillStyle = glow; g.fillRect(0, ly - 80, SW, 80);
    }
  };

  RP.door = function (g, st) {
    const D = st.door, X = D.x * T, Y = D.y * T - T, t = this.time, fresh = t < 99 && st.t - D.moved < 0.6 && D.moved > 0;
    g.save(); if (fresh) { g.globalAlpha = 0.4 + 0.6 * ((st.t - D.moved) / 0.6); }
    const gl = g.createRadialGradient(X + 15, Y + 30, 4, X + 15, Y + 30, 46); gl.addColorStop(0, 'rgba(255,230,140,.5)'); gl.addColorStop(1, 'rgba(255,230,140,0)'); g.fillStyle = gl; g.fillRect(X - 30, Y - 20, 90, 100);
    g.fillStyle = '#5a3a22'; g.beginPath(); g.moveTo(X - 2, Y + 60); g.lineTo(X - 2, Y + 12); g.arc(X + 15, Y + 12, 17, Math.PI, 0); g.lineTo(X + 32, Y + 60); g.fill();
    g.fillStyle = '#ffdf7a'; g.beginPath(); g.moveTo(X + 3, Y + 60); g.lineTo(X + 3, Y + 14); g.arc(X + 15, Y + 14, 12, Math.PI, 0); g.lineTo(X + 27, Y + 60); g.fill();
    g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; g.fillRect(X + 15 + Math.cos(a) * 9, Y + 30 + Math.sin(a * 1.3) * 18, 2, 2); }
    // checkered goal flag
    const fx = X - 10, wav = Math.sin(t * 4) * 2; g.fillStyle = '#4a4a4a'; g.fillRect(fx, Y - 6, 2.5, 66);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? '#111' : '#fff'; g.fillRect(fx - 20 + c * 5, Y - 6 + r * 5 + (c / 4) * wav, 5, 5); }
    if (st.keys < st.needKey) { g.fillStyle = 'rgba(30,20,10,.55)'; g.beginPath(); g.moveTo(X + 3, Y + 60); g.lineTo(X + 3, Y + 14); g.arc(X + 15, Y + 14, 12, Math.PI, 0); g.lineTo(X + 27, Y + 60); g.fill();
      g.strokeStyle = '#c9c9c9'; g.lineWidth = 3; g.beginPath(); g.arc(X + 15, Y + 30, 6, Math.PI, 0); g.stroke(); g.fillStyle = '#ffd23f'; g.fillRect(X + 7, Y + 30, 16, 13); g.fillStyle = '#7a5a1c'; g.beginPath(); g.arc(X + 15, Y + 35, 2.2, 0, TAU); g.fill(); g.fillRect(X + 14, Y + 35, 2, 5); }
    g.restore();
  };

  RP.ent = function (g, e, st, R) {
    const t = this.time, tc = R.tile;
    switch (e.type) {
      case 'o': if (e.taken) return; { const s = Math.abs(Math.cos(t * 4 + e.x)) * 7 + 1, y = e.y + Math.sin(t * 3 + e.x) * 2; g.fillStyle = '#b8860b'; g.beginPath(); g.ellipse(e.x, y, s, 8, 0, 0, TAU); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(e.x, y, Math.max(0.5, s - 2), 6, 0, 0, TAU); g.fill(); g.fillStyle = '#fff6c2'; g.fillRect(e.x - 1, y - 4, 2, 4); } break;
      case 'F': if (e.state === 3) return; g.save(); g.translate(e.x + 15 + (e.state === 1 ? (Math.random() - 0.5) * 3 : 0), e.y + 15); g.rotate(e.rot);
        g.fillStyle = tc.body; g.fillRect(-15, -15, T, T); g.fillStyle = tc.top; g.fillRect(-15, -15, T, 7); g.strokeStyle = tc.dark; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-8, -15); g.lineTo(-3, -4); g.lineTo(-9, 5); g.moveTo(6, -15); g.lineTo(3, 0); g.lineTo(9, 12); g.stroke(); g.restore(); break;
      case 'X': if (e.state === 2) { g.strokeStyle = 'rgba(255,255,255,.25)'; g.setLineDash([4, 4]); g.strokeRect(e.x, e.y, e.w, e.h); g.setLineDash([]); return; }
        g.globalAlpha = e.state === 1 ? 0.5 + 0.5 * Math.abs(Math.sin(t * 30)) : 1; g.fillStyle = R.key === 'frozen' ? '#bfe6ff' : '#b07ae8'; g.fillRect(e.x, e.y, e.w, e.h); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(e.x + 2, e.y + 2, e.w - 4, 3); g.globalAlpha = 1; break;
      case 'h': if (!e.up) return; { const u = Math.min(1, e.up), base = e.y + T; g.fillStyle = '#d9dee5'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(e.x + k * 10, base); g.lineTo(e.x + 5 + k * 10, base - 18 * u); g.lineTo(e.x + 10 + k * 10, base); g.fill(); } } break;
      case 'n': if (e.state === 3) return; g.save(); g.translate(e.x + 15 + (e.state === 1 ? (Math.random() - 0.5) * 3 : 0), e.y);
        if (R.key === 'volcano' || R.key === 'desert' || R.key === 'haunted') { const v = R.key === 'volcano'; g.fillStyle = v ? '#4a3632' : R.key === 'desert' ? '#a87b45' : '#4a4458'; g.beginPath(); g.moveTo(-10, 2); g.lineTo(-4, -2); g.lineTo(8, 0); g.lineTo(12, 10); g.lineTo(6, 22); g.lineTo(-6, 22); g.lineTo(-12, 12); g.closePath(); g.fill(); g.fillStyle = v ? '#ff6a2a' : 'rgba(255,255,255,.25)'; g.fillRect(-4, 8, 6, 2); g.fillRect(2, 14, 5, 2); if (v && e.state === 2) { g.fillStyle = 'rgba(255,140,40,.5)'; g.beginPath(); g.arc(0, -6, 7, 0, TAU); g.fill(); } g.restore(); break; } g.fillStyle = '#d5f0ff'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(7, 0); g.lineTo(0, 26); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-4, 0); g.lineTo(0, 0); g.lineTo(0, 20); g.fill(); g.restore(); break;
      case 'C': { const X = e.x, Y = e.y; if (e.state !== 0) { g.strokeStyle = '#555'; g.lineWidth = 2; g.beginPath(); g.moveTo(X + 15, e.y0); g.lineTo(X + 15, Y); g.stroke(); }
        const jx = e.state === 1 ? (Math.random() - 0.5) * 3 : 0; g.fillStyle = '#5b6470'; g.fillRect(X + jx, Y, T, T); g.fillStyle = '#7b8590'; g.fillRect(X + 2 + jx, Y + 2, T - 4, 6); g.fillStyle = '#d9dee5'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(X + jx + k * 10, Y + T); g.lineTo(X + jx + 5 + k * 10, Y + T + 6); g.lineTo(X + jx + 10 + k * 10, Y + T); g.fill(); }
        g.fillStyle = '#222'; g.fillRect(X + 7 + jx, Y + 12, 5, 4); g.fillRect(X + 18 + jx, Y + 12, 5, 4); g.fillRect(X + 9 + jx, Y + 20, 12, 2); } break;
      case 'G': { const bx = e.px + Math.sin(e.a) * e.L, by = e.py + Math.cos(e.a) * e.L; g.strokeStyle = '#3a3a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(e.px, e.py); g.lineTo(bx, by); g.stroke(); g.fillStyle = '#555'; g.beginPath(); g.arc(e.px, e.py, 4, 0, TAU); g.fill();
        g.save(); g.translate(bx, by); g.rotate(-e.a); g.fillStyle = '#6b7380'; g.beginPath(); g.moveTo(-20, -6); g.lineTo(20, -6); g.lineTo(18, 4); g.quadraticCurveTo(0, 22, -18, 4); g.fill(); g.fillStyle = '#e8edf2'; g.beginPath(); g.moveTo(-18, 4); g.quadraticCurveTo(0, 22, 18, 4); g.quadraticCurveTo(0, 16, -18, 4); g.fill(); g.restore();
        if (Math.abs(e.a) < 0.15) { g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 2; g.beginPath(); g.arc(e.px, e.py, e.L + 10, Math.PI / 2 - 0.5, Math.PI / 2 + 0.5); g.stroke(); } } break;
      case 'J': { const X = e.x, Y = e.y + T; g.fillStyle = '#4a4a4a'; g.fillRect(X + 6, Y - 8, 18, 8); g.fillStyle = '#222'; g.fillRect(X + 10, Y - 10, 10, 3);
        if (e.mode === 1) { g.fillStyle = `rgba(255,140,40,${0.4 + Math.random() * 0.4})`; g.beginPath(); g.ellipse(X + 15, Y - 12, 5, 4, 0, 0, TAU); g.fill(); if (Math.random() < 0.4) this.burst(X + 15, Y - 12, 1, { col: '#ffb02a', s: 40, g: -50, life: 0.3, size: 2 }); }
        if (e.mode === 2) { for (let k = 0; k < 3; k++) { const h = 3 * T - 6 + Math.sin(t * 30 + k) * 6, w = 14 - k * 4; const gl = g.createLinearGradient(0, Y - 10, 0, Y - 10 - h); gl.addColorStop(0, ['#ff3b1f', '#ff8a2a', '#fff3b0'][k]); gl.addColorStop(1, 'rgba(255,200,60,0)'); g.fillStyle = gl; g.beginPath(); g.moveTo(X + 15 - w, Y - 10); g.quadraticCurveTo(X + 15 - w * 0.7 + Math.sin(t * 20) * 3, Y - 10 - h * 0.6, X + 15, Y - 10 - h); g.quadraticCurveTo(X + 15 + w * 0.7 + Math.cos(t * 23) * 3, Y - 10 - h * 0.6, X + 15 + w, Y - 10); g.fill(); } if (Math.random() < 0.5) this.burst(X + 15, Y - 30 - Math.random() * 50, 1, { col: '#ffd23f', s: 50, g: -100, life: 0.5, size: 2 }); } } break;
      case 'S': case 'M': { g.save(); g.translate(e.x, e.y); g.rotate(t * 14); g.fillStyle = '#c7ced6'; g.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, a2 = a + TAU / 24; g.lineTo(Math.cos(a) * 17, Math.sin(a) * 17); g.lineTo(Math.cos(a2) * 12, Math.sin(a2) * 12); } g.fill(); g.fillStyle = '#7b8590'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.fillStyle = '#333'; g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill(); g.restore(); g.fillStyle = '#3a3a3a'; g.fillRect(e.x - 18 - (e.type === 'M' ? e.x - e.x0 + 75 : 0) * 0, e.y - 1, 0, 0); } break;
      case 'm': case 'e': g.fillStyle = '#6b4a2b'; g.fillRect(e.x, e.y, e.w, e.h); g.fillStyle = '#9a6d3f'; g.fillRect(e.x, e.y, e.w, 4); g.fillStyle = '#ffd23f'; for (let k = 0; k < e.w; k += 18) g.fillRect(e.x + k + 4, e.y + 7, 8, 3); if (e.type === 'e') { g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(e.x + 6, e.y); g.lineTo(e.x + 6, e.y0 - e.range); g.moveTo(e.x + e.w - 6, e.y); g.lineTo(e.x + e.w - 6, e.y0 - e.range); g.stroke(); } break;
      case 'l': { const bob = Math.sin(t * 2 + e.ph) * 1.5; g.fillStyle = '#7a4b25'; g.beginPath(); g.ellipse(e.x + e.w / 2, e.y + 7 + bob, e.w / 2, 7, 0, 0, TAU); g.fill(); g.fillStyle = '#a06a3a'; g.fillRect(e.x + 6, e.y + 2 + bob, e.w - 12, 3); g.fillStyle = '#c8955f'; g.beginPath(); g.ellipse(e.x + e.w - 4, e.y + 7 + bob, 4, 6, 0, 0, TAU); g.fill(); g.strokeStyle = '#7a4b25'; g.beginPath(); g.arc(e.x + e.w - 4, e.y + 7 + bob, 2, 0, TAU); g.stroke(); } break;
      case 'T': if (!e.rev) return; g.fillStyle = '#c99b3b'; g.fillRect(e.x, e.y, T, T); g.fillStyle = '#e8c15a'; g.fillRect(e.x + 2, e.y + 2, T - 4, 4); g.fillStyle = '#7a5a1c'; g.font = '900 18px Lilita One, sans-serif'; g.textAlign = 'center'; g.fillText('?', e.x + 15, e.y + 22); break;
      case 'Y': if (e.h < 1) return; g.fillStyle = tc.body; g.fillRect(e.x, e.y, T, e.h); g.fillStyle = tc.dark; for (let k = 0; k < e.h; k += 15) g.fillRect(e.x, e.y + k, T, 2); g.fillStyle = tc.top; g.fillRect(e.x, e.y, T, 5); break;
      case 'bul': g.fillStyle = '#fff3b0'; g.beginPath(); g.ellipse(e.x, e.y, 6, 3, Math.atan2(e.vy, e.vx), 0, TAU); g.fill(); g.fillStyle = 'rgba(255,210,63,.5)'; g.fillRect(e.x - Math.sign(e.vx) * 12, e.y - 1, 10, 2); break;
      // ---- obstacle catalog additions ----
      case 'H': { const bx = e.px + Math.sin(e.a) * e.L, by = e.py + Math.cos(e.a) * e.L; g.strokeStyle = '#4a3a2a'; g.lineWidth = 5; g.beginPath(); g.moveTo(e.px, e.py); g.lineTo(bx, by); g.stroke(); g.fillStyle = '#555'; g.beginPath(); g.arc(e.px, e.py, 5, 0, TAU); g.fill();
        g.save(); g.translate(bx, by); g.rotate(-e.a); g.fillStyle = '#4b5059'; g.fillRect(-20, -12, 40, 24); g.fillStyle = '#6f7682'; g.fillRect(-20, -12, 40, 6); g.fillStyle = '#2f333a'; g.fillRect(-23, -14, 5, 28); g.fillRect(18, -14, 5, 28); g.fillStyle = '#d9dee5'; g.fillRect(-16, 8, 32, 3); g.restore(); } break;
      case 'K': { g.strokeStyle = 'rgba(60,60,70,.45)'; g.lineWidth = 2; g.setLineDash([3, 5]); g.beginPath(); g.arc(e.cx, e.cy, e.r, 0, TAU); g.stroke(); g.setLineDash([]); g.strokeStyle = '#3a3a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(e.cx, e.cy); g.lineTo(e.x, e.y); g.stroke(); g.fillStyle = '#4b5059'; g.beginPath(); g.arc(e.cx, e.cy, 7, 0, TAU); g.fill();
        g.save(); g.translate(e.x, e.y); g.rotate(t * 16); g.fillStyle = '#e1e6ec'; for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(10, -8, 15, 0); g.quadraticCurveTo(8, 2, 0, 3); g.fill(); } g.fillStyle = '#7b8590'; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill(); g.restore(); } break;
      case 'U': { const X = e.x, Y = e.y, d = e.dir; g.save(); g.translate(X + 15, Y + 16); g.scale(d, 1); g.fillStyle = '#3a2c2a'; g.fillRect(-15, -12, 18, 26); g.fillStyle = '#2a2a2e'; g.beginPath(); g.roundRect ? g.roundRect(-6, -9, 22, 16, 4) : g.rect(-6, -9, 22, 16); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.ellipse(16, -1, 3, 7, 0, 0, TAU); g.fill(); g.fillStyle = '#ff6a2a'; g.fillRect(-12, -6, 6, 3); g.fillStyle = 'rgba(255,140,40,.5)'; g.beginPath(); g.arc(-9, 6, 3 + Math.sin(t * 8) * 1, 0, TAU); g.fill(); g.restore(); } break;
      case 'fb': { const gl = g.createRadialGradient(e.x, e.y, 1, e.x, e.y, 11); gl.addColorStop(0, '#fff3b0'); gl.addColorStop(0.5, '#ff8a2a'); gl.addColorStop(1, 'rgba(255,60,20,0)'); g.fillStyle = gl; g.beginPath(); g.arc(e.x, e.y, 11, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,120,40,.5)'; for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(e.x - Math.sign(e.vx) * k * 7, e.y + Math.sin(t * 20 + k) * 2, 6 - k, 0, TAU); g.fill(); } } break;
      case 'O': if (e.state === 2) return; { const jx = e.state === 1 ? (Math.random() - 0.5) * 2 : 0, X = e.x + jx, Y = e.y, hot = e.state === 1 && Math.sin(t * 30) > 0;
        g.fillStyle = hot ? '#ff5a3a' : '#c8322a'; g.beginPath(); g.roundRect ? g.roundRect(X, Y, 24, 26, 5) : g.rect(X, Y, 24, 26); g.fill(); g.fillStyle = '#5a1a14'; g.fillRect(X, Y + 5, 24, 3); g.fillRect(X, Y + 18, 24, 3); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(X + 12, Y + 8); g.lineTo(X + 17, Y + 17); g.lineTo(X + 7, Y + 17); g.closePath(); g.fill(); g.fillStyle = '#5a1a14'; g.fillRect(X + 11.2, Y + 10.5, 1.6, 3.5); g.fillRect(X + 11.2, Y + 15, 1.6, 1.4);
        if (e.state === 1) { g.strokeStyle = '#ddd'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X + 12, Y); g.quadraticCurveTo(X + 16, Y - 6, X + 14, Y - 9); g.stroke(); this.burst(X + 14, Y - 9, 1, { col: ['#ffd23f', '#fff'], s: 60, g: 100, life: 0.25, size: 2 }); } } break;
      case 'A': if (e.gone) return; { const X = e.x, Y = e.y; g.save(); if (e.flash > 0) { g.filter = 'brightness(2)'; e.flash -= 1 / 60; } g.fillStyle = '#8a5a2b'; g.fillRect(X, Y, T, T); g.fillStyle = '#b07a3e'; g.fillRect(X + 3, Y + 3, T - 6, T - 6); g.strokeStyle = '#6b4320'; g.lineWidth = 3; g.beginPath(); g.moveTo(X + 4, Y + 4); g.lineTo(X + T - 4, Y + T - 4); g.moveTo(X + T - 4, Y + 4); g.lineTo(X + 4, Y + T - 4); g.stroke(); g.strokeStyle = '#4a2c14'; g.lineWidth = 2; g.strokeRect(X + 1, Y + 1, T - 2, T - 2); if (e.hp < 2) { g.strokeStyle = '#2a1a0a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X + 8, Y + 2); g.lineTo(X + 13, Y + 12); g.lineTo(X + 9, Y + 20); g.stroke(); } g.restore(); } break;
      case 'a': if (e.state === 3) return; { const jx = e.state === 1 ? (Math.random() - 0.5) * 3 : 0, X = e.x + jx, Y = e.y; g.fillStyle = tc.dark; g.fillRect(X, Y, e.w, e.h); g.fillStyle = tc.top; g.fillRect(X, Y, e.w, 4); g.fillStyle = tc.side; g.beginPath(); g.moveTo(X + 6, Y + e.h); g.lineTo(X + 14, Y + e.h + 8); g.lineTo(X + 22, Y + e.h); g.moveTo(X + 36, Y + e.h); g.lineTo(X + 44, Y + e.h + 7); g.lineTo(X + 52, Y + e.h); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1.5; g.strokeRect(X, Y, e.w, e.h); } break;
      case 'k': if (e.state === 3) return; g.save(); g.translate(e.x + 15 + (e.state === 1 ? (Math.random() - 0.5) * 2 : 0), e.y + 5); g.rotate(e.rot); g.fillStyle = '#9a6a3a'; g.fillRect(-14, -5, 28, 10); g.fillStyle = '#c08a50'; g.fillRect(-14, -5, 28, 3); g.fillStyle = '#5a3a1e'; g.fillRect(-14, -5, 2, 10); g.fillRect(12, -5, 2, 10); g.fillStyle = '#3a2410'; g.fillRect(-9, -1, 2, 2); g.fillRect(7, -1, 2, 2); g.restore();
        if (e.state < 2) { g.strokeStyle = '#d9c08a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(e.x, e.y - 8); g.lineTo(e.x + T, e.y - 8); g.moveTo(e.x + 15, e.y - 8); g.lineTo(e.x + 15, e.y); g.stroke(); } break;
      case 'p': if (!e.solid) return; { const X = e.x, Y = e.y; g.fillStyle = '#6f767e'; g.fillRect(X, Y, T, T); g.fillStyle = '#9aa1a8'; g.fillRect(X + 2, Y + 2, T - 4, T - 4); g.fillStyle = '#c3c9cf'; g.fillRect(X + 2, Y + 2, T - 4, 3); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(X + 8, Y + 15); g.lineTo(X + 13, Y + 10); g.lineTo(X + 13, Y + 20); g.fill(); g.beginPath(); g.moveTo(X + 22, Y + 15); g.lineTo(X + 17, Y + 10); g.lineTo(X + 17, Y + 20); g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.5; g.strokeRect(X + 0.75, Y + 0.75, T - 1.5, T - 1.5); } break;
      case 't': { const X = e.x, Y = e.y + T; g.fillStyle = '#3d4a3a'; g.fillRect(X + 4, Y - 7, 22, 7); g.fillStyle = '#222'; for (let k = 0; k < 3; k++) g.fillRect(X + 7 + k * 6, Y - 6, 3, 4); g.fillStyle = '#9be85a'; g.fillRect(X + 4, Y - 9, 22, 2);
        if (e.mode === 1 && Math.random() < 0.4) this.burst(X + 15, Y - 8, 1, { col: 'rgba(150,230,90,.6)', s: 30, g: -40, life: 0.5, size: 4, kind: 'puff' });
        if (e.mode === 2) { for (let k = 0; k < 5; k++) { const yy = Y - 12 - ((t * 50 + k * 18) % 80), a = 0.32 * (1 - (Y - 12 - yy) / 95); g.fillStyle = `rgba(140,220,80,${a})`; g.beginPath(); g.arc(X + 15 + Math.sin(t * 3 + k) * 6, yy, 13 + k % 2 * 3, 0, TAU); g.fill(); } g.fillStyle = 'rgba(160,240,90,.12)'; g.fillRect(X + 2, Y - 3 * T, T - 4, 3 * T); } } break;
      case 'z': { const X = e.x, Y = e.y, d = e.dir, bx = d > 0 ? X + 15 : X + 15 - e.len; g.fillStyle = '#2a2a33'; g.fillRect(d > 0 ? X : X + 14, Y + 6, 16, 18); g.fillStyle = e.mode ? '#ff3b5a' : '#5a2a33'; g.beginPath(); g.arc(X + 15 + d * 2, Y + 15, 4, 0, TAU); g.fill();
        if (e.mode === 1) { g.strokeStyle = `rgba(255,60,90,${0.3 + Math.random() * 0.3})`; g.lineWidth = 1; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(bx, Y + 15); g.lineTo(bx + e.len, Y + 15); g.stroke(); g.setLineDash([]); }
        if (e.mode === 2) { g.strokeStyle = 'rgba(255,40,80,.45)'; g.lineWidth = 9; g.beginPath(); g.moveTo(bx, Y + 15); g.lineTo(bx + e.len, Y + 15); g.stroke(); g.strokeStyle = '#ffd0da'; g.lineWidth = 2.5; g.stroke(); } } break;
      case 'I': { const X = e.x + 15, Y = e.y; g.fillStyle = '#3a3a44'; g.fillRect(X - 9, Y, 18, 8); g.fillRect(X - 9, Y + e.len - 6, 18, 6); g.fillStyle = e.mode ? '#7fd8ff' : '#2a5a7a'; g.fillRect(X - 3, Y + 6, 6, 3);
        if (e.mode === 1 && Math.random() < 0.5) { g.strokeStyle = 'rgba(127,216,255,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X, Y + 8); g.lineTo(X + (Math.random() - 0.5) * 8, Y + 22); g.stroke(); }
        if (e.mode === 2) { g.strokeStyle = 'rgba(127,216,255,.35)'; g.lineWidth = 10; g.beginPath(); g.moveTo(X, Y + 8); g.lineTo(X, Y + e.len - 6); g.stroke(); g.strokeStyle = '#e8f8ff'; g.lineWidth = 2; g.beginPath(); g.moveTo(X, Y + 8); for (let yy = Y + 8; yy < Y + e.len - 6; yy += 8) g.lineTo(X + (Math.random() - 0.5) * 9, yy); g.lineTo(X, Y + e.len - 6); g.stroke(); } } break;
      case 'w': { const X = e.x, Y = e.y; g.fillStyle = '#4b4f58'; g.fillRect(X, Y, T, e.h); g.fillStyle = '#6a707b'; for (let k = 0; k < 3; k++) g.fillRect(X + 2, Y + 2 + k * T, T - 4, T - 6); g.fillStyle = '#ffd23f'; for (let k = 0; k < e.h; k += 14) { g.beginPath(); g.moveTo(X, Y + k); g.lineTo(X + 6, Y + k); g.lineTo(X, Y + k + 7); g.fill(); g.beginPath(); g.moveTo(X + T, Y + k); g.lineTo(X + T - 6, Y + k); g.lineTo(X + T, Y + k + 7); g.fill(); } g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.strokeRect(X + 1, Y + 1, T - 2, e.h - 2); g.strokeStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.moveTo(e.x0, Y + e.h + 1); g.lineTo(e.x0 + e.range + T, Y + e.h + 1); g.stroke(); } break;
      case 'q': { const X = e.x, top = e.yc, vis = Math.max(0, e.y + e.h - top); g.fillStyle = '#2b2533'; g.fillRect(X - 4, top - 4, e.w + 8, 6); if (vis > 1) { g.save(); g.beginPath(); g.rect(X - 2, top, e.w + 4, vis); g.clip(); g.fillStyle = '#3d3547'; g.fillRect(X, e.y, e.w, e.h); g.fillStyle = '#7a6f8a'; for (let k = 3; k < e.w; k += 6) g.fillRect(X + k, e.y, 2.5, e.h); g.fillStyle = '#a99a5a'; g.fillRect(X, e.y + e.h - 26, e.w, 3); g.fillRect(X, e.y + e.h - 58, e.w, 3); g.fillStyle = '#d9dee5'; for (let k = 0; k < e.w; k += 6) { g.beginPath(); g.moveTo(X + k, e.y + e.h); g.lineTo(X + k + 3, e.y + e.h + 5); g.lineTo(X + k + 6, e.y + e.h); g.fill(); } g.restore(); }
        const c = (st.t + e.ph) % e.per; g.fillStyle = e.o > 0.99 ? '#7dff8a' : e.o > 0 ? '#ffd23f' : '#ff5a5a'; g.beginPath(); g.arc(X + e.w / 2, top - 10, 3.5, 0, TAU); g.fill(); void c; } break;
      case 'y': if (e.taken) return; { const y = e.y + Math.sin(t * 3 + e.x) * 3, X = e.x; g.fillStyle = 'rgba(255,220,90,.25)'; g.beginPath(); g.arc(X, y, 14, 0, TAU); g.fill(); g.strokeStyle = '#b8860b'; g.lineWidth = 4; g.beginPath(); g.arc(X - 4, y, 5, 0, TAU); g.stroke(); g.strokeStyle = '#ffd23f'; g.lineWidth = 2.5; g.stroke(); g.fillStyle = '#ffd23f'; g.fillRect(X, y - 1.5, 11, 3); g.fillRect(X + 6, y, 2.5, 5); g.fillRect(X + 9, y, 2.5, 4); g.fillStyle = '#fff6c2'; g.fillRect(X - 6, y - 4, 2, 2); } break;
      case 'c': { const X = e.x + 8, Y = e.y + T; g.fillStyle = '#5b6470'; g.fillRect(X, Y - 44, 3, 44); g.fillStyle = '#333'; g.fillRect(X - 3, Y - 3, 9, 3); const wav = Math.sin(t * 5) * 2, col = e.on ? '#7dff8a' : '#e94f37'; g.fillStyle = col; g.beginPath(); g.moveTo(X + 3, Y - 44); g.quadraticCurveTo(X + 12, Y - 46 + wav, X + 20, Y - 40 + wav); g.lineTo(X + 3, Y - 32); g.fill(); if (e.on) { g.fillStyle = 'rgba(125,255,138,.18)'; g.beginPath(); g.arc(X + 6, Y - 30, 20, 0, TAU); g.fill(); } } break;
      default: if (V.MONSTER[e.type]) this.monster(g, e, st, R);
    }
  };

  RP.monster = function (g, e, st, R) {
    if (e.dead) return; const t = this.time, P = st.p, col = monCol(e.type, this.ri);
    g.save(); if (e.flash > 0) g.filter = 'brightness(3)';
    const eyes = (x, y, dx) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 4, y, 3.2, 0, TAU); g.arc(x + 4, y, 3.2, 0, TAU); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(x - 4 + dx, y, 1.6, 0, TAU); g.arc(x + 4 + dx, y, 1.6, 0, TAU); g.fill(); };
    const look = Math.sign(P.x - e.x) * 1.2;
    switch (e.type) {
      case 'E': { const sq = Math.sin(t * 8 + e.x) * 2; g.fillStyle = col; g.beginPath(); g.ellipse(e.x + 11, e.y + 11 - sq / 2, 12 + sq / 2, 9 - sq / 2, 0, Math.PI, 0); g.lineTo(e.x + 23, e.y + 18); g.lineTo(e.x - 1, e.y + 18); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(e.x + 4, e.y + 6, 4, 3); eyes(e.x + 11, e.y + 10, look); } break;
      case 'Z': { const step = Math.sin(t * 10 + e.x) * 2, dir = Math.sign(e.vx); g.fillStyle = col; g.fillRect(e.x + 3, e.y + 4, 16, 16); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(e.x + 3, e.y + 16, 16, 4); g.fillStyle = col; g.fillRect(e.x + 4, e.y + 20 + step, 5, 6 - step); g.fillRect(e.x + 13, e.y + 20 - step, 5, 6 + step); g.fillRect(e.x + 5 + dir * 4, e.y - 3, 12, 9);
        if (this.ri === 1) { g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(e.x + 11 - dir * 8, e.y + 8); g.quadraticCurveTo(e.x + 11 - dir * 18, e.y - 10, e.x + 11 - dir * 8, e.y - 12); g.stroke(); }
        if (this.ri === 2) { g.fillStyle = '#ffffff'; g.fillRect(e.x + 1, e.y + 2, 20, 4); }
        g.fillStyle = '#ff3b3b'; g.fillRect(e.x + 8 + dir * 5, e.y, 3, 3); g.fillRect(e.x + 13 + dir * 5, e.y, 3, 3);
        g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(e.x, e.y - 8, 22, 3); g.fillStyle = '#ff5a5a'; g.fillRect(e.x, e.y - 8, 22 * e.hp / 3, 3); } break;
      case 'R': { const fl = Math.sin(t * 14 + e.ph) * 7, dir = Math.cos(t * 0.45 * e.sp + e.ph) >= 0 ? 1 : -1; g.fillStyle = col; g.beginPath(); g.ellipse(e.x + 12, e.y + 8, 10, 6, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(e.x + 8, e.y + 6); g.lineTo(e.x + 2, e.y + 6 - fl); g.lineTo(e.x + 14, e.y + 6); g.moveTo(e.x + 10, e.y + 6); g.lineTo(e.x + 18, e.y + 4 - fl); g.lineTo(e.x + 16, e.y + 8); g.fill(); g.fillStyle = '#ffb02a'; g.beginPath(); g.moveTo(e.x + 12 + dir * 9, e.y + 6); g.lineTo(e.x + 12 + dir * 15, e.y + 8); g.lineTo(e.x + 12 + dir * 9, e.y + 10); g.fill(); g.fillStyle = '#fff'; g.fillRect(e.x + 12 + dir * 5, e.y + 4, 3, 3); g.fillStyle = '#000'; g.fillRect(e.x + 13 + dir * 5, e.y + 5, 1.5, 1.5); if (e.dive > 0) { g.fillStyle = 'rgba(255,60,60,.7)'; g.fillText('!', e.x + 12, e.y - 4); } } break;
      case 'b': { const fl = Math.sin(t * 20 + e.ph) * 6; g.fillStyle = col; g.beginPath(); g.ellipse(e.x + 10, e.y + 7, 6, 6, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(e.x + 6, e.y + 6); g.lineTo(e.x - 6, e.y + 2 - fl); g.lineTo(e.x - 2, e.y + 8); g.lineTo(e.x + 2, e.y + 6); g.moveTo(e.x + 14, e.y + 6); g.lineTo(e.x + 26, e.y + 2 - fl); g.lineTo(e.x + 22, e.y + 8); g.lineTo(e.x + 18, e.y + 6); g.fill(); g.fillStyle = '#ff3b3b'; g.fillRect(e.x + 7, e.y + 5, 2, 2); g.fillRect(e.x + 11, e.y + 5, 2, 2); } break;
      case 'g': { const wob = Math.sin(t * 4 + e.ph) * 3; g.globalAlpha = 0.75 + Math.sin(t * 3) * 0.15; g.fillStyle = col; g.beginPath(); g.arc(e.x + 11, e.y + 10 + wob, 11, Math.PI, 0); g.lineTo(e.x + 22, e.y + 26 + wob); for (let k = 0; k < 4; k++) g.lineTo(e.x + 22 - k * 5.5 - 2.75, e.y + 22 + wob + (k % 2) * 4), g.lineTo(e.x + 22 - (k + 1) * 5.5, e.y + 26 + wob); g.fill(); g.fillStyle = '#20203a'; g.beginPath(); g.ellipse(e.x + 7 + look, e.y + 10 + wob, 2.5, 3.5, 0, 0, TAU); g.ellipse(e.x + 15 + look, e.y + 10 + wob, 2.5, 3.5, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(e.x + 11, e.y + 17 + wob, 3, 2, 0, 0, TAU); g.fill(); } break;
      case 'f': if (!e.out) { g.restore(); return; } { const up = Math.cos(Math.PI * (((t + 0) * 0) || 0)); g.save(); g.translate(e.x + 10, e.y + 8); g.rotate(-Math.PI / 2 * (e.y < e.y0 - 60 ? 1 : 0.6)); g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, 11, 7, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-9, 0); g.lineTo(-16, -6); g.lineTo(-16, 6); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(5, -2, 2.5, 0, TAU); g.fill(); g.fillStyle = '#000'; g.fillRect(5, -2, 1.5, 1.5); if (this.ri !== 3) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(9, 2); g.lineTo(11, 4); g.lineTo(7, 4); g.fill(); } g.restore(); void up; } break;
    }
    g.restore();
  };

  RP.player = function (g, P, st, ctx) {
    const look = ctx.look, gear = ctx.gear, t = this.time;
    if (P.inv > 0 && Math.floor(t * 20) % 2) return;
    const x = P.x, y = P.y, f = P.face, run = P.ground && Math.abs(P.vx) > 20, ph = P.anim;
    const legA = run ? Math.sin(ph) * 5 : 0, air = !P.ground;
    g.save(); g.translate(x + 9, y + 26);
    const sq = air ? (P.vy < 0 ? 1.08 : 0.95) : 1; g.scale(f * (2 - sq) , sq); // squash/stretch
    g.translate(-9, -26);
    // shadow
    g.fillStyle = 'rgba(0,0,0,.18)'; if (P.ground) { g.beginPath(); g.ellipse(9, 26, 10, 2.5, 0, 0, TAU); g.fill(); }
    // legs
    g.fillStyle = look.body; g.fillRect(4 + legA * 0.6, 19, 4, 7 - (air ? 2 : 0)); g.fillRect(10 - legA * 0.6, 19, 4, 7 - (air ? 2 : 0));
    g.fillStyle = gear.boots === 'spring' ? '#ffd23f' : gear.boots === 'feather' ? '#e8f4ff' : '#2b2b2b'; g.fillRect(3 + legA * 0.6, 24 - (air ? 2 : 0), 6, 3); g.fillRect(9 - legA * 0.6, 24 - (air ? 2 : 0), 6, 3);
    if (gear.boots === 'feather') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(3, 24); g.lineTo(-1, 20); g.lineTo(4, 22); g.fill(); }
    // body
    g.fillStyle = look.body; g.beginPath(); g.roundRect ? g.roundRect(2, 7, 14, 14, 4) : g.rect(2, 7, 14, 14); g.fill();
    g.fillStyle = look.acc; g.fillRect(2, 15, 14, 2);
    // head
    g.fillStyle = look.id === 'robot' ? '#3fb3ad' : look.id === 'astro' ? '#eef2f6' : '#ffd9b3'; g.beginPath(); g.arc(9, 4, 7, 0, TAU); g.fill();
    g.fillStyle = '#111'; g.fillRect(11, 2, 2, 3); g.fillRect(14, 2, 1.6, 3);
    const id = look.id;
    if (id === 'classic') { g.fillStyle = look.acc; g.beginPath(); g.arc(9, 2, 7, Math.PI, 0); g.fill(); g.fillRect(9, 0, 10, 2.5); }
    if (id === 'ninja') { g.fillStyle = look.body; g.beginPath(); g.arc(9, 4, 7.4, 0, TAU); g.fill(); g.fillStyle = '#ffd9b3'; g.fillRect(8, 1, 8, 4); g.fillStyle = '#111'; g.fillRect(11, 2, 2, 2); g.fillRect(14, 2, 1.6, 2); g.fillStyle = look.acc; g.fillRect(2, -1, 14, 2.5); g.beginPath(); g.moveTo(2, 0); g.lineTo(-6, -3 + Math.sin(t * 12) * 2); g.lineTo(-5, 2 + Math.sin(t * 12) * 2); g.fill(); }
    if (id === 'knight') { g.fillStyle = look.body; g.beginPath(); g.arc(9, 4, 7.6, Math.PI * 0.9, Math.PI * 2.1); g.fill(); g.fillRect(2, 2, 15, 6); g.fillStyle = '#111'; g.fillRect(9, 3, 8, 1.6); g.fillStyle = look.acc; g.beginPath(); g.moveTo(8, -3); g.quadraticCurveTo(0, -10, -4, -2); g.lineTo(6, -2); g.fill(); }
    if (id === 'pirate') { g.fillStyle = look.acc; g.beginPath(); g.moveTo(-1, 0); g.quadraticCurveTo(9, -10, 19, 0); g.fill(); g.fillStyle = '#ffd23f'; g.fillRect(8, -4, 3, 2); g.fillStyle = '#111'; g.fillRect(12, 1, 4, 4); g.fillRect(4, 2, 12, 1); g.fillStyle = look.body; g.fillRect(2, 7, 14, 3); }
    if (id === 'astro') { g.fillStyle = 'rgba(160,220,255,.45)'; g.beginPath(); g.arc(9, 4, 9.5, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(12, -2, 3, 2); g.fillStyle = look.acc; g.fillRect(-2, 9, 4, 9); }
    if (id === 'robot') { g.strokeStyle = '#333'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(9, -3); g.lineTo(9, -8); g.stroke(); g.fillStyle = Math.sin(t * 6) > 0 ? look.acc : '#ff5a5a'; g.beginPath(); g.arc(9, -9, 2, 0, TAU); g.fill(); g.fillStyle = look.acc; g.fillRect(10, 2, 7, 3); }
    if (id === 'gold') { g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(3, -1); g.lineTo(4, -7); g.lineTo(7, -3); g.lineTo(9, -8); g.lineTo(11, -3); g.lineTo(14, -7); g.lineTo(15, -1); g.fill(); g.fillStyle = '#ff5a5a'; g.fillRect(8, -4, 2, 2); if (Math.random() < 0.1) this.burst(x + 9 + (Math.random() - 0.5) * 20, y + Math.random() * 26, 1, { col: '#fff3b0', s: 20, g: -20, life: 0.5, size: 2 }); }
    // arm + gun
    const wpn = gear.weapon, gc = wpn === 'laser' ? '#ff4fd8' : wpn === 'spread' ? '#ff8a2a' : '#5ad1ff';
    g.fillStyle = look.body; g.fillRect(10, 11, 6, 4);
    g.fillStyle = '#333'; g.fillRect(14, 10, wpn === 'spread' ? 11 : wpn === 'laser' ? 13 : 9, 5); g.fillStyle = gc; g.fillRect(16, 11, wpn === 'laser' ? 9 : 5, 2); g.fillStyle = '#333'; g.fillRect(14, 14, 3, 4);
    if (P.flash > 0) { g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(26, 12.5, 5, 0, TAU); g.fill(); g.fillStyle = gc; g.beginPath(); g.arc(26, 12.5, 3, 0, TAU); g.fill(); }
    g.restore();
    if (P.shield) { g.strokeStyle = `rgba(127,216,255,${0.5 + Math.sin(t * 5) * 0.2})`; g.lineWidth = 2; g.beginPath(); g.arc(x + 9, y + 12, 20, 0, TAU); g.stroke(); g.fillStyle = 'rgba(127,216,255,.12)'; g.fill(); }
  };

  RP.particles = function (g, dt) {
    for (const p of this.parts) {
      p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.vx *= 0.99;
      const a = Math.max(0, p.life / p.max); g.globalAlpha = a; g.fillStyle = p.col;
      if (p.kind === 'puff') { g.beginPath(); g.arc(p.x, p.y, p.size * (2 - a), 0, TAU); g.fill(); }
      else if (p.kind === 'shard' || p.kind === 'conf') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / (p.kind === 'conf' ? 2.5 : 1.5)); g.restore(); }
      else if (p.kind === 'half') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-4, -12, 8, 24); g.fillStyle = '#e94f37'; g.fillRect(p.vx < 0 ? 3 : -4, -12, 1.5, 24); g.restore(); }
      else if (p.kind === 'soul') { p.x += Math.sin(p.life * 6) * 0.8; g.beginPath(); g.arc(p.x, p.y, 8, Math.PI, 0); g.lineTo(p.x + 8, p.y + 10); g.lineTo(p.x, p.y + 6); g.lineTo(p.x - 8, p.y + 10); g.fill(); g.fillStyle = '#222'; g.fillRect(p.x - 4, p.y - 2, 2, 3); g.fillRect(p.x + 2, p.y - 2, 2, 3); }
      else g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    g.globalAlpha = 1; this.parts = this.parts.filter(p => p.life > 0);
    if (this.parts.length > 600) this.parts.splice(0, this.parts.length - 600);
  };

  // Region weather and life. Layers: back (behind hills), mid (between hills and tiles), front (over everything).
  RP.ambient = function (g, dt, R, layer, st) {
    const t = this.time, A = this.amb;
    if (!A.length) {
      const r = rnd(5);
      for (let i = 0; i < 6; i++) A.push({ k: 'cloud', x: r() * SW, y: 30 + r() * 140, s: 0.6 + r() * 0.8, v: 6 + r() * 10 });
      for (let i = 0; i < 4; i++) A.push({ k: 'bird', x: r() * SW, y: 60 + r() * 120, v: 30 + r() * 25, ph: r() * 6 });
      for (let i = 0; i < 40; i++) A.push({ k: 'p', x: r() * SW, y: r() * SH, v: r(), ph: r() * 6 });
    }
    if (layer === 'back') {
      if (R.aurora) { for (let k = 0; k < 3; k++) { g.fillStyle = ['rgba(90,255,170,.12)', 'rgba(120,200,255,.10)', 'rgba(200,120,255,.08)'][k]; g.beginPath(); g.moveTo(0, 60 + k * 30); for (let x = 0; x <= SW; x += 20) g.lineTo(x, 60 + k * 30 + Math.sin(x / 120 + t * 0.6 + k) * 30); for (let x = SW; x >= 0; x -= 20) g.lineTo(x, 140 + k * 30 + Math.sin(x / 100 + t * 0.5 + k) * 25); g.fill(); } }
      if (R.key === 'valley' || R.key === 'desert') { g.save(); g.globalAlpha = 0.12 + Math.sin(t * 0.7) * 0.04; g.fillStyle = '#fff6d0'; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(R.orbX, R.orbY); const a = 1.7 + k * 0.22 + Math.sin(t * 0.2) * 0.05; g.lineTo(R.orbX + Math.cos(a) * 900, R.orbY + Math.sin(a) * 900); g.lineTo(R.orbX + Math.cos(a + 0.07) * 900, R.orbY + Math.sin(a + 0.07) * 900); g.fill(); } g.restore(); }
      for (const c of A) if (c.k === 'cloud' && R.key !== 'volcano') { c.x += c.v * dt; if (c.x > SW + 120) c.x = -120; g.fillStyle = R.key === 'haunted' ? 'rgba(60,50,90,.6)' : R.key === 'frozen' ? 'rgba(220,235,255,.5)' : 'rgba(255,255,255,.75)'; const s = c.s; g.beginPath(); g.arc(c.x, c.y, 22 * s, 0, TAU); g.arc(c.x + 24 * s, c.y - 8 * s, 26 * s, 0, TAU); g.arc(c.x + 50 * s, c.y, 20 * s, 0, TAU); g.rect(c.x, c.y, 50 * s, 18 * s); g.fill(); }
      if (R.key === 'volcano') { const pulse = 0.5 + 0.5 * Math.sin(t * 1.3); const gl = g.createRadialGradient(640, 190, 10, 640, 190, 220); gl.addColorStop(0, `rgba(255,120,40,${0.35 + pulse * 0.25})`); gl.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gl; g.fillRect(300, 0, 680, 420); }
    }
    if (layer === 'mid') {
      for (const b of A) if (b.k === 'bird' && R.key !== 'volcano') {
        b.x += b.v * dt; if (b.x > SW + 40) { b.x = -40; b.y = 50 + Math.random() * 130; }
        const fl = Math.sin(t * 9 + b.ph) * 5, y = b.y + Math.sin(t + b.ph) * 8;
        g.strokeStyle = R.key === 'haunted' ? '#0b0614' : R.key === 'desert' ? '#5a3a22' : '#2a3a4a'; g.lineWidth = 2; g.beginPath();
        if (R.key === 'haunted') { g.fillStyle = '#0b0614'; g.moveTo(b.x - 9, y - fl); g.lineTo(b.x, y); g.lineTo(b.x + 9, y - fl); g.lineTo(b.x + 4, y + 2); g.lineTo(b.x, y + 4); g.lineTo(b.x - 4, y + 2); g.closePath(); g.fill(); }
        else if (R.key === 'desert') { const cx = 300 + Math.cos(t * 0.4 + b.ph) * 160, cy = 120 + Math.sin(t * 0.4 + b.ph) * 40; g.moveTo(cx - 12, cy - fl * 0.5); g.quadraticCurveTo(cx - 5, cy - 4, cx, cy); g.quadraticCurveTo(cx + 5, cy - 4, cx + 12, cy - fl * 0.5); g.stroke(); }
        else { g.moveTo(b.x - 7, y - fl); g.quadraticCurveTo(b.x - 3, y - 2, b.x, y); g.quadraticCurveTo(b.x + 3, y - 2, b.x + 7, y - fl); g.stroke(); }
      }
      if (R.key === 'volcano' && Math.random() < 0.25) this.burst(630 + Math.random() * 20, 165, 1, { col: ['#ff6a2a', '#ffd23f'][Math.random() * 2 | 0], s: 160, g: 200, life: 1.6, size: 4, a0: -Math.PI * 0.75, spread: Math.PI * 0.5 });
      if (R.key === 'volcano') { for (let k = 0; k < 6; k++) { const a = ((t * 0.15 + k / 6) % 1); g.fillStyle = `rgba(60,50,50,${0.35 * (1 - a)})`; g.beginPath(); g.arc(640 + Math.sin(k * 3 + t * 0.3) * 30 * a, 170 - a * 160, 18 + a * 40, 0, TAU); g.fill(); } }
      if (R.key === 'desert') { g.save(); g.globalAlpha = 0.08; g.fillStyle = '#fff'; for (let y = 300; y < 420; y += 6) g.fillRect(Math.sin(y / 9 + t * 4) * 6, y, SW, 2); g.restore(); }
    }
    if (layer === 'front') {
      const fx = R.fx;
      for (const p of A) if (p.k === 'p') {
        if (fx === 'snow') { p.y += (30 + p.v * 40) * dt; p.x += Math.sin(t + p.ph) * 20 * dt; g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(p.x, p.y, 1 + p.v * 2, 0, TAU); g.fill(); }
        else if (fx === 'leaves') { p.y += (20 + p.v * 20) * dt; p.x += (25 + Math.sin(t * 2 + p.ph) * 30) * dt; if (p.v < 0.35) { g.save(); g.translate(p.x, p.y); g.rotate(t * 2 + p.ph); g.fillStyle = ['#e9a23b', '#7fbf4a', '#d9622b'][Math.floor(p.ph) % 3]; g.beginPath(); g.ellipse(0, 0, 4, 2, 0, 0, TAU); g.fill(); g.restore(); } }
        else if (fx === 'sand') { p.x += (120 + p.v * 160) * dt; p.y += Math.sin(t * 3 + p.ph) * 10 * dt; g.fillStyle = 'rgba(255,230,180,.55)'; g.fillRect(p.x, p.y, 2 + p.v * 4, 1.5); }
        else if (fx === 'embers') { p.y -= (30 + p.v * 50) * dt; p.x += Math.sin(t * 2 + p.ph) * 20 * dt; g.fillStyle = `rgba(255,${120 + p.v * 100 | 0},40,${0.5 + 0.5 * Math.sin(t * 6 + p.ph)})`; g.fillRect(p.x, p.y, 2, 2); }
        else if (fx === 'fog') { p.x += (8 + p.v * 12) * dt; if (p.v < 0.3) { g.fillStyle = 'rgba(180,170,220,.05)'; g.beginPath(); g.ellipse(p.x, 380 + p.ph * 20, 140, 26, 0, 0, TAU); g.fill(); } }
        if (p.y > SH + 10) p.y = -10; if (p.y < -10) p.y = SH + 10; if (p.x > SW + 150) p.x = -150; if (p.x < -150) p.x = SW + 150;
      }
      if (R.lightning && Math.random() < 0.0025) { this.lightning = 0.55; this.onThunder && this.onThunder(); }
      if (this.lightning > 0.3) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath(); let lx = 200 + (t * 997 % 600), ly = 0; g.moveTo(lx, ly); while (ly < 300) { lx += (Math.random() - 0.5) * 40; ly += 20 + Math.random() * 20; g.lineTo(lx, ly); } g.stroke(); }
      if (R.key === 'haunted' || R.key === 'volcano') { const vg = g.createRadialGradient(SW / 2, SH / 2, SH * 0.35, SW / 2, SH / 2, SH * 0.85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = vg; g.fillRect(0, 0, SW, SH); }
    }
  };

  // Easy mode: mark hidden traps with a faint warning.
  RP.hint = function (g, st) {
    const a = 0.35 + 0.25 * Math.sin(this.time * 5); g.globalAlpha = a; g.fillStyle = '#ff3b3b'; g.font = '900 14px Lilita One, sans-serif'; g.textAlign = 'center';
    for (const e of st.ents) if ((e.type === 'h' && !e.up) || (e.type === 'T' && !e.rev)) g.fillText('!', e.x + 15, e.y + 20);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (this.prep.G[y][x] === 'Q' && V.at(this.prep.G, x, y - 1) !== 'Q') g.fillText('!', x * T + 15, y * T - 4);
    g.globalAlpha = 1;
  };

  // Small thumbnail of a level (for the map / editor lists).
  V.thumb = function (level, w, h) {
    const prep = V.prepare(level), c = mk(SW, SH), g = c.getContext('2d'), bg = bgFor(level.region);
    g.drawImage(bg.sky, 0, 0); bg.layers.forEach(l => g.drawImage(l, -80, 0)); g.drawImage(tileLayer(prep.G, level.region, prep), 0, 0, SW, SH);
    try { const r = new V.Renderer(c), st = structuredClone(prep.init), RG = V.REGIONS[level.region]; r.ri = level.region; r.prep = prep; r.time = 1; r.fluids(g, st, RG, 'back'); r.fluids(g, st, RG, 'front'); r.door(g, st); for (const e of st.ents) r.ent(g, e, st, RG); } catch (e) { }
    const out = mk(w, h); out.getContext('2d').drawImage(c, 0, 0, w, h); return out;
  };
  V.bgFor = bgFor;
})(window.VR);
