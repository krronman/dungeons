import {
  tiers,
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
import { events } from "./effects.js";
const main = document.querySelector("main"),
  hud = document.querySelector("aside"),
  output = document.querySelector("output");
const images = icons.map((c) => '<img src="' + c.toDataURL() + '">');
const errors = {
  full: "방이 가득 찼습니다",
  invalid: "방 번호를 확인하세요",
  running: "이미 시작한 방입니다",
};
const key = "moon.v1";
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
      view = "";
      picked = -1;
      keys.clear();
      mouse.fire = false;
    }
    g = { ...g, ...m };
    if (m.layout) [g.rooms, g.paths] = m.layout;
    if (m.own) {
      let [gold, book, slots, equipment, used] = m.own;
      Object.assign(g, { slots, equipment, used });
      const data = JSON.stringify({ gold, book });
      if (data !== JSON.stringify(save)) {
        save = { gold, book };
        try {
          localStorage.setItem(key, data);
        } catch {
          notice("저장 공간을 확인하세요");
        }
      }
    }
    p = g.actors.find((a) => a.id === g.id);
    if (m.fx) events(m.fx);
    ui();
  };
}
function slot(item, i) {
  let selected = picked === i || (picked < 0 && p.slot === i);
  return button(
    "slot-" + i,
    (i < 5 ? i + 1 + " " : "") +
      (item
        ? images[item.id] +
          '<br><span style="color:' +
          colors[item.t] +
          '">' +
          weapons[item.id].name +
          "</span>"
        : "—"),
    selected ? "selected" : "",
  );
}
const row = (a, b) =>
  '<div class="row">' +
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
        button("book", "무기 도감 · 변경") +
        "<p>이동 ㅣ 방향키 또는 ㅈ · ㅁ · ㄴ · ㅇ<br>공격 ㅣ 마우스 왼쪽　 장비 ㅣ 1~5　 가방 ㅣ ㄷ　 상호작용 ㅣ ㄹ<br>모든 전투를 마치고 시작 방의 계단으로 돌아오세요.</p>" +
        (host
          ? button("start", "원정 시작", "primary")
          : "방장이 시작하기를 기다리는 중") +
        " " +
        button("exit", "나가기"),
    );
    if (view === "book")
      html = panel(
        "<h2>무기 도감　" +
          Object.keys(save.book).length +
          ' / 30</h2><p>발견한 최고 등급입니다. 시작 장비는 일반 등급입니다.</p><div class="grid">' +
          weapons
            .map((w) => {
              let t = save.book[w.id];
              return t == null
                ? "<button disabled>" + categories[w.k] + " · 미발견</button>"
                : button(
                    "choose-" + w.id,
                    images[w.id] +
                      w.name +
                      "<br>" +
                      categories[w.k] +
                      " · " +
                      tiers[t],
                    p.start === w.id ? "selected" : "",
                  );
            })
            .join("") +
          "</div><hr>" +
          cancel(),
      );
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
      " / 100" +
      (p.buff ? "　공격 +" + p.buff : "") +
      '<i style="width:' +
      p.hp +
      '%"></i>' +
      (boss
        ? region(g.floor)[3]
        : g.foes.length
          ? "남은 적 " + g.foes.length
          : ready()
            ? "계단으로 귀환"
            : "붉은 방을 정리하세요") +
      '</div><div class="bar">' +
      row(0, 5) +
      '</div><div class="guide">가방 ㄷ　상호작용 ㄹ</div>';
    if (view === "room" && !r) view = "";
    if (!p.hp) {
      view = "";
      bar +=
        '<div class="prompt">쓰러짐 · 동료가 방을 정리하면 부활합니다</div>';
    } else if (
      r &&
      (!["fight", "boss", "start"].includes(r.type) ||
        (r.type === "start" && ready()))
    )
      bar +=
        '<div class="prompt">' +
        button("use", r.type === "start" ? "다음 층으로" : rooms[r.type]) +
        "</div>";
    if (view === "bag") {
      let item = g.slots[picked < 0 ? p.slot : picked],
        w = item && weapons[item.id];
      html = panel(
        "<h2>소지품　" +
          money +
          "</h2><h3>장비</h3><p>투구 ◇　갑옷 ◇　신발 ◇　보조 ◇</p><h3>가방</h3>" +
          row(5, 10) +
          "<h3>빠른 장비</h3>" +
          row(0, 5) +
          "<p>" +
          label(item) +
          (w
            ? "　" +
              categories[w.k] +
              "　공격력 " +
              Math.round((w.power + p.buff) * (1 + 0.25 * item.t)) +
              "　사거리 " +
              w.reach
            : "") +
          "</p><p>두 칸을 차례로 눌러 교환하세요.</p>" +
          cancel() +
          " " +
          (picked >= 0 && item ? button("discard", "선택한 무기 버리기") : ""),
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
              ? button("take-0", "현재 무기 한 등급 강화 · 금화 8")
              : r.offers
                  .map((s, i) =>
                    s
                      ? button(
                          "take-" + i,
                          images[s.id] +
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
        "　도감 " +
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
    previous = html;
  }
  if (bar !== lastHud) {
    hud.innerHTML = bar;
    lastHud = bar;
  }
}
function nearSafe() {
  return g.rooms && near();
}
function use() {
  let r = near();
  if (!r) return;
  if (r.type === "start") {
    if (ready()) send("next");
  } else if (!["boss", "fight"].includes(r.type)) view = "room";
  ui();
}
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
    case "book":
      view = "book";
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
        send("swap", picked, i);
        picked = -1;
      }
      break;
    case "discard":
      if (g.slots.filter(Boolean).length < 2)
        notice("마지막 무기는 버릴 수 없습니다");
      else send(op, picked);
      picked = -1;
      break;
    case "take": {
      let r = near(),
        s = r.offers[i];
      if (s && !g.slots.includes(null)) notice("가방을 비워 주세요");
      else if ((s?.cost ?? (r.type === "forge" ? 8 : 0)) > save.gold)
        notice("금화가 부족합니다");
      else if (r.type === "forge" && (!p.item || p.item.t === 5))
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
function input() {
  if (g?.phase !== "play") return;
  const down = (a, b) => Number(!view && (keys.has(a) || keys.has(b)));
  send({
    op: "input",
    x: down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"),
    y: down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp"),
    a: aim(mouse.x, mouse.y, p),
    fire: !view && mouse.fire,
  });
}
window.onkeydown = (e) => {
  if (g?.phase !== "play" || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.code;
  if (!/^(Arrow(Left|Right|Up|Down)|Key[WASDEF]|Digit[1-5]|Escape)$/.test(k))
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
