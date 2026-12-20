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
  "Civic Plaza",
  38,
  30,
  [
    [16, 12, 6, 6, "fountain"],
    [2, 1, 9, 5, "cafe"],
    [13, 1, 12, 5, "station"],
    [27, 1, 9, 5, "market"],
    [1, 10, 6, 9, "trade"],
    [31, 10, 6, 9, "shop"],
    [2, 24, 9, 5, "studio"],
    [27, 24, 9, 5, "diner"],
    ...[10, 26].flatMap((x) => [9, 20].map((y) => [x, y, 2, 1, "tree"])),
    ...[8, 28].flatMap((x) => [6, 23].map((y) => [x, y, 2, 1, "flowers"])),
    ...[12, 23].flatMap((x) => [11, 18].map((y) => [x, y, 3, 1, "bench"])),
    ...[9, 28].flatMap((x) => [12, 17].map((y) => [x, y, 1, 1, "lamp"])),
    [15, 27, 1, 1, "target"],
    [22, 27, 1, 1, "target"],
  ],
  [
    [19, 19],
    [17, 19],
    [21, 19],
    [15, 15],
    [23, 15],
    [15, 13],
    [23, 13],
    [15, 17],
    [23, 17],
    [17, 11],
    [19, 11],
    [21, 11],
  ],
);
lobby.plaza = true;
export const maps = [
  map(
    "Ashwick Archives",
    54,
    38,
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
      // East reading rooms and the south stacks, with three cross passages.
      [40, 0, 1, 6],
      [40, 9, 1, 9],
      [40, 21, 1, 6],
      [41, 12, 5, 1],
      [49, 12, 5, 1],
      [44, 4, 2, 4, "books"],
      [49, 4, 2, 4, "books"],
      [46, 16, 3, 2, "fern"],
      [44, 22, 6, 1, "books"],
      [48, 27, 1, 7],
      [51, 30, 2, 2, "fern"],
      [0, 28, 6, 1],
      [9, 28, 8, 1],
      [21, 28, 10, 1],
      [34, 28, 10, 1],
      [12, 29, 1, 5],
      [26, 32, 1, 6],
      [38, 29, 1, 5],
      ...[3, 16, 30, 41].map((x) => [x, 32, 5, 2, "books"]),
      [22, 34, 2, 2, "fern"],
      [7, 35, 2, 1, "fern"],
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
      [47, 9],
      [51, 19],
      [6, 31],
      [18, 35],
      [34, 31],
      [45, 36],
    ],
  ),
  map(
    "Glasshouse",
    54,
    38,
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
      // East conservatory and greenhouse courtyard.
      [40, 0, 1, 4],
      [40, 7, 1, 6],
      [40, 16, 1, 8],
      [40, 27, 1, 5],
      [46, 3, 1, 7],
      [50, 5, 2, 2, "fern"],
      [43, 10, 2, 2, "fern"],
      [45, 14, 9, 1],
      [43, 19, 6, 1],
      [48, 20, 1, 5],
      [43, 23, 2, 2, "fern"],
      [51, 22, 2, 2, "fern"],
      [0, 28, 4, 1],
      [7, 28, 6, 1],
      [16, 28, 8, 1],
      [27, 28, 6, 1],
      [36, 28, 5, 1],
      [44, 28, 6, 1],
      [8, 32, 1, 6],
      [19, 29, 1, 5],
      [31, 32, 1, 6],
      [46, 32, 1, 6],
      ...[3, 12, 23, 35, 50].map((x) => [x, 32, 2, 2, "fern"]),
      [39, 35, 4, 1, "books"],
      [14, 35, 2, 1, "books"],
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
      [44, 5],
      [50, 11],
      [46, 26],
      [6, 35],
      [15, 31],
      [27, 35],
      [42, 32],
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
