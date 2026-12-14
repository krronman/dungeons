import {
  classes,
  categories,
  colors,
  region,
  weapons,
  label,
  rooms,
  dist,
} from "./data.js";
import { icons } from "./art.js";
import { draw, aim } from "./render.js";
import { events, clearEffects } from "./effects.js";
import { motion } from "./motion.js";
const main = document.querySelector("main"),
  hud = document.querySelector("aside"),
  output = document.querySelector("output");
const images = icons.map((c) => '<img src="' + c.toDataURL() + '">');
import { utilities, maxHP, destination } from "./utility.js";
import { utilityIcons } from "./utility-art.js";
const utilityImages = Object.fromEntries(
  Object.entries(utilityIcons).map(([key, c]) => [
    key,
    '<img src="' + c.toDataURL() + '">',
  ]),
);
const picture = (item) =>
  item.util ? utilityImages[item.util] : images[item.id];
const hidden = icons.map((icon) => {
  const mask = document.createElement("canvas");
  mask.width = icon.width;
  mask.height = icon.height;
  const c = mask.getContext("2d");
  c.drawImage(icon, 0, 0);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = "#000";
  c.fillRect(0, 0, mask.width, mask.height);
  return '<img alt="미발견" src="' + mask.toDataURL() + '">';
});
const errors = {
  full: "방이 가득 찼습니다",
  invalid: "방 번호를 확인하세요",
  running: "이미 시작한 방입니다",
};
const key = "moon.v1";
import { upgradeCost, stamina } from "./data.js";
let save = { gold: 0, book: { 0: 0 } };
try {
  Object.assign(save, JSON.parse(localStorage.getItem(key)));
} catch {}
let ws,
  g,
  p,
  view = "",
  picked = -1,
  keys = new Set(),
  mouse = { x: 0, y: 0, fire: false },
  timer;
const button = (action, text, style = "") =>
  '<button class="' +
  style +
  '" data-action="' +
  action +
  '">' +
  text +
  "</button>";
const panel = (s) => "<section>" + s + "</section>";
function notice(s) {
  output.textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => (output.textContent = ""), 2100);
}
function menu() {
  main.innerHTML =
    "<article><small>✦　끝없는 지하 성채　✦</small><h1>달그늘 원정대</h1>" +
    button("solo", "혼자 하기", "primary") +
    button("multi", "함께 하기") +
    "</article>";
}
menu();
function send(op, i, j) {
  if (ws?.readyState === 1)
    ws.send(JSON.stringify(typeof op === "string" ? { op, i, j } : op));
}
function connect(data) {
  if (ws && ws.readyState < 2) return;
  notice("연결 중…");
  ws = new WebSocket(location.origin.replace(/^http/, "ws"));
  ws.onopen = () => send({ ...save, ...data });
  ws.onclose = () => {
    if (g) {
      notice("연결이 끊겼습니다");
      clearEffects();
      motion.reset();
      g = p = null;
      previous = lastHud = "";
      hud.innerHTML = "";
      menu();
    }
  };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.err) {
      notice(errors[m.err]);
      ws.close();
      return;
    }
    if (!g) notice("");
    if (m.phase !== g?.phase || m.floor !== g?.floor) {
      if (g && m.phase !== "play") {
        g.rooms = [];
        g.paths = [];
        g.layout = null;
      }
      view = "";
      clearEffects();
      lastInput = "";
      picked = -1;
      keys.clear();
      mouse.fire = false;
    }
    g = Object.assign(g ?? {}, m);
    if (m.layout) [g.rooms, g.paths] = m.layout;
    if (m.own) {
      let [gold, book, slots, equipment, used, common] = m.own;
      Object.assign(g, { slots, equipment, used });
      const data = JSON.stringify({ gold, book, common });
      if (data !== JSON.stringify(save)) {
        save = { gold, book, common };
        try {
          localStorage.setItem(key, data);
        } catch {
          notice("저장 공간을 확인하세요");
        }
      }
    }
    motion.push(g, performance.now());
    p = g.actors.find((a) => a.id === g.id);
    if (m.fx?.length) events(m.fx);
    const signature = [
      p.hp,
      p.slot,
      p.buff,
      g.foes?.length,
      nearSafe()?.type,
    ].join("/");
    if (g.phase !== "play" || signature !== g.uiKey || m.own || m.layout) {
      g.uiKey = signature;
      ui();
    } else updateEnergy();
  };
}
import { canTransfer } from "./utility.js";
function slot(item, i) {
  let selected = picked === i || (picked < 0 && p.slot === i);
  return button(
    "slot-" + i,
    (i < 4 ? i + 1 + (i < 2 ? " 무기 " : " 도구 ") : "") +
      (item
        ? picture(item) +
          '<br><span style="color:' +
          colors[item.t] +
          '">' +
          (item.util
            ? utilities[item.util].name +
              (utilities[item.util].limit > 1 ? " ×" + item.count : "")
            : weapons[item.id].name) +
          "</span>"
        : "—") +
      (item && !item.util
        ? '<span class="type-mark">' + images[item.id] + "</span>"
        : ""),
    selected ? "selected" : "",
  );
}
const row = (a, b) =>
  (a === 0 ? '<div class="row quick">' : '<div class="row">') +
  g.slots
    .slice(a, b)
    .map((s, i) => slot(s, i + a))
    .join("") +
  "</div>";
const near = () => g.rooms.find((r) => dist(p, r) < 34);
const ready = () =>
  g.rooms.every(
    (r) => !["boss", "fight"].includes(r.type) || r.state === "clear",
  );
const cancel = () => button("close", "닫기");
let previous = "",
  lastHud = "";
function ui() {
  const host = g.actors[0].id === g.id,
    money = "<b>금화 " + save.gold + "</b>",
    r = nearSafe();
  let html = "",
    bar = "";
  if (g.phase === "lobby") {
    html = panel(
      "<h2>원정 준비　" +
        money +
        "</h2>" +
        (g.max > 1
          ? "<h3>방 번호 " +
            g.code +
            "　" +
            g.actors.length +
            " / " +
            g.max +
            "명</h3><p>" +
            g.actors
              .map(
                (a, i) =>
                  (i ? "대원 " + (i + 1) : "방장") +
                  (a.id === p.id ? " (나)" : ""),
              )
              .join("　") +
            "</p>"
          : "") +
        "<label>직업　<select>" +
        classes.map((n) => "<option>" + n + "</option>").join("") +
        "</select></label><hr>시작 장비　" +
        images[p.start] +
        weapons[p.start].name +
        "　" +
        button("select", "시작 무기 선택") +
        "<p>이동 ㅣ 방향키 또는 ㅈ · ㅁ · ㄴ · ㅇ<br>공격 ㅣ 마우스 왼쪽　 장비 ㅣ 1~4　 가방 ㅣ ㄷ　 상호작용 ㅣ ㄹ<br>모든 전투를 마치고 민트색 출구에서 ㄹ 키를 누르세요. 이동 중 시프트 키로 질주합니다.</p>" +
        (host
          ? button("start", "원정 시작", "primary")
          : "방장이 시작하기를 기다리는 중") +
        " " +
        button("exit", "나가기"),
    );
    if (view === "select") {
      html = panel(
        "<h2>시작 무기 선택</h2><p>일반 등급으로 획득한 무기만 선택할 수 있습니다.</p>" +
          '<div class="grid">' +
          weapons
            .map((w) => {
              const t = save.book[w.id],
                available = save.common.includes(w.id);
              let detail =
                (t == null ? hidden[w.id] : images[w.id] + w.name) +
                "<br>" +
                categories[w.k] +
                " · " +
                (available ? "일반" : "잠김");
              return available
                ? button(
                    "choose-" + w.id,
                    detail,
                    p.start === w.id ? "selected" : "",
                  )
                : "<button disabled>" + detail + "</button>";
            })
            .join("") +
          "</div><hr>" +
          cancel(),
      );
    }
  } else if (g.phase === "play") {
    const boss = g.foes.some((e) => e.kind === 3);
    bar =
      '<div class="status">' +
      region(g.floor)[0] +
      "　" +
      g.floor +
      "층　" +
      money +
      "<br>체력 " +
      p.hp +
      " / " +
      maxHP +
      (p.buff ? "　공격 +" + p.buff : "") +
      '<i style="width:' +
      (p.hp * 100) / maxHP +
      '%"></i><div class="energy">기력 <span></span><i></i></div>' +
      (boss
        ? region(g.floor)[3]
        : g.foes.length
          ? "남은 적 " + g.foes.length
          : ready()
            ? "민트색 출구로 이동"
            : "붉은 방을 정리하세요") +
      '</div><div class="bar">' +
      row(0, 4) +
      '</div><div class="guide">가방 ㄷ　상호작용 ㄹ</div>';
    if (view === "room" && !r) view = "";
    if (!p.hp) {
      view = "";
      bar +=
        '<div class="prompt">쓰러짐 · 동료가 방을 정리하면 부활합니다</div>';
    } else if (
      r &&
      (!["fight", "boss", "start", "exit"].includes(r.type) ||
        (r.type === "exit" && ready()))
    )
      bar +=
        '<div class="prompt">' +
        button("use", r.type === "exit" ? "다음 층으로" : rooms[r.type]) +
        "</div>";
    if (view === "bag") {
      let item = g.slots[picked < 0 ? p.slot : picked],
        w = item && weapons[item.id];
      html = panel(
        "<h2>소지품　" +
          money +
          "</h2><h3>장비</h3><p>투구 ◇　갑옷 ◇　신발 ◇　보조 ◇</p><h3>가방</h3>" +
          row(4, 9) +
          "<h3>빠른 장비</h3>" +
          row(0, 4) +
          "<p>" +
          label(item) +
          (item?.util ? " · " + utilities[item.util].description : "") +
          (w
            ? "　" +
              categories[w.k] +
              "　공격력 " +
              Math.round((w.power + p.buff) * (1 + 0.25 * item.t)) +
              "　사거리 " +
              w.reach
            : "") +
          "</p><p>끌거나 두 칸을 눌러 이동하세요. 같은 소모품은 한 칸에 합칩니다.</p>" +
          cancel() +
          " " +
          (picked >= 0 && item ? button("discard", "선택한 칸 비우기") : ""),
      );
    }
    if (view === "room" && r)
      html = panel(
        "<h2>" +
          rooms[r.type] +
          "　" +
          money +
          "</h2>" +
          (r.type === "buff"
            ? g.used.includes("buff")
              ? "축복을 받았습니다"
              : button("take-0", "이번 원정 공격력 +3")
            : r.type === "forge"
              ? button(
                  "take-0",
                  !p.item || p.item.util
                    ? "무기를 선택하세요"
                    : p.item.t === 5
                      ? "최고 등급입니다"
                      : "한 등급 강화 · 금화 " + upgradeCost(p.item),
                )
              : r.offers
                  .map((s, i) =>
                    s
                      ? button(
                          "take-" + i,
                          picture(s) +
                            label(s) +
                            (s.cost ? " · 금화 " + s.cost : " · 받기"),
                        )
                      : "획득 완료　",
                  )
                  .join(" ")) +
          "<hr>" +
          cancel(),
      );
  } else {
    let win = g.phase === "win";
    html = panel(
      "<h2>" +
        (win ? "지역 정복!" : "원정 실패") +
        "</h2><p>" +
        g.floor +
        "층　" +
        money +
        "　발견한 무기 " +
        Object.keys(save.book).length +
        "종</p>" +
        (host
          ? (win ? button("continue", "다음 지역", "primary") : "") +
            " " +
            button("back", "준비실로")
          : "방장의 선택을 기다리는 중") +
        " " +
        button("exit", "나가기"),
    );
  }
  if (html !== previous) {
    main.innerHTML = html;
    if (view === "bag")
      for (const el of main.querySelectorAll('[data-action^="slot-"]')) {
        el.draggable = true;
        const img = el.querySelectorAll("img");
        for (const icon of img) icon.draggable = false;
      }
    previous = html;
  }
  if (bar !== lastHud) {
    hud.innerHTML = bar;
    lastHud = bar;
  }
  updateEnergy();
}
function updateEnergy() {
  const energy = hud.querySelector(".energy");
  if (energy) {
    energy.querySelector("span").textContent =
      Math.ceil(p.energy) + " / " + stamina.max;
    energy.querySelector("i").style.transform =
      "scaleX(" + p.energy / stamina.max + ")";
  }
}
function nearSafe() {
  return g.rooms && near();
}
function use() {
  let r = near();
  if (!r) return;
  if (r.type === "start") return;
  if (r.type === "exit") {
    if (ready()) send("next");
  } else if (!["boss", "fight"].includes(r.type)) view = "room";
  ui();
}
let dragging = -1;
function indexAt(e) {
  const action = e.target.closest('[data-action^="slot-"]')?.dataset.action;
  return action ? Number(action.slice(5)) : -1;
}
function swap(i, j) {
  if (canTransfer(g.slots, i, j)) send("swap", i, j);
  else notice("1·2번은 무기, 3·4번은 도구 전용입니다");
}
main.ondragstart = (e) => {
  dragging = indexAt(e);
  if (view !== "bag" || !g.slots[dragging]) {
    dragging = -1;
    e.preventDefault();
    return;
  }
  e.dataTransfer.setData("text/plain", String(dragging));
};
main.ondragover = (e) => {
  if (dragging >= 0 && indexAt(e) >= 0) e.preventDefault();
};
main.ondrop = (e) => {
  e.preventDefault();
  const dest = indexAt(e);
  if (view === "bag" && dragging >= 0 && dest >= 0) {
    swap(dragging, dest);
    picked = -1;
    ui();
  }
  dragging = -1;
};
main.ondragend = () => {
  dragging = -1;
};
document.onclick = (e) => {
  const action = e.target.closest("button")?.dataset.action;
  if (!action) return;
  const [op, n] = action.split("-"),
    i = Number(n);
  switch (op) {
    case "solo":
      return connect({ op: "create", max: 1 });
    case "multi":
      main.innerHTML = panel(
        '<h2>함께 하기</h2>최대 인원　<select><option value="2">2명</option><option value="3">3명</option><option value="4">4명</option></select> ' +
          button("create", "방 만들기", "primary") +
          '<hr><input inputmode="numeric" maxlength="6" placeholder="방 번호 여섯 자리"> ' +
          button("join", "참가") +
          "<hr>" +
          button("menu", "돌아가기"),
      );
      return;
    case "menu":
      return menu();
    case "create":
      return connect({ op, max: +document.querySelector("select").value });
    case "join":
      return connect({
        op,
        code: document.querySelector("input").value.trim(),
      });
    case "exit":
      return location.reload();
    case "select":
      view = op;
      break;
    case "close":
      view = "";
      picked = -1;
      break;
    case "choose":
      send(op, i);
      view = "";
      break;
    case "slot":
      if (view !== "bag") send(op, i);
      else if (picked < 0) picked = i;
      else {
        swap(picked, i);
        picked = -1;
      }
      break;
    case "discard":
      if (
        !g.slots[picked]?.util &&
        g.slots.filter((s) => s && !s.util).length < 2
      )
        notice("마지막 무기는 버릴 수 없습니다");
      else send(op, picked);
      picked = -1;
      break;
    case "take": {
      let r = near(),
        s = r.offers[i];
      if (s && destination(g.slots, s) < 0) notice("가방을 비워 주세요");
      else if (
        (s?.cost ??
          (r.type === "forge" && p.item && !p.item.util && p.item.t < 5
            ? upgradeCost(p.item)
            : 0)) > save.gold
      )
        notice("금화가 부족합니다");
      else if (r.type === "forge" && (!p.item || p.item.util || p.item.t === 5))
        notice("강화할 무기를 선택하세요");
      else send(op, i);
      break;
    }
    case "use":
      return use();
    default:
      send(op);
  }
  ui();
};
let lastInput = "";
function input() {
  if (g?.phase !== "play") return;
  const down = (a, b) => Number(!view && (keys.has(a) || keys.has(b)));
  const packet = JSON.stringify({
    op: "input",
    sprint: !!down("ShiftLeft", "ShiftRight"),
    x: down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"),
    y: down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp"),
    a: aim(mouse.x, mouse.y),
    fire: !view && mouse.fire,
  });
  if (packet !== lastInput && ws.readyState === 1) {
    ws.send(packet);
    lastInput = packet;
  }
}
window.onkeydown = (e) => {
  if (g?.phase !== "play" || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.code;
  if (
    !/^(Arrow(Left|Right|Up|Down)|Shift(Left|Right)|Key[WASDEF]|Digit[1-4]|Escape)$/.test(
      k,
    )
  )
    return;
  e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  if (k === "KeyE" || k === "Escape") {
    view = k === "Escape" || view === "bag" ? "" : "bag";
    picked = -1;
    mouse.fire = false;
    ui();
  }
  if (k === "KeyF" && !view) use();
  if (k.startsWith("Digit")) send("slot", +k.at(-1) - 1);
  input();
};
window.onkeyup = (e) => {
  if (keys.delete(e.code)) input();
};
window.onblur = () => {
  keys.clear();
  mouse.fire = false;
  input();
};
window.onmousemove = (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
};
document.querySelector("canvas").onmousedown = (e) => {
  if (!e.button) {
    mouse.fire = true;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    input();
  }
};
window.onmouseup = () => {
  mouse.fire = false;
  input();
};
setInterval(input, 1000 / 30);
function loop(t) {
  draw(g, p, t);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
