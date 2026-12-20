import { items, categories } from "./catalog.js";
import { previewItem } from "./weapons.js";
const $ = (id) => document.getElementById(id);
const dialog = $("loadout");
let tab = "knife",
  shopping = false;
const pictures = {
  ghost: [
    "...cccc...",
    "..cwwwwc..",
    ".cwwwwwwc.",
    ".cwbwwbwc.",
    ".cwbwwbwc.",
    ".cwwwwwwc.",
    ".cwwwwwwc.",
    ".cwwwwwwc.",
    ".cwccccwc.",
    ".c..cc..c.",
  ],
  magnet: [
    ".ww....ww.",
    ".ww....ww.",
    ".rr....cc.",
    ".rr....cc.",
    ".rr....cc.",
    ".rr....cc.",
    ".rr....cc.",
    "..rr..cc..",
    "...rccc...",
    "..........",
  ],
  arc: [
    "..c.......",
    "...wc.....",
    "....wc....",
    ".....wc...",
    ".....wwc..",
    ".....wwc..",
    "....wwc...",
    "...wwc....",
    "..wc......",
    ".c........",
  ],
  sparks: [
    ".......c..",
    "..c.......",
    ".....w..c.",
    ".....w....",
    "...wwwww..",
    ".....w....",
    ".c...w....",
    ".......c..",
    "...c......",
    "..........",
  ],
};
function icon(id) {
  const canvas = document.createElement("canvas");
  const art = pictures[id];
  canvas.width = art ? 12 : 42;
  canvas.height = art ? 12 : 30;
  const c = canvas.getContext("2d");
  if (!art) previewItem(c, id);
  else
    art.forEach((line, y) =>
      [...line].forEach((cell, x) => {
        if (cell === ".") {
          return;
        }
        c.fillStyle = {
          c: "#72cfff",
          r: "#ff716f",
          w: "#ffefc7",
          b: "#161932",
        }[cell];
        c.fillRect(x + 1, y + 1, 1, 1);
      }),
    );
  return canvas;
}
export function inventory(current, send, clear) {
  const tabs = $("categories");
  for (const [slot, title] of Object.entries(categories)) {
    const b = document.createElement("button");
    b.textContent = title;
    b.dataset.slot = slot;
    b.role = "tab";
    b.onclick = () => {
      tab = slot;
      $("receipt").textContent = "";
      render();
    };
    tabs.append(b);
  }
  function open(shop) {
    if (!current()?.bag) return;
    clear();
    shopping = shop;
    $("receipt").textContent = "";
    dialog.showModal();
    render();
  }
  $("shop").onclick = () => open(true);
  $("items").onclick = () => open(false);
  $("dismiss").onclick = () => dialog.close();
  function render(message) {
    if (!dialog.open) return;
    const s = current();
    if (!s || s.phase === "Playing") {
      dialog.close();
      return;
    }
    if (message) $("receipt").textContent = message;
    $("bagTitle").textContent = shopping ? "Skill shop" : "Inventory";
    $("purse").textContent =
      "● " + s.own.balance.toLocaleString("en-US") + " gold";
    tabs.hidden = shopping;
    for (const b of tabs.children)
      b.setAttribute("aria-selected", String(b.dataset.slot === tab));
    const list = $("goods");
    list.replaceChildren();
    for (const [id, item] of Object.entries(items)) {
      if (shopping ? !item.price : item.slot !== tab) continue;
      const owned = s.bag.owned.includes(id),
        equipped = s.bag.equipped[item.slot] === id;
      const card = document.createElement("article"),
        body = document.createElement("div"),
        title = document.createElement("h3"),
        desc = document.createElement("p"),
        action = document.createElement("button"),
        label = document.createElement("small");
      title.textContent = item.name;
      desc.textContent = item.text;
      label.textContent = item.price
        ? (id === "ghost" ? "MURDERER · ACTIVE" : "INNOCENT · PASSIVE") +
          "  /  " +
          item.price.toLocaleString("en-US") +
          " GOLD"
        : "STARTER";
      body.append(label, title, desc);
      if (shopping) {
        action.textContent = owned
          ? "✓ Owned"
          : s.own.balance < item.price
            ? "Need " + (item.price - s.own.balance)
            : "Purchase";
        action.disabled = owned || s.own.balance < item.price;
      } else {
        const fixed = equipped && ["knife", "gun"].includes(tab);
        action.textContent = !owned
          ? "View shop"
          : fixed
            ? "✓ Equipped"
            : equipped
              ? "Unequip"
              : "Equip";
        action.disabled = fixed;
        if (equipped) label.textContent += " · EQUIPPED";
      }
      action.onclick = () => {
        if (!shopping && !owned) {
          shopping = true;
          render();
          return;
        }
        action.disabled = true;
        send({ [shopping ? "buy" : equipped ? "unequip" : "equip"]: id });
      };
      card.append(icon(id), body, action);
      list.append(card);
    }
  }
  return render;
}
