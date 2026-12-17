import { night, draw } from "./art.js";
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
$("name").value = localStorage.alias || "";
night();
window.onresize = () => {
  if (!s?.map) night();
};
function panel(title, text, prefs = false) {
  $("heading").textContent = title;
  $("detail").textContent = text;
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
$("entry").onsubmit = (e) => {
  e.preventDefault();
  $("error").textContent = "";
  localStorage.alias = $("name").value.trim();
  $("home").hidden = true;
  $("hud").hidden = false;
  $("world").className = "live";
  connect();
};
function connect() {
  $("banner").textContent = "Connecting…";
  ws = new WebSocket(location.origin.replace(/^http/, "ws") + "/play");
  const alias = $("name").value;
  ws.onopen = () =>
    ws.send(
      JSON.stringify({
        name: alias,
        token: sessionStorage.ticket || localStorage.ticket,
      }),
    );
  ws.onclose = () => {
    if (s?.map) sessionStorage.ticket = s.token;
    s = null;
    keys.clear();
    fx = [];
    $("banner").textContent = "Reconnecting…";
    setTimeout(connect, 1800);
  };
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.error) {
      ws.onclose = null;
      s = null;
      $("hud").hidden = true;
      $("home").hidden = false;
      $("world").className = "";
      night();
      $("error").textContent = m.error;
      $("name").focus();
      return;
    }
    if (m.own) m.own.offset = performance.now() - m.own.now;
    if (m.token) {
      sessionStorage.ticket = m.token;
      localStorage.ticket ??= m.token;
      s = { ...m, people: {}, tick: 0 };
      return;
    }
    if (!s || m.tick <= s.tick) return;
    const { actors = [], events = [], ...delta } = m;
    const reset = m.map && m.map.name !== s.map?.name;
    if (reset) {
      s.people = {};
      fx = [];
      watch = 0;
      keys.clear();
      announcement = performance.now() + 2800;
    }
    Object.assign(s, delta);
    for (const a of actors) {
      const p = (s.people[a.id] ??= { x: a.x, y: a.y });
      Object.assign(p, {
        name: a.name,
        angle: a.angle,
        alive: a.alive,
        tx: a.x,
        ty: a.y,
      });
    }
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
    update();
  };
}
function weapon() {
  const now = performance.now() - s.own.offset;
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
  if (s && !$("panel").open) keys.add(e.code);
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
    render(performance.now());
    input(true, e.button === 2);
  }
};
function render(t) {
  const dt = Math.max(0, t - last);
  last = t;
  if (!s?.map) return;
  if (t > notice) $("feed").textContent = "";
  if (t > announcement && announcement) {
    announcement = 0;
    update();
  }
  const me = s.people[s.id],
    live = s.ids.map((id) => s.people[id]).filter((p) => p.alive);
  for (const p of Object.values(s.people)) {
    p.walk = Math.hypot(p.tx - p.x, p.ty - p.y) > 0.6;
    const factor = 1 - Math.exp(-dt / (p === me ? 26 : 68));
    p.x += (p.tx - p.x) * factor;
    p.y += (p.ty - p.y) * factor;
  }
  const focus = me.alive ? me : live[watch % live.length] || me;
  if (!me.alive && !s.result)
    $("role").textContent = "Spectating · " + focus.name;
  if (me.alive && s.phase === "Playing") {
    const status = me.name + " · " + s.own.role + "\n" + weapon();
    if ($("role").textContent !== status) $("role").textContent = status;
  }
  fx = fx.filter((e) =>
    e.kind === "prepare"
      ? !s.result && t - e.t < 600
      : t - e.t < (e.kind === "throw" ? 750 : 440),
  );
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
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
