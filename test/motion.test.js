import test from "node:test";
import assert from "node:assert/strict";
import { Motion, tickMs } from "../public/motion.js";
import { throwRange, playerWidth, upgradeCost } from "../public/data.js";
import { inventory, reset } from "../inventory.js";
import { attack, combat } from "../combat.js";
import { floor } from "../game.js";
import { walk } from "../public/map.js";
function snapshot(tick) {
  return {
    id: 1,
    phase: "play",
    floor: 1,
    tick,
    actors: [
      { id: 1, hp: 5, x: tick * 3.6, y: 0 },
      { id: 2, hp: 5, x: tick * 2, y: 0 },
    ],
    foes: [{ id: 11, x: tick * 1.5, y: 0, hp: 10 }],
    rooms: [{ x: 0, y: 0 }],
    paths: [],
  };
}
test("continuous confirmed movement at 30/60/120/144 Hz and 1–3 ticks per packet", () => {
  for (const fps of [30, 60, 120, 144])
    for (const stride of [1, 2, 3]) {
      const m = new Motion();
      let next = 0,
        g,
        prev;
      for (let frame = 0; frame <= fps * 0.9; frame++) {
        const now = (1000 * frame) / fps;
        while (next * tickMs <= now + 0.00001) {
          g = snapshot(next);
          m.push(g, next * tickMs);
          next += stride;
        }
        const xs = [
          m.sample(g.actors[0], g, now).x,
          m.sample(g.actors[1], g, now).x,
          m.sample(g.foes[0], g, now, true).x,
        ];
        if (now > 230)
          for (const [i, speed] of [3.6, 2, 1.5].entries())
            assert(Math.abs(xs[i] - prev[i] - (speed * 30) / fps) < 0.0001);
        assert(xs[0] <= g.actors[0].x + 0.001);
        prev = xs;
      }
    }
});
test("warp, respawn, wall, jitter, identity after removal and floor resets", () => {
  const m = new Motion();
  for (let i = 0; i < 10; i++) {
    const g = snapshot(i);
    m.push(g, i * tickMs + (i % 2) * 11);
    assert(walk(g, m.sample(g.actors[1], g, i * tickMs + 18)));
  }
  let g = snapshot(10);
  g.actors[0].warp = 1;
  g.actors[0].x = -90;
  g.actors[1].hp = 0;
  g.foes.unshift({ id: 10, hp: 10, x: -30, y: 0 });
  m.push(g, 340);
  assert.equal(m.sample(g.actors[0], g, 340).x, -90);
  g = snapshot(11);
  m.push(g, 370);
  assert.equal(m.sample(g.actors[1], g, 370).x, 22);
  assert(m.sample(g.foes[0], g, 370, true).x > 10);
  g.floor++;
  g.tick = 0;
  g.actors[0].x = 0;
  m.push(g, 400);
  assert.equal(m.sample(g.actors[0], g, 400).x, 0);
});
test("locked doors never interpolated through", () => {
  const m = new Motion(),
    g = snapshot(0);
  g.rooms[0].state = "active";
  g.actors[0].x = 107;
  m.push(g, 0);
  for (let i = 1; i < 30; i++) {
    const p = snapshot(i);
    p.rooms = g.rooms;
    p.actors[0].x = 107;
    p.actors[0].y = i;
    m.push(p, i * tickMs);
    assert(walk(p, m.sample(p.actors[0], p, i * tickMs + 10)));
  }
});
test("typed pickups, reciprocal swaps and keyboard bounds", () => {
  const p = { gold: 0, book: { 0: 0 } };
  reset(p);
  const take = (item) =>
    inventory(p, { op: "take", i: 0 }, { offers: [{ ...item, cost: 0 }] });
  take({ util: "chair", t: 2 });
  take({ id: 7, t: 2 });
  take({ id: 8, t: 1 });
  take({ util: "potion", t: 1 });
  take({ util: "shuriken", t: 2 });
  const s = p.slots;
  assert.deepEqual(
    s.map((x) => x?.util ?? x?.id),
    [0, 7, "chair", "potion", 8, "shuriken", undefined, undefined, undefined],
  );
  for (const [i, j] of [
    [0, 2],
    [3, 1],
    [4, 3],
    [5, 0],
    [1, 9],
  ]) {
    const old = structuredClone(s);
    inventory(p, { op: "swap", i, j });
    assert.deepEqual(s, old);
  }
  inventory(p, { op: "swap", i: 2, j: 5 });
  assert.equal(s[2].util, "shuriken");
  inventory(p, { op: "slot", i: 4 });
  assert.equal(p.slot, 0);
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((t) => upgradeCost({ t, upgrades: 17 })),
    [20, 40, 80, 160, 320, 640],
  );
});
test("both thrown items hit exactly three player widths and no farther", () => {
  assert.equal(throwRange, 3 * playerWidth);
  for (const util of ["chair", "shuriken"])
    for (const a of [0, Math.PI / 4, Math.PI]) {
      const p = { gold: 0, book: { 0: 0 } },
        g = { ps: [p] };
      reset(p);
      floor(g, 1);
      p.a = a;
      p.slot = 2;
      p.slots[2] = { util, t: 2, count: 1 };
      g.foes = [throwRange, throwRange + 0.1].map((r) => ({
        x: r * Math.cos(a),
        y: r * Math.sin(a),
        hp: 500,
      }));
      attack(g, p, { tap: true });
      for (let i = 0; i < 8; i++) combat(g);
      assert.equal(g.foes[1].hp, 500);
      assert.equal(g.foes[0].hp, util === "chair" ? 200 : 400);
      assert(
        Math.abs(Math.hypot(g.bullets[0].x, g.bullets[0].y) - throwRange) <
          0.001,
      );
      combat(g);
      assert.equal(g.bullets.length, 0);
    }
});
