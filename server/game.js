import {
  items,
  starter,
  GOLD_LIMIT,
  ROUND_SECONDS,
  DIS,
} from "../mystery/catalog.js";
import { has } from "./inventory.js";
import { randomInt, randomUUID } from "node:crypto";
import { lobby, maps, free, trace, radius } from "./maps.js";
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
// Existing movement rate expressed in character widths per second.
const walkSpeed = (25 / 3) * DIS;
function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
function assign(players) {
  // Draw uniformly among pairs that minimize repeated assignments.
  let best = Infinity,
    choices = [];
  for (const m of players)
    for (const s of players) {
      if (m === s) continue;
      const roles = players.map((p) =>
        p === m ? "Murderer" : p === s ? "Sheriff" : "Innocent",
      );
      const score = players.reduce((n, p, i) => n + (p.last === roles[i]), 0);
      if (score < best) {
        choices = [];
        best = score;
      }
      if (score === best) choices.push(roles);
    }
  return choices[randomInt(choices.length)];
}
function reset(p, pos, role = null) {
  Object.assign(p, pos, {
    role,
    armed: role === "Sheriff",
    prepare: null,
    throwReady: 0,
    alive: true,
    angle: 1.57,
    dx: 0,
    dy: 0,
    ready: 0,
    earned: role ? 0 : (p.earned ?? 0),
    ghostUntil: 0,
    ghostReady: 0,
    ghostStart: 0,
    checkedCoins: null,
  });
  if (role) p.last = role;
}
export class Room {
  id = randomUUID();
  players = [];
  phase = "Lobby";
  map = lobby;
  coins = [];
  events = [];
  gun = null;
  end = 0;
  round = 0;
  result = null;
  constructor(cap = 8, duration = ROUND_SECONDS, countdown = 10) {
    Object.assign(this, { cap, duration, countdown });
  }
  join(p) {
    if (this.players.length >= this.cap || this.map !== lobby) return false;
    const spot = lobby.points.find((s) =>
      this.players.every((q) => distance(q, s) > 32),
    );
    p.bag ??= starter();
    reset(p, spot);
    this.players.push(p);
    this.ids = null;
    return true;
  }
  leave(p, now) {
    if (!this.players.includes(p)) return;
    if (this.phase === "Playing" && p.alive) this.eliminate(p);
    this.ids = null;
    this.players = this.players.filter((q) => q !== p);
    this.check(now);
  }
  start(now) {
    this.round++;
    this.map = shuffle(maps.filter((m) => m !== this.previous))[0];
    this.previous = this.map;
    this.phase = "Playing";
    this.end = now + 1000 * this.duration;
    const roles = assign(this.players),
      spots = shuffle([...this.map.points]);
    this.players.forEach((p, i) => reset(p, spots[i], roles[i]));
    const supply = [];
    for (let y = 48; y < this.map.h; y += 64)
      for (let x = 48; x < this.map.w; x += 64)
        if (
          free(this.map, x, y, 16) &&
          this.players.every((p) => distance(p, { x, y }) > 48)
        )
          supply.push({ x, y });
    // Stratify by district so both new wings receive gold each round.
    const districts = Array.from({ length: 12 }, () => []);
    for (const coin of supply)
      districts[
        Math.floor((coin.x * 4) / this.map.w) +
          4 * Math.floor((coin.y * 3) / this.map.h)
      ].push(coin);
    this.coins = districts.flatMap((group) => shuffle(group).slice(0, 8));
  }
  check(now) {
    if (this.phase === "Playing") {
      let caught = true,
        alone = true;
      for (const player of this.players)
        if (player.alive) {
          if (player.role === "Murderer") caught = false;
          else alone = false;
          if (!caught && !alone) break;
        }
      if (!caught && !alone && now < this.end) return;
      this.phase = "Results";
      if (this.flight) {
        if (!this.flight.concealed)
          this.events.push({ kind: "land", id: this.flight.event.id });
        this.flight = null;
      }
      this.end = now + 7000;
      this.result = {
        winner: caught ? "Town" : "Murderer",
        reason: caught
          ? "Murderer stopped"
          : alone
            ? "No survivors"
            : "Time expired",
      };
    } else if (this.map === lobby) {
      if (this.players.length < 2) {
        this.phase = "Lobby";
        this.end = 0;
      } else if (this.phase === "Lobby") {
        this.phase = "Countdown";
        this.end = now + this.countdown * 1000;
      } else if (now >= this.end) this.start(now);
    }
  }
  ghost(p, now) {
    const skill = items.ghost;
    if (
      this.phase !== "Playing" ||
      now >= this.end ||
      !p.alive ||
      p.role !== "Murderer" ||
      !has(p, "ghost") ||
      now < p.ghostReady
    )
      return false;
    p.ghostStart = now;
    if (this.flight?.owner === p) this.flight.concealed = true;
    p.ghostUntil = now + skill.duration;
    p.ghostReady = now + skill.cooldown;
    return true;
  }
  eliminate(p, killer) {
    p.alive = false;
    if (p.armed) {
      this.gun = { x: p.x, y: p.y, ready: p.ready };
      p.armed = false;
    }
    this.events.push({
      kind: "out",
      ...(killer && !killer.bag.equipped.kill ? { quiet: true } : {}),
      x: p.x,
      y: p.y,
      name: p.name,
    });
  }
  // Only the launch and the end of a flight go over the wire.
  flight = null;
  launch(p, now, angle) {
    p.throwReady = now + 1000;
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    let len = trace(this.map, p, dx, dy, 480);
    for (const [v, start, edge] of [
      [dx, p.x, this.map.w],
      [dy, p.y, this.map.h],
    ]) {
      if (v !== 0) len = Math.min(len, ((v > 0 ? edge : 0) - start) / v);
    }
    const event = {
      kind: "throw",
      ...(has(p, "jade") ? { skin: "jade" } : {}),
      id: p.id,
      x: p.x,
      y: p.y,
      a: angle,
      len,
      speed: 720,
    };
    this.flight = {
      event,
      owner: p,
      dx,
      dy,
      now,
      travel: 0,
      concealed: now < p.ghostUntil,
    };
    if (now >= p.ghostUntil) this.events.push(event);
  }
  advance(now) {
    const f = this.flight;
    if (!f) return;
    const { event: e, dx, dy } = f;
    let end = Math.min(e.len, 16 + ((now - f.now) * e.speed) / 1000),
      victim = null;
    // Sweep the full segment since the last simulation tick to avoid tunneling.
    for (const q of this.players) {
      if (!q.alive || q === f.owner) continue;
      const x = q.x - e.x,
        y = q.y - e.y,
        dot = x * dx + y * dy,
        side = x * dy - y * dx;
      if (side * side > radius * radius) continue;
      const half = Math.sqrt(radius * radius - side * side);
      if (dot + half < f.travel || dot - half > end) continue;
      const d = Math.hypot(x, y);
      if (d && trace(this.map, e, x / d, y / d, d) < d) continue;
      end = Math.max(f.travel, dot - half);
      victim = q;
    }
    f.travel = end;
    if (victim || end >= e.len) {
      this.flight = null;
      if (!f.concealed)
        this.events.push({
          kind: "land",
          id: e.id,
          x: e.x + end * dx,
          y: e.y + end * dy,
        });
      if (victim) {
        this.eliminate(victim, f.owner);
        this.check(now);
      }
    }
  }
  release(p, now) {
    if (
      p.prepare &&
      now >= p.prepare.at &&
      p.alive &&
      this.phase === "Playing"
    ) {
      const { at, angle } = p.prepare;
      p.prepare = null;
      this.launch(p, at, angle);
      this.advance(now);
    }
  }
  attack(p, now, throwing = false) {
    this.check(now);
    this.release(p, now);
    if (this.phase !== "Playing" || !p.alive || p.prepare) return;
    const knife = p.role === "Murderer";
    if (throwing) {
      if (!knife || now < p.throwReady) return;
      p.prepare = { at: now + 500, angle: p.angle };
      if (now >= p.ghostUntil)
        this.events.push({
          kind: "prepare",
          ...(has(p, "jade") ? { skin: "jade" } : {}),
          id: p.id,
          a: p.angle,
          x: p.x,
          y: p.y,
        });
      return;
    }
    if (now < p.ready || (!knife && !p.armed)) return;
    p.ready = now + (knife ? 900 : 2000);
    const dx = Math.cos(p.angle),
      dy = Math.sin(p.angle);
    let reach = trace(this.map, p, dx, dy, knife ? 66 : 720),
      target = null;
    for (const q of this.players) {
      if (q === p || !q.alive) continue;
      const x = q.x - p.x,
        y = q.y - p.y,
        d = Math.hypot(x, y) || 1;
      const along = x * dx + y * dy,
        side = Math.abs(x * dy - y * dx);
      if (knife ? along < d * 0.5 : along <= 0 || side > radius) continue;
      const hit = knife ? d : along - Math.sqrt(radius ** 2 - side ** 2);
      if (hit <= reach && trace(this.map, p, x / d, y / d, d) >= d) {
        reach = hit;
        target = q;
      }
    }
    if (now >= p.ghostUntil)
      this.events.push({
        kind: knife ? "slash" : "shot",
        ...(knife && !p.bag.equipped.trail ? { quiet: true } : {}),
        ...(has(p, knife ? "jade" : "brass")
          ? { skin: knife ? "jade" : "brass" }
          : {}),
        id: p.id,
        x: p.x,
        y: p.y,
        a: p.angle,
        len: reach,
      });
    if (target) {
      this.eliminate(target, p);
      if (!knife && target.role !== "Murderer") this.eliminate(p);
      this.check(now);
    }
  }
  tick(now, dt) {
    if (this.phase === "Results") {
      if (now < this.end) return;
      this.phase = "Lobby";
      this.map = lobby;
      this.result = null;
      this.gun = null;
      this.coins = [];
      this.end = 0;
      this.players.forEach((p, i) => reset(p, lobby.points[i]));
    }
    this.check(now);
    for (const p of this.players) {
      if (!p.alive || this.phase === "Results") continue;
      this.release(p, now);
      if (this.phase === "Results") break;
      // Integrate only the time inside Ghost, including partial boundary ticks.
      const boosted =
        Math.max(
          0,
          Math.min(p.ghostUntil, now) - Math.max(p.ghostStart, now - dt * 1000),
        ) / 1000;
      const speed =
        (walkSpeed * (dt + boosted * (items.ghost.speed - 1))) /
        Math.max(1, Math.hypot(p.dx, p.dy));
      const x = p.x + p.dx * speed,
        y = p.y + p.dy * speed;
      if (p.dx && free(this.map, x, p.y)) p.x = x;
      if (p.dy && free(this.map, p.x, y)) p.y = y;
      if (this.phase !== "Playing") continue;
      if (this.gun && p.role === "Innocent" && distance(p, this.gun) < 26) {
        p.armed = true;
        p.ready = this.gun.ready;
        this.gun = null;
      }

      if (
        p.earned >= GOLD_LIMIT ||
        (!p.dx && !p.dy && p.checkedCoins === this.coins)
      )
        continue;
      const magnet = p.role === "Innocent" && has(p, "magnet");
      p.checkedCoins = this.coins;
      for (let i = 0; i < this.coins.length && p.earned < GOLD_LIMIT;) {
        const coin = this.coins[i];
        const dx = coin.x - p.x,
          dy = coin.y - p.y,
          d2 = dx * dx + dy * dy;
        if (magnet) {
          if (
            d2 > items.magnet.radius ** 2 ||
            !free(this.map, coin.x, coin.y, 0)
          ) {
            i++;
            continue;
          }
          const d = Math.sqrt(d2);
          if (d && trace(this.map, p, dx / d, dy / d, d) < d) {
            i++;
            continue;
          }
        } else if (d2 >= 23 ** 2) {
          i++;
          continue;
        }
        this.coins.splice(i, 1);
        p.earned++;
        p.balance++;
        p.reward?.();
        if (now >= p.ghostUntil)
          this.events.push(
            magnet && d2 >= 23 ** 2
              ? { kind: "pull", x: coin.x, y: coin.y, to: p.id }
              : { kind: "coin", x: p.x, y: p.y },
          );
        if (!magnet) {
          p.checkedCoins = null;
          break;
        }
      }
    }
    if (this.phase === "Playing") this.advance(now);
  }
}
