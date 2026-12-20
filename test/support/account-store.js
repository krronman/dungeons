import assert from "node:assert/strict";
// A process-local Upstash REST double. No network requests leave the test.
export function store() {
  const records = new Map(),
    calls = [];
  const url = "https://test.invalid";
  process.env.UPSTASH_REDIS_REST_URL = url;
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-only";
  const original = globalThis.fetch;
  const options = { records, calls };
  globalThis.fetch = async (target, request) => {
    if (target !== url) return original(target, request);
    assert.equal(request.headers.Authorization, "Bearer test-only");
    const args = JSON.parse(request.body);
    calls.push(args[0]);
    let result;
    if (options.invalid) return Response.json({ error: "unavailable" });
    if (args[0] === "HSETNX") {
      const [, key, field, value] = args;
      if (records.has(key)) result = 0;
      else {
        records.set(key, { [field]: value });
        result = 1;
      }
    } else if (args[0] === "HMGET") {
      const [, key, ...fields] = args;
      result = fields.map((f) => records.get(key)?.[f] ?? null);
    } else if (args[0] === "EVAL") {
      const [, , , key, revision, operation, balance, look, inventory] = args;
      const row = records.get(key);
      if (row.operation === operation) result = 1;
      else if (revision !== (row.version ?? "0")) result = 0;
      else {
        Object.assign(row, {
          balance,
          look,
          inventory,
          operation,
          version: String(+revision + 1),
        });
        if (options.drop) {
          options.drop = false;
          throw Error("Lost reply");
        }
        result = 1;
      }
    } else throw Error("Unsupported Redis operation");
    return Response.json({ result });
  };
  return options;
}
