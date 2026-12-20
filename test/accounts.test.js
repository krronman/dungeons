import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { store } from "./support/account-store.js";
import { Room } from "../server/game.js";
import { character, move, dress } from "../mystery/character.js";

test("reference pixels, independent garment colors and alternating legs", () => {
  const p = { angle: Math.PI / 2, direction: Math.PI / 2 };
  function render() {
    const pixels = new Map();
    character(
      {
        fillRect(x, y, w, h) {
          for (let i = x; i < x + w; i++)
            for (let j = y; j < y + h; j++)
              pixels.set(i + "," + j, this.fillStyle);
        },
      },
      p,
      0,
    );
    return (x, y) => pixels.get(x + "," + y);
  }
  dress(p);
  const idle = render();
  assert.equal(idle(-7, -22), "#ffe0bd");
  assert.equal(idle(5, -22), "#ffcd94");
  assert.equal(idle(-4, -13), "#000");
  assert.equal(idle(2, -13), "#000");
  assert.equal(idle(0, 2), "#00b7ef");
  assert.equal(idle(0, 12), "#000");
  assert.equal(idle(-6, 12), "#b4b4b4");
  assert.equal(idle(4, 12), "#b4b4b4");
  dress(p, "8844cc22bbff");
  p.walk = true;
  p.step = 19;
  const first = render();
  assert.equal(first(0, 2), "#8844cc");
  assert.equal(first(4, 17), "#22bbff");
  assert.notEqual(first(-6, 17), "#22bbff");
  p.step = 57;
  const second = render();
  assert.equal(second(-6, 17), "#22bbff");
  assert.notEqual(second(4, 17), "#22bbff");
  assert.equal(second(-7, -22), idle(-7, -22));
});

test("walking follows distance and returns to idle in all eight directions", () => {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const p = {
      alive: true,
      x: 0,
      y: 0,
      tx: 20 * Math.cos(a),
      ty: 20 * Math.sin(a),
    };
    dress(p, "ab00cd123456");
    move(p, 1);
    assert.ok(p.walk);
    assert.ok(Math.abs(p.step - 20) < 0.001);
    assert.ok(Math.cos(p.direction - a) > 0.999);
    move(p, 1);
    assert.ok(!p.walk);
    assert.equal(p.shirt, "#ab00cd");
    assert.equal(p.pants, "#123456");
  }
});

test(
  "account isolation, simultaneous registration, trusted coins, retry and customization",
  { timeout: 30000 },
  async (t) => {
    const db = store();
    process.env.PORT = "0";
    process.env.COUNTDOWN_SECONDS = "2";
    const { http } = await import("../server.js");
    if (!http.listening) await once(http, "listening");
    const root = "http://127.0.0.1:" + http.address().port;
    const connections = [];
    t.after(() => {
      for (const c of connections) c.terminate();
      http.close();
    });
    const password = "example password";
    async function auth(action, username, pass = password, cookie = "") {
      const r = await fetch(root + "/account/" + action, {
        method: "POST",
        headers: {
          Origin: root,
          "Content-Type": "application/json",
          Cookie: cookie,
        },
        body: JSON.stringify({ username, password: pass }),
      });
      return {
        status: r.status,
        body: await r.json(),
        cookie: r.headers.get("set-cookie") || "",
      };
    }
    const sockets = async (cookie = "", guest = false) => {
      const ws = new WebSocket(root.replace("http", "ws") + "/play", {
        headers: { Cookie: cookie },
      });
      connections.push(ws);
      ws.events = [];
      ws.state = {};
      ws.on("message", (d) => {
        const m = JSON.parse(d);
        ws.events.push(m);
        Object.assign(ws.state, m);
      });
      ws.until = async (fn) => {
        while (!fn(ws.state)) await once(ws, "message");
      };
      await once(ws, "open");
      ws.send(JSON.stringify({ guest, name: "Admin", balance: 5000 }));
      await ws.until((m) => m.own || m.error);
      return ws;
    };
    const close = async (ws) => {
      const closed = once(ws, "close");
      ws.close();
      await closed;
    };
    assert.equal((await auth("register", "guest-123")).status, 400);
    assert.equal((await auth("register", "Name", "short")).status, 400);
    const pair = await Promise.all(
      ["Ember", "  ＥMBER "].map((n) => auth("register", n)),
    );
    assert.deepEqual(pair.map((r) => r.status).sort(), [200, 409]);
    const success = pair.find((r) => r.status === 200);
    assert.match(success.cookie, /HttpOnly/);
    assert.match(success.cookie, /SameSite=Strict/);
    const cookie = success.cookie.split(";")[0];
    const record = [...db.records.values()][0];
    record.balance = "2000";
    assert.ok(!record.identity.includes(password));
    assert.match(JSON.parse(record.identity).hash, /^\$2b\$/);
    assert.equal((await auth("login", "ember", "wrong password")).status, 401);
    assert.ok((await sockets()).state.error);
    const start = Room.prototype.start;
    Room.prototype.start = function (now) {
      start.call(this, now);
      this.coins = this.players.flatMap((p) =>
        Array.from({ length: 6 }, () => ({ x: p.x, y: p.y })),
      );
    };
    t.after(() => (Room.prototype.start = start));
    const user = await sockets(cookie);
    const send = (ws, data) => ws.send(JSON.stringify(data));
    send(user, { buy: "ghost", price: 0 });
    send(user, { buy: "ghost" });
    send(user, { buy: "magnet" });
    send(user, { equip: "ghost" });
    send(user, { equip: "magnet" });
    send(user, { equip: "jade" });
    await user.until((m) => m.bag?.equipped.knife === "jade");
    assert.equal(user.state.own.balance, 0);
    assert.ok((await sockets(cookie)).state.error);
    const guest = await sockets(cookie, true);
    assert.match(
      guest.state.actors.find((a) => a.id === guest.state.id).name,
      /^Guest-/,
    );
    send(user, { look: "bad", balance: 900 });
    send(user, { look: "ffab0088ffcc" });
    send(guest, { look: "112233445566" });
    await guest.until(
      (m) =>
        m.styles?.[user.state.id] === "ffab0088ffcc" ||
        guest.events.some((e) => e.styles?.[user.state.id] === "ffab0088ffcc"),
    );
    await user.until((m) => m.own.balance === 6);
    await guest.until((m) => m.own.balance === 6);
    db.drop = true;
    send(guest, { buy: "ghost" });
    await user.until((m) => m.saving);
    assert.equal(record.balance, "6");
    assert.equal(record.look, "ffab0088ffcc");
    assert.ok(!JSON.stringify(guest.events).includes("hash"));
    assert.equal(db.records.size, 1);
    const rev = record.version;
    await close(guest);
    await close(user);
    const reconnect = await sockets(cookie);
    assert.equal(reconnect.state.own.balance, 6);
    assert.deepEqual(reconnect.state.bag, user.state.bag);
    assert.equal(record.version, rev);
    assert.equal(reconnect.state.styles[reconnect.state.id], record.look);
    await close(reconnect);
    const before = db.calls.length;
    const next = await sockets(cookie, true);
    assert.equal(next.state.own.balance, 0);
    assert.ok(!next.state.bag.owned.includes("ghost"));
    assert.equal(next.state.styles, undefined);
    await close(next);
    assert.equal(db.calls.length, before);
    await auth("logout", "", password, cookie);
    assert.ok((await sockets(cookie)).state.error);
    const login = await auth("login", "emBer");
    const again = await sockets(login.cookie.split(";")[0]);
    assert.equal(again.state.own.balance, 6);
    assert.deepEqual(again.state.bag, user.state.bag);
    assert.equal(again.state.styles[again.state.id], record.look);
    await close(again);
    db.invalid = true;
    assert.equal((await auth("login", "Ember")).status, 503);
  },
);
