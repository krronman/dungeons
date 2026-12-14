import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
process.env.PORT = "0";
const { http } = await import("../server.js");
if (!http.listening) await once(http, "listening");
test(
  "network: validation, imported discovery, capacity, transfer, no mid-run joins",
  { timeout: 6000 },
  async (t) => {
    const clients = [];
    t.after(() => {
      clients.forEach((c) => c.terminate());
      http.close();
    });
    async function connect() {
      let ws = new WebSocket("ws://127.0.0.1:" + http.address().port);
      clients.push(ws);
      await once(ws, "open");
      ws.request = async (msg) => {
        let packet = once(ws, "message");
        if (msg) ws.send(JSON.stringify(msg));
        return JSON.parse((await packet)[0]);
      };
      return ws;
    }
    let a = await connect(),
      b = await connect(),
      c = await connect();
    assert.equal(
      (await c.request({ op: "join", code: "xxxx" })).err,
      "invalid",
    );
    let { code } = await a.request({ op: "create", max: 2 });
    assert.match(code, /^\d{6}$/);
    const join = { op: "join", code, book: { 0: 0, 9: 4, 8: 0 }, gold: 23 };
    let state = await b.request(join);
    assert.equal(state.actors.length, 2);
    assert.equal(state.own[1][9], 4);
    assert.equal((await c.request(join)).err, "full");
    assert.equal((await b.request({ op: "start" })).phase, "lobby");
    assert.equal((await b.request({ op: "choose", i: 9 })).actors[1].start, 0);
    assert.equal(
      (await b.request({ op: "choose", i: 8, t: 3 })).actors[1].start,
      0,
    );
    await b.request({ op: "choose", i: 8 });
    let next = b.request();
    a.close();
    assert.equal((await next).actors[0].id, state.id);
    state = await b.request({ op: "start" });
    assert.equal(state.phase, "play");
    assert.equal(state.actors[0].item.id, 8);
    assert.equal(state.actors[0].item.t, 0);
    assert.equal((await c.request(join)).err, "running");
  },
);
