import { test } from "node:test";
import assert from "node:assert/strict";
import WebSocket from "ws";
import { once } from "node:events";
process.env.PORT = "0";
process.env.ROOM_SIZE = "3";
process.env.COUNTDOWN_SECONDS = "2";
delete process.env.REDIS_URL;
const { http } = await import("../server.js");
if (!http.listening) await once(http, "listening");
test(
  "two active rooms isolate players, private data, inputs and disconnects",
  { timeout: 10000 },
  async (t) => {
    const sockets = [];
    t.after(() => {
      for (const ws of sockets) ws.terminate();
      http.close();
    });
    const waitFor = async (ws, ok) => {
      while (!ok(ws.state)) await once(ws, "message");
    };
    for (let i = 0; i < 6; i++) {
      const ws = new WebSocket(
        "ws://127.0.0.1:" + http.address().port + "/play",
      );
      sockets.push(ws);
      ws.state = {};
      ws.actors = {};
      ws.on("message", (data) => {
        const msg = JSON.parse(data);
        Object.assign(ws.state, msg);
        for (const a of msg.actors || [])
          ws.actors[a.id] = { ...ws.actors[a.id], ...a };
      });
      await once(ws, "open");
      ws.send(
        JSON.stringify({
          guest: true,
          name: "Guest" + i,
          role: "Murderer",
          balance: 999,
        }),
      );
      await waitFor(ws, (s) => s.room);
    }
    await Promise.all(
      sockets.map((ws) => waitFor(ws, (s) => s.phase === "Playing")),
    );
    assert.notEqual(sockets[0].state.room, sockets[3].state.room);
    for (const group of [sockets.slice(0, 3), sockets.slice(3)]) {
      assert.equal(new Set(group.map((ws) => ws.state.own.role)).size, 3);
      for (const ws of group) {
        assert.deepEqual(
          ws.state.ids,
          group.map((w) => w.state.id),
        );
        assert.equal(ws.state.own.balance, 0);
        for (const a of Object.values(ws.actors))
          assert.deepEqual(Object.keys(a).sort(), [
            "alive",
            "angle",
            "id",
            "name",
            "x",
            "y",
          ]);
      }
    }
    const dup = new WebSocket(
      "ws://127.0.0.1:" + http.address().port + "/play",
    );
    await once(dup, "open");
    dup.send(JSON.stringify({ name: "  ＧUEST0 " }));
    assert.match(JSON.parse((await once(dup, "message"))[0]).error, /Log in/);
    dup.terminate();
    const a = sockets[0],
      id = a.state.id,
      x = a.actors[id].x;
    const msg = { round: 1, seq: 4, dx: 1, dy: 0, angle: 0, x: 9999 };
    a.send(JSON.stringify(msg));
    a.send(JSON.stringify({ ...msg, seq: 3, dx: -1 }));
    await waitFor(a, () => a.actors[id].x !== x);
    assert.ok(a.actors[id].x > x && a.actors[id].x < x + 20);
    const first = sockets.slice(0, 3);
    first.find((ws) => ws.state.own.role === "Murderer").terminate();
    await waitFor(
      first.find((ws) => ws.state.own.role === "Sheriff"),
      (s) => s.phase === "Results",
    );
    assert.equal(sockets[3].state.phase, "Playing");
  },
);
