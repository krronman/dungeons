import { starter, ROUND_SECONDS } from "../mystery/catalog.js";
import { change } from "./inventory.js";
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
    ROUND_SECONDS,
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
        bag: account?.state.bag ?? starter(),
        balance,
        look,
        reward() {
          if (account) {
            account.state.balance = p.balance;
            account.state.bag = p.bag;
            account.changed();
          }
        },
      };
      r = match(p);
      ws.send(JSON.stringify({ id: p.id, room: r.id, cap }));
      return;
    }
    if (
      m.buy !== undefined ||
      m.equip !== undefined ||
      m.unequip !== undefined
    ) {
      const action =
        m.buy !== undefined
          ? "buy"
          : m.equip !== undefined
            ? "equip"
            : "unequip";
      const message =
        r.phase === "Playing"
          ? "Changes are available between rounds."
          : change(p, action, m[action]);
      ws.send(JSON.stringify({ receipt: message }));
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
    if (m.ghost === true) r.ghost(p, now);
    if (m.fire === true && r.phase === "Playing")
      r.attack(p, now, m.throwing === true);
  });
}
const round = (n) => Math.round(n * 10) / 10;
export function broadcast(r, now) {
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
  const hidden =
    r.phase === "Playing" &&
    r.players.find((p) => p.alive && p.ghostUntil > now);
  const visibleEvents = hidden
    ? r.events.filter((e) => e.id !== hidden.id)
    : r.events;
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
    if (p.sentBag !== p.bag) {
      p.sentBag = p.bag;
      packet.bag = p.bag;
    }
    if (p.sentGhost !== p.ghostReady) {
      p.sentGhost = p.ghostReady;
      if (p.ghostReady)
        packet.ghost = { until: p.ghostUntil, ready: p.ghostReady, now };
    }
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
      if (full || !cache.coins) packet.coins = r.coins;
      else {
        const removed = [];
        let cursor = 0;
        for (let index = 0; index < cache.coins.length; index++) {
          if (cache.coins[index] === r.coins[cursor]) cursor++;
          else removed.push(index);
        }
        if (cursor === r.coins.length) packet.removed = removed;
        else packet.coins = r.coins;
      }
      cache.coins = r.coins.slice();
    }
    for (const q of r.players) {
      let seen = cache.rows.get(q.id);
      // A hidden actor has no coordinates, heading or attack data on peer sockets.
      if (q === hidden && q !== p) {
        if (!seen?.hidden) {
          cache.rows.set(q.id, { hidden: true });
          (packet.actors ??= []).push({ id: q.id, hidden: true });
        }
        continue;
      }
      if (!seen || seen.hidden) {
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
    const events =
      hidden === p
        ? r.events.filter((e) => e.id !== p.id || e.kind !== "slash")
        : visibleEvents;
    if (events.length) packet.events = events;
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
