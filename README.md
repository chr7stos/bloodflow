# A million successful tests. One fatal bug.

![Film of the junction: live traffic, one rule removed, and the eleven decisions that lead to a collision](one-fatal-bug.gif)

A road junction with four entrances and no traffic lights, modelled in [Blood](https://github.com/anomalyco/blood)
0.0.26. One model is simulated at random, model checked, proved safe by induction, and drawn in the browser.

Open `web/index.html`. No server is needed. `one-fatal-bug.gif` is the film of the crash.

## Result

| Method | Question | Answer |
|---|---|---|
| 1 million random simulations | Can the bug escape? | Yes. With 1 heartbeat in 1,000 missed, ten campaigns of a million runs found 0 collisions. The calculated chance is 4.8e-9 per run, so a million runs see nothing 99.5% of the time. |
| Exhaustive model checking | Can it find a collision? | Yes. The shortest one takes 11 decisions. |
| Corrected algorithm | Is it safe in every reachable state? | Yes. All 160,537 states are safe and free of deadlock, and every waiting car crosses under the fairness below. |

The answer depends on the miss rate. At 1 in 100, the same campaigns found 3 to 7 collisions each (4.8 expected).

## The protocol

A car arrives, waits, reserves the zones on its route, and drives. A car that misses three heartbeats in a row can have its
reservation revoked. Three conditions each hold up one property, and removing one breaks that property:

| Condition (`Rules` in `model.blood`) | Property | Counterexample without it |
|---|---|---|
| `clear_before_revoke`: never revoke a car that is inside | Safety | Collision in 11 decisions |
| `whole_route`: reserve the whole route at once | Deadlock freedom | Gridlock in 12 decisions |
| `yield_to_earlier`: yield to earlier crossing cars | Liveness | A cycle in which one car waits for ever |

**Fairness.** Granting is weakly fair and driving is strongly fair. With only weak fairness on driving, liveness fails even for
the correct rules: a car can stall, lose its reservation and queue again for ever. The checker shows that cycle too.

## Safety by induction

`invariant` in `model.blood`: a cleared car holds its reservation, a car inside a zone holds a reservation for it, and no zone
is reserved twice. That implies no zone is occupied twice. `induction.blood` checks every legal move from every typed
configuration where it holds, reachable or not: 30,052 moves, none escape. It lets a revocation happen at any time and ignores
the queue, so safety holds for every heartbeat limit and queue order.

## Limits

- The model has one car per entrance, four zones, and one decision at a time. It is not a model of vehicle dynamics.
- Cars trust their reservations and do not brake for what they see.
- Deadlock freedom and liveness are checked at a heartbeat limit of three only.
- A check stops at the first safety or deadlock failure, so other properties are not decided for those two broken variants.
- Blood is pre-alpha, and the proofs are only as good as its compiler and `verify` package.

## Run it

```sh
export PATH="$HOME/.blood/bin:$PATH"
blood test                 # 11 tests: the properties, the counterexamples, the induction
./run-experiment.sh        # every check and 20 campaigns, side by side, into results.jsonl
web/build.sh               # model to WebAssembly, plus results, into web/engine.js (needs wasm-ld)
node web/make-gif.mjs      # the film, through headless Chrome
```

| File | What it is |
|---|---|
| `model.blood` | The protocol: state, guards, moves, invariant |
| `spec.blood` | The model as `verify` reads it: safety, deadlock, liveness, fairness |
| `sim.blood` | Random campaigns, and the calculated chance of a collision |
| `induction.blood` | The inductive safety check |
| `web.blood` | The WebAssembly exports |
| `web/` | The page. JavaScript draws; every move is decided by the Blood model |

The page follows the Ribbon design language. Its typeface, Haffer, is licensed and not included here. Without it the page and
the GIF fall back to Inter or the system font. If you have a licence, put `Haffer-Regular.otf`, `Haffer-Medium.otf` and
`Haffer-SemiBold.otf` in `web/fonts/`.

## Do you bleed?

![Animation: a caped figure holds an armoured knight in the rain and asks "Do you bleed?". The knight says it passed a million tests. A scan of 99,761 states cracks its armour in eleven steps](do-you-bleed/do-you-bleed.gif)

A short fan-made film about the same result, with original characters. It is not an official Blood advert.
[Watch it with sound](do-you-bleed/do-you-bleed.mp4).

To play it live, open `do-you-bleed/film.html`. To render the video and the GIF again, run `node do-you-bleed/make.mjs`,
which needs Node, Google Chrome and ffmpeg.
