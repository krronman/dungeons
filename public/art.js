import { weapons, colors } from "./data.js";
const ink = "#101225",
  gold = "#ffc573",
  mint = "#7afadb";
export function rect(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
const glyphs = [
  [
    ".........#",
    "........##",
    ".......##.",
    "......##..",
    ".....##...",
    "..#.##....",
    "...##.....",
    "..#.##....",
    ".#....#...",
  ],
  [
    "..####....",
    ".#...##...",
    "..#...##..",
    "...#...#..",
    "....#..#..",
    ".....#.#..",
    "......##..",
    ".......#..",
  ],
  [
    "..........",
    "....######",
    "...#######",
    "..#####...",
    "..##......",
    ".##.......",
    ".##.......",
  ],
  [
    "..######..",
    ".########.",
    ".##....##.",
    ".##.##.##.",
    ".##.##.##.",
    "..##..##..",
    "...####...",
    "....##....",
  ],
  [
    ".......###",
    ".......###",
    "......#...",
    ".....#....",
    "....#.....",
    "...#......",
    "..#.......",
    ".#........",
    "#.........",
  ],
  [
    "....##....",
    "...####...",
    "...######.",
    "....#####.",
    "....#####.",
    "...#..##..",
    "..#.......",
    ".#........",
    "#.........",
  ],
];
export const icons = weapons.map((w) => {
  let a = document.createElement("canvas");
  a.width = a.height = 12;
  let c = a.getContext("2d");
  glyphs[w.k].forEach((line, y) =>
    [...line].forEach((v, x) => {
      if (v === "#")
        rect(c, x + 1, y + 1, 1, 1, (x + y) % 3 ? colors[w.v + 1] : "#fffbe6");
    }),
  );
  for (let i = 0; i <= w.v; i++) rect(c, 11 - i * 2, 11, 1, 1, gold);
  return a;
});
export function sprite(c, x, y, kind, tone, step = 0) {
  let monster = kind >= 0;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (kind === 3) c.scale(2, 2);
  const box = (...a) => rect(c, ...a);
  box(-9, 5, 18, 4, "#11142699");
  box(-6, 2, 4, 6 - step, ink);
  box(2, 2, 4, 5 + step, ink);
  box(-7, -5, 14, 10, ink);
  box(-6, -5, 12, 8, tone);
  box(-3, -3, 6, 7, "#353353");
  box(-8, -12, 16, 10, ink);
  box(-6, -15, 12, 13, ink);
  box(-7, -12, 14, 8, tone);
  box(-5, -14, 10, 6, tone);
  box(-5, -13, 7, 2, "#ffffff77");
  box(-5, -10, 11, 6, ink);
  for (let i of [-3, 2]) box(i, -9, 2, 3, monster ? "#ffb392" : mint);
  if (monster) {
    for (let i of [-7, 5]) box(i, -16 - kind, 2, 6, gold);
    box(-2, -5, 4, 1, "#dd5658");
  } else {
    box(-6, -4, 13, 3, "#ff774d");
    box(-10, -3, 6, 3, "#df5145");
    box(-13, -2 + step, 4, 2, "#ffa55c");
    box(0, 0, 2, 2, gold);
  }
  c.restore();
}
export function scene(c, t) {
  const b = (...args) => rect(c, ...args);
  for (let j = 0; j < 27; j++)
    b(
      0,
      j * 10,
      480,
      10,
      "hsl(" + (239 - j) + ",38%," + (13 + j * 1.45) + "%)",
    );
  for (let i = 0; i < 104; i++)
    b((i * 73) % 480, (i * i * 31) % 145, 1, 1, i % 3 ? mint : "#fff");
  for (let y = -29; y <= 29; y++) {
    let d = Math.round(Math.sqrt(841 - y * y));
    b(240 - d, 55 + y, d * 2, 1, "#ffe5aa");
  }
  for (let l = 0; l < 3; l++)
    for (let i = 0; i < 480; i += 4) {
      let h = Math.round(
        114 +
          l * 27 +
          Math.sin(i * 0.039 + l * 5) * 18 +
          Math.cos(i * 0.112) * 6,
      );
      b(i, h, 4, 270 - h, ["#434472", "#292e56", "#181f40"][l]);
    }
  for (let x of [16, 72, 392, 448]) {
    let top = x % 3 ? 28 : 60;
    for (let j = top; j < 248; j += 13) {
      b(x, j, 23, 12, "#11162b");
      b(x + 2, j, 18, 2, "#34365a");
      b(x + 19, j, 3, 11, "#282c47");
    }
    b(x - 5, top - 5, 33, 8, "#161831");
    b(x - 5, top - 6, 33, 2, "#618985");
    for (let i = 0; i < 8; i++)
      b(x + i * 3, top, 2, Math.floor(10 + 9 * Math.cos(i * 4)), "#285462");
  }
  for (let i = 0; i < 30; i++) {
    b(i * 16, 222, 15, 48, "#111426");
    b(i * 16, 222, 15, 3, "#437673");
    b(i * 16, 225, 15, 4, "#283a50");
  }
  sprite(c, 240, 215, -1, "#95bbde", Math.round(Math.sin(t * 4)));
  for (let i = 0; i < 44; i++)
    b(
      ((i * 47) % 480) + Math.sin(i + t) * 4,
      224 - ((i * 39 + t * 8) % 90),
      2,
      2,
      i % 2 ? gold : mint,
    );
}
