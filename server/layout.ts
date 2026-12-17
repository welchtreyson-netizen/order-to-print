import {
  sizes,
  papers,
  type Order,
  type Paper,
  type Badge,
} from "../shared/model.ts";
import { documentSvg, artwork } from "./art.ts";
type Placement = { badge: Badge; x: number; y: number };
export const margin = 10,
  gap = 4;

// First-fit decreasing height. Every row has a fixed height after its first placement.
export function pack(orders: Order[], paper: Paper) {
  const [width, height] = papers[paper];
  const items = orders
    .filter((o) => o.approved)
    .flatMap((o) => Array<Badge>(o.badge.quantity).fill(o.badge));
  items.sort((a, b) => sizes[b.size][1] - sizes[a.size][1]);
  const pages: {
    rows: { x: number; y: number; height: number }[];
    items: Placement[];
    bottom: number;
  }[] = [];
  for (const badge of items) {
    const [w, h] = sizes[badge.size];
    let page = pages.find(
      (p) =>
        p.rows.some((r) => r.height >= h && r.x + w <= width - margin) ||
        p.bottom + h <= height - margin,
    );
    if (!page) {
      page = { bottom: margin, items: [], rows: [] };
      pages.push(page);
    }
    let row = page.rows.find((r) => r.height >= h && r.x + w <= width - margin);
    if (!row) {
      row = { x: margin, y: page.bottom, height: h };
      page.rows.push(row);
      page.bottom += h + gap;
    }
    page.items.push({ x: row.x, y: row.y, badge });
    row.x += w + gap;
  }
  return pages.map((p) => p.items);
}
export function sheets(orders: Order[], paper: Paper) {
  const [width, height] = papers[paper];
  return pack(orders, paper).map((items) => {
    let area = 0;
    const body = items
      .map(({ badge, x, y }) => {
        const [w, h] = sizes[badge.size];
        area += w * h;
        const ticks = [x, x + w]
          .flatMap((a) =>
            [y, y + h].map((b) => {
              const dx = a === x ? -1 : 1,
                dy = b === y ? -1 : 1;
              return `M${a + dx * 0.5} ${b}h${dx * 1.25}M${a} ${b + dy * 0.5}v${dy * 1.25}`;
            }),
          )
          .join("");
        return (
          artwork(badge, x, y) +
          `<path stroke="#333" stroke-width=".12" d="${ticks}"/>`
        );
      })
      .join("");
    return {
      svg: documentSvg(
        width,
        height,
        `<rect width="100%" height="100%" fill="white"/>` + body,
      ),
      count: items.length,
      coverage: Math.round((100 * area) / (width * height)),
    };
  });
}
