/* Voice Runner demo: app (screens, game loop, input, voice control, narrator, audio, store, wardrobe, settings, editor) */
(function (V) {
  'use strict';
  const { W, H, T } = V, SW = W * T, SH = H * T;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const Q = new URLSearchParams(location.search);
  const today = () => new Date().toISOString().slice(0, 10);
  const TOUCH = matchMedia('(pointer: coarse)').matches;

  // ---------- save ----------
  const KEY = 'vr2-save';
  const DEF = { coins: 150, vip: false, creator: null, owned: ['classic', 'blaster', 'normal', 'none'], look: 'classic', gear: { weapon: 'blaster', boots: 'normal', charm: 'none' },
    best: {}, pct: {}, world: { likes: {}, cleared: {}, endlessBest: 0 }, daily: { last: '', streak: 0 }, myRooms: [], published: [], stats: { deaths: 0, kills: 0, clears: 0 },
    set: { control: 'standard', narrator: true, subs: true, sarcasm: 'evil', voiceURI: '', nvol: 1, music: 0.5, sfx: 0.8, diff: 'normal', aim: true, shake: true, touch: TOUCH } };
  let S;
  try { S = Object.assign(structuredClone(DEF), JSON.parse(localStorage.getItem(KEY) || '{}')); S.set = Object.assign(structuredClone(DEF.set), S.set); S.gear = Object.assign(structuredClone(DEF.gear), S.gear); } catch (e) { S = structuredClone(DEF); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const keyActive = () => S.creator && new Date(S.creator.until) > new Date();
  const look = () => { const o = V.OUTFITS.find(o => o.id === S.look) || V.OUTFITS[0]; return (o.vip && !S.vip) ? V.OUTFITS[0] : o; };

  // ---------- ui helpers ----------
  let toastT;
  function toast(m, ms) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms || 2400); }
  let screen = 'boot';
  function go(name) {
    $$('.screen').forEach(s => s.classList.toggle('on', s.id === name)); screen = name;
    $('#bgc').style.display = $('#scrim').style.display = (name === 'title' || name === 'map') ? '' : 'none';
    if (name !== 'game') stopVoice();
    const narr = $('#narr'); if (name === 'game') $('#stage').appendChild(narr); else if (name === 'title') { document.body.appendChild(narr); narr.style.position = 'fixed'; }
    if (name === 'game') narr.style.position = ''; narr.style.display = (name === 'game' || name === 'title') ? '' : 'none';
    if (name === 'title' || name === 'map') music.play(bg.ri); if (name === 'editor') music.stop();
    refreshCoins();
  }
  function open(id) { const m = $('#m-' + id) || $('#' + id); if (!m) return; if (OPEN[id]) OPEN[id](); m.classList.add('on'); sfx('open'); }
  function close(m) { m = typeof m === 'string' ? ($('#m-' + m) || $('#' + m)) : m; if (!m) return; m.classList.remove('on'); if (CLOSE[m.id]) CLOSE[m.id](); }
  const OPEN = {}, CLOSE = {};
  const anyModal = () => $$('.modal.on').length > 0;
  function refreshCoins() { $$('.coinsTxt').forEach(e => e.textContent = S.coins); $('#vipBadge').hidden = !S.vip; }
  function addCoins(n, why) { S.coins += n; save(); refreshCoins(); if (why) toast(why); }

  // ---------- audio ----------
  let AC = null, master, sfxBus, musBus;
  function audio() {
    if (AC) return AC; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    master = AC.createGain(); master.connect(AC.destination); sfxBus = AC.createGain(); sfxBus.connect(master); musBus = AC.createGain(); musBus.connect(master); vol(); return AC;
  }
  function vol() { if (!AC) return; sfxBus.gain.value = S.set.sfx; musBus.gain.value = S.set.music * 0.5; }
  function tone(f, d, type, v, f2, t0, bus) {
    if (!AC) return; const t = (t0 || AC.currentTime), o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v || 0.2, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + d + 0.02);
  }
  let NB = null;
  function noise(d, v, freq, type, t0, bus) {
    if (!AC) return; if (!NB) { NB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const a = NB.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    const t = t0 || AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = NB; f.type = type || 'lowpass'; f.frequency.value = freq || 2000; g.gain.setValueAtTime(v || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02);
  }
  const SFX = {
    click: () => tone(660, 0.06, 'triangle', 0.12, 880),
    jump: () => tone(300, 0.14, 'square', 0.1, 620),
    spring: () => tone(220, 0.3, 'square', 0.12, 1200),
    land: () => noise(0.08, 0.12, 500),
    coin: () => { tone(988, 0.07, 'square', 0.1); tone(1319, 0.18, 'square', 0.1, 0, AC.currentTime + 0.07); },
    shoot: () => { tone(900, 0.08, 'square', 0.08, 200); noise(0.05, 0.08, 3000, 'highpass'); },
    laser: () => tone(1600, 0.25, 'sawtooth', 0.1, 120),
    hit: () => tone(400, 0.06, 'square', 0.1, 200),
    kill: () => { noise(0.25, 0.25, 1500); tone(300, 0.25, 'square', 0.1, 60); },
    crack: () => noise(0.12, 0.2, 2500, 'bandpass'),
    collapse: () => { noise(0.4, 0.3, 600); tone(120, 0.3, 'sine', 0.2, 40); },
    rumble: () => noise(0.35, 0.15, 200),
    thud: () => { tone(90, 0.35, 'sine', 0.4, 30); noise(0.3, 0.3, 400); },
    spike: () => tone(1400, 0.08, 'square', 0.1, 600),
    icicle: () => tone(2000, 0.2, 'triangle', 0.08, 900),
    shatter: () => { noise(0.25, 0.2, 5000, 'highpass'); tone(2600, 0.1, 'triangle', 0.06, 1800); },
    fire: () => noise(0.9, 0.18, 900),
    splashup: () => noise(0.25, 0.12, 1500, 'bandpass'),
    wall: () => { tone(70, 0.6, 'sawtooth', 0.15, 50); noise(0.5, 0.2, 300); },
    troll: () => { tone(300, 0.12, 'square', 0.12, 150); tone(200, 0.2, 'square', 0.12, 100, AC.currentTime + 0.12); },
    shield: () => tone(500, 0.4, 'sine', 0.2, 1500),
    door: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'triangle', 0.12, 0, AC.currentTime + i * 0.06)),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.5 : 0.14, 'square', 0.1, 0, AC.currentTime + i * 0.11)),
    die: () => { tone(400, 0.5, 'square', 0.15, 60); noise(0.3, 0.25, 1000); },
    water: () => noise(0.6, 0.3, 1200, 'bandpass'),
    sizzle: () => noise(0.9, 0.2, 4000, 'highpass'),
    laugh: () => { const t = AC.currentTime; for (let i = 0; i < 5; i++) { const f = 300 - i * 25; tone(f, 0.11, 'sawtooth', 0.12, f * 0.75, t + i * 0.15); noise(0.08, 0.05, 1200, 'bandpass', t + i * 0.15); } },
    buy: () => [784, 988, 1319].forEach((f, i) => tone(f, 0.12, 'triangle', 0.14, 0, AC.currentTime + i * 0.07)),
    thunder: () => { noise(1.6, 0.35, 180); tone(50, 1.2, 'sine', 0.2, 30); },
    cannon: () => { tone(160, 0.18, 'square', 0.12, 60); noise(0.2, 0.15, 900); },
    fuse: () => noise(0.5, 0.08, 6000, 'highpass'),
    boom: () => { noise(1.1, 0.5, 300); tone(70, 0.9, 'sine', 0.45, 25); noise(0.4, 0.25, 2500, 'bandpass'); },
    break: () => { noise(0.25, 0.3, 1400, 'bandpass'); tone(200, 0.1, 'square', 0.08, 90); },
    snap: () => { noise(0.12, 0.3, 2200, 'bandpass'); tone(330, 0.12, 'triangle', 0.1, 120); },
    creak: () => tone(180, 0.25, 'sawtooth', 0.05, 140),
    drop: () => tone(260, 0.3, 'triangle', 0.1, 80),
    push: () => noise(0.25, 0.1, 350),
    gas: () => noise(1.2, 0.12, 700, 'bandpass'),
    zap: () => { tone(90, 0.35, 'sawtooth', 0.1, 120); noise(0.3, 0.12, 5000, 'highpass'); },
    squelch: () => tone(180, 0.15, 'sine', 0.15, 90),
    key: () => [880, 1175, 1568].forEach((f, i) => tone(f, 0.12, 'triangle', 0.13, 0, AC.currentTime + i * 0.07)),
    checkpoint: () => [523, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', 0.09, 0, AC.currentTime + i * 0.09)),
    locked: () => { tone(220, 0.1, 'square', 0.12); tone(180, 0.18, 'square', 0.12, 0, AC.currentTime + 0.12); }
  };
  SFX.open = SFX.click; SFX.bump = SFX.hit;
  // Kenney CC0 samples (www.kenney.nl). A sound that fails to load or decode keeps its synth version.
  const SMP = { click: ['click_002', 0.55], open: ['open_002', 0.5], close: ['close_002', 0.45], jump: ['sfx_jump', 0.4], spring: ['sfx_jump-high', 0.5], coin: ['sfx_coin', 0.45], key: ['sfx_gem', 0.6], door: ['sfx_magic', 0.6],
    hit: ['impactPunch_medium_000', 0.5], kill: ['sfx_disappear', 0.55], die: ['sfx_hurt', 0.75], shoot: ['laser4', 0.3], laser: ['laser1', 0.35], crack: ['impactMining_000', 0.5], collapse: ['impactMining_003', 0.75],
    thud: ['impactPlate_heavy_000', 0.85], shatter: ['impactGlass_heavy_000', 0.55], icicle: ['impactGlass_light_000', 0.5], break: ['impactWood_heavy_000', 0.75], snap: ['impactWood_light_002', 0.6], push: ['footstep_concrete_000', 0.45],
    land: ['footstep_grass_000', 0.28], creak: ['creak1', 0.5], spike: ['impactMetal_light_000', 0.45], wall: ['impactMetal_heavy_000', 0.7], troll: ['question_001', 0.6], locked: ['error_006', 0.6], checkpoint: ['confirmation_002', 0.6],
    buy: ['handleCoins', 0.75], shield: ['powerUp2', 0.5], cannon: ['impactPunch_heavy_000', 0.7], zap: ['zap1', 0.45], win: ['jingles_NES00', 0.55], bump: ['sfx_bump', 0.5] };
  const RAW = {}, BUF = {}; let decoded = false;
  function loadSamples() {
    if (!window.fetch || location.protocol === 'file:') return;
    const all = Object.values(SMP).map(([f]) => f).filter((f, i, a) => a.indexOf(f) === i);
    return Promise.race([Promise.all(all.map(f => fetch('assets/kenney/audio/' + f + '.ogg').then(r => r.ok ? r.arrayBuffer() : null).then(b => { if (b) RAW[f] = b; }).catch(() => { }))), new Promise(r => setTimeout(r, 4000))]);
  }
  function decodeSamples() {
    if (decoded || !AC) return; decoded = true;
    for (const f in RAW) { try { const p = AC.decodeAudioData(RAW[f].slice(0), b => { BUF[f] = b; }, () => { }); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
  }
  function sample(n) {
    const m = SMP[n]; if (!m || !BUF[m[0]]) return false;
    const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = BUF[m[0]]; s.playbackRate.value = n === 'win' ? 1 : 0.94 + Math.random() * 0.12; g.gain.value = m[1]; s.connect(g); g.connect(sfxBus); s.start(); return true;
  }
  function sfx(n) { if (!AC) return; decodeSamples(); try { if (sample(n)) { if (n === 'die' && SFX.die) noise(0.25, 0.18, 1000); return; } if (SFX[n]) SFX[n](); } catch (e) { } }

  // Region music: a small step sequencer (bass, arp and hats) scheduled ahead of time.
  const SONGS = [
    { bpm: 118, scale: [0, 2, 4, 7, 9], root: 57, bass: [0, 0, 3, 4], wave: 'triangle' },
    { bpm: 104, scale: [0, 1, 4, 5, 7, 8], root: 55, bass: [0, 1, 0, 5], wave: 'sawtooth' },
    { bpm: 92, scale: [0, 2, 3, 7, 9], root: 62, bass: [0, 3, 5, 3], wave: 'sine' },
    { bpm: 132, scale: [0, 1, 3, 6, 7], root: 45, bass: [0, 0, 1, 3], wave: 'sawtooth' },
    { bpm: 96, scale: [0, 2, 3, 6, 7, 8], root: 50, bass: [0, 5, 3, 1], wave: 'square' }
  ];
  const music = {
    on: -1, timer: null, step: 0, next: 0,
    play(i) {
      if (!AC || this.on === i) return; this.stop(); this.on = i; const s = SONGS[i]; this.step = 0; this.next = AC.currentTime + 0.1; const spb = 60 / s.bpm / 2;
      const mf = n => 440 * Math.pow(2, (n - 69) / 12);
      this.timer = setInterval(() => {
        while (this.next < AC.currentTime + 0.2) {
          const st = this.step, t = this.next, bar = Math.floor(st / 8) % 4;
          if (st % 4 === 0) tone(mf(s.root - 12 + s.scale[s.bass[bar] % s.scale.length]), spb * 3.5, s.wave, 0.16, 0, t, musBus);
          if (st % 2 === 0 || i === 3) { const n = s.root + s.scale[(st * 3 + bar * 2) % s.scale.length] + (st % 8 > 5 ? 12 : 0); tone(mf(n), spb * 0.9, 'square', 0.045, 0, t, musBus); }
          if (st % 2 === 1) noise(0.04, 0.05, 7000, 'highpass', t, musBus);
          if (st % 8 === 4 && i !== 2) noise(0.12, 0.09, 1800, 'bandpass', t, musBus);
          this.step++; this.next += spb;
        }
      }, 30);
    },
    stop() { clearInterval(this.timer); this.timer = null; this.on = -1; }
  };

  // ---------- narrator ----------
  const N = { speaking: false, until: 0, mood: 'sweet', last: 0, lastLine: '', mouth: 0, bubT: null };
  let voices = [];
  const loadVoices = () => { try { voices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); } catch (e) { } };
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  function pickVoice() { return voices.find(v => v.voiceURI === S.set.voiceURI) || voices.find(v => /female|zira|samantha|jenny|aria|google us/i.test(v.name)) || voices[0]; }
  function say(ev, opt) {
    opt = opt || {}; const now = performance.now();
    if (!opt.force && now - N.last < (opt.gap || 3800)) return false;
    let pool = V.LINES[ev]; if (!pool) return false;
    if (S.set.sarcasm === 'mild') pool = pool.filter(l => l[1] !== 'evil') .concat([]); if (!pool.length) pool = V.LINES[ev];
    let line = pick(pool); if (pool.length > 1 && line[0] === N.lastLine) line = pick(pool);
    sayText(line[0], line[1]); return true;
  }
  function sayText(text, mood) {
    N.last = performance.now(); N.lastLine = text; N.mood = mood;
    const b = $('#bub');
    if (S.set.subs) { b.innerHTML = '<small>NARRATOR</small>' + esc(text); b.classList.toggle('evil', mood === 'evil' || mood === 'laugh'); b.classList.add('on'); clearTimeout(N.bubT); N.bubT = setTimeout(() => b.classList.remove('on'), 1800 + text.length * 55); }
    if (mood === 'laugh') sfx('laugh');
    const est = 600 + text.length * 62; N.until = performance.now() + est; N.speaking = true;
    if (S.set.narrator && window.speechSynthesis && !Q.has('mute')) {
      try {
        speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text), m = V.MOODS[mood] || V.MOODS.sweet, v = pickVoice();
        if (v) u.voice = v; u.pitch = m.pitch; u.rate = m.rate; u.volume = S.set.nvol;
        u.onend = u.onerror = () => { N.speaking = false; N.until = performance.now() + 250; };
        setTimeout(() => speechSynthesis.speak(u), mood === 'laugh' ? 450 : 0);
      } catch (e) { }
    }
  }
  const narrBusy = () => N.speaking && performance.now() < N.until + 4000 || performance.now() < N.until;

  // Narrator face: a floating orb with eyes, brows and a talking mouth.
  const orbC = $('#orb'), og = orbC.getContext('2d');
  function drawOrb(t) {
    const g = og, w = 172, c = w / 2, talk = performance.now() < N.until, evil = N.mood === 'evil' || N.mood === 'laugh';
    g.clearRect(0, 0, w, w); const bob = Math.sin(t * 2) * 5, cy = c + bob;
    const glow = g.createRadialGradient(c, cy, 20, c, cy, 84); glow.addColorStop(0, evil ? 'rgba(255,60,90,.45)' : 'rgba(167,123,255,.45)'); glow.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = glow; g.fillRect(0, 0, w, w);
    g.fillStyle = evil ? '#b0203c' : '#7b4dff'; [[-1], [1]].forEach(([s]) => { g.beginPath(); g.moveTo(c + s * 26, cy - 40); g.lineTo(c + s * 40, cy - 70); g.lineTo(c + s * 44, cy - 32); g.fill(); });
    const body = g.createRadialGradient(c - 18, cy - 22, 8, c, cy, 58); body.addColorStop(0, evil ? '#ff8aa0' : '#d6c4ff'); body.addColorStop(0.6, evil ? '#e0344f' : '#9468ff'); body.addColorStop(1, evil ? '#7a0f22' : '#4b2aa8');
    g.fillStyle = body; g.beginPath(); g.arc(c, cy, 54, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(c - 20, cy - 28, 14, 8, -0.5, 0, Math.PI * 2); g.fill();
    const blink = (t % 4) < 0.12 ? 0.15 : 1, ex = Math.sin(t * 0.7) * 3;
    [[-1], [1]].forEach(([s]) => {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(c + s * 19, cy - 6, 12, 14 * blink, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = evil ? '#ff2a4a' : '#1b1430'; g.beginPath(); g.arc(c + s * 19 + ex, cy - 4, 6 * blink, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#1b1430'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath();
      if (evil) { g.moveTo(c + s * 8, cy - 18); g.lineTo(c + s * 30, cy - 28); } else { g.moveTo(c + s * 10, cy - 26 - Math.sin(t * 3) * 2); g.quadraticCurveTo(c + s * 19, cy - 32, c + s * 30, cy - 26); }
      g.stroke();
    });
    const mo = talk ? Math.abs(Math.sin(t * 16)) * 12 + 3 : 2;
    g.fillStyle = '#2a0b16'; g.beginPath();
    if (evil || N.mood === 'excited') { g.moveTo(c - 22, cy + 18); g.quadraticCurveTo(c, cy + 26 + mo * 1.4, c + 22, cy + 18); g.quadraticCurveTo(c, cy + 22, c - 22, cy + 18); }
    else g.ellipse(c, cy + 22, 13, mo / 1.5 + 2, 0, 0, Math.PI * 2);
    g.fill();
    if (evil) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(c - 12, cy + 20); g.lineTo(c - 8, cy + 27); g.lineTo(c - 4, cy + 21); g.moveTo(c + 4, cy + 21); g.lineTo(c + 8, cy + 27); g.lineTo(c + 12, cy + 20); g.fill(); }
  }

  // ---------- voice control ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const VO = { rec: null, on: false, dir: 0, words: {}, lastCmd: 0 };
  const CMDS = [[/\b(jump|jumped|jumping|up|hop)\b/, 'jump'], [/\b(left)\b/, 'left'], [/\b(right|write)\b/, 'right'], [/\b(stop|wait|halt|freeze)\b/, 'stop'], [/\b(go|run|forward|move)\b/, 'go'], [/\b(restart|reset|again|retry)\b/, 'restart'], [/\b(shoot|fire|bang|shot)\b/, 'shoot']];
  function startVoice() {
    if (S.set.control !== 'voice' || VO.on) return; setMic();
    if (!SR) { return; }
    try {
      const r = new SR(); r.lang = 'en-US'; r.continuous = true; r.interimResults = true; VO.rec = r; VO.words = {};
      r.onresult = e => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const words = e.results[i][0].transcript.toLowerCase().trim().split(/\s+/).filter(Boolean), done = VO.words[i] || 0;
          for (let k = done; k < words.length; k++) { if (narrBusy()) continue; for (const [re, c] of CMDS) if (re.test(words[k])) { command(c, 'voice', words[k]); break; } }
          VO.words[i] = words.length;
        }
      };
      r.onend = () => { VO.on = false; if (screen === 'game' && S.set.control === 'voice' && !G.paused) setTimeout(startVoice, 250); setMic(); };
      r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { VO.denied = true; toast('Microphone blocked. Use the command buttons to try voice control.', 3500); } };
      r.start(); VO.on = true; setMic();
    } catch (e) { VO.on = false; }
  }
  function stopVoice() { if (VO.rec) { try { VO.rec.onend = null; VO.rec.abort(); } catch (e) { } } VO.rec = null; VO.on = false; setMic(); }
  function setMic() {
    const d = $('#micDot'), t = $('#micTxt'), voice = S.set.control === 'voice';
    d.className = 'micdot' + (voice ? (narrBusy() ? ' mute' : VO.on ? ' on' : '') : '');
    t.textContent = voice ? (VO.on ? (narrBusy() ? 'Narrator talking' : 'Listening') : (SR && !VO.denied ? 'Voice' : 'Voice (buttons)')) : (G.bot ? 'AI' : TOUCH ? 'Touch' : 'Keys');
  }
  function command(c, src, word) {
    if (screen !== 'game' || G.paused || G.over) return;
    const h = $('#heard'); h.textContent = (src === 'voice' ? '🎤 ' : '') + '"' + (word || c) + '"'; h.classList.add('on'); clearTimeout(h._t); h._t = setTimeout(() => h.classList.remove('on'), 900);
    const chip = $(`.chip[data-c="${c}"]`); if (chip) { chip.classList.add('hit'); setTimeout(() => chip.classList.remove('hit'), 300); }
    if (G.bot) takeOver();
    switch (c) {
      case 'jump': IN.jumpQ = true; break;
      case 'left': VO.dir = -1; break;
      case 'right': VO.dir = 1; break;
      case 'stop': VO.dir = 0; break;
      case 'go': VO.dir = G.st ? G.st.p.face : 1; break;
      case 'restart': restart(); break;
      case 'shoot': IN.shootQ = 3; break;
    }
    G.idle = 0;
  }

  // ---------- background scene (title / map) ----------
  const bgc = $('#bgc'), bg = { R: new V.Renderer(bgc), ri: 0, t: 0, cycle: 0, tx: 0 };
  bg.R.ri = 0;
  function sizeBg() { const d = Math.min(2, devicePixelRatio || 1); bgc.width = innerWidth * d; bgc.height = innerHeight * d; }
  function drawBg(dt) {
    const g = bg.R.g, s = Math.max(bgc.width / SW, bgc.height / SH), ox = (bgc.width - SW * s) / 2, oy = (bgc.height - SH * s) / 2, R = V.REGIONS[bg.ri];
    bg.R.time += dt; bg.t += dt; bg.tx += dt;
    g.setTransform(s, 0, 0, s, ox, oy);
    const B = V.bgFor(bg.ri); g.drawImage(B.sky, 0, 0);
    const fake = { p: { x: 480 + Math.sin(bg.t * 0.15) * 300, y: 300 } };
    bg.R.ambient(g, dt, R, 'back', fake);
    B.layers.forEach((c, i) => g.drawImage(c, -80 - Math.sin(bg.t * 0.15) * [10, 30, 60][i], 0));
    bg.R.ambient(g, dt, R, 'mid', fake);
    if (V.SPR && V.SPR.ready) titleGround(g, R); else { g.fillStyle = R.tile.body; g.fillRect(-200, 470, SW + 400, 200); g.fillStyle = R.tile.top; g.fillRect(-200, 470, SW + 400, 10); }
    bg.R.particles(g, dt); bg.R.ambient(g, dt, R, 'front', fake);
    if (bg.R.lightning > 0) { g.fillStyle = `rgba(220,220,255,${bg.R.lightning})`; g.fillRect(0, 0, SW, SH); bg.R.lightning -= dt * 2.5; }
  }
  // Title and map backdrop: a strip of Kenney ground with the hero and a slime strolling across.
  const TGROUND = ['grass', 'sand', 'snow', 'stone', 'purple'], TSLIME = ['slime_spike', 'slime_block', 'slime_normal', 'slime_fire', 'slime_normal'], TFILT = ['', '', '', 'brightness(.72) sepia(.55) hue-rotate(-28deg) saturate(1.9)', ''];
  function titleGround(g, R) {
    const set = TGROUND[bg.ri], f = TFILT[bg.ri];
    for (let x = -210; x < SW + 210; x += T) { V.SPR.tile(g, 'terrain_' + set + '_block_top', x, 470, T + 0.5, T + 0.5, f); for (let y = 470 + T; y < SH + 140; y += T) V.SPR.tile(g, 'terrain_' + set + '_block_center', x, y, T + 0.5, T + 0.5, f); }
    if (screen !== 'title') return;
    const span = SW + 260, px = ((bg.t * 46 + 560) % span) - 130, step = Math.floor(bg.t * 7) % 2 ? 'walk_a' : 'walk_b', [col, lf] = V.kLookOf(look().id);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(px, 471, 13, 3, 0, 0, Math.PI * 2); g.fill();
    V.SPR.fit(g, 'character_' + col + '_' + step, px, 472, 40, false, lf);
    const sx = px - 120 - Math.sin(bg.t * 2) * 8; V.SPR.fit(g, TSLIME[bg.ri] + (Math.floor(bg.t * 5) % 2 ? '_walk_a' : '_walk_b'), sx, 472, 26, true);
  }
  function setBgRegion(i) { if (bg.ri === i) return; bg.ri = i; bg.R.ri = i; bg.R.amb = []; bg.R.parts = []; if (screen === 'title' || screen === 'map') music.play(i); }
  bg.R.onThunder = () => sfx('thunder');

  // ---------- title ----------
  const logoHTML = t => t.split(' ').map((w, wi) => `<span style="display:inline-block;white-space:nowrap">${[...w].map((ch, i) => `<span style="--i:${i + wi * 5}">${ch}</span>`).join('')}</span>`).join(' ');
  $('#bootLogo').innerHTML = $('#titleLogo').innerHTML = logoHTML('VOICE RUNNER');
  function toTitle() {
    go('title'); if (!toTitle.greeted) { toTitle.greeted = true; setTimeout(() => say('title', { force: true }), 700); }
    if (S.daily.last !== today() && !Q.has('demo') && !Q.has('nodaily')) setTimeout(() => { if (screen === 'title' && !anyModal()) open('daily'); }, 1500);
  }
  $('#tPlay').onclick = () => { sfx('click'); toMap(); };
  $('#tWatch').onclick = () => { sfx('click'); G.watch = true; play(V.LEVELS[0].id, { bot: true }); };
  $('#tCreate').onclick = () => { sfx('click'); openEditor(); };
  $('#tJoin').onclick = () => { open('world'); };
  $('#tDaily').onclick = () => open('daily');
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (o) { open(o.dataset.open); return; }
    const c = e.target.closest('[data-close]'); if (c) { sfx('click'); close(c.closest('.modal')); return; }
    const b = e.target.closest('[data-back]'); if (b) { sfx('click'); b.dataset.back === 'title' ? toTitle() : go(b.dataset.back); return; }
    const a = e.target.closest('[data-act]'); if (a) { sfx('click'); act(a.dataset.act); }
  });
  $$('.modal').forEach(m => m.addEventListener('pointerdown', e => { if (e.target === m && m.id !== 'ad' && m.id !== 'm-result') close(m); }));

  // ---------- level map ----------
  let mapRegion = 0; const thumbs = {};
  function thumb(L) { return thumbs[L.id] || (thumbs[L.id] = V.thumb(L, 320, 180)); }
  function toMap(ri) { if (ri != null) mapRegion = ri; go('map'); buildMap(); }
  function buildMap() {
    const R = V.REGIONS[mapRegion]; setBgRegion(mapRegion);
    $('#mapTitle').textContent = R.name; $('#mapBlurb').textContent = R.blurb;
    $('#mapRgn').innerHTML = `Region ${mapRegion + 1} of 5 · Difficulty <b>${'★'.repeat(R.lvl)}<i>${'★'.repeat(5 - R.lvl)}</i></b>`;
    $('#diffPill').innerHTML = '<svg class="icon"><use href="#i-skull"/></svg>' + V.DIFFS[S.set.diff].label;
    $('#mapTabs').innerHTML = V.REGIONS.map((r, i) => { const ls = V.LEVELS.filter(l => l.region === i), st = ls.reduce((a, l) => a + ((S.best[l.id] || {}).stars || 0), 0); return `<button class="tab ${i === mapRegion ? 'on' : ''}" data-r="${i}"><span class="dst" title="Region difficulty">${'★'.repeat(r.lvl)}<i>${'★'.repeat(5 - r.lvl)}</i></span>${i + 1}. ${esc(r.name)} <small>${st}/${ls.length * 3}</small></button>`; }).join('');
    const g = $('#mapGrid'); g.innerHTML = '';
    for (let k = 1; k <= 20; k++) {
      const id = mapRegion * 20 + k, L = V.levelById(id);
      if (L) {
        const b = S.best[id], el = document.createElement('button'); el.className = 'lvl'; el.style.setProperty('--i', k); el.dataset.id = id;
        el.appendChild(thumb(L)); el.insertAdjacentHTML('beforeend', `<span class="num">${id}</span><span class="df" style="color:${dcol(L.diff)}">${esc(L.diff)}</span><div class="cap"><b>${esc(L.name)}</b><span class="stars">${'★'.repeat(b ? b.stars : 0)}<span style="opacity:.25">${'★'.repeat(3 - (b ? b.stars : 0))}</span></span> <span class="mut" style="font-size:.72rem">${b ? b.time.toFixed(1) + 's' : 'New'}</span></div>`);
        g.appendChild(el);
      } else g.insertAdjacentHTML('beforeend', `<div class="lvl lock" style="--i:${k}"><span class="num">${id}</span><div><svg class="icon" style="width:24px;height:24px"><use href="#i-lock"/></svg><br>Full game</div></div>`);
    }
  }
  const dcol = d => ({ Easy: '#7dff8a', Normal: '#5ad1ff', Hard: '#ffb03d', 'Very hard': '#ff7a5a', 'Almost impossible': '#ff4d6a' })[d] || '#fff';
  $('#mapTabs').onclick = e => { const t = e.target.closest('.tab'); if (t) { sfx('click'); mapRegion = +t.dataset.r; buildMap(); } };
  $('#mapGrid').onclick = e => { const t = e.target.closest('.lvl[data-id]'); if (t) { sfx('click'); play(+t.dataset.id); } };
  $('#diffPill').onclick = () => { const ks = Object.keys(V.DIFFS); S.set.diff = ks[(ks.indexOf(S.set.diff) + 1) % ks.length]; save(); sfx('click'); buildMap(); toast('Difficulty: ' + V.DIFFS[S.set.diff].label + (S.set.diff === 'easy' ? ' (hidden traps are marked)' : '')); };

  // ---------- game ----------
  const cv = $('#cv'), R = new V.Renderer(cv);
  const G = { st: null, paused: false, over: false, bot: null, deaths: 0, time: 0, idle: 0, seen: new Set(), watch: false };
  const IN = { keys: {}, touch: {}, jumpQ: false, shootQ: 0 };
  function fitStage() {
    const s = Math.min(innerWidth / SW, innerHeight / SH), st = $('#stage');
    st.style.transform = `translate(${-SW * s / 2}px,${-SH * s / 2}px) scale(${s})`; G.scale = s;
    const d = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(SW * Math.max(1, s) * d); cv.height = Math.round(SH * Math.max(1, s) * d);
  }
  function play(id, opt) {
    opt = opt || {};
    const L = typeof id === 'object' ? id : V.levelById(id); if (!L) return;
    G.world = opt.world || null; if (!opt.keepEndless) G.endless = null; G.practice = false; G.psnaps = []; G.psT = 0; G.tryPct = 0; G.runOver = false;
    G.token = (G.token || 0) + 1; G.level = L; G.custom = !!opt.custom; G.ret = opt.ret || null; G.prep = V.prepare(L); G.deaths = 0; G.time = 0; G.over = false; G.paused = false; G.idle = 0; G.kills = 0; G.cp = null;
    R.setLevel(G.prep, L.region); setBgRegion(L.region);
    G.bot = opt.bot ? new V.Bot() : null; if (!opt.bot) G.watch = false;
    respawn(); go('game'); fitStage();
    $('#gName').textContent = (G.custom ? 'Custom: ' : G.world ? (G.endless ? 'Endless ' + (G.endless.cleared + 1) + ' · ' : 'Room World · ') : L.id + ' · ') + L.name;
    $('#gLivesP').hidden = !G.endless; $('#gPrac').hidden = true;
    $('#botFlag').hidden = !G.bot || Q.has('clean');
    $('#touch').hidden = !(S.set.touch && S.set.control === 'standard') || !!G.bot;
    $('#stage').classList.toggle('touchon', !$('#touch').hidden);
    buildChips(); $('#chips').hidden = S.set.control !== 'voice';
    if (G.world && L.creator) banner(L.name, 'By ' + L.creator + ' · ' + V.REGIONS[L.region].name + ' · ' + L.diff + (G.endless ? ' · Lives ' + G.endless.lives : ''));
    else banner(L.name, (G.custom ? 'Custom room' : 'Region ' + (L.region + 1) + ' of 5 · ' + V.REGIONS[L.region].name + ' · ' + L.diff) + ' · ' + V.DIFFS[S.set.diff].label);
    music.play(L.region);
    setTimeout(() => { if (screen === 'game') say(S.set.control === 'voice' && !G.voiceIntro ? 'voice' : 'start', { force: true }); G.voiceIntro = true; }, 900);
    startVoice(); setMic(); hud();
  }
  function ctxC() { return { G: G.prep.G, k: V.DIFFS[S.set.diff].k, gear: S.gear, coy: 0.1, jb: 0.12, inset: S.set.diff === 'easy' ? 4 : 3, aim: S.set.aim, ev: onEv }; }
  function respawn() { G.st = V.applyCp(V.freshState(G.prep, S.gear), G.cp); G.st.look = look(); G.C = ctxC(); G.seen = new Set(); G.deadT = 0; VO.dir = 0; if (G.bot) G.bot = new V.Bot(); R.setLevel(G.prep, G.level.region); }
  function restart() { if (G.st && !G.st.won) { respawn(); sfx('click'); } }
  function banner(h, p) { const b = $('#banner'); b.innerHTML = `<h2>${esc(h)}</h2>${p ? `<p>${esc(p)}</p>` : ''}`; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); b.style.opacity = 1; clearTimeout(b._t); b._t = setTimeout(() => { b.style.transition = 'opacity .5s'; b.style.opacity = 0; }, 1600); }
  function takeOver() { G.bot = null; G.watch = false; $('#botFlag').hidden = true; $('#touch').hidden = !(S.set.touch && S.set.control === 'standard'); $('#stage').classList.toggle('touchon', !$('#touch').hidden); toast('You have control'); setMic(); }
  $('#botFlag').onclick = takeOver;

  const DEATH_EV = { lava: 'lava', fire: 'lava', water: 'water', blade: 'blade', crush: 'crush', hammer: 'crush', monster: 'monster', boom: 'boom', zap: 'zap', gas: 'gas' };
  function onEv(type, d) {
    R.event(type, d, G.st);
    const snd = { jump: 'jump', spring: 'spring', land: 'land', coin: 'coin', shoot: 'shoot', laser: 'laser', hit: 'hit', kill: 'kill', crack: 'crack', collapse: 'collapse', rumble: 'rumble', thud: 'thud', spike: 'spike', icicle: 'icicle', shatter: 'shatter', fire: 'fire', splashup: 'splashup', wall: 'wall', troll: 'troll', shield: 'shield', door: 'door', win: 'win', cannon: 'cannon', fuse: 'fuse', boom: 'boom', break: 'break', snap: 'snap', creak: 'creak', drop: 'drop', push: 'push', gas: 'gas', zap: 'zap', squelch: 'squelch', key: 'key', checkpoint: 'checkpoint', locked: 'locked' }[type];
    if (snd && ((type !== 'fire' && type !== 'cannon' && type !== 'gas' && type !== 'zap') || near(d, 320)) && (type !== 'splashup' || near({ x: d.x, y: d.y0 }, 250))) sfx(snd);
    if (!S.set.shake) R.shake = 0;
    switch (type) {
      case 'die': {
        sfx(d.cause === 'water' ? 'water' : d.cause === 'lava' || d.cause === 'fire' ? 'sizzle' : 'die'); sfx('die');
        G.deaths++; S.stats.deaths++; G.deadT = G.practice ? 0.45 : 0.75;
        if (!G.custom && !G.bot && !G.practice) S.pct[G.level.id] = Math.max(S.pct[G.level.id] || 0, G.tryPct || 0);
        if (G.endless && !G.practice && !G.bot) { G.endless.lives--; if (G.endless.lives <= 0) { const tk = G.token; G.over = true; setTimeout(() => { if (tk === G.token) endEndless(); }, 1100); } }
        save();
        if (G.deaths % 5 === 0) say('streak', { force: true }); else if (DEATH_EV[d.cause] && Math.random() < 0.6) say(DEATH_EV[d.cause], { force: true }); else say('death', { force: true });
        if (navigator.vibrate && TOUCH) navigator.vibrate(60);
        break;
      }
      case 'door': say('door', { force: true }); break;
      case 'key': say('key', { force: true }); hud(); break;
      case 'locked': say('locked', { force: true }); break;
      case 'checkpoint': G.cp = G.st.cp; say('checkpoint', { gap: 3000 }); break;
      case 'kill': G.kills++; S.stats.kills++; if (Math.random() < 0.4) say('kill', { gap: 5000 }); break;
      case 'shield': say('shield', { force: true }); break;
      case 'win': winLevel(); break;
    }
  }
  const near = (d, r) => G.st && Math.hypot((d.x || 0) - G.st.p.x, (d.y || 0) - G.st.p.y) < r;
  const TRAPS = { h: 1, F: 1, X: 1, C: 1, n: 1, T: 1, Y: 1, G: 1, J: 1, M: 1, S: 1, H: 1, K: 1, U: 1, O: 1, I: 1, z: 1, t: 1, w: 1, q: 1, a: 1, k: 1, p: 1 };
  function watchNarr(dt) {
    const st = G.st; if (!st || st.dead || st.won) return; const P = st.p;
    G.idle += dt; if (G.idle > 9 && !G.bot) { G.idle = 0; say('idle'); }
    G.narrT = (G.narrT || 0) - dt; if (G.narrT > 0) return; G.narrT = 0.3;
    for (const e of st.ents) {
      if (!TRAPS[e.type] || G.seen.has(e.i)) continue;
      const ex = e.x != null ? e.x : e.px != null ? e.px : e.cx, dx = (ex - P.x) * P.face;
      if (dx > 40 && dx < 4.5 * T) { G.seen.add(e.i); if (Math.random() < 0.55) say('hTFOkap'.includes(e.type) ? 'danger' : 'encourage'); return; }
    }
    const G2 = G.prep.G, fx = Math.floor((P.x + 9 + P.face * 50) / T), fy = Math.floor((P.y + P.h + 4) / T);
    if (P.ground && fx > 0 && fx < W && !V.SOLID(V.at(G2, fx, fy)) && !G.seen.has('pit' + fx)) { G.seen.add('pit' + fx); if (Math.random() < 0.5) say('encourage'); }
  }
  function winLevel() {
    if (G.over) return; G.over = true; const st = G.st, L = G.level;
    banner('CLEARED!', st.t < 6 ? 'Speedy!' : ''); setTimeout(() => say('win', { force: true }), 300);
    const prac = G.practice, stars = prac ? 0 : G.deaths === 0 ? 3 : G.deaths <= 3 ? 2 : 1, coins = prac ? 0 : st.coins + (stars === 3 ? 10 : 0);
    G.result = { stars, coins, time: G.time, deaths: G.deaths, prac };
    if (!prac && !G.bot) { if (!G.custom) S.pct[L.id] = 100; if (G.world) S.world.cleared[L.id] = 1; }
    if (G.endless) G.endless.cleared++;
    if (!G.custom && !G.bot && !prac) { const b = S.best[L.id]; if (!b || stars > b.stars || G.time < b.time) S.best[L.id] = { stars: Math.max(stars, b ? b.stars : 0), time: Math.min(G.time, b ? b.time : 1e9) }; S.stats.clears++; }
    if (!G.bot && !prac) S.coins += coins; if (G.custom && ED.testing && !prac) { ED.cleared = true; }
    save();
    const tok = G.token;
    setTimeout(() => { if (tok !== G.token || screen !== 'game') return; if (!S.vip && !G.custom && !G.watch && !prac && (!G.endless || G.endless.cleared % 3 === 0)) showAd(showResult); else showResult(); }, 1500);
  }
  function showResult() {
    const r = G.result; $('#rTitle').textContent = r.prac ? 'Practice clear!' : G.endless ? 'Room ' + G.endless.cleared + ' cleared!' : G.custom ? 'Custom room cleared!' : 'Room cleared!';
    $('#rExtra').hidden = !(r.prac || G.endless); $('#rExtra').textContent = r.prac ? 'Practice runs give no stars or coins. Turn practice off in the pause menu to earn them.' : G.endless ? 'Endless Run · ' + G.endless.cleared + ' rooms · lives ' + G.endless.lives : '';
    const lr = G.world && G.level.creator; $('#rLikeRow').hidden = !lr; if (lr) likeBtn();
    $('#rStars').innerHTML = [0, 1, 2].map(i => `<i class="${i < r.stars ? '' : 'off'}" style="animation-delay:${0.15 + i * 0.18}s">★</i>`).join('');
    $('#rLine').textContent = '“' + pick(V.LINES.win)[0] + '”'; $('#rTime').textContent = r.time.toFixed(1); $('#rDeaths').textContent = r.deaths; $('#rCoins').textContent = G.bot ? '-' : '+' + r.coins;
    const nx = nextLevel(); $('#rNext').hidden = (G.custom || G.world) ? false : !nx; $('#rNext').innerHTML = G.custom ? 'Back to editor' : G.endless ? 'Next room<svg class="icon"><use href="#i-right"/></svg>' : G.world ? 'Room World' : 'Next<svg class="icon"><use href="#i-right"/></svg>';
    open('result'); refreshCoins(); [0, 1, 2].forEach(i => i < r.stars && setTimeout(() => tone(880 + i * 220, 0.15, 'triangle', 0.12), 200 + i * 180));
    const tk = G.token; if (G.watch) setTimeout(() => { if (tk === G.token && $('#m-result').classList.contains('on') && G.watch) { close('result'); const n = nextLevel() || V.LEVELS[0]; play(n.id, { bot: true }); G.watch = true; } }, 2600);
  }
  function nextLevel() { const i = V.LEVELS.indexOf(G.level); return i >= 0 ? V.LEVELS[i + 1] : null; }
  $('#rNext').onclick = () => { sfx('click'); close('result'); if (G.runOver) { startEndless(); return; } if (G.endless) { nextEndless(); return; } if (G.world) { G.token++; toTitle(); open('world'); return; } if (G.custom) { backToEditor(); return; } const n = nextLevel(); if (n) play(n.id); };
  function act(a) {
    switch (a) {
      case 'resume': close('pause'); G.paused = false; startVoice(); break;
      case 'restart': close('pause'); close('result'); G.paused = false; if (G.runOver) { startEndless(); break; } if (G.over) play(G.level, { custom: G.custom, world: G.world, keepEndless: !!G.endless }); else respawn(); break;
      case 'bot': close('pause'); G.paused = false; G.practice = false; $('#gPrac').hidden = true; G.bot = new V.Bot(); $('#botFlag').hidden = Q.has('clean'); $('#touch').hidden = true; respawn(); setMic(); break;
      case 'quit': close('pause'); close('result'); G.paused = true; G.token++; G.watch = false; speechSynthesis && speechSynthesis.cancel(); if (G.custom) backToEditor(); else if (G.world) { G.endless = null; toTitle(); open('world'); } else toMap(G.level.region); break;
      case 'practice': if (G.bot) takeOver(); G.practice = !G.practice; G.psnaps = []; G.psT = 0; $('#gPrac').hidden = !G.practice; pracLabel(); if (!G.practice) respawn(); toast(G.practice ? 'Practice mode: you go back to your last safe spot. No stars or coins.' : 'Practice mode off', 2600); break;
    }
  }
  function pracLabel() { $('#pracBtn').innerHTML = '<svg class="icon"><use href="#i-target"/></svg>Practice mode: ' + (G.practice ? 'on' : 'off'); $('#pracBtn').className = 'btn ' + (G.practice ? 'green' : 'gray'); }
  function restorePractice() { let m = G.psnaps[G.psnaps.length - 1]; if (G.st.t - m.t < 0.6 && G.psnaps.length > 1) { G.psnaps.pop(); m = G.psnaps[G.psnaps.length - 1]; } G.st = structuredClone(m.st); G.st.look = look(); G.psT = 0; VO.dir = 0; G.tryPct = 0; }
  function showAttempt() { const a = $('#attempt'), b = G.level && S.pct[G.level.id]; a.textContent = (G.practice ? 'Back to your safe spot' : 'Attempt ' + (G.deaths + 1)) + (b && !G.practice ? ' · best ' + b + '%' : ''); a.classList.remove('show'); void a.offsetWidth; a.classList.add('show'); }
  // ---------- Room World (community rooms) and Endless Run ----------
  let wSort = 'pop';
  const kfmt = n => n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : '' + n;
  const likesOf = L => L.likes + (S.world.likes[L.id] ? 1 : 0);
  OPEN.world = () => drawWorld();
  function drawWorld() {
    const q = $('#wSearch').value.trim().toLowerCase();
    const list = V.COMMUNITY.filter(L => !q || (L.name + ' ' + L.creator + ' ' + L.tags.join(' ') + ' ' + V.REGIONS[L.region].name + ' ' + L.diff).toLowerCase().includes(q));
    list.sort(wSort === 'new' ? (a, b) => a.days - b.days : wSort === 'hard' ? (a, b) => a.clear - b.clear : wSort === 'liked' ? (a, b) => likesOf(b) - likesOf(a) : (a, b) => b.plays - a.plays);
    const g = $('#wGrid'); g.innerHTML = list.length ? '' : '<p class="mut">No rooms match that search.</p>';
    for (const L of list) {
      const el = document.createElement('div'); el.className = 'wcard'; el.appendChild(thumb(L));
      const R2 = V.REGIONS[L.region], liked = !!S.world.likes[L.id], done = !!S.world.cleared[L.id];
      el.insertAdjacentHTML('beforeend', `<div class="wb"><b>${esc(L.name)} ${done ? '<span class="done" title="You cleared this room">✓</span>' : ''}</b><small>by ${esc(L.creator)} · ${esc(R2.name)} · <span style="color:${dcol(L.diff)}">${esc(L.diff)}</span> · ${L.days ? L.days + 'd ago' : 'today'}</small>
        <div class="ws"><span title="Plays">▶ ${kfmt(L.plays)}</span><span title="Likes">♥ ${kfmt(likesOf(L))}</span><span title="Players who cleared it">✓ ${L.clear}% clear</span></div>
        <div class="tg">${L.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>
        <div class="wa"><button class="btn sm green" data-wp="${L.id}">Play</button><button class="btn sm gray lk ${liked ? 'on' : ''}" data-wl="${L.id}">♥ ${liked ? 'Liked' : 'Like'}</button></div></div>`);
      g.appendChild(el);
    }
    $('#wBest').textContent = S.world.endlessBest ? 'Best run: ' + S.world.endlessBest + ' rooms' : 'Clear as many rooms as you can.';
  }
  $('#wGrid').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; sfx('click');
    if (b.dataset.wp) { const L = V.COMMUNITY.find(l => l.id === b.dataset.wp); close('world'); play(L, { world: 'room' }); }
    if (b.dataset.wl) { const id = b.dataset.wl; S.world.likes[id] = !S.world.likes[id]; if (!S.world.likes[id]) delete S.world.likes[id]; save(); drawWorld(); }
  };
  $('#wSearch').oninput = () => drawWorld();
  $('#wSort').onclick = e => { const b = e.target.closest('button'); if (!b) return; sfx('click'); wSort = b.dataset.s; $$('#wSort button').forEach(x => x.classList.toggle('on', x === b)); drawWorld(); };
  function likeBtn() { const on = !!S.world.likes[G.level.id]; $('#rLike').textContent = on ? '♥ Liked' : '♥ Like this room'; $('#rLike').className = 'btn sm ' + (on ? 'red' : 'gray'); }
  $('#rLike').onclick = () => { const id = G.level.id; S.world.likes[id] = !S.world.likes[id]; if (!S.world.likes[id]) delete S.world.likes[id]; save(); likeBtn(); sfx('click'); };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const endlessPool = () => V.COMMUNITY.concat(V.LEVELS.filter(l => l.region < 3));
  function startEndless() { close('world'); close('result'); G.endless = { lives: 3, cleared: 0, order: shuffle(endlessPool()) }; nextEndless(); }
  function nextEndless() { const E = G.endless; if (!E.order.length) E.order = shuffle(endlessPool()); play(E.order.shift(), { world: 'endless', keepEndless: true }); }
  function endEndless() {
    const E = G.endless; G.runOver = true; const best = Math.max(S.world.endlessBest || 0, E.cleared), rec = E.cleared > (S.world.endlessBest || 0); S.world.endlessBest = best; save();
    $('#rTitle').textContent = 'Run over!'; $('#rStars').innerHTML = ''; $('#rLine').textContent = '“' + pick(V.LINES.streak)[0] + '”';
    $('#rTime').textContent = G.time.toFixed(1); $('#rDeaths').textContent = 3; $('#rCoins').textContent = '-';
    $('#rExtra').hidden = false; $('#rExtra').textContent = `You cleared ${E.cleared} room${E.cleared === 1 ? '' : 's'}. ${rec && E.cleared ? 'New best!' : 'Best: ' + best + '.'}`;
    $('#rLikeRow').hidden = true; $('#rNext').hidden = false; $('#rNext').innerHTML = 'Try again'; open('result');
  }
  $('#wEndless').onclick = () => { sfx('click'); startEndless(); };
  function pause() { if (screen !== 'game' || G.over || anyModal()) return; G.paused = true; stopVoice(); pracLabel(); $('#pauseInfo').textContent = `${G.level.name} · ${G.deaths} deaths · ${G.time.toFixed(1)} s`; open('pause'); }
  $('#gPause').onclick = pause;
  function hud() {
    $('#gDeaths').textContent = G.deaths; $('#gTime').textContent = G.time.toFixed(1); $('#gCoins').textContent = G.st ? G.st.coins + '/' + G.prep.coinsTotal : 0;
    const st = G.st;
    if (st && !st.dead) { const sx = st.spawn[0] * T + 15, dx = st.door.x * T + 15, px = st.p.x + 9; let f = dx === sx ? 0 : (px - sx) / (dx - sx); f = st.won ? 1 : Math.max(0, Math.min(1, f)); G.tryPct = Math.max(G.tryPct || 0, Math.round(f * 100)); }
    const tp = G.tryPct || 0; $('#progBar').style.width = tp + '%'; $('#progTxt').textContent = tp + '%';
    const bp = G.level && S.pct[G.level.id]; $('#progBest').style.display = bp ? 'block' : 'none'; if (bp) $('#progBest').style.left = 'calc(' + bp + '% - 1.5px)';
    if (G.endless) { const lv = Math.max(0, G.endless.lives), el = $('#gLives'); if (el.dataset.lives !== String(lv)) { el.dataset.lives = lv; el.innerHTML = [0, 1, 2].map(i => `<img src="assets/kenney/hud/hud_heart${i < lv ? '' : '_empty'}.png" alt="">`).join(''); el.title = lv + ' of 3 lives'; } }
    const nk = G.st ? G.st.needKey : 0; $('#gKeyP').hidden = !nk; if (nk) { $('#gKey').textContent = G.st.keys + '/' + nk; $('#gKeyP').classList.toggle('got', G.st.keys >= nk); }
  }

  function input() {
    if (G.bot) return G.bot.next(G.st, G.C);
    const k = IN.keys, t = IN.touch;
    let dir = (k.left || t.left ? -1 : 0) + (k.right || t.right ? 1 : 0);
    if (!dir && S.set.control === 'voice') dir = VO.dir;
    const jump = IN.jumpQ; IN.jumpQ = false;
    let shoot = k.shoot || t.shoot; if (IN.shootQ > 0 && G.st.p.cool <= 0) { shoot = true; IN.shootQ--; }
    if (dir || jump || shoot) G.idle = 0;
    return { dir, jump, shoot };
  }

  // ---------- main loop ----------
  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (screen === 'title' || screen === 'map') drawBg(dt);
    if (screen === 'game' && G.st) {
      if (!G.paused && !anyModal()) {
        acc += dt; let n = 0;
        while (acc >= V.DT && n < 5) {
          acc -= V.DT; n++;
          if (G.st.dead) { if (G.over) continue; G.deadT -= V.DT; if (G.deadT <= 0) { if (G.practice && G.psnaps.length) restorePractice(); else respawn(); showAttempt(); } continue; }
          if (G.st.won) continue;
          V.step(G.st, input(), G.C); if (!G.st.won) G.time += V.DT;
          if (G.practice && !G.st.dead && !G.st.won && G.st.p.ground && G.st.p.on < 0) { G.psT += V.DT; if (G.psT > 1) { G.psT = 0; G.psnaps.push({ st: structuredClone(G.st), t: G.st.t }); if (G.psnaps.length > 2) G.psnaps.shift(); } }
        }
        if (n >= 5) acc = 0;
        watchNarr(dt); hud();
      }
      R.draw(G.st, { dt: G.paused || anyModal() ? 0 : dt, look: look(), gear: S.gear, hint: V.DIFFS[S.set.diff].hint, marks: G.practice ? G.psnaps.map(m => ({ x: m.st.p.x + 9, y: m.st.p.y + 26 })) : null });
    }
    if (screen === 'game' || screen === 'title') drawOrb(now / 1000);
    if (screen === 'editor') edFrame(dt);
    if (W3.on) W3.frame(dt);
    if (screen === 'game' && S.set.control === 'voice' && (now | 0) % 10 === 0) setMic();
    requestAnimationFrame(frame);
  }

  // ---------- keys / touch ----------
  const KM = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyF: 'shoot', KeyJ: 'shoot', KeyX: 'shoot', KeyK: 'shoot' };
  addEventListener('keydown', e => {
    if (e.target.matches('input,select,textarea')) return;
    if ($('#ad').classList.contains('on')) { if (!$('#adSkip').disabled && ['Enter', 'Space', 'Escape'].includes(e.code)) { e.preventDefault(); $('#adSkip').click(); } return; }
    if ($('#m-result').classList.contains('on') && e.code === 'Enter') { e.preventDefault(); if (!$('#rNext').hidden) $('#rNext').click(); return; }
    if (screen === 'editor') { edKey(e); return; }
    if (screen !== 'game') return;
    if (e.code === 'Escape' || e.code === 'KeyP') { if ($('#m-pause').classList.contains('on')) act('resume'); else pause(); e.preventDefault(); return; }
    if (e.code === 'KeyR') { restart(); return; }
    const k = KM[e.code];
    if (G.st && G.st.dead && !G.over && !G.bot && (k === 'jump' || e.code === 'Enter') && G.deadT < 0.5) { G.deadT = 0; e.preventDefault(); return; }
    if (!k) return; e.preventDefault();
    if (G.bot) takeOver();
    if (k === 'jump' && !e.repeat) IN.jumpQ = true; IN.keys[k] = true;
  });
  addEventListener('keyup', e => { const k = KM[e.code]; if (k) IN.keys[k] = false; });
  $$('.tb').forEach(b => {
    const k = b.dataset.k;
    const on = e => { e.preventDefault(); b.classList.add('on'); IN.touch[k] = true; if (k === 'jump') IN.jumpQ = true; audio(); };
    const off = e => { e.preventDefault(); b.classList.remove('on'); IN.touch[k] = false; };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
  });
  function buildChips() {
    $('#chips').innerHTML = `<span class="lab">${SR && !VO.denied ? 'SAY IT OR TAP' : 'TAP A COMMAND'}</span>` + [['jump', 'Jump'], ['left', 'Left'], ['right', 'Right'], ['go', 'Go'], ['stop', 'Stop'], ['shoot', 'Shoot'], ['restart', 'Restart']].map(([c, l]) => `<button class="chip" data-c="${c}"><svg class="icon"><use href="#i-mic"/></svg>${l}</button>`).join('');
  }
  $('#chips').addEventListener('pointerdown', e => { const c = e.target.closest('.chip'); if (c) { e.preventDefault(); command(c.dataset.c, 'chip', c.textContent.trim().toLowerCase()); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); music.stop(); } else if (screen === 'title' || screen === 'map') music.play(bg.ri); });

  // ---------- ads ----------
  let adT = null;
  const ADS = [['Your game ad here', 'Real ads come from AdMob in the app'], ['Tired of ads?', 'VIP removes every ad. Forever-ish.'], ['Buy more coins!', 'Says the narrator, who gets a cut'], ['Mega Puzzle Saga 9', 'An ad for a game that does not exist']];
  function showAd(done, reward) {
    const a = pick(ADS); $('#adHead').textContent = reward ? 'Watch to earn 50 coins' : a[0]; $('#adSub').textContent = reward ? 'Rewarded ad (demo)' : a[1];
    let n = 5; const cnt = $('#adCnt'), box = $('#ad .adbox'), label = reward ? 'Collect ›' : 'Skip ›';
    cnt.textContent = n; cnt.classList.remove('ready'); box.classList.remove('ready'); cnt.onclick = box.onclick = null;
    $('#adSkip').disabled = true; $('#adSkip').textContent = reward ? 'Collect' : 'Skip';
    open('ad'); setTimeout(() => say('ad', { force: true }), 300);
    let finished = false;
    const finish = () => { if (finished) return; finished = true; close('ad'); clearInterval(adT); if (reward) addCoins(50, '+50 coins'), sfx('buy'); done && done(); };
    const ready = () => { clearInterval(adT); $('#adSkip').disabled = false; cnt.textContent = label; cnt.classList.add('ready'); box.classList.add('ready'); cnt.onclick = box.onclick = e => { e.stopPropagation(); finish(); }; };
    clearInterval(adT); adT = setInterval(() => { n--; if (n <= 0) ready(); else cnt.textContent = n; }, 1000);
    $('#adSkip').onclick = finish;
    $('#adVip').onclick = () => { close('ad'); clearInterval(adT); buy('vip', () => done && done()); };
  }

  // ---------- store ----------
  OPEN.store = () => {
    const k = keyActive(), until = S.creator ? new Date(S.creator.until) : null;
    $('#shop').innerHTML = `
    <div class="item hl"><h3><svg class="icon" style="color:var(--gold)"><use href="#i-crown"/></svg>VIP</h3><ul><li>No ads after rooms</li><li>VIP Gold outfit</li><li>Gold name badge</li></ul>
      <div class="st">${S.vip ? '<span style="color:var(--good)">Active</span>' : '<span class="price">$4.99</span> <span class="mut">/ month</span>'}</div>
      ${S.vip ? '<button class="btn sm gray" data-buy="vipoff">Cancel VIP (demo)</button>' : '<button class="btn gold" data-buy="vip">Get VIP</button>'}</div>
    <div class="item"><h3><svg class="icon" style="color:var(--blue)"><use href="#i-key"/></svg>Creator Key</h3><ul><li>Publish rooms from the Room Creator</li><li>Invite friends with a code</li><li>Monthly. If it is not renewed, your rooms become inaccessible.</li></ul>
      <div class="st">${k ? `<span style="color:var(--good)">Active until ${until.toLocaleDateString()}</span>` : S.creator ? '<span style="color:var(--bad)">Expired: your rooms are locked</span>' : '<span class="price">$2.99</span> <span class="mut">/ month</span>'}</div>
      <div class="row">${k ? '<button class="btn sm red" data-buy="expire">Simulate expiry (demo)</button>' : `<button class="btn blue" data-buy="key">${S.creator ? 'Renew key' : 'Get Creator Key'}</button>`}</div></div>
    <div class="item"><h3><span class="coin" style="font-size:1.1rem"></span>Coin pack</h3><ul><li>500 coins for outfits and gear</li></ul><div class="st"><span class="price">$1.99</span></div><button class="btn green" data-buy="coins">Buy 500 coins</button></div>
    <div class="item"><h3><svg class="icon"><use href="#i-play"/></svg>Free coins</h3><ul><li>Watch a short rewarded ad</li><li>+50 coins</li></ul><div class="st mut">Free</div><button class="btn vio" data-buy="reward">Watch ad</button></div>`;
  };
  $('#shop').onclick = e => {
    const b = e.target.closest('[data-buy]'); if (!b) return; const k = b.dataset.buy; sfx('click');
    if (k === 'expire') { S.creator.until = new Date(Date.now() - 864e5).toISOString(); save(); OPEN.store(); toast('Creator Key expired. Published rooms are now inaccessible.', 3200); return; }
    if (k === 'vipoff') { S.vip = false; save(); OPEN.store(); refreshCoins(); toast('VIP cancelled. Ads are back.'); return; }
    if (k === 'reward') { close('store'); showAd(() => open('store'), true); return; }
    buy(k, () => OPEN.store());
  };
  let buyAfter = null;
  CLOSE['m-buy'] = () => { const f = buyAfter; buyAfter = null; f && f(); };
  CLOSE['m-pause'] = () => { if (screen === 'game' && G.paused && !G.over) { G.paused = false; startVoice(); } };
  function buy(k, after) {
    buyAfter = after || null;
    const info = { vip: ['VIP', '$4.99 per month (demo, no payment)'], key: ['Creator Key', '$2.99 per month (demo, no payment)'], coins: ['500 coins', '$1.99 (demo, no payment)'] }[k];
    $('#buyTitle').textContent = info[0]; $('#buyText').textContent = info[1]; open('buy');
    $('#buyOk').onclick = () => {
      sfx('buy'); setTimeout(() => close('buy'), 0);
      if (k === 'vip') { S.vip = true; toast('VIP active. No more ads.'); }
      if (k === 'key') { S.creator = { until: new Date(Date.now() + 30 * 864e5).toISOString() }; toast('Creator Key active for 30 days'); }
      if (k === 'coins') { S.coins += 500; toast('+500 coins'); }
      save(); refreshCoins();
    };
  }

  // ---------- daily reward ----------
  const DAILY = [25, 40, 60, 80, 100, 150, 250];
  OPEN.daily = () => {
    const claimed = S.daily.last === today(), streak = claimed ? S.daily.streak : ((S.daily.last === new Date(Date.now() - 864e5).toISOString().slice(0, 10)) ? S.daily.streak % 7 + 1 : 1);
    $('#days').innerHTML = DAILY.map((c, i) => `<div class="${i < streak - (claimed ? 0 : 1) ? 'got' : ''} ${i === streak - 1 ? 'today' : ''}">Day ${i + 1}<br>${c}</div>`).join('');
    const ch = $('#chest'); ch.classList.toggle('open', claimed);
    $('#dMsg').textContent = claimed ? 'Already claimed today. Come back tomorrow.' : 'Open the chest. It is not a trap. This time.';
    ch.onclick = () => {
      if (S.daily.last === today()) return; ch.classList.add('open'); S.daily = { last: today(), streak }; const c = DAILY[streak - 1]; addCoins(c); sfx('buy');
      $('#dMsg').textContent = `+${c} coins! Day ${streak} of 7.`; OPEN.daily();
      const r = ch.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + 20);
    };
  };
  function confetti(x, y) {
    for (let i = 0; i < 30; i++) {
      const s = document.createElement('i'); s.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:8px;height:8px;border-radius:2px;background:${pick(['#ffd23f', '#ff7a3d', '#5ad1ff', '#4ee08a', '#a77bff'])};z-index:60;pointer-events:none`;
      document.body.appendChild(s); const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 160;
      s.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v + 120}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 1100, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => s.remove();
    }
  }

  // ---------- settings ----------
  let stab = 'controls';
  const sw = (k, on) => `<button class="sw ${on ? 'on' : ''}" data-sw="${k}" aria-pressed="${on}"></button>`;
  const seg = (k, opts, v) => `<div class="seg" data-seg="${k}">${opts.map(([val, lab]) => `<button class="${val === v ? 'on' : ''}" data-v="${val}">${lab}</button>`).join('')}</div>`;
  OPEN.settings = () => { drawSettings(); };
  function drawSettings() {
    $('#stabs').innerHTML = [['controls', 'Controls'], ['narrator', 'Narrator'], ['sound', 'Sound'], ['gameplay', 'Gameplay'], ['account', 'Account']].map(([k, l]) => `<button class="stab ${k === stab ? 'on' : ''}" data-t="${k}">${l}</button>`).join('');
    const s = S.set; let h = '';
    if (stab === 'controls') h = `
      <div class="ctrlcards"><button class="cc ${s.control === 'standard' ? 'on' : ''}" data-ctrl="standard"><svg class="icon"><use href="#i-pad"/></svg><b>Standard</b><small>Buttons on screen, or keyboard: arrows or A/D to move, Space to jump, F to shoot, R to restart.</small></button>
      <button class="cc ${s.control === 'voice' ? 'on' : ''}" data-ctrl="voice"><svg class="icon"><use href="#i-mic"/></svg><b>Voice</b><small>Control the hero by talking. The mic ignores the narrator while it speaks.</small></button></div>
      <div class="cmdlist">${['jump', 'move left', 'move right', 'stop', 'go', 'restart', 'shoot'].map(c => `<span>"${c}"</span>`).join('')}</div>
      <p class="mut" style="font-size:.85rem">${SR ? 'Your browser supports speech recognition. Allow the microphone when asked.' : 'This browser has no speech recognition (try Chrome or Edge). You can still test voice mode with the command buttons in the game.'} In the app, recognition runs offline on the phone.</p>
      <div class="opt"><div><b>Touch buttons</b><small>Show on-screen buttons in Standard mode</small></div>${sw('touch', s.touch)}</div>
      <div class="opt"><div><b>Test microphone</b><small>Say a command</small></div><button class="btn sm blue" id="micTest"><svg class="icon"><use href="#i-mic"/></svg>Test</button></div>`;
    if (stab === 'narrator') h = `
      <div class="opt"><div><b>Narrator voice</b><small>Speaks the lines out loud</small></div>${sw('narrator', s.narrator)}</div>
      <div class="opt"><div><b>Subtitles</b><small>Speech bubble with every line</small></div>${sw('subs', s.subs)}</div>
      <div class="opt"><div><b>Attitude</b><small>How mean the narrator is</small></div>${seg('sarcasm', [['mild', 'Friendly'], ['evil', 'Friendly but evil']], s.sarcasm)}</div>
      <div class="opt"><div><b>Voice</b><small>From your device</small></div><select class="sel" id="voiceSel"><option value="">Automatic</option>${voices.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === s.voiceURI ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></div>
      <div class="opt"><div><b>Narrator volume</b></div><input type="range" min="0" max="1" step="0.05" value="${s.nvol}" data-rng="nvol"></div>
      <div class="opt"><div><b>Hear a line</b><small>Each mood has its own pitch and speed</small></div><div class="row">${['sweet', 'excited', 'mock', 'evil', 'laugh'].map(m => `<button class="btn sm gray" data-mood="${m}">${m}</button>`).join('')}</div></div>`;
    if (stab === 'sound') h = `
      <div class="opt"><div><b>Music</b><small>A theme for each region</small></div><input type="range" min="0" max="1" step="0.05" value="${s.music}" data-rng="music"></div>
      <div class="opt"><div><b>Sound effects</b></div><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-rng="sfx"></div>`;
    if (stab === 'gameplay') h = `
      <div class="opt"><div><b>Difficulty</b><small>Changes trap speed, timing and monster speed. Easy marks hidden traps.</small></div>${seg('diff', Object.entries(V.DIFFS).map(([k, d]) => [k, d.label]), s.diff)}</div>
      <div class="opt"><div><b>Auto-aim</b><small>Shots bend toward the nearest monster in front</small></div>${sw('aim', s.aim)}</div>
      <div class="opt"><div><b>Screen shake</b></div>${sw('shake', s.shake)}</div>`;
    if (stab === 'account') h = `
      <div class="opt"><div><b>VIP</b><small>${S.vip ? 'Active: no ads' : 'Not active'}</small></div><button class="btn sm gold" data-open="store">Store</button></div>
      <div class="opt"><div><b>Creator Key</b><small>${keyActive() ? 'Active until ' + new Date(S.creator.until).toLocaleDateString() : S.creator ? 'Expired' : 'Not active'}</small></div><button class="btn sm blue" data-open="store">Manage</button></div>
      <div class="opt"><div><b>Stats</b><small>${S.stats.clears} rooms cleared · ${S.stats.deaths} deaths · ${S.stats.kills} monsters</small></div></div>
      <div class="opt"><div><b>Reset progress</b><small>Clears coins, stars, items and rooms on this device</small></div><button class="btn sm red" id="resetAll">Reset</button></div>`;
    $('#spane').innerHTML = h;
  }
  $('#stabs').onclick = e => { const t = e.target.closest('.stab'); if (t) { stab = t.dataset.t; sfx('click'); drawSettings(); } };
  $('#spane').addEventListener('click', e => {
    const s = S.set, t = e.target;
    const w = t.closest('[data-sw]'); if (w) { s[w.dataset.sw] = !s[w.dataset.sw]; afterSet(); }
    const g = t.closest('[data-seg] button'); if (g) { s[g.parentNode.dataset.seg] = g.dataset.v; afterSet(); }
    const c = t.closest('[data-ctrl]'); if (c) { s.control = c.dataset.ctrl; afterSet(); if (s.control === 'voice') { audio(); sayText(V.LINES.voice[0][0], 'sweet'); } }
    const m = t.closest('[data-mood]'); if (m) { const L = Object.values(V.LINES).flat().filter(l => l[1] === m.dataset.mood); const l = pick(L); sayText(l[0], l[1]); }
    if (t.closest('#micTest')) micTest();
    if (t.closest('#resetAll') && confirm('Reset all demo progress on this device?')) { localStorage.removeItem(KEY); location.reload(); }
  });
  $('#spane').addEventListener('input', e => { const r = e.target.closest('[data-rng]'); if (r) { S.set[r.dataset.rng] = +r.value; save(); vol(); } });
  $('#spane').addEventListener('change', e => { if (e.target.id === 'voiceSel') { S.set.voiceURI = e.target.value; save(); sayText('This is my voice now. Lovely, right?', 'sweet'); } });
  function afterSet() {
    save(); sfx('click'); drawSettings(); vol();
    if (screen === 'game') { $('#touch').hidden = !(S.set.touch && S.set.control === 'standard') || !!G.bot; $('#stage').classList.toggle('touchon', !$('#touch').hidden); $('#chips').hidden = S.set.control !== 'voice'; buildChips(); G.C = ctxC(); if (S.set.control === 'voice') startVoice(); else stopVoice(); setMic(); }
    if (screen === 'map') buildMap();
  }
  function micTest() {
    if (!SR) { toast('No speech recognition in this browser. Try Chrome or Edge.'); return; }
    try { const r = new SR(); r.lang = 'en-US'; toast('Listening… say "jump"', 4000); r.onresult = e => toast('Heard: "' + e.results[0][0].transcript + '"', 3000); r.onerror = e => toast('Mic error: ' + e.error); r.start(); } catch (e) { toast('Could not start the mic'); }
  }
  CLOSE['m-settings'] = () => { if (screen === 'game' && G.paused && !$('#m-pause').classList.contains('on') && !G.over) open('pause'); };

  // ---------- wardrobe (Three.js 3D preview, 2D fallback) ----------
  let wtab = 'outfit';
  const W3 = { on: false, ready: false, loading: false };
  // With the Kenney sheets loaded the wardrobe shows the real in-game sprite on a turntable stage; the 3D model is the fallback.
  OPEN.ward = () => { drawWard(); W3.on = true; if (V.SPR && V.SPR.ready) w2init(); else setTimeout(w3init, 30); };
  function w2init() {
    const box = $('#w3d'); w3fallback(); W3.sprite = true; W3.face = W3.face || 1; W3.t = W3.t || 0;
    let drag = null;
    box.onpointerdown = e => { drag = e.clientX; box.setPointerCapture(e.pointerId); };
    box.onpointermove = e => { if (drag == null) return; const dx = e.clientX - drag; if (Math.abs(dx) > 16) { W3.face = dx > 0 ? 1 : -1; drag = e.clientX; } };
    box.onpointerup = box.onpointercancel = () => { drag = null; };
  }
  CLOSE['m-ward'] = () => { W3.on = false; };
  function owned(id) { return S.owned.includes(id); }
  function drawWard() {
    $('#wtabs').innerHTML = [['outfit', 'Outfits'], ['weapon', 'Weapon'], ['boots', 'Boots'], ['charm', 'Charm']].map(([k, l]) => `<button class="stab ${k === wtab ? 'on' : ''}" data-w="${k}">${l}</button>`).join('');
    const list = wtab === 'outfit' ? V.OUTFITS : V.GEAR[wtab], cur = wtab === 'outfit' ? look().id : S.gear[wtab];
    $('#wlist').innerHTML = list.map(it => {
      const have = it.vip ? S.vip : owned(it.id), col = wtab === 'outfit' ? (V.kLookOf && V.SPR && V.SPR.ready ? `background:#dff1ff url(assets/kenney/hud/hud_player_${V.kLookOf(it.id)[0]}.png) center/92% no-repeat;filter:${V.kLookOf(it.id)[1] || 'none'}` : `background:linear-gradient(135deg,${it.body} 50%,${it.acc} 50%)`) : `background:${{ blaster: '#5ad1ff', spread: '#ff8a2a', laser: '#ff4fd8', normal: '#2b2b2b', spring: '#ffd23f', feather: '#e8f4ff', none: '#3a3158', magnet: '#e94f37', shield: '#7fd8ff' }[it.id]}`;
      return `<button class="wi ${it.id === cur ? 'on' : ''}" data-it="${it.id}"><span class="sw2" style="${col}"></span><span><b>${esc(it.name)}${it.vip ? '<span class="tagx">VIP</span>' : ''}</b><small>${it.id === cur ? 'Equipped' : have ? 'Owned' : it.vip ? 'VIP only' : '<span class="coin" style="display:inline-block;vertical-align:-3px;width:1em;height:1em"></span> ' + it.price}${it.desc ? ' · ' + esc(it.desc) : ''}</small></span></button>`;
    }).join('');
    $('#wnote').textContent = wtab === 'weapon' ? 'Guns kill monsters. Traps cannot be shot.' : wtab === 'charm' ? 'One charm at a time.' : wtab === 'boots' ? 'Boots change how you jump and fall.' : 'Outfits are just for style. The narrator still laughs.';
    refreshCoins(); w3build();
  }
  $('#wtabs').onclick = e => { const t = e.target.closest('[data-w]'); if (t) { wtab = t.dataset.w; sfx('click'); drawWard(); } };
  $('#wlist').onclick = e => {
    const b = e.target.closest('[data-it]'); if (!b) return; const id = b.dataset.it, list = wtab === 'outfit' ? V.OUTFITS : V.GEAR[wtab], it = list.find(i => i.id === id);
    if (it.vip && !S.vip) { toast('VIP only. Get VIP in the Store.'); return; }
    if (!it.vip && !owned(id)) { if (S.coins < it.price) { toast('Not enough coins. Clear rooms or watch an ad.'); sfx('troll'); return; } S.coins -= it.price; S.owned.push(id); sfx('buy'); toast('Bought ' + it.name); }
    if (wtab === 'outfit') S.look = id; else S.gear[wtab] = id; sfx('click'); save(); drawWard();
  };
  function w3init() {
    const box = $('#w3d');
    if (W3.ready) { w3size(); w3build(); return; }
    if (window.THREE) return w3setup();
    if (W3.loading) return; W3.loading = true;
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    s.onload = w3setup; s.onerror = () => { W3.fail = true; w3fallback(); }; document.head.appendChild(s);
    w3fallback();
    void box;
  }
  function w3fallback() {
    if (W3.ready) return; const box = $('#w3d'); let c = box.querySelector('canvas.fb'); if (!c) { c = document.createElement('canvas'); c.className = 'fb'; box.appendChild(c); }
    W3.fb = c;
  }
  function w3setup() {
    const T3 = window.THREE, box = $('#w3d'); let r;
    try { r = new T3.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { W3.fail = true; w3fallback(); return; }
    if (W3.fb) { W3.fb.remove(); W3.fb = null; } r.setPixelRatio(Math.min(2, devicePixelRatio)); box.appendChild(r.domElement);
    const sc = new T3.Scene(), cam = new T3.PerspectiveCamera(35, 1, 0.1, 100); cam.position.set(0, 1.6, 7.2); cam.lookAt(0, 1.05, 0);
    sc.add(new T3.HemisphereLight(0xcfc4ff, 0x302050, 0.9)); const dl = new T3.DirectionalLight(0xffffff, 0.9); dl.position.set(3, 5, 4); sc.add(dl);
    const rim = new T3.PointLight(0xff7a3d, 1.2, 12); rim.position.set(-3, 2.5, -2.5); sc.add(rim);
    const disc = new T3.Mesh(new T3.CylinderGeometry(1.7, 1.85, 0.25, 48), new T3.MeshStandardMaterial({ color: 0x2a1f4d, roughness: 0.6, metalness: 0.2 })); disc.position.y = -0.13; sc.add(disc);
    const ring = new T3.Mesh(new T3.TorusGeometry(1.75, 0.04, 8, 64), new T3.MeshBasicMaterial({ color: 0xff7a3d })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.01; sc.add(ring);
    Object.assign(W3, { T3, r, sc, cam, ready: true, rot: 0.5, vel: 0.6, t: 0, ring });
    let drag = null; box.onpointerdown = e => { drag = e.clientX; box.setPointerCapture(e.pointerId); }; box.onpointermove = e => { if (drag != null) { W3.vel = (e.clientX - drag) * 0.6; W3.rot += (e.clientX - drag) * 0.012; drag = e.clientX; } }; box.onpointerup = () => drag = null;
    w3size(); w3build();
  }
  function w3size() { if (!W3.ready) return; const b = $('#w3d').getBoundingClientRect(); W3.r.setSize(b.width, b.height, false); W3.cam.aspect = b.width / Math.max(1, b.height); W3.cam.updateProjectionMatrix(); }
  function w3build() {
    if (!W3.ready) return; const T3 = W3.T3, L = look(), gr = S.gear;
    if (W3.char) W3.sc.remove(W3.char);
    const m = (c, o) => new T3.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.1 }, o || {}));
    const add = (geo, mat, x, y, z, p) => { const me = new T3.Mesh(geo, mat); me.position.set(x, y, z); (p || ch).add(me); return me; };
    const ch = new T3.Group(), body = m(L.body), acc = m(L.acc), skin = m(L.id === 'robot' ? '#3fb3ad' : L.id === 'astro' ? '#eef2f6' : '#ffd9b3');
    const legL = add(new T3.BoxGeometry(0.32, 0.7, 0.36), body, -0.22, 0.35, 0), legR = add(new T3.BoxGeometry(0.32, 0.7, 0.36), body, 0.22, 0.35, 0);
    const bootM = m(gr.boots === 'spring' ? '#ffd23f' : gr.boots === 'feather' ? '#e8f4ff' : '#2b2b2b');
    add(new T3.BoxGeometry(0.38, 0.18, 0.5), bootM, -0.22, 0.09, 0.06); add(new T3.BoxGeometry(0.38, 0.18, 0.5), bootM, 0.22, 0.09, 0.06);
    if (gr.boots === 'spring') { add(new T3.TorusGeometry(0.12, 0.03, 6, 16), m('#999', { metalness: 0.8 }), -0.22, -0.04, 0.06).rotation.x = Math.PI / 2; add(new T3.TorusGeometry(0.12, 0.03, 6, 16), m('#999', { metalness: 0.8 }), 0.22, -0.04, 0.06).rotation.x = Math.PI / 2; }
    if (gr.boots === 'feather') { [-0.42, 0.42].forEach(x => { const f = add(new T3.ConeGeometry(0.08, 0.4, 6), m('#ffffff'), x, 0.2, -0.1); f.rotation.z = x > 0 ? -1 : 1; }); }
    const torso = add(new T3.BoxGeometry(0.95, 0.9, 0.55), body, 0, 1.15, 0);
    add(new T3.BoxGeometry(0.97, 0.12, 0.57), acc, 0, 0.92, 0);
    const armL = add(new T3.BoxGeometry(0.26, 0.75, 0.3), body, -0.62, 1.15, 0);
    const armR = add(new T3.BoxGeometry(0.26, 0.75, 0.3), body, 0.62, 1.25, 0.2); armR.rotation.x = -1.2;
    const head = add(new T3.SphereGeometry(0.48, 24, 18), skin, 0, 1.98, 0);
    const eyeM = m('#111'); add(new T3.SphereGeometry(0.06, 10, 8), eyeM, -0.16, 2.04, 0.43); add(new T3.SphereGeometry(0.06, 10, 8), eyeM, 0.16, 2.04, 0.43);
    // outfit extras
    if (L.id === 'classic') { const cap = add(new T3.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), acc, 0, 2.05, 0); add(new T3.BoxGeometry(0.5, 0.06, 0.45), acc, 0, 2.08, 0.38); void cap; }
    if (L.id === 'ninja') { add(new T3.TorusGeometry(0.47, 0.06, 8, 32), acc, 0, 2.15, 0).rotation.x = Math.PI / 2; const t1 = add(new T3.BoxGeometry(0.08, 0.5, 0.04), acc, -0.15, 1.95, -0.5); t1.rotation.z = 0.5; const mask = add(new T3.SphereGeometry(0.49, 24, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), body, 0, 1.98, 0); void mask; }
    if (L.id === 'knight') { add(new T3.CylinderGeometry(0.52, 0.5, 0.75, 24), body, 0, 2.0, 0); add(new T3.BoxGeometry(0.6, 0.06, 0.1), m('#111'), 0, 2.05, 0.5); const pl = add(new T3.ConeGeometry(0.12, 0.6, 8), acc, 0, 2.6, -0.1); pl.rotation.x = -0.5; }
    if (L.id === 'pirate') { const h = add(new T3.CylinderGeometry(0.2, 0.62, 0.35, 3), acc, 0, 2.45, 0); h.rotation.y = Math.PI / 6; add(new T3.SphereGeometry(0.06, 8, 8), m('#ffd23f'), 0, 2.5, 0.35); add(new T3.BoxGeometry(0.2, 0.16, 0.05), m('#111'), 0.16, 2.04, 0.45); }
    if (L.id === 'astro') { add(new T3.SphereGeometry(0.62, 24, 18), m('#a0dcff', { transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.3 }), 0, 1.98, 0); add(new T3.BoxGeometry(0.7, 0.8, 0.3), acc, 0, 1.2, -0.42); }
    if (L.id === 'robot') { add(new T3.CylinderGeometry(0.03, 0.03, 0.4, 8), m('#333'), 0, 2.6, 0); W3.bulb = add(new T3.SphereGeometry(0.09, 12, 10), m(L.acc, { emissive: L.acc, emissiveIntensity: 0.8 }), 0, 2.82, 0); add(new T3.BoxGeometry(0.55, 0.14, 0.1), acc, 0, 2.04, 0.44); } else W3.bulb = null;
    if (L.id === 'gold') { const cr = new T3.Group(); cr.position.set(0, 2.45, 0); ch.add(cr); add(new T3.CylinderGeometry(0.34, 0.34, 0.16, 20, 1, true), m('#ffd23f', { metalness: 0.9, roughness: 0.2, side: T3.DoubleSide }), 0, 0, 0, cr); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, c = add(new T3.ConeGeometry(0.07, 0.2, 6), m('#ffd23f', { metalness: 0.9, roughness: 0.2 }), Math.cos(a) * 0.32, 0.17, Math.sin(a) * 0.32, cr); void c; } add(new T3.SphereGeometry(0.06, 8, 8), m('#ff3b5a', { emissive: '#ff3b5a', emissiveIntensity: 0.4 }), 0, 0.02, 0.34, cr); }
    // weapon
    const gc = gr.weapon === 'laser' ? '#ff4fd8' : gr.weapon === 'spread' ? '#ff8a2a' : '#5ad1ff', gun = new T3.Group(); gun.position.set(0.62, 1.25, 0.62); ch.add(gun);
    const glen = gr.weapon === 'laser' ? 0.9 : gr.weapon === 'spread' ? 0.6 : 0.5;
    add(new T3.BoxGeometry(0.2, 0.22, glen), m('#333', { metalness: 0.6, roughness: 0.3 }), 0, 0, glen / 2 - 0.1, gun);
    add(new T3.BoxGeometry(0.12, 0.25, 0.14), m('#222'), 0, -0.2, 0, gun);
    if (gr.weapon === 'spread') [-0.07, 0.07].forEach(x => add(new T3.CylinderGeometry(0.05, 0.05, 0.3, 8), m('#555', { metalness: 0.8 }), x, 0.05, glen - 0.05, gun).rotation.x = Math.PI / 2);
    add(new T3.BoxGeometry(0.22, 0.06, glen * 0.7), m(gc, { emissive: gc, emissiveIntensity: 0.7 }), 0, 0.12, glen / 2 - 0.1, gun);
    // charm
    W3.charm = null;
    if (gr.charm === 'magnet') { const mg = new T3.Mesh(new T3.TorusGeometry(0.22, 0.08, 10, 24, Math.PI), m('#e94f37')); mg.position.set(-1.1, 1.9, 0); ch.add(mg); W3.charm = mg; }
    if (gr.charm === 'shield') { const sh = new T3.Mesh(new T3.SphereGeometry(1.35, 32, 24), m('#7fd8ff', { transparent: true, opacity: 0.16, roughness: 0.1, emissive: '#3aa8ff', emissiveIntensity: 0.25 })); sh.position.y = 1.25; ch.add(sh); W3.charm = sh; }
    Object.assign(W3, { char: ch, legL, legR, armL, head, torso }); W3.sc.add(ch);
  }
  W3.frame = function (dt) {
    if (W3.fb) { // 2D stage: the in-game sprite idles, walks and hops on a strip of Kenney ground
      W3.t = (W3.t || 0) + dt;
      const c = W3.fb, b = $('#w3d').getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
      if (c.width !== Math.round(b.width * d) || c.height !== Math.round(b.height * d)) { c.width = Math.round(b.width * d); c.height = Math.round(b.height * d); }
      const g = c.getContext('2d'), k = Math.min(b.width / 96, b.height / 84), ph = W3.t % 6, walk = ph >= 2 && ph < 4, hop = ph >= 4 ? Math.max(0, Math.sin((ph - 4) / 2 * Math.PI * 2)) : 0;
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, b.width, b.height); g.translate(b.width / 2, b.height * 0.74); g.scale(k, k);
      g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.arc(0, -20, 30, 0, Math.PI * 2); g.fill();
      if (V.SPR && V.SPR.ready) for (let x = -3; x <= 2; x++) { V.SPR.tile(g, 'terrain_grass_block_top', x * T, 0, T + 0.3, T); V.SPR.tile(g, 'terrain_grass_block_center', x * T, T, T + 0.3, T); }
      const fake = { g, time: W3.t, burst() { } }, P = { x: -9, y: -26 - hop * 16, w: 18, h: 26, face: W3.face || 1, ground: hop === 0, vx: walk ? 80 : 0, vy: ph < 5 ? -50 : 50, anim: W3.t * 11, inv: 0, flash: 0, shield: S.gear.charm === 'shield' };
      if (hop) { g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.ellipse(0, 1, 10 - hop * 4, 2.4, 0, 0, Math.PI * 2); g.fill(); }
      V.Renderer.prototype.player.call(fake, g, P, {}, { look: look(), gear: S.gear });
      if (S.gear.charm === 'magnet') { g.strokeStyle = '#e94f37'; g.lineWidth = 3; g.beginPath(); g.arc(-22, -32, 5, Math.PI, 0); g.stroke(); }
      return;
    }
    if (!W3.ready) return; W3.t += dt; W3.rot += W3.vel * dt; W3.vel += (0.6 - W3.vel) * Math.min(1, dt * 1.5);
    const c = W3.char; if (c) { c.rotation.y = W3.rot; c.position.y = Math.sin(W3.t * 2) * 0.05; const sw = Math.sin(W3.t * 3) * 0.15; W3.legL.rotation.x = sw; W3.legR.rotation.x = -sw; W3.armL.rotation.x = -sw; W3.head.rotation.z = Math.sin(W3.t * 1.3) * 0.06; }
    if (W3.bulb) W3.bulb.material.emissiveIntensity = 0.4 + Math.abs(Math.sin(W3.t * 4)) * 0.8;
    if (W3.charm) { W3.charm.rotation.y += dt * 1.5; if (S.gear.charm === 'magnet') W3.charm.position.y = 1.9 + Math.sin(W3.t * 2.5) * 0.1; }
    W3.ring.material.color.setHSL((W3.t * 0.05) % 1, 0.9, 0.6);
    W3.r.render(W3.sc, W3.cam);
  };

  // ---------- rooms (my rooms, join, invite codes) ----------
  function rle(s) { return s.replace(/(.)\1{2,}/g, (m, c) => c + m.length); }
  function unrle(s) { return s.replace(/(\D)(\d+)/g, (m, c, n) => c.repeat(+n)); }
  function encode(L) {
    const o = { v: 3, id: L.id, n: L.name, r: L.region, d: L.diff, g: rle(L.rows.join('|')), p: L.props || {} };
    return 'VR3-' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(code) {
    try {
      const b = code.trim().replace(/^VR3-/i, '').replace(/-/g, '+').replace(/_/g, '/'); const o = JSON.parse(decodeURIComponent(escape(atob(b))));
      const rows = unrle(o.g).split('|'); if (rows.length !== H || rows.some(r => r.length !== W)) return null;
      return { id: o.id, name: String(o.n || 'Room').slice(0, 24), region: Math.max(0, Math.min(4, o.r | 0)), diff: o.d || 'Normal', rows, props: o.p || {} };
    } catch (e) { return null; }
  }
  OPEN.rooms = () => drawRooms();
  function drawRooms() {
    const ka = keyActive();
    $('#roomsTitle').textContent = 'Rooms';
    $('#keyState').className = 'keyst' + (ka ? '' : ' bad');
    $('#keyState').innerHTML = ka ? `<b>Creator Key active</b> until ${new Date(S.creator.until).toLocaleDateString()}. Your published rooms are open to anyone with the code.` : S.creator ? '<b>Creator Key expired.</b> Your published rooms are inaccessible until you renew. <button class="btn sm blue" data-open="store" style="margin-left:6px">Renew</button>' : 'You need a <b>Creator Key</b> to publish rooms. You can still build, save and test them. <button class="btn sm blue" data-open="store" style="margin-left:6px">Get key</button>';
    const list = $('#rlist'); list.innerHTML = '';
    if (!S.myRooms.length) list.innerHTML = '<p class="mut">No rooms yet. Build one in the Room Creator.</p>';
    S.myRooms.forEach(L => {
      const pub = S.published.find(p => p.id === L.id), el = document.createElement('div'); el.className = 'ritem' + (pub && !ka ? ' dead' : '');
      el.appendChild(V.thumb(L, 192, 108));
      el.insertAdjacentHTML('beforeend', `<div class="g"><b>${esc(L.name)}</b><small>${esc(V.REGIONS[L.region].name)} · ${esc(L.diff)} · ${pub ? (ka ? '<span style="color:var(--good)">Published</span>' : '<span style="color:var(--bad)">Inaccessible (key expired)</span>') : 'Not published'}</small></div>
        <div class="row"><button class="btn sm green" data-rp="${L.id}">Play</button><button class="btn sm gray" data-re="${L.id}">Edit</button>${pub ? `<button class="btn sm blue" data-rs="${L.id}">Invite</button>` : ''}<button class="btn sm red" data-rd="${L.id}">Delete</button></div>`);
      list.appendChild(el);
    });
  }
  $('#rlist').onclick = e => {
    const t = e.target.closest('button'); if (!t) return; sfx('click');
    const L = S.myRooms.find(r => r.id === (t.dataset.rp || t.dataset.re || t.dataset.rs || t.dataset.rd)); if (!L) return;
    if (t.dataset.rp) { close('rooms'); play(L, { custom: true }); }
    if (t.dataset.re) { close('rooms'); openEditor(L); }
    if (t.dataset.rs) { if (!keyActive()) { toast('Creator Key expired. Renew it to share this room.'); return; } showShare(L); }
    if (t.dataset.rd && confirm('Delete "' + L.name + '"?')) { S.myRooms = S.myRooms.filter(r => r !== L); S.published = S.published.filter(p => p.id !== L.id); save(); drawRooms(); }
  };
  $('#joinBtn').onclick = () => {
    const L = decode($('#joinCode').value); sfx('click');
    if (!L) { toast('That code does not look right. Codes start with VR3-.'); return; }
    const mine = S.published.find(p => p.id === L.id);
    if (mine && !keyActive()) { toast('This room is inaccessible: the creator\'s key expired.', 3500); sfx('troll'); return; }
    close('rooms'); toast('Joined "' + L.name + '"'); play(L, { custom: true });
  };
  function showShare(L) { const c = encode(L); $('#shareCode').textContent = c; open('share'); $('#copyCode').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(c).then(() => toast('Code copied'), () => toast('Select the code and copy it')); }; }

  // ---------- room creator ----------
  const ecv = $('#ecv'), ER = new V.Renderer(ecv);
  const ED = { rows: null, props: null, region: 0, tool: '#', mode: 'paint', sel: null, undo: [], id: null, dirty: true, cleared: false, testing: false, paint: false };
  const blankRows = () => V.base().map((r, y) => r.map((c, x) => (y === 13 && x === 2) ? 'P' : (y === 13 && x === 29) ? 'D' : c));
  function openEditor(L) {
    if (L) { ED.rows = L.rows.map(r => r.split('')); ED.props = structuredClone(L.props || {}); ED.region = L.region; ED.id = L.id; $('#eName').value = L.name; $('#eDiff').value = L.diff; }
    else if (!ED.rows) { ED.rows = blankRows(); ED.props = { ents: {}, door: [] }; ED.region = 0; ED.id = null; $('#eName').value = 'My trap room'; }
    ED.props.ents = ED.props.ents || {}; ED.props.door = ED.props.door || [];
    $('#eRegion').innerHTML = V.REGIONS.map((r, i) => `<option value="${i}" ${i === ED.region ? 'selected' : ''}>${esc(r.name)}</option>`).join('');
    go('editor'); buildPalette(); drawProps(); ED.dirty = true; sizeEd(); ED.cleared = false;
    if (!openEditor.tip) { openEditor.tip = true; setTimeout(() => toast('Pick a tool, then click or drag on the room. Right-click erases.', 3800), 400); }
  }
  function edLevel() { return { id: ED.id || 'c' + Date.now().toString(36), name: $('#eName').value.trim() || 'Untitled room', region: ED.region, diff: $('#eDiff').value, rows: ED.rows.map(r => r.join('')), props: structuredClone(ED.props) }; }
  function sizeEd() { const w = $('#ewrap').getBoundingClientRect(), s = Math.min((w.width - 20) / SW, (w.height - 20) / SH); ecv.style.width = SW * s + 'px'; ecv.style.height = SH * s + 'px'; const d = Math.min(2, devicePixelRatio || 1); ecv.width = Math.round(SW * s * d); ecv.height = Math.round(SH * s * d); ED.dirty = true; }
  const TOOLICON = {};
  function toolIcon(ch) {
    if (TOOLICON[ch]) return TOOLICON[ch];
    const c = document.createElement('canvas'); c.width = 90; c.height = 90; const g = c.getContext('2d');
    if (ch === '.') { g.strokeStyle = '#ff5a6a'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(25, 25); g.lineTo(65, 65); g.moveTo(65, 25); g.lineTo(25, 65); g.stroke(); return (TOOLICON[ch] = c); }
    const rows = V.base().map(r => r.map(() => '.')); for (let x = 0; x < W; x++) rows[12][x] = '#';
    let ox = 5, oy = 11; const big = { m: 1, e: 1, l: 1, X: 1, H: 1, K: 1, w: 1, q: 1, I: 1 };
    if (ch === 'G' || ch === 'H') { rows[8][5] = '#'; rows[9][5] = ch; oy = 10; }
    else if (ch === 'I') { rows[9][5] = '#'; rows[10][5] = 'I'; oy = 10.5; }
    else if (ch === 'K') { rows[10][5] = 'K'; oy = 10.5; }
    else if (ch === 'w' || ch === 'q') { rows[11][5] = ch; if (ch === 'q') rows[8][5] = '#'; oy = 10; }
    else if (ch === 'z') { rows[11][4] = '#'; rows[11][5] = 'z'; rows[11][6] = '.'; }
    else if (ch === 'u') { rows[12][5] = '.'; rows[12][4] = '#'; rows[12][6] = '#'; oy = 12; }
    else if (ch === '>') { rows[11][4] = '#'; rows[11][5] = '>'; }
    else if (ch === 'a' || ch === 'k') { rows[12][4] = '.'; rows[12][5] = '.'; rows[12][6] = '.'; rows[11][ch === 'a' ? 4 : 5] = ch; oy = 11.6; }
    else if (ch === 'N' || ch === 'i') { rows[12][5] = ch; oy = 12; }
    else if (ch === 'C' || ch === 'n') { rows[9][5] = ch; rows[8][5] = '#'; oy = 10; }
    else if (ch === 'W' || ch === 'L') { rows[12][5] = ch; oy = 12; }
    else if ('#BQF'.includes(ch)) { rows[12][5] = ch; oy = 12; }
    else if (ch === 'f') { rows[12][5] = 'W'; rows[12][4] = 'W'; rows[12][6] = 'W'; rows[12][5] = 'f'; oy = 12; }
    else rows[11][5] = ch;
    const lvl = { id: 'icon', name: '', region: ch === 'L' ? 3 : 0, diff: '', rows: rows.map(r => r.join('')), props: {} };
    const prep = V.prepare(lvl), off = document.createElement('canvas'); off.width = SW; off.height = SH;
    const r = new V.Renderer(off); r.ri = lvl.region; r.setLevel(prep, lvl.region); const st = structuredClone(prep.init);
    for (const e of st.ents) { if (e.type === 'h') e.up = 1; if (e.type === 'T') e.rev = true; if (e.type === 'Y') { e.h = 2 * T; e.y = e.y0 - 2 * T; } if (e.type === 'J' || e.type === 't' || e.type === 'z' || e.type === 'I') e.mode = 2; if (e.type === 'f') { e.out = true; e.y = e.y0 - 20; } if (e.type === 'H') e.a = 0.5; if (e.type === 'K') { e.x = e.cx + e.r * 0.7; e.y = e.cy - e.r * 0.7; } if (e.type === 'z') e.len = 1.6 * T; if (e.type === 'q') e.o = 0; }
    r.time = 1; const g2 = off.getContext('2d'); g2.clearRect(0, 0, SW, SH);
    g2.drawImage(r.tiles, 0, 0, SW, SH); r.fluids(g2, st, V.REGIONS[lvl.region], 'back'); r.fluids(g2, st, V.REGIONS[lvl.region], 'front');
    if (ch === 'D') r.door(g2, st); for (const e of st.ents) r.ent(g2, e, st, V.REGIONS[lvl.region]);
    if (ch === 'P') r.player(g2, st.p, st, { look: look(), gear: S.gear });
    const sz = big[ch] ? 3.4 : (ch === 'J' || ch === 't') ? 3.4 : 2.4, cx = (ox + (big[ch] && !'HKwqI'.includes(ch) ? 1 : 0.5)) * T, cy = (oy + 0.5 - (ch === 'J' || ch === 't' ? 1 : 0)) * T;
    g.drawImage(off, cx - sz * T / 2, cy - sz * T / 2, sz * T, sz * T, 0, 0, 90, 90);
    return (TOOLICON[ch] = c);
  }
  function buildPalette() {
    const cats = [...new Set(V.TOOLS.map(t => t[2]))], p = $('#epal');
    p.innerHTML = `<div class="seg" style="width:100%;margin-bottom:6px">${[['paint', 'Paint'], ['select', 'Edit'], ['rotate', 'Rotate']].map(([m, l]) => `<button class="${ED.mode === m ? 'on' : ''}" data-mode="${m}" style="flex:1">${l}</button>`).join('')}</div>` + cats.map(c => `<h4>${c}</h4><div class="tools">${V.TOOLS.filter(t => t[2] === c).map(t => `<button class="tool ${ED.tool === t[0] && ED.mode === 'paint' ? 'on' : ''}" data-tool="${esc(t[0])}" title="${esc(t[1])}"></button>`).join('')}</div>`).join('');
    $$('#epal .tool').forEach(b => { const ch = b.dataset.tool, t = V.TOOLS.find(t => t[0] === ch); const ic = toolIcon(ch).cloneNode(); ic.getContext('2d').drawImage(toolIcon(ch), 0, 0); b.appendChild(ic); b.insertAdjacentHTML('beforeend', `<span>${esc(t[1])}</span>`); });
  }
  $('#epal').onclick = e => {
    const m = e.target.closest('[data-mode]'); if (m) { ED.mode = m.dataset.mode; sfx('click'); buildPalette(); drawProps(); return; }
    const t = e.target.closest('[data-tool]'); if (t) { ED.tool = t.dataset.tool; ED.mode = 'paint'; sfx('click'); buildPalette(); drawProps(); }
  };
  function cellAt(e) { const r = ecv.getBoundingClientRect(); return { x: Math.floor((e.clientX - r.left) / r.width * W), y: Math.floor((e.clientY - r.top) / r.height * H) }; }
  function pushUndo() { ED.undo.push(JSON.stringify({ r: ED.rows, p: ED.props })); if (ED.undo.length > 60) ED.undo.shift(); }
  function setCell(x, y, ch) {
    if (x < 0 || y < 0 || x >= W || y >= H) return false; const cur = ED.rows[y][x]; if (cur === ch) return false;
    if ((cur === 'P' || cur === 'D') && ch !== cur && ED.mode === 'paint' && ch !== '.') return false;
    if (ch === 'P' || ch === 'D') for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (ED.rows[yy][xx] === ch) ED.rows[yy][xx] = '.';
    if (ch === '.' && (x === 0 || x === W - 1 || y === 0)) ch = '#';
    ED.rows[y][x] = ch; delete ED.props.ents[x + ',' + y]; ED.dirty = true; ED.cleared = false; return true;
  }
  ecv.addEventListener('contextmenu', e => e.preventDefault());
  ecv.addEventListener('pointerdown', e => {
    const c = cellAt(e); ecv.setPointerCapture(e.pointerId);
    if (ED.pickDoor) { ED.props.door.push([c.x, c.y]); ED.pickDoor = false; ED.dirty = true; drawProps(); sfx('door'); toast('Door move ' + ED.props.door.length + ' added'); return; }
    if (ED.mode === 'rotate') { const ch = ED.rows[c.y][c.x]; if (V.ROT[ch]) { pushUndo(); ED.rows[c.y][c.x] = V.ROT[ch]; ED.dirty = true; sfx('click'); } else toast('Rotate works on spikes'); return; }
    if (ED.mode === 'select') { ED.sel = c; drawProps(); ED.dirty = true; sfx('click'); return; }
    pushUndo(); ED.paint = e.button === 2 ? '.' : ED.tool; if (setCell(c.x, c.y, ED.paint)) sfx('click');
  });
  ecv.addEventListener('pointermove', e => { const c = cellAt(e); ED.hover = c; ED.dirty = true; if (ED.paint) setCell(c.x, c.y, ED.paint); });
  ecv.addEventListener('pointerup', () => { ED.paint = false; });
  ecv.addEventListener('pointerleave', () => { ED.hover = null; ED.dirty = true; });
  function edKey(e) {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); undo(); }
    if (e.code === 'KeyR' && ED.mode === 'paint' && V.ROT[ED.tool]) { ED.tool = V.ROT[ED.tool]; buildPalette(); toast('Spike direction: ' + { '^': 'up', '>': 'right', 'v': 'down', '<': 'left' }[ED.tool]); }
  }
  function undo() { const u = ED.undo.pop(); if (!u) { toast('Nothing to undo'); return; } const o = JSON.parse(u); ED.rows = o.r; ED.props = o.p; ED.dirty = true; drawProps(); sfx('click'); }
  $('#eUndo').onclick = undo;
  $('#eClear').onclick = () => { if (!confirm('Clear the whole room?')) return; pushUndo(); ED.rows = blankRows(); ED.props = { ents: {}, door: [] }; ED.dirty = true; drawProps(); };
  $('#eRegion').onchange = e => { ED.region = +e.target.value; ED.dirty = true; };
  $('#eBack').onclick = () => { sfx('click'); toTitle(); };
  $('#eMine').onclick = () => open('rooms');
  $('#eSave').onclick = () => { saveRoom(); toast('Saved to My rooms'); sfx('buy'); };
  function saveRoom() { const L = edLevel(); ED.id = L.id; const i = S.myRooms.findIndex(r => r.id === L.id); if (i >= 0) S.myRooms[i] = L; else S.myRooms.push(L); save(); return L; }
  function check() { let p = 0, d = 0; ED.rows.forEach(r => r.forEach(c => { if (c === 'P') p++; if (c === 'D') d++; })); return p !== 1 ? 'Place one Start (P).' : d !== 1 ? 'Place one Door (D).' : null; }
  $('#eTest').onclick = () => { const err = check(); if (err) { toast(err); return; } sfx('click'); ED.testing = true; play(edLevel(), { custom: true }); };
  function backToEditor() { ED.testing = false; go('editor'); sizeEd(); if (ED.cleared) toast('Cleared! You can publish this room now.', 3000); }
  $('#ePub').onclick = () => {
    const err = check(); if (err) { toast(err); return; }
    if (!keyActive()) { toast(S.creator ? 'Your Creator Key expired. Renew it to publish.' : 'Publishing needs a Creator Key.', 3000); open('store'); return; }
    if (!ED.cleared) { toast('Clear your room once in Test before publishing. Fair is fair.', 3500); return; }
    const L = saveRoom(); if (!S.published.find(p => p.id === L.id)) S.published.push({ id: L.id, at: Date.now() }); save(); sfx('win'); showShare(L);
  };
  function drawProps() {
    const P = $('#eprop'); let h = '';
    if (ED.mode === 'paint') { const t = V.TOOLS.find(t => t[0] === ED.tool); h = `<h4>${esc(t ? t[1] : 'Tool')}</h4><p class="mut">${TIPS[ED.tool] || ''}</p><p class="mut" style="font-size:.8rem">Drag to paint. Right-click to erase. ${V.ROT[ED.tool] ? 'Press R to turn spikes.' : ''} Use <b>Edit</b> to change a placed trap's speed and timing.</p>`; }
    else if (ED.mode === 'rotate') h = '<h4>Rotate</h4><p class="mut">Click a spike to turn it: up, right, down, left.</p>';
    else if (!ED.sel) h = '<h4>Edit</h4><p class="mut">Click a trap, platform, monster or the door to change its settings.</p>';
    else {
      const { x, y } = ED.sel, ch = ED.rows[y][x], t = V.TOOLS.find(t => t[0] === ch), cfg = V.CONFIG[ch], ep = ED.props.ents[x + ',' + y] || {};
      h = `<h4>${esc(t ? t[1] : 'Empty')} <span class="mut" style="font-size:.8rem">(${x}, ${y})</span></h4>`;
      if (!cfg) h += '<p class="mut">No settings for this tile.</p>';
      else cfg.forEach(k => {
        if (k === 'speed') h += `<label>Speed</label>${seg('speed', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']], ep.speed || 'normal')}`;
        if (k === 'trig') h += `<label>Trigger distance: <b>${(ep.trig || DEFT[ch]).toFixed(1)}</b> tiles</label><input type="range" min="0.8" max="6" step="0.2" value="${ep.trig || DEFT[ch]}" data-ep="trig" style="width:100%">`;
        if (k === 'delay') h += `<label>Delay before it drops: <b>${(ep.delay || DEFD[ch]).toFixed(2)}</b> s</label><input type="range" min="0.1" max="1.5" step="0.05" value="${ep.delay || DEFD[ch]}" data-ep="delay" style="width:100%">`;
        if (k === 'range') h += `<label>Travel: <b>${ep.range || DEFR[ch]}</b> tiles</label><input type="range" min="1" max="10" step="1" value="${ep.range || DEFR[ch]}" data-ep="range" style="width:100%">`;
        if (k === 'moves') h += `<label>Door moves (the door runs away when you get close)</label>${ED.props.door.map((m, i) => `<div class="row" style="margin:4px 0"><span class="pill">${i + 1}: (${m[0]}, ${m[1]})</span><button class="btn sm red" data-dm="${i}">×</button></div>`).join('') || '<p class="mut">None yet.</p>'}<button class="btn sm blue" id="addMove">Add move: click a tile</button>`;
      });
    }
    h += `<div class="keyst ${keyActive() ? '' : 'bad'}">${keyActive() ? 'Creator Key active: you can publish.' : S.creator ? 'Creator Key expired: publishing is locked.' : 'Build and test for free. Publishing needs a Creator Key.'}</div>`;
    P.innerHTML = h;
  }
  const TIPS = { H: 'Heavy hammer on a chain. Place it under a ceiling block.', K: 'A blade circling around a hub.', U: 'Cannon that fires fireballs on a timer. Mount it next to a wall.', O: 'Explodes when touched or shot. Shoot it from far away.', I: 'Electric beam from the block above down to the floor. Turns on and off.', A: 'Wooden crate. Two shots break it.', N: 'Solid stone block.', a: 'Drops when stepped on, comes back later.', k: 'Wooden planks that snap soon after you step on them.', p: 'Walk into it to push it. Use it to climb high walls.', i: 'Solid ice. You slide and cannot stop quickly.', j: 'Sticky slime. Slow steps and a weak jump.', t: 'Vent that releases deadly gas three tiles high, on a timer.', z: 'Laser emitter. The beam fires across the room on a timer.', w: 'A three-tile wall that slides back and forth. It can squash you.', q: 'Gate that opens and closes on a timer. Do not stand under it.', y: 'The door stays locked until the hero picks up every key.', c: 'Touch the flag to respawn here after dying.', u: 'A hole with no bottom. Erases ground.', '>': 'Spikes on a wall. Turn them with R.', '#': 'Solid ground and walls.', '^': 'Classic spikes. Turn them with R.', W: 'Deep water. The hero cannot swim.', L: 'Lava. Instantly deadly.', B: 'Spring pad: launches the hero high.', Q: 'Looks exactly like ground. It is not.', F: 'Shakes, then falls once stepped on.', h: 'Invisible until the hero is close. Then it stabs.', n: 'Hangs from the ceiling. Drops when the hero walks under.', C: 'Slams down when the hero is close, then rises again.', G: 'Swinging blade. Place it under a ceiling block.', J: 'Burst of fire on a timer. It warns first.', S: 'Spinning saw.', M: 'Saw that slides left and right.', X: 'Disappears soon after landing, comes back later.', T: 'Invisible until hit from below.', Y: 'A wall that bursts out of the floor in front of the hero.', m: 'Slides left and right.', e: 'Goes up and down.', l: 'Floats on water and drifts.', E: 'Slow slime. One shot.', Z: 'Walker. Three shots.', R: 'Flies in a wave and dives at the hero.', b: 'Flies toward the hero.', g: 'Floats through walls toward the hero. Two shots.', f: 'Jumps out of water or lava.', o: 'Coins buy outfits and gear.', P: 'Where the hero starts. One per room.', D: 'The exit. One per room. Add door moves in Edit mode.', '.': 'Erase tiles.' };
  const DEFT = { h: 1.6, n: 2.2, C: 2.5, Y: 4 }, DEFD = { F: 0.35, X: 0.45, a: 0.45, k: 0.3 }, DEFR = { m: 3, e: 6, l: 4, w: 3 };
  $('#eprop').addEventListener('click', e => {
    const s = e.target.closest('[data-seg] button'); if (s && ED.sel) { epSet('speed', s.dataset.v); return; }
    const d = e.target.closest('[data-dm]'); if (d) { ED.props.door.splice(+d.dataset.dm, 1); ED.dirty = true; drawProps(); return; }
    if (e.target.closest('#addMove')) { ED.pickDoor = true; toast('Click where the door should jump to'); }
  });
  $('#eprop').addEventListener('input', e => { const r = e.target.closest('[data-ep]'); if (r) epSet(r.dataset.ep, +r.value, true); });
  function epSet(k, v, soft) { const key = ED.sel.x + ',' + ED.sel.y; ED.props.ents[key] = Object.assign(ED.props.ents[key] || {}, { [k]: v }); ED.dirty = true; ED.cleared = false; if (soft) { const lab = e => e; void lab; const l = $(`#eprop [data-ep="${k}"]`).previousElementSibling.querySelector('b'); if (l) l.textContent = k === 'delay' ? v.toFixed(2) : k === 'range' ? v : v.toFixed(1); } else drawProps(); }
  function edFrame(dt) {
    ER.time += dt; if (!ED.dirty && !ED.anim) return; ED.dirty = false;
    const L = edLevel(), prep = V.prepare(L); ER.ri = L.region; ER.setLevel(prep, L.region); ER.amb = ER.amb.length ? ER.amb : [];
    const st = structuredClone(prep.init); st.look = look();
    ER.parts = []; ER.draw(st, { dt: 0, look: look(), gear: S.gear, hint: true });
    const g = ER.g, sx = ecv.width / SW; g.setTransform(sx, 0, 0, sx, 0, 0);
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= W; x++) { g.moveTo(x * T, 0); g.lineTo(x * T, SH); } for (let y = 0; y <= H; y++) { g.moveTo(0, y * T); g.lineTo(SW, y * T); } g.stroke();
    g.font = "12px 'Lilita One', sans-serif"; g.textAlign = 'center';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = ED.rows[y][x]; if (c === 'T') { g.strokeStyle = 'rgba(255,210,63,.8)'; g.setLineDash([3, 3]); g.strokeRect(x * T + 2, y * T + 2, T - 4, T - 4); g.setLineDash([]); } if (c === 'Q') { g.fillStyle = 'rgba(255,90,106,.35)'; g.fillRect(x * T, y * T, T, 4); } if (c === 'h') { g.fillStyle = 'rgba(255,90,106,.8)'; g.fillText('hidden', x * T + 15, y * T + 26); } if (ED.props.ents[x + ',' + y]) { g.fillStyle = '#5ad1ff'; g.beginPath(); g.arc(x * T + 26, y * T + 4, 4, 0, 7); g.fill(); } }
    ED.props.door.forEach((m, i) => { g.globalAlpha = 0.55; g.fillStyle = '#c99bff'; g.fillRect(m[0] * T + 3, m[1] * T - T + 6, T - 6, 2 * T - 6); g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillText('door ' + (i + 1), m[0] * T + 15, m[1] * T - T + 2); });
    if (ED.sel && ED.mode === 'select') { g.strokeStyle = '#ffb03d'; g.lineWidth = 3; g.strokeRect(ED.sel.x * T, ED.sel.y * T, T, T); }
    if (ED.hover) { g.strokeStyle = ED.pickDoor ? '#c99bff' : 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.strokeRect(ED.hover.x * T + 1, ED.hover.y * T + 1, T - 2, T - 2); }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------- resize / boot ----------
  function onResize() { sizeBg(); fitStage(); if (screen === 'editor') sizeEd(); if (W3.on) w3size(); }
  addEventListener('resize', onResize);

  async function boot() {
    onResize(); const bar = $('#bootBar'), msg = $('#bootMsg');
    const steps = [['Unpacking art…', () => V.SPR && V.SPR.load()], ['Tuning sounds…', () => loadSamples()], ['Painting skies…', () => V.REGIONS.forEach((r, i) => V.bgFor(i))], ['Building rooms…', () => V.LEVELS.forEach(L => thumb(L))], ['Hiding traps…', () => V.LEVELS.forEach(L => V.prepare(L))], ['Waking the narrator…', () => document.fonts && document.fonts.ready]];
    for (let i = 0; i < steps.length; i++) { msg.textContent = steps[i][0]; await steps[i][1](); bar.style.width = ((i + 1) / steps.length * 100) + '%'; await new Promise(r => setTimeout(r, 120)); }
    msg.textContent = 'Ready. Turn your sound on.'; $('#tap').hidden = false;
    requestAnimationFrame(frame);
    const start = () => {
      audio(); if (AC && AC.state === 'suspended') AC.resume(); try { speechSynthesis && speechSynthesis.getVoices(); } catch (e) { }
      if (Q.has('demo')) { G.watch = true; play(+Q.get('level') || V.LEVELS[0].id, { bot: true }); G.watch = true; return; }
      if (Q.has('level')) { play(+Q.get('level')); return; }
      toTitle();
    };
    $('#tap').onclick = start;
    if (Q.has('auto') || Q.has('demo')) start();
  }

  // Test hooks
  window.__vr = { startEndless, drawWorld, audioTap() { audio(); const d = AC.createMediaStreamDestination(); master.connect(d); const o = AC.createOscillator(), g = AC.createGain(); g.gain.value = 0.0005; o.frequency.value = 40; o.connect(g); g.connect(d); o.start(); return d.stream; }, N, S, G, ED, play, toMap, toTitle, openEditor, encode, decode, open, close, go, say, sayText, command, act, takeOver, save, get screen() { return screen; }, skipAd() { clearInterval(adT); $('#adSkip').disabled = false; $('#adSkip').click(); } };
  boot();
})(window.VR);
