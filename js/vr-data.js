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
  // Level builder. pit(a,b,fill): fill 'W' water, 'L' lava, otherwise a spike pit.
  function R(id, name, region, diff, fn, props) {
    const g = base();
    const box = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; };
    const set = (x, y, c) => { g[y][x] = c; };
    const pit = (a, b, fill) => {
      box(a, 14, b, 17, '.');
      if (fill === 'W' || fill === 'L') box(a, 15, b, 17, fill);
      else { box(a, 16, b, 16, '^'); box(a, 17, b, 17, '#'); }
    };
    fn(box, set, pit);
    return { id, name, region, diff, rows: g.map(r => r.join('')), props: props || {} };
  }

  V.REGIONS = [
    { key: 'valley', name: 'Green Valley', blurb: 'Rivers, birds and very friendly-looking grass.',
      sky: ['#86cff2', '#fde3b6'], orb: '#fff4c9', orbR: 46, orbX: 760, orbY: 105, layers: ['#a9c4d4', '#7fb070', '#4c7d45'],
      tile: { top: '#62b84f', top2: '#86d46a', body: '#8a5a3b', dark: '#5e3b26', side: '#6a4129' }, fx: 'leaves', music: 0,
      names: { E: 'Slime', Z: 'Boar', R: 'Bird', f: 'Fish' } },
    { key: 'desert', name: 'Desert Ruins', blurb: 'Fake floors, crushers and blades under a burning sun.',
      sky: ['#ffb36b', '#ffe3a6'], orb: '#fff1c4', orbR: 70, orbX: 700, orbY: 150, layers: ['#eab98a', '#d69a5d', '#b57a44'],
      tile: { top: '#f0cf8a', top2: '#f7dfa8', body: '#c99a5b', dark: '#9c7240', side: '#a87b45' }, fx: 'sand', music: 1,
      names: { E: 'Sand slime', Z: 'Scorpion', R: 'Vulture', f: 'Sand fish' } },
    { key: 'frozen', name: 'Frozen Peaks', blurb: 'Thin ice, falling icicles and a grumpy yeti.',
      sky: ['#1d3557', '#7fb2d9'], orb: '#f4fbff', orbR: 34, orbX: 790, orbY: 90, layers: ['#9fb9d3', '#6f8fb2', '#3e5f7d'],
      tile: { top: '#f4fbff', top2: '#ffffff', body: '#7ea6c6', dark: '#56809f', side: '#628aa9' }, fx: 'snow', music: 2, stars: 1, aurora: 1,
      names: { E: 'Snow slime', Z: 'Yeti', R: 'Ice bird', f: 'Ice fish' } },
    { key: 'volcano', name: 'Volcano Core', blurb: 'Rising lava, fire jets and lava blobs.',
      sky: ['#1a0a0a', '#6b1d10'], orb: '#ff9a4a', orbR: 0, orbX: 640, orbY: 120, layers: ['#3a1a16', '#26110e', '#160907'],
      tile: { top: '#4a3632', top2: '#5c4540', body: '#2c1f1d', dark: '#1d1413', side: '#231817', glow: '#ff6a2a' }, fx: 'embers', music: 3,
      names: { E: 'Magma slime', Z: 'Golem', R: 'Fire bird', f: 'Lava blob' } },
    { key: 'haunted', name: 'Haunted Castle', blurb: 'Ghosts, bats and a room that moves.',
      sky: ['#0d0820', '#3b2a5c'], orb: '#f3eed2', orbR: 40, orbX: 780, orbY: 100, layers: ['#2c2246', '#1f1835', '#130e22'],
      tile: { top: '#6b7a55', top2: '#7f9064', body: '#4a4458', dark: '#35303f', side: '#3e3949' }, fx: 'fog', music: 4, stars: 1, lightning: 1,
      names: { E: 'Ghoul slime', Z: 'Skeleton', R: 'Crow', f: 'Swamp fish' } }
  ];

  // 15 playable levels, numbered inside the 100-level map (20 per region).
  V.LEVELS = [
    R(1, 'Trust Me', 0, 'Easy', (b, s, p) => {
      s(2, 13, 'P'); [5, 6, 7].forEach(x => s(x, 12, 'o')); p(10, 12, 'W'); s(17, 13, 'E'); s(21, 12, 'o'); s(25, 13, 'h'); s(30, 13, 'D');
    }),
    R(2, 'Falling for It', 0, 'Easy', (b, s, p) => {
      s(2, 13, 'P'); [4, 5, 6].forEach(x => s(x, 12, 'o')); b(8, 14, 13, 14, 'F'); b(8, 15, 13, 17, 'W'); s(16, 6, 'R');
      b(20, 6, 22, 6, '#'); s(21, 7, 'G'); s(24, 12, 'o'); s(18, 12, 'o'); s(30, 13, 'D');
    }, { door: [[16, 13]] }),
    R(3, 'River Run', 0, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); b(5, 14, 26, 14, '.'); b(5, 15, 26, 17, 'W'); b(14, 14, 16, 17, '#'); s(5, 14, 'l'); s(17, 14, 'l');
      s(11, 15, 'f'); s(21, 15, 'f'); s(20, 5, 'R'); s(8, 12, 'o'); s(15, 12, 'o'); s(22, 12, 'o'); s(30, 13, 'D');
    }, { ents: { '17,14': { range: 5 } } }),
    R(21, 'Sand Trap', 1, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); [4, 5, 6].forEach(x => s(x, 12, 'o')); b(10, 14, 11, 14, 'Q'); b(10, 15, 11, 15, '.'); b(10, 16, 11, 16, '^');
      s(16, 1, 'C'); s(20, 1, 'C'); s(18, 12, 'o'); s(25, 13, 'Z'); s(30, 13, 'D');
    }),
    R(22, "Mummy's Curse", 1, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); s(7, 13, 'J'); s(11, 13, 'J'); s(15, 13, 'J'); [9, 13, 17].forEach(x => s(x, 11, 'o'));
      p(20, 21); s(20, 10, 'T'); s(26, 13, 'Z'); s(30, 13, 'D');
    }),
    R(23, 'Pyramid Blades', 1, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); b(9, 6, 11, 6, '#'); b(15, 6, 17, 6, '#'); b(21, 6, 23, 6, '#'); s(10, 7, 'G'); s(16, 7, 'G'); s(22, 7, 'G');
      s(14, 3, 'R'); [13, 19, 25].forEach(x => s(x, 12, 'o')); s(30, 13, 'D');
    }, { door: [[19, 13], [30, 13]] }),
    R(41, 'Thin Ice', 2, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); p(7, 22); [8, 12, 16, 20].forEach(x => { s(x, 12, 'X'); s(x + 1, 10, 'o'); }); s(26, 13, 'E'); s(30, 13, 'D');
    }),
    R(42, 'Icicles', 2, 'Normal', (b, s, p) => {
      s(2, 13, 'P'); b(5, 8, 27, 8, '#'); [8, 11, 14, 17, 20, 23].forEach(x => s(x, 9, 'n')); s(15, 13, 'M');
      [10, 16, 22].forEach(x => s(x, 12, 'o')); s(30, 13, 'D');
    }),
    R(43, 'Avalanche', 2, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); b(6, 14, 9, 14, 'F'); b(6, 15, 9, 15, '.'); b(6, 16, 9, 16, '^');
      b(12, 14, 14, 15, '.'); b(12, 16, 14, 16, '^'); s(12, 14, 'e'); b(15, 8, 16, 13, '#');
      s(22, 13, 'Z'); s(26, 13, 'S'); s(13, 11, 'o'); s(15, 6, 'o'); s(20, 12, 'o'); s(30, 13, 'D');
    }),
    R(61, 'Rising Lava', 3, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); b(6, 12, 8, 12, '#'); b(11, 10, 13, 10, '#'); b(16, 8, 18, 8, '#'); b(21, 6, 23, 6, '#'); b(26, 4, 30, 4, '#');
      s(14, 3, 'b'); [7, 12, 17, 22].forEach((x, i) => s(x, [10, 8, 6, 4][i], 'o')); s(29, 3, 'D');
    }, { lava: { y0: 17.6, y1: 9.7, delay: 3, dur: 34 } }),
    R(62, 'Fire Walk', 3, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); p(6, 8, 'L'); b(10, 14, 13, 14, 'F'); b(10, 15, 13, 17, 'L'); p(16, 18, 'L'); s(20, 13, 'J'); s(22, 13, 'J'); p(25, 27, 'L');
      s(7, 15, 'f'); s(17, 15, 'f'); s(26, 15, 'f'); s(7, 11, 'o'); s(12, 12, 'o'); s(17, 11, 'o'); s(26, 11, 'o'); s(30, 13, 'D');
    }),
    R(63, 'Eruption', 3, 'Very hard', (b, s, p) => {
      s(2, 13, 'P'); s(8, 1, 'C'); s(11, 1, 'C'); b(15, 6, 17, 6, '#'); s(16, 7, 'G'); s(12, 4, 'b'); s(22, 3, 'b');
      s(24, 13, 'h'); s(26, 13, 'h'); s(10, 12, 'o'); s(19, 12, 'o'); s(25, 11, 'o'); s(30, 13, 'D');
    }, { door: [[20, 13]] }),
    R(81, 'Ghost Hall', 4, 'Hard', (b, s, p) => {
      s(2, 13, 'P'); p(8, 9); s(8, 10, 'T'); s(14, 6, 'g'); s(24, 5, 'g'); s(18, 4, 'b');
      b(16, 14, 17, 14, 'Q'); b(16, 15, 17, 15, '.'); b(16, 16, 17, 16, '^'); s(21, 13, 'Z'); [12, 19, 26].forEach(x => s(x, 12, 'o')); s(30, 13, 'D');
    }),
    R(82, 'The Moving Room', 4, 'Very hard', (b, s, p) => {
      s(2, 13, 'P'); s(10, 13, 'Y'); s(19, 13, 'Y'); b(13, 8, 16, 8, '#'); s(14, 9, 'n'); s(16, 9, 'n'); s(15, 4, 'b'); s(24, 13, 'h');
      s(10, 9, 'o'); s(19, 9, 'o'); s(27, 12, 'o'); s(30, 13, 'D');
    }, { door: [[6, 13]] }),
    R(83, 'Final Exam', 4, 'Almost impossible', (b, s, p) => {
      s(2, 13, 'P'); b(6, 14, 9, 14, 'F'); b(6, 15, 9, 17, 'L'); b(12, 6, 14, 6, '#'); s(13, 7, 'G'); p(17, 18); s(17, 10, 'T');
      s(20, 4, 'b'); s(25, 5, 'g'); s(22, 13, 'h'); s(27, 13, 'h'); [8, 13, 20, 26].forEach(x => s(x, 12, 'o')); s(30, 13, 'D');
    }, { door: [[11, 13], [30, 13]] })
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
    voice: [['Voice control on. Say jump, go, stop, or restart.', 'sweet']]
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
  V.TOOLS = [
    ['#', 'Ground', 'Terrain'], ['^', 'Spikes', 'Terrain'], ['W', 'Water', 'Terrain'], ['L', 'Lava', 'Terrain'], ['B', 'Spring', 'Terrain'], ['Q', 'Fake floor', 'Terrain'],
    ['F', 'Collapsing floor', 'Traps'], ['h', 'Hidden spike', 'Traps'], ['n', 'Icicle', 'Traps'], ['C', 'Crusher', 'Traps'], ['G', 'Guillotine', 'Traps'], ['J', 'Fire jet', 'Traps'],
    ['S', 'Saw', 'Traps'], ['M', 'Moving saw', 'Traps'], ['X', 'Vanishing platform', 'Traps'], ['T', 'Invisible block', 'Traps'], ['Y', 'Rising wall', 'Traps'],
    ['m', 'Moving platform', 'Platforms'], ['e', 'Elevator', 'Platforms'], ['l', 'Log', 'Platforms'],
    ['E', 'Slime', 'Monsters'], ['Z', 'Walker', 'Monsters'], ['R', 'Bird', 'Monsters'], ['b', 'Bat', 'Monsters'], ['g', 'Ghost', 'Monsters'], ['f', 'Jumping fish', 'Monsters'],
    ['o', 'Coin', 'Items'], ['P', 'Start', 'Items'], ['D', 'Door', 'Items'], ['.', 'Eraser', 'Items']
  ];
  V.ROT = { '^': '>', '>': 'v', 'v': '<', '<': '^' };
  V.CONFIG = { F: ['delay'], h: ['trig'], n: ['trig'], C: ['trig', 'speed'], G: ['speed'], J: ['speed'], M: ['speed'], m: ['speed', 'range'], e: ['speed', 'range'], l: ['speed', 'range'], X: ['delay'], Y: ['trig'], E: ['speed'], Z: ['speed'], R: ['speed'], b: ['speed'], g: ['speed'], f: ['speed'], D: ['moves'] };
})(window.VR);
