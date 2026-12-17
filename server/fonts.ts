import { readFileSync } from "node:fs";
import ot from "opentype.js";
export const fonts = ([500, 700] as const).map((weight) => {
  const bytes = readFileSync(
    new URL(
      "../node_modules/@fontsource/dm-sans/files/dm-sans-latin-" +
        weight +
        "-normal.woff",
      import.meta.url,
    ),
  );
  return {
    weight,
    face: ot.parse(Uint8Array.from(bytes).buffer),
    data: bytes.toString("base64"),
  };
});
export const license = readFileSync(
  new URL("../node_modules/@fontsource/dm-sans/LICENSE", import.meta.url),
  "utf8",
);
