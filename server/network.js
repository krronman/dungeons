import { randomUUID } from "node:crypto";
import { Room } from "./game.js";
function setting(key, def, min, max) {
  const n = Number(process.env[key]);
  return Number.isInteger(n) && n >= min && n <= max ? n : def;
}
const hz = setting("TICK_RATE", 30, 15, 60),
  cap = setting("ROOM_SIZE", 8, 2, 12);
const names = new Set();
const rooms = new Set(),
  accounts = new Map();
let db;
if (process.env.REDIS_URL) {
  const { createClient } = await import("redis");
  db = createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true });
  db.on("error", () => console.error("Redis unavailable"));
  await db.connect();
}
function match(p) {
  for (const r of rooms) if (r.join(p)) return r;
  const r = new Room(
    cap,
    setting("ROUND_SECONDS", 120, 10, 600),
    setting("COUNTDOWN_SECONDS", 10, 2, 60),
  );
  rooms.add(r);
  r.join(p);
  return r;
}
export function connect(ws) {
  let reserved;
  let p,
    r,
    joining = false,
    seq = -1,
    budget = 80,
    epoch = performance.now();
  const timeout = setTimeout(() => {
    if (!p) ws.terminate();
  }, 10000);
  ws.on("close", () => {
    clearTimeout(timeout);
    if (reserved) names.delete(reserved);
    if (!p) return;
    r.leave(p, performance.now());
    if (!r.players.length) rooms.delete(r);
    const account = accounts.get(p.key);
    account.active = false;
    account.used = Date.now();
  });
  ws.on("message", async (raw) => {
    const now = performance.now();
    if (now - epoch >= 1000) {
      epoch = now;
      budget = 80;
    }
    if (--budget < 0) return ws.close(1008);
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    if (!p) {
      if (joining || typeof m.name !== "string") return;
      joining = true;
      const reject = (error) => {
        ws.send(JSON.stringify({ error }));
        ws.close(1008);
      };
      const name = m.name.normalize("NFKC").trim().replace(/\s+/gu, " ");
      if (!/^[\p{L}\p{N}_ -]{1,14}$/u.test(name))
        return reject("Use 1–14 letters, numbers, spaces, _ or -.");
      const folded = name.toUpperCase().toLowerCase().normalize("NFKC");
      // Reserve before the first async profile lookup, across every room.
      if (names.has(folded))
        return reject("Username already in use. Choose another.");
      reserved = folded;
      names.add(folded);
      try {
        let key =
          typeof m.token === "string" && /^[a-f0-9-]{36}$/.test(m.token)
            ? m.token
            : null;
        let account = accounts.get(key);
        if (key && !account && db) {
          const value = await db.get("veil:" + key);
          if (value !== null) account = { balance: Number(value) };
        }
        if (!account || account.active) {
          key = randomUUID();
          account = { balance: 0 };
          if (db) await db.set("veil:" + key, "0");
        }
        if (ws.readyState !== 1) return;
        // A concurrent reconnect may have acquired this profile during the read.
        if (accounts.get(key)?.active) return ws.close(1013);
        account.active = true;
        accounts.set(key, account);
        p = {
          key,
          id: randomUUID().slice(0, 12),
          name,
          ws,
          balance: account.balance,
          reward() {
            account.balance++;
            if (db)
              db.incr("veil:" + key).catch(() =>
                console.error("Coin write failed"),
              );
          },
        };
        r = match(p);
        ws.send(JSON.stringify({ token: key, id: p.id, room: r.id, cap }));
      } catch {
        ws.close(1011);
      }
      return;
    }
    if (
      !p.alive ||
      r.phase === "Results" ||
      !Number.isSafeInteger(m.seq) ||
      m.seq <= seq ||
      m.round !== r.round ||
      ![m.dx, m.dy, m.angle].every(Number.isFinite) ||
      Math.abs(m.dx) > 1 ||
      Math.abs(m.dy) > 1 ||
      Math.abs(m.angle) > Math.PI
    )
      return;
    seq = m.seq;
    p.dx = m.dx;
    p.dy = m.dy;
    p.angle = m.angle;
    p.inputTime = now;
    if (m.fire === true && r.phase === "Playing")
      r.attack(p, now, m.throwing === true);
  });
}
const round = (n) => Math.round(n * 10) / 10;
function broadcast(r, now) {
  const actors = r.players.map(({ id, name, x, y, angle, alive }) => ({
    id,
    name,
    x: round(x),
    y: round(y),
    angle: Math.round(angle * 100) / 100,
    alive,
  }));
  const shared = {
    phase: r.phase,
    round: r.round,
    time: Math.max(0, Math.ceil((r.end - now) / 1000)),
    result: r.result,
    gun: r.gun,
    coins: r.coins,
    ids: actors.map((a) => a.id),
  };
  const encoded = Object.fromEntries(
    Object.entries(shared).map(([k, v]) => [k, JSON.stringify(v)]),
  );
  const rows = actors.map((a) => JSON.stringify(a));
  for (const p of r.players) {
    const ws = p.ws;
    if (ws.readyState !== 1 || ws.bufferedAmount > 32768) {
      p.cache = null;
      continue;
    }
    const full = !p.cache || now >= p.syncAt || p.map !== r.map;
    if (full) {
      p.map = r.map;
      p.syncAt = now + 4000;
      p.cache = {};
    }
    const packet = full ? { map: r.map } : {};
    const own = {
      role: p.role,
      armed: p.armed,
      reload: p.armed ? p.ready : 0,
      throwReady: p.throwReady,
      prep: p.prepare?.at || 0,
      balance: p.balance,
      earned: p.earned,
    };
    function changed(k, value) {
      if (p.cache[k] === value) return false;
      p.cache[k] = value;
      return true;
    }
    if (changed("own", JSON.stringify(own))) packet.own = { ...own, now };
    for (const k in shared) if (changed(k, encoded[k])) packet[k] = shared[k];
    const updates = actors.filter((a, i) => changed(a.id, rows[i]));
    if (updates.length) packet.actors = updates;
    if (r.events.length) packet.events = r.events;
    if (Object.keys(packet).length)
      ws.send(JSON.stringify({ ...packet, tick: ++p.ws.frame }));
  }
  r.events = [];
}
export function run(http) {
  let last = performance.now();
  const loop = setInterval(() => {
    const now = performance.now(),
      dt = Math.min(0.07, (now - last) / 1000);
    last = now;
    for (const r of rooms) {
      for (const p of r.players) if (now - p.inputTime > 1200) p.dx = p.dy = 0;
      r.tick(now, dt);
      broadcast(r, now);
    }
  }, 1000 / hz);
  const cleanup = setInterval(() => {
    for (const [k, a] of accounts)
      if (!a.active && Date.now() - a.used > 3600000) accounts.delete(k);
  }, 60000);
  http.on("close", () => {
    clearInterval(loop);
    clearInterval(cleanup);
    db?.close().catch(() => db.destroy());
  });
}
