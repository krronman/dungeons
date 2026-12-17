export const radius = 13;
// Grid rectangles in tiles. Last column selects a solid decorative prop.
function map(name, w, h, blocks, spots) {
  const walls = blocks.map(([x, y, a, b, k]) => [
    32 * x,
    32 * y,
    32 * a,
    32 * b,
    k || "wall",
  ]);
  const points = spots.map(([x, y]) => ({ x: x * 32, y: y * 32 }));
  return { name, w: w * 32, h: h * 32, walls, points };
}
export const lobby = map(
  "Lantern Hall",
  26,
  18,
  [
    [3, 3, 5, 1, "books"],
    [18, 3, 5, 1, "books"],
    [3, 14, 5, 1, "books"],
    [18, 14, 5, 1, "books"],
    ...[6, 19].flatMap((x) => [6, 11].map((y) => [x, y, 1, 1, "fern"])),
  ],
  [
    [13, 9],
    [10, 9],
    [16, 9],
    [13, 6],
    [13, 12],
    [10, 6],
    [16, 12],
    [10, 12],
    [16, 6],
    [4, 9],
    [22, 9],
    [13, 3],
  ],
);
export const maps = [
  map(
    "Ashwick Archives",
    40,
    28,
    [
      [10, 0, 1, 6],
      [10, 9, 1, 10],
      [10, 22, 1, 6],
      [29, 0, 1, 9],
      [29, 12, 1, 6],
      [29, 21, 1, 7],
      [0, 14, 6, 1],
      [8, 14, 3, 1],
      [29, 14, 4, 1],
      [36, 14, 4, 1],
      [15, 8, 10, 1],
      [15, 19, 10, 1],
      [19, 0, 1, 4],
      [20, 24, 1, 4],
      ...[3, 34].flatMap((x) => [5, 20].map((y) => [x, y, 3, 2, "books"])),
      [15, 13, 2, 2, "fern"],
      [23, 13, 2, 2, "fern"],
    ],
    [
      [5, 3],
      [35, 25],
      [20, 14],
      [35, 3],
      [5, 25],
      [14, 4],
      [26, 24],
      [5, 11],
      [35, 17],
      [25, 4],
      [14, 24],
      [20, 17],
    ],
  ),
  map(
    "Glasshouse",
    40,
    28,
    [
      [0, 8, 8, 1],
      [11, 8, 6, 1],
      [23, 8, 6, 1],
      [32, 8, 8, 1],
      [0, 19, 8, 1],
      [11, 19, 6, 1],
      [23, 19, 6, 1],
      [32, 19, 8, 1],
      [13, 0, 1, 5],
      [26, 0, 1, 5],
      [13, 23, 1, 5],
      [26, 23, 1, 5],
      [8, 12, 1, 4],
      [31, 12, 1, 4],
      [16, 11, 1, 6],
      [23, 11, 1, 6],
      ...[4, 19, 34].flatMap((x) => [3, 23].map((y) => [x, y, 2, 2, "fern"])),
      [11, 13, 2, 2, "books"],
      [27, 13, 2, 2, "books"],
    ],
    [
      [3, 14],
      [37, 14],
      [20, 14],
      [9, 4],
      [31, 24],
      [20, 6],
      [20, 22],
      [9, 24],
      [31, 4],
      [13, 17],
      [27, 11],
      [21, 2],
    ],
  ),
];
export function free(m, x, y, r = radius) {
  return (
    x >= r &&
    x <= m.w - r &&
    y >= r &&
    y <= m.h - r &&
    !m.walls.some(
      ([a, b, w, h]) =>
        x > a - r && x < a + w + r && y > b - r && y < b + h + r,
    )
  );
}
// Slab intersection returns distance to the first solid surface.
export function trace(m, p, dx, dy, range) {
  for (const [x, y, w, h] of m.walls) {
    let near = 0,
      far = range;
    for (const [d, start, size] of [
      [dx, x - p.x, w],
      [dy, y - p.y, h],
    ]) {
      if (Math.abs(d) < 1e-9) {
        if (start > 0 || start + size < 0) far = -1;
        continue;
      }
      const a = start / d,
        b = (start + size) / d;
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    if (near <= far) range = near;
  }
  return range;
}
