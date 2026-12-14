import { region, rooms, weapons, colors } from "./data.js";
import { icons, sprite, rect, scene } from "./art.js";
import { effects } from "./effects.js";
import { utilityIcons } from "./utility-art.js";
const icon = (item) => (item.util ? utilityIcons[item.util] : icons[item.id]);
import { motion } from "./motion.js";
const canvas = document.querySelector("canvas"),
  c = canvas.getContext("2d");
const box = (...a) => rect(c, ...a);
let camX = 0,
  camY = 0,
  last = 0;
export function aim(x, y) {
  return Math.atan2(
    (y * canvas.height) / innerHeight - canvas.height / 2,
    (x * canvas.width) / innerWidth - canvas.width / 2,
  );
}
const tiles = new WeakMap();
function tile(key, x, y, w, h, color, passage = false) {
  let cached = tiles.get(key);
  if (!cached) {
    cached = document.createElement("canvas");
    cached.width = w + 10;
    cached.height = h + 15;
    const ctx = cached.getContext("2d");
    ctx.translate(5 - x, 10 - y);
    paintTile((...args) => rect(ctx, ...args), x, y, w, h, color, passage);
    tiles.set(key, cached);
  }
  c.drawImage(cached, x - 5, y - 10);
}
function paintTile(box, x, y, w, h, color, passage) {
  if (passage) {
    if (w > h) {
      box(x, y - 5, w, h + 10, "#202339");
      box(x, y - 5, w, 2, "#596073");
    } else box(x - 5, y, w + 10, h, "#202339");
  } else {
    box(x - 5, y - 10, w + 10, h + 15, "#111323");
    box(x - 4, y - 9, w + 8, h + 11, "#596073");
    box(x - 4, y - 6, w + 8, h + 10, "#202339");
  }
  for (let j = y; j < y + h; j += 16)
    for (let i = x; i < x + w; i += 16) {
      box(i, j, 16, 16, color);
      box(i, j, 15, 1, "#ffffff0d");
      box(i, j + 15, 16, 1, "#10132a44");
      let seed = Math.abs(i * 31 + j * 13) % 17;
      if (seed < 6) {
        box(i + seed, j + 6, 4, 2, "#10152644");
        box(i + seed + 3, j + 9, 2, 1, "#ffffff20");
      }
    }
}
function world(g, p, dt, time) {
  p = motion.sample(p, g, time);
  let w = canvas.width,
    h = canvas.height,
    [, base, accent] = region(g.floor);
  camX = p.x - w / 2;
  camY = p.y - h / 2;
  let X = Math.round(camX),
    Y = Math.round(camY);
  box(0, 0, w, h, "#0c1020");
  for (let i = 0; i < 110; i++)
    box(
      (i * 37 - X * 0.12 + w * 2) % w,
      (i * i * 19 - Y * 0.12 + h * 2) % h,
      1,
      1,
      i % 3 ? "#19243a" : "#293449",
    );
  c.save();
  c.translate(-X, -Y);
  c.textAlign = "center";
  c.font = "bold 10px sans-serif";
  for (const r of g.rooms) {
    if (
      Math.abs(r.x - X - w / 2) > w / 2 + 120 ||
      Math.abs(r.y - Y - h / 2) > h / 2 + 96
    )
      continue;
    tile(r, r.x - 112, r.y - 80, 224, 160, base);
    for (let dx of [-99, 99])
      for (let dy of [-68, 68]) {
        box(r.x + dx - 4, r.y + dy - 6, 8, 13, "#1c2032");
        box(r.x + dx - 3, r.y + dy - 7, 6, 6, accent);
        box(r.x + dx - 1, r.y + dy - 9, 2, 6, "#fffadb");
      }
    c.fillStyle = accent;
    c.fillText(
      rooms[r.type] + (r.state === "clear" ? " · 완료" : ""),
      r.x,
      r.y - 42,
    );
    if (!["boss", "fight"].includes(r.type)) {
      box(r.x - 15, r.y - 9, 30, 22, "#121b30");
      box(r.x - 13, r.y - 10, 26, 20, accent);
      box(r.x - 11, r.y - 8, 22, 16, "#22243b");
      if (r.type === "exit") {
        for (let i = 0; i < 4; i++)
          box(r.x - 9 + i * 2, r.y - 6 + i * 4, 18 - i * 4, 2, accent);
      } else if (r.offers.some(Boolean))
        c.drawImage(icon(r.offers.find(Boolean)), r.x - 7, r.y - 8, 16, 16);
      else {
        c.fillStyle = accent;
        c.fillText(rooms[r.type][0], r.x, r.y + 3);
      }
    }
  }
  for (let q of g.paths) {
    if (
      Math.abs(q.x - X - w / 2) > w / 2 + 76 ||
      Math.abs(q.y - Y - h / 2) > h / 2 + 76
    )
      continue;
    tile(q, q.x - q.w, q.y - q.h, q.w * 2, q.h * 2, base, true);
    for (let r of [g.rooms[q.a], g.rooms[q.b]]) {
      const vertical = r.x === q.x,
        x = r.x + Math.sign(q.x - r.x) * 112,
        y = r.y + Math.sign(q.y - r.y) * 80;
      for (let d = -24; d <= 24; d += 6)
        if (
          Math.abs(d) === 24 ||
          r.state === "active" ||
          (g.rooms[q.b].state === "locked" && r === g.rooms[q.a])
        )
          box(
            x + (vertical ? d : 0) - 3,
            y + (vertical ? 0 : d) - 3,
            6,
            6,
            r.state === "active" || g.rooms[q.b].state === "locked"
              ? "#ff634e"
              : accent,
          );
    }
  }
  for (const enemy of g.foes) {
    const e = motion.sample(enemy, g, time, true);
    sprite(
      c,
      e.x,
      e.y,
      e.kind,
      e.hurt ? "#fff" : ["#e35477", "#b581ed", "#eb884a", "#f25968"][e.kind],
      g.tick % 12 < 6 ? 1 : 0,
    );
    box(e.x - 12, e.y + 10, 24, 2, "#151321");
    box(e.x - 12, e.y + 10, Math.ceil((24 * e.hp) / e.max), 2, "#ff7964");
  }
  for (const actor of g.actors) {
    const a = motion.sample(actor, g, time);
    if (!a.hp) continue;
    const w = a.item && weapons[a.item.id],
      phase = a.cast
        ? -a.cast.time / w.wind
        : w
          ? Math.max(0, (a.cd - w.wait + w.wind + 6) / 6)
          : 0;
    let dx = Math.cos(a.a),
      dy = Math.sin(a.a);
    sprite(
      c,
      a.x + dx * phase * 3,
      a.y + dy * phase * 3,
      -1,
      a.hurt > 10
        ? "#fff"
        : a.guard
          ? "#62fadb"
          : a.id === p.id
            ? "#9ecaf4"
            : "#d498ef",
      g.tick % 16 < 8 ? 1 : 0,
    );
    if (a.item) {
      c.save();
      c.translate(
        Math.round(a.x + dx * (11 + phase * 6)),
        Math.round(a.y + dy * (11 + phase * 6)),
      );
      if (w) c.rotate(a.a + 0.78 + phase * 0.6);
      c.drawImage(icon(a.item), -8, -8, 16, 16);
      c.restore();
    }
    if (a.id === p.id) box(a.x - 2, a.y - 21, 5, 3, "#ffdb75");
  }
  effects(c, g, X, Y, dt);
  c.restore();
  c.save();
  c.translate(w - 69, 53);
  for (const q of g.paths)
    box(
      q.x / 16 - q.w / 12,
      q.y / 16 - q.h / 12,
      Math.ceil(q.w / 6),
      Math.ceil(q.h / 6),
      "#9391aa",
    );
  for (const r of g.rooms)
    box(
      r.x / 16 - 6,
      r.y / 16 - 4,
      12,
      8,
      r.type === "exit"
        ? r.state === "locked"
          ? "#73788e"
          : "#66ffd5"
        : r.state === "clear"
          ? accent
          : ["boss", "fight"].includes(r.type)
            ? "#fc6e76"
            : r.type === "start"
              ? "#c3c2df"
              : "#ffd280",
    );
  box(p.x / 16 - 1, p.y / 16 - 1, 3, 3, "#fff");
  c.restore();
}
export function draw(g, p, time) {
  const playing = g?.phase === "play";
  const h = playing
      ? Math.max(
          270,
          Math.min(450, Math.round((420 * innerHeight) / innerWidth)),
        )
      : 270,
    w = playing ? Math.round((h * innerWidth) / innerHeight) : 480;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  c.imageSmoothingEnabled = false;
  if (playing) world(g, p, Math.min(0.08, (time - last) / 1000), time);
  else scene(c, time / 1000);
  last = time;
}
