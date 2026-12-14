import { upgradeCost, stamina } from "./public/data.js";
export function reset(p, id = 0) {
  p.common ??= [0];
  Object.assign(p, {
    energy: stamina.max,
    tired: false,
    slots: [{ id, t: 0, upgrades: 0 }, ...Array(9).fill(null)],
    equipment: Array(4).fill(null),
    slot: 0,
    hp: 100,
    buff: 0,
    guard: 0,
    cd: 0,
    cast: null,
    used: [],
    hurt: 0,
    x: 0,
    y: 0,
    a: 0,
  });
}
export const valid = (n, max) => Number.isInteger(n) && n >= 0 && n < max;
export function inventory(p, msg, r) {
  const { i, j, op } = msg,
    s = p.slots;
  if (p.cast) return;
  if (op === "slot" && valid(i, 5)) p.slot = i;
  if (op === "swap" && valid(i, 10) && valid(j, 10))
    [s[i], s[j]] = [s[j], s[i]];
  if (op === "discard" && valid(i, 10) && s.filter(Boolean).length > 1)
    s[i] = null;
  if (op !== "take" || !r) return;
  if (r.type === "buff" && !p.used.includes(r.type)) {
    p.used.push(r.type);
    p.buff += 3;
    return;
  }
  if (
    r.type === "forge" &&
    s[p.slot] &&
    s[p.slot].t < 5 &&
    p.gold >= upgradeCost(s[p.slot])
  ) {
    p.gold -= upgradeCost(s[p.slot]);
    s[p.slot].upgrades = (s[p.slot].upgrades ?? 0) + 1;
    const item = s[p.slot];
    item.t++;
    p.book[item.id] = Math.max(item.t, p.book[item.id]);
    return;
  }
  if (!valid(i, r.offers.length)) return;
  const item = r.offers[i],
    index = s.indexOf(null);
  if (!item || item.cost > p.gold || index < 0) return;
  p.gold -= item.cost;
  s[index] = { id: item.id, t: item.t, upgrades: 0 };
  if (item.t === 0 && !p.common.includes(item.id)) p.common.push(item.id);
  r.offers[i] = null;
  p.book[item.id] = Math.max(item.t, p.book[item.id] ?? 0);
}
