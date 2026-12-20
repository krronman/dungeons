const ink = "#27384c",
  cream = "#fff2ce",
  stone = "#e9e0ce";
let floor;
export function releasePlaza() {
  floor = null;
}
function brush(c) {
  return (x, y, w, h, col) => {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
}
function label(c, x, y, str, color = cream, size = 14) {
  c.font = "900 " + size + "px monospace";
  c.textAlign = "center";
  c.fillStyle = color;
  c.fillText(str, x, y);
}
function oct(b, x, y, w, h, r, col) {
  for (let i = 0; i < h; i += 2) {
    const d = Math.max(0, r - Math.min(i, h - i - 2));
    b(x + d, y + i, w - 2 * d, 2, col);
  }
}
function pave(m) {
  const tile = document.createElement("canvas");
  tile.width = m.w;
  tile.height = m.h;
  const c = tile.getContext("2d"),
    b = brush(c);
  b(0, 0, m.w, m.h, "#a6afb1");
  for (let y = 0; y < m.h; y += 32)
    for (let x = 0; x < m.w; x += 32) {
      const pale = (x + y) % 64 === 0;
      b(x, y, 31, 31, pale ? "#d5d5ca" : "#dcdcd0");
      b(x, y, 31, 2, "#e8e7dc");
      if ((x / 32 + (3 * y) / 32) % 7 === 0) b(x + 5, y + 20, 5, 2, "#c7c9bf");
    }
  for (const y of [252, 708]) {
    b(0, y - 38, m.w, 76, "#919ca1");
    b(0, y - 32, m.w, 64, "#566778");
    for (let x = 0; x < m.w; x += 48) b(x, y, 25, 3, "#e7ce87");
    for (let x = 510; x < 710; x += 22) b(x, y - 27, 12, 54, "#edeee1");
    for (const x of [488, 716]) b(x, y - 27, 6, 54, cream);
  }
  for (const x of [256, 948]) b(x, 288, 8, 384, "#85999d");
  for (const y of [308, 644]) b(256, y, 700, 8, "#85999d");
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(608, 480);
    c.rotate((i * Math.PI) / 2);
    for (let j = -3; j <= 3; j++) b(j * 32 - 3, -151, 6, 6, "#929e9e");
    c.restore();
  }
  b(416, 751, 384, 174, "#418c89");
  for (const [x, y, w, h] of [
    [426, 761, 364, 3],
    [426, 912, 364, 3],
    [426, 761, 3, 154],
    [787, 761, 3, 154],
    [607, 761, 3, 154],
  ])
    b(x, y, w, h, cream);
  b(521, 792, 174, 30, ink);
  label(c, 608, 812, "PRACTICE  /  04");
  for (const [x, y, w, h, k] of m.walls) {
    if (k === "fountain") continue;
    c.save();
    c.translate(x, y);
    b(6, 7, w, h, "#25364936");
    if (k === "bench") {
      for (const a of [5, w - 12]) b(a, 8, 7, 24, ink);
      b(0, -3, w, 29, ink);
      for (const a of [0, 9, 18]) {
        b(2, a, w - 4, 6, "#bc6849");
        b(2, a, w - 4, 2, "#ffb96a");
      }
    } else if (k === "flowers" || k === "tree") {
      b(0, 0, w, h, ink);
      b(2, 1, w - 4, h - 5, cream);
      b(5, 4, w - 10, h - 11, "#346659");
      if (k === "flowers")
        for (let i = 0; i < 14; i++) {
          const a = 8 + ((i * 7) % 48),
            d = 6 + ((i * 9) % 14);
          b(a, d, 6, 6, ["#fa7b72", "#ffc949", "#ffefcb"][i % 3]);
          b(a + 2, d + 1, 2, 2, cream);
        }
    } else if (k === "lamp" || k === "target") {
      b(6, 8, 20, 21, ink);
      b(9, 9, 14, 13, "#697380");
    } else {
      const [title, accent] = {
        station: ["01   MATCHMAKING", "#196b88"],
        trade: ["03  BAG + TRADE", "#855b98"],
        shop: ["02  ARMS + STYLE", "#ce674d"],
        diner: ["NOODLE CLUB", "#e46b43"],
        cafe: ["CAFE LUNA", "#3c8f78"],
        studio: ["STUDIO", "#427d99"],
        market: ["MARKET", "#c59845"],
      }[k];
      b(0, -20, w, h + 20, ink);
      b(5, -16, w - 10, h + 11, "#8895a1");
      b(8, -12, w - 16, h - 110, "#b8c5c8");
      b(7, -15, w - 14, 6, "#e8ede8");
      for (let i = 18; i < w - 32; i += 42)
        for (let j = 2; j < h - 147; j += 38) {
          b(i, j, 32, 33, ink);
          b(i + 3, j + 3, 26, 23, "#5f869c");
          b(i + 3, j + 3, 10, 23, "#83b4c4");
          b(i, j + 29, 32, 3, cream);
        }
      b(0, h - 119, w, 119, ink);
      b(4, h - 115, w - 8, 32, accent);
      label(c, w / 2, h - 93, title, cream, w > 200 ? 20 : 15);
      for (let i = 8; i < w - 27; i += 30) {
        b(i, h - 75, 26, 63, "#45718b");
        b(i, h - 73, 26, 28, "#84c5d7");
        b(i + 4, h - 65, 4, 37, "#bce1df");
      }
      b(w / 2 - 32, h - 76, 64, 76, ink);
      for (const i of [-27, 2]) {
        b(w / 2 + i, h - 63, 25, 59, "#416077");
        b(w / 2 + i, h - 62, 25, 24, "#6898ad");
        b(w / 2 + i + 10, h - 30, 4, 9, cream);
      }
      for (let i = 0; i < w; i += 16) {
        const col = i % 32 ? cream : accent;
        b(i, h - 82, 16, 16, col);
        b(i + 2, h - 66, 12, 4, col);
      }
      b(w / 2 - 38, h - 4, 76, 5, "#adb5bd");
    }
    c.restore();
  }
  for (const [x, y, str, color] of [
    [608, 339, "↑  MATCH", "#236581"],
    [371, 480, "←  TRADE", "#754f89"],
    [845, 480, "SHOP  →", "#a64f3e"],
    [608, 652, "PRACTICE  ↓", "#286761"],
  ]) {
    b(x - 59, y - 16, 118, 29, ink);
    b(x - 57, y - 14, 114, 24, color);
    label(c, x, y + 3, str);
  }
  return tile;
}
export function plaza(c, m, t) {
  floor ??= pave(m);
  c.drawImage(floor, 0, 0);
  const b = brush(c);
  for (const [x, y, w, h, k] of m.walls) {
    c.save();
    c.translate(x, y);
    if (k === "fountain") {
      for (const [dy, inset, col] of [
        [9, 0, "#414e5b"],
        [0, 0, ink],
        [0, 3, stone],
        [0, 9, "#91a7b2"],
        [0, 13, "#226885"],
        [0, 19, "#2fa9c7"],
        [0, 26, "#57d0d8"],
      ])
        oct(
          b,
          inset,
          dy + inset,
          w - inset * 2,
          h - inset * 2,
          30 - inset / 2,
          col,
        );
      for (let i = 0; i < 44; i++) {
        const a = 31 + ((i * 43) % 125),
          d = 31 + ((i * 67) % 126);
        b(
          a + Math.sin(t / 480 + i) * 4,
          d,
          4 + (i % 9),
          2,
          i % 2 ? "#9ae8e5" : "#36b9cd",
        );
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        for (let j = 0; j < 20; j++) {
          const u = j / 20,
            dist = 22 + u * 48;
          b(
            94 + Math.cos(a) * dist,
            94 + Math.sin(a) * dist - 29 * (1 - u) - 24 * Math.sin(Math.PI * u),
            4,
            5,
            (j - Math.floor(t / 55)) % 6 === 0 ? "white" : "#a2f5ff",
          );
        }
        const size = 4 + Math.floor((t / 80 + i) % 6);
        b(
          96 + 70 * Math.cos(a) - size,
          96 + 70 * Math.sin(a),
          2 * size,
          3,
          "#edffff",
        );
      }
      oct(b, 63, 57, 66, 58, 14, "#436f88");
      oct(b, 61, 45, 70, 56, 16, cream);
      oct(b, 66, 50, 60, 46, 12, "#209ab7");
      b(88, 37, 16, 40, "#acc1c3");
      b(89, 37, 6, 40, cream);
      oct(b, 76, 29, 40, 20, 6, cream);
      b(80, 33, 32, 6, "#2898b2");
      for (let i = -2; i <= 2; i++)
        for (let j = 0; j < 15; j++)
          b(
            95 + i * j * 0.7,
            36 - 5 * j + 0.29 * j * j,
            3,
            4,
            (j + Math.floor(t / 60)) % 5 ? "#98ecfa" : "white",
          );
    } else if (k === "tree") {
      b(24, -42, 15, 60, "#64453c");
      b(26, -42, 5, 59, "#af764a");
      for (const [a, d, r] of [
        [4, -69, 31],
        [26, -55, 23],
        [-9, -44, 22],
        [13, -83, 22],
      ]) {
        oct(b, a, d, r * 2, r * 2, 12, "#215847");
        oct(b, a + 2, d + 2, r * 2 - 5, r * 2 - 10, 10, "#399563");
        oct(b, a + 5, d + 2, r + 8, r, 8, "#78bc61");
        for (let j = 0; j < 5; j++)
          b(a + 10 + ((j * 9) % r), d + 6 + ((j * 13) % r), 6, 4, "#a0d96e");
      }
    } else if (k === "lamp") {
      b(12, -54, 8, 73, ink);
      b(14, -54, 2, 71, "#8894a2");
      b(4, -63, 24, 23, ink);
      b(7, -60, 18, 15, "#ffcd72");
      b(10, -60, 12, 11, "#fffbd1");
      b(1, -66, 30, 5, ink);
      b(10, -70, 12, 5, ink);
    } else if (k === "target") {
      b(13, -22, 6, 41, ink);
      for (let i = 0; i < 4; i++)
        oct(
          b,
          -5 + 5 * i,
          -43 + 5 * i,
          42 - 10 * i,
          42 - 10 * i,
          12 - 3 * i,
          i % 2 ? "#ef6550" : cream,
        );
    }
    c.restore();
  }
}
