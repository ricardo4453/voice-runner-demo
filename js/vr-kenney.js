/* Voice Runner demo: Kenney sprite layer.
   Draws terrain, traps, items, monsters and the player with the Kenney New Platformer Pack (CC0, www.kenney.nl).
   It wraps the procedural renderer: anything not covered here, or anything drawn before the sheets load,
   falls back to the canvas art in vr-render.js. */
(function (V) {
  const { W, H, T } = V, SW = W * T, SH = H * T, TAU = Math.PI * 2;
  const A = V.ATLAS, F = A.f, IM = [];
  const S = V.SPR = { ready: false };

  S.load = () => S.p || (S.p = new Promise(res => {
    let left = A.sheets.length, done = false; const fin = ok => { if (!done) { done = true; res(ok); } };
    A.sheets.forEach((src, i) => { const im = new Image(); im.onload = () => { if (--left === 0) { S.ready = true; fin(true); } }; im.onerror = () => fin(false); im.src = src; IM[i] = im; });
    setTimeout(() => fin(S.ready), 10000);
  }));

  // Frames are cut once into their own canvases. A CSS filter can be baked in (outfit and region tints).
  const cache = {};
  function cut(n, filter, trim) {
    const k = n + '|' + (filter || '') + (trim ? '|t' : ''); if (cache[k]) return cache[k];
    const f = F[n]; if (!f || !S.ready) return null;
    const sx = f[1] + (trim ? f[5] : 0), sy = f[2] + (trim ? f[6] : 0), w = trim ? f[7] : f[3], h = trim ? f[8] : f[4];
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    if (filter) g.filter = filter; g.drawImage(IM[f[0]], sx, sy, w, h, 0, 0, w, h);
    return (cache[k] = c);
  }
  // Whole cell-sized frame in a box.
  const tile = (g, n, x, y, w, h, filter) => { const c = cut(n, filter, false); if (c) g.drawImage(c, x, y, w == null ? T : w, h == null ? T : h); return !!c; };
  // Trimmed sprite scaled to height h, anchored bottom centre.
  const fit = (g, n, cx, by, h, flip, filter) => { const c = cut(n, filter, true); if (!c) return 0; const w = c.width * h / c.height; g.save(); g.translate(cx, by); if (flip) g.scale(-1, 1); g.drawImage(c, -w / 2, -h, w, h); g.restore(); return w; };
  // Trimmed sprite scaled to height h, centred, rotated.
  const mid = (g, n, cx, cy, h, rot, flip, filter) => { const c = cut(n, filter, true); if (!c) return 0; const w = c.width * h / c.height; g.save(); g.translate(cx, cy); if (rot) g.rotate(rot); if (flip) g.scale(-1, 1); g.drawImage(c, -w / 2, -h / 2, w, h); g.restore(); return w; };
  S.tile = tile; S.fit = fit; S.mid = mid; S.cut = cut;

  // ---------- region look ----------
  const TER = { valley: 'grass', desert: 'sand', frozen: 'snow', volcano: 'stone', haunted: 'purple' };
  const TF = { volcano: 'brightness(.72) sepia(.55) hue-rotate(-28deg) saturate(1.9)' };
  const PROPS = {
    valley: [['grass', 13], ['bush', 18], ['grass', 12], ['mushroom_red', 12], ['grass', 14], ['mushroom_brown', 11]],
    desert: [['cactus', 26], ['rock', 12], ['cactus', 20]],
    frozen: [['snow', 9], ['snow', 11], ['rock', 11, 'brightness(1.25) saturate(.4)']],
    volcano: [['rock', 13, 'brightness(.6) sepia(.6) hue-rotate(-30deg) saturate(2)'], ['rock', 10, 'brightness(.6) sepia(.6) hue-rotate(-30deg) saturate(2)']],
    haunted: [['grass_purple', 13], ['mushroom_brown', 11, 'hue-rotate(200deg) saturate(.6)'], ['grass_purple', 11]]
  };
  const WATER = { frozen: 'hue-rotate(-12deg) saturate(.55) brightness(1.12)', haunted: 'hue-rotate(70deg) saturate(.45) brightness(.72)' };

  function terrainName(set, u, d, l, r) {
    const p = 'terrain_' + set + '_';
    if (!u && !d) return p + (!l && !r ? 'block' : !l ? 'horizontal_left' : !r ? 'horizontal_right' : 'horizontal_middle');
    if (!l && !r) return p + (!u ? 'vertical_top' : !d ? 'vertical_bottom' : 'vertical_middle');
    const v = !u ? 'top' : !d ? 'bottom' : '', h = !l ? 'left' : !r ? 'right' : '';
    return p + 'block_' + ([v, h].filter(Boolean).join('_') || 'center');
  }

  // ---------- static tile layer (drawn at 2x for crisp scaling) ----------
  V.kTileLayer = function (G, ri, prep, K) {
    const R = V.REGIONS[ri], set = TER[R.key], tf = TF[R.key], c = K.mk(SW * 2, SH * 2), g = c.getContext('2d'), r = K.rnd(99 + ri);
    g.scale(2, 2); g.imageSmoothingQuality = 'high';
    K.decor(g, G, R, r);
    const fake = new Set();
    for (let x = 0; x < W; x++) for (let y = 1; y < H; y++) { const up = G[y - 1][x]; if ((up === 'Q' || fake.has(x + ',' + (y - 1))) && (G[y][x] === '.' || G[y][x] === '^')) fake.add(x + ',' + y); }
    const ground = (x, y) => { if (x < 0 || x >= W || y < 0 || y >= H) return true; const ch = G[y][x]; return ch === '#' || ch === 'Q' || fake.has(x + ',' + y); };
    // cells that hold an entity, the spawn or the door: no scenery props there
    const busy = new Set();
    if (prep) { for (const e of prep.init.ents) { const ex = e.x != null ? e.x : e.px, ey = e.y != null ? e.y : e.py; if (ex != null) busy.add(Math.floor(ex / T) + ',' + Math.floor(ey / T)); }
      const P = prep.init.p, D = prep.init.door; if (P) busy.add(Math.floor((P.x + 9) / T) + ',' + Math.floor((P.y + 13) / T)); if (D) { busy.add(D.x + ',' + D.y); busy.add(D.x + ',' + (D.y - 1)); busy.add((D.x - 1) + ',' + D.y); } }
    const props = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = fake.has(x + ',' + y) ? '#' : G[y][x], X = x * T, Y = y * T;
      if (ch === '#' || ch === 'Q') {
        const u = ground(x, y - 1), d = ground(x, y + 1), l = ground(x - 1, y), rr = ground(x + 1, y);
        tile(g, terrainName(set, u, d, l, rr), X, Y, T + 0.4, T + 0.4, tf);
        if (ch === 'Q') { g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(X + 4, Y + 12, T - 8, 1); }
        if (R.key === 'volcano' && u && r() < 0.3) { g.strokeStyle = 'rgba(255,120,40,.8)'; g.lineWidth = 1.3; g.beginPath(); let cx = X + 4 + r() * 20, cy = Y + 3; g.moveTo(cx, cy); for (let k = 0; k < 3; k++) { cx += (r() - 0.5) * 10; cy += 7 + r() * 3; g.lineTo(cx, cy); } g.stroke(); }
        const above = y > 0 ? G[y - 1][x] : '#';
        if (!u && above === '.' && y > 1 && G[y - 2][x] === '.' && !busy.has(x + ',' + (y - 1)) && r() < 0.16) props.push([X + 15 + (r() - 0.5) * 10, Y + 2, PROPS[R.key][(r() * PROPS[R.key].length) | 0]]);
      } else if (ch === 'N') {
        tile(g, R.key === 'valley' || R.key === 'desert' ? 'bricks_brown' : 'bricks_grey', X, Y, T, T, R.key === 'volcano' ? 'brightness(.8) sepia(.4) hue-rotate(-20deg)' : '');
      } else if (ch === 'i') {
        g.fillStyle = '#9fd6f5'; g.fillRect(X, Y, T, T); g.fillStyle = '#c9ecff'; g.fillRect(X + 2, Y + 2, T - 4, T - 4); g.fillStyle = '#ffffff'; g.fillRect(X + 2, Y + 2, T - 4, 4);
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(X + 6, Y + 24); g.lineTo(X + 14, Y + 10); g.moveTo(X + 16, Y + 26); g.lineTo(X + 22, Y + 16); g.stroke(); g.strokeStyle = '#2f3b52'; g.lineWidth = 2; g.strokeRect(X + 1, Y + 1, T - 2, T - 2);
      } else if (ch === 'j') {
        g.fillStyle = '#5fd13a'; g.strokeStyle = '#2f3b52'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X - 2, Y + T); g.quadraticCurveTo(X + 4, Y + 20, X + 15, Y + 21); g.quadraticCurveTo(X + 26, Y + 20, X + T + 2, Y + T); g.fill(); g.stroke();
        g.fillStyle = '#9af07a'; g.beginPath(); g.ellipse(X + 10, Y + 24, 4, 1.6, 0, 0, TAU); g.fill(); g.fillStyle = '#3e9f22'; g.beginPath(); g.arc(X + 20, Y + 25, 2, 0, TAU); g.arc(X + 7, Y + 27, 1.4, 0, TAU); g.fill();
      } else if (ch === 'B') {
        const sc = cut('spring', '', true); if (sc) g.drawImage(sc, X, Y + 2, T, T - 2);
      } else if ('^v<>'.includes(ch)) {
        g.save(); g.translate(X + 15, Y + 15); g.rotate({ '^': 0, '>': Math.PI / 2, 'v': Math.PI, '<': -Math.PI / 2 }[ch]); tile(g, 'spikes', -15, -15); g.restore();
      }
    }
    for (const [px, py, [n, h, f]] of props) fit(g, n, px, py + 1, h, false, f || '');
    return c;
  };

  // ---------- player ----------
  const LOOKS = {
    classic: ['beige', ''], ninja: ['purple', ''], knight: ['beige', 'grayscale(1) brightness(1.12) contrast(1.15)'],
    pirate: ['pink', 'hue-rotate(-22deg) saturate(1.5)'], astro: ['green', 'hue-rotate(58deg) saturate(1.1)'],
    robot: ['green', ''], gold: ['yellow', 'saturate(1.35) brightness(1.05)']
  };
  V.kLookOf = id => LOOKS[id] || LOOKS.classic;
  V.kPlayer = function (g, P, st, ctx) {
    const look = ctx.look || {}, gear = ctx.gear || {}, t = this.time;
    if (P.inv > 0 && Math.floor(t * 20) % 2) return true;
    const [col, filt] = LOOKS[look.id] || LOOKS.classic, run = P.ground && Math.abs(P.vx) > 20;
    const pose = !P.ground ? 'jump' : run ? (Math.floor(P.anim / Math.PI) % 2 ? 'walk_a' : 'walk_b') : 'idle';
    const n = 'character_' + col + '_' + pose, f = P.face < 0;
    const sq = !P.ground ? (P.vy < 0 ? 1.07 : 0.96) : 1, h = 33;
    g.save(); g.translate(P.x + 9, P.y + 27); g.scale(2 - sq, sq);
    if (P.ground) { g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(0, 0, 11, 2.6, 0, 0, TAU); g.fill(); }
    const w = fit(g, n, 0, 0, h, f, filt);
    g.scale(f ? -1 : 1, 1);
    const hy = -h * 0.66; // helmet centre
    const id = look.id;
    if (id === 'ninja') { g.fillStyle = look.acc; g.fillRect(-11, hy - 6, 22, 4); g.beginPath(); g.moveTo(-10, hy - 5); g.lineTo(-19, hy - 9 + Math.sin(t * 12) * 2); g.lineTo(-18, hy - 2 + Math.sin(t * 12) * 2); g.fill(); }
    if (id === 'knight') { g.fillStyle = look.acc; g.beginPath(); g.moveTo(-2, hy - 12); g.quadraticCurveTo(-12, hy - 22, -16, hy - 10); g.lineTo(-4, hy - 11); g.fill(); }
    if (id === 'pirate') { g.fillStyle = '#1b1414'; g.beginPath(); g.moveTo(-14, hy - 8); g.quadraticCurveTo(0, hy - 24, 14, hy - 8); g.quadraticCurveTo(0, hy - 13, -14, hy - 8); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, hy - 14, 2, 0, TAU); g.fill(); }
    if (id === 'robot') { g.strokeStyle = '#2f3b52'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, hy - 11); g.lineTo(0, hy - 17); g.stroke(); g.fillStyle = Math.sin(t * 6) > 0 ? look.acc : '#ff5a5a'; g.beginPath(); g.arc(0, hy - 18, 2.6, 0, TAU); g.fill(); }
    if (id === 'gold') { g.fillStyle = '#ffd23f'; g.strokeStyle = '#8a5a12'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-8, hy - 10); g.lineTo(-7, hy - 18); g.lineTo(-3, hy - 13); g.lineTo(0, hy - 20); g.lineTo(3, hy - 13); g.lineTo(7, hy - 18); g.lineTo(8, hy - 10); g.closePath(); g.fill(); g.stroke(); if (Math.random() < 0.1) this.burst(P.x + 9 + (Math.random() - 0.5) * 22, P.y + Math.random() * 26, 1, { col: '#fff3b0', s: 20, g: -20, life: 0.5, size: 2 }); }
    // boots
    if (gear.boots === 'spring') { g.strokeStyle = '#ffd23f'; g.lineWidth = 2; for (const bx of [-6, 6]) { g.beginPath(); g.moveTo(bx - 3, -1); g.lineTo(bx + 3, 1); g.lineTo(bx - 3, 3); g.stroke(); } }
    if (gear.boots === 'feather') { g.fillStyle = '#fff'; g.strokeStyle = '#2f3b52'; g.lineWidth = 1; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 8, -4); g.quadraticCurveTo(s * 16, -10, s * 15, -2); g.closePath(); g.fill(); g.stroke(); } }
    // blaster in the forward hand
    const wpn = gear.weapon, gc = wpn === 'laser' ? '#ff4fd8' : wpn === 'spread' ? '#ff8a2a' : '#5ad1ff', gy = -h * 0.36, gx = w * 0.28;
    g.fillStyle = '#2f3b52'; g.beginPath(); g.roundRect ? g.roundRect(gx - 3, gy - 3, wpn === 'spread' ? 14 : wpn === 'laser' ? 16 : 12, 6, 2) : g.rect(gx - 3, gy - 3, 12, 6); g.fill();
    g.fillStyle = gc; g.fillRect(gx, gy - 1.5, wpn === 'laser' ? 10 : 6, 2.5); g.fillStyle = '#2f3b52'; g.fillRect(gx - 2, gy + 2, 3, 4);
    if (P.flash > 0) { const mx = gx + (wpn === 'laser' ? 16 : 12); g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(mx, gy, 5, 0, TAU); g.fill(); g.fillStyle = gc; g.beginPath(); g.arc(mx, gy, 3, 0, TAU); g.fill(); }
    g.restore();
    if (P.shield) { g.strokeStyle = `rgba(127,216,255,${0.55 + Math.sin(t * 5) * 0.2})`; g.lineWidth = 2; g.beginPath(); g.arc(P.x + 9, P.y + 11, 21, 0, TAU); g.stroke(); g.fillStyle = 'rgba(127,216,255,.12)'; g.fill(); }
    return true;
  };

  // ---------- door ----------
  V.kDoor = function (g, st) {
    const D = st.door, X = D.x * T, Y = D.y * T - T, t = this.time, fresh = st.t - D.moved < 0.6 && D.moved > 0, locked = st.keys < st.needKey;
    g.save(); if (fresh) g.globalAlpha = 0.4 + 0.6 * ((st.t - D.moved) / 0.6);
    if (!locked) { const gl = g.createRadialGradient(X + 15, Y + 34, 4, X + 15, Y + 34, 48); gl.addColorStop(0, 'rgba(255,230,140,.55)'); gl.addColorStop(1, 'rgba(255,230,140,0)'); g.fillStyle = gl; g.fillRect(X - 34, Y - 18, 98, 100); }
    const k = locked ? 'door_closed' : 'door_open';
    tile(g, k + '_top', X - 1, Y, T + 2, T + 0.5); tile(g, k, X - 1, Y + T, T + 2, T);
    if (!locked) { g.fillStyle = 'rgba(255,240,170,.85)'; for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; g.fillRect(X + 15 + Math.cos(a) * 7, Y + 34 + Math.sin(a * 1.3) * 14, 2, 2); } }
    else { const b = Math.sin(t * 4) * 1.5; mid(g, 'lock_yellow', X + 15, Y - 8 + b, 18); }
    fit(g, 'sign_exit', X - 17, Y + 2 * T, 24, false);
    g.restore();
    return true;
  };

  // ---------- fluids ----------
  V.kFluids = function (g, st, R, layer) {
    const G = this.prep.G, t = this.time, wf = WATER[R.key] || '';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = G[y][x]; if (c !== 'W' && c !== 'L') continue;
      const X = x * T, Y = y * T, top = G[y - 1] && G[y - 1][x] !== c, base = c === 'W' ? 'water' : 'lava', f = c === 'W' ? wf : '';
      const topN = base + (Math.floor(t * 2.2 + x * 0.5) % 2 ? '_top' : '_top_low');
      if (layer === 'back') tile(g, top ? topN : base, X, Y, T + 0.4, T + 0.4, f);
      else if (top) {
        g.save(); g.globalAlpha = c === 'W' ? 0.5 : 0.85; tile(g, topN, X, Y, T + 0.4, T * 0.62, f); g.restore();
        if (c === 'L' && Math.random() < 0.02) this.burst(X + Math.random() * T, Y + 10, 2, { col: '#ffb02a', s: 90, life: 0.6, size: 3, a0: -Math.PI * 0.8, spread: Math.PI * 0.6 });
      }
    }
    if (st.lava && layer === 'front') {
      const ly = st.lava.y, gl = g.createLinearGradient(0, ly, 0, SH); gl.addColorStop(0, '#ffb02a'); gl.addColorStop(0.2, '#ff5a1f'); gl.addColorStop(1, '#8a1a08'); g.fillStyle = gl;
      g.beginPath(); g.moveTo(0, SH); for (let x = 0; x <= SW; x += 12) g.lineTo(x, ly + Math.sin(x / 30 + t * 2.5) * 4); g.lineTo(SW, SH); g.fill();
      g.strokeStyle = '#7a1a08'; g.lineWidth = 2.5; g.beginPath(); for (let x = 0; x <= SW; x += 12) g.lineTo(x, ly + Math.sin(x / 30 + t * 2.5) * 4); g.stroke();
      g.fillStyle = 'rgba(255,230,120,.8)'; for (let x = 0; x < SW; x += 70) { const bx = (x + t * 20) % SW; g.beginPath(); g.arc(bx, ly + 8 + Math.sin(t * 3 + x) * 3, 3, 0, TAU); g.fill(); }
      if (Math.random() < 0.3) this.burst(Math.random() * SW, ly, 1, { col: '#ffb02a', s: 120, life: 0.7, size: 3, a0: -Math.PI * 0.75, spread: Math.PI * 0.5 });
      const glow = g.createLinearGradient(0, ly - 80, 0, ly); glow.addColorStop(0, 'rgba(255,90,20,0)'); glow.addColorStop(1, 'rgba(255,90,20,.35)'); g.fillStyle = glow; g.fillRect(0, ly - 80, SW, 80);
    }
  };

  // ---------- entities ----------
  const ENEMY = {
    E: ['slime_spike', 'slime_block', 'slime_normal', 'slime_fire', 'slime_normal'],
    Z: ['ladybug', 'mouse', 'snail', 'ladybug', 'mouse']
  };
  const flip2 = (t, ph, sp) => (Math.floor(t * (sp || 6) + (ph || 0)) % 2 ? '_a' : '_b');
  V.kEnt = function (g, e, st, R) {
    const t = this.time, rk = R.key, set = TER[rk], tf = TF[rk];
    switch (e.type) {
      case 'o': { if (e.taken) return true; const c = Math.cos(t * 4 + e.x), y = e.y + Math.sin(t * 3 + e.x) * 2; g.save(); g.translate(e.x, y); g.scale(Math.max(0.18, Math.abs(c)), 1); mid(g, Math.abs(c) < 0.3 ? 'coin_gold_side' : 'coin_gold', 0, 0, 23); g.restore(); return true; }
      case 'y': { if (e.taken) return true; const y = e.y + Math.sin(t * 3 + e.x) * 3; g.fillStyle = 'rgba(255,220,90,.28)'; g.beginPath(); g.arc(e.x, y, 15, 0, TAU); g.fill(); mid(g, 'key_yellow', e.x, y, 15, Math.sin(t * 2) * 0.15); return true; }
      case 'c': { const n = (e.on ? 'flag_green' : 'flag_red') + flip2(t, e.x, 4); if (e.on) { g.fillStyle = 'rgba(125,255,138,.18)'; g.beginPath(); g.arc(e.x + 15, e.y + 6, 22, 0, TAU); g.fill(); } fit(g, n, e.x + 17, e.y + T, 40, false); return true; }
      case 'F': { if (e.state === 3) return true; g.save(); g.translate(e.x + 15 + (e.state === 1 ? (Math.random() - 0.5) * 3 : 0), e.y + 15); g.rotate(e.rot); tile(g, 'terrain_' + set + '_block', -15, -15, T, T, tf);
        g.strokeStyle = 'rgba(40,30,30,.55)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-6, -8); g.lineTo(-2, 0); g.lineTo(-7, 8); g.moveTo(6, -6); g.lineTo(3, 2); g.lineTo(8, 11); g.stroke(); g.restore(); return true; }
      case 'X': { if (e.state === 2) { g.strokeStyle = 'rgba(255,255,255,.3)'; g.setLineDash([4, 4]); g.strokeRect(e.x, e.y, e.w, e.h); g.setLineDash([]); return true; }
        g.save(); g.globalAlpha = e.state === 1 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 30)) : 1; for (let k = 0; k < e.w; k += T) tile(g, 'bridge', e.x + k, e.y - 1, T + 0.4, 16, 'hue-rotate(235deg) saturate(1.3) brightness(1.1)'); g.restore(); return true; }
      case 'a': { if (e.state === 3) return true; const jx = e.state === 1 ? (Math.random() - 0.5) * 3 : 0; tile(g, 'terrain_' + set + '_cloud_left', e.x + jx, e.y - 2, T + 0.4, 24, tf); tile(g, 'terrain_' + set + '_cloud_right', e.x + T + jx, e.y - 2, T, 24, tf);
        if (e.state === 1) { g.strokeStyle = 'rgba(40,30,30,.6)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(e.x + 30 + jx, e.y + 2); g.lineTo(e.x + 27 + jx, e.y + 10); g.lineTo(e.x + 32 + jx, e.y + 18); g.stroke(); } return true; }
      case 'm': case 'e': { for (let k = 0; k < e.w; k += T) tile(g, 'bridge', e.x + k, e.y - 1, T + 0.4, 16, 'grayscale(1) brightness(1.15)');
        if (e.type === 'e') { g.strokeStyle = 'rgba(40,40,50,.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(e.x + 6, e.y); g.lineTo(e.x + 6, e.y0 - e.range); g.moveTo(e.x + e.w - 6, e.y); g.lineTo(e.x + e.w - 6, e.y0 - e.range); g.stroke(); } return true; }
      case 'l': { const bob = Math.sin(t * 2 + e.ph) * 1.5; for (let k = 0; k < e.w; k += T) tile(g, 'bridge_logs', e.x + k, e.y - 1 + bob, T + 0.4, 13); return true; }
      case 'k': { if (e.state === 3) return true; g.save(); g.translate(e.x + 15 + (e.state === 1 ? (Math.random() - 0.5) * 2 : 0), e.y + 5); g.rotate(e.rot); tile(g, 'bridge', -15, -7, T, 16); g.restore();
        if (e.state < 2) { g.strokeStyle = '#d9c08a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(e.x, e.y - 8); g.lineTo(e.x + T, e.y - 8); g.moveTo(e.x + 15, e.y - 8); g.lineTo(e.x + 15, e.y); g.stroke(); } return true; }
      case 'h': { if (!e.up) return true; const u = Math.min(1, e.up); g.save(); g.beginPath(); g.rect(e.x, e.y + T - 17 * u, T, 17 * u); g.clip(); tile(g, 'spikes', e.x, e.y + (1 - u) * 17); g.restore(); return true; }
      case 'C': { const X = e.x, Y = e.y; if (e.state !== 0) { g.strokeStyle = '#3a3a44'; g.lineWidth = 2; g.beginPath(); g.moveTo(X + 15, e.y0); g.lineTo(X + 15, Y); g.stroke(); }
        const jx = e.state === 1 ? (Math.random() - 0.5) * 3 : 0; g.save(); g.translate(X + 15 + jx, Y + T + 6); g.rotate(Math.PI); tile(g, 'spikes', -15, -2, T, 10); g.restore();
        tile(g, e.state === 0 ? 'block_rest' : e.state === 2 ? 'block_fall' : 'block_idle', X + jx - 1, Y - 1, T + 2, T + 2); return true; }
      case 'S': case 'M': mid(g, 'saw', e.x, e.y, 36, t * 14); return true;
      case 'K': { g.strokeStyle = 'rgba(60,60,70,.4)'; g.lineWidth = 2; g.setLineDash([3, 5]); g.beginPath(); g.arc(e.cx, e.cy, e.r, 0, TAU); g.stroke(); g.setLineDash([]); g.strokeStyle = '#3a3a44'; g.lineWidth = 3; g.beginPath(); g.moveTo(e.cx, e.cy); g.lineTo(e.x, e.y); g.stroke(); g.fillStyle = '#4b5059'; g.beginPath(); g.arc(e.cx, e.cy, 6, 0, TAU); g.fill(); mid(g, 'saw', e.x, e.y, 28, t * 16); return true; }
      case 'H': { const bx = e.px + Math.sin(e.a) * e.L, by = e.py + Math.cos(e.a) * e.L, n = Math.max(1, Math.floor(e.L / 14));
        for (let k = 0; k < n; k++) { const q = (k + 0.5) / n; mid(g, 'chain', e.px + (bx - e.px) * q, e.py + (by - e.py) * q, 15, -e.a); }
        g.fillStyle = '#4b5059'; g.beginPath(); g.arc(e.px, e.py, 5, 0, TAU); g.fill(); mid(g, 'weight', bx, by + 2, 34, -e.a); return true; }
      case 'fb': mid(g, 'fireball', e.x, e.y, 20, t * 10, e.vx > 0); return true;
      case 'O': { if (e.state === 2) return true; const jx = e.state === 1 ? (Math.random() - 0.5) * 2 : 0, hot = e.state === 1 && Math.sin(t * 30) > 0;
        fit(g, hot ? 'bomb_active' : 'bomb', e.x + 12 + jx, e.y + e.h, 28, false); if (e.state === 1) this.burst(e.x + 7 + jx, e.y + 1, 1, { col: ['#ffd23f', '#fff'], s: 60, g: 100, life: 0.25, size: 2 }); return true; }
      case 'A': { if (e.gone) return true; g.save(); if (e.flash > 0) { g.filter = 'brightness(2)'; e.flash -= 1 / 60; } tile(g, e.hp < 2 ? 'block_plank' : 'block_planks', e.x, e.y); g.restore(); return true; }
      case 'p': { if (!e.solid) return true; tile(g, 'block_strong_empty', e.x, e.y); g.fillStyle = '#ffd23f'; g.strokeStyle = '#5a3a12'; g.lineWidth = 1; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(e.x + 15 + s * 9, e.y + 15); g.lineTo(e.x + 15 + s * 4, e.y + 10); g.lineTo(e.x + 15 + s * 4, e.y + 20); g.closePath(); g.fill(); g.stroke(); } return true; }
      case 'w': { for (let k = 0; k < e.h; k += T) tile(g, 'block_strong_danger', e.x, e.y + k); g.strokeStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.moveTo(e.x0, e.y + e.h + 1); g.lineTo(e.x0 + e.range + T, e.y + e.h + 1); g.stroke(); return true; }
      case 'T': if (!e.rev) return true; tile(g, 'block_exclamation_active', e.x, e.y); return true;
      case 'Y': { if (e.h < 1) return true; g.save(); g.beginPath(); g.rect(e.x - 1, e.y, T + 2, e.h); g.clip(); for (let k = 0; k < e.h + T; k += T) tile(g, 'terrain_' + set + (k === 0 ? '_vertical_top' : '_vertical_middle'), e.x, e.y + k, T, T + 0.4, tf); g.restore(); return true; }
    }
    if (V.MONSTER[e.type]) {
      if (e.dead) return true;
      const ri = this.ri; let n = null, h = 0, cx = e.x + e.w / 2, by = e.y + e.h, flip = false, rot = 0, centre = false, filt = '';
      switch (e.type) {
        case 'E': n = ENEMY.E[ri] + '_walk' + flip2(t, e.x * 0.05, 5); h = 22; flip = e.vx > 0; by += 1; break;
        case 'Z': n = ENEMY.Z[ri] + '_walk' + flip2(t, e.x * 0.05, 7); h = ENEMY.Z[ri] === 'mouse' ? 22 : 25; flip = e.vx > 0; by += 1; break;
        case 'R': n = 'bee' + flip2(t, e.ph, 14); h = 24; flip = Math.cos(t * 0.45 * e.sp + e.ph) >= 0; centre = true; break;
        case 'b': n = 'fly' + flip2(t, e.ph, 16); h = 22; flip = st.p.x > e.x; centre = true; break;
        case 'f': if (!e.out) return true; n = 'fish_' + (ri === 3 ? 'yellow' : 'blue') + '_swim' + flip2(t, e.ph, 8); h = 20; centre = true; rot = Math.PI / 2 * (e.y < e.y0 - 60 ? 1 : 0.6); filt = ri === 3 ? 'hue-rotate(-28deg) saturate(2.2)' : ''; break;
        default: return false; // ghost keeps its procedural art
      }
      g.save(); if (e.flash > 0) g.filter = 'brightness(3)';
      if (centre) mid(g, n, cx, e.y + e.h / 2, h, rot, flip, filt); else fit(g, n, cx, by, h, flip, filt);
      g.restore();
      if (e.type === 'Z') { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(e.x, e.y - 8, 22, 4); g.fillStyle = '#ff5a5a'; g.fillRect(e.x + 0.5, e.y - 7.5, 21 * e.hp / 3, 3); }
      return true;
    }
    return false;
  };

  // ---------- hook into the renderer ----------
  const RP = V.Renderer.prototype, on = () => S.ready;
  const oEnt = RP.ent, oPlayer = RP.player, oDoor = RP.door, oFluids = RP.fluids;
  RP.ent = function (g, e, st, R) { if (on() && V.kEnt.call(this, g, e, st, R)) return; oEnt.call(this, g, e, st, R); };
  RP.player = function (g, P, st, ctx) { if (on() && V.kPlayer.call(this, g, P, st, ctx)) return; oPlayer.call(this, g, P, st, ctx); };
  RP.door = function (g, st) { if (on() && V.kDoor.call(this, g, st)) return; oDoor.call(this, g, st); };
  RP.fluids = function (g, st, R, layer) { if (on()) V.kFluids.call(this, g, st, R, layer); else oFluids.call(this, g, st, R, layer); };
})(window.VR);
