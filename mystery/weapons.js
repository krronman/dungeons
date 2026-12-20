import {
  createFrame,
  createFx,
  painterFor,
  composite,
  hex,
} from "/vendor/core/index.js";
import * as flash from "/vendor/fx/projectiles/muzzle-pistol.js";
import * as cut from "/vendor/fx/melee/sword-slash.js";

// PixelFX transparent stamps. Origin is the palm, +x is down the barrel.
function stamp(w, h, x, y, paint) {
  const frame = createFrame(w, h, -x, -y),
    sheet = document.createElement("canvas");
  sheet.width = w;
  sheet.height = h;
  paint(painterFor(frame), frame);
  const ctx = sheet.getContext("2d"),
    image = ctx.createImageData(w, h);
  composite(frame, image.data);
  ctx.putImageData(image, 0, 0);
  return sheet;
}
const [ink, slate, steel, silver, white, gold, wood] = [
  "#141629",
  "#354058",
  "#6c85a2",
  "#bad7e5",
  "#f6ffff",
  "#ffb85e",
  "#995037",
].map(hex);
function makeBlade(steel, silver, wood) {
  return stamp(36, 20, 7, 10, (p) => {
    p.rect(-6, -3, 15, 7, ink);
    p.rect(-5, -2, 12, 4, wood);
    p.rect(-5, -2, 12, 1, gold);
    for (let i = -4; i < 7; i += 4) p.rect(i, 0, 2, 2, slate);
    p.rect(5, -5, 4, 11, ink);
    p.rect(6, -4, 2, 9, gold);
    for (let i = 0; i < 19; i++) {
      const top = -3 + Math.floor(Math.max(0, i - 11) / 3),
        bottom = 3 - Math.floor(Math.max(0, i - 7) / 3);
      p.rect(9 + i, top, 1, bottom - top + 1, ink);
      if (bottom - top > 1) {
        p.rect(9 + i, top + 1, 1, bottom - top - 1, steel);
        p.px(9 + i, top + 1, silver);
        p.px(9 + i, bottom - 1, white);
      }
    }
    p.rect(12, -1, 5, 1, slate);
  });
}
const blade = makeBlade(steel, silver, wood),
  jade = makeBlade(hex("#259881"), hex("#a1ffe8"), slate);
function makeGun(steel, silver, wood) {
  return stamp(36, 20, 7, 10, (p) => {
    p.rect(-3, -5, 8, 7, ink);
    p.rect(-2, -6, 3, 2, steel);
    p.rect(8, -4, 19, 7, ink);
    p.rect(11, -3, 15, 1, white);
    p.rect(12, -2, 14, 2, steel);
    p.rect(22, -6, 3, 3, ink);
    p.rect(12, 1, 11, 1, silver);
    p.rect(1, 1, 11, 6, ink);
    p.rect(4, 3, 6, 3, steel);
    p.rect(6, 3, 2, 2, ink);
    for (let i = 0; i < 9; i++) {
      const x = -2 - Math.floor(i / 3);
      p.rect(x, i, 8, 1, ink);
      if (i < 8) p.rect(x + 1, i, 5, 1, wood);
    }
    p.rect(-2, 5, 2, 2, gold);
    p.rect(1, -5, 12, 9, ink);
    p.rect(3, -6, 8, 11, ink);
    p.rect(3, -4, 8, 7, steel);
    p.rect(3, -4, 8, 2, silver);
    p.rect(4, -4, 5, 1, white);
    p.rect(4, -1, 6, 2, slate);
    p.rect(4, 2, 6, 1, ink);
    p.px(2, 0, gold);
  });
}
const revolver = makeGun(steel, silver, wood),
  brass = makeGun(hex("#cd8148"), hex("#ffdc82"), slate);
export function previewItem(c, id) {
  c.translate(12, 16);
  c.rotate(-0.34);
  c.drawImage({ steel: blade, jade, iron: revolver, brass }[id], -7, -10);
}
// Cache 30 Hz samples once, shared by every player and direction.
function frames(module, size, options) {
  const effect = createFx(module, { seed: 17, light: 0.5, ...options });
  return Array.from({ length: 13 }, () =>
    stamp(size, size, size / 2, size / 2, (_, f) => {
      effect.draw(f);
      effect.update(1 / 30);
    }),
  );
}
const flashes = frames(flash, 96, { height: 22, y: 22 });
const slashes = frames(cut, 144, { radius: 43, x: -6, y: 26 });
function place(c, x, y, a) {
  c.translate(Math.round(x), Math.round(y));
  c.rotate(a);
}
function grip(c, gun, skin) {
  if (gun && c.getTransform().a < 0) c.scale(1, -1);
  c.drawImage(
    gun
      ? skin === "brass"
        ? brass
        : revolver
      : skin === "jade"
        ? jade
        : blade,
    -7,
    -10,
  );
}
export function weapons(c, s, t, fx, particles) {
  c.save();
  c.imageSmoothingEnabled = false;
  if (s.gun) {
    c.save();
    place(c, s.gun.x, s.gun.y, -0.32);
    c.drawImage(revolver, -16, -10);
    c.restore();
  }
  const me = s.people[s.id];
  if (
    me.alive &&
    !s.veiled &&
    (s.own.armed || s.own.role === "Murderer") &&
    !fx.some((e) => e.id === s.id)
  ) {
    c.save();
    place(c, me.x, me.y, me.angle);
    c.translate(14, 0);
    grip(c, s.own.armed, s.bag?.equipped[s.own.armed ? "gun" : "knife"]);
    c.restore();
  }
  for (const e of fx) {
    if (
      !e.id ||
      s.people[e.id]?.hidden ||
      (s.veiled && e.id === s.id && e.kind !== "throw")
    )
      continue;
    const age = Math.max(0, t - e.t),
      i = Math.min(12, Math.floor(age * 0.03));
    if (e.kind === "prepare") {
      const p = s.people[e.id];
      if (p?.alive) {
        c.save();
        const u = Math.min(1, age / 500);
        place(c, p.x, p.y, e.a - 1.65 * Math.sin((u * Math.PI) / 2));
        c.translate(14, 0);
        grip(c, false, e.skin);
        c.restore();
      }
      continue;
    }
    c.save();
    // The projectile and tracer use the launch point. During recovery keep
    // the hand attached to the moving actor, even at full running speed.
    const actor = s.people[e.id];
    const follow =
      actor?.alive && e.kind !== "throw"
        ? Math.max(0, Math.min(1, (age - 66) / 75))
        : 0;
    place(
      c,
      e.x + ((actor?.x ?? e.x) - e.x) * follow,
      e.y + ((actor?.y ?? e.y) - e.y) * follow,
      e.a,
    );
    if (e.kind === "throw") {
      const d = Math.min(e.len, 16 + (age * e.speed) / 1000);
      c.translate(Math.round(d), 0);
      c.rotate((Math.floor(age / 14) * Math.PI) / 8);
      c.drawImage(e.skin === "jade" ? jade : blade, -17, -10);
    } else if (e.kind === "shot") {
      const recoil = age < 35 ? 0 : Math.max(0, 1 - (age - 35) / 145) * 5;
      if (age < 66 && e.len > 41) {
        c.fillStyle = "#fff7b5";
        c.globalAlpha = 1 - age / 66;
        c.fillRect(41, -1, e.len - 41, 2);
        c.globalAlpha = 1;
      }
      c.translate(14 - Math.round(recoil), 0);
      grip(c, true, e.skin);
      if (particles || age < 66) {
        c.globalAlpha = Math.min(1, (440 - age) / 180);
        c.drawImage(flashes[i], 27 - 48, -48);
      }
    } else if (e.kind === "slash") {
      if (particles && !e.quiet) {
        c.save();
        c.rotate(0.82);
        c.globalAlpha = 0.78;
        c.drawImage(slashes[i], -72, -72);
        c.restore();
      }
      const swing = Math.min(1, age / 115),
        recover = Math.min(1, Math.max(0, age - 135) / 220);
      c.rotate((-1.12 + 2.24 * (1 - (1 - swing) ** 2)) * (1 - recover));
      c.translate(14 + Math.round(5 * Math.sin(swing * Math.PI)), 0);
      grip(c, false, e.skin);
    }
    c.restore();
  }
  c.restore();
}
