import { z } from "zod";

export const themes = ["Alpine", "Dusk", "Grove", "Clay", "Lagoon"] as const;
export const sizes = { Standard: [90, 55], Compact: [75, 45] } as const;
export const roles = [
  "Speaker",
  "Attendee",
  "Staff",
  "Sponsor",
  "Volunteer",
] as const;
const line = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Enter a value")
    .max(max)
    .regex(/^[^\p{C}]+$/u, "Use one line of printable text");
export const badge = z.strictObject({
  name: line(40),
  organization: line(44),
  event: line(24),
  role: z.enum(roles),
  theme: z.enum(themes),
  size: z.enum(["Standard", "Compact"]),
  quantity: z.number().int().min(1).max(12),
});
export type Badge = z.infer<typeof badge>;
export type Order = {
  id: number;
  revision: number;
  badge: Badge;
  approved: boolean;
  source: string;
  original: Badge;
};
export type Batch = { orders: Order[]; ai: boolean; session: string };
export type Sheet = { svg: string; count: number; coverage: number };
export const papers = { A4: [210, 297], Letter: [215.9, 279.4] } as const;
export type Paper = keyof typeof papers;
