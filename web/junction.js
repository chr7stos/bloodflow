// The junction on a canvas. Every state change goes through the Blood model compiled to WebAssembly
// (`Engine`); this file only draws, and says in words what the model did.
const BLACK = "#000000", WHITE = "#ffffff", GREY = "#f2f2f2", YELLOW = "#ffcc00", BLUE = "#94c2ff";
const COLOURS = [BLACK, WHITE, GREY, YELLOW, BLUE];
const NAMES = ["North", "East", "South", "West"];
const ALL_RULES = 7;

class Engine {
  static compile() {
    const raw = atob(WASM_B64), b = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    return WebAssembly.compile(b);
  }
  constructor(module) {
    this.e = new WebAssembly.Instance(module, {}).exports;
    this.e.__wasm_call_ctors?.();
    this.at = this.e.blood_alloc(24, 16) >>> 0;
  }
  with(state, f) {
    new Uint8Array(this.e.memory.buffer, this.at, 24).set(state);
    const r = f();
    state.set(new Uint8Array(this.e.memory.buffer, this.at, 24));
    return r;
  }
  step(state, rules, code) { return this.with(state, () => this.e.jx_step(this.at, 24, rules, code)); }
  pick(state, rules, ppm, seed) { return this.with(state, () => this.e.jx_pick(this.at, 24, rules, ppm, seed)); }
  reserved(state, rules, car) { return this.with(state, () => this.e.jx_reserved(this.at, 24, rules, car)); }
}

// Zone centres, stop lines, and the way out of each zone, in zone widths from the middle.
const ZONE = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]];
const LINE = [[-.5, -1.55], [1.55, -.5], [.5, 1.55], [-1.55, .5]];
const FAR = [[-.5, -4], [4, -.5], [.5, 4], [-4, .5]];
const OUT = [[-4, -.5], [.5, -4], [4, .5], [-.5, 4]];
const HEAD = [90, 180, 270, 0];       // heading when arriving, in degrees
const OUT_HEAD = [180, 270, 0, 90];   // heading when leaving by each zone
const zoneOf = (c, k) => (c + 4 - k) % 4;
const PHASE = { away: 0, waiting: 1, cleared: 2, inside: 3 };

class World {
  constructor(engine, rules) { this.engine = engine; this.rules = rules; this.reset(); }
  reset() { this.state = new Uint8Array(24); this.cars = [null, null, null, null]; this.gone = []; this.crash = -1; this.crossed = 0; }
  car(c) { const o = c * 6, s = this.state; return { phase: s[o], route: s[o + 1], at: s[o + 2], missed: s[o + 3], held: s[o + 4], place: s[o + 5] }; }
  // Takes one act of the model. Answers a sentence, or null when the rules refuse it.
  act(code, secs = .45) {
    const c = code < 12 ? code / 3 | 0 : code % 4, before = this.car(c);
    const r = this.engine.step(this.state, this.rules, code);
    if (!r) return null;
    const now = this.car(c), who = NAMES[c];
    if (code < 12) {
      const angle = HEAD[c];
      this.cars[c] = { c, route: now.route, x: FAR[c][0], y: FAR[c][1], a: angle, path: null };
      this.go(this.cars[c], LINE[c], angle, secs * 1.4);
      return `${who} arrives, ${["turning right", "going straight on", "turning left"][now.route - 1]}.`;
    }
    if (code < 16) return `${who} gets its reservation.`;
    if (code < 20) {
      const v = this.cars[c];
      if (now.phase === PHASE.away) {
        const z = zoneOf(c, before.at);
        this.go(v, OUT[z], OUT_HEAD[z], secs * 1.8); this.gone.push(v); this.cars[c] = null; this.crossed++;
        return `${who} leaves the junction.`;
      }
      const z = zoneOf(c, now.at), last = now.at === now.route - 1;
      // Turn on the way in to the zone the car leaves by.
      const a = last ? OUT_HEAD[z] : HEAD[c];
      if (r >= 2) {
        this.crash = z;
        this.go(v, [v.x + (ZONE[z][0] - v.x) * .55, v.y + (ZONE[z][1] - v.y) * .55], HEAD[c], secs);
        return `${who} drives into a zone that is not empty. Collision.`;
      }
      this.go(v, ZONE[z], a, secs);
      return now.at === 0 ? `${who} enters the junction.` : `${who} moves on one zone.`;
    }
    if (code < 24) return `${who} misses a heartbeat, ${now.missed} of 3.`;
    return before.phase === PHASE.inside
      ? `The junction frees ${who}'s zone. ${who} is still in it.`
      : `${who} loses its reservation and queues again.`;
  }
  go(v, to, a, secs) {
    // Finish any move still being drawn from where it is now.
    v.path = { x: v.x, y: v.y, a: v.a, tx: to[0], ty: to[1], ta: v.a + ((a - v.a + 540) % 360 - 180), t: 0, secs };
  }
  advance(dt) {
    for (const v of [...this.cars, ...this.gone]) {
      if (!v || !v.path) continue;
      const p = v.path; p.t = Math.min(1, p.t + dt / p.secs);
      const e = p.t < .5 ? 2 * p.t * p.t : 1 - (2 - 2 * p.t) ** 2 / 2;
      v.x = p.x + (p.tx - p.x) * e; v.y = p.y + (p.ty - p.y) * e; v.a = p.a + (p.ta - p.a) * e;
      if (p.t === 1) { v.path = null; v.done = this.gone.includes(v); }
    }
    this.gone = this.gone.filter(v => !v.done);
  }
  draw(g, x, y, size) {
    const u = size / 6, m = size / 2;
    g.save(); g.beginPath(); g.rect(x, y, size, size); g.clip(); g.translate(x + m, y + m);
    g.fillStyle = GREY; g.fillRect(-m, -m, size, size);
    g.fillStyle = BLACK; g.fillRect(-u, -m, 2 * u, size); g.fillRect(-m, -u, size, 2 * u);
    // Lane lines and stop lines.
    g.fillStyle = WHITE;
    const t = Math.max(1, u * .025);
    for (let d = 1.35; d < 3; d += .3) for (const s of [-1, 1]) {
      g.fillRect(-t / 2, s * d * u - u * .07, t, u * .14); g.fillRect(s * d * u - u * .07, -t / 2, u * .14, t);
    }
    const b = u * .06;
    g.fillRect(-u, -1.12 * u, u, b); g.fillRect(1.12 * u - b, -u, b, u); g.fillRect(0, 1.12 * u - b, u, b); g.fillRect(-1.12 * u, 0, b, u);
    let taken = 0;
    for (let c = 0; c < 4; c++) taken |= this.engine.reserved(this.state, this.rules, c);
    for (let z = 0; z < 4; z++) {
      const [zx, zy] = ZONE[z];
      const fill = this.crash === z ? YELLOW : taken >> z & 1 ? BLUE : null;
      if (fill) { g.fillStyle = fill; g.fillRect((zx - .5) * u, (zy - .5) * u, u, u); }
    }
    g.fillStyle = WHITE; g.fillRect(-t / 2, -u, t, 2 * u); g.fillRect(-u, -t / 2, 2 * u, t);
    for (const v of this.gone) this.drawCar(g, v, u, 0, false);
    for (const v of this.cars) if (v) this.drawCar(g, v, u, this.car(v.c).missed, true);
    g.restore();
  }
  drawCar(g, v, u, missed, here) {
    const L = u * .66, W = u * .42;
    g.save(); g.translate(v.x * u, v.y * u); g.rotate(v.a * Math.PI / 180);
    g.fillStyle = BLACK; g.fillRect(-L / 2 - u * .03, -W / 2 - u * .03, L + u * .06, W + u * .06);
    g.fillStyle = WHITE; g.fillRect(-L / 2, -W / 2, L, W);
    // Windscreen, and an indicator on the side the car will turn to.
    g.fillStyle = BLACK; g.fillRect(L * .16, -W * .36, L * .13, W * .72);
    if (v.route !== 2) g.fillRect(L * .36, v.route === 1 ? W * .24 : -W * .42, L * .14, W * .18);
    g.restore();
    g.fillStyle = BLACK; g.font = `600 ${u * .25}px Haffer, system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    const back = v.a * Math.PI / 180;
    g.fillText(NAMES[v.c][0], (v.x - Math.cos(back) * .12) * u, (v.y - Math.sin(back) * .12) * u + u * .015);
    if (here && missed) {
      g.fillStyle = WHITE;
      const stripe = Math.abs(Math.sin(back)) > .7;
      for (let i = 0; i < missed; i++) {
        const o = (i - 1) * .16, side = .34;
        g.fillRect((v.x + (stripe ? side : o)) * u - u * .045, (v.y + (stripe ? o : side)) * u - u * .045, u * .09, u * .09);
      }
    }
  }
}
