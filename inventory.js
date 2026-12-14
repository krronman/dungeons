import { upgradeCost, stamina } from "./public/data.js";
import { destination, transfer, maxHP } from "./public/utility.js";
export function reset(p, id = 0) {
  p.common ??= [0];
  Object.assign(p, {
    energy: stamina.max,
    tired: false,
    slots: [{ id, t: 0 }, ...Array(8).fill(null)],
    equipment: Array(4).fill(null),
    slot: 0,
    hp: maxHP,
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
  if (op === "slot" && valid(i, 4)) p.slot = i;
  if (op === "swap" && valid(i, s.length) && valid(j, s.length))
    transfer(s, i, j);
  if (
    op === "discard" &&
    valid(i, s.length) &&
    (s[i]?.util || s.filter((item) => item && !item.util).length > 1)
  )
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
    !s[p.slot].util &&
    s[p.slot].t < 5 &&
    p.gold >= upgradeCost(s[p.slot])
  ) {
    p.gold -= upgradeCost(s[p.slot]);

    const item = s[p.slot];
    item.t++;
    p.book[item.id] = Math.max(item.t, p.book[item.id]);
    return;
  }
  if (!valid(i, r.offers.length)) return;
  const item = r.offers[i];
  if (!item) return;
  const index = destination(s, item);
  if (!item || item.cost > p.gold || index < 0) return;
  p.gold -= item.cost;
  r.offers[i] = null;
  if (item.util) {
    if (s[index]) s[index].count++;
    else s[index] = { util: item.util, t: item.t, count: 1 };
    return;
  }
  s[index] = { id: item.id, t: item.t };
  if (item.t === 0 && !p.common.includes(item.id)) p.common.push(item.id);
  p.book[item.id] = Math.max(item.t, p.book[item.id] ?? 0);
}
