import { move, dress, character } from "./character.js";
import { night, draw, aim } from "./art.js";
const $ = (id) => document.getElementById(id);
let s,
  ws,
  seq = 0,
  angle = 0,
  last = 0,
  lastInput = "",
  sent = 0,
  fx = [],
  watch = 0,
  announcement = 0,
  notice = 0;
const keys = new Set(),
  mouse = { x: 0.5, y: 0.5 };
let animation = 0,
  pendingLook,
  lastStyle = -Infinity;
let mode = "login",
  guest = false,
  retry,
  styleTimer,
  leaving = false;
localStorage.removeItem("ticket");
sessionStorage.removeItem("ticket");
night();
window.onresize = () => {
  if (!s?.map) night();
};
function panel(title, text, prefs = false) {
  $("heading").textContent = title;
  $("detail").textContent = text;
  $("exit").hidden = !prefs;
  $("exit").textContent = guest ? "Leave game" : "Log out";
  $("badge").hidden = title !== "Inventory";
  if (title === "Inventory") badgeState();
  $("prefs").hidden = !prefs;
  $("panel").showModal();
  keys.clear();
}
$("close").onclick = () => $("panel").close();
$("rules").onclick = () =>
  panel(
    "How to play",
    "Two players start a countdown. Move with WASD or arrows and aim with the mouse. Click to attack. Right-click as Murderer to prepare for 0.5 seconds and throw. Throw cooldown is 1 second.\n\nInnocent · Stay alive and help stop the Murderer. Walk over a dropped gun to take it.\n\nSheriff · Unlimited shots. Reload takes 2 seconds. Shooting an Innocent eliminates you both.\n\nMurderer · Get close and strike. Win by eliminating the town or surviving until time runs out.\n\nWalk over gold to collect it. Walls block attacks.",
  );
$("settings").onclick = () =>
  panel("Settings", "WASD / arrows to move · Click to attack", true);
$("items").onclick = () =>
  s?.map &&
  panel(
    "Inventory",
    s.people[s.id].name +
      "\n\nGold held · " +
      s.own.balance +
      "\nThis round · " +
      s.own.earned +
      "\nEquipment · " +
      weapon(),
  );
$("watch").onclick = () => watch++;
for (const id of ["names", "effects"]) {
  $(id).checked = localStorage[id] !== "off";
  $(id).onchange = () => (localStorage[id] = $(id).checked ? "on" : "off");
}

function badgeState() {
  const owned = s.people[s.id].badge;
  $("badge").disabled = owned || s.own.balance < 5;
  $("badge").textContent = owned
    ? "★ Gold star owned"
    : "Buy gold name star · 5 coins";
}
$("badge").onclick = () => {
  if (ws?.readyState === 1) ws.send(JSON.stringify({ buy: "star" }));
};
const preview = $("preview").getContext("2d");
function previewLook() {
  const me = s.people[s.id];
  preview.clearRect(0, 0, 54, 60);
  preview.save();
  preview.translate(27, 33);
  character(
    preview,
    { shirt: me.shirt, pants: me.pants, angle: Math.PI / 2 },
    0,
  );
  preview.restore();
}
$("outfit").onclick = () => {
  if (!s?.map) return;
  const me = s.people[s.id];
  $("shirt").value = me.shirt;
  $("pants").value = me.pants;
  $("styleNote").textContent = guest
    ? "Guest outfit · this visit only"
    : "Changes save to your account";
  keys.clear();
  previewLook();
  $("closet").showModal();
};
for (const id of ["shirt", "pants"])
  $(id).oninput = () => {
    const look = $("shirt").value.slice(1) + $("pants").value.slice(1);
    dress(s.people[s.id], look);
    previewLook();
    pendingLook = look;
    clearTimeout(styleTimer);
    styleTimer = setTimeout(sendStyle, 180);
  };
function sendStyle() {
  clearTimeout(styleTimer);
  if (!pendingLook || ws?.readyState !== 1) return;
  const elapsed = performance.now() - lastStyle;
  if (elapsed < 150) {
    styleTimer = setTimeout(sendStyle, 150 - elapsed);
    return;
  }
  ws.send(JSON.stringify({ look: pendingLook }));
  lastStyle = performance.now();
  pendingLook = null;
}
$("closet").onclose = sendStyle;
window.addEventListener("pagehide", sendStyle);
$("done").onclick = () => $("closet").close();
async function request(action, body = {}) {
  const res = await fetch("/account/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Request failed");
  return data;
}
function tab(action) {
  mode = action;
  $("error").textContent = "";
  for (const v of ["login", "register"])
    $(v).setAttribute("aria-pressed", String(v === mode));
  $("password").autocomplete =
    mode === "login" ? "current-password" : "new-password";
  $("enter").textContent = mode === "login" ? "Log in  →" : "Create account  →";
  $("resume").hidden = true;
  $("credentials").hidden = false;
}
for (const action of ["login", "register"])
  $(action).onclick = () => tab(action);
function busy(value) {
  for (const b of $("entry").querySelectorAll("button")) b.disabled = value;
}
function start(asGuest, success) {
  guest = asGuest;
  leaving = false;
  busy(false);
  $("home").hidden = true;
  $("hud").hidden = false;
  $("world").className = "live";
  $("save").textContent = "";
  if (success) {
    $("feed").textContent = success;
    notice = performance.now() + 2500;
  }
  connect();
}
$("entry").onsubmit = async (e) => {
  e.preventDefault();
  busy(true);
  const password = $("password").value;
  $("password").value = "";
  $("error").textContent = "Working…";
  try {
    await request(mode, { username: $("name").value, password });
    start(false, mode === "login" ? "Signed in" : "Account created");
  } catch (error) {
    $("error").textContent = error.message;
    busy(false);
  }
};
$("guest").onclick = () => start(true, "Guest session");
$("resume").onclick = () => start(false, "Welcome back");
async function restore() {
  try {
    if (
      (await request("session")).signedIn &&
      !$("home").hidden &&
      !$("name").value &&
      !$("password").value &&
      mode === "login"
    ) {
      $("resume").hidden = false;
      $("credentials").hidden = true;
    }
  } catch {}
}
restore();
function reset() {
  s = null;
  keys.clear();
  fx.length = 0;
  clearTimeout(styleTimer);
  pendingLook = null;
  cancelAnimationFrame(animation);
  animation = 0;
  $("panel").close();
  $("closet").close();
  for (const id of ["feed", "room", "role", "clock", "save", "gold"])
    $(id).textContent = "";
  $("watch").hidden = true;
}
function home(message) {
  clearTimeout(retry);
  reset();
  $("hud").hidden = true;
  $("home").hidden = false;
  $("world").className = "";
  night();
  tab("login");
  $("error").textContent = message;
  restore();
}
$("exit").onclick = async () => {
  leaving = true;
  clearTimeout(retry);
  sendStyle();
  ws.onclose = null;
  ws.close();
  reset();
  if (!guest) {
    try {
      await request("logout");
    } catch {
      return home("Logout failed. Reconnect and try again.");
    }
  }
  home(guest ? "Guest session ended." : "Signed out.");
};
function connect() {
  $("banner").textContent = "Connecting…";
  ws = new WebSocket(location.origin.replace(/^http/, "ws") + "/play");
  ws.onopen = () => ws.send(JSON.stringify({ guest }));
  ws.onclose = (e) => {
    if (leaving) return;
    if (e.code === 4001) return home("Session ended. Please log in again.");
    reset();
    $("banner").textContent = "Reconnecting…";
    retry = setTimeout(connect, 1800);
  };
  ws.onmessage = ({ data }) => {
    if (leaving) return;
    const m = JSON.parse(data);
    if (m.error) {
      ws.onclose = null;
      home(m.error);
      return;
    }
    if (m.saving !== undefined) {
      $("save").textContent = m.saving ? "Save delayed · retrying…" : "";
      return;
    }
    if (m.id) {
      s = { ...m, people: {}, tick: 0 };
      return;
    }
    if (m.own) m.own.offset = performance.now() - m.own.now;
    if (!s || m.tick <= s.tick) return;
    const { actors = [], events = [], styles, ...delta } = m;
    const reset = m.map && m.map.name !== s.map?.name;
    if (reset) {
      fx = [];
      watch = 0;
      keys.clear();
      announcement = performance.now() + 2800;
    }
    Object.assign(s, delta);
    if (!animation) animation = requestAnimationFrame(frame);
    for (const a of actors) {
      let p = s.people[a.id];
      if (!p) {
        p = s.people[a.id] = {};
        dress(p);
      }
      if (reset || p.x === undefined) {
        p.x = a.x;
        p.y = a.y;
        p.walk = false;
        p.step = 0;
      }
      if (a.name) p.name = a.name;
      p.angle = a.angle;
      p.alive = a.alive;
      p.tx = a.x;
      p.ty = a.y;
    }
    if (styles)
      for (const id in styles) {
        const p = s.people[id];
        if (p) {
          if (id !== s.id || !pendingLook) dress(p, styles[id]);
          p.badge = styles[id].length === 13;
        }
      }
    if (m.ids)
      for (const id in s.people) if (!s.ids.includes(id)) delete s.people[id];
    for (const e of events) {
      if (e.kind === "throw") fx = fx.filter((q) => q.kind !== "prepare");
      if (e.kind === "land") {
        fx = fx.filter((q) => q.kind !== "throw" || q.id !== e.id);
        continue;
      }
      fx.push({ ...e, t: performance.now() });
      if (e.kind === "out") {
        $("feed").textContent = e.name + " was eliminated";
        notice = performance.now() + 2300;
      }
    }
    if (m.own || m.ids || m.phase || m.time !== undefined || reset) update();
    if ($("panel").open && !$("badge").hidden && (styles || m.own)) {
      badgeState();
      $("detail").textContent =
        s.people[s.id].name + " · " + s.own.balance + " gold\n" + weapon();
    }
  };
}
function weapon() {
  const now = performance.now() - s.own.offset;
  if (now >= s.own.reload && now >= s.own.prep && now >= s.own.throwReady)
    return equipment();
  for (const [end, label] of [
    [s.own.reload, "Reloading"],
    [s.own.prep, "Preparing"],
    [s.own.throwReady, "Throw cooldown"],
  ]) {
    if (end > now)
      return (
        label + " · " + (Math.ceil((end - now) / 100) / 10).toFixed(1) + "s"
      );
  }
  return equipment();
}
function equipment() {
  return s.own.armed
    ? "Revolver · ∞"
    : s.own.role === "Murderer"
      ? "Knife · LMB swing / RMB throw"
      : "Unarmed";
}
function update() {
  const me = s.people[s.id],
    playing = s.phase === "Playing";
  $("room").textContent =
    s.map.name +
    " · " +
    s.room.slice(0, 5).toUpperCase() +
    "\n" +
    s.ids.length +
    " / " +
    s.cap +
    " players";
  $("clock").textContent =
    s.phase === "Lobby"
      ? "Waiting for " + (2 - s.ids.length) + " more"
      : s.phase +
        " · " +
        Math.floor(s.time / 60) +
        ":" +
        String(s.time % 60).padStart(2, "0");
  $("gold").textContent = "● " + s.own.balance;
  $("watch").hidden = me.alive || !playing;
  $("role").textContent =
    me.name + " · " + (s.own.role || "Lobby") + "\n" + weapon();
  $("banner").textContent = "";
  if (s.result) {
    const won =
      (s.own.role === "Murderer") === (s.result.winner === "Murderer");
    $("banner").textContent =
      (won ? "VICTORY" : "DEFEAT") +
      "\n" +
      s.result.winner +
      " wins\n" +
      s.result.reason +
      "\n+" +
      s.own.earned +
      " gold";
  } else if (playing && me.alive && performance.now() < announcement) {
    $("banner").textContent =
      s.own.role +
      "\n" +
      {
        Murderer: "Left click · Swing / Right click · Throw",
        Sheriff: "Identify the Murderer",
        Innocent: "Stay alive. Find the gun.",
      }[s.own.role];
  }
}
function input(fire = false, throwing = false) {
  if (!s?.map || !s.people[s.id].alive || s.result || ws.readyState !== 1)
    return;
  const down = (a, b) => Number(keys.has(a) || keys.has(b));
  const dx = down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"),
    dy = down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp");
  const now = performance.now(),
    value = [dx, dy, angle.toFixed(2), s.round].join();
  if (
    !fire &&
    (now - sent < 33 ||
      (value === lastInput && ((!dx && !dy) || now - sent < 450)))
  )
    return;
  ws.send(
    JSON.stringify({
      seq: ++seq,
      round: s.round,
      dx,
      dy,
      angle,
      fire,
      throwing,
    }),
  );
  lastInput = value;
  sent = now;
}
window.onkeydown = (e) => {
  if (s && !$("panel").open && !$("closet").open) keys.add(e.code);
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => keys.clear();
window.onpointermove = (e) => {
  mouse.x = e.clientX / innerWidth;
  mouse.y = e.clientY / innerHeight;
};
$("world").oncontextmenu = (e) => e.preventDefault();
$("world").onpointerdown = (e) => {
  if (
    (e.button === 0 || e.button === 2) &&
    s?.phase === "Playing" &&
    s.people[s.id].alive
  ) {
    window.onpointermove(e);
    angle = aim(mouse);
    input(true, e.button === 2);
  }
};
function render(t) {
  const dt = Math.max(0, t - last);
  last = t;
  if (!s?.map) return;
  if (notice && t > notice) {
    notice = 0;
    $("feed").textContent = "";
  }
  if (t > announcement && announcement) {
    announcement = 0;
    update();
  }
  const me = s.people[s.id];
  let focus = me;
  const slow = 1 - Math.exp(-dt / 68),
    fast = 1 - Math.exp(-dt / 26);
  for (const id of s.ids) move(s.people[id], id === s.id ? fast : slow);
  if (!me.alive) {
    const live = s.ids.filter((id) => s.people[id].alive);
    focus = s.people[live[watch % live.length]] || me;
    const status = "Spectating · " + focus.name;
    if (!s.result && $("role").textContent !== status)
      $("role").textContent = status;
  }
  if (me.alive && s.phase === "Playing") {
    const status = me.name + " · " + s.own.role + "\n" + weapon();
    if ($("role").textContent !== status) $("role").textContent = status;
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    const e = fx[i];
    if (
      t - e.t >=
        (e.kind === "throw" ? 750 : e.kind === "prepare" ? 600 : 440) ||
      (e.kind === "prepare" && s.result)
    )
      fx.splice(i, 1);
  }
  angle = draw(
    s,
    focus,
    t,
    dt,
    fx,
    $("names").checked,
    $("effects").checked,
    mouse,
  );
}
function frame(t) {
  render(t);
  input();
  animation = requestAnimationFrame(frame);
}
