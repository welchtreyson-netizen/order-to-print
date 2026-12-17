import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server/app.ts";
import type { Batch } from "../shared/model.ts";
import { readFileSync } from "node:fs";
test("API enforces batch isolation, review revision and export membership", async (t) => {
  const server = createApp("");
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const address = server.address();
  if (!address || typeof address === "string")
    throw Error("missing local server");
  const url = "http://127.0.0.1:" + address.port + "/api/";
  const post = (path: string, data: unknown, headers = {}) =>
    fetch(url + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(data),
    });
  const get = async () => (await (await fetch(url + "batch")).json()) as Batch;
  const { session, orders } = await get();
  assert.equal(
    (
      await post(
        "reset",
        { session, demo: false },
        { Origin: "https://example.org" },
      )
    ).status,
    403,
  );
  const draft = {
    session,
    id: orders[0].id,
    revision: 1,
    badge: orders[0].badge,
    approve: true,
  };
  const output = async () =>
    await (await post("sheets", { session, paper: "A4" })).text();
  assert.doesNotMatch(await output(), /Maya Chen/);
  assert.equal((await post("review", draft)).status, 200);
  assert.match(await output(), /Maya Chen/);
  assert.equal((await post("review", draft)).status, 409);
  assert.equal(
    (await post("review", { ...draft, revision: 2, approve: false })).status,
    200,
  );
  assert.doesNotMatch(await output(), /Maya Chen/);
  const csv = readFileSync("public/example.csv", "utf8");
  for (const text of [csv.replace("Eli Song", "東京"), csv.repeat(500)])
    assert.equal(
      (await post("import", { session, mode: "csv", text })).status,
      400,
    );
  assert.equal((await get()).orders.length, orders.length);
  assert.equal(
    (await post("import", { session, mode: "ai", text: "something" })).status,
    400,
  );
  await post("reset", { session, demo: false });
  assert.equal((await get()).orders.length, 0);
  assert.equal((await post("review", draft)).status, 400);
});
