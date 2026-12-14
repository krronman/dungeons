import { generate, inside, move } from "./public/map.js";
import { maxHP } from "./public/utility.js";
import { dist, stamina } from "./public/data.js";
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
      hp: Math.min(maxHP, p.hp + 18),
    }),
  );
}
export function command(g, p, m) {
  if (g.phase === "lobby") {
    if (
      m.op === "choose" &&
      valid(m.i, 30) &&
      m.util === undefined &&
      p.common.includes(m.i) &&
      (m.t === undefined || m.t === 0)
    )
      p.start = m.i;
    if (m.op === "start" && g.ps[0] === p) {
      g.ps.forEach((q) => reset(q, q.common.includes(q.start) ? q.start : 0));
      floor(g, 1);
    }
    return;
  }
  if (g.phase !== "play") {
    if (m.op === "back" && g.ps[0] === p) {
      Object.assign(g, {
        phase: "lobby",
        floor: 0,
        rooms: [],
        paths: [],
        foes: [],
        bullets: [],
        fx: [],
      });
      g.ps.forEach((q) => {
        reset(q);
        q.start = 0;
      });
    }
    return;
  }
  if (!p.hp) return;
  const r = g.rooms.find((r) => dist(p, r) < 34);
  if (m.op === "next" && r?.type === "exit" && r.state === "open" && ready(g)) {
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
      s = 3.6 / Math.max(1, Math.hypot(x, y)),
      ox = p.x,
      oy = p.y;
    const sprint = input.sprint && !p.tired && p.energy > 0 && (x || y);
    const speed = s * (sprint ? 1.2 : 1);
    if (x || y) move(g, p, x * speed, y * speed);
    const running = sprint && (ox !== p.x || oy !== p.y);
    p.energy = Math.min(
      stamina.max,
      Math.max(0, p.energy + (running ? -stamina.drain : stamina.regen) / 30),
    );
    if (p.energy < 1e-7) {
      p.energy = 0;
      p.tired = true;
    }
    if (p.energy >= stamina.restart) p.tired = false;
    const room = g.rooms.find((r) => inside(p, r, 7));
    if (room) enter(g, room);
    p.a = p.cast?.a ?? input.a ?? p.a;
    attack(g, p, input);
    input.tap = false;
  }
  combat(g);
  if (ready(g)) g.rooms.at(-1).state = "open";
  if (g.ps.every((p) => !p.hp)) g.phase = "lost";
}
