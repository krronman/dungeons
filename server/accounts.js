import { readInventory } from "./inventory.js";
import bcrypt from "bcrypt";
import { randomBytes, randomUUID } from "node:crypto";

export const defaultLook = "00b7efb4b4b4";
export const validLook = (value) =>
  typeof value === "string" && /^[0-9a-f]{12}$/.test(value);
const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;
let db,
  shuttingDown = false;
if (!url && !token && process.env.REDIS_URL) {
  const { createClient } = await import("redis");
  db = createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true });
  db.on("error", () => console.error("Redis unavailable"));
  await db.connect();
}
async function command(...args) {
  if (db) return db.sendCommand(args);
  if (!url || !token || new URL(url).protocol !== "https:")
    throw Error("Accounts unavailable");
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) throw Error("Database unavailable");
  const data = await response.json();
  if (!data || data.error || !Object.hasOwn(data, "result"))
    throw Error("Unexpected database response");
  return data.result;
}
const normalize = (name) => name.normalize("NFKC").trim().replace(/\s+/gu, " ");
const accountKey = (name) =>
  "nightward:user:" +
  normalize(name).toUpperCase().toLowerCase().normalize("NFKC");
async function read(key) {
  const row = await command(
    "HMGET",
    key,
    "identity",
    "balance",
    "look",
    "version",
    "inventory",
  );
  if (!Array.isArray(row) || row.length !== 5) throw Error("Invalid profile");
  if (row.every((v) => v === null)) return null;
  const [identity, coins, style, rev] = row,
    user = JSON.parse(identity);
  if (
    [coins, rev].some(
      (v) => v !== null && (typeof v !== "string" || !/^\d+$/.test(v)),
    )
  )
    throw Error("Malformed balance");
  const look = style ?? defaultLook,
    balance = Number(coins),
    version = Number(rev);
  if (
    !user ||
    typeof user.name !== "string" ||
    accountKey(user.name) !== key ||
    typeof user.id !== "string" ||
    !/^\$2b\$12\$[./A-Za-z0-9]{53}$/.test(user.hash) ||
    typeof look !== "string" ||
    !/^[0-9a-f]{12}1?$/.test(look) ||
    ![balance, version].every((n) => Number.isSafeInteger(n) && n >= 0)
  )
    throw Error("Invalid account");
  return { ...user, balance, look, version, bag: readInventory(row[4]) };
}

// Each write replaces one snapshot only if its previous version still matches.
// A retry after a lost response can acknowledge the same operation but never credit it twice.
const saveScript = `
local v=redis.call('HGET',KEYS[1],'version') or '0'
if redis.call('HGET',KEYS[1],'operation')==ARGV[2] then return 1 end
if v~=ARGV[1] or redis.call('HEXISTS',KEYS[1],'identity')==0 then return 0 end
redis.call('HSET',KEYS[1],'version',tonumber(v)+1,'operation',ARGV[2],'balance',ARGV[3],'look',ARGV[4],'inventory',ARGV[5])
return 1`;
const active = new Map();
function profile(key, user) {
  const state = {
    name: user.name,
    look: user.look,
    balance: user.balance,
    bag: user.bag,
  };
  let version = user.version,
    dirty = false,
    timer,
    pending,
    closed = false,
    operation,
    failures = 0;
  function schedule(ms) {
    if (!timer && !pending && !shuttingDown) timer = setTimeout(flush, ms);
  }
  function changed() {
    dirty = true;
    schedule(600);
  }
  async function flush() {
    clearTimeout(timer);
    timer = null;
    if (pending) return pending;
    if (!dirty && !operation) return;
    pending = (async () => {
      try {
        while (dirty || operation) {
          if (!operation) {
            dirty = false;
            operation = [
              String(version),
              randomUUID(),
              String(state.balance),
              state.look,
              JSON.stringify(state.bag),
            ];
          }
          if ((await command("EVAL", saveScript, "1", key, ...operation)) !== 1)
            throw Error("Write conflict");
          version++;
          operation = null;
          failures = 0;
        }
        state.notify?.(false);
      } catch {
        failures++;
        state.notify?.(true);
      } finally {
        pending = null;
        if (operation && closed && (failures >= 10 || shuttingDown)) {
          console.error("Account save failed after disconnect");
          active.delete(key);
        } else if (operation)
          schedule(Math.min(60000, 2500 * 2 ** Math.min(failures, 5)));
        else if (closed) active.delete(key);
      }
    })();
    return pending;
  }
  return {
    state,
    changed,
    flush,
    async close() {
      closed = true;
      state.notify = null;
      await flush();
      if (!pending && !dirty && !operation) active.delete(key);
    },
    get closed() {
      return closed;
    },
  };
}

const sessions = new Map(),
  limits = new Map();
const ttl = 12 * 60 * 60 * 1000;
function sessionId(req) {
  return /(?:^|;\s*)nw_session=([a-f0-9]{64})(?:;|$)/.exec(
    req.headers.cookie || "",
  )?.[1];
}
function invalidate(id) {
  const session = sessions.get(id);
  sessions.delete(id);
  session?.socket?.close(4001, "Signed out");
}
function session(req) {
  const id = sessionId(req),
    entry = sessions.get(id);
  if (entry && entry.expires > Date.now()) return entry;
  if (entry) invalidate(id);
}
let busy = 0;
export function auth(app, http) {
  const cleanup = setInterval(() => {
    for (const [id, s] of sessions) if (s.expires <= Date.now()) invalidate(id);
    for (const [ip, q] of limits) if (q.until < Date.now()) limits.delete(ip);
  }, 60000);
  http.on("close", async () => {
    shuttingDown = true;
    clearInterval(cleanup);
    await Promise.all([...active.values()].map((a) => a.flush()));
    if (db?.isOpen) await db.close();
  });
  app.post("/account/:action", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const fail = (message, status = 400) =>
      res.status(status).json({ error: message });
    const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(
      req.headers.host,
    );
    const origin = req.headers.origin;
    if (
      !req.is("application/json") ||
      !(
        origin === "https://" + req.headers.host ||
        (local && origin === "http://" + req.headers.host)
      )
    )
      return fail("Use a secure same-site connection.", 403);
    const options = {
      httpOnly: true,
      sameSite: "strict",
      secure: origin.startsWith("https:"),
      path: "/",
    };
    const action = req.params.action;
    if (action === "logout") {
      invalidate(sessionId(req));
      res.clearCookie("nw_session", options);
      return res.json({ ok: true });
    }
    if (action === "session")
      return res.json({ signedIn: Boolean(session(req)) });
    if (!["register", "login"].includes(action)) return fail("Unknown action");
    if (!db && (!url || !token))
      return fail("Accounts are offline. You can still play as a guest.", 503);
    const { username, password } = req.body ?? {};
    const name = typeof username === "string" ? normalize(username) : "";
    if (!/^[\p{L}\p{N}_ -]{1,14}$/u.test(name) || /^guest-/i.test(name))
      return fail(
        "Use 1–14 letters, digits, spaces, _ or -. Guest- is reserved.",
      );
    if (
      typeof password !== "string" ||
      password.length < 10 ||
      Buffer.byteLength(password) > 72 ||
      !password.trim()
    )
      return fail(
        "Use at least 10 characters and at most 72 UTF-8 bytes for your password.",
      );
    const ip = req.ip;
    let q = limits.get(ip);
    if (!q || q.until < Date.now())
      limits.set(ip, (q = { until: Date.now() + 60000, count: 0 }));
    if (++q.count > 20 || busy >= 4 || sessions.size >= 5000)
      return fail("Too many attempts. Try again shortly.", 429);
    busy++;
    try {
      const key = accountKey(name);
      if (action === "register") {
        const identity = {
          id: randomUUID(),
          name,
          hash: await bcrypt.hash(password, 12),
          createdAt: Date.now(),
        };
        const created = await command(
          "HSETNX",
          key,
          "identity",
          JSON.stringify(identity),
        );
        if (created === 0) return fail("Username already in use.", 409);
        if (created !== 1) throw Error("Registration failed");
      } else {
        const user = await read(key);
        const correct = await bcrypt.compare(
          password,
          user?.hash ?? "$2b$12$" + "a".repeat(53),
        );
        if (!user || !correct)
          return fail("Incorrect username or password.", 401);
      }
      invalidate(sessionId(req));
      const id = randomBytes(32).toString("hex");
      sessions.set(id, { key, expires: Date.now() + ttl });
      res.cookie("nw_session", id, { ...options, maxAge: ttl });
      res.json({ ok: true });
    } catch {
      return fail("Account service unavailable. Please retry.", 503);
    } finally {
      busy--;
    }
  });
}

// Reserve the account before waiting on storage, even on concurrent tab opens.
export async function joinAccount(req, ws) {
  const entry = session(req);
  if (!entry) return { error: "Session expired. Log in again." };
  const key = entry.key;
  const previous = active.get(key);
  if (previous?.closed) await previous.flush();
  if (active.has(key))
    return {
      error: "Account already playing or still saving. Try again shortly.",
    };
  const lock = { flush: async () => {} };
  active.set(key, lock);
  try {
    const user = await read(key);
    if (!user || ws.readyState !== 1 || session(req) !== entry)
      throw Error("Session unavailable");
    const account = profile(key, user);
    active.set(key, account);
    entry.socket = ws;
    ws.once("close", () => {
      if (entry.socket === ws) entry.socket = null;
      account.close();
    });
    return account;
  } catch {
    if (active.get(key) === lock) active.delete(key);
    return { error: "Could not restore your account. Please retry." };
  }
}
