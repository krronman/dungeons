import test from "node:test";
import assert from "node:assert/strict";
import { generate, walk, inside } from "../public/map.js";
import { weights, weapons, roll } from "../public/data.js";
import { reset, inventory } from "../inventory.js";
import { step, command, floor, ready } from "../game.js";
import { enter, attack, combat } from "../combat.js";
function player() {
  let p = { gold: 0, book: { 0: 0 }, start: 0 };
  reset(p);
  return p;
}
test("500 floors: spanning tree, traversable centerlines and schedule", () => {
  for (let f = 1; f <= 500; f++) {
    let m = generate(f),
      rs = m.rooms;
    assert(rs.length >= 3 && rs.length <= 6);
    assert.equal(rs.at(-1).type, "exit");
    assert(!walk(m, rs.at(-1)));
    rs.at(-1).state = "open";
    assert.equal(m.paths.length, rs.length - 1);
    assert.equal(
      rs.some((r) => r.type === "boss"),
      f % 10 === 0,
    );
    assert.equal(
      rs.some((r) => r.type === "shop"),
      [3, 6, 9].includes(f % 10),
    );
    rs.forEach((r, i) => {
      for (let q of rs.slice(0, i))
        assert(Math.abs(r.x - q.x) >= 224 || Math.abs(r.y - q.y) >= 160);
    });
    for (let [i, q] of m.paths.entries()) {
      assert(q.a < q.b);
      assert.equal(q.b, i + 1);
      let a = rs[q.a],
        b = rs[q.b];
      for (let j = 0; j <= 320; j++)
        assert(
          walk(m, {
            x: a.x + ((b.x - a.x) * j) / 320,
            y: a.y + ((b.y - a.y) * j) / 320,
          }),
        );
    }
  }
});
test("six families, exact percentile boundaries", () => {
  assert.equal(new Set(weapons.map((w) => w.name)).size, 30);
  for (let i = 0; i < 6; i++)
    assert.equal(weapons.filter((w) => w.k === i).length, 5);
  let bins = weights.map(() => 0);
  for (let n = 0; n < 1000; n++) bins[roll(n)]++;
  assert.deepEqual(bins, [425, 350, 160, 50, 10, 5]);
});
test("party lock, final hit, revisit, next floor and boss transition", () => {
  for (let f = 1; f <= 20; f++) {
    let p = player(),
      g = { ps: [p, player()] };
    floor(g, f);
    for (let r of g.rooms.filter((r) => ["fight", "boss"].includes(r.type))) {
      p.x = r.x;
      p.y = r.y;
      step(g, new Map());
      assert.equal(r.state, "active");
      assert(g.ps.every((q) => inside(q, r)));
      for (let path of g.paths) assert(!walk(g, path));
      for (let e of g.foes) {
        e.hp = 0;
        combat(g);
        if (g.foes.length) assert.equal(r.state, "active");
      }
      assert.equal(r.state, "clear");
      assert(g.paths.slice(0, -1).every((q) => walk(g, q)));
      p.x = p.y = 0;
      step(g, new Map());
      p.x = r.x;
      p.y = r.y;
      step(g, new Map());
      assert.equal(g.foes.length, 0);
    }
    assert(ready(g));
    step(g, new Map());
    p.x = p.y = 0;
    command(g, p, { op: "next" });
    assert.equal(g.floor, f);
    assert.equal(g.phase, "play");
    const exit = g.rooms.at(-1);
    p.x = exit.x;
    p.y = exit.y;
    command(g, p, { op: "next" });
    if (f % 10 === 0) assert.equal(g.phase, "win");
    else assert.equal(g.floor, f + 1);
  }
});
test("all weapons resolve at contact, shield guard and ranged damage", () => {
  for (let w of weapons) {
    let p = player(),
      g = { ps: [p] };
    floor(g, 1);
    reset(p, w.id);
    let r = g.rooms[1];
    enter(g, r);
    let e = g.foes[0];
    g.foes = [e];
    e.x = p.x + 24;
    e.y = p.y;
    for (let i = 0; i < w.wind; i++) {
      assert.equal(e.hp, e.max);
      attack(g, p, { fire: true });
    }
    for (let i = 0; i < 4; i++) combat(g);
    assert(e.hp < e.max);
    assert.equal(p.guard > 0, w.k === 3);
  }
});
test("host only, inventory limits, pickup once, death and permanent progress", () => {
  let p = player(),
    q = player(),
    g = { ps: [p, q], phase: "lobby" };
  command(g, q, { op: "start" });
  assert.equal(g.phase, "lobby");
  command(g, p, { op: "start" });
  assert.equal(p.slots.length, 10);
  assert.equal(p.equipment.length, 4);
  assert.equal(p.slots.filter(Boolean).length, 1);
  assert.equal(p.slots[0].id, 0);
  let r = { offers: [{ id: 8, t: 4, cost: 8 }] };
  p.gold = 20;
  for (let j = 0; j < 2; j++) inventory(p, { op: "take", i: 0 }, r);
  assert.equal(p.gold, 12);
  assert.equal(p.book[8], 4);
  inventory(p, { op: "swap", i: 1, j: 9 });
  assert.equal(p.slots[9].id, 8);
  p.slots.fill({ id: 0, t: 0 });
  r.offers = [{ id: 7, t: 3, cost: 0 }];
  inventory(p, { op: "take", i: 0 }, r);
  assert(r.offers[0]);
  p.hp = q.hp = 0;
  step(g, new Map());
  assert.equal(g.phase, "lost");
  command(g, p, { op: "back" });
  command(g, p, { op: "start" });
  assert.equal(p.gold, 12);
  assert.equal(p.book[8], 4);
  assert.deepEqual(p.slots, player().slots);
});
