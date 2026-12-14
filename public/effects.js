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
import { colors, playerWidth } from "./data.js";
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
import { pixels } from "./utility-art.js";
const heal = {
  meta: { duration: 0.55 },
  draw(p, t) {
    for (const x of [-9, 0, 9]) {
      const y = -t * 36 - Math.abs(x);
      p.line(x - 3, y, x + 3, y, hex("#69ffac"), 1 - t);
      p.line(x, y - 3, x, y + 3, -1, 1 - t);
    }
  },
};
const modules = [slash, bow, flash, block, thrust, axe];
const small = { layer: document.createElement("canvas") },
  large = { layer: document.createElement("canvas") };
let active = [],
  f,
  layer,
  img;
const pool = [];
let elapsed = 0,
  dirty = true,
  frameX,
  frameY;
function release(e) {
  e.effect = null;
  if (pool.length < 48) pool.push(e);
}
export function clearEffects() {
  dirty = true;
  elapsed = 0;
  while (active.length) release(active.pop());
}
export function events(batch) {
  dirty = true;
  for (const [x, y, k, a, n, t] of batch) {
    const mod =
      k === "heal" ? heal : (modules[k] ?? (k === "hit" ? spark : crit));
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
    if (active.length === 48) release(active.shift());
    let entry = pool.pop() ?? {};
    entry.effect = effect;
    entry.x = x;
    entry.y = y;
    entry.n = k === "hit" || k === "critical" ? n : 0;
    active.push(entry);
  }
}
export function effects(c, g, x, y, dt) {
  if (!active.length && !g.bullets.length) {
    dirty = true;
    elapsed = 0;
    return;
  }
  // PixelFX modules are authored at 30 fps. Reuse the world-space layer between samples.
  elapsed += dt;
  if (
    !dirty &&
    elapsed < 1 / 30 - 0.001 &&
    layer &&
    active.length >= 8 &&
    !g.bullets.length
  ) {
    c.drawImage(layer, frameX, frameY);
    numbers(c);
    return;
  }
  dt = elapsed;
  elapsed = 0;
  dirty = false;
  // Composite only the occupied area. Keep two scratch buffers to avoid resizing on each shot.
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  function include(obj, radius) {
    left = Math.min(left, obj.x - radius);
    right = Math.max(right, obj.x + radius);
    top = Math.min(top, obj.y - radius);
    bottom = Math.max(bottom, obj.y + radius);
  }
  for (const e of active) include(e, 120);
  for (const b of g.bullets) include(b, 20);
  const compact = right - left <= 256 && bottom - top <= 256;
  const width = compact ? 256 : c.canvas.width,
    height = compact ? 256 : c.canvas.height;
  if (compact) {
    x = Math.round((left + right) / 2) - 128;
    y = Math.round((top + bottom) / 2) - 128;
  }
  const buffer = compact ? small : large;
  if (!buffer.f || buffer.f.w !== width || buffer.f.h !== height) {
    layer = buffer.layer;
    f = createFrame((layer.width = width), (layer.height = height));
    buffer.f = f;
    buffer.img = new ImageData(f.w, f.h);
  }
  f = buffer.f;
  img = buffer.img;
  layer = buffer.layer;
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
    const trail = b.util ? playerWidth * 0.75 : 14;
    pen.line(-trail, 0, 0, 0, tint);
    pen.glowLine(-trail * 0.65, 0, 0, 0, 4, tint, 0.6);
    if (b.util) {
      pen.place(b.x, b.y, false, g.tick * (b.util === "chair" ? 0.38 : 1));
      for (const [x, y, color] of pixels[b.util]) pen.dot(x, y, hex(color));
    } else if (b.k === 1) {
      pen.line(-4, -3, 0, 0, -1);
      pen.line(-4, 3, 0, 0, -1);
    } else pen.disc(0, 0, 2, -1);
  }
  composite(f, img.data);
  layer.getContext("2d").putImageData(img, 0, 0);
  frameX = x;
  frameY = y;
  c.drawImage(layer, x, y);
  numbers(c);
  prune();
}
function numbers(c) {
  for (const e of active)
    if (e.n && e.effect.t < 0.45) {
      c.fillStyle = "#ffdc87";
      c.fillText(e.n, e.x, e.y - 15 - e.effect.t * 38);
    }
}
function prune() {
  let count = 0;
  for (const e of active)
    if (e.effect.done()) release(e);
    else active[count++] = e;
  active.length = count;
}
