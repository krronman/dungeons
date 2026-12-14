import { generate, inside, move } from "./public/map.js";
import { dist } from "./public/data.js";
import { reset, inventory, valid } from "./inventory.js";
import { enter, attack, combat } from "./combat.js";
export const ready = (g) =>
  g.rooms.every(
    (r) => !["fight", "boss"].includes(r.type) || r.state === "clear",
  );
export function floor(g, f) {
  Object.assign(g, generate(f), {
    floor: f,
    foes: [],
    bullets: [],
    fx: [],
    tick: 0,
    phase: "play",
  });
  g.ps.forEach((p, i) =>
    Object.assign(p, {
      x: i * 16,
      y: 0,
      used: [],
      cast: null,
      hp: Math.min(100, p.hp + 18),
    }),
  );
}
export function command(g, p, m) {
  if (g.phase === "lobby") {
    if (m.op === "choose" && valid(m.i, 30) && p.book[m.i] != null)
      p.start = m.i;
    if (m.op === "start" && g.ps[0] === p) {
      g.ps.forEach((q) => reset(q, q.start));
      floor(g, 1);
    }
    return;
  }
  if (g.phase !== "play") {
    if (m.op === "back" && g.ps[0] === p) {
      g.phase = "lobby";
      g.ps.forEach((q) => {
        reset(q);
        q.start = 0;
      });
    }
    return;
  }
  if (!p.hp) return;
  const r = g.rooms.find((r) => dist(p, r) < 34);
  if (m.op === "next" && r?.type === "start" && ready(g)) {
    if (g.floor % 10 === 0) g.phase = "win";
    else floor(g, g.floor + 1);
    return;
  }
  inventory(p, m, r);
}
export function step(g, inputs) {
  g.tick++;
  for (const p of g.ps) {
    if (!p.hp) continue;
    const input = inputs.get(p) || {},
      x = input.x || 0,
      y = input.y || 0,
      s = 3.6 / Math.max(1, Math.hypot(x, y));
    move(g, p, x * s, y * s);
    const room = g.rooms.find((r) => inside(p, r, 7));
    if (room) enter(g, room);
    p.a = p.cast?.a ?? input.a ?? p.a;
    attack(g, p, input);
    input.tap = false;
  }
  combat(g);
  if (g.ps.every((p) => !p.hp)) g.phase = "lost";
}
