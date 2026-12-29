// Renders do-you-bleed.mp4 (with a synthesised soundtrack) and do-you-bleed.gif.
// node make.mjs            everything      node make.mjs sheet OUT.png   a contact sheet only
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os"; import { join } from "node:path"; import { fileURLToPath } from "node:url";
const here = fileURLToPath(new URL(".", import.meta.url)), FPS = 24, SHARDS = 4, sheet = process.argv[2] === "sheet";
const chrome = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const tmp = mkdtempSync(join(tmpdir(), "bleed-")); mkdirSync(join(tmp, "f"));
const ff = (...a) => { const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...a], { encoding: "utf8" }); if (r.status) throw new Error(r.stderr); };
async function shard(n, times) { // one Chrome per shard, so frames render side by side
  const dir = join(tmp, "p" + n), p = spawn(chrome, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", new URL("film.html#still", import.meta.url).href]);
  try {
    const ws = await new Promise(ok => { let s = ""; p.stderr.on("data", d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); });
    let page; while (!page) { page = (await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json`)).json()).find(t => t.type === "page" && t.url.includes("film.html")); if (!page) await new Promise(r => setTimeout(r, 80)); }
    const s = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => s.onopen = r); let id = 0; const w = new Map(); s.onmessage = e => { const m = JSON.parse(e.data); w.get(m.id)?.(m); };
    const run = expression => new Promise((ok, no) => { w.set(++id, m => m.error ? no(new Error(m.error.message)) : m.result.exceptionDetails ? no(new Error(m.result.exceptionDetails.exception?.description)) : ok(m.result.result.value)); s.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } })); });
    // The page may still be loading, which drops the first questions; ask until it answers.
    for (let k = 0; ; k++) { try { if (await run("window.film ? film.ready.then(() => true) : false")) break; } catch (e) { if (k > 100) throw e; } if (k > 200) throw new Error("the film did not load"); await new Promise(r => setTimeout(r, 50)); }
    for (const [i, t] of times) writeFileSync(join(tmp, "f", String(i).padStart(4, "0") + ".jpg"), Buffer.from(await run(`film.frame(${t})`), "base64"));
    s.close();
  } finally { p.kill(); await new Promise(r => p.exitCode !== null || p.signalCode ? r() : p.on("exit", r)); }
}
function sound(path) { // rain, thunder on each strike, a low drone, and hits on the cuts
  const R = 44100, n = 26 * R, a = new Float32Array(n); let seed = 7; const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  let l = 0, h = 0; for (let i = 0; i < n; i++) { const t = i / R, x = noise(); l += (x - l) * .25; h += (l - h) * .02; a[i] += (l - h) * .085 * (t < 21.6 ? Math.min(1, t * 2) : Math.max(0, 1 - (t - 21.6) * 6)); a[i] += Math.sin(t * 2 * Math.PI * 41 + Math.sin(t * 1.3) * 2) * .09 * (t < 21.6 ? 1 : 0); }
  const thunder = (at, v, len) => { let q = 0, r = 0; for (let i = at * R | 0, j = 0; i < n && j < len * R; i++, j++) { const u = j / R; q += (noise() - q) * (.012 + .1 * Math.exp(-u * 9)); r += (q - r) * .5; a[i] += r * v * Math.min(1, u * 60) * Math.exp(-u * 3 / len) * (.75 + .25 * Math.sin(u * 17)); } };
  for (const [s, v] of [[.8, 3], [3.4, 5], [5.7, 3.4], [9.4, 3], [14.6, 3], [17.4, 5]]) thunder(s, v, 2.2);
  const hit = (at, v, f = 62, len = 1.4) => { let ph = 0; for (let i = at * R | 0, j = 0; i < n && j < len * R; i++, j++) { const u = j / R; ph += 2 * Math.PI * (f * .55 + f * Math.exp(-u * 14)) / R; a[i] += Math.sin(ph) * v * Math.exp(-u * 3.4); } };
  hit(3.42, .8); hit(6.6, .35); hit(12.4, .35); hit(17.4, .75); hit(19.6, .4); hit(22.35, 1, 74, 3); hit(22.75, .5, 50, 3);
  for (const s of [15.2, 15.9, 16.6]) { hit(s, .35, 48, .4); hit(s + .22, .22, 44, .4); } // a heartbeat while it scans
  for (let i = 0; i < 11; i++) { let j = (17.35 + .85 * i / 11) * R | 0; for (let k = 0; k < 900 && j < n; k++, j++) a[j] += noise() * .3 * Math.exp(-k / 130); } // eleven cracks
  for (let i = 18.55 * R | 0, k = 0; k < R * .3; i++, k++) a[i] += Math.sin(2 * Math.PI * (900 + k * .05) * k / R) * .12 * Math.exp(-k / 2600);
  const b = Buffer.alloc(44 + n * 2); b.write("RIFF"); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.tanh(a[i] * Math.min(1, (n - i) / R)) * 30000 | 0, 44 + i * 2); writeFileSync(path, b);
}
try {
  const times = sheet ? [.75, 1.6, 3, 3.7, 5, 6.2, 8, 8.4, 10.8, 13.6, 14.9, 16.2, 17.9, 19.1, 20.6, 22.2, 22.6, 25].map((t, i) => [i, t]) : Array.from({ length: 26 * FPS }, (_, i) => [i, i / FPS]);
  await Promise.all(Array.from({ length: SHARDS }, (_, n) => shard(n, times.filter((_, i) => i % SHARDS === n))));
  if (sheet) ff("-i", join(tmp, "f/%04d.jpg"), "-vf", "scale=620:-1,tile=3x6", "-frames:v", "1", process.argv[3]);
  else {
    sound(join(tmp, "s.wav")); const src = ["-framerate", String(FPS), "-i", join(tmp, "f/%04d.jpg")];
    ff(...src, "-i", join(tmp, "s.wav"), "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", here + "do-you-bleed.mp4");
    ff(...src, "-vf", "fps=12,scale=600:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", here + "do-you-bleed.gif");
    console.log("wrote do-you-bleed.mp4 and do-you-bleed.gif");
  }
} finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); }
