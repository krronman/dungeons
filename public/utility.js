export const maxHP = 200;
export const utilities = {
  potion: {
    name: "체력 물약",
    t: 1,
    limit: 8,
    heal: 150,
    description: "체력 150 회복",
  },
  chair: {
    name: "의자",
    t: 2,
    limit: 1,
    damage: 300,
    pierce: Infinity,
    description: "세 칸 관통 · 피해 300",
  },
  shuriken: {
    name: "수리검",
    t: 2,
    limit: 8,
    damage: 100,
    pierce: 1,
    description: "세 칸 단일 대상 · 피해 100",
  },
};
const kinds = Object.keys(utilities);
export function utilityDrop(random = Math.random) {
  const util = kinds[Math.floor(random() * kinds.length)];
  return { util, t: utilities[util].t, count: 1 };
}
export function accepts(i, item) {
  return (
    Number.isInteger(i) &&
    i >= 0 &&
    i < 9 &&
    (!item || i >= 4 || i >= 2 === !!item.util)
  );
}
export function canTransfer(slots, i, j) {
  return accepts(i, slots[j]) && accepts(j, slots[i]);
}
export function destination(slots, item) {
  if (item.util) {
    const index = slots.findIndex(
      (s) => s?.util === item.util && s.count < utilities[item.util].limit,
    );
    if (index >= 0) return index;
  }
  return slots.findIndex((s, i) => !s && accepts(i, item));
}
export function transfer(slots, i, j) {
  if (i === j || !canTransfer(slots, i, j)) return;
  const a = slots[i],
    b = slots[j];
  if (a?.util && a.util === b?.util) {
    const n = Math.min(a.count, utilities[a.util].limit - b.count);
    if (n) {
      b.count += n;
      a.count -= n;
      if (!a.count) slots[i] = null;
      return;
    }
  }
  [slots[i], slots[j]] = [b, a];
}
