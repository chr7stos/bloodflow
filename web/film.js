// The film: a fixed script over the same World the page uses, drawn frame by frame so it can be
// turned into a GIF. `trace` is the counterexample the checker found just now.
const FILM = { size: 640, fps: 15 };

function* film(engine, trace, facts) {
  const dt = 1 / FILM.fps, S = FILM.size, scene = 440, sx = S - scene, bar = S - scene;
  const wrap = (g, text, x, y, width, line, strike) => {
    let row = "";
    const put = () => { g.fillText(row, x, y); if (strike) g.fillRect(x, y - line * .27, g.measureText(row).width, 3); };
    for (const w of text.split(" ")) {
      if (row && g.measureText(row + " " + w).width > width) { put(); y += line; row = w; } else row = row ? row + " " + w : w;
    }
    put(); return y + line;
  };
  const card = (g, ground, ink, big, small, strike) => {
    g.fillStyle = ground; g.fillRect(0, 0, S, S); g.fillStyle = ink; g.textAlign = "left"; g.textBaseline = "alphabetic";
    g.font = "600 76px Haffer, system-ui, sans-serif"; const y = wrap(g, big, 36, 104, S - 64, 75);
    if (small) { g.font = "400 34px Haffer, system-ui, sans-serif"; wrap(g, small, 38, Math.max(y + 10, 470), S - 76, 43, strike); }
  };
  const stage = (g, world, ground, ink, head, say, count) => {
    g.fillStyle = ground; g.fillRect(0, 0, S, S);
    world.draw(g, sx, bar, scene);
    g.fillStyle = ink; g.textAlign = "left"; g.textBaseline = "alphabetic";
    g.font = "600 64px Haffer, system-ui, sans-serif"; wrap(g, head, 24, 74, S - 48, 64);
    g.font = "500 26px Haffer, system-ui, sans-serif"; wrap(g, say, 24, bar + 26, sx - 40, 32);
    if (count) { g.font = "600 64px Haffer, system-ui, sans-serif"; g.fillText(count, 24, S - 30); }
  };
  const hold = function* (secs, draw) { for (let t = 0; t < secs; t += dt) yield draw; };

  yield* hold(2.6, g => card(g, BLACK, WHITE, "A million successful tests. One fatal bug."));

  const live = new World(engine, ALL_RULES);
  let seed = 11, wait = 0;
  for (let t = 0; t < 5.5; t += dt) {
    if ((wait -= dt) <= 0) { live.act(engine.pick(live.state, ALL_RULES, 0, seed++), .3); wait = .2; }
    live.advance(dt);
    yield g => stage(g, live, WHITE, BLACK, "Four entrances. No traffic lights.", "Cars reserve the zones they need. Blue is reserved.");
  }
  yield* hold(3.2, g => card(g, WHITE, BLACK, "Remove one rule.", "Never take back the reservation of a car that is inside the junction.", true));
  yield* hold(3.2, g => card(g, WHITE, BLACK, `${facts.runs} random runs. ${facts.found} collisions.`, "The bug is there. The tests do not see it."));
  yield* hold(3, g => card(g, BLUE, BLACK, "Blood checks every state instead.", `It finds a crash in ${facts.found_in} seconds. ${trace.length} decisions, start to finish.`));

  const world = new World(engine, 6);
  for (let i = 0; i < trace.length; i++) {
    const said = world.act(trace[i], .55), last = i === trace.length - 1;
    for (let t = 0; t < (last ? 3 : trace[i] >= 20 && trace[i] < 24 ? .8 : trace[i] >= 24 ? 2.4 : 1.15); t += dt) {
      world.advance(dt);
      yield g => stage(g, world, last ? YELLOW : WHITE, BLACK, last ? "Collision." : "The shortest way to a crash.", said, `${i + 1}/${trace.length}`);
    }
  }
  yield* hold(4, g => card(g, BLACK, WHITE, "Put the rule back. Proved safe.", `All ${facts.states} reachable states checked. No collision in any of them.`));
}

// Lets the page repaint. A message, unlike a timer, is not slowed down in a background tab.
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

async function makeGif(engine, trace, facts, progress) {
  await document.fonts.load("600 64px Haffer"); await document.fonts.load("500 26px Haffer"); await document.fonts.load("400 20px Haffer");
  const c = document.createElement("canvas"); c.width = c.height = FILM.size;
  const g = c.getContext("2d", { willReadFrequently: true });
  let total = 0; for (const _ of film(engine, trace, facts)) total++;
  const gif = new Gif(FILM.size, FILM.size, COLOURS);
  let i = 0, clock = 0;
  for (const draw of film(engine, trace, facts)) {
    draw(g);
    // GIF time is in hundredths; carry the remainder so 15 frames last one second.
    const until = Math.round(++i * 100 / FILM.fps);
    gif.frame(g.getImageData(0, 0, FILM.size, FILM.size).data, until - clock); clock = until;
    if (i % 6 === 0) { progress(i / total); await breathe(); }
  }
  return gif.blob();
}
