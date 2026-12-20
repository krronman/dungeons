import { DIS } from "./catalog.js";
export const defaultLook = "00b7efb4b4b4";
export function dress(p, look = defaultLook) {
  p.shirt = "#" + look.slice(0, 6);
  p.pants = "#" + look.slice(6, 12);
}

// Position-driven gait. All players reuse the same 24 poses at eight headings.
const headings = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  const x = Math.round(Math.cos(a)),
    y = Math.round(Math.sin(a));
  return Array.from({ length: 24 }, (_, j) => {
    const wave = Math.sin((j * Math.PI) / 12);
    return {
      x,
      y,
      bob: Math.round(Math.abs(wave) * 2),
      stride: Math.round(wave * 4),
      sway: Math.round(wave),
      lift: Math.round((1 - Math.abs(wave)) * 2),
    };
  });
});
export function move(p, factor) {
  const dx = p.tx - p.x,
    dy = p.ty - p.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist <= 0.5) {
    p.x = p.tx;
    p.y = p.ty;
    p.walk = false;
    return;
  }
  p.x += dx * factor;
  p.y += dy * factor;
  p.step = ((p.step || 0) + dist * factor) % 76;
  p.direction = Math.atan2(dy, dx);
  p.walk = p.alive;
}

// The front idle pose uses the supplied 15x15 source grid at three pixels per cell.
export function character(c, p, t) {
  const dir =
    (Math.round(((p.walk ? p.direction : p.angle) * 4) / Math.PI) + 8) % 8;
  const pose = headings[dir][p.walk ? Math.floor((p.step * 24) / 76) : 0];
  const { x, y, bob, stride, sway } = pose;
  const breath = !p.walk && Math.sin(t * 0.0035) > 0.4 ? 1 : 0;
  const head = -26 - Math.min(bob, 1) - breath;
  const skin = "#ffe0bd",
    shade = "#ffcd94";
  const side = y === 0;
  // Back foot first. Side views shorten the stance and swing along the travel axis.
  for (let i = 0; i < 2; i++) {
    const d = (i ? 1 : -1) * (side ? x : 1);
    const forward = stride * d;
    const left =
      side && p.walk
        ? -3 + Math.round(d * (2 + 1.5 * stride))
        : -3 + (d < 0 ? -5 : 4);
    const bottom =
      19 +
      (p.walk
        ? Math.round(y * forward * 0.8) - (forward < 0 ? pose.lift : 0)
        : 0);
    c.fillStyle = "#000";
    c.fillRect(left - 3, 5, 12, bottom - 5);
    c.fillStyle = p.pants;
    c.fillRect(left, 10 - bob, 6, bottom - 13 + bob);
  }
  const tx = -11 + sway,
    ty = -8 - bob - breath;
  c.fillStyle = "#000";
  c.fillRect(tx + 3, ty, 15, 12);
  c.fillRect(tx, ty + 6, DIS, 12);
  c.fillStyle = p.shirt;
  c.fillRect(tx + 6, ty + 3, 9, 7);
  c.fillRect(tx + 3, ty + 9, 15, 6);
  const hx = -11 + (side ? x : 0);
  c.fillStyle = "#000";
  c.fillRect(hx + 3, head, 15, 21);
  c.fillRect(hx, head + 3, DIS, 15);
  c.fillStyle = shade;
  c.fillRect(hx + 3, head + 3, 15, 15);
  c.fillStyle = skin;
  c.fillRect(hx + (x < 0 ? 6 : 3), head + 3, 12, 12);
  c.fillStyle = "#000";
  if (side) c.fillRect(hx + (x > 0 ? 14 : 4), head + 12, 3, 3);
  else if (y > 0) {
    c.fillRect(hx + 6 + x * 2, head + 12, 3, 3);
    c.fillRect(hx + 12 + x * 2, head + 12, 3, 3);
  }
}
