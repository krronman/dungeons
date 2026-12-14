import {
  createFx,
  createFrame,
  clearFrame,
  composite,
  painterFor,
  hex,
} from "./vendor/core/index.js";
import * as slash from "./vendor/fx/melee/sword-slash.js";
import * as thrust from "./vendor/fx/melee/thrust.js";
import * as axe from "./vendor/fx/melee/heavy-cleave.js";
import * as block from "./vendor/fx/impacts/shield-block.js";
import * as spark from "./vendor/fx/impacts/hit-spark.js";
import * as crit from "./vendor/fx/impacts/crit-hit.js";
import * as flash from "./vendor/fx/projectiles/muzzle-pistol.js";
import { colors } from "./data.js";
const bow = {
  draw(p, t, o) {
    let d = 1 - t / 0.16;
    for (let y of [-9, 9]) {
      p.line(9, y, 15, 0, hex(o.tint), d);
      p.line(9, y, 6 + 8 * d, 0, -1, d);
    }
  },
  meta: { duration: 0.16 },
};
const modules = [slash, bow, flash, block, thrust, axe];
let active = [],
  f,
  layer = document.createElement("canvas"),
  img;
export function events(batch) {
  for (const [x, y, k, a, n, t] of batch) {
    const mod = modules[k] ?? (k === "hit" ? spark : crit);
    const off = mod.meta.actor ? 21 : 0;
    let effect = createFx(mod, {
      x: x - Math.sin(a) * off,
      y: y + Math.cos(a) * off,
      angle: a,
      tint: colors[t],
      ...(k === 0 ? { radius: n } : k === 4 ? { reach: n - 14 } : {}),
      ...(t ? { palette: ["#242044", colors[t], "#ffffff"] } : {}),
    });
    effect.update(mod.act?.hits?.[0]?.t ?? 0);
    active.push({ effect, x, y, n: k === "hit" || k === "critical" ? n : 0 });
  }
  active = active.slice(-48);
}
export function effects(c, g, x, y, dt) {
  if (!active.length && !g.bullets.length) return;
  if (!f || f.w !== c.canvas.width || f.h !== c.canvas.height) {
    f = createFrame(
      (layer.width = c.canvas.width),
      (layer.height = c.canvas.height),
    );
    img = new ImageData(f.w, f.h);
  }
  clearFrame(f);
  f.ox = x;
  f.oy = y;
  for (const { effect } of active) {
    effect.draw(f);
    effect.update(dt);
  }
  const pen = painterFor(f);
  for (const b of g.bullets) {
    pen.place(b.x, b.y, false, b.a);
    const tint = hex(colors[b.t]);
    pen.line(-14, 0, 0, 0, tint);
    pen.glowLine(-9, 0, 0, 0, 4, tint, 0.6);
    if (b.k === 1) {
      pen.line(-4, -3, 0, 0, -1);
      pen.line(-4, 3, 0, 0, -1);
    } else pen.disc(0, 0, 2, -1);
  }
  composite(f, img.data);
  layer.getContext("2d").putImageData(img, 0, 0);
  c.drawImage(layer, x, y);
  for (const e of active)
    if (e.n && e.effect.t < 0.45) {
      c.fillStyle = "#ffdc87";
      c.fillText(e.n, e.x, e.y - 15 - e.effect.t * 38);
    }
  active = active.filter((e) => !e.effect.done());
}
