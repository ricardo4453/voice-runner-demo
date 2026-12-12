/* Voice Runner demo: deterministic game simulation (fixed 1/60 s steps), entities, traps, shooting and a look-ahead bot. */
(function (V) {
  const { W, H, T } = V;
  const DT = 1 / 60;
  V.DT = DT;
  const SOLID = c => c === '#' || c === 'B' || c === 'N' || c === 'i';
  const at = (G, x, y) => (x < 0 || x >= W || y < 0) ? '#' : (y >= H ? '.' : G[y][x]);
  V.at = at; V.SOLID = SOLID;
  const ov = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const circRect = (r, cx, cy, rad) => { const nx = Math.max(r.x, Math.min(cx, r.x + r.w)), ny = Math.max(r.y, Math.min(cy, r.y + r.h)); return (nx - cx) ** 2 + (ny - cy) ** 2 < rad * rad; };
  V.ov = ov;
  const MONSTER = { E: 1, Z: 1, R: 1, b: 1, g: 1, f: 1 };
  const BLOCK = { p: 1, w: 1, q: 1, C: 1, Y: 1 };
  V.MONSTER = MONSTER;
  const SPD = { slow: 0.7, normal: 1, fast: 1.4 };

  // Build the static grid and the initial state for a level.
  V.prepare = function (level) {
    const G = level.rows.map(r => r.padEnd(W, '.').slice(0, W).split(''));
    while (G.length < H) G.push('.'.repeat(W).split(''));
    const P = level.props || {}, EP = P.ents || {};
    const ents = []; let spawn = [2, 13], door = { x: 30, y: 13 };
    const add = e => { e.i = ents.length; ents.push(e); return e; };
    const floorBelow = (x, y) => { for (let r = y; r < H; r++) { const c = G[r][x]; if (SOLID(c) || c === 'Q' || c === 'F') return r * T; } return H * T; };
    const solidAt = (x, y) => { const c = at(G, x, y); return SOLID(c) || c === 'Q'; };
    const beam = (x, y, dx) => { let n = 0; for (let c = x + dx; c >= 0 && c < W && !solidAt(c, y); c += dx) n++; return n; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = G[y][x], ep = EP[x + ',' + y] || {}, sp = SPD[ep.speed || 'normal'] || 1;
      const X = x * T, Y = y * T;
      let keep = false;
      switch (c) {
        case 'P': spawn = [x, y]; break;
        case 'D': door = { x, y }; break;
        case 'o': add({ type: 'o', x: X + 15, y: Y + 15, taken: false }); break;
        case 'F': add({ type: 'F', x: X, y: Y, w: T, h: T, solid: true, state: 0, t: 0, vy: 0, rot: 0, delay: ep.delay || 0.35 }); break;
        case 'X': add({ type: 'X', x: X, y: Y + 8, w: 2 * T, h: 14, solid: true, state: 0, t: 0, delay: ep.delay || 0.45 }); break;
        case 'h': add({ type: 'h', x: X, y: Y, up: 0, trig: (ep.trig || 1.6) * T }); break;
        case 'n': add({ type: 'n', x: X, y: Y, y0: Y, state: 0, t: 0, vy: 0, trig: (ep.trig || 2.2) * T }); break;
        case 'C': add({ type: 'C', x: X, y: Y, y0: Y, w: T, h: T, solid: true, state: 0, t: 0, vy: 0, dy: 0, trig: (ep.trig || 2.5) * T, sp }); break;
        case 'G': { const py = Y, L = floorBelow(x, y + 1) - py - 16; add({ type: 'G', px: X + 15, py, L, amp: 1.05, w: 1.8 * sp, ph: x * 0.9, a: 0 }); break; }
        case 'J': add({ type: 'J', x: X, y: Y, ph: x * 0.37, sp, mode: 0 }); break;
        case 'S': add({ type: 'S', x: X + 15, y: Y + T, x0: X + 15, amp: 0, ph: x * 0.7, sp }); break;
        case 'M': add({ type: 'M', x: X + 15, y: Y + T, x0: X + 15, amp: 2.5 * T, ph: x * 0.7, sp }); break;
        case 'm': add({ type: 'm', x: X, y: Y + 8, x0: X, y0: Y + 8, w: 3 * T, h: 14, range: (ep.range || 3) * T, per: 3.4 / sp, axis: 'x', solid: true, dx: 0, dy: 0, ph: 0 }); break;
        case 'e': add({ type: 'e', x: X, y: Y, x0: X, y0: Y, w: 3 * T, h: 14, range: (ep.range || 6) * T + 4, per: 5 / sp, axis: 'y', solid: true, dx: 0, dy: 0, ph: 0 }); break;
        case 'l': add({ type: 'l', x: X, y: Y + 10, x0: X, y0: Y + 10, w: 3 * T, h: 14, range: (ep.range || 4) * T, per: 4 / sp, axis: 'x', solid: true, dx: 0, dy: 0, ph: x * 0.4 }); break;
        case 'E': add({ type: 'E', x: X + 4, y: Y + T - 18, w: 22, h: 18, vx: 40 * sp, hp: 1, flash: 0, dead: false }); break;
        case 'Z': add({ type: 'Z', x: X + 4, y: Y + T - 26, w: 22, h: 26, vx: 55 * sp, hp: 3, flash: 0, dead: false }); break;
        case 'R': add({ type: 'R', x0: X + 15, y0: Y + 15, x: X + 3, y: Y + 8, w: 24, h: 14, hp: 1, sp, ph: x * 0.3, dive: 0, cd: 0, ty: 0, flash: 0, dead: false }); break;
        case 'b': add({ type: 'b', x: X + 5, y: Y + 8, w: 20, h: 14, hp: 1, sp, ph: x * 0.7, flash: 0, dead: false }); break;
        case 'g': add({ type: 'g', x: X + 4, y: Y + 2, w: 22, h: 26, hp: 2, sp, ph: x * 0.5, flash: 0, dead: false }); break;
        case 'f': add({ type: 'f', x: X + 5, y0: Y + 4, y: Y + 14, w: 20, h: 16, hp: 1, sp, ph: x * 0.53, out: false, flash: 0, dead: false }); break;
        case 'T': add({ type: 'T', x: X, y: Y, w: T, h: T, solid: false, rev: false }); break;
        case 'Y': add({ type: 'Y', x: X, y0: Y + T, y: Y + T, w: T, h: 0, maxH: 2.5 * T, trig: (ep.trig || 4) * T, state: 0, solid: true, dy: 0 }); break;
        // ---- obstacle catalog additions ----
        case 'H': { const py = Y, L = floorBelow(x, y + 1) - py - 20; add({ type: 'H', px: X + 15, py, L, amp: 1.1, w: 1.5 * sp, ph: x * 0.8 + 1.4, a: 0 }); break; }
        case 'K': add({ type: 'K', cx: X + 15, cy: Y + 15, r: 1.6 * T, w: 2.2 * sp, ph: x * 0.6, x: X + 15, y: Y + 15 }); break;
        case 'U': { const dir = ep.dir || (solidAt(x + 1, y) ? -1 : solidAt(x - 1, y) ? 1 : -1); add({ type: 'U', x: X, y: Y, dir, per: 2.4 / sp, off: 1.2 / sp, n: 0 }); break; }
        case 'O': add({ type: 'O', x: X + 3, y: Y + 4, w: 24, h: 26, solid: true, state: 0, t: 0, bt: -9 }); break;
        case 'A': add({ type: 'A', x: X, y: Y, w: T, h: T, solid: true, hp: 2, gone: false, flash: 0 }); break;
        case 'a': add({ type: 'a', x: X, y: Y + 8, x0: X, y0: Y + 8, w: 2 * T, h: 12, solid: true, state: 0, t: 0, vy: 0, dx: 0, dy: 0, delay: ep.delay || 0.45 }); break;
        case 'k': add({ type: 'k', x: X, y: Y, w: T, h: 10, solid: true, state: 0, t: 0, vy: 0, rot: 0, delay: ep.delay || 0.3 }); break;
        case 'p': add({ type: 'p', x: X, y: Y, w: T, h: T, solid: true, vy: 0, dx: 0, dy: 0 }); break;
        case 't': add({ type: 't', x: X, y: Y, per: 4.2 / sp, ph: x * 0.47, mode: 0 }); break;
        case 'z': { const dir = solidAt(x + 1, y) ? -1 : 1; add({ type: 'z', x: X, y: Y, dir, len: (beam(x, y, dir) + 0.5) * T, per: 3 / sp, ph: x * 0.31, mode: 0 }); break; }
        case 'I': add({ type: 'I', x: X, y: Y, len: floorBelow(x, y + 1) - Y, per: 2.6 / sp, ph: x * 0.53, mode: 0 }); break;
        case 'w': add({ type: 'w', x: X, y: Y + T - 3 * T, x0: X, y0: Y + T - 3 * T, w: T, h: 3 * T, range: (ep.range || 3) * T, per: 3.4 / sp, axis: 'x', solid: true, dx: 0, dy: 0, ph: 0 }); break;
        case 'q': add({ type: 'q', x: X + 4, y: Y + T - 3 * T, yc: Y + T - 3 * T, w: 22, h: 3 * T, per: 3.2 / sp, ph: x * 0.29, solid: true, dy: 0, o: 0 }); break;
        case 'y': add({ type: 'y', x: X + 15, y: Y + 15, taken: false }); break;
        case 'c': add({ type: 'c', x: X, y: Y, on: false }); break;
        case 'u': break;
        default: keep = true;
      }
      if (!keep) G[y][x] = '.';
    }
    const dm = (P.door || []).map(a => a.slice());
    const init = {
      t: 0, coins: 0, keys: 0, needKey: ents.filter(e => e.type === 'y').length, cp: null, won: false, dead: null, spawn,
      p: { x: spawn[0] * T + 6, y: (spawn[1] + 1) * T - 26, w: 18, h: 26, vx: 0, vy: 0, face: 1, ground: false, coy: 0, jbuf: 0, on: -1, cool: 0, flash: 0, inv: 0, shield: false, anim: 0 },
      ents, door: { x: door.x, y: door.y, moves: dm, mi: 0, moved: 0 },
      lava: P.lava ? { y0: P.lava.y0 * T, y1: P.lava.y1 * T, delay: P.lava.delay, dur: P.lava.dur, y: P.lava.y0 * T } : null
    };
    return { G, init, coinsTotal: ents.filter(e => e.type === 'o').length };
  };
  V.freshState = (prep, gear) => { const s = structuredClone(prep.init); s.p.shield = gear && gear.charm === 'shield'; return s; };
  // Checkpoints: restart at the flag, keeping coins, keys and door progress from that moment.
  V.applyCp = function (s, cp) {
    if (!cp) return s;
    s.p.x = cp.x; s.p.y = cp.y; s.coins = cp.coins; s.keys = cp.keys; s.cp = cp;
    for (const i of cp.taken) if (s.ents[i]) s.ents[i].taken = true;
    if (s.ents[cp.ci]) s.ents[cp.ci].on = true;
    Object.assign(s.door, { x: cp.door.x, y: cp.door.y, mi: cp.door.mi, moved: 0 });
    return s;
  };

  function solids(st, G, r) {
    const out = [];
    const x0 = Math.floor(r.x / T) - 1, x1 = Math.floor((r.x + r.w) / T) + 1, y0 = Math.floor(r.y / T) - 1, y1 = Math.floor((r.y + r.h) / T) + 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (SOLID(at(G, x, y))) out.push({ x: x * T, y: y * T, w: T, h: T, e: -1 });
    for (const e of st.ents) if (e.solid && e.w > 0 && e.h > 0.5) out.push({ x: e.x, y: e.y, w: e.w, h: e.h, e: e.i });
    return out;
  }
  const solidPt = (G, x, y) => SOLID(at(G, Math.floor(x / T), Math.floor(y / T)));
  V.solidPt = solidPt;

  const BOOM = 2.3 * T;
  const prop = e => (e.type === 'A' && !e.gone) || (e.type === 'O' && e.state === 0);
  function hitProp(st, e, C) {
    if (e.type === 'A') { e.hp--; e.flash = 0.12; if (e.hp <= 0) { e.gone = true; e.solid = false; C.ev('break', e); } else C.ev('hit', e); }
    else if (e.type === 'O' && e.state === 0) { e.state = 1; e.t = 0.6; C.ev('fuse', e); }
  }
  function damage(st, en, dmg, C) {
    if (prop(en)) return hitProp(st, en, C);
    if (en.dead) return;
    en.hp -= dmg; en.flash = 0.12;
    if (en.hp <= 0) { en.dead = true; C.ev('kill', en); st.ents.push({ type: 'o', x: en.x + en.w / 2, y: en.y + en.h / 2 - 6, taken: false, tmp: true, drop: 1, i: -1 }); }
    else C.ev('hit', en);
  }
  const alive = e => MONSTER[e.type] && !e.dead && (e.type !== 'f' || e.out);

  // Auto-aim: nearest live monster in front, inside a wide cone.
  function target(st, ox, oy, face) {
    let best = null, bd = 1e9;
    for (const e of st.ents) if (alive(e) || prop(e)) {
      const dx = e.x + e.w / 2 - ox, dy = e.y + e.h / 2 - oy, d = Math.hypot(dx, dy);
      if (e.type === 'O' && d < BOOM + 22) continue; // never shoot a barrel from inside its blast
      if (e.type === 'A' && Math.abs(dy) > 40) continue;
      if (dx * face > 0 && d < 330 && Math.abs(dy) < Math.abs(dx) * 1.4 + 20 && d < bd) { bd = d; best = e; }
    }
    return best;
  }
  V.target = target;
  function shoot(st, G, C) {
    const P = st.p, wpn = C.gear.weapon, ox = P.x + 9 + P.face * 14, oy = P.y + 15;
    if (wpn === 'laser') {
      P.cool = 0.7; let x1 = ox;
      for (let d = 0; d < 540; d += 5) { const x = ox + P.face * d; if (solidPt(G, x, oy)) break; x1 = x; }
      const seg = { x: Math.min(ox, x1), y: oy - 6, w: Math.abs(x1 - ox), h: 12 };
      for (const e of st.ents) if ((alive(e) || prop(e)) && ov(seg, e)) damage(st, e, 2, C);
      C.ev('laser', { x0: ox, x1, y: oy });
    } else {
      let ang = P.face > 0 ? 0 : Math.PI;
      if (C.aim) { const tg = target(st, ox, oy, P.face); if (tg) ang = Math.atan2(tg.y + tg.h / 2 - oy, tg.x + tg.w / 2 - ox); }
      const shots = wpn === 'spread' ? [-0.25, 0, 0.25] : [0];
      P.cool = wpn === 'spread' ? 0.5 : 0.28;
      for (const da of shots) st.ents.push({ type: 'bul', x: ox, y: oy, vx: Math.cos(ang + da) * 600, vy: Math.sin(ang + da) * 600, life: 0.8, dmg: 1, tmp: true, i: -1 });
      C.ev('shoot', { x: ox, y: oy, face: P.face });
    }
    P.flash = 0.08;
  }

  const UPD = {
    F(e, st, C, dt) {
      if (e.state === 0 && st.p.on === e.i) { e.state = 1; e.t = 0; C.ev('crack', e); }
      else if (e.state === 1) { e.t += dt; if (e.t > e.delay / C.k) { e.state = 2; e.solid = false; C.ev('collapse', e); } }
      else if (e.state === 2) { e.vy += 1800 * dt; e.y += e.vy * dt; e.rot += dt * 3; if (e.y > H * T + 60) e.state = 3; }
    },
    X(e, st, C, dt) {
      if (e.state === 0 && st.p.on === e.i) { e.state = 1; e.t = 0; C.ev('crack', e); }
      else if (e.state === 1) { e.t += dt; if (e.t > e.delay / C.k) { e.state = 2; e.solid = false; e.t = 0; } }
      else if (e.state === 2) { e.t += dt; if (e.t > 2.2) { e.state = 0; e.solid = true; } }
    },
    h(e, st, C, dt) {
      const P = st.p;
      if (!e.up && Math.abs(P.x + 9 - (e.x + 15)) < e.trig && Math.abs(P.y + P.h - (e.y + T)) < T * 1.2) { e.up = 0.001; C.ev('spike', e); }
      if (e.up > 0 && e.up < 1) e.up = Math.min(1, e.up + dt * 12);
    },
    n(e, st, C, dt) {
      const P = st.p;
      if (e.state === 0 && Math.abs(P.x + 9 - (e.x + 15)) < e.trig && P.y > e.y) { e.state = 1; e.t = 0; C.ev('icicle', e); }
      else if (e.state === 1) { e.t += dt; if (e.t > 0.12 / C.k) e.state = 2; }
      else if (e.state === 2) {
        e.vy += 2400 * dt; e.y += e.vy * dt;
        if (solidPt(C.G, e.x + 15, e.y + 26)) { e.state = 3; C.ev('shatter', e); }
        if (e.y > H * T) e.state = 3;
      }
    },
    C(e, st, C, dt) {
      const P = st.p; e.dy = 0;
      if (e.state === 0) { if (P.x + P.w > e.x - e.trig && P.x < e.x + T + 6 && P.y > e.y) { e.state = 1; e.t = 0; C.ev('rumble', e); } }
      else if (e.state === 1) { e.t += dt; if (e.t > 0.3 / C.k) { e.state = 2; e.solid = false; e.vy = 0; } }
      else if (e.state === 2) {
        e.vy += 3000 * e.sp * dt; e.y += e.vy * dt;
        const row = Math.floor((e.y + T) / T), col = Math.floor((e.x + 15) / T);
        if (SOLID(at(C.G, col, row))) { e.y = row * T - T; e.state = 3; e.t = 0; e.solid = true; C.ev('thud', e); }
        if (e.y > H * T) { e.state = 3; e.t = 0; }
      } else if (e.state === 3) { e.t += dt; if (e.t > 1.2) e.state = 4; }
      else if (e.state === 4) { const ny = Math.max(e.y0, e.y - 70 * dt); e.dy = ny - e.y; e.y = ny; if (ny <= e.y0) e.state = 0; }
    },
    G(e, st, C) { e.a = e.amp * Math.sin(st.t * e.w * C.k + e.ph); },
    J(e, st, C) { const c = (st.t * C.k * e.sp + e.ph) % 2.6; const m = c < 1.25 ? 0 : c < 1.6 ? 1 : 2; if (m === 2 && e.mode !== 2) C.ev('fire', e); e.mode = m; },
    M(e, st, C) { e.x = e.x0 + Math.sin(st.t * 1.6 * C.k * e.sp + e.ph) * e.amp; },
    m: plat, e: plat, l: plat,
    E: walker, Z: walker,
    R(e, st, C, dt) {
      if (e.dead) return; const P = st.p; e.flash -= dt; e.cd -= dt;
      const cx = e.x0 + Math.sin(st.t * 0.45 * C.k * e.sp + e.ph) * 5 * T;
      if (e.dive <= 0 && e.cd <= 0 && Math.abs(P.x + 9 - cx) < 1.6 * T && P.y > e.y0) { e.dive = 1.3; e.ty = P.y + 13 - e.y0; }
      let dy = 0;
      if (e.dive > 0) { e.dive -= dt * C.k; dy = Math.sin(Math.PI * (1 - Math.max(0, e.dive) / 1.3)) * e.ty; if (e.dive <= 0) e.cd = 1.5; }
      e.x = cx - e.w / 2; e.y = e.y0 + Math.sin(st.t * 3 + e.ph) * 6 + dy - e.h / 2;
    },
    b(e, st, C, dt) {
      if (e.dead) return; const P = st.p; e.flash -= dt;
      const dx = P.x + 9 - (e.x + 10), dy = P.y + 10 - (e.y + 7), d = Math.hypot(dx, dy);
      if (d < 7 * T && d > 1) { const v = 55 * C.k * e.sp; e.x += dx / d * v * dt; e.y += dy / d * v * dt; }
    },
    g(e, st, C, dt) {
      if (e.dead) return; const P = st.p; e.flash -= dt;
      const dx = P.x + 9 - (e.x + 11), dy = P.y + 13 - (e.y + 13), d = Math.hypot(dx, dy);
      if (d < 14 * T && d > 1) { const v = 35 * C.k * e.sp; e.x += dx / d * v * dt; e.y += dy / d * v * dt; }
    },
    f(e, st, C, dt) {
      if (e.dead) return; e.flash -= dt;
      const c = (st.t * C.k * e.sp + e.ph) % 2.6, wasOut = e.out;
      e.out = c < 1.1; e.y = e.out ? e.y0 - Math.sin(Math.PI * c / 1.1) * 4 * T : e.y0 + 12;
      if (e.out && !wasOut) C.ev('splashup', e);
    },
    Y(e, st, C, dt) {
      const P = st.p; e.dy = 0;
      if (e.state === 0 && P.x + P.w > e.x - e.trig && P.x < e.x + T) { e.state = 1; C.ev('wall', e); }
      else if (e.state === 1) { const nh = Math.min(e.maxH, e.h + dt * e.maxH / 0.6 * C.k); e.dy = -(nh - e.h); e.h = nh; e.y = e.y0 - nh; if (nh >= e.maxH) e.state = 2; }
    },
    bul(e, st, C, dt) {
      e.x += e.vx * dt; e.y += e.vy * dt; e.life -= dt;
      if (solidPt(C.G, e.x, e.y)) { e.life = 0; C.ev('spark', e); return; }
      const r = { x: e.x - 4, y: e.y - 3, w: 8, h: 6 };
      for (const m of st.ents) {
        if ((alive(m) || prop(m)) && ov(r, m)) { damage(st, m, e.dmg, C); e.life = 0; C.ev('spark', e); return; }
        if (BLOCK[m.type] && m.solid && ov(r, m)) { e.life = 0; C.ev('spark', e); return; }
      }
    },
    // ---- obstacle catalog additions ----
    H(e, st, C) { e.a = e.amp * Math.sin(st.t * e.w * C.k + e.ph); },
    K(e, st, C) { const a = st.t * e.w * C.k + e.ph; e.x = e.cx + Math.cos(a) * e.r; e.y = e.cy + Math.sin(a) * e.r; },
    U(e, st, C) {
      const n = Math.floor((st.t * C.k + e.off) / e.per);
      if (n > e.n) { e.n = n; st.ents.push({ type: 'fb', x: e.x + 15 + e.dir * 14, y: e.y + 16, vx: e.dir * 150 * C.k, life: 9, tmp: true, i: -1 }); C.ev('cannon', e); }
    },
    fb(e, st, C, dt) { e.x += e.vx * dt; e.life -= dt; if (solidPt(C.G, e.x + Math.sign(e.vx) * 6, e.y)) { e.life = 0; C.ev('spark', e); return; } for (const m of st.ents) if ((m.type === 'A' && !m.gone || m.type === 'p' || m.type === 'O' && m.state < 2) && ov({ x: e.x - 6, y: e.y - 6, w: 12, h: 12 }, m)) { e.life = 0; C.ev('spark', e); if (m.type === 'O') hitProp(st, m, C); return; } },
    O(e, st, C, dt) {
      const P = st.p;
      if (e.state === 0 && ov({ x: P.x - 3, y: P.y, w: P.w + 6, h: P.h }, e)) { e.state = 1; e.t = 0; C.ev('fuse', e); }
      else if (e.state === 1) {
        e.t += dt;
        if (e.t > 0.9 / C.k) {
          e.state = 2; e.solid = false; e.bt = st.t; C.ev('boom', e);
          const cx = e.x + 12, cy = e.y + 13;
          for (const m of st.ents) {
            if (m === e) continue; const d = Math.hypot(m.x + (m.w || 0) / 2 - cx, m.y + (m.h || 0) / 2 - cy);
            if (d > BOOM + 10) continue;
            if (alive(m)) damage(st, m, 9, C);
            else if (m.type === 'A' && !m.gone) { m.hp = 0; m.gone = true; m.solid = false; C.ev('break', m); }
            else if (m.type === 'O' && m.state === 0) { m.state = 1; m.t = 0.9 / C.k - 0.18; }
          }
        }
      }
    },
    a(e, st, C, dt) {
      e.dx = 0; e.dy = 0;
      if (e.state === 0 && st.p.on === e.i) { e.state = 1; e.t = 0; C.ev('crack', e); }
      else if (e.state === 1) { e.t += dt; if (e.t > e.delay / C.k) { e.state = 2; e.vy = 0; C.ev('drop', e); } }
      else if (e.state === 2) { e.vy = Math.min(e.vy + 1400 * dt, 700); e.dy = e.vy * dt; e.y += e.dy; if (e.y > H * T + 40) { e.state = 3; e.t = 0; e.solid = false; } }
      else if (e.state === 3) { e.t += dt; if (e.t > 2.5 && !ov(st.p, { x: e.x0, y: e.y0, w: e.w, h: e.h })) { e.state = 0; e.y = e.y0; e.solid = true; e.vy = 0; } }
    },
    k(e, st, C, dt) {
      if (e.state === 0 && st.p.on === e.i) { e.state = 1; e.t = 0; C.ev('creak', e); }
      else if (e.state === 1) { e.t += dt; if (e.t > e.delay / C.k) { e.state = 2; e.solid = false; C.ev('snap', e); } }
      else if (e.state === 2) { e.vy += 1600 * dt; e.y += e.vy * dt; e.rot += dt * (e.x % 60 < 30 ? 4 : -4); if (e.y > H * T + 40) e.state = 3; }
    },
    p(e, st, C, dt) {
      e.dx = 0; if (!e.solid) return;
      e.vy = Math.min(e.vy + 1800 * dt, 900);
      let ny = e.y + e.vy * dt; const r = { x: e.x + 1, y: ny, w: e.w - 2, h: e.h };
      let land = null; for (const s of solids(st, C.G, r)) if (s.e !== e.i && ov(r, s) && s.y >= e.y + e.h - 2) land = land === null ? s.y : Math.min(land, s.y);
      if (land !== null && e.vy >= 0) { if (e.vy > 300) C.ev('thud', e); ny = land - e.h; e.vy = 0; }
      e.dy = ny - e.y; e.y = ny; if (e.y > H * T + 40) e.solid = false;
    },
    t(e, st, C) { const c = (st.t * C.k + e.ph) % e.per, m = c < e.per * 0.42 ? 0 : c < e.per * 0.55 ? 1 : 2; if (m === 2 && e.mode !== 2) C.ev('gas', e); e.mode = m; },
    z(e, st, C) { const c = (st.t * C.k + e.ph) % e.per, m = c < 1.3 ? 0 : c < 1.8 ? 1 : 2; if (m === 2 && e.mode !== 2) C.ev('zap', e); e.mode = m; },
    I(e, st, C) { const c = (st.t * C.k + e.ph) % e.per, m = c < e.per * 0.38 ? 0 : c < e.per * 0.5 ? 1 : 2; if (m === 2 && e.mode !== 2) C.ev('zap', e); e.mode = m; },
    w: plat,
    q(e, st, C) {
      const c = (st.t * C.k + e.ph) % e.per, P = e.per;
      const o = c < P * 0.36 ? 0 : c < P * 0.46 ? (c - P * 0.36) / (P * 0.1) : c < P * 0.9 ? 1 : 1 - (c - P * 0.9) / (P * 0.1);
      const ny = e.yc - o * 3 * T; e.dy = ny - e.y; e.y = ny; e.o = o;
    },
    y() {},
    o(e, st, C, dt) {
      if (e.taken || C.gear.charm !== 'magnet') return;
      const P = st.p, dx = P.x + 9 - e.x, dy = P.y + 13 - e.y, d = Math.hypot(dx, dy);
      if (d < 100 && d > 1) { e.x += dx / d * 240 * dt; e.y += dy / d * 240 * dt; }
    }
  };
  function plat(e, st, C) {
    const f = (1 - Math.cos(st.t * Math.PI * 2 / e.per * C.k + e.ph)) / 2;
    if (e.axis === 'x') { const nx = e.x0 + f * e.range; e.dx = nx - e.x; e.dy = 0; e.x = nx; }
    else { const ny = e.y0 - f * e.range; e.dy = ny - e.y; e.dx = 0; e.y = ny; }
  }
  function walker(e, st, C, dt) {
    if (e.dead) return; e.flash -= dt;
    const nx = e.x + e.vx * C.k * dt, front = e.vx > 0 ? nx + e.w : nx;
    const wall = solidPt(C.G, front, e.y + e.h / 2), ground = solidPt(C.G, front, e.y + e.h + 4);
    if (wall || !ground) e.vx = -e.vx; else e.x = nx;
  }

  function hazard(st, G, C) {
    const P = st.p, ins = C.inset, hb = { x: P.x + ins, y: P.y + ins, w: P.w - ins * 2, h: P.h - ins * 2 };
    const x0 = Math.floor(hb.x / T), x1 = Math.floor((hb.x + hb.w) / T), y0 = Math.floor(hb.y / T), y1 = Math.floor((hb.y + hb.h) / T);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = at(G, x, y), X = x * T, Y = y * T;
      if (c === '^' && ov(hb, { x: X + 5, y: Y + 14, w: 20, h: 16 })) return 'spike';
      if (c === 'v' && ov(hb, { x: X + 5, y: Y, w: 20, h: 16 })) return 'spike';
      if (c === '>' && ov(hb, { x: X, y: Y + 5, w: 16, h: 20 })) return 'spike';
      if (c === '<' && ov(hb, { x: X + 14, y: Y + 5, w: 16, h: 20 })) return 'spike';
      if (c === 'W' && ov(hb, { x: X, y: Y + 10, w: T, h: T - 10 })) return 'water';
      if (c === 'L' && ov(hb, { x: X, y: Y + 8, w: T, h: T - 8 })) return 'lava';
    }
    if (st.lava && P.y + P.h - 4 > st.lava.y) return 'lava';
    for (const e of st.ents) {
      switch (e.type) {
        case 'h': if (e.up > 0.6 && ov(hb, { x: e.x + 5, y: e.y + 12, w: 20, h: 18 })) return 'spike'; break;
        case 'n': if (e.state < 3 && ov(hb, { x: e.x + 9, y: e.y, w: 12, h: 24 })) return 'spike'; break;
        case 'C': if (e.state === 2 && ov(hb, { x: e.x + 2, y: e.y, w: T - 4, h: T })) return 'crush'; break;
        case 'G': { const bx = e.px + Math.sin(e.a) * e.L, by = e.py + Math.cos(e.a) * e.L; if (circRect(hb, bx, by, 18)) return 'blade'; break; }
        case 'J': if (e.mode === 2 && ov(hb, { x: e.x + 7, y: e.y + T - 3 * T, w: 16, h: 3 * T })) return 'fire'; break;
        case 'S': case 'M': if (circRect(hb, e.x, e.y, 16)) return 'saw'; break;
        case 'H': { const bx = e.px + Math.sin(e.a) * e.L, by = e.py + Math.cos(e.a) * e.L; if (circRect(hb, bx, by, 17)) return 'hammer'; break; }
        case 'K': if (circRect(hb, e.x, e.y, 13)) return 'blade'; break;
        case 'fb': if (circRect(hb, e.x, e.y, 8)) return 'fire'; break;
        case 'O': if (e.state === 2 && st.t - e.bt < 0.12 && Math.hypot(P.x + 9 - (e.x + 12), P.y + 13 - (e.y + 13)) < BOOM) return 'boom'; break;
        case 't': if (e.mode === 2 && ov(hb, { x: e.x + 3, y: e.y + T - 3 * T, w: T - 6, h: 3 * T })) return 'gas'; break;
        case 'z': if (e.mode === 2 && ov(hb, { x: e.dir > 0 ? e.x + 15 : e.x + 15 - e.len, y: e.y + 12, w: e.len, h: 6 })) return 'zap'; break;
        case 'I': if (e.mode === 2 && ov(hb, { x: e.x + 11, y: e.y + 6, w: 8, h: e.len - 6 })) return 'zap'; break;
        default: if (alive(e) && ov(hb, { x: e.x + 2, y: e.y + 2, w: e.w - 4, h: e.h - 4 })) return 'monster';
      }
    }
    if (P.y > H * T + 30) return 'fall';
    return null;
  }

  // One fixed step. inp = {dir:-1|0|1, jump:bool (pressed this step), shoot:bool}. C = context.
  V.step = function (st, inp, C) {
    if (st.dead || st.won) return;
    const G = C.G, P = st.p, dt = DT, k = C.k;
    st.t += dt;
    if (st.lava) { const L = st.lava, f = Math.max(0, Math.min(1, (st.t - L.delay) / L.dur)); L.y = L.y0 + (L.y1 - L.y0) * f; }
    for (const e of st.ents) { const u = UPD[e.type]; if (u) u(e, st, C, dt); }
    if (st.ents.length && st.ents[st.ents.length - 1].tmp) {
      let rm = false; for (const e of st.ents) if (e.tmp && (e.life <= 0 || e.taken)) { rm = true; break; }
      if (rm) st.ents = st.ents.filter(e => !(e.tmp && (e.life <= 0 || e.taken)));
    }
    if (P.on >= 0) { const e = st.ents[P.on]; if (e && e.solid) { P.x += e.dx || 0; P.y += e.dy || 0; } }
    // Moving walls push the hero; closing gates and walls that squeeze the hero into a wall crush.
    for (const e of st.ents) {
      if ((e.type !== 'w' && e.type !== 'q') || !ov(P, e)) continue;
      if (e.type === 'q') { if (e.dy > 0) { st.dead = 'crush'; C.ev('die', { cause: 'crush' }); return; } P.y = e.y + e.h; continue; }
      P.x = e.dx > 0 ? e.x + e.w : e.dx < 0 ? e.x - P.w : (P.x + 9 < e.x + e.w / 2 ? e.x - P.w : e.x + e.w);
      const r = { x: P.x + 2, y: P.y + 2, w: P.w - 4, h: P.h - 4 };
      if (solids(st, G, r).some(s => s.e !== e.i && ov(r, s))) { st.dead = 'crush'; C.ev('die', { cause: 'crush' }); return; }
    }
    const dir = inp.dir || 0; if (dir) P.face = dir;
    // Floor surface: ice slides, slime sticks.
    const fy = Math.floor((P.y + P.h + 1) / T), fxs = [Math.floor((P.x + 2) / T), Math.floor((P.x + P.w - 2) / T)];
    const icy = P.ground && fxs.some(x => at(G, x, fy) === 'i');
    const sticky = fxs.some(x => at(G, x, Math.floor((P.y + P.h - 3) / T)) === 'j');
    P.vx += (dir * (sticky ? 70 : 190) - P.vx) * Math.min(1, dt * (icy ? 1.7 : 14));
    const feather = C.gear.boots === 'feather';
    P.vy = Math.min(P.vy + (feather && P.vy > 0 ? 1050 : 1800) * dt, feather ? 330 : 900);
    if (inp.jump) P.jbuf = C.jb;
    P.jbuf -= dt; P.coy -= dt; P.cool -= dt; P.flash -= dt; P.inv -= dt;
    if (P.jbuf > 0 && P.coy > 0) { P.vy = (C.gear.boots === 'spring' ? -690 : -620) * (sticky ? 0.62 : 1); P.coy = 0; P.jbuf = 0; C.ev(sticky ? 'squelch' : 'jump', P); }
    if (inp.shoot && P.cool <= 0) shoot(st, G, C);
    // X axis
    P.x += P.vx * dt;
    const rx = { x: P.x, y: P.y + 1, w: P.w, h: P.h - 2 };
    for (const s of solids(st, G, rx)) if (ov(rx, s)) {
      const pb = s.e >= 0 && st.ents[s.e].type === 'p' ? st.ents[s.e] : null;
      if (pb && P.vx !== 0 && P.ground && Math.abs(pb.vy) < 1) {
        // Push block: slide it along if the space beyond is free.
        const dx = P.vx > 0 ? P.x + P.w - pb.x : P.x - (pb.x + pb.w), nr = { x: pb.x + dx, y: pb.y, w: pb.w, h: pb.h - 1 };
        if (!solids(st, G, nr).some(o => o.e !== pb.i && ov(nr, o))) { pb.x += dx; pb.dx = dx; P.vx = Math.max(-100, Math.min(100, P.vx)); if (!st.pushT || st.t - st.pushT > 0.3) { st.pushT = st.t; C.ev('push', pb); } continue; }
      }
      if (P.vx > 0) P.x = s.x - P.w; else if (P.vx < 0) P.x = s.x + s.w;
      else P.x = (P.x + 9 < s.x + s.w / 2) ? s.x - P.w : s.x + s.w;
      P.vx = 0; rx.x = P.x;
    }
    // Y axis
    const prevVy = P.vy; P.y += P.vy * dt; P.ground = false; P.on = -1;
    if (P.vy < 0) for (const e of st.ents) if (e.type === 'T' && !e.rev && ov(P, e)) { e.rev = true; e.solid = true; C.ev('troll', e); }
    for (const s of solids(st, G, P)) if (ov(P, s)) {
      if (P.vy > 0 || (P.vy === 0 && P.y + P.h / 2 < s.y + s.h / 2)) { P.y = s.y - P.h; P.ground = true; P.coy = C.coy; P.on = s.e; P.vy = 0; }
      else { P.y = s.y + s.h; P.vy = 0; }
    }
    if (P.ground && prevVy > 420) C.ev('land', { x: P.x + 9, y: P.y + P.h, v: prevVy });
    if (P.ground) {
      const gy = Math.floor((P.y + P.h + 1) / T);
      if ([Math.floor((P.x + 1) / T), Math.floor((P.x + P.w - 1) / T)].some(x => at(G, x, gy) === 'B')) { P.vy = C.gear.boots === 'spring' ? -960 : -900; P.ground = false; P.coy = 0; C.ev('spring', P); }
    }
    if (Math.abs(P.vx) > 20 && P.ground) P.anim += dt * Math.abs(P.vx) / 20;
    // hazards
    const hz = hazard(st, G, C);
    if (hz) {
      const soft = hz !== 'fall' && hz !== 'lava' && hz !== 'water' && hz !== 'crush';
      if (soft && P.inv > 0) { /* invulnerable */ }
      else if (soft && P.shield) { P.shield = false; P.inv = 1.0; P.vy = -420; C.ev('shield', P); }
      else { st.dead = hz; C.ev('die', { cause: hz }); return; }
    }
    // coins
    for (const e of st.ents) {
      if (e.type === 'o' && !e.taken && Math.abs(P.x + 9 - e.x) < 16 && Math.abs(P.y + 13 - e.y) < 20) { e.taken = true; st.coins++; C.ev('coin', e); }
      else if (e.type === 'y' && !e.taken && Math.abs(P.x + 9 - e.x) < 18 && Math.abs(P.y + 13 - e.y) < 22) { e.taken = true; st.keys++; C.ev('key', e); }
      else if (e.type === 'c' && !e.on && ov(P, { x: e.x + 4, y: e.y - T, w: T - 8, h: 2 * T })) {
        e.on = true;
        st.cp = { x: e.x + 6, y: e.y + T - P.h, coins: st.coins, keys: st.keys, ci: e.i, taken: st.ents.filter(o => !o.tmp && (o.type === 'o' || o.type === 'y') && o.taken).map(o => o.i), door: { x: st.door.x, y: st.door.y, mi: st.door.mi } };
        C.ev('checkpoint', e);
      }
    }
    // door
    const D = st.door, dcx = D.x * T + 15, dcy = D.y * T;
    if (D.mi < D.moves.length && Math.hypot(P.x + 9 - dcx, P.y + 13 - dcy) < 3.2 * T) {
      const from = { x: D.x, y: D.y }; [D.x, D.y] = D.moves[D.mi++]; D.moved = st.t; C.ev('door', { from, to: { x: D.x, y: D.y } }); return;
    }
    if (ov(P, { x: D.x * T + 4, y: D.y * T - T + 6, w: T - 8, h: 2 * T - 6 })) {
      if (st.keys >= st.needKey) { st.won = true; C.ev('win', P); }
      else if (!st.lockT || st.t - st.lockT > 1.5) { st.lockT = st.t; C.ev('locked', D); }
    }
  };

  // Look-ahead bot: two-stage search. Stage 1 is a short move (12 steps), stage 2 the best follow-up (60 steps).
  // The search for the next segment runs a few simulations per frame while the current segment plays.
  const SEG = 12, TAIL = 60;
  const S1 = [
    (i, f) => ({ dir: f }), (i, f) => ({ dir: f, jump: i === 0 }), (i, f) => ({ dir: 0 }), (i, f) => ({ dir: 0, jump: i === 0 }),
    (i, f) => ({ dir: -f }), (i, f) => ({ dir: -f, jump: i === 0 }), (i, f) => ({ dir: f, shoot: i === 0 }), (i, f) => ({ dir: 0, shoot: i === 0 }),
    (i, f) => ({ dir: f, jump: i === 6 })
  ];
  const S2 = [(i, f) => ({ dir: f }), (i, f) => ({ dir: 0 }), (i, f) => ({ dir: 0, jump: i === 0 }), (i, f) => ({ dir: -f, jump: i === 0 }),
    (i, f) => ({ dir: i < 24 ? 0 : f }), (i, f) => ({ dir: i < 12 ? -f : f, jump: i === 12 }), (i, f) => ({ dir: i < 40 ? 0 : f, jump: i === 40 })];
  for (const j of [0, 4, 8, 12, 16, 20, 24, 28, 34, 40]) S2.push((i, f) => ({ dir: f, jump: i === j }));
  for (const j of [24, 30]) S2.push((i, f) => ({ dir: i < j ? 0 : f, jump: i === j }));
  for (const j of [10, 20]) S2.push((i, f) => ({ dir: f, jump: i === 0 || i === j }));
  function evalRun(s, mac, f, n, Cs, off, rec) {
    for (let i = 0; i < n; i++) {
      const inp = mac(i, f), P = s.p;
      if (!inp.shoot && P.cool <= 0 && target(s, P.x + 9 + P.face * 14, P.y + 15, inp.dir || P.face)) inp.shoot = true;
      if (rec) rec.push(inp);
      V.step(s, inp, Cs);
      if (s.won) return 1e6 - (off + i) * 10;
      if (s.dead) return -1e6 + (off + i) * 10;
    }
    return null;
  }
  // Goal: the nearest key while the door is locked, otherwise the door.
  const goal = s => {
    if (s.keys < s.needKey) { let b = null, bd = 1e9; for (const e of s.ents) if (e.type === 'y' && !e.taken) { const d = Math.abs(e.x - s.p.x - 9) + Math.abs(e.y - s.p.y - 13); if (d < bd) { bd = d; b = e; } } if (b) return { x: b.x, y: b.y }; }
    return { x: s.door.x * T + 15, y: s.door.y * T };
  };
  V.goal = goal;
  const near = (s, t0) => { const P = s.p, g = goal(s); return -Math.hypot(g.x - (P.x + 9), g.y - (P.y + 13)) + s.coins * 6 + s.door.mi * 1500 + s.keys * 1500 - (s.door.moved > t0 ? (s.door.moved - t0) * 300 : 0); };
  function* search(st0, C) {
    const Cs = Object.assign({}, C, { ev: () => {}, sim: true });
    const f = (goal(st0).x >= st0.p.x + 9) ? 1 : -1;
    let best = -Infinity, bp = null;
    for (let a = 0; a < S1.length; a++) {
      const s1 = structuredClone(st0), rec = []; let sc = evalRun(s1, S1[a], f, SEG, Cs, 0, rec);
      if (sc === null) {
        sc = -Infinity;
        for (let b = 0; b < S2.length; b++) {
          const s2 = structuredClone(s1); let r = evalRun(s2, S2[b], f, TAIL, Cs, SEG);
          if (r === null) r = near(s2, st0.t);
          if (r > sc) sc = r;
          yield;
          if (sc > 5e5) break;
        }
        if (Math.abs(sc) < 5e5) sc += near(s1, st0.t) * 0.3;
      }
      sc -= a * 0.01; if (C.debug) C.debug(a, sc);
      if (sc > best) { best = sc; bp = rec; }
    }
    return bp;
  }
  V.search = search;
  V.Bot = function () { this.plan = []; this.job = null; this.ready = null; this.budget = 24; };
  V.Bot.prototype.finish = function () { let r; while (!(r = this.job.next()).done); this.job = null; return r.value; };
  V.Bot.prototype.next = function (st, C) {
    if (!this.plan.length) {
      if (this.ready) this.plan = this.ready;
      else if (this.job) this.plan = this.finish();
      else { this.job = search(st, C); this.plan = this.finish(); }
      this.ready = null;
      // Predict where this segment ends and search from there while it plays.
      const s = structuredClone(st), Cs = Object.assign({}, C, { ev: () => {}, sim: true });
      for (const q of this.plan) V.step(s, q, Cs);
      this.job = (s.dead || s.won) ? null : search(s, C);
    }
    const inp = this.plan.shift();
    if (this.job) for (let k = 0; k < this.budget; k++) { const r = this.job.next(); if (r.done) { this.ready = r.value; this.job = null; break; } }
    return inp;
  };
})(window.VR);
