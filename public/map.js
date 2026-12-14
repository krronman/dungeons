import { roll } from "./data.js";
import { utilityDrop } from "./utility.js";
export function reward(type, random = Math.random) {
  if ((type === "item" || type === "shop") && random() < 0.5)
    return utilityDrop(random);
  return drop();
}
const specials = ["item", "buff", "forge", "gift", "item"];
const stock = 3;
export const drop = () => ({ id: Math.floor(Math.random() * 30), t: roll() });
export const inside = (p, r, pad = 0) =>
  Math.abs(p.x - r.x) <= 112 - pad && Math.abs(p.y - r.y) <= 80 - pad;
export function generate(f) {
  const types = ["start", f % 10 ? "fight" : "boss"];
  if ([3, 6, 9].includes(f % 10)) types.push("shop");
  const count = types.length + Math.floor(Math.random() * (6 - types.length));
  while (types.length < count)
    types.push(
      Math.random() < 0.24
        ? "fight"
        : specials[Math.floor(Math.random() * specials.length)],
    );
  types.push("exit");
  let rooms = [],
    paths = [];
  for (let type of types) {
    let x = 0,
      y = 0,
      a;
    if (rooms.length) {
      do {
        a = rooms[Math.floor(Math.random() * rooms.length)];
        const [i, j] = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ][Math.floor(Math.random() * 4)];
        x = a.x + i * 320;
        y = a.y + j * 256;
      } while (rooms.some((r) => r.x === x && r.y === y));
      paths.push({
        x: (x + a.x) / 2,
        y: (y + a.y) / 2,
        w: x === a.x ? 24 : 64,
        h: y === a.y ? 24 : 64,
        a: rooms.indexOf(a),
        b: rooms.length,
      });
    }
    let offers = Array.from(
      {
        length:
          type === "shop" ? stock : ["item", "gift"].includes(type) ? 1 : 0,
      },
      () => {
        let item = reward(type);
        return { ...item, cost: type === "shop" ? 8 + item.t * 4 : 0 };
      },
    );
    rooms.push({
      x,
      y,
      type,
      state: type === "exit" ? "locked" : "new",
      offers,
    });
  }
  return { rooms, paths };
}
export function walk(m, p, pad = 5) {
  const active = m.rooms.find((r) => r.state === "active");
  if (active) return inside(p, active, pad);
  return (
    m.rooms.some((r) => r.state !== "locked" && inside(p, r, pad)) ||
    m.paths.some(
      (r) =>
        m.rooms[r.b].state !== "locked" &&
        Math.abs(p.x - r.x) <= r.w - pad &&
        Math.abs(p.y - r.y) <= r.h - pad,
    )
  );
}
export function move(m, p, x, y) {
  if (walk(m, { x: p.x + x, y: p.y })) p.x += x;
  if (walk(m, { x: p.x, y: p.y + y })) p.y += y;
}
