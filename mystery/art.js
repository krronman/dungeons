import { character } from "./character.js";
import { plaza, releasePlaza } from "./plaza.js";
import { weapons } from "./weapons.js";
const canvas = document.querySelector("#world");
let c = canvas.getContext("2d");
function box(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.floor(x), Math.floor(y), w, h);
}
function disc(x, y, r, color) {
  for (let j = -r; j <= r; j++) {
    const n = Math.floor(Math.sqrt(r * r - j * j));
    box(x - n, y + j, n * 2 + 1, 1, color);
  }
}
function pine(x, y, h, col) {
  box(x - 1, y - h, 3, h, col);
  for (let i = 0; i < h * 0.88; i += 2) {
    const n = Math.floor(i * 0.23 + 3 * Math.sin(i * 0.48));
    box(x - n, y - h + i, 2 * n + 1, 3, col);
  }
}
export function night() {
  canvas.width = 560;
  canvas.height = Math.ceil((560 * innerHeight) / innerWidth);
  const h = canvas.height,
    y = Math.floor(h * 0.61);
  for (let i = 0; i < h; i++)
    box(
      0,
      i,
      560,
      1,
      [
        "#151633",
        "#212051",
        "#352e67",
        "#584080",
        "#935384",
        "#db797d",
        "#f7a571",
        "#704777",
        "#44396b",
        "#302856",
        "#191934",
      ][Math.min(10, Math.floor((i / y) * 7))],
    );
  let seed = 324;
  const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let i = 0; i < 180; i++)
    box(rnd(560), rnd(Math.floor(y * 0.8)), 1, 1, "#ecd3eeae");
  const moon = y - 112;
  disc(450, moon, 57, "#ffd89918");
  disc(450, moon, 48, "#fff19222");
  disc(450, moon, 41, "#ffdfa0");
  for (let i = 0; i < 14; i++)
    disc(430 + rnd(40), moon - 24 + rnd(48), rnd(6), "#f9c78f");
  for (let i = 0; i < 23; i++)
    box(rnd(555), y - 25 - rnd(102), 16 + rnd(82), 1 + rnd(3), "#ffc69a52");
  for (let layer = 0; layer < 2; layer++)
    for (let x = 0; x < 560; x += 3) {
      const n = 19 + Math.sin(x * 0.041 + layer) * 12 + Math.cos(x * 0.093) * 6;
      box(
        x,
        y - n + layer * 12,
        3,
        Math.ceil(n + 5),
        layer ? "#422c61" : "#714374",
      );
    }
  for (let x = 0; x < 560; x += 5) pine(x, y + 5, 8 + rnd(28), "#30244c");
  function tower(x, w, t, roof) {
    box(x, y - t, w, t, "#201b39");
    box(x, y - t, 5, t, "#36274b");
    box(x + w - 2, y - t, 2, t, "#9a5163");
    for (let i = 0; i < roof; i++) {
      const n = Math.floor((w / 2 + 5) * (i / roof) ** 1.45);
      box(x + w / 2 - n, y - t - roof + i, 2 * n + 1, 1, "#19172e");
      box(x + w / 2 + n, y - t - roof + i, 2, 1, "#a75a65");
    }
    box(x - 3, y - t, w + 6, 3, "#100f25");
    for (let a = x + 6; a < x + w - 4; a += 9)
      for (let b = y - t + 9; b < y - 4; b += 15) {
        box(a - 1, b - 1, 5, 9, "#100f25");
        if (rnd(4)) {
          box(a, b, 3, 6, "#ffae60");
          box(a, b, 3, 2, "#fff19e");
          box(a, b + 3, 3, 1, "#994655");
        }
      }
  }
  tower(376, 30, 76, 48);
  tower(421, 24, 55, 35);
  tower(354, 78, 36, 29);
  tower(344, 24, 45, 33);
  tower(394, 28, 48, 32);
  for (let x = 312; x < 477; x++)
    box(
      x,
      y - 6 - rnd(4),
      1,
      Math.floor(13 + 12 * Math.sin(((x - 312) / 165) * Math.PI)),
      "#141329",
    );
  for (let i = 0; i < 190; i++)
    box(
      438 + rnd(80) - 40,
      y + 18 + rnd(Math.max(1, h - y)),
      rnd(13),
      1,
      "#ffb77762",
    );
  for (let x = 0; x < 560; x += 7)
    if (x < 300 || x > 495) pine(x, h + 3, 40 + rnd(105), "#101127");
  const shade = c.createLinearGradient(0, 0, 400, 0);
  shade.addColorStop(0, "#0b0e24fa");
  shade.addColorStop(0.61, "#101129c9");
  shade.addColorStop(1, "#10112900");
  box(0, 0, 560, h, shade);
}
let cam, previous;
let arena;
const gold = document.createElement("canvas");
gold.width = 17;
gold.height = 19;
c = gold.getContext("2d");
disc(8, 9, 8, "#9b5722");
disc(8, 8, 7, "#ffbc37");
box(5, 3, 5, 3, "#fff3a0");
box(8, 7, 2, 5, "#ad702c");
c = canvas.getContext("2d");
function actor(p, t, me, show) {
  c.save();
  c.translate(Math.round(p.x), Math.round(p.y));
  if (!p.alive) {
    c.globalAlpha = 0.45;
    box(-10, -3, 20, 6, "#eeeafa");
    box(-3, -10, 6, 20, "#eeeafa");
    c.restore();
    return;
  }
  const ink = "#100f23";
  box(-12, 14, 24, 5, "#100d2388");
  if (me) {
    box(-13, 23, 26, 2, "#ffdb72");
    box(-3, -35, 6, 3, "#ffdb72");
    box(-1, -32, 2, 2, "#ffdb72");
  }
  character(c, p, t);
  if (show) {
    c.font = "bold 12px monospace";
    c.textAlign = "center";
    c.strokeStyle = ink;
    c.lineWidth = 4;
    c.strokeText(p.badge ? "★ " + p.name : p.name, 0, -39);
    c.fillStyle = me || p.badge ? "#ffe18e" : "white";
    c.fillText(p.badge ? "★ " + p.name : p.name, 0, -39);
  }
  c.restore();
}
function block([x, y, w, h, k], green) {
  const dark = green ? "#1d3745" : "#373455";
  box(x, y + 6, w, h, "#0f1126");
  box(x, y, w, h, dark);
  for (let j = 0; j < h; j += 32)
    for (let i = 0; i < w; i += 32) {
      const a = x + i,
        b = y + j;
      box(a + 1, b + 1, 30, 25, green ? "#376367" : "#5d587e");
      box(a + 1, b + 1, 30, 4, green ? "#60938a" : "#8680a0");
      if (k === "books") {
        box(a, b, 32, 32, "#653e46");
        for (let r of [3, 16]) {
          box(a + 2, b + r, 28, 11, "#251e37");
          for (let l = 0; l < 5; l++)
            box(
              a + 4 + l * 5,
              b + r + 2,
              4,
              9,
              ["#ecab5b", "#ac5359", "#658595", "#9c638a", "#71ac91"][l],
            );
        }
      } else if (k === "fern") {
        disc(a + 16, b + 16, 14, "#143338");
        for (let d = 0; d < 6; d++)
          disc(
            a + 16 + Math.round(Math.cos(d) * 8),
            b + 16 + Math.round(Math.sin(d) * 8),
            6,
            d % 2 ? "#429479" : "#7abe84",
          );
        disc(a + 16, b + 16, 4, "#ffc365");
      }
    }
}
let zoom = 1,
  targetZoom = 1;
canvas.addEventListener(
  "wheel",
  (e) => {
    if (!canvas.classList.contains("live") || e.ctrlKey) return;
    e.preventDefault();
    targetZoom = Math.max(
      0.7,
      Math.min(1.85, targetZoom * Math.exp(-Math.sign(e.deltaY) * 0.14)),
    );
  },
  { passive: false },
);
export function draw(s, focus, t, dt, fx, show, particles, mouse) {
  const scale = Math.max(
    0.65,
    s.map.plaza
      ? Math.min(1.5, innerWidth / 1080, innerHeight / 740)
      : Math.min(1.65, innerWidth / 800, innerHeight / 520),
  );
  const width = Math.round(innerWidth / scale),
    height = Math.round(innerHeight / scale);
  zoom += (targetZoom - zoom) * (1 - Math.exp(-dt / 100));
  if (Math.abs(zoom - targetZoom) < 0.001) zoom = targetZoom;
  const w = width / zoom,
    h = height / zoom;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  box(0, 0, width, height, "#101122");
  const m = s.map,
    green = m.name === "Glasshouse";
  if (previous !== m.name) {
    cam = { x: focus.x, y: focus.y };
    previous = m.name;
  }
  for (const k of ["x", "y"])
    cam[k] += (focus[k] - cam[k]) * (1 - Math.exp(-dt / 85));
  const left = Math.round(cam.x - w / 2),
    top = Math.round(
      cam.y -
        h / 2 -
        (m.plaza ? Math.max(-64, Math.min(64, (cam.y - m.h / 2) * 0.5)) : 0),
    );
  c.save();
  c.imageSmoothingEnabled = false;
  c.scale(zoom, zoom);
  c.translate(-left, -top);
  box(-7, -7, m.w + 14, m.h + 14, "#75608a");
  if (m.plaza) {
    arena = null;
    plaza(c, m, t);
  } else {
    if (!arena || arena.name !== m.name) {
      releasePlaza();
      const tile = document.createElement("canvas");
      tile.width = m.w;
      tile.height = m.h;
      const screen = c;
      c = tile.getContext("2d");
      for (let y = 0; y < m.h; y += 32)
        for (let x = 0; x < m.w; x += 32) {
          box(x, y, 32, 32, green ? "#203943" : "#26253e");
          box(x, y, 31, 31, green ? "#264450" : "#302f4c");
          if ((x * 13 + y * 7) % 224 === 0)
            box(x + 7, y + 9, 7, 2, "#ffffff0d");
        }
      // Original atrium and two new wings.
      for (const [a, b] of [
        [46, 8],
        [46, 26],
        [16, 33],
        [32, 33],
      ]) {
        box(a * 32 - 72, b * 32 - 46, 144, 92, green ? "#306163" : "#474266");
        for (let j = -2; j <= 2; j++)
          for (const d of [-1, 1])
            box(
              a * 32 + j * 28 - 5,
              b * 32 + d * 34,
              10,
              4,
              green ? "#68ae90" : "#ad8c68",
            );
      }
      const cx = 640,
        cy = 448;
      for (const [o, col] of [
        [0, "#663752"],
        [5, "#d89261"],
        [7, "#773c55"],
      ])
        box(cx - 128 + o, cy - 80 + o, 256 - 2 * o, 160 - 2 * o, col);
      for (let i = -3; i <= 3; i++)
        for (let j = -2; j <= 2; j++) {
          box(cx + i * 32 - 2, cy + j * 28 - 5, 4, 10, "#c47563");
          box(cx + i * 32 - 5, cy + j * 28 - 2, 10, 4, "#c47563");
        }
      for (const b of m.walls) block(b, green);

      c = screen;
      arena = { name: m.name, tile };
    }
    c.drawImage(arena.tile, 0, 0);
  }
  for (const coin of s.coins) {
    if (
      coin.x < left - 10 ||
      coin.x > left + w + 10 ||
      coin.y < top - 12 ||
      coin.y > top + h + 12
    )
      continue;
    c.drawImage(
      gold,
      coin.x - 8,
      coin.y - 9 + Math.round(Math.sin(t / 260 + coin.x) * 2),
    );
  }
  if (s.gun) {
    const { x, y } = s.gun;
    disc(x, y, 20, "#44cfff77");
  }
  for (const id of s.ids) {
    const p = s.people[id];
    if (p.hidden) continue;
    if (
      p.x > left - 65 &&
      p.x < left + w + 65 &&
      p.y > top - 30 &&
      p.y < top + h + 55
    ) {
      if (s.veiled && id === s.id) {
        c.save();
        c.globalAlpha = 0.4;
        actor(p, t, true, show);
        c.restore();
        const phase = t * 0.004;
        for (let i = 0; i < 8; i++)
          box(
            p.x + 22 * Math.cos(phase + (i * Math.PI) / 4),
            p.y + 13 * Math.sin(phase + (i * Math.PI) / 4),
            3,
            3,
            "#8eeafa",
          );
      } else actor(p, t, id === s.id, show);
    }
  }
  weapons(c, s, t, fx, particles);
  for (const e of fx) {
    if (e.id || e.quiet) continue;
    if (e.kind === "pull") {
      const target = s.people[e.to],
        progress = Math.min(1, Math.max(0, (t - e.t) / 235));
      if (target && progress < 1) {
        c.save();
        c.globalAlpha = 1 - progress * 0.7;
        c.drawImage(
          gold,
          Math.round(e.x + (target.x - e.x) * progress - 8),
          Math.round(
            e.y +
              (target.y - e.y) * progress -
              10 * Math.sin(progress * Math.PI) -
              9,
          ),
        );
        c.restore();
      }
      continue;
    }
    const a = (t - e.t) / 440;
    if (a >= 1) continue;
    c.save();
    c.translate(e.x, e.y);
    c.globalAlpha = 1 - a;
    if (particles)
      for (let i = 0; i < 10; i++)
        box(
          Math.cos(i * 5) * a * 38,
          Math.sin(i * 5) * a * 38,
          5,
          5,
          e.kind === "coin" ? "#ffdc56" : "#ddbbff",
        );
    c.restore();
  }
  c.restore();
  aimX = (focus.x - left) / w;
  aimY = (focus.y - top) / h;
  return aim(mouse);
}

let aimX = 0.5,
  aimY = 0.5;
export function aim(mouse) {
  return Math.atan2(
    (mouse.y - aimY) * canvas.height,
    (mouse.x - aimX) * canvas.width,
  );
}
