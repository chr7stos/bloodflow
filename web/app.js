{
const $ = id => document.getElementById(id), fmt = n => n.toLocaleString("en-GB");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pickResult = (k, f = () => true) => RESULTS.find(r => k in r && f(r));

// ── Numbers in the text come from results.jsonl ────────────────────────────────────────────────
const RUNS = 1e6;
const exact = RESULTS.filter(r => r.exact).map(r => r.exact);
const correct = pickResult("check", r => r.check === "correct").result.explore;
const camps = RESULTS.filter(r => r.campaign?.miss_ppm === 1000).map(r => r.campaign);
const good = pickResult("induction", r => r.induction), bad = pickResult("induction", r => !r.induction);
const facts = {
  chain: fmt(pickResult("chain_states").chain_states),
  missed: fmt(camps.reduce((n, c) => n + c.collided, 0)),
  every: fmt(Math.round(1 / exact.find(e => e.miss_ppm === 1000).chance_per_run / 1e6)),
  trace: pickResult("check", r => r.check === "no_safety").result.explore.steps.length,
  states: fmt(correct.states), holding: fmt(good.holding), moves: fmt(good.transitions),
  escapes: good.escapes === 0 ? "none" : fmt(good.escapes), badescapes: fmt(bad.escapes),
};
for (const el of document.querySelectorAll("[data-f]")) el.textContent = facts[el.dataset.f];

const bars = $("bars");
const showBars = ppm => bars.replaceChildren(...exact.map(e => {
  const p = Math.exp(RUNS * Math.log1p(-e.chance_per_run)), row = document.createElement("div");
  const name = document.createElement("span"), cell = document.createElement("span"), bar = document.createElement("i"), val = document.createElement("span");
  name.textContent = `1 in ${fmt(Math.round(1e6 / e.miss_ppm))}`; bar.style.width = p * 100 + "%"; cell.append(bar);
  val.textContent = p > .9995 ? ">99.9%" : p < .001 ? "<0.1%" : (p * 100).toFixed(1) + "%";
  if (e.miss_ppm === ppm) row.className = "on";
  row.append(name, cell, val); return row;
}));
showBars(1000);

// ── The live junction ──────────────────────────────────────────────────────────────────────────
const CONDITIONS = {
  7: ["Safety condition", "Never take back the reservation of a car that is inside the junction."],
  6: ["Safety condition, removed", "Never take back the reservation of a car that is inside the junction."],
  5: ["Deadlock condition, removed", "Reserve the whole route at once, not one zone at a time."],
  3: ["Liveness condition, removed", "Yield to every earlier car whose route crosses yours."],
};
const canvas = $("scene"), g = canvas.getContext("2d");
let engine, module, world, rules = ALL_RULES, trace = null, loopFrom = -1, at = 0, mode = "live", playing = false, wait = 0;
let seed = Math.random() * 2 ** 31 | 0;

const size = () => {
  const px = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
  if (px && canvas.width !== px) canvas.width = canvas.height = px;
};
const show = () => { size(); world.draw(g, 0, 0, canvas.width); };

const goTo = n => { // Rebuild the state after the first n decisions, with no animation.
  world.rules = rules; world.reset(); at = 0;
  while (at < n) world.act(trace[at++]);
  world.advance(9);
};
const mark = () => [...$("steps").children].forEach((li, i) => {
  const b = li.firstChild; b.className = i === at - 1 ? "now" + (world.crash >= 0 ? " hit" : "") : "";
  b.toggleAttribute("aria-current", i === at - 1);
});
const next = () => {
  if (at >= trace.length) {
    if (loopFrom < 0) { playing = false; return; }
    at = loopFrom; // A liveness failure ends in a cycle that can repeat for ever.
  }
  world.act(trace[at++], .6); mark();
};
const pace = () => trace[at - 1] >= 24 ? 1.8 : trace[at - 1] >= 20 && trace[at - 1] < 24 ? .6 : .95;

const setMode = m => {
  mode = m;
  const broken = rules !== ALL_RULES;
  $("break").hidden = broken; $("fix").hidden = $("replay").hidden = !broken; $("free").hidden = !broken || m === "live";
  $("steps").hidden = m !== "replay"; $("intro").hidden = broken;
  $("rule").classList.toggle("off", broken); $("hero").classList.toggle("broken", broken);
  [$("ruleName").textContent, $("ruleText").textContent] = CONDITIONS[rules];
};
const live = () => {
  world.rules = rules; world.reset(); setMode("live"); wait = 0;
  $("say").textContent = rules === ALL_RULES ? "Live traffic. Every move is decided by the Blood model." : "Live traffic without the rule. It looks fine. That is the problem.";
};
const replay = () => { goTo(0); setMode("replay"); playing = true; wait = .5; mark(); };

let checker;
const check = bits => new Promise((ok, no) => { // The real model checker, in a worker so the page stays smooth.
  checker?.terminate(); checker = worker();
  checker.onmessage = e => ok(e.data); checker.onerror = e => no(e); checker.postMessage({ module, check: bits });
});
const breakIt = async bits => {
  rules = bits; live(); $("say").textContent = "Blood is exploring every reachable state.";
  scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
  let found;
  try { found = await check(bits); } catch { $("say").textContent = "The checker could not run in this browser."; return; }
  if (rules !== bits) return; // The visitor moved on.
  const v = found.answer.explore.verdict === "violated" ? found.answer.explore : found.answer.live_strong;
  trace = v.steps || [...v.stem, ...v.cycle]; loopFrom = v.steps ? -1 : v.stem.length;
  const secs = (found.ms / 1000).toFixed(2), seen = fmt(found.answer.seen);
  $("say").textContent = bits === 6 ? `Blood checked ${seen} states in ${secs} seconds and found a collision. The shortest way there takes ${trace.length} decisions.`
    : bits === 5 ? `Blood checked ${seen} states in ${secs} seconds and found gridlock. Four cars each hold a zone the next one needs.`
    : `Blood checked ${seen} states in ${secs} seconds. They are safe, but one car can wait for ever while the rest repeat this cycle.`;
  // Words for each decision come from the same World that draws it.
  const teller = new World(engine, bits);
  $("steps").replaceChildren(...trace.map((code, i) => {
    const li = document.createElement("li"), b = document.createElement("button"), n = document.createElement("span"), t = document.createElement("span");
    n.textContent = i + 1; t.textContent = teller.act(code); b.append(n, t);
    b.onclick = () => { playing = false; goTo(i); at = i; next(); };
    li.append(b); return li;
  }));
  replay();
};
$("break").onclick = () => breakIt(6);
for (const b of document.querySelectorAll("[data-break]")) b.onclick = () => breakIt(+b.dataset.break);
$("fix").onclick = () => { rules = ALL_RULES; trace = null; checker?.terminate(); live(); };
$("replay").onclick = () => trace && replay();
$("free").onclick = live;

let last = 0;
const frame = now => {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if ((wait -= dt) <= 0) {
    if (mode === "live") { world.act(engine.pick(world.state, rules, 1000, seed = seed + 1 >>> 0), .4); wait = still ? 1.2 : .28; }
    else if (playing) { next(); wait = pace(); }
  }
  world.advance(still ? 9 : dt); show(); requestAnimationFrame(frame);
};

// ── Workers: the same WebAssembly module, off the main thread ──────────────────────────────────
const job = () => {
  onmessage = ({ data }) => {
    const e = new WebAssembly.Instance(data.module, {}).exports; e.__wasm_call_ctors?.();
    if (data.check !== undefined) {
      const room = 65536, p = e.blood_alloc(room, 16) >>> 0, t = performance.now(), n = e.jx_check(data.check, p, room), ms = performance.now() - t;
      return postMessage({ ms, answer: JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer, p, n))) });
    }
    for (let i = data.from; i < data.to; i += 5000) {
      const runs = Math.min(5000, data.to - i);
      postMessage({ runs, hits: e.jx_campaign(6, data.ppm, 100, data.seed, i, runs) >>> 0 });
    }
  };
};
const jobUrl = URL.createObjectURL(new Blob([`(${job})()`], { type: "text/javascript" }));
const worker = () => new Worker(jobUrl);

let pool = [];
$("run").onclick = () => {
  const ppm = +document.querySelector("[name=ppm]:checked").value, n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
  const from = performance.now(), s = Math.random() * 2 ** 31 | 0; let runs = 0, hits = 0;
  pool.forEach(w => w.terminate()); $("run").disabled = true; $("run").textContent = "Running";
  const end = text => { pool.forEach(w => w.terminate()); pool = []; $("run").disabled = false; $("run").textContent = "Run a million more"; if (text) $("ran").textContent = text; };
  pool = Array.from({ length: n }, (_, i) => {
    const w = worker();
    w.onmessage = ({ data }) => {
      runs += data.runs; hits += data.hits;
      $("found").textContent = fmt(hits); $("bar").style.width = runs / RUNS * 100 + "%";
      $("ran").textContent = `${hits === 1 ? "collision" : "collisions"} in ${fmt(runs)} runs.`;
      if (runs === RUNS) end(`${hits === 1 ? "collision" : "collisions"} in ${fmt(RUNS)} runs, ${((performance.now() - from) / 1000).toFixed(1)} seconds. ` + (hits ? "The bug showed itself." : "The bug is still there."));
    };
    w.onerror = () => end("The simulations could not run in this browser.");
    w.postMessage({ module, ppm, seed: s, from: RUNS / n * i | 0, to: i === n - 1 ? RUNS : RUNS / n * (i + 1) | 0 });
    return w;
  });
};
for (const r of document.querySelectorAll("[name=ppm]")) r.onchange = () => showBars(+r.value);

// ── The GIF ────────────────────────────────────────────────────────────────────────────────────
let gif;
const buildGif = async progress => {
  const found = await check(6);
  return makeGif(engine, found.answer.explore.steps, { runs: fmt(camps[0].runs), found: camps[0].collided, found_in: (found.ms / 1000).toFixed(2), states: facts.states }, progress);
};
$("gif").onclick = async () => {
  $("gif").disabled = true;
  try {
    gif = await buildGif(p => { $("gifSay").textContent = `Drawing and encoding, ${Math.round(p * 100)}%.`; });
    $("gifImg").src = URL.createObjectURL(gif); $("gifImg").hidden = false;
    $("gifSay").textContent = `Done. ${(gif.size / 1e6).toFixed(1)} MB, 640 by 640.`;
    // On claude.ai a page saves files through the host; opened from disk, a plain link does it.
    const host = window.claude ? await window.claude.use("downloads").catch(() => null) : null;
    $("save").hidden = !!window.claude && !host;
    $("save").onclick = async () => {
      if (host) { try { await host.save({ filename: "one-fatal-bug.gif", data: gif }); } catch { $("gifSay").textContent = "The file was not saved."; } return; }
      const a = document.createElement("a"); a.href = $("gifImg").src; a.download = "one-fatal-bug.gif"; a.click();
    };
  } catch { $("gifSay").textContent = "The GIF could not be made in this browser."; }
  $("gif").disabled = false;
};

Engine.compile().then(m => {
  module = m; engine = new Engine(m); world = new World(engine, rules); live(); requestAnimationFrame(frame);
  window.junction = { buildGif, breakIt }; // Used by web/make-gif.mjs.
}).catch(() => { $("say").textContent = "This browser could not start the model. It needs WebAssembly with SIMD."; });
}
