// "Do you bleed?" Every frame is a pure function of time: draw(t). Original characters: a caped flyer
// with a drop on the chest (Blood) and an armoured knight with a tick (a million passing tests).
const W = 1280, H = 720, BAR = 62, LENGTH = 26;
const INK = "#06080e", NIGHT = "#101828", NAVY = "#1d2940", STEEL = "#53617c", MIST = "#93a1b8", PALE = "#e8edf5", RED = "#d8061f", DEEP = "#6e0413", SKIN = "#b9a59e", SHADE = "#5d4a4d", SUIT = "#161b26";
const g = document.getElementById("c").getContext("2d");
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = x => (x = clamp(x), x * x * (3 - 2 * x)), mix = (a, b, k) => a + (b - a) * k;
const span = (t, a, b) => clamp((t - a) / (b - a));
const rnd = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
let only = null; // when set, every fill uses this colour: how rim light is drawn
const ink = c => only || c;
const poly = (c, ...p) => { g.fillStyle = ink(c); g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
const soft = (c, ...p) => { // closed curve through the midpoints
  g.fillStyle = ink(c); g.beginPath(); const n = p.length, m = i => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2];
  g.moveTo(...m(0)); for (let i = 1; i <= n; i++) g.quadraticCurveTo(...p[i % n], ...m(i)); g.closePath(); g.fill();
};
const dot = (c, x, y, r) => { g.fillStyle = ink(c); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const limb = (c, ...js) => { // joints as [x, y, radius]
  for (let i = 0; i < js.length; i++) {
    const [x, y, r] = js[i]; dot(c, x, y, r); if (!i) continue;
    const [a, b, q] = js[i - 1], d = Math.atan2(y - b, x - a) + Math.PI / 2, u = Math.cos(d), v = Math.sin(d);
    poly(c, [a + u * q, b + v * q], [x + u * r, y + v * r], [x - u * r, y - v * r], [a - u * q, b - v * q]);
  }
};
const at = (x, y, s, r, f) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); f(); g.restore(); };
const rim = (f, c, dx, dy) => { g.save(); g.translate(dx, dy); only = c; f(); only = null; g.restore(); f(); };
const glow = (c, x, y, r, a = 1) => { if (only) return; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c + "00"); g.save(); g.globalAlpha = a; g.globalCompositeOperation = "lighter"; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
const drop = (c, x, y, r) => { g.fillStyle = ink(c); g.beginPath(); g.moveTo(x, y - r * 1.9); g.bezierCurveTo(x + r * .35, y - r, x + r, y - r * .45, x + r, y + r * .15); g.arc(x, y + r * .15, r, 0, Math.PI); g.bezierCurveTo(x - r, y - r * .45, x - r * .35, y - r, x, y - r * 1.9); g.fill(); };
const tick = (c, x, y, s, w) => { g.strokeStyle = ink(c); g.lineWidth = w; g.lineJoin = "miter"; g.lineCap = "butt"; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * .25, y + s * .7); g.lineTo(x + s, y - s * .75); g.stroke(); };

// ── Weather and city ───────────────────────────────────────────────────────────────────────────
const STRIKES = [.7, 3.4, 5.6, 9.4, 14.6, 17.4];
const flash = t => Math.max(0, ...STRIKES.map(s => t < s ? 0 : Math.exp(-(t - s) * 7) + (t > s + .16 ? .7 * Math.exp(-(t - s - .16) * 9) : 0)));
const rain = (t, n, len, speed, alpha, seed) => {
  g.save(); g.strokeStyle = PALE; g.globalAlpha = alpha; g.lineWidth = 1.4; g.beginPath();
  for (let i = 0; i < n; i++) {
    const v = speed * (.8 + rnd(i + seed) * .4), y = (rnd(i * 3 + seed) * 900 + t * v) % 900 - 90, x = (rnd(i * 7 + seed) * 1500 - y * .16 + 3000) % 1500 - 100;
    g.moveTo(x, y); g.lineTo(x - len * .16, y + len);
  }
  g.stroke(); g.restore();
};
const sky = (t, drift = 0) => {
  const f = flash(t), q = g.createLinearGradient(0, 0, 0, H);
  q.addColorStop(0, INK); q.addColorStop(.75, NAVY); q.addColorStop(1, STEEL); g.fillStyle = q; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) { g.globalAlpha = .5; const x = (rnd(i + 5) * 1700 + drift * 30 + t * 14) % 1700 - 200, y = 80 + rnd(i + 9) * 190, r = 120 + rnd(i) * 130;
    soft(i % 2 ? NIGHT : NAVY, [x - r * 1.6, y + 24], [x - r, y - r * .35], [x, y - r * .5], [x + r, y - r * .3], [x + r * 1.7, y + 20], [x, y + r * .3]); }
  g.globalAlpha = 1;
  if (f > .02) { g.fillStyle = MIST; g.globalAlpha = Math.min(.75, f * .6); g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
};
const bolt = (t, s, x) => {
  const k = t - s; if (k < 0 || k > .3 || (k > .09 && k < .16)) return;
  g.strokeStyle = PALE; g.lineJoin = "miter";
  for (const w of [9, 3]) { g.globalAlpha = w > 5 ? .3 : 1; g.lineWidth = w; g.beginPath(); let a = x; g.moveTo(a, 0); for (let i = 1; i < 13; i++) g.lineTo(a += (rnd(i + s * 10) - .5) * 80, i * 38); g.stroke(); }
  g.globalAlpha = 1;
};
const city = (base, shift, tone, seed, lit) => {
  for (let i = 0; i < 20; i++) {
    const w = 62 + rnd(i + seed) * 60, h = 90 + rnd(i * 2 + seed) * 210, x = i * 84 - 150 + shift;
    g.fillStyle = tone; g.fillRect(x, base - h, w, h + 400); if (rnd(i + seed * 3) > .6) g.fillRect(x + w / 2 - 2, base - h - 44, 4, 44);
    g.fillStyle = lit; for (let a = 0; a < 5; a++) for (let b = 0; b < 12; b++) if (rnd(i * 91 + a * 13 + b * 7 + seed) > .8) g.fillRect(x + 9 + a * (w - 18) / 5, base - h + 14 + b * 19, 5, 8);
  }
};

// ── The two of them, full figure ───────────────────────────────────────────────────────────────
const hero = (t, reach) => { // faces left; the origin is between the shoulders. reach 0: arms down, 1: arm out
  const w = k => Math.sin(t * 5 + k) * 13;
  soft(DEEP, [-6, -116], [48, -118], [120, -70 + w(0)], [214, 20 + w(1)], [330, 118 + w(2)], [300, 200 + w(3)], [250, 176 + w(4)], [214, 262 + w(2.5)], [140, 214 + w(1)], [60, 100], [26, 10]);
  soft(RED, [0, -118], [44, -116], [108, -76 + w(0)], [190, 0 + w(1)], [292, 96 + w(2)], [246, 128 + w(3)], [196, 108 + w(1.4)], [160, 160 + w(2)], [96, 92 + w(1)], [40, -10]);
  limb(NIGHT, [40, -86, 21], [66, -22, 16], [50, 40, 12]); dot(SHADE, 47, 50, 14);
  limb(NIGHT, [22, 56, 27], [42, 142, 19], [74, 222, 11]); limb(INK, [58, 180, 17], [76, 226, 11], [70, 258, 7]);
  limb(SUIT, [4, 56, 29], [-4, 148, 21], [18, 236, 12]); limb(INK, [6, 190, 18], [18, 238, 12], [8, 274, 7]);
  soft(SUIT, [-50, -112], [6, -120], [56, -112], [56, -56], [36, 6], [40, 70], [-16, 72], [-20, 8], [-62, -50]);
  soft(NIGHT, [22, -112], [58, -110], [54, -50], [36, 8], [40, 70], [14, 70], [18, 0], [30, -50]);
  poly(RED, [-19, 44], [37, 42], [38, 54], [-18, 56]);
  if (!only) drop(PALE, -20, -58, 13);
  const ex = mix(-52, -92, reach), ey = mix(-24, -94, reach), hx = mix(-42, -160, reach), hy = mix(38, -100, reach);
  limb(SUIT, [-32, -88, 23], [ex, ey, 17], [hx, hy, 13]); dot(SKIN, hx - 4 * reach, hy + 8 * (1 - reach), 16);
  limb(SHADE, [2, -112, 15], [-2, -134, 14]);
  soft(SKIN, [-8, -188], [-25, -174], [-27, -160], [-37, -147], [-28, -140], [-29, -130], [-20, -117], [2, -122], [20, -140], [18, -184]);
  soft(PALE, [-26, -178], [-20, -200], [10, -204], [32, -184], [26, -138], [12, -142], [6, -166], [-12, -176]);
  poly(SHADE, [-28, -164], [-6, -166], [-8, -152], [-26, -153]);
  if (!only) { poly(RED, [-26, -161], [-14, -159], [-15, -155], [-26, -156]); glow(RED, -22, -158, 34, .9); }
};
const knight = (t, hang) => { // faces right; the origin is the collar. hang 0: standing, 1: held off the ground
  const k = Math.sin(t * 6.3) * 14 * hang;
  limb(NIGHT, [-54, 14, 20], [mix(-84, -88, hang), 76, 18], [mix(-80, -72, hang) + k * .5, 140, 17]);
  limb(NIGHT, [-24, 96, 27], [mix(-36, -46, hang) - k * .4, 176, 22], [mix(-40, -58, hang) - k, 262, 18]); poly(INK, [-66 - k * hang, 256], [-20 - k * hang, 256], [-14 - k * hang, 282], [-68 - k * hang, 282]);
  limb(STEEL, [20, 96, 28], [mix(32, 38, hang) + k * .4, 174, 23], [mix(36, 26, hang) + k, 262, 18]); poly(NAVY, [10 + k * hang, 256], [54 + k * hang, 256], [66 + k * hang, 282], [8 + k * hang, 282]);
  soft(STEEL, [-70, -18], [0, -26], [66, -18], [72, 40], [44, 106], [-42, 106], [-70, 40]);
  soft(NAVY, [-72, -18], [-30, -22], [-34, 40], [-24, 106], [-44, 106], [-72, 40]);
  poly(NIGHT, [-42, 88], [44, 88], [40, 112], [-38, 112]);
  if (!only) tick(PALE, 10, 30, 24, 9);
  dot(NAVY, -58, 2, 34); dot(MIST, 56, 2, 33); dot(STEEL, 52, 7, 31);
  if (hang > .5) limb(MIST, [58, 14, 18], [104, 46, 16], [80, 4, 14]); else limb(MIST, [62, 14, 19], [84, 78, 17], [78, 140, 16]);
  poly(NAVY, [-28, -26], [34, -26], [28, -10], [-22, -10]);
  soft(STEEL, [-38, -92], [-20, -104], [30, -104], [44, -90], [46, -44], [34, -20], [-26, -20], [-40, -44]);
  soft(NAVY, [-42, -92], [-20, -106], [-4, -104], [-10, -60], [-6, -20], [-28, -20], [-42, -44]);
  poly(INK, [2, -72], [46, -72], [46, -56], [2, -56]);
  if (!only) { poly(PALE, [12, -67], [44, -67], [44, -61], [12, -61]); glow(PALE, 34, -64, 38, .5); }
};

// ── Close ups ──────────────────────────────────────────────────────────────────────────────────
const heroFace = (t, talk, fire) => {
  const w = k => Math.sin(t * 4 + k) * 12;
  soft(DEEP, [-250, 210], [-420, 330 + w(0)], [-520, 620], [520, 620], [470, 300 + w(1)], [250, 210]);
  soft(SUIT, [-300, 270], [-110, 190], [110, 190], [300, 270], [380, 620], [-380, 620]);
  soft(INK, [60, 196], [130, 196], [310, 276], [390, 620], [90, 620]);
  soft(RED, [-330, 330], [-280, 226], [-120, 172], [-84, 214], [-170, 260], [-260, 420]); soft(RED, [330, 330], [280, 226], [120, 172], [84, 214], [170, 260], [260, 420]);
  drop(PALE, 0, 352, 40);
  poly(SHADE, [-74, 90], [74, 90], [96, 226], [0, 262], [-96, 226]);
  soft(SKIN, [-108, -170], [-128, -60], [-122, 40], [-104, 104], [-54, 170], [54, 170], [104, 104], [122, 40], [128, -60], [108, -170]);
  g.save(); g.globalAlpha = .75; soft(SHADE, [30, -170], [110, -170], [130, -60], [124, 40], [106, 104], [56, 172], [10, 170], [44, 90], [24, 20], [48, -60]); g.restore();
  poly(SKIN, [-128, -40], [-146, -48], [-142, 14], [-122, 26]); poly(SHADE, [128, -40], [146, -48], [142, 14], [122, 26]);
  const hair = [[-138, -34], [-146, -140], [-104, -226], [10, -250], [112, -220], [148, -136], [138, -34], [118, -76], [104, -146], [40, -164], [-50, -170], [-104, -138], [-120, -76]];
  soft(PALE, ...hair); soft(MIST, [40, -250], [112, -220], [148, -136], [138, -34], [118, -76], [104, -146], [44, -166], [70, -200]);
  g.strokeStyle = MIST; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); for (const [a, b] of [[-84, -156], [-48, -172], [-10, -174]]) { g.moveTo(a, b); g.quadraticCurveTo(a - 4, b - 34, a + 22, b - 56); } g.stroke();
  // Brow in shadow, eyes lit from inside.
  poly(SHADE, [-104, -66], [-16, -44], [-20, -6], [-92, -14]); poly(INK, [16, -44], [104, -66], [92, -14], [20, -6]);
  poly(INK, [-108, -74], [-14, -42], [-18, -28], [-104, -56]); poly(INK, [108, -74], [14, -42], [18, -28], [104, -56]);
  for (const s of [-1, 1]) { poly(RED, [s * 86, -38], [s * 28, -23], [s * 34, -14], [s * 80, -20]); glow(RED, s * 56, -25, 64 + fire * 46, .7 + fire * .25); if (fire > .1) poly(PALE, [s * 74, -32], [s * 38, -23], [s * 42, -18], [s * 70, -23]); }
  poly(SHADE, [-8, -30], [10, -30], [24, 48], [0, 58], [-20, 46], [2, 40]);
  const o = talk * 11; soft(INK, [-46, 100], [0, 94 - o * .3], [46, 100], [28, 107 + o], [0, 109 + o * 1.4], [-28, 107 + o]);
  g.globalAlpha = .5; poly(SHADE, [-22, 128], [22, 128], [14, 136], [-14, 136]); g.globalAlpha = 1;
};
const knightFace = (t, talk) => {
  dot(NIGHT, -300, 290, 170); dot(NAVY, 300, 290, 170); dot(STEEL, -316, 276, 158);
  soft(STEEL, [-260, 240], [0, 180], [260, 240], [330, 640], [-330, 640]); soft(NAVY, [30, 190], [260, 240], [330, 640], [60, 640]);
  tick(PALE, 0, 330, 60, 24);
  poly(INK, [-108, 120], [108, 120], [150, 226], [-150, 226]);
  soft(STEEL, [-150, -170], [-116, -226], [116, -226], [150, -170], [156, 30], [118, 178], [-118, 178], [-156, 30]);
  soft(NAVY, [14, -226], [120, -226], [152, -170], [158, 30], [120, 178], [20, 178], [34, 0]);
  poly(MIST, [-10, -222], [10, -222], [14, -70], [-14, -70]);
  poly(INK, [-136, -66], [136, -66], [122, -2], [30, 10], [22, 150], [-22, 150], [-30, 10], [-122, -2]);
  const e = .75 + .25 * Math.sin(t * 23) * Math.sin(t * 7);
  g.globalAlpha = e; for (const s of [-1, 1]) poly(PALE, [s * 112, -44], [s * 34, -30], [s * 38, -18], [s * 106, -24]); g.globalAlpha = 1;
  for (const s of [-1, 1]) glow(PALE, s * 72, -30, 90, .35 * e);
  for (let i = 0; i < 5; i++) { g.fillStyle = talk > .1 ? MIST : STEEL; g.globalAlpha = .35 + talk * .65; g.fillRect(-14, 44 + i * 19, 28, 5); } g.globalAlpha = 1;
  for (const [x, y] of [[-128, -120], [128, -120], [-126, 60], [126, 60]]) { dot(INK, x, y, 9); dot(MIST, x - 2, y - 2, 5); }
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(-104, 60); g.lineTo(-62, 108); g.moveTo(-94, 96); g.lineTo(-74, 118); g.stroke();
  // The hand at the collar.
  soft(NAVY, [150, 330], [420, 420], [420, 640], [120, 470]);
  soft(SKIN, [-40, 218], [60, 196], [156, 226], [176, 330], [80, 372], [-30, 330]);
  g.strokeStyle = SHADE; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(-30 + i * 6, 246 + i * 28); g.lineTo(76 + i * 6, 236 + i * 28); } g.stroke();
};
const CRACK = [[-250, -150], [-196, -96], [-168, -110], [-120, -46], [-84, -58], [-46, 6], [-8, -10], [22, 44], [58, 34], [86, 92], [70, 124], [104, 168]];
const plate = (t, scan, crack, bead) => {
  g.fillStyle = STEEL; g.fillRect(-700, -400, 1400, 800);
  poly(NAVY, [260, -400], [700, -400], [700, 400], [160, 400]); poly(MIST, [-700, -400], [-420, -400], [-520, 400], [-700, 400]);
  g.fillStyle = NIGHT; g.fillRect(-700, -262, 1400, 6); g.fillRect(-700, 250, 1400, 6); for (let i = -5; i < 6; i++) for (const y of [-286, 276]) { dot(NIGHT, i * 124, y, 11); dot(MIST, i * 124 - 2, y - 3, 6); }
  tick(PALE, 0, 0, 170, 62);
  if (scan > 0 && scan < 1) { const x = mix(-700, 700, scan); g.fillStyle = RED; g.fillRect(x - 3, -400, 6, 800); g.globalAlpha = .28; g.fillRect(x - 130, -400, 130, 800); g.globalAlpha = 1; glow(RED, x, 0, 380, .5); }
  if (crack > 0) {
    const n = crack * (CRACK.length - 1), path = () => { g.beginPath(); g.moveTo(...CRACK[0]); for (let i = 1; i <= Math.ceil(n); i++) { const k = Math.min(1, n - i + 1), a = CRACK[i - 1], b = CRACK[i]; g.lineTo(mix(a[0], b[0], k), mix(a[1], b[1], k)); if (k === 1 && i % 2) { g.lineTo(b[0] + (i % 4 === 1 ? 52 : 8), b[1] + (i % 4 === 1 ? 6 : 50)); g.moveTo(...b); } } };
    g.lineJoin = "miter"; path(); g.strokeStyle = INK; g.lineWidth = 15; g.stroke(); path(); g.strokeStyle = RED; g.lineWidth = 4; g.stroke();
  }
  if (bead > 0) { const y = 172 + Math.max(0, bead - .6) ** 2 * 2600; drop(RED, 104, y + 14, 24 * ease(bead / .5)); g.fillStyle = PALE; g.globalAlpha = .8; dot(PALE, 96, y + 12, 5 * ease(bead / .5)); g.globalAlpha = 1; }
};

// ── Words ──────────────────────────────────────────────────────────────────────────────────────
const font = (w, s) => `${w} ${s}px "Barlow Condensed", "Arial Narrow", sans-serif`;
const say = (t, a, b, text) => {
  if (t < a || t > b) return 0; g.font = font(500, 52); g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.globalAlpha = Math.min(1, (t - a) * 8, (b - t) * 8); g.lineWidth = 10; g.lineJoin = "round"; g.strokeStyle = INK; g.strokeText(text, W / 2, 616); g.fillStyle = PALE; g.fillText(text, W / 2, 616); g.globalAlpha = 1;
  const p = (t - a - .1) / Math.min(b - a - .8, text.length * .062); return p > 0 && p < 1 ? Math.abs(Math.sin(t * 15)) * (.5 + .5 * Math.abs(Math.sin(t * 6.1))) : 0;
};
const count = n => Math.round(n).toLocaleString("en-GB");

function draw(t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; const f = flash(t);
  const face = (from, len, who, y = 330, z = 1.12) => { // a close up, pushing in slowly
    const k = (t - from) / len; sky(t, 4); g.globalAlpha = .5; city(560, -40 - k * 20, NIGHT, 4, STEEL); g.globalAlpha = 1; rain(t, 90, 50, 1500, .22, 3);
    at(W / 2, y, z + k * .08, 0, who); rain(t, 60, 90, 2200, .3, 8);
  };
  if (t < 3.4) {
    const k = t / 3.4; sky(t); bolt(t, .7, 880); city(640, -k * 14, NIGHT, 2, STEEL); city(700, -k * 34, INK, 7, NAVY); rain(t, 120, 40, 1300, .22, 1);
    g.fillStyle = INK; g.fillRect(0, 596, 860, 200); g.fillStyle = STEEL; g.fillRect(0, 596, 860, 3);
    const a = ease(k * 1.25), y = mix(-190, 268, a);
    at(430, 400, .72, 0, () => rim(() => knight(t, 0), MIST, 3, -2));
    at(mix(1010, 800, a), y, .82, .1 * (1 - a), () => rim(() => hero(t, 0), f > .1 ? PALE : MIST, -3, -3));
    rain(t, 90, 80, 2100, .35, 5);
  } else if (t < 6.6) {
    const s = t - 3.4, k = s / 3.2, up = ease(s / 1.1), shake = Math.exp(-s * 5) * 14 * Math.sin(s * 70);
    sky(t, 1); bolt(t, 5.6, 330); city(690 + up * 90, -60 - k * 24, NIGHT, 2, STEEL); rain(t, 120, 46, 1500, .24, 1);
    g.save(); g.translate(shake, shake * .6); g.translate(W / 2, H / 2); g.scale(1 + k * .07, 1 + k * .07); g.translate(-W / 2, -H / 2);
    const x = 800, y = mix(380, 318, up) + Math.sin(t * 2) * 5, z = 1.06;
    at(x - 164 * z, y - 92 * z, .98, -.1 + Math.sin(t * 3) * .025, () => rim(() => knight(t, 1), MIST, 3, -2));
    at(x, y, z, 0, () => rim(() => hero(t, 1), f > .1 ? PALE : MIST, -3, -3));
    g.restore(); rain(t, 90, 90, 2300, .36, 5);
  } else if (t < 9.4) { face(6.6, 2.8, () => heroFace(t, talk(t), 0)); say(t, 7.2, 9.2, "Do you bleed?"); }
  else if (t < 12.4) { face(9.4, 3, () => knightFace(t, talk(t)), 262, .92); say(t, 9.9, 12.2, "I passed a million tests."); }
  else if (t < 15) { face(12.4, 2.6, () => heroFace(t, talk(t), ease(span(t, 14.3, 14.9)))); say(t, 12.7, 14.5, "That is not what I asked."); }
  else if (t < 19.6) {
    const s = t - 15, jolt = s > 2.4 ? Math.exp(-(s - 2.4) * 6) * 12 * Math.sin(s * 80) : 0, crack = span(s, 2.35, 3.2);
    at(W / 2 + jolt, H / 2 + jolt * .5, 1 + s * .02, 0, () => plate(t, span(s, .2, 2.1), Math.ceil(crack * 11) / 11, span(s, 3.2, 4.6) * 1.1)); rain(t, 50, 90, 2200, .2, 8);
    const label = (big, small, x, align) => { g.textAlign = align; g.textBaseline = "alphabetic"; g.fillStyle = INK; g.font = font(800, 84); const w = Math.max(g.measureText(big).width, (g.font = font(500, 30), g.measureText(small).width)) + 40; g.fillRect(align === "left" ? x : x - w, 520, w, 136); g.fillStyle = PALE; const q = align === "left" ? x + 20 : x - 20; g.font = font(800, 84); g.fillText(big, q, 598); g.font = font(500, 30); g.fillText(small, q, 636); };
    label(count(99761 * ease(span(s, .2, 2.1))), "states checked", 0, "left");
    if (crack > 0) label(String(Math.ceil(crack * 11)), "decisions to a crash", W, "right");
  } else if (t < 21.6) { face(19.6, 2, () => heroFace(t, talk(t), .25)); say(t, 20, 21.4, "You do."); }
  else {
    const s = t - 21.6; g.fillStyle = INK; g.fillRect(0, 0, W, H);
    if (s < .75) drop(RED, W / 2, mix(-60, 400, (s / .75) ** 2), 26);
    else {
      const k = ease((s - .75) / .55), r = k * 860; g.fillStyle = RED; g.beginPath();
      for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2, spike = 1 + .22 * (1 - k) * Math.sin(a * 11) + .1 * Math.sin(a * 5 + 1); g.lineTo(W / 2 + Math.cos(a) * r * spike, 400 + Math.sin(a) * r * spike); } g.fill();
      for (let i = 0; i < 26; i++) { const a = rnd(i) * 7, d = r * (1.1 + rnd(i + 50) * .5); dot(RED, W / 2 + Math.cos(a) * d, 400 + Math.sin(a) * d, (4 + rnd(i + 9) * 15) * (1 - k * .5)); }
      g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = PALE;
      g.globalAlpha = ease((s - 1.15) / .25); g.font = font(800, 300); g.fillText("BLOOD", W / 2, 432);
      g.globalAlpha = ease((s - 1.8) / .4); g.font = font(500, 52); g.fillText("Finds the bug a million tests missed.", W / 2, 528); g.globalAlpha = 1;
    }
  }
  g.fillStyle = "#000"; g.fillRect(0, 0, W, BAR); g.fillRect(0, H - BAR, W, BAR);
}
// Mouth movement for the line being spoken, before the line itself is drawn on top.
const LINES = [[7.2, 9.2, "Do you bleed?"], [9.9, 12.2, "I passed a million tests."], [12.7, 14.5, "That is not what I asked."], [20, 21.4, "You do."]];
const talk = t => { for (const [a, b, s] of LINES) { const p = (t - a - .1) / Math.min(b - a - .8, s.length * .062); if (p > 0 && p < 1) return Math.abs(Math.sin(t * 15)) * (.5 + .5 * Math.abs(Math.sin(t * 6.1))); } return 0; };

window.film = { LENGTH, ready: Promise.all([document.fonts.load(font(500, 52)), document.fonts.load(font(800, 300))]), frame(t, q = .93) { draw(t); return document.getElementById("c").toDataURL("image/jpeg", q).split(",")[1]; } };
film.ready.then(() => { if (location.hash === "#still") return; const z = performance.now(); (function go() { draw((performance.now() - z) / 1000 % LENGTH); requestAnimationFrame(go); })(); });
