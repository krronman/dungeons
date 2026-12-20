import { joinAccount, defaultLook, validLook } from "./accounts.js";
import { randomUUID } from "node:crypto";
import { Room } from "./game.js";
function setting(key, def, min, max) {
  const n = Number(process.env[key]);
  return Number.isInteger(n) && n >= min && n <= max ? n : def;
}
const hz = setting("TICK_RATE", 30, 15, 60),
  cap = setting("ROOM_SIZE", 8, 2, 12);
const rooms = new Set();
const guestNames = new Set();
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
export function connect(ws, req) {
  let guest,
    account,
    lastStyle = -Infinity;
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
    if (guest) guestNames.delete(guest);
    if (!p) return;
    r.leave(p, performance.now());
    if (!r.players.length) rooms.delete(r);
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
      if (joining) return;
      joining = true;
      let name,
        balance = 0,
        look = defaultLook;
      if (m.guest === true) {
        do {
          guest = "Guest-" + randomUUID().slice(0, 6);
        } while (guestNames.has(guest));
        guestNames.add(guest);
        name = guest;
      } else {
        account = await joinAccount(req, ws);
        if (ws.readyState !== 1) return;
        if (account.error) {
          ws.send(JSON.stringify({ error: account.error }));
          ws.close(1008);
          return;
        }
        ({ name, balance, look } = account.state);
        account.state.notify = (failed) => {
          if (ws.readyState === 1 && !!p.unsaved !== failed) {
            p.unsaved = failed;
            ws.send(JSON.stringify({ saving: failed }));
          }
        };
      }
      clearTimeout(timeout);
      p = {
        id: randomUUID().slice(0, 12),
        name,
        ws,
        balance,
        look,
        reward() {
          if (account) {
            account.state.balance = p.balance;
            account.changed();
          }
        },
      };
      r = match(p);
      ws.send(JSON.stringify({ id: p.id, room: r.id, cap }));
      return;
    }
    if (m.buy === "star") {
      if (p.balance >= 5 && p.look.length === 12) {
        p.balance -= 5;
        p.look += "1";
        if (account) {
          account.state.look = p.look;
          p.reward();
        }
      }
      return;
    }
    if (m.look !== undefined) {
      if (
        validLook(m.look) &&
        m.look !== p.look.slice(0, 12) &&
        now - lastStyle >= 100
      ) {
        lastStyle = now;
        p.look = m.look + p.look.slice(12);
        if (account) {
          account.state.look = p.look;
          account.changed();
        }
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
  // Compare primitive values once per actor. All sockets reuse the same rows.
  if (!r.ids) {
    r.ids = r.players.map((p) => p.id);
  }
  const ids = r.ids;
  for (const p of r.players) {
    const x = round(p.x),
      y = round(p.y),
      angle = Math.round(p.angle * 100) / 100;
    const a = p.row;
    if (
      !a ||
      a.x !== x ||
      a.y !== y ||
      a.angle !== angle ||
      a.alive !== p.alive
    )
      p.row = { id: p.id, x, y, angle, alive: p.alive };
  }
  const shared = {
    phase: r.phase,
    round: r.round,
    time: Math.max(0, Math.ceil((r.end - now) / 1000)),
    result: r.result,
    gun: r.gun,
  };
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
      p.cache = { rows: new Map(), styles: p.cache?.styles ?? new Map() };
    }
    const packet = full ? { map: r.map } : {};
    const cache = p.cache;
    const reload = p.armed ? p.ready : 0,
      prep = p.prepare?.at || 0;
    const own = cache.own;
    if (
      !own ||
      own.role !== p.role ||
      own.armed !== p.armed ||
      own.reload !== reload ||
      own.throwReady !== p.throwReady ||
      own.prep !== prep ||
      own.balance !== p.balance ||
      own.earned !== p.earned
    ) {
      packet.own = cache.own = {
        role: p.role,
        armed: p.armed,
        reload,
        throwReady: p.throwReady,
        prep,
        balance: p.balance,
        earned: p.earned,
        now,
      };
    }
    for (const k in shared)
      if (cache[k] !== shared[k]) packet[k] = cache[k] = shared[k];
    if (cache.roster !== ids) {
      cache.roster = ids;
      packet.ids = ids;
      for (const id of cache.styles.keys())
        if (!ids.includes(id)) {
          cache.rows.delete(id);
          cache.styles.delete(id);
        }
    }
    // Coins are only removed between map transitions.
    if (cache.count !== r.coins.length) {
      cache.count = r.coins.length;
      packet.coins = r.coins;
    }
    for (const q of r.players) {
      let seen = cache.rows.get(q.id);
      if (!seen) {
        seen = {};
        cache.rows.set(q.id, seen);
        (packet.actors ??= []).push({ ...q.row, name: q.name });
      } else if (seen.row !== q.row) (packet.actors ??= []).push(q.row);
      seen.row = q.row;
      if (cache.styles.get(q.id) !== q.look) {
        if (cache.styles.has(q.id) || q.look !== defaultLook)
          (packet.styles ??= {})[q.id] = q.look;
        cache.styles.set(q.id, q.look);
      }
    }
    if (r.events.length) packet.events = r.events;
    if (Object.keys(packet).length)
      ws.send(JSON.stringify({ ...packet, tick: ++p.ws.frame }));
  }
  r.events.length = 0;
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
  http.on("close", () => clearInterval(loop));
}
