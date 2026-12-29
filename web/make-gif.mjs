// Writes one-fatal-bug.gif by opening the page in headless Chrome and running its own GIF button code.
// Usage: node web/make-gif.mjs [out.gif]   (set CHROME if Chrome is somewhere unusual)
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const out = process.argv[2] || fileURLToPath(new URL("../one-fatal-bug.gif", import.meta.url));
const chrome = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const dir = mkdtempSync(join(tmpdir(), "junction-"));
const p = spawn(chrome, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--window-size=1280,860", new URL("index.html", import.meta.url).href]);
try {
  const ws = await new Promise((ok, no) => { let s = ""; p.stderr.on("data", d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); p.on("exit", () => no(new Error("Chrome did not start"))); });
  const port = new URL(ws).port; let page;
  for (let i = 0; i < 50 && !page; i++) { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === "page" && t.url.includes("index.html")); if (!page) await new Promise(r => setTimeout(r, 100)); }
  const s = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => s.onopen = r);
  let id = 0; const calls = new Map(); s.onmessage = e => { const m = JSON.parse(e.data); calls.get(m.id)?.(m); };
  const run = expression => new Promise((ok, no) => { calls.set(++id, m => m.result?.exceptionDetails ? no(new Error(JSON.stringify(m.result.exceptionDetails))) : ok(m.result.result.value)); s.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } })); });
  const data = await run(`(async()=>{for(let i=0;i<100&&!window.junction;i++)await new Promise(r=>setTimeout(r,50));
    const b=await junction.buildGif(()=>{});return await new Promise(r=>{const f=new FileReader;f.onload=()=>r(f.result.split(",")[1]);f.readAsDataURL(b)})})()`);
  writeFileSync(out, Buffer.from(data, "base64")); console.log(`wrote ${out}`); s.close();
} finally { p.kill(); await new Promise(r => p.exitCode !== null || p.signalCode ? r() : p.on("exit", r)); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
