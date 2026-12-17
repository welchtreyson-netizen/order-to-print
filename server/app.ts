import { createServer, type IncomingMessage } from "node:http";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { badge, type Badge, type Order } from "../shared/model.ts";
import { samples, InputError, csvOrders, extract, validate } from "./intake.ts";
import { proof, artwork } from "./art.ts";
import { sheets } from "./layout.ts";

async function readJson(req: IncomingMessage) {
  if (req.headers["content-type"] !== "application/json")
    throw new InputError("JSON required.");
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > 65536) throw new InputError("Import must be under 64 KiB.");
    parts.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString()) as unknown;
  } catch {
    throw new InputError("Invalid JSON.");
  }
}

export function createApp(model = process.env.LOCAL_MODEL) {
  let orders: Order[] = [],
    session = randomUUID(),
    next = 1048;
  function add(items: Badge[], source: string, seed = false) {
    if (orders.length + items.length > 100)
      throw new InputError(
        "The workspace holds 100 orders. Start a new batch first.",
      );
    items.forEach((item, i) => {
      try {
        artwork(item);
      } catch (e) {
        throw new InputError("Item " + (i + 1) + " · " + (e as Error).message);
      }
    });
    orders = [
      ...items.map((b, i) => ({
        badge: b,
        original: b,
        id: next++,
        revision: 1,
        source,
        approved: seed && i >= 5,
      })),
      ...orders,
    ];
  }
  function reset(demo: boolean) {
    session = randomUUID();
    orders = [];
    next = 1048;
    if (demo) add(samples(), "Demo order", true);
  }
  reset(true);
  function batch() {
    return { orders, session, ai: Boolean(model) };
  }
  const types: Record<string, string> = {
    html: "text/html",
    css: "text/css",
    js: "text/javascript",
    woff2: "font/woff2",
    csv: "text/csv",
  };
  return createServer(async (req, res) => {
    const path = req.url?.split("?")[0] || "/";
    const host = req.headers.host || "";
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    const json = (data: unknown, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    try {
      if (
        !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
        (req.headers.origin && req.headers.origin !== "http://" + host)
      )
        return json({ error: "Local requests only." }, 403);
      if (req.method === "GET") {
        if (path === "/api/batch") return json(batch());
        if (
          path === "/" ||
          path === "/example.csv" ||
          /^\/assets\/[a-z0-9_.-]+\.(js|css|woff2)$/i.test(path)
        ) {
          const file = path === "/" ? "/index.html" : path;
          const bytes = await readFile(
            new URL("../dist" + file, import.meta.url),
          ).catch(() => null);
          if (bytes) {
            res.setHeader("Content-Type", types[file.split(".").pop()!]);
            res.end(bytes);
            return;
          }
        }
      }
      if (req.method === "POST") {
        const input = await readJson(req);
        if (path === "/api/proof")
          return json({ svg: proof(validate(badge, input)) });
        const check = validate(z.object({ session: z.string() }), input);
        function current() {
          if (check.session !== session)
            throw new InputError("Batch changed. Reload the page.");
        }
        current();
        if (path === "/api/reset") {
          reset(validate(z.object({ demo: z.boolean() }), input).demo);
          return json(batch());
        }
        if (path === "/api/import") {
          const { mode, text } = validate(
            z.object({
              mode: z.enum(["csv", "ai"]),
              text: z.string().trim().min(1),
            }),
            input,
          );
          if (mode === "csv") add(csvOrders(text), "CSV import");
          else {
            if (!model) throw new InputError("Local AI is disabled.");
            const draft = await extract(
              validate(z.string().max(1500), text),
              model,
            );
            current();
            add([draft], "AI note · " + text);
          }
          return json(batch());
        }
        if (path === "/api/review") {
          const update = validate(
            z.object({
              id: z.number(),
              revision: z.number(),
              badge,
              approve: z.boolean(),
            }),
            input,
          );
          const order = orders.find((o) => o.id === update.id);
          if (!order || order.revision !== update.revision)
            return json(
              { error: "Order changed. Reload before reviewing again." },
              409,
            );
          artwork(update.badge);
          order.badge = update.badge;
          order.approved = update.approve;
          order.revision++;
          return json(batch());
        }
        if (path === "/api/sheets") {
          const { paper } = validate(
            z.object({ paper: z.enum(["A4", "Letter"]) }),
            input,
          );
          return json(sheets(orders, paper));
        }
      }
      json({ error: "Not found." }, 404);
    } catch (e) {
      if (e instanceof InputError) return json({ error: e.message }, 400);
      json({ error: "Unable to process this request." }, 500);
    }
  });
}
