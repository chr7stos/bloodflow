// A small GIF89a encoder. The page uses five flat colours, so one fixed palette of those colours and
// the steps between them (for smooth edges) is exact enough, and only changed pixels are written.
class Gif {
  constructor(w, h, colours) {
    this.w = w; this.h = h; this.out = []; this.prev = null; this.seen = new Map();
    const rgb = colours.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
    this.pal = [[0, 0, 0], ...rgb]; // index 0 is "unchanged"
    for (let a = 0; a < rgb.length; a++) for (let b = a + 1; b < rgb.length; b++) for (let k = 1; k < 8; k++)
      this.pal.push(rgb[a].map((v, i) => Math.round(v + (rgb[b][i] - v) * k / 8)));
    while (this.pal.length < 128) this.pal.push([0, 0, 0]);
    this.used = 1 + rgb.length + rgb.length * (rgb.length - 1) / 2 * 7;
    this.text("GIF89a"); this.u16(w); this.u16(h); this.out.push(0xf6, 0, 0);
    for (const c of this.pal) this.out.push(...c);
    this.out.push(0x21, 0xff, 11); this.text("NETSCAPE2.0"); this.out.push(3, 1, 0, 0, 0);
  }
  text(s) { for (const c of s) this.out.push(c.charCodeAt(0)); }
  u16(n) { this.out.push(n & 255, n >> 8); }
  index(r, g, b) {
    const key = r << 16 | g << 8 | b;
    let best = this.seen.get(key);
    if (best === undefined) {
      let d = 1e9;
      for (let i = 1; i < this.used; i++) {
        const p = this.pal[i], e = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2;
        if (e < d) { d = e; best = i; }
      }
      this.seen.set(key, best);
    }
    return best;
  }
  frame(data, hundredths) {
    const { w, h } = this, px = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < px.length; i++, j += 4) px[i] = this.index(data[j], data[j + 1], data[j + 2]);
    let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
    if (this.prev) {
      x0 = w; y0 = h; x1 = -1; y1 = -1;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (px[i] !== this.prev[i]) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y;
      }
      if (x1 < 0) { // Nothing moved: hold the last frame for longer.
        const t = this.out[this.delay] + this.out[this.delay + 1] * 256 + hundredths;
        this.out[this.delay] = t & 255; this.out[this.delay + 1] = t >> 8; return;
      }
    }
    const cut = new Uint8Array((x1 - x0 + 1) * (y1 - y0 + 1));
    for (let y = y0, k = 0; y <= y1; y++) for (let x = x0; x <= x1; x++, k++) {
      const i = y * w + x; cut[k] = this.prev && px[i] === this.prev[i] ? 0 : px[i];
    }
    this.out.push(0x21, 0xf9, 4, 0x05); this.delay = this.out.length; this.u16(hundredths); this.out.push(0, 0);
    this.out.push(0x2c); this.u16(x0); this.u16(y0); this.u16(x1 - x0 + 1); this.u16(y1 - y0 + 1); this.out.push(0);
    this.lzw(cut, 7); this.prev = px;
  }
  lzw(px, min) {
    this.out.push(min);
    const clear = 1 << min, end = clear + 1, bytes = [];
    let size = min + 1, next = end + 1, acc = 0, bits = 0, dict = new Map();
    const emit = c => { acc |= c << bits; bits += size; while (bits >= 8) { bytes.push(acc & 255); acc >>>= 8; bits -= 8; } };
    emit(clear);
    let cur = px[0];
    for (let i = 1; i < px.length; i++) {
      const key = cur << 8 | px[i], hit = dict.get(key);
      if (hit !== undefined) { cur = hit; continue; }
      emit(cur);
      if (next === 4096) { emit(clear); dict = new Map(); next = end + 1; size = min + 1; }
      else { if (next === 1 << size) size++; dict.set(key, next++); }
      cur = px[i];
    }
    emit(cur); emit(end); if (bits) bytes.push(acc & 255);
    for (let i = 0; i < bytes.length; i += 255) { const part = bytes.slice(i, i + 255); this.out.push(part.length, ...part); }
    this.out.push(0);
  }
  blob() { this.out.push(0x3b); return new Blob([new Uint8Array(this.out)], { type: "image/gif" }); }
}
