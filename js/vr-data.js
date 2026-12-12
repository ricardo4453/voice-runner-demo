/* Voice Runner demo: game data (levels, regions, narrator lines, outfits, gear, editor tools) */
window.VR = window.VR || {};
(function (V) {
  const W = 32, H = 18, T = 30;
  V.W = W; V.H = H; V.T = T;

  function base() {
    const g = [];
    for (let y = 0; y < H; y++) { const r = []; for (let x = 0; x < W; x++) r.push(y === 0 || x === 0 || x === W - 1 || y >= 14 ? '#' : '.'); g.push(r); }
    return g;
  }
  V.base = base;
  // Level builder. pit(a,b,fill): fill 'W' water, 'L' lava, 'u' bottomless, otherwise a spike pit.
  function R(id, name, region, diff, fn, props) {
    const g = base();
    const box = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; };
    const set = (x, y, c) => { g[y][x] = c; };
    const pit = (a, b, fill) => {
      box(a, 14, b, 17, '.');
      if (fill === 'W' || fill === 'L') box(a, 15, b, 17, fill);
      else if (fill === 'u') { /* bottomless */ }
      else { box(a, 16, b, 16, '^'); box(a, 17, b, 17, '#'); }
    };
    fn(box, set, pit);
    return { id, name, region, diff, rows: g.map(r => r.join('')), props: props || {} };
  }

  V.REGIONS = [
    { key: 'valley', name: 'Green Valley', lvl: 1, blurb: 'Grass, rivers, drifting logs, birds and falling leaves.',
      sky: ['#86cff2', '#fde3b6'], orb: '#fff4c9', orbR: 46, orbX: 760, orbY: 105, layers: ['#a9c4d4', '#7fb070', '#4c7d45'],
      tile: { top: '#62b84f', top2: '#86d46a', body: '#8a5a3b', dark: '#5e3b26', side: '#6a4129' }, fx: 'leaves', music: 0,
      names: { E: 'Slime', Z: 'Boar', R: 'Bird', f: 'Fish' } },
    { key: 'desert', name: 'Desert Ruins', lvl: 2, blurb: 'Pyramids, sandstorms, swinging traps and pyramid blades.',
      sky: ['#ffb36b', '#ffe3a6'], orb: '#fff1c4', orbR: 70, orbX: 700, orbY: 150, layers: ['#eab98a', '#d69a5d', '#b57a44'],
      tile: { top: '#f0cf8a', top2: '#f7dfa8', body: '#c99a5b', dark: '#9c7240', side: '#a87b45' }, fx: 'sand', music: 1,
      names: { E: 'Sand slime', Z: 'Scorpion', R: 'Vulture', f: 'Sand fish' } },
    { key: 'frozen', name: 'Frozen Peaks', lvl: 3, blurb: 'Snow, ice platforms, slippery surfaces and falling icicles.',
      sky: ['#1d3557', '#7fb2d9'], orb: '#f4fbff', orbR: 34, orbX: 790, orbY: 90, layers: ['#9fb9d3', '#6f8fb2', '#3e5f7d'],
      tile: { top: '#f4fbff', top2: '#ffffff', body: '#7ea6c6', dark: '#56809f', side: '#628aa9' }, fx: 'snow', music: 2, stars: 1, aurora: 1,
      names: { E: 'Snow slime', Z: 'Yeti', R: 'Ice bird', f: 'Ice fish' } },
    { key: 'volcano', name: 'Volcano Core', lvl: 4, blurb: 'Lava, fire jets, eruptions and dangerous falling rocks.',
      sky: ['#1a0a0a', '#6b1d10'], orb: '#ff9a4a', orbR: 0, orbX: 640, orbY: 120, layers: ['#3a1a16', '#26110e', '#160907'],
      tile: { top: '#4a3632', top2: '#5c4540', body: '#2c1f1d', dark: '#1d1413', side: '#231817', glow: '#ff6a2a' }, fx: 'embers', music: 3,
      names: { E: 'Magma slime', Z: 'Golem', R: 'Fire bird', f: 'Lava blob' } },
    { key: 'haunted', name: 'Haunted Castle', lvl: 5, blurb: 'Ghosts, bats, fog, lightning and moving rooms.',
      sky: ['#0d0820', '#3b2a5c'], orb: '#f3eed2', orbR: 40, orbX: 780, orbY: 100, layers: ['#2c2246', '#1f1835', '#130e22'],
      tile: { top: '#6b7a55', top2: '#7f9064', body: '#4a4458', dark: '#35303f', side: '#3e3949' }, fx: 'fog', music: 4, stars: 1, lightning: 1,
      names: { E: 'Ghoul slime', Z: 'Skeleton', R: 'Crow', f: 'Swamp fish' } }
  ];

  // 15 playable levels, numbered inside the 100-level map (20 per region). Difficulty rises from region 1 to 5.
  V.LEVELS = [
    R(1, 'Trust Me', 0, 'Easy', (b, s, p) => {
      s(2, 13, 'P'); [5, 6, 7].forEach(x => s(x, 12, 'o')); p(10, 12, 'W'); s(15, 13, 'A'); s(19, 13, 'E'); s(21, 12, 'o'); s(25, 13, 'h'); s(30, 13, 'D');
    }),
    R(2, 'Falling for It', 0, 'Easy', (b, s, p) => {
      s(2, 13, 'P'); [4, 5, 6].forEach(x => s(x, 12, 'o')); b(8, 14, 13, 14, 'k'); b(8, 15, 13, 17, 'W'); s(16, 6, 'R');
      b(20, 6, 22, 6, '#'); s(21, 7, 'H'); s(24, 12, 'o'); s(18, 12, 'o'); s(30, 13, 'D');
    }, { door: [[16, 13]] }),
    R(3, 'River Run', 0, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); b(5, 14, 26, 14, '.'); b(5, 15, 26, 17, 'W'); b(14, 14, 16, 17, '#'); s(5, 14, 'l'); s(17, 14, 'l');
      s(11, 15, 'f'); s(21, 15, 'f'); s(20, 5, 'R'); s(8, 12, 'o'); s(22, 12, 'o'); s(15, 11, 'y'); s(14, 13, 'c'); b(28, 12, 28, 13, 'N'); s(30, 13, 'D');
    }, { ents: { '17,14': { range: 5 } } }),
    R(21, 'Sand Trap', 1, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); [4, 5, 6].forEach(x => s(x, 12, 'o')); b(10, 14, 11, 14, 'Q'); b(10, 15, 11, 15, '.'); b(10, 16, 11, 16, '^');
      s(15, 1, 'C'); s(19, 1, 'C'); s(17, 12, 'o'); s(23, 13, 'Z'); s(30, 13, 'N'); s(30, 12, 'U'); s(27, 13, 'D');
    }),
    R(22, "Mummy's Curse", 1, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); s(7, 13, 'J'); s(11, 13, 'J'); s(15, 13, 'J'); s(12, 13, 'j'); s(13, 13, 'j'); [9, 13, 17].forEach(x => s(x, 11, 'o'));
      p(20, 21); s(20, 10, 'T'); s(24, 13, 'O'); s(27, 13, 'Z'); s(30, 13, 'D');
    }),
    R(23, 'Pyramid Blades', 1, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); b(9, 6, 11, 6, '#'); b(15, 6, 17, 6, '#'); b(21, 6, 23, 6, '#'); s(10, 7, 'G'); s(16, 7, 'H'); s(22, 7, 'G');
      s(14, 3, 'R'); [13, 19, 25].forEach(x => s(x, 12, 'o')); s(27, 11, 'K'); s(30, 13, 'D');
    }, { door: [[19, 13], [30, 13]] }),
    R(41, 'Thin Ice', 2, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); b(2, 14, 6, 14, 'i'); p(7, 22); [8, 12, 16, 20].forEach(x => { s(x, 12, 'X'); s(x + 1, 10, 'o'); }); b(23, 14, 29, 14, 'i'); s(26, 13, 'E'); s(30, 13, 'D');
    }),
    R(42, 'Icicles', 2, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); b(5, 8, 27, 8, '#'); [8, 11, 14, 20, 23].forEach(x => s(x, 9, 'n')); b(5, 14, 12, 14, 'i'); s(14, 13, 'M');
      p(18, 21, 'u'); s(19, 13, 'a'); [10, 16, 24].forEach(x => s(x, 12, 'o')); s(30, 13, 'D');
    }),
    R(43, 'Avalanche', 2, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); b(4, 8, 9, 12, '#'); s(6, 13, 'p'); b(13, 10, 14, 13, '#'); s(15, 11, '>'); s(15, 12, '>'); s(13, 9, 'o'); s(14, 9, 'o');
      s(20, 13, 'Z'); s(24, 13, 'S'); s(27, 12, 'o'); s(30, 13, 'D');
    }),
    R(61, 'Rising Lava', 3, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); b(6, 12, 8, 12, '#'); b(11, 10, 13, 10, '#'); b(16, 8, 18, 8, '#'); b(21, 6, 23, 6, '#'); b(26, 4, 30, 4, '#');
      s(17, 1, 'n'); s(22, 1, 'n'); s(14, 3, 'b'); [7, 12, 17, 22].forEach((x, i) => s(x, [10, 8, 6, 4][i], 'o')); s(29, 3, 'D');
    }, { lava: { y0: 17.6, y1: 9.7, delay: 3, dur: 34 } }),
    R(62, 'Fire Walk', 3, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); p(6, 8, 'L'); p(10, 13, 'L'); s(11, 13, 'a'); p(16, 18, 'L'); s(20, 13, 'J'); s(22, 13, 'J'); p(25, 27, 'L');
      s(7, 15, 'f'); s(17, 15, 'f'); s(26, 15, 'f'); s(7, 11, 'o'); s(12, 11, 'o'); s(17, 11, 'o'); s(26, 11, 'o'); s(30, 13, 'D');
    }),
    R(63, 'Eruption', 3, 'Very hard', (b, s, p) => {
      s(2, 13, 'P'); s(8, 1, 'C'); s(11, 1, 'C'); s(15, 13, 'O'); b(17, 6, 19, 6, '#'); s(18, 7, 'G'); s(12, 4, 'b'); s(22, 3, 'b');
      s(24, 13, 'h'); s(26, 13, 'h'); s(10, 12, 'o'); s(20, 12, 'o'); s(25, 11, 'o'); s(30, 13, 'D');
    }, { door: [[21, 13]] }),
    R(81, 'Ghost Hall', 4, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); p(8, 9); s(8, 10, 'T'); s(12, 13, 't'); s(14, 6, 'g'); s(18, 4, 'b');
      b(16, 14, 17, 14, 'Q'); b(16, 15, 17, 15, '.'); b(16, 16, 17, 16, '^'); s(21, 13, 'Z'); b(26, 10, 28, 10, 'N'); s(27, 13, 'q');
      [12, 19, 24].forEach(x => s(x, 11, 'o')); s(30, 13, 'D');
    }),
    R(82, 'The Moving Room', 4, 'Very hard', (b, s, p) => {
      s(2, 13, 'P'); s(10, 13, 'Y'); s(18, 13, 'Y'); b(13, 8, 15, 8, '#'); s(14, 9, 'n'); s(15, 4, 'b');
      b(21, 9, 23, 9, 'N'); s(22, 10, 'I'); s(25, 13, 'w'); s(10, 9, 'o'); s(18, 9, 'o'); s(27, 9, 'o'); s(30, 13, 'D');
    }, { door: [[6, 13]], ents: { '25,13': { range: 2 } } }),
    R(83, 'Final Exam', 4, 'Almost impossible', (b, s, p) => {
      s(2, 13, 'P'); b(6, 14, 9, 14, 'F'); b(6, 15, 9, 17, 'L'); b(12, 6, 14, 6, '#'); s(13, 7, 'G'); s(15, 13, 'c'); p(17, 18); s(17, 10, 'T');
      b(20, 12, 20, 13, 'N'); s(21, 12, 'z'); b(26, 12, 26, 13, 'N'); s(26, 11, 'y'); s(20, 4, 'b'); s(25, 5, 'g'); s(19, 13, 'h');
      [8, 13].forEach(x => s(x, 12, 'o')); s(20, 11, 'o'); s(23, 10, 'o'); s(30, 13, 'D');
    }, { door: [[11, 13], [30, 13]] })
  ];
  // Room World: sample community rooms (demo data, fictional creators). Same format as rooms made in the Room Creator.
  const M = (L, creator, plays, likes, clear, days, tags) => Object.assign(L, { creator, plays, likes, clear, days, tags });
  V.COMMUNITY = [
    M(R('w1', 'Barrel Party', 1, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); s(9, 13, 'O'); s(12, 13, 'Z'); [5, 15, 20].forEach(x => s(x, 12, 'o')); s(18, 13, 'O'); s(21, 13, 'E'); s(30, 13, 'N'); s(30, 12, 'U'); s(27, 13, 'D');
    }), 'BarrelBob', 18420, 2210, 41, 2, ['barrels', 'cannon']),
    M(R('w2', 'Bridge of Lies', 0, 'Easy', (b, s, p) => {
      s(2, 13, 'P'); b(6, 14, 13, 14, 'k'); b(6, 15, 13, 17, 'W'); s(10, 15, 'f'); p(18, 21, 'u'); s(19, 13, 'a'); [8, 11, 20, 25].forEach(x => s(x, 11, 'o')); s(24, 13, 'h'); s(30, 13, 'D');
    }), 'MossyMira', 25110, 3105, 63, 9, ['bridge', 'pits']),
    M(R('w3', 'Slide to Death', 2, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); b(3, 14, 28, 14, 'i'); p(11, 12); p(19, 20); b(6, 8, 26, 8, '#'); [8, 16, 24].forEach(x => s(x, 9, 'n')); [7, 15, 23].forEach(x => s(x, 12, 'o')); s(26, 13, 'E'); s(30, 13, 'D');
    }), 'IcyKai', 9870, 1544, 22, 4, ['ice', 'icicles']),
    M(R('w4', 'Gas Station', 4, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); s(8, 13, 't'); s(12, 13, 't'); s(16, 13, 't'); s(14, 6, 'b'); b(21, 10, 23, 10, 'N'); s(22, 13, 'q'); [10, 14, 18, 26].forEach(x => s(x, 10, 'o')); s(27, 13, 'Z'); s(30, 13, 'D');
    }), 'GhostGus', 7320, 980, 18, 1, ['gas', 'gate']),
    M(R('w5', 'Laser Tag', 3, 'Very hard', (b, s, p) => {
      s(2, 13, 'P'); b(7, 12, 7, 13, 'N'); s(8, 12, 'z'); b(13, 12, 13, 13, 'N'); b(18, 12, 18, 13, 'N'); s(19, 12, 'z'); b(24, 12, 24, 13, 'N'); s(15, 1, 'n'); s(21, 3, 'b');
      [7, 13, 18, 24].forEach(x => s(x, 10, 'o')); s(30, 13, 'D');
    }), 'LavaLeo', 5410, 1120, 11, 6, ['lasers']),
    M(R('w6', 'Key Hunt', 0, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); b(14, 9, 18, 9, '#'); s(16, 8, 'y'); s(11, 14, 'B'); s(8, 13, 'A'); s(22, 13, 'A'); s(23, 13, 'A'); s(16, 13, 'E'); s(25, 13, 'h'); [15, 17].forEach(x => s(x, 8, 'o')); s(30, 13, 'D');
    }), 'PixelPia', 14200, 2790, 48, 12, ['key', 'spring']),
    M(R('w7', 'Hammer Time', 1, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); b(7, 6, 9, 6, '#'); s(8, 7, 'H'); b(14, 6, 16, 6, '#'); s(15, 7, 'H'); b(21, 6, 23, 6, '#'); s(22, 7, 'H'); s(27, 11, 'K'); [11, 18, 25].forEach(x => s(x, 12, 'o')); s(30, 13, 'D');
    }), 'TrapLord99', 11650, 1890, 27, 3, ['hammers']),
    M(R('w8', 'Push It', 2, 'Very hard', (b, s, p) => {
      s(2, 13, 'P'); b(4, 8, 9, 12, '#'); s(6, 13, 'p'); b(13, 10, 14, 13, '#'); s(15, 11, '>'); s(15, 12, '>'); s(20, 13, 'w'); s(13, 9, 'o'); s(26, 12, 'o'); s(30, 13, 'D');
    }, { ents: { '20,13': { range: 4 } } }), 'NoJumpNina', 4380, 760, 9, 0, ['puzzle', 'moving wall'])
  ];
  V.levelById = id => V.LEVELS.find(l => l.id === id);

  // Narrator lines: [text, mood]. Moods change the voice: sweet, excited, mock, evil, laugh.
  V.LINES = {
    title: [['Oh, a new player! I promise I will be very helpful.', 'sweet'], ['Welcome back. I missed watching you fail.', 'evil'], ['Press play. Nothing bad will happen. Probably.', 'sweet']],
    start: [['Here we go. I believe in you. Mostly.', 'sweet'], ['New room! Totally safe. I checked.', 'sweet'], ['Relax. I designed this one myself.', 'evil'], ['Oh look, a new victim. I mean, player!', 'excited']],
    encourage: [['Yeah, jump now. Trust me!', 'excited'], ["Come on, you've got this. Probably.", 'sweet'], ["Don't think too much. Just jump!", 'excited'], ['Trust me. What could possibly go wrong?', 'sweet'], ['Easy. Even you can do this.', 'mock']],
    danger: [['Nothing suspicious here. Keep going.', 'sweet'], ["I'd definitely walk over that.", 'sweet'], ["You're doing great. Don't stop now.", 'excited'], ['Are you sure you want to go that way?', 'mock']],
    death: [['HAHAHA! I knew that would happen!', 'laugh'], ['Oh no! What a terrible surprise!', 'mock'], ['You actually trusted me?', 'laugh'], ['Well, that was embarrassing.', 'mock'], ['Better luck next time!', 'sweet'], ["I told you to jump. I never said you'd survive!", 'laugh']],
    lava: [['Toasty!', 'laugh'], ['Medium rare. Just how I like it.', 'evil']],
    water: [['Swimming lessons? No? Okay.', 'mock'], ['Splash! Nailed it.', 'laugh']],
    blade: [["Now that's a close shave.", 'laugh']],
    crush: [['Flat. Like your jokes.', 'mock']],
    monster: [['He just wanted a hug.', 'mock']],
    streak: [['Should I call someone?', 'mock'], ['Want me to make it easier? Just kidding.', 'evil'], ['I could watch this all day. Oh wait, I do.', 'laugh']],
    win: [['Oh! You actually made it?', 'mock'], ['Lucky you!', 'mock'], ["Don't get too confident.", 'evil'], ["Fine. I'll give you that one.", 'mock']],
    door: [['Oops. Did the door move? Weird.', 'laugh'], ['The door needed some exercise.', 'evil'], ['Who moved the door? Not me.', 'sweet']],
    kill: [['Rude. He had a family.', 'mock'], ['Nice shot. For once.', 'mock'], ['Violence! I love it.', 'excited']],
    idle: [['Are you scared? You should be.', 'evil'], ["Take your time. The traps aren't going anywhere.", 'mock']],
    shield: [['A shield? Cheater.', 'mock']],
    ad: [['Ad break. I need to pay rent too.', 'mock']],
    voice: [['Voice control on. Say jump, go, stop, or restart.', 'sweet']],
    boom: [['Kaboom! I said the barrel was decorative.', 'laugh'], ['Well, that escalated.', 'mock']],
    zap: [['Shocking. Truly shocking.', 'laugh'], ['That tickled? No? Sorry.', 'mock']],
    gas: [['Deep breaths! Oh wait, no.', 'laugh'], ['Smells like victory. Not yours.', 'evil']],
    key: [['A key! I wonder what it opens. A trap, probably.', 'sweet'], ['Fine, take the key. It will not help.', 'mock']],
    locked: [['Locked! Did you forget something?', 'laugh'], ['No key, no exit. Rules are rules.', 'evil']],
    checkpoint: [['A checkpoint. How generous of me.', 'mock'], ['Saved. You will need it.', 'evil']]
  };
  V.MOODS = { sweet: { pitch: 1.25, rate: 1.0 }, excited: { pitch: 1.45, rate: 1.15 }, mock: { pitch: 0.95, rate: 0.95 }, evil: { pitch: 0.6, rate: 0.85 }, laugh: { pitch: 0.7, rate: 1.0 } };

  V.OUTFITS = [
    { id: 'classic', name: 'Classic', price: 0, body: '#1b1414', acc: '#e0643c' },
    { id: 'ninja', name: 'Ninja', price: 200, body: '#22263b', acc: '#e23b3b' },
    { id: 'knight', name: 'Knight', price: 350, body: '#9aa4b1', acc: '#d9b13b' },
    { id: 'pirate', name: 'Pirate', price: 400, body: '#8a2424', acc: '#1b1414' },
    { id: 'astro', name: 'Astronaut', price: 500, body: '#eef2f6', acc: '#4aa3ff' },
    { id: 'robot', name: 'Robot', price: 600, body: '#2f8f8a', acc: '#ffd23f' },
    { id: 'gold', name: 'VIP Gold', price: 0, vip: true, body: '#d9a521', acc: '#fff3b0' }
  ];
  V.GEAR = {
    weapon: [{ id: 'blaster', name: 'Blaster', price: 0, desc: 'One fast shot' }, { id: 'spread', name: 'Spread gun', price: 300, desc: 'Three shots at once' }, { id: 'laser', name: 'Laser', price: 600, desc: 'A beam through every enemy' }],
    boots: [{ id: 'normal', name: 'Sneakers', price: 0, desc: 'Standard jump' }, { id: 'spring', name: 'Spring boots', price: 250, desc: 'Jump a little higher' }, { id: 'feather', name: 'Feather boots', price: 350, desc: 'Fall slowly' }],
    charm: [{ id: 'none', name: 'No charm', price: 0, desc: 'Nothing equipped' }, { id: 'magnet', name: 'Coin magnet', price: 200, desc: 'Pulls nearby coins' }, { id: 'shield', name: 'Bubble shield', price: 400, desc: 'Survive one hit per try' }]
  };
  V.DIFFS = { easy: { k: 0.75, label: 'Easy', hint: true }, normal: { k: 1, label: 'Normal' }, hard: { k: 1.2, label: 'Hard' }, extreme: { k: 1.4, label: 'Extreme' } };

  // Editor palette: [char, name, category]. Rotatable spikes cycle ^ > v <.
  // Categories follow the obstacle catalog: A movement, B terrain, C attack, D platforms, E mechanical, F additional.
  V.TOOLS = [
    ['G', 'Swinging blade', 'Movement traps'], ['H', 'Pendulum hammer', 'Movement traps'], ['S', 'Rotating saw', 'Movement traps'], ['K', 'Spinning blade', 'Movement traps'], ['M', 'Moving saw', 'Movement traps'], ['e', 'Moving platform', 'Movement traps'],
    ['#', 'Ground', 'Dangerous terrain'], ['^', 'Floor spikes', 'Dangerous terrain'], ['>', 'Wall spikes', 'Dangerous terrain'], ['L', 'Lava pit', 'Dangerous terrain'], ['W', 'Water pit', 'Dangerous terrain'], ['u', 'Bottomless pit', 'Dangerous terrain'], ['Q', 'Fake floor', 'Dangerous terrain'], ['h', 'Hidden spike', 'Dangerous terrain'],
    ['U', 'Fireball shooter', 'Attack and damage'], ['J', 'Fire jet', 'Attack and damage'], ['n', 'Falling rocks', 'Attack and damage'], ['O', 'Explosive barrel', 'Attack and damage'], ['I', 'Electric barrier', 'Attack and damage'],
    ['A', 'Breakable box', 'Platforms and structures'], ['N', 'Stone block', 'Platforms and structures'], ['a', 'Falling platform', 'Platforms and structures'], ['m', 'Sliding platform', 'Platforms and structures'], ['k', 'Breakable bridge', 'Platforms and structures'], ['F', 'Collapsing floor', 'Platforms and structures'], ['X', 'Vanishing platform', 'Platforms and structures'], ['l', 'Log', 'Platforms and structures'],
    ['B', 'Spring trap', 'Mechanical traps'], ['p', 'Push block', 'Mechanical traps'], ['C', 'Crushing machine', 'Mechanical traps'], ['i', 'Slippery ice', 'Mechanical traps'], ['j', 'Sticky slime', 'Mechanical traps'], ['Y', 'Rising wall', 'Mechanical traps'], ['T', 'Invisible block', 'Mechanical traps'],
    ['t', 'Toxic gas', 'Additional obstacles'], ['z', 'Laser beam', 'Additional obstacles'], ['w', 'Moving wall', 'Additional obstacles'], ['q', 'Timed gate', 'Additional obstacles'], ['y', 'Key and lock', 'Additional obstacles'], ['c', 'Checkpoint', 'Additional obstacles'],
    ['E', 'Slime', 'Monsters'], ['Z', 'Walker', 'Monsters'], ['R', 'Bird', 'Monsters'], ['b', 'Bat', 'Monsters'], ['g', 'Ghost', 'Monsters'], ['f', 'Jumping fish', 'Monsters'],
    ['o', 'Coin', 'Items'], ['P', 'Start', 'Items'], ['D', 'Door', 'Items'], ['.', 'Eraser', 'Items']
  ];
  V.ROT = { '^': '>', '>': 'v', 'v': '<', '<': '^' };
  V.CONFIG = { F: ['delay'], h: ['trig'], n: ['trig'], C: ['trig', 'speed'], G: ['speed'], J: ['speed'], M: ['speed'], m: ['speed', 'range'], e: ['speed', 'range'], l: ['speed', 'range'], X: ['delay'], Y: ['trig'], H: ['speed'], K: ['speed'], U: ['speed'], a: ['delay'], k: ['delay'], t: ['speed'], z: ['speed'], I: ['speed'], w: ['speed', 'range'], q: ['speed'], E: ['speed'], Z: ['speed'], R: ['speed'], b: ['speed'], g: ['speed'], f: ['speed'], D: ['moves'] };
})(window.VR);
