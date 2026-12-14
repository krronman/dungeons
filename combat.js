import { weapons, dist, playerWidth, throwRange } from "./public/data.js";
import { inside } from "./public/map.js";
import { scaled } from "./public/data.js";
import { utilities, maxHP } from "./public/utility.js";
const mobs = [
  { hp: 31, speed: 1.1, dmg: 8 },
  { hp: 21, speed: 1.75, dmg: 6 },
  { hp: 55, speed: 0.8, dmg: 12 },
];
const bosses = [
  { hp: 310, speed: 1.3, dmg: 17 },
  { hp: 310, speed: 1.1, dmg: 17 },
  { hp: 310, speed: 1.6, dmg: 17 },
];
export function enter(g, r) {
  if (!["fight", "boss"].includes(r.type) || r.state !== "new") return;
  r.state = "active";
  g.ps.forEach((p, i) => {
    p.warp = (p.warp ?? 0) + 1;
    p.x = r.x - 80;
    p.y = r.y - 30 + i * 20;
  });
  const boss = r.type === "boss";
  g.foes = Array.from({ length: boss ? 1 : 3 + g.ps.length }, (_, i) => {
    let kind = boss ? 3 : i % 3,
      base = boss ? bosses[(g.floor / 10 - 1) % 3] : mobs[kind];
    const { hp, dmg } = scaled(base, g.floor, boss ? g.ps.length : 1);
    return {
      ...base,
      id: g.rooms.indexOf(r) * 10 + i,
      hp,
      max: hp,
      kind,
      x: r.x + 30 + (i % 2) * 44,
      y: r.y + (boss ? 0 : -57 + i * 19),
      hurt: 0,
      cd: 0,
      dmg,
    };
  });
}
const emit = (g, p, k, a = 0, n = 0, t = 0) =>
  g.fx.push([p.x, p.y, k, a, n, t]);
function hit(g, e, b) {
  let crit = Math.random() < b.crit,
    n = Math.round(b.damage * (crit ? 1.75 : 1));
  e.hp -= n;
  e.hurt = 4;
  emit(g, e, crit ? "critical" : "hit", b.a, n);
  if (e.hp <= 0) {
    emit(g, e, "death");
    for (const p of g.ps) p.gold += e.kind === 3 ? 25 : 3;
  }
}
const spare = [];
function recycle(b) {
  b.seen.clear();
  if (spare.length < 128) spare.push(b);
}
function shoot(g, p, w, b) {
  for (let i = 0; i < w.shots; i++) {
    const a = b.a + (i - (w.shots - 1) / 2) * 0.16;
    const shot = spare.pop() ?? { seen: new Set() };
    Object.assign(shot, { util: undefined }, b, {
      x: p.x,
      y: p.y,
      a,
      dx: w.speed * Math.cos(a),
      dy: w.speed * Math.sin(a),
      range: w.reach,
      originX: p.x,
      originY: p.y,
      stopped: false,
      speed: w.speed,
      left: w.pierce,
    });
    g.bullets.push(shot);
  }
}
function sweep(g, p, w, b) {
  for (let e of g.foes) {
    const d = dist(p, e);
    if (
      e.hp > 0 &&
      d <= w.reach + 6 &&
      (d < 9 ||
        Math.cos(Math.atan2(e.y - p.y, e.x - p.x) - b.a) >= Math.cos(w.arc))
    )
      hit(g, e, b);
  }
}
const actions = [sweep, shoot, shoot, sweep, sweep, sweep];
function useUtility(g, p, item) {
  const def = utilities[item.util];
  if (def.heal) {
    if (p.hp >= maxHP) return;
    p.hp = Math.min(maxHP, p.hp + def.heal);
    emit(g, p, "heal");
  } else {
    shoot(
      g,
      p,
      {
        shots: 1,
        speed: (playerWidth * 3) / 8,
        reach: throwRange,
        pierce: def.pierce,
      },
      {
        a: p.a,
        util: item.util,
        t: item.t,
        k: null,
        crit: 0,
        damage: def.damage,
      },
    );
  }
  if (--item.count === 0) p.slots[p.slot] = null;
}
export function attack(g, p, input) {
  if (p.guard) p.guard--;
  if (p.cd) p.cd--;
  if (p.hurt) p.hurt--;
  const item = p.slots[p.slot];
  if (!item) return;
  if (item.util) {
    if (input.tap) useUtility(g, p, item);
    return;
  }
  const w = weapons[item.id];
  if (!p.cd && (input.fire || input.tap)) {
    p.cd = w.wait;
    p.cast = { time: w.wind, a: p.a };
  }
  if (p.cast && !--p.cast.time) {
    const a = p.cast.a;
    p.cast = null;
    p.guard = w.guard;
    emit(g, p, w.k, a, w.reach, item.t);
    actions[w.k](g, p, w, {
      a,
      k: w.k,
      t: item.t,
      crit: w.crit,
      damage: (w.power + p.buff) * (1 + item.t * 0.25),
    });
  }
}
export function combat(g) {
  const r = g.rooms.find((r) => r.state === "active");
  function advance(b) {
    if (b.stopped) return false;
    const travel = Math.min(b.speed, b.range);
    b.x += (b.dx * travel) / b.speed;
    b.y += (b.dy * travel) / b.speed;
    b.range -= travel;
    if (
      !g.rooms.some((room) => inside(b, room)) &&
      !g.paths.some(
        (q) => Math.abs(b.x - q.x) <= q.w && Math.abs(b.y - q.y) <= q.h,
      )
    )
      return false;
    if (r && !inside(b, r)) return false;
    let closest = null,
      nearest = Infinity;
    for (const e of g.foes)
      if (e.hp > 0 && !b.seen.has(e) && dist(b, e) < (e.kind === 3 ? 18 : 11)) {
        if (b.util) {
          const relative = (e.x - b.x) * b.dx + (e.y - b.y) * b.dy;
          if (
            relative > 1e-7 ||
            relative < -travel * b.speed - 1e-7 ||
            Math.hypot(e.x - b.originX, e.y - b.originY) > throwRange + 1e-7
          )
            continue;
        }
        if (b.util === "shuriken") {
          const d = (e.x - b.x) * b.dx + (e.y - b.y) * b.dy;
          if (d < nearest) {
            nearest = d;
            closest = e;
          }
          continue;
        }
        hit(g, e, b);
        b.seen.add(e);
        if (!--b.left) return false;
      }
    if (closest) {
      b.x += (nearest * b.dx) / (b.speed * b.speed);
      b.y += (nearest * b.dy) / (b.speed * b.speed);
      hit(g, closest, b);
      b.stopped = true;
      return true;
    }
    if (b.util && b.range <= 0) {
      b.stopped = true;
      return true;
    }
    return b.range > 0;
  }
  let count = 0;
  for (const b of g.bullets)
    if (advance(b)) g.bullets[count++] = b;
    else recycle(b);
  g.bullets.length = count;
  if (!r) return;
  g.foes = g.foes.filter((e) => e.hp > 0);
  if (!g.foes.length) {
    r.state = "clear";
    g.bullets.forEach(recycle);
    g.bullets.length = 0;
    for (let p of g.ps) p.hp = Math.min(maxHP, p.hp + 25);
    return;
  }
  for (const e of g.foes) {
    if (e.hurt) e.hurt--;
    if (e.cd) e.cd--;
    let p,
      best = Infinity;
    for (const candidate of g.ps)
      if (candidate.hp) {
        let distance = dist(e, candidate);
        if (distance < best) {
          best = distance;
          p = candidate;
        }
      }
    if (!p) break;
    const d = dist(e, p),
      a = Math.atan2(p.y - e.y, p.x - e.x);
    if (d > (e.kind === 3 ? 22 : 13)) {
      let speed = e.hurt
        ? 0
        : e.speed * (e.kind === 3 && g.tick % 90 < 16 ? 2.7 : 1);
      e.x += Math.cos(a) * speed;
      e.y += Math.sin(a) * speed;
    } else if (!e.cd && !p.hurt) {
      e.cd = 27;
      if (p.guard) emit(g, p, 3, a + Math.PI);
      else {
        p.hp = Math.max(0, p.hp - e.dmg);
        p.hurt = 15;
        emit(g, p, "hit", a, e.dmg);
      }
    }
  }
}
