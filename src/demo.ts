import { csvOrders, samples, validate } from "../server/intake.ts";
import { artwork, proof } from "../server/art.ts";
import { sheets } from "../server/layout.ts";
import {
  badge,
  type Batch,
  type Order,
  type Badge,
  type Paper,
} from "../shared/model.ts";

let session = 0,
  next = 1048,
  orders: Order[] = [];
function add(items: Badge[], seed = false) {
  if (orders.length + items.length > 100)
    throw Error("The workspace holds 100 orders.");
  for (const item of items) artwork(item);
  orders = [
    ...items.map((b, i) => ({
      id: next++,
      revision: 1,
      badge: b,
      original: b,
      approved: seed && i >= 5,
      source: seed ? "Demo order" : "CSV import",
    })),
    ...orders,
  ];
}
function reset(demo: boolean) {
  orders = [];
  next = 1048;
  session++;
  if (demo) add(samples(), true);
}
reset(true);
type Request = {
  session?: string;
  demo?: boolean;
  mode?: string;
  text?: string;
  id?: number;
  revision?: number;
  badge?: Badge;
  approve?: boolean;
  paper?: Paper;
};
export function simulate(path: string, input: unknown) {
  if (path === "proof") return { svg: proof(validate(badge, input)) };
  const q = (input ?? {}) as Request;
  if (path !== "batch" && q.session !== String(session))
    throw Error("Reload this batch.");
  switch (path) {
    case "batch":
      break;
    case "reset":
      reset(q.demo === true);
      break;
    case "import": {
      if (
        q.mode !== "csv" ||
        !q.text ||
        new TextEncoder().encode(q.text).length > 65536
      )
        throw Error("Choose a CSV file under 64 KiB.");
      add(csvOrders(q.text));
      break;
    }
    case "sheets":
      return sheets(orders, q.paper === "Letter" ? "Letter" : "A4");
    case "review": {
      const current = orders.find((o) => o.id === q.id);
      if (!current || current.revision !== q.revision)
        throw Error("Order changed. Refresh the batch.");
      const b = validate(badge, q.badge);
      artwork(b);
      current.badge = b;
      current.approved = q.approve === true;
      current.revision++;
      break;
    }
    default:
      throw Error("Unknown action.");
  }
  const result: Batch = { orders, session: String(session), ai: false };
  return structuredClone(result);
}
