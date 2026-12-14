const palette = {
  o: "#111225",
  w: "#fff9dc",
  r: "#ff5267",
  d: "#ac2758",
  b: "#93533b",
  g: "#ffbc69",
  s: "#7899c3",
  l: "#c5eaff",
};
const shapes = {
  potion: [
    "...oggo...",
    "...owlo...",
    "...owlo...",
    "..owlllo..",
    ".owrrrrro.",
    "owrrwwrrro",
    "owrwwwwrdo",
    "olrrwwrddo",
    ".olrdddbo.",
    "..oooooo..",
  ],
  chair: [
    "oggggggo..",
    "obbbbbbo..",
    "ogo..obo..",
    "ogo..obo..",
    "oggggggggo",
    "obbbbbbbbo",
    "obo..obobo",
    "ogo..obogo",
    "obo....obo",
    "ooo....ooo",
  ],
  shuriken: [
    "....ol....",
    "....olo...",
    "...oslwo..",
    "..ossllooo",
    "oolloossll",
    "llssoolloo",
    "ooollsso..",
    "..owlso...",
    "...olo....",
    "....lo....",
  ],
};
export const pixels = {},
  utilityIcons = {};
for (const [key, rows] of Object.entries(shapes)) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 12;
  const ctx = canvas.getContext("2d");
  const points = [];
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      ctx.fillStyle = palette[ch];
      ctx.fillRect(x + 1, y + 1, 1, 1);
      points.push([x - 5, y - 5, palette[ch]]);
    }),
  );
  pixels[key] = points;
  utilityIcons[key] = canvas;
}
