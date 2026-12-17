import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { csvOrders, extract, samples } from "../server/intake.ts";
import { pack, margin, gap, sheets } from "../server/layout.ts";
import { proof } from "../server/art.ts";
import { type Order, sizes, papers } from "../shared/model.ts";
const csv = readFileSync("public/example.csv", "utf8");
const [one] = samples();
test("CSV keeps quoted commas and rejects invalid records with row numbers", () => {
  assert.equal(csvOrders("\uFEFF" + csv)[0].organization, "Moss, Ink & Co.");
  assert.throws(
    () => csvOrders(csv.replace("Compact,3", "Compact,0")),
    /Row 3/,
  );
  assert.throws(
    () => csvOrders(csv.replace("Compact,3", "Compact,1.2")),
    /quantity/,
  );
  assert.throws(
    () => csvOrders(csv.replace("organization", "company")),
    /column/,
  );
  assert.throws(() => csvOrders(csv + "bad,row"), /Malformed/);
});
test("print SVG uses physical dimensions, escaped editable labels and embedded fonts", () => {
  const svg = proof({ ...one, name: "<script>&" });
  assert.match(svg, /width="90mm" height="55mm"/);
  assert.match(svg, /&lt;script&gt;&amp;<\/text>/);
  assert.doesNotMatch(svg, /<script/);
  assert.match(svg, /data:font\/woff;base64/);
  assert.equal(proof(one), proof(one));
  assert.throws(() => proof({ ...one, name: "東京" }), /Latin/);
  assert.throws(() => proof({ ...one, name: "W".repeat(40) }), /Shorten/);
});
for (const paper of ["A4", "Letter"] as const)
  test(
    paper + " sheets preserve all approved copies without overlaps or overflow",
    () => {
      const orders: Order[] = samples().map((badge, i) => ({
        badge: { ...badge, quantity: i + 3 },
        original: badge,
        source: "Test",
        approved: i !== 2,
        id: i,
        revision: 1,
      }));
      const pages = pack(orders, paper);
      assert.ok(pages.length > 2);
      const [width, height] = papers[paper];
      for (const o of orders)
        assert.equal(
          pages.flat().filter((item) => item.badge === o.badge).length,
          o.approved ? o.badge.quantity : 0,
        );
      for (const page of pages)
        for (const [i, p] of page.entries()) {
          const [w, h] = sizes[p.badge.size];
          assert.ok(
            p.x >= margin &&
              p.y >= margin &&
              p.x + w <= width - margin &&
              p.y + h <= height - margin,
          );
          for (const q of page.slice(i + 1)) {
            const [qw, qh] = sizes[q.badge.size];
            assert.ok(
              q.x >= p.x + w + gap ||
                q.y >= p.y + h + gap ||
                p.x >= q.x + qw + gap ||
                p.y >= q.y + qh + gap,
            );
          }
        }
      assert.deepEqual(sheets([], paper), []);
    },
  );
test("local AI stays grounded and explicit badge count wins", async () => {
  const note = "Please make 2 Speaker badges for Rowan Hale from Blue Finch.";
  const fields = {
    name: "Rowan Hale",
    organization: "Blue Finch",
    role: "Speaker",
    quantity: 1,
  };
  const response = (data: unknown) => async () =>
    Response.json({
      choices: [{ message: { content: JSON.stringify(data) } }],
    });
  assert.equal((await extract(note, "local", response(fields))).quantity, 2);
  for (const data of [
    { ...fields, name: "Someone Else" },
    { ...fields, approved: true },
    { ...fields, quantity: 0 },
    null,
  ]) {
    await assert.rejects(extract(note, "local", response(data)), /verify/);
  }
  await assert.rejects(
    extract(note, "local", async () => {
      throw Error("private detail");
    }),
    /Could not verify/,
  );
});
