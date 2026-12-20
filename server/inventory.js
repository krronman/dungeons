import { items, starter } from "../mystery/catalog.js";

export function readInventory(value) {
  if (value === null) return starter();
  const bag = JSON.parse(value);
  if (
    !Array.isArray(bag?.owned) ||
    !bag.equipped ||
    Array.isArray(bag.equipped) ||
    typeof bag.equipped !== "object" ||
    bag.owned.some(
      (id) => typeof id !== "string" || !Object.hasOwn(items, id),
    ) ||
    Object.entries(bag.equipped).some(
      ([slot, id]) => !bag.owned.includes(id) || items[id].slot !== slot,
    )
  )
    throw Error("Invalid inventory");
  return bag;
}

// Replace, never mutate, the last synchronized inventory.
export function change(p, action, id) {
  if (typeof id !== "string" || !Object.hasOwn(items, id))
    return "Unknown item.";
  const { owned, equipped } = p.bag;
  const { name, slot, price } = items[id];
  if (action === "buy") {
    if (!price || owned.includes(id)) return "Already owned.";
    if (!Number.isSafeInteger(p.balance) || p.balance < price)
      return "Not enough gold.";
    p.bag = { owned: [...owned, id], equipped };
    p.balance -= price;
  } else {
    if (!owned.includes(id)) return "You do not own this item.";
    const next = { ...equipped };
    if (action === "equip") next[slot] = id;
    else if (
      action === "unequip" &&
      next[slot] === id &&
      !["knife", "gun"].includes(slot)
    )
      delete next[slot];
    else return "Invalid selection.";
    p.bag = { owned, equipped: next };
    p.checkedCoins = null;
  }
  p.reward?.();
  return (
    name +
    { buy: " purchased.", equip: " equipped.", unequip: " unequipped." }[action]
  );
}
export function has(p, id) {
  return p.bag?.equipped[items[id].slot] === id && p.bag.owned.includes(id);
}
