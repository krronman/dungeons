import { auth } from "./server/accounts.js";
import { createServer } from "node:http";
import express from "express";
import { fileURLToPath } from "node:url";
import { connect, run } from "./server/network.js";
import { randomInt } from "node:crypto";
import { WebSocketServer } from "ws";
import { command, step, floor } from "./game.js";
import { valid, reset } from "./inventory.js";
const app = express();
app.disable("x-powered-by");
const root = (dir) => fileURLToPath(new URL(dir, import.meta.url));
app.get("/health", (_, res) => res.json({ ok: true }));
app.get(["/", "/index.html"], (_, res) =>
  res.sendFile(root("./mystery/index.html")),
);
app.use("/mystery", express.static(root("./mystery")));
app.use("/expedition", express.static(root("./public")));
app.use(express.static(root("./public")));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  res.sendStatus(err.status || 500);
});
export const http = createServer(app);
http.on("error", (err) => {
  console.error(err.message);
  process.exit(1);
});
app.use("/account", express.json({ limit: "2kb" }));
auth(app, http);
run(http);
const wss = new WebSocketServer({ server: http, maxPayload: 2048 });
const games = new Map(),
  inputs = new Map(),
  clients = new Map();
let id = 0;
function send(ws, msg) {
  if (ws.readyState === 1 && ws.bufferedAmount < 65536)
    ws.send(JSON.stringify(msg));
}
function sync(g) {
  const { phase, code, max, ps, rooms, paths, foes, bullets, fx, floor, tick } =
    g;
  const actors = ps.map(({ book, slots, equipment, used, common, ...p }) => ({
    ...p,
    item: slots[p.slot],
  }));
  const layout = JSON.stringify([rooms, paths]);
  const shots = bullets?.map(({ x, y, k, a, t, util }) => ({
    x,
    y,
    k,
    a,
    t,
    util,
  }));
  const signature =
    phase === "play" && !foes.length && !shots.length && !fx.length
      ? JSON.stringify(actors)
      : null;
  for (let p of ps) {
    const c = clients.get(p),
      ws = c.ws;
    if (ws.bufferedAmount >= 65536) continue;
    let own = JSON.stringify([
      p.gold,
      p.book,
      p.slots,
      p.equipment,
      p.used,
      p.common,
    ]);
    if (
      signature &&
      signature === c.signature &&
      layout === c.layout &&
      own === c.own
    )
      continue;
    c.signature = signature;
    send(ws, {
      phase,
      code,
      max,
      actors,
      id: p.id,
      floor,
      tick,
      foes,
      bullets: shots,
      fx,
      own: own === c.own ? undefined : JSON.parse(own),
      layout: layout === c.layout ? undefined : [rooms, paths],
    });
    c.own = own;
    c.layout = layout;
  }
  g.fx = [];
}
wss.on("connection", (ws, req) => {
  ws.on("error", () => ws.terminate());
  if (
    req.headers.origin &&
    URLSafe(req.headers.origin).host !== req.headers.host
  )
    return ws.close();
  if (req.url === "/play") {
    ws.frame = 0;
    ws.alive = true;
    ws.on("pong", () => (ws.alive = true));
    return connect(ws, req);
  }
  let g,
    p,
    budget = 90,
    epoch = Date.now();
  const error = (err) => send(ws, { err });
  ws.on("message", (data) => {
    if (Date.now() - epoch >= 1000) {
      budget = 90;
      epoch = Date.now();
    }
    if (--budget < 0) return;
    let m;
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    if (!g) {
      if (m.op === "join") {
        let candidate = games.get(m.code);
        if (!candidate || candidate.max === 1) return error("invalid");
        if (candidate.phase !== "lobby") return error("running");
        if (candidate.ps.length >= candidate.max) return error("full");
        g = candidate;
      } else if (m.op === "create" && valid(m.max, 5) && m.max > 0) {
        let code;
        do {
          code = String(randomInt(100000, 1000000));
        } while (games.has(code));
        g = { code, max: m.max, ps: [], phase: "lobby", fx: [] };
        games.set(code, g);
      } else return error("invalid");
      p = {
        id: ++id,
        gold: valid(m.gold, 10000000) ? m.gold : 0,
        book: { 0: 0 },
        start: 0,
      };
      for (let i = 0; i < 30; i++)
        if (valid(m.book?.[i], 6)) p.book[i] = m.book[i];
      p.common = [0];
      for (let i = 1; i < 30; i++)
        if (
          p.book[i] === 0 ||
          (p.book[i] != null && Array.isArray(m.common) && m.common.includes(i))
        )
          p.common.push(i);
      reset(p);
      g.ps.push(p);
      clients.set(p, { ws });
      sync(g);
      return;
    }
    if (m.op === "input") {
      if (
        [m.x, m.y, m.a].every(Number.isFinite) &&
        Math.abs(m.x) <= 1 &&
        Math.abs(m.y) <= 1 &&
        Math.abs(m.a) <= 4
      )
        inputs.set(p, {
          x: m.x,
          y: m.y,
          a: m.a,
          sprint: m.sprint === true,
          fire: m.fire === true,
          tap: (m.fire === true && !inputs.get(p)?.fire) || inputs.get(p)?.tap,
        });
      return;
    }
    if (g.phase === "win" && m.op === "continue" && p === g.ps[0])
      floor(g, g.floor + 1);
    else {
      const previous = g.floor;
      command(g, p, m);
      if (g.floor !== previous) for (const q of g.ps) inputs.delete(q);
    }
    if (g.phase !== "play") {
      for (const q of g.ps) inputs.delete(q);
      sync(g);
    }
  });
  ws.on("close", () => {
    if (!g) return;
    clients.delete(p);
    inputs.delete(p);
    g.ps.splice(g.ps.indexOf(p), 1);
    if (!g.ps.length) games.delete(g.code);
    else sync(g);
  });
  ws.alive = true;
  ws.on("pong", () => (ws.alive = true));
});
function URLSafe(s) {
  try {
    return new URL(s);
  } catch {
    return {};
  }
}
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) ws.terminate();
    else {
      ws.alive = false;
      ws.ping();
    }
  }
}, 20000);
import { tickMs } from "./public/motion.js";
let nextTick = performance.now() + tickMs;
const simulation = setInterval(() => {
  const now = performance.now();
  if (now - nextTick > tickMs * 4) nextTick = now;
  while (now >= nextTick) {
    nextTick += tickMs;
    for (const g of games.values())
      if (g.phase === "play") {
        step(g, inputs);
        sync(g);
      }
  }
}, tickMs / 4);
http.on("close", () => {
  clearInterval(heartbeat);
  clearInterval(simulation);
  wss.close();
});
http.listen(Number(process.env.PORT || 3000), "0.0.0.0");

function shutdown() {
  for (const ws of wss.clients) ws.close(1001, "Restart");
  http.close(() => {
    for (const signal of ["SIGINT", "SIGTERM"]) process.off(signal, shutdown);
  });
  setTimeout(() => {
    for (const ws of wss.clients) ws.terminate();
    http.closeAllConnections();
  }, 2000).unref();
}
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, shutdown);
